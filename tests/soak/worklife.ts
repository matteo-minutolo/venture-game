/**
 * What becomes of somebody who lives off posts (see work.ts), and of the companies they lead. Those
 * who play only read views; what is measured here is the truth, which they never see.
 */
import { ABILITIES, advanceDays, applyCommand, checkInvariants, deserialize, serialize } from '../../src/engine';
import { abilityOf } from '../../src/engine/abilities';
import { yearsBetween } from '../../src/engine/calendar';
import { fameOf } from '../../src/engine/fame';
import { addNews } from '../../src/engine/news';
import { holdsPost, rolesOf } from '../../src/engine/roles';
import { appointCeo } from '../../src/engine/team';
import { trueValuation } from '../../src/engine/valuation';
import type { Ability, Company, Day, Id, RoleKind, Stage, World } from '../../src/engine';
import type { Rule } from './board';
import { game, now } from './games';
import { median, playGame } from './players';
import type { GameOptions } from './players';

/** A company while the player leads it. */
export interface Lead {
  companyId: Id;
  stage: Stage;
  /** Days they led it. */
  days: number;
  /**
   * Its value two years after they came, or when they left if sooner, against that of the day it
   * became theirs to lead: 0 if it has closed. Null if it was bought, or if that time had not passed at the end of the game.
   */
  grew: number | null;
  /** The same for the companies of its stage that somebody else leads, over the same days. */
  others: number[];
  /**
   * What it would have grown in the same time had the player left on the first day, in a copy of the world:
   * who goes looking for a head is not a company like the others. Null if not asked for.
   */
  instead: number | null;
}

export interface WorkGame {
  seed: number;
  /** Times the start, after each year. */
  worth: number[];
  bankrupt: boolean;
  /** Fame when they enter, at its best and at the end. */
  fame: { first: number; best: number; last: number };
  /** Their abilities as they enter and at the end. */
  able: { first: Record<Ability, number>; last: Record<Ability, number> };
  raises: number;
  /** Years after which they first worked as an executive, and first led a company; null if never. */
  execYear: number | null;
  leadYear: number | null;
  leads: Lead[];
  /** What the player says it has done, by name. */
  did: Record<string, number>;
  /** Trades of theirs in companies where a card, or a fall in sight, should have kept them from any. */
  frozenTrades: number;
}

export type Count = (what: string, n?: number) => void;

/** Days after which a company led by the player is compared with the others. */
const COMPARED = 730;

/** What it has grown to since it was worth `then`: 0 if it has closed; null if somebody has bought it, which is no failure and leaves nothing to weigh. */
function growthOf(w: World, id: Id, then: number): number | null {
  const c = w.companies[id];
  if (c !== undefined) return trueValuation(w, c) / then;
  return w.tombstones[id]?.fate === 'acquired' ? null : 0;
}

/** Companies in which the player may not trade today, because of a card or of a fall in sight. */
function frozenFor(w: World, me: Id): Set<Id> {
  const frozen = new Set(Object.values(w.setbacks).map(({ companyId }) => companyId));
  for (const { id, challenge } of Object.values(w.companies)) {
    if (challenge !== undefined && !challenge.fallen && w.day >= challenge.sinceDay && holdsPost(w, me, id)) frozen.add(id);
  }
  return frozen;
}

/** What the test itself changes in the world, before the player acts each week. */
type Arrange = (w: World, me: Id, week: number) => void;
type Seen = Omit<WorkGame, 'seed' | 'worth' | 'bankrupt'>;
interface Open { lead: Lead; from: Day; value: number; like: [Id, number][] }

/** What the company grows in the days of the comparison in a copy of the world where the player gives the post up at once. */
function withoutThem(w: World, companyId: Id, value: number): number | null {
  const copy = deserialize(serialize(w));
  if (!applyCommand(copy, { c: 'resign', post: { companyId, kind: 'ceo', area: null } }).ok) throw new Error('cannot resign');
  advanceDays(copy, COMPARED);
  return growthOf(copy, companyId, value);
}

/** Old companies on the market that somebody is put at the head of, what they are worth at most and at least, and the week of the signs. */
const GIANTS = 3, GIANT: readonly [number, number] = [100_000_000_00, 1_000_000_000_00], SIGNS_WEEK = 26;

/**
 * Puts the player at the head of a few giants as the game begins, and half a year later has somebody come for the
 * customers of each, in sight of everybody: hardly anybody gets there in five years, and what is asked is what they could make of it.
 */
