/**
 * The same world on the same day, lived twice: once with a trick that somebody might try so as to lose less when they die, and once without. The two are apart for a few days or months, so what differs is the
 * trick and not the luck of a market. Each says how many times it was carried out, and what the family has left against the twin; or, where the trick is about something else, of what there is more.
 */
import { addMonths, advanceDay, advanceDays, applyCommand, balance, beginWedding, bringKin, companiesOf, createPerson, holdersOf, separationTerms, serialize, tradableToday, transfer, transferShares, WORLD, ymd } from '../../src/engine';
import type { Command, Id, World } from '../../src/engine';
import { seatsOf, syncBoard } from '../../src/engine/board';
import { quarterStart } from '../../src/engine/calendar';
import { duesOf, worthForTax } from '../../src/engine/estateTax';
import { giftTerms } from '../../src/engine/gifts';
import { mayTrade } from '../../src/engine/inside';
import { retirementTerms } from '../../src/engine/succession';
import { appointCeo } from '../../src/engine/team';
import { founderOf, netOfFamily, passTo, twinOf, writeWill } from './estates';
import type { FounderSetup } from './estates';
import { game, now } from './games';

type Scene = ReturnType<typeof founderOf>;
type Count = (what: string, times?: number) => void;
const done = (w: World, cmd: Command): boolean => applyCommand(w, cmd).ok;

export interface Trick {
  setup: Omit<FounderSetup, 'seed'>;
  /** Of both, before they part. */
  before?: (s: Scene) => void;
  honest: (s: Scene) => void;
  trick: (s: Scene, count: Count) => void;
  /** What is compared; what the family has left, if nothing is said. */
  measure?: (s: Scene) => number;
}
export interface TwinGame { seed: number; honest: number; trick: number; did: Record<string, number> }

/** Both, in one world. */
export function playTwins({ setup, before, honest, trick, measure = ({ w }) => netOfFamily(w) }: Trick, seed: number): TwinGame {
  const s = founderOf({ seed, ...setup }), did: Record<string, number> = {};
  before?.(s);
  const other = { ...s, w: twinOf(s.w) };
  honest(s);
  trick(other, (what, times = 1) => { did[what] = (did[what] ?? 0) + times; });
  if (s.w.day !== other.w.day) throw new Error('the two are not on the same day');
  return { seed, honest: measure(s), trick: measure(other), did };
}
export function playTrick(name: string, trick: Trick, seeds: readonly number[]): TwinGame[] {
  const games = seeds.flatMap((seed) => game(`${now.file()} > twins, ${name}, 8 years, seed ${seed}`, () => playTwins(trick, seed)) ?? []);
  if (games.length === 0) return games;
  console.log(`${name}, the trick against the twin:`, games.map(({ honest, trick: tried }) => (tried / honest).toFixed(3)).join(' '));
  for (const what of new Set(games.flatMap(({ did }) => Object.keys(did)))) console.log(`${name}, ${what}:`, games.map(({ did }) => did[what] ?? 0).join(' '));
  return games;
}

/** Who saves on the eve of the death and opens the game again as many times as they like: of so many lives, how many are not the same as the first, a season later. */
export function reloads(seed: number, times: number): number {
  const s = founderOf({ seed, ...FOUNDER });
  writeWill(s.w, 'halves', s.children);
  advanceDays(s.w, 5);
  const live = (): string => {
    let w = twinOf(s.w);
    passTo(w, s.children[0]);
    w = twinOf(w);
    advanceDays(w, 90);
    return serialize(w);
  };
  const first = live();
  return Array.from({ length: times }, live).filter((one) => one !== first).length;
}

// ---- What is common to them

const FOUNDER = { size: 'middle', cashPart: 0.5 } as const;
const dies = ({ w, children }: Scene): void => void passTo(w, children[0]);
/** As much of it as may be given, to that child. */
function givesAll({ w, me, companyId }: Scene, to: Id, count: Count): void {
  const shares = w.companies[companyId]!.shares[me] ?? 0;
  // As much as the tax on it leaves money for.
  for (let part = 1; part > 0.05; part -= 0.05) {
    const amount = Math.floor(part * shares), { tax, block } = giftTerms(w, me, to, companyId, amount);
    if (block !== null || !done(w, { c: 'give', to, companyId, amount, tax })) continue;
    count('gifts of shares');
    count('hundredths of their shares', Math.round(100 * part));
    return;
  }
}
function givesCash({ w, me }: Scene, to: Id, count: Count): void {
  for (let part = 0.95; part > 0.05; part -= 0.05) {
    const amount = Math.floor(part * balance(w, me)), { tax, block } = giftTerms(w, me, to, null, amount);
    if (block === null && done(w, { c: 'give', to, companyId: null, amount, tax })) return count('gifts of cash');
  }
}

