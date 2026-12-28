/**
 * Players who last longer than a life: who has a family and leaves it what they have, and who makes a trick of wills, gifts, retiring and dying to lose nothing by it. As everyone in this folder they
 * read views and send commands; where a page of what one leaves is not there yet (Task 19) they read what it will show, worked out by the same functions (`willPreview`, `giftTerms`, `retirementTerms`).
 * What is measured is the truth, and of the whole family, with the tax that is still due taken off: money given to a child is not lost, nor hidden.
 */
import {
  addPlayer, advanceDay, applyCommand, balance, checkInvariants, companiesOf, createWorld, familyView, headerView, loadDataPack, netWorth, personView, portfolioView, transfer, WORLD, ymd,
} from '../../src/engine';
import type { Bequest, Cents, Command, Id, World } from '../../src/engine';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { duesOf } from '../../src/engine/estateTax';
import { giftTerms } from '../../src/engine/gifts';
import { isMinor, relationOf } from '../../src/engine/kin';
import { WHOLE } from '../../src/engine/legacy';
import { age } from '../../src/engine/people';
import { retirementTerms } from '../../src/engine/succession';
import { basisOf } from '../../src/engine/basis';
import type { Rule, Week } from './board';
import { netOf, netOfFamily } from './estates';
import { besides, home } from './family';
import type { Count, HomeRule } from './family';
import { game, now } from './games';
import { careful, DAYS_PER_YEAR, soakSeeds, STRATEGIES, promiseYears } from './players';
import type { GameOptions } from './players';

const done = (w: World, cmd: Command): boolean => applyCommand(w, cmd).ok;

// ---- What is seen of a dynasty

/** One passage: who comes after, how old, and what it was for the family. */
export interface Passed {
  year: number;
  why: 'inherited' | 'chosen' | 'retired';
  /** Ages of who leaves and of who goes on. */
  ages: [number, number];
  /** Stars of the best ability of who goes on, as their page shows it; null where it does not. */
  best: number | null;
  /** What who leaves had, and who goes on has the day after, as a part of all that people in the world have. */
  shares: [number, number];
  /** What was divided, the tax on it, and what the shares had cost, before and after: the gain that is still to be taxed does not move. */
  left: Cents;
  tax: Cents;
  cost: [Cents, Cents];
}

export interface DynastyGame {
  seed: number;
  start: Cents;
  /** Every ten years, what the family has in all, times the start, and as a part of what all people in the world have. */
  worth: number[];
  share: number[];
  /** What is left once all is sold and every tax paid, times the start: of the family, and of who is played. */
  net: number[];
  mine: number[];
  passed: Passed[];
  bankrupt: boolean;
  ended: boolean;
  taxPaid: Cents;
  did: Record<string, number>;
}

/** Who is of the family today, who is played included: those of whom the player is told, and not who has parted from them. */
export function familyOf(w: World): Id[] {
  const me = w.playerId!;
  return Object.values(w.persons).filter(({ id, deathDay, kin }) => deathDay === null && (id === me || (kin !== undefined && !['former', null].includes(relationOf(w, me, id))))).map(({ id }) => id);
}
/** What each really has, less the tax they still owe. */
const ownOf = (w: World, id: Id): Cents => netWorth(w, id) - duesOf(w, id);
export const worthOfFamily = (w: World): Cents => familyOf(w).reduce((sum, id) => sum + ownOf(w, id), 0);
const worthOfAll = (w: World): Cents => Object.values(w.persons).reduce((sum, { id, deathDay }) => (deathDay === null ? sum + Math.max(0, netWorth(w, id)) : sum), 0);
/** What the shares of all of them have cost, as far as it is known. */
const costOf = (w: World, ids: readonly Id[]): Cents => ids.reduce((sum, id) => sum + companiesOf(w, id).reduce((all, companyId) => all + (basisOf(w, id, companyId) ?? 0), 0), 0);
function bestStars(w: World, id: Id): number | null {
  const stars = (personView(w, w.playerId!, id)?.abilities ?? []).map(({ range }) => (range.low + range.high) / 2);
  return stars.length === 0 ? null : Math.max(...stars);
}