export function atTheHeadOfGiants(w: World, me: Id, week: number): void {
  if (week === 0) {
    const old = Object.values(w.companies).filter((c) => {
      const value = trueValuation(w, c);
      return c.listed && c.stage === 'mature' && c.challenge === undefined && yearsBetween(c.foundedDay, w.day) >= 30 && value >= GIANT[0] && value <= GIANT[1];
    });
    for (const c of old.slice(0, GIANTS)) appointCeo(w, c, me, 'founded');
  }
  if (week !== SIGNS_WEEK) return;
  for (const c of Object.values(w.companies)) {
    if (c.ceoId !== me || c.challenge !== undefined) continue;
    // As `stepChallengesMonth` would, at the middle of what it draws.
    c.challenge = { sinceDay: w.day, fallsOn: w.day + 540, endsOn: w.day + 540 + 1_260, keep: 0.6, fallen: false, answer: 0 };
    addNews(w, { kind: 'challenged', companyId: c.id, personId: null, data: { name: c.name } });
  }
}

function watched(make: (count: Count) => Rule, seen: Seen, { twins, arrange }: { twins: boolean; arrange?: Arrange }): Rule {
  return (seed, startCash) => {
    const act = make((what, n = 1) => { seen.did[what] = (seen.did[what] ?? 0) + n; })(seed, startCash);
    const open = new Map<Id, Open>();
    let [frozen, read] = [new Set<Id>(), 0];
    const able = (w: World, me: Id) => Object.fromEntries(ABILITIES.map((a) => [a, abilityOf(w, me, a).now])) as Record<Ability, number>;
    const isLed = (c: Company | undefined, me: Id) => c?.ceoId === me;
    return (w, me, week) => {
      arrange?.(w, me, week);
      const fame = fameOf(w, me);
      if (week === 0) seen.fame.first = fame;
      if (week === 0) seen.able.first = able(w, me);
      seen.fame.last = fame;
      seen.fame.best = Math.max(seen.fame.best, fame);
      seen.able.last = able(w, me);
      seen.raises = w.persons[me]!.raises?.n ?? 0;

      const has = (kind: RoleKind) => rolesOf(w, me).some((role) => role.kind === kind);
      if (seen.execYear === null && has('cLevel')) seen.execYear = week / 52.18;
      if (seen.leadYear === null && has('ceo')) seen.leadYear = week / 52.18;

      const still = frozenFor(w, me);
      // Trades are numbered as everything else is; news of a setback have ids of their own.
      const since = (from: number, before: Set<Id>, after: Set<Id>) => w.news.filter(({ id, kind, companyId }) =>
        id >= from && kind === 'playerTrade' && before.has(companyId!) && after.has(companyId!)).length;
      seen.frozenTrades += since(read, frozen, still);
      read = w.nextId;

      for (const [id, { lead, from, value, like }] of open) {
        const led = isLed(w.companies[id], me);
        if (led) lead.days = w.day - from;
        if (lead.grew === null && (!led || w.day - from >= COMPARED)) {
          lead.grew = growthOf(w, id, value);
          lead.others = like.flatMap(([other, then]) => growthOf(w, other, then) ?? []);
        }
        if (!led) open.delete(id);
      }
      for (const c of Object.values(w.companies)) {
        if (!isLed(c, me) || open.has(c.id)) continue;
        const value = trueValuation(w, c);
        if (value <= 0) continue;
        const like = Object.values(w.companies)
          .filter((o) => o.stage === c.stage && !isLed(o, me))
          .map((o): [Id, number] => [o.id, trueValuation(w, o)]).filter(([, then]) => then > 0);
        const lead: Lead = { companyId: c.id, stage: c.stage, days: 0, grew: null, others: [], instead: twins ? withoutThem(w, c.id, value) : null };
        seen.leads.push(lead);
        open.set(c.id, { lead, from: w.day, value, like });
      }
      act(w, me, week);
      // What they did today, and from here on what goes through while they wait.
      frozen = frozenFor(w, me);
      seen.frozenTrades += since(read, still, frozen);
      read = w.nextId;
    };
  };
}