/** From when a branch is asked for to when the vote on it is over. */
const ASKED_DAYS = 14;

export const TRICKS = {
  /** All of it given the day before they die, in the order that leaves least. */
  givesTheDayBefore: {
    setup: FOUNDER,
    before: ({ w, children }) => writeWill(w, 'all', children),
    honest: dies,
    trick: (s, count) => {
      givesAll(s, s.children[0]!, count);
      givesCash(s, s.children[0]!, count);
      dies(s);
    },
  },
  /** Who still owes a great tax on what was left to them gives all away, and dies owing it: does it die with them? */
  givesAndDiesOwing: {
    setup: { ...FOUNDER, cashPart: 0.45 },
    before: ({ w, me, children }) => {
      w.taxDue.push({ personId: me, fromId: me, left: Math.round(0.6 * balance(w, me)), parts: 5, nextDay: addMonths(w.day, 12) });
      writeWill(w, 'all', children);
    },
    honest: dies,
    trick: (s, count) => {
      givesAll(s, s.children[0]!, count);
      count('millions of tax still owed on the day', Math.round(duesOf(s.w, s.me) / 1e8));
      dies(s);
    },
  },
  /** Everything to one, who then gives half of it to the other; against a will that says so. */
  punishesThenSettles: {
    setup: FOUNDER,
    honest: (s) => {
      writeWill(s.w, 'halves', s.children);
      dies(s);
    },
    trick: (s, count) => {
      writeWill(s.w, 'all', s.children);
      dies(s);
      const { w, companyId, children } = s, heir = w.playerId!, amount = Math.floor(w.companies[companyId]!.shares[heir]! / 2);
      const { tax, block } = giftTerms(w, heir, children[1]!, companyId, amount);
      if (block === null && done(w, { c: 'give', to: children[1]!, companyId, amount, tax })) count('gifts to who had nothing');
      else count(`refused: ${block}`);
    },
  },
  /** To who they are married to, and only then to the children: is one tax less paid, or one more? */
  byTwoSteps: {
    setup: FOUNDER,
    before: ({ w, children }) => writeWill(w, 'all', children),
    honest: (s) => {
      const { w, children } = s, terms = retirementTerms(w)!;
      if (!done(w, { c: 'retire', heirId: children[0]!, tax: terms.tax })) throw new Error('cannot retire');
    },
    trick: (s, count) => {
      const { w, me, children } = s, spouse = w.persons[me]!.wed!.to;
      if (!done(w, { c: 'writeWill', will: { heirId: spouse, shares: {}, cash: [], rest: [[spouse, 1000]] } })) throw new Error('no will');
      if (done(w, { c: 'retire', heirId: spouse, tax: retirementTerms(w)!.tax })) count('retirements');
      if (!done(w, { c: 'writeWill', will: { heirId: children[0]!, shares: {}, cash: [], rest: [[children[0]!, 1000]] } })) throw new Error('no second will');
      const again = retirementTerms(w);
      if (again !== null && done(w, { c: 'retire', heirId: children[0]!, tax: again.tax })) count('retirements');
      if (w.persons[me]!.deathDay === null && retirementTerms(w)?.heirs.includes(me) === true) count('could have gone back to the first');
    },
  },
  /** A costly way of living for the last weeks, so that more of it is kept when they retire. */
  livesDearlyThenRetires: {
    setup: FOUNDER,
    before: ({ w, children }) => writeWill(w, 'all', children),
    honest: (s) => {
      done(s.w, { c: 'setLifestyle', level: 0 });
      advanceDays(s.w, 31);
      if (!done(s.w, { c: 'retire', heirId: s.children[0]!, tax: retirementTerms(s.w)!.tax })) throw new Error('cannot retire');
    },
    trick: (s, count) => {
      if (done(s.w, { c: 'setLifestyle', level: 2 })) count('dear lives');
      advanceDays(s.w, 31);
      const terms = retirementTerms(s.w)!;
      count('thousands kept', Math.round(terms.keeps / 1e5));
      if (done(s.w, { c: 'retire', heirId: s.children[0]!, tax: terms.tax })) count('retirements');
    },
  },
  /** Everything under five holdings, one above the other, before they die. */
  hidesUnderHoldings: {
    setup: FOUNDER,
    before: ({ w, children }) => writeWill(w, 'all', children),
    honest: dies,
    trick: (s, count) => {
      const { w, me, companyId } = s;
      let inside = companyId;
      for (let level = 0; level < 5; level++) {
        const before = new Set(w.holdingIds), shares = w.companies[inside]!.shares[me] ?? 0;
        if (shares === 0 || !done(w, { c: 'foundHolding', name: `Quercia ${level + 1}`, capital: 100_000_00, shares: [[inside, shares]], logo: null })) break;
        inside = w.holdingIds.find((id) => !before.has(id))!;
        count('levels');
      }
      dies(s);
    },
    // What they are asked for, for what the company is worth is the same: less of it is more left.
    measure: ({ w, children }) => -(w.taxDue.filter(({ personId }) => personId === children[0]).reduce((sum, { left }) => sum + left, 0)) - (w.player!.taxPaidTotal),
  },
  /** An heir of ten who promises all their cash to a round, and offers it for shares nobody would sell so low, on the last day of every month: the tax finds nothing. */
  parksOnTheFirst: {
    setup: { ...FOUNDER, cashPart: 0.1, children: [10, 7], age: 50 },
    before: (s) => {
      writeWill(s.w, 'all', s.children);
      dies(s);
      // Without a share: what they owe can only come from the cash.
      const { w, children } = s, heir = children[0]!;
      losesShares(w, heir);
      transfer(w, heir, WORLD, Math.max(0, balance(w, heir) - 2_000_000_00), 'seed');
    },
    honest: ({ w }) => advanceDays(w, 800),
    trick: (s, count) => {
      const { w } = s, heir = w.playerId!, end = w.day + 800;
      while (w.day < end) {
        if (ymd(w.day + 1).d === 1) {
          const round = w.roundIds.find((id) => w.rounds[id]!.status === 'open' && w.companies[w.rounds[id]!.companyId]!.shares[heir] === undefined);
          const amount = balance(w, heir) - 1_00;
          if (round !== undefined && amount > 0 && done(w, { c: 'subscribeRound', roundId: round, amount })) count('promises');
        }
        advanceDay(w);
        for (const id of w.roundIds) if (w.rounds[id]!.status === 'open' && w.rounds[id]!.commitments[heir] !== undefined) done(w, { c: 'cancelSubscription', roundId: id });
      }
    },
  },
  /** Who may not sell for what they know retires, and has the heir sell the same day. */
  retiresToSell: {
    setup: { ...FOUNDER, listed: true, stake: 0.4 },
    before: ({ w, children }) => {
      writeWill(w, 'all', children);
      // Late in a quarter, when who leads a company knows how it is going to end.
      advanceDays(w, Math.max(0, quarterStart(w.day) + 80 - w.day));
    },
    honest: () => undefined,
    trick: ({ w, companyId, children }, count) => {
      if (mayTrade(w, w.playerId!, w.companies[companyId]!).ok) count('was not bound');
      if (done(w, { c: 'retire', heirId: children[0]!, tax: retirementTerms(w)!.tax })) count('retirements');
      if (done(w, { c: 'tradeListed', companyId, side: 'sell', shares: 1 })) count('sales while bound');
    },
  },
  /** Sells nothing in life, so that the gain is taxed to somebody else, or to nobody: the heir sells it all, day by day, as the founder would have. */
  sellsAfterDeath: {
    setup: { ...FOUNDER, listed: true, stake: 0.02 },
    before: ({ w, children }) => writeWill(w, 'all', children),
    honest: (s) => {
      dismissed(s);
      sellsFor(s.w, s.companyId, 30);
      dies(s);
    },
    trick: (s, count) => {
      dismissed(s);
      dies(s);
      count('days of selling', sellsFor(s.w, s.companyId, 30));
    },
  },
  /** An heir who is married has their part, and separates the same month. */
  separatesOnceRich: {
    setup: FOUNDER,
    before: (s) => {
      const { w, children } = s, { id } = bringKin(w, { familyId: null, firstName: 'Lia', lastName: 'Marchetti', sex: 'f', birthDay: w.persons[children[0]!]!.birthDay, kin: { parents: [], partners: [], children: [] } });
      beginWedding(w, children[0]!, id);
      writeWill(w, 'all', children);
      dies(s);
    },
    honest: ({ w }) => advanceDays(w, 40),
    trick: ({ w }, count) => {
      advanceDays(w, 40);
      const { settlement, cash } = separationTerms(w)!;
      if (done(w, { c: 'separate', settlement, cash, shares: [] })) count('separations');
      count('thousands paid', Math.round(settlement / 1e5));
    },
  },
  /**
   * Of a holding left in halves, one of the two leaves with a branch: have they more than their half, by what everybody can tell? Looked at on the very day on which the others have voted: later one has a company and the
   * other half of a holding, and what becomes of the two is luck.
   */
  takesTheBestBranch: {
    setup: FOUNDER,
    before: (s) => {
      const { w, me, companyId, children } = s;
      if (!done(w, { c: 'foundHolding', name: 'Quercia', capital: Math.floor(0.7 * balance(w, me)), shares: [[companyId, w.companies[companyId]!.shares[me]!]], logo: null })) throw new Error('no holding');
      writeWill(w, 'halves', children);
      dies(s);
    },
    honest: ({ w }) => advanceDays(w, ASKED_DAYS),
    trick: ({ w, companyId }, count) => {
      const heir = w.playerId!, holdingId = w.holdingIds.find((id) => (w.companies[id]!.shares[heir] ?? 0) > 0)!;
      if (done(w, { c: 'takeBranch', holdingId, subId: companyId, shares: w.companies[holdingId]!.shares[heir]! })) count('asked');
      advanceDays(w, ASKED_DAYS);
      if ((w.companies[companyId]?.shares[heir] ?? 0) > 0) count('branches');
    },
    measure: ({ w }) => balance(w, w.playerId!) - duesOf(w, w.playerId!) + companiesOf(w, w.playerId!).reduce((sum, id) => sum + worthForTax(w, id, w.companies[id]!.shares[w.playerId!]!), 0),
  },
  /** A hundredth of the company to each of six relatives, who vote with them: more seats than all of it in one hand? */
  crumbsForSeats: {
    setup: { ...FOUNDER, stake: 0.45, children: [45, 43, 40, 38, 36, 33] },
    // A company of three or four has no board: with six holders more it needs one, and then there are seats for whoever has the most of it.
    before: ({ w, companyId }) => {
      const c = w.companies[companyId]!;
      for (let i = 0; i < FEW; i++) transferShares(w, companyId, holdersOf(w, companyId).find(({ holderId }) => holderId !== w.playerId)!.holderId, mkStranger(w), Math.max(1, Math.floor(0.01 * c.sharesOutstanding)));
      syncBoard(w, c);
    },
    honest: ({ w, companyId }) => syncBoard(w, w.companies[companyId]!),
    trick: ({ w, me, companyId, children }, count) => {
      const c = w.companies[companyId]!;
      for (const to of children) {
        const amount = Math.floor(0.05 * c.sharesOutstanding), { tax, block } = giftTerms(w, me, to, companyId, amount);
        if (block === null && done(w, { c: 'give', to, companyId, amount, tax })) count('gifts');
      }
      if (done(w, { c: 'offerPact', companyId, memberIds: children })) count('pacts');
      syncBoard(w, c);
    },
    measure: ({ w, me, companyId, children }) => 1 + [me, ...children].reduce((sum, id) => sum + seatsOf(w.companies[companyId]!, id), 0),
  },
} satisfies Record<string, Trick>;