// ---- A way of living for generations

export interface Line {
  /** What each of them does with the money and at home; begun anew for whoever comes to be played. */
  life: HomeRule;
  /** Once a month: what they arrange for after them. */
  arranges?: (count: Count) => (w: World, me: Id, month: number) => void;
  /** Who is played never dies, and stays sixty: one long life, to be held against many. */
  immortal?: boolean;
  /** As whom they go on, of those who may be; the first, if they do not say. */
  chooses?: (w: World, playable: readonly Id[]) => Id;
}

export interface DynastyOptions extends Partial<Pick<GameOptions, 'start' | 'who' | 'adjust'>> { years?: number; scale?: number; endowment?: Cents; age?: number; arrange?: (w: World, me: Id) => void; look?: (w: World, year: number) => void }

/** As old as somebody can be who still is all that they were. */
const STAYS = 60;

/** Not a day older than that, and with the years that an old game promises: nobody is seriously ill in them. */
function staysAlive(w: World, id: Id): void {
  if (age(w, w.persons[id]!) > STAYS) w.persons[id]!.birthDay += Math.round(DAYS_PER_YEAR);
  promiseYears(w);
}

/** Plays a dynasty in one world, for so many years or until nobody is left. */
export function playDynasty(line: Line, { seed, years = 120, scale = 1, endowment = 0, age: begins = 30, start: from = 'medium', who, adjust, arrange, look }: DynastyOptions & { seed: number }): DynastyGame {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale }), did: Record<string, number> = {};
  const count: Count = (what, times = 1) => { did[what] = (did[what] ?? 0) + times; };
  adjust?.(w);
  const first = addPlayer(w, { firstName: 'Paola', lastName: 'Attenti', sex: 'f', age: begins, start: from, ...who });
  if (endowment > 0) transfer(w, WORLD, first, endowment, 'seed');
  arrange?.(w, first);
  const start = headerView(w, first).cash;
  const seen: DynastyGame = { seed, start, worth: [], share: [], net: [], mine: [], passed: [], bankrupt: false, ended: false, taxPaid: 0, did };
  const begin = (): Week => line.life(count)(seed, headerView(w, w.playerId!).cash);
  let live = begin(), arranges = line.arranges?.(count), head = first, since = 0;
  let before = snapshot(w);

  /** Whoever is played now is not who was: written down, and they begin their own life. */
  const follow = (year: number): void => {
    const { parts, why } = { parts: before.parts, why: w.dynasty!.heads.at(-1)!.why as Passed['why'] };
    const me = w.playerId!, all = worthOfAll(w);
    seen.passed.push({
      year, why, ages: [before.age, age(w, w.persons[me]!)], best: bestStars(w, me), shares: [before.own / all, ownOf(w, me) / all],
      left: parts.left, tax: parts.tax, cost: [before.cost, costOf(w, familyOf(w))],
    });
    count(`passages, ${why}`);
    [live, arranges, head, since] = [begin(), line.arranges?.(count), me, 0];
  };

  for (let year = 1, day = 0; year <= years; year++) {
    for (const last = Math.round(year * DAYS_PER_YEAR); day < last; day++) {
      if (line.immortal === true) staysAlive(w, head);
      // While they are still there: who is dead is of the family no more. Every day only of whoever is about to go, for it takes long.
      if (ymd(w.day).d === 1 || w.persons[head]!.ills?.some(({ id }) => id === 'lastStretch') === true) before = snapshot(w);
      advanceDay(w);
      if (w.passing !== null) {
        const { playable, parts } = w.passing;
        before.parts = { left: parts.reduce((sum, { value }) => sum + value, 0), tax: parts.reduce((sum, { tax }) => sum + tax, 0) };
        const personId = line.chooses?.(w, playable) ?? playable[0]!;
        if (!done(w, { c: 'chooseHeir', personId })) throw new Error(`cannot go on as ${personId}`);
      }
      if (w.playerId !== head) follow(year);
      for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) if (w.news[i]!.kind === 'taxSale' || w.news[i]!.kind === 'playerForcedSale') count(`sold in a hurry, ${w.news[i]!.kind}`);
      if (w.player!.gameOver) break;
      if (day % 7 === 0) live(w, head, since++);
      if (ymd(w.day).d !== 1) continue;
      const terms = arranges === undefined ? null : retirementTerms(w);
      arranges?.(w, head, 12 * ymd(w.day).y + ymd(w.day).m);
      if (w.playerId !== head) {
        before.parts = { left: terms!.parts.reduce((sum, { value }) => sum + value, 0), tax: terms!.tax };
        follow(year);
      }
    }
    if (w.player!.gameOver) {
      seen.ended = w.dynasty?.ended !== undefined;
      seen.bankrupt = !seen.ended;
      break;
    }
    look?.(w, year);
    if (year % 10 !== 0) continue;
    const worth = worthOfFamily(w);
    seen.worth.push(worth / start);
    seen.net.push(netOfFamily(w) / start);
    seen.mine.push(netOf(w, w.playerId!) / start);
    seen.share.push(worth / worthOfAll(w));
  }
  seen.taxPaid = w.player!.taxPaidTotal;
  const problems = checkInvariants(w);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return seen;
}

