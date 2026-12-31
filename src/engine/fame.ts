/**
 * Fame: how well a person is known for what they have done. Public, exact and the
 * same for everybody; it is `Person.repIndustry`, always read through `fameOf`. It
 * comes from results and drifts back to the centre. Nothing here writes a price or
 * a belief of the market: fame reaches a company through what later tasks read.
 */
import { abilityOf } from './abilities';
import { everyPerson, personOf } from './beside';
import { hash01 } from './rng';
import { richestPersons } from './rankings';
import { inStars, movedBy, noted } from './marks';
import type { TraitMark } from './marks';
import { leverOf } from './traits';
import { ABILITIES } from './types';
import type { Company, Day, Id, RoleKind, World } from './types';
import { annualProfit, revenueByYear, trueValuation } from './valuation';

/** What tells the fame of a person from the other things drawn from the seed and their id. */
const FAME_DRAW = 8;
/** A year in post, before a year of the company counts as the CEO's. */
const DAYS_IN_POST = 365;

/** The fame of a person, 0..1; that of somebody average for nobody. */
export function fameOf(w: World, personId: Id | null | undefined): number {
  const person = personId == null ? undefined : personOf(w, personId);
  return person === undefined ? w.pack.params.fame.centre : person.repIndustry;
}

/** Fame in stars, 1 to 5 by halves. */
export function fameStars(fame: number): number {
  return Math.round((1 + 4 * fame) * 2) / 2;
}

/**
 * What a fame brings in sales each month to a young company it leads: the rate that,
 * month upon month, makes the yearly gain of its stars (`team.effects.fameSalesY`).
 */
export function fameSalesM(w: World, fame: number): number {
  const table = w.pack.params.team.effects.fameSalesY;
  const at = Math.min(1, Math.max(0, fame)) * (table.length - 1);
  const star = Math.min(table.length - 2, Math.floor(at));
  const yearly = table[star]! + (at - star) * (table[star + 1]! - table[star]!);
  return (1 + yearly) ** (1 / 12) - 1;
}

/** What somebody new to the world starts with: from the seed and their id, never from the generator. */
export function initialFame(w: World, personId: Id): number {
  const [lo, hi] = w.pack.params.fame.initial;
  return lo + (hi - lo) * hash01(w.seed, personId, FAME_DRAW);
}

/**
 * Fame after a gain. Above `gainsShrinkAbove` each success adds less than the one before,
 * down to `gainAtTop` of it at the very top: the best known are heard of already, and five
 * stars take a long run of successes. A gain counts the same all at once or in many small ones.
 */
function gained(w: World, fame: number, gain: number): number {
  const { gainsShrinkAbove: knee, gainAtTop } = w.pack.params.fame;
  const rest = gain - Math.max(0, knee - fame);
  if (rest <= 0 || gainAtTop === 1) return Math.min(1, fame + gain);
  // The part that counts falls in a straight line from the knee to the top; it would come to nothing a little beyond it.
  const nothing = knee + (1 - knee) / (1 - gainAtTop);
  return Math.min(1, nothing - (nothing - Math.max(fame, knee)) * Math.exp(-rest / (nothing - knee)));
}

/** By how much something that happens to somebody changes their fame, within 0..1; what is lost is lost in full, however high. By character it counts more, or less. */
export function fameChange(w: World, personId: Id, delta: number): number {
  const fame = fameOf(w, personId);
  return moved(w, fame, delta * (1 + leverOf(w, personId, delta > 0 ? 'fameUp' : 'fameDown', null))) - fame;
}

const moved = (w: World, fame: number, delta: number) => (delta > 0 ? gained(w, fame, delta) : Math.max(0, fame + delta));

/** Changes the fame of a living person by something that has happened to them; of the player, says which of their traits have made more or less of it. */
export function bumpFame(w: World, personId: Id, delta: number): TraitMark[] {
  const person = w.persons[personId];
  if (person === undefined || person.deathDay !== null) return [];
  const before = person.repIndustry;
  const after = () => moved(w, before, delta * (1 + leverOf(w, personId, delta > 0 ? 'fameUp' : 'fameDown', null)));
  const marks = personId === w.playerId ? noted(w, 'fame', movedBy(w, () => inStars(after()))) : [];
  person.repIndustry = after();
  return marks;
}