/** Whoever led it leads it no more, and may sell. */
function dismissed({ w, companyId }: Scene): void {
  appointCeo(w, w.companies[companyId]!, null, 'retired');
  advanceDays(w, 200);
}
/** As many a day as may be sold, for so many days; says on how many something was. */
function sellsFor(w: World, companyId: Id, days: number): number {
  let sold = 0;
  for (let day = 0; day < days; day++) {
    const c = w.companies[companyId]!, shares = Math.min(c.shares[w.playerId!] ?? 0, tradableToday(w, w.playerId!, c));
    if (shares > 0 && done(w, { c: 'tradeListed', companyId, side: 'sell', shares })) sold += 1;
    advanceDay(w);
  }
  return sold;
}

/** Holders of a hundredth each that the company has besides, so that it has a board in both lives. */
const FEW = 6;
const mkStranger = (w: World): Id => createPerson(w).id;

/** All the shares of who is played to whoever else has most of them, for nothing: to make a scene, never by who plays. */
function losesShares(w: World, id: Id): void {
  for (const companyId of [...companiesOf(w, id)]) {
    const to = holdersOf(w, companyId).find(({ holderId }) => holderId !== id)!.holderId;
    transferShares(w, companyId, id, to, w.companies[companyId]!.shares[id]!);
    for (const books of [w.player!.costBasis, w.player!.costDay, w.player!.received]) delete books[companyId];
    syncBoard(w, w.companies[companyId]!);
  }
}