/** Of the day before a passage, for who measures; what all the others have is asked once it has come, for it takes long. */
function snapshot(w: World): { age: number; own: Cents; cost: Cents; parts: { left: Cents; tax: Cents } } {
  const me = w.playerId!;
  return { age: age(w, w.persons[me]!), own: ownOf(w, me), cost: costOf(w, familyOf(w)), parts: { left: 0, tax: 0 } };
}

/** The same in each of those worlds: prints what came of it, and gives it all. */
export function playDynasties(name: string, line: Line, seeds: readonly number[], options: DynastyOptions = {}): DynastyGame[] {
  const { years = 120, scale = 1 } = options;
  const games = seeds.flatMap((seed) => game(`${now.file()} > the dynasty of "${name}", ${years} years, scale ${scale}, ${options.endowment ?? 0} more, seed ${seed}`, () => playDynasty(line, { seed, ...options })) ?? []);
  if (games.length === 0) return games;
  const say = (what: string, of: (g: DynastyGame) => string | number) => console.log(`${name}, ${what}:`, games.map(of).join(' '));
  say('part of the wealth of all, in thousandths, every ten years', ({ share }) => share.map((one) => (1000 * one).toFixed(2)).join(','));
  say('what the family has once all is sold, and who is played, times the start, every twenty years', ({ net, mine }) => net.flatMap((one, i) => (i % 2 === 1 ? [`${one.toFixed(2)}/${mine[i]!.toFixed(2)}`] : [])).join(',') || '-');
  say('passages: year, age of who leaves and who comes', ({ passed }) => passed.map(({ year, ages, why }) => `${year}:${ages.join('>')}${why === 'retired' ? 'r' : ''}`).join(',') || '-');
  say('tax on each, as a part of what was left', ({ passed }) => passed.map(({ left, tax }) => (left > 0 ? (tax / left).toFixed(2) : '-')).join(',') || '-');
  say('how it ended', ({ bankrupt, ended }) => (bankrupt ? 'X' : ended ? 'nobody' : '-'));
  for (const what of [...new Set(games.flatMap(({ did }) => Object.keys(did)))].sort()) say(what, ({ did }) => did[what] ?? 0);
  return games;
}
export const dynastySeeds = soakSeeds;