/** Lead fame of a company, 0..1: mostly its CEO's, partly its Chair's (the CEO again without a Chair). */
export function leadFame(w: World, c: Company): number {
  const { chairFameWeight } = w.pack.params.team.effects;
  const ceo = fameOf(w, c.ceoId);
  const chairId = c.board?.chairId ?? null;
  return chairId === null ? ceo : (1 - chairFameWeight) * ceo + chairFameWeight * fameOf(w, chairId);
}

export type FameEvent = 'ipo' | 'soldWell' | 'bankrupt' | 'liquidated';

/**
 * What happens to a company is the doing of those at its top: all of it the CEO's,
 * part of it the Chair's and each executive's. Whoever holds two of those posts
 * counts once, for the higher one. The merit of a sale or of a listing is as much theirs as they
 * have had the time to earn it (`meritOf`); a failure is answered for in full by whoever is there. Of the player it says which of their traits have told on it.
 */
export function onCompanyEvent(w: World, c: Company, event: FameEvent): TraitMark[] {
  const { events } = w.pack.params.fame;
  const counted: Id[] = [], marks: TraitMark[] = [];
  for (const { personId, share, from } of topPostsOf(w, c)) {
    if (counted.includes(personId)) continue;
    counted.push(personId);
    const part = isMerit(event) && countsTheirTime(w, personId) ? meritOf(w, c, personId, event) : event === 'soldWell' && countsWhatIsKept(w) ? share * keptSince(w, c, from) : share;
    marks.push(...bumpFame(w, personId, events[event] * part));
  }
  return marks;
}
const isMerit = (event: FameEvent): event is 'ipo' | 'soldWell' => event === 'ipo' || event === 'soldWell';

/** A post at the top of a company, with what part of its results is of who holds it. */
interface TopPost { personId: Id; share: number; from: Day; to: Day }
/** The posts at the top as they are held today, the highest first. */
function topPostsOf(w: World, c: Company): TopPost[] {
  const { chairShare, execShare } = w.pack.params.fame, { board } = c;
  return [
    { personId: c.ceoId, share: 1, from: c.ceoSinceDay, to: w.day },
    ...(board === null || board.chairId === null ? [] : [{ personId: board.chairId, share: chairShare, from: board.chairSinceDay ?? c.foundedDay, to: w.day }]),
    ...Object.values(c.execs).flatMap((exec) => (exec === null ? [] : [{ personId: exec.personId, share: execShare, from: exec.sinceDay, to: w.day }])),
  ];
}
/** Those that somebody has had there until some day, as far as the world remembers (`noteCareer`): of any company of the player, and of the others only of a listed or established one. */
function pastTopPosts(w: World, c: Company, personId: Id): TopPost[] {
  const { chairShare, execShare } = w.pack.params.fame, shares: Partial<Record<RoleKind, number>> = { ceo: 1, chair: chairShare, cLevel: execShare };
  return (w.careers[personId] ?? []).flatMap(({ companyId, kind, from, chairSince, to }) => {
    const share = shares[kind];
    return companyId !== c.id || share === undefined ? [] : [{ personId, share, from: kind === 'chair' ? chairSince ?? from : from, to }];
  });
}
const postsThere = (w: World, c: Company, personId: Id): TopPost[] => [...topPostsOf(w, c).filter((post) => post.personId === personId), ...pastTopPosts(w, c, personId)];

/**
 * How much of what a company has come to is of somebody at its top, 0..1. It grows with the time they have had there, and is whole after a year (`DAYS_IN_POST`), or once they have been there for as long as the company
 * itself: who comes on the day of a sale has done nothing for it. All the days count, also those of a post they had left and have come back to; and those in a higher post count for a lower one, so that nobody has
 * less merit for having risen. Of a sale, also only as much as they have kept (`keptSince`), from the first of the days that count.
 */
export function meritOf(w: World, c: Company, personId: Id, event: 'ipo' | 'soldWell'): number {
  const posts = postsThere(w, c, personId);
  return Math.max(0, ...[...new Set(posts.map(({ share }) => share))].map((least) => {
    const { part, sinceDay } = timeOf(w, c, posts.filter(({ share }) => share >= least));
    return least * part * (event === 'soldWell' ? keptSince(w, c, sinceDay) : 1);
  }));
}
/** The same of time alone, for who leads the company or chairs it: which part of what it takes they have been one or the other. */
export const timeAtTheHead = (w: World, c: Company, personId: Id): number =>
  timeOf(w, c, postsThere(w, c, personId).filter(({ share }) => share >= w.pack.params.fame.chairShare)).part;