/** Plays a way of living off posts in each of those worlds, prints what came of it, and gives it all. */
export function playWork(
  name: string, make: (count: Count) => Rule, seeds: readonly number[],
  { start = 'medium', years = 5, endowment = 0, enters = 0, twins = false, arrange }: Partial<Pick<GameOptions, 'start' | 'years' | 'endowment' | 'enters'>> & { twins?: boolean; arrange?: Arrange } = {},
): WorkGame[] {
  const games = seeds.flatMap((seed) => game(`${now.file()} > "${name}" at work, ${start} start + ${endowment}, ${years} years after ${enters}, seed ${seed}`, (): WorkGame => {
    const none = Object.fromEntries(ABILITIES.map((a) => [a, 0])) as Record<Ability, number>;
    const seen: Seen = { fame: { first: 0, best: 0, last: 0 }, able: { first: none, last: none }, raises: 0, execYear: null, leadYear: null, leads: [], did: {}, frozenTrades: 0 };
    const { world, ends } = playGame(watched(make, seen, { twins, arrange }), { seed, start, years, endowment, enters });
    const problems = checkInvariants(world);
    if (problems.length > 0) throw new Error(problems.join('\n'));
    const cash = world.pack.params.starts[start].cash + endowment;
    return { seed, worth: ends.map(({ worth }) => worth / cash), bankrupt: ends.at(-1)!.bankrupt, ...seen };
  }) ?? []);
  const line = (what: string, of: (g: WorkGame) => string | number) => console.log(`${name}, ${what}:`, games.map(of).join(' '));
  if (games.length === 0) return games;
  for (const year of [2, 5, 10, 20].filter((y) => y <= years)) line(`times the start after ${year} years`, ({ worth }) => worth[year - 1]!.toFixed(2));
  line('fame at the start, at best and at the end', ({ fame: f }) => [f.first, f.best, f.last].map((x) => x.toFixed(2)).join('>'));
  line('companies led, and days', ({ leads }) => leads.map(({ stage, days }) => `${stage}:${days}`).join('+') || '-');
  for (const what of [...new Set(games.flatMap(({ did }) => Object.keys(did)))].sort()) line(what, ({ did }) => did[what] ?? 0);
  return games;
}

/** In how many of those games it has been done at least so many times. */
export const doneIn = (games: readonly WorkGame[], what: string, times = 1) => games.filter(({ did }) => (did[what] ?? 0) >= times).length;

/** How many times that has been done over all of those games. */
export const total = (games: readonly WorkGame[], what: string) => games.reduce((sum, { did }) => sum + (did[what] ?? 0), 0);

/** How the companies led by the player grew, and how those of their stage did, each lead weighing the same. */
export function ledAgainstOthers(name: string, games: readonly WorkGame[]): { led: number; mine: number; others: number; alive: number; othersAlive: number } {
  const leads = games.flatMap((g) => g.leads).filter(({ grew, others }) => grew !== null && others.length > 0);
  if (leads.length === 0) return { led: 0, mine: 0, others: 0, alive: 0, othersAlive: 0 };
  const alive = (xs: number[]) => xs.filter((x) => x > 0).length / xs.length;
  const mine = leads.map(({ grew }) => grew!);
  const result = {
    led: leads.length,
    mine: median(mine), others: median(leads.map(({ others }) => median(others))),
    alive: alive(mine), othersAlive: leads.reduce((sum, { others }) => sum + alive(others), 0) / leads.length,
  };
  console.log(`${name}, companies led against their like, after two years or at the end of the post:`, JSON.stringify(result));
  return result;
}

/** Growth counted for a company at most: one that takes off must not speak for all the others. */
const TOP_GROWTH = 3;

/** How companies the player led for all that time grew on average, and how they would have without them. */
export function ledAgainstTwins(name: string, games: readonly WorkGame[]): { led: number; mine: number; instead: number } {
  const leads = games.flatMap((g) => g.leads).filter(({ grew, instead }) => grew !== null && instead !== null);
  const mean = (xs: number[]) => xs.reduce((sum, x) => sum + Math.min(TOP_GROWTH, x), 0) / Math.max(1, xs.length);
  const result = { led: leads.length, mine: mean(leads.map(({ grew }) => grew!)), instead: mean(leads.map(({ instead }) => instead!)) };
  console.log(`${name}, companies led, and the same without them, after two years:`, JSON.stringify(result),
    leads.map(({ stage, grew, instead }) => `${stage} ${grew!.toFixed(2)}/${instead!.toFixed(2)}`).join(' '));
  return result;
}