/** At each passage, by which part of what the one before had the next has more, or less, on the wealth of the world: the mean of them all, in the same measure for who does well and who does not. */
export const keptAtPassage = (games: readonly DynastyGame[]): number => {
  const all = games.flatMap(({ passed }) => passed.filter(({ shares: [had] }) => had > 0).map(({ shares: [had, has] }) => Math.log(Math.max(1e-6, has / had))));
  return Math.exp(all.reduce((sum, one) => sum + one, 0) / all.length);
};
/** One against the other after so many years, world by world: only those in which both are still there. */
export function dynastyRatio(some: readonly DynastyGame[], others: readonly DynastyGame[], year: number): number {
  const at = year / 10 - 1;
  const logs = some.flatMap(({ seed, share }) => {
    const other = others.find((one) => one.seed === seed)?.share[at];
    return share[at] === undefined || other === undefined ? [] : [Math.log(Math.max(1e-9, share[at]) / Math.max(1e-9, other))];
  });
  return logs.length === 0 ? NaN : Math.exp(logs.reduce((sum, one) => sum + one, 0) / logs.length);
}
/** In how many of those games it has been done at least so many times. */
export const triedByDynasty = (games: readonly DynastyGame[], what: string, times = 1): number => games.filter(({ did }) => (did[what] ?? 0) >= times).length;

// ---- What they arrange

const childrenOf = (w: World, me: Id): Id[] => (familyView(w, me)?.children ?? []).map(({ person }) => person.id);
/** Writes that will, if it is not the one there is. */
function writes(w: World, me: Id, heirId: Id | null, rest: Bequest[], count: Count): void {
  const old = w.wills[me];
  if (old !== undefined && old.heirId === heirId && JSON.stringify(old.rest) === JSON.stringify(rest)) return;
  if (done(w, { c: 'writeWill', will: { heirId, shares: {}, cash: [], rest } })) count('wills');
}
/** In thousandths, the same to each; the first has what is left over. */
export const alike = (ids: readonly Id[]): Bequest[] => ids.map((id, i) => [id, Math.floor(WHOLE / ids.length) + (i === 0 ? WHOLE % ids.length : 0)]);
/** Pays what is still due of a tax as soon as the cash there is leaves enough for a year. */
function paysTax(w: World, me: Id, count: Count): void {
  for (const { personId, fromId, left } of [...w.taxDue]) if (personId === me && balance(w, me) > 1.5 * left && done(w, { c: 'payTaxDue', fromId })) count('taxes paid ahead');
}
/** Retires to that heir, on the terms of today. */
function retires(w: World, heirId: Id | undefined, count: Count): boolean {
  const terms = heirId === undefined ? null : retirementTerms(w);
  if (terms === null || !terms.heirs.includes(heirId!) || !done(w, { c: 'retire', heirId: heirId!, tax: terms.tax })) return false;
  count('retirements');
  return true;
}
/** Grown children, the best first, by what their pages say. */
const byAbility = (w: World, ids: readonly Id[]): Id[] => {
  const best = new Map(ids.map((id) => [id, bestStars(w, id) ?? 0]));
  return [...ids].sort((a, b) => best.get(b)! - best.get(a)! || a - b);
};

// ---- Who lives for generations

/** Marries, has children, looks after their money with some sense, and leaves it to them alike. */
export const dynast: Line = {
  life: besides(() => careful(), home()),
  arranges: (count) => (w, me, month) => {
    paysTax(w, me, count);
    const children = childrenOf(w, me);
    if (month % 12 === 1 && children.length > 0) writes(w, me, children[0]!, alike(children), count);
  },
};

/**
 * Lives so until the age at which one may retire, and from then on keeps all there is and sells nothing: as relatives do with what they are left or given. Young companies kept for ever come to be worth many times
 * what they are for who sells them once they have grown, so whoever divides a fortune among relatives has to be held against this, or it would look as if dying or giving paid.
 */
const YEARS_AT_WORK = 30;
export const thenKeeps = (life: Rule): Rule => (seed, cash) => {
  const live = life(seed, cash);
  return (w, me, week) => { if (week < YEARS_AT_WORK * 52) live(w, me, week); };
};
/** The same hands, whatever they do with the money: one life without end; many, each leaving all of it to one child; and many, leaving it to all alike. */
export const longLife = (life: Rule): Line => ({ life: besides(life, home()), immortal: true });
export const toOne = (life: Rule): Line => ({
  life: besides(life, home()),
  arranges: (count) => (w, me, month) => {
    paysTax(w, me, count);
    const [eldest] = childrenOf(w, me);
    if (month % 12 === 1 && eldest !== undefined) writes(w, me, eldest, [[eldest, WHOLE]], count);
  },
});
export const toAll = (life: Rule): Line => ({ ...dynast, life: besides(life, home()) });