/** Which part of the time it takes those posts make, each day once, from the last one back; and the day on which it begins. */
function timeOf(w: World, c: Company, posts: readonly TopPost[]): { part: number; sinceDay: Day } {
  const whole = Math.min(DAYS_IN_POST, w.day - c.foundedDay);
  let [days, sinceDay] = [0, w.day];
  for (const { from, to } of [...posts].sort((a, b) => b.to - a.to || a.from - b.from)) {
    if (days >= whole) break;
    const first = Math.max(from, c.foundedDay);
    days += Math.max(0, Math.min(to, sinceDay) - first);
    sinceDay = Math.min(sinceDay, first);
  }
  return { part: days >= whole ? 1 : days / whole, sinceDay };
}

/** Whether the company has had a good year, whoever led it: no trouble, and a profit or more sales. */
export function hasDoneWell(c: Company): boolean {
  const sales = revenueByYear(c.history);
  return c.distressMonths === 0 && (annualProfit(c) > 0 || (sales !== null && sales.last > sales.before));
}
/** The same under who has led it for all of the year. */
export const hasLedWell = (w: World, c: Company): boolean => w.day - c.ceoSinceDay >= DAYS_IN_POST && hasDoneWell(c);

/**
 * Whether for how long somebody has been there, and what they have made of the company, is looked at when it is sold or listed: of who is played in any game; of the others in those begun since there is public life. In
 * those of before they go on as they did: what they have made of it is looked at since the world has groups of its own, and for how long is not. Nor in the years before a game begins, which are played as they always were while the world is made.
 */
const countsTheirTime = (w: World, personId: Id): boolean => personId === w.playerId || (w.pack.params.publicLife.reach === 'world' && w.day > w.startDay);
const countsWhatIsKept = (w: World): boolean => w.pack.params.holding.reach === 'world';

/** The part of what a company was worth down to which whoever has emptied it has no merit left in selling it. */
const EMPTIED = 0.5;

/**
 * How much of the merit of selling a company well is of who came to a post there on that day, 0..1: all of it if it is worth no less than it was then, nothing if it is worth half or less, and in proportion
 * in between (R249). By what its accounts keep of the month in which they came, or of the first there is; all of it for who has been there since it was founded.
 */
function keptSince(w: World, c: Company, sinceDay: Day): number {
  if (sinceDay <= c.foundedDay) return 1;
  const then = (c.history.filter(({ day }) => day <= sinceDay).at(-1) ?? c.history[0])?.valuation ?? 0;
  return then <= 0 ? 1 : Math.min(1, Math.max(0, (trueValuation(w, c) / then - EMPTIED) / (1 - EMPTIED)));
}

/** What a year at the head of the company brings its CEO, once they have led it for a year. */
function yearAtTheHead(w: World, c: Company): number {
  if (w.day - c.ceoSinceDay < DAYS_IN_POST) return 0;
  const { healthyCeo, doubled } = w.pack.params.fame.yearly;
  const sales = revenueByYear(c.history);
  const twice = sales !== null && sales.last >= 2 * sales.before;
  return (hasLedWell(w, c) ? healthyCeo : 0) + (twice ? doubled : 0);
}

/**
 * Each 1 January: what the year brought to those who lead companies and to the
 * richest, then everybody's drift towards the centre, then a point of the player's
 * career. It draws nothing at random.
 */
export function stepFameYear(w: World): void {
  const { fame } = w.pack.params;
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    const gain = yearAtTheHead(w, c);
    if (gain !== 0) bumpFame(w, c.ceoId, gain);
  }
  for (const { personId } of richestPersons(w, Math.max(1, Math.round(fame.richListPerCompany * w.companyIds.length)))) {
    bumpFame(w, personId, fame.yearly.richList);
  }
  // Each on their own: the order does not matter.
  for (const person of everyPerson(w)) {
    // With time alone it goes the same way for all.
    if (person.deathDay === null) person.repIndustry = moved(w, person.repIndustry, fame.driftY * (fame.centre - person.repIndustry));
  }
  if (w.playerId !== null && w.player !== null) {
    const { playerId: personId } = w;
    w.player.careerHistory.push({ day: w.day, personId, fame: fameOf(w, personId), abilities: ABILITIES.map((ability) => abilityOf(w, personId, ability).now) });
  }
}