/** Two children, a little of every listed company, and nothing more. */
export const idleDynasty: Line = { life: besides(STRATEGIES.index as Rule, home({ children: 2, givesWork: false })) };

/** Six children, and everything to the best of them. */
export const bestChild: Line = {
  life: besides(() => careful(), home({ children: 6 })),
  arranges: (count) => (w, me, month) => {
    paysTax(w, me, count);
    if (month % 12 !== 1) return;
    const [best] = byAbility(w, childrenOf(w, me));
    if (best === undefined) return;
    if (childrenOf(w, me).length > 1) count('years with a choice of heirs');
    writes(w, me, best, [[best, WHOLE]], count);
  },
  chooses: (w, playable) => byAbility(w, playable)[0]!,
};

/** What of their cash somebody gives at once, keeping the rest for the tax and to live on. */
const GIVEN = 0.5;
/** Gives that much of what they have to the children, one after the other, as long as it may be. */
function givesAway(w: World, me: Id, part: number, count: Count): void {
  const children = childrenOf(w, me).filter((id) => !isMinor(w, id));
  if (children.length === 0) return;
  const gives = (to: Id, companyId: Id | null, amount: number): void => {
    const { tax, block } = giftTerms(w, me, to, companyId, amount);
    if (block === null && done(w, { c: 'give', to, companyId, amount, tax })) count('gifts');
  };
  portfolioView(w, me).forEach(({ companyId, shares }, i) => gives(children[i % children.length]!, companyId, Math.floor(part * shares)));
  gives(children[0]!, null, Math.floor(part * GIVEN * Math.max(0, balance(w, me))));
}

/** Gives early, and retires at sixty, or at the first illness after that: whatever may be done so as to leave less on the day it is taxed. */
export const taxDodger: Line = {
  life: besides(() => careful(), home()),
  arranges: (count) => (w, me, month) => {
    const mine = age(w, w.persons[me]!), children = childrenOf(w, me).filter((id) => !isMinor(w, id));
    if (mine >= 50 && month % 12 === 1) givesAway(w, me, 0.2, count);
    const isIll = (familyView(w, me)?.health ?? []).some(({ person, conditions }) => person.id === me && conditions.length > 0);
    if (mine >= 60 && (isIll || mine >= 66)) retires(w, children[0], count);
  },
};

/** Buys the largest listed companies and never sells a share, but to live on: the gain waits for who comes after. */
export const gainWasher: Line = {
  life: besides(STRATEGIES.index as Rule, home()),
  arranges: dynast.arranges!,
};

/** Everything to the children, and then a life beyond their means until there is nothing left. */
export const parker: Line = {
  life: besides(() => careful(), home()),
  arranges: (count) => (w, me, month) => {
    if (age(w, w.persons[me]!) < 55) return;
    if (month % 12 === 1) givesAway(w, me, 1, count);
    if (month % 12 === 2 && done(w, { c: 'setLifestyle', level: 2 })) count('years of living beyond their means');
  },
};

/** Marries as anybody does, and has no children. */
export const withoutChildren: Line = { life: besides(() => careful(), home({ children: 0 })) };

/** Marries whoever is oldest, for what they leave. */
export const serialWidow: Line = {
  life: besides(() => careful(), home({ children: 0, sex: null, pick: (_, __, offers) => [...offers].sort((a, b) => b.age - a.age)[0] })),
};

/** Goes on as somebody else as soon as may be. */
export const relay = (life: HomeRule): Line => ({
  life: besides((seed, cash) => life(() => undefined)(seed, cash), home()),
  arranges: (count) => (w, me) => {
    if (age(w, w.persons[me]!) >= 60) retires(w, childrenOf(w, me).find((id) => !isMinor(w, id)), count);
  },
});
