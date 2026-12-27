/**
 * The years around one passage, in a world of full size: a founder who has most of a company and little in cash dies, and it is looked at what whoever goes on still has some years later, by the will there
 * was, by the tax there is and by what they do. And twins: the same world on the same day, once with a trick that somebody might try on the tax and once without, against what the family has left in the end.
 * The scene is made up; from the day of the death on everything is the game, asked through views and commands.
 */
import {
  addMonths, addPlayer, advanceDay, advanceDays, applyCommand, balance, beginWedding, bringKin, checkInvariants, companiesOf, createWorld, dealsView, decisionsView, deserialize, headerView,
  holdersOf, loadDataPack, marketValue, PUBLIC, serialize, transfer, transferShares, trueValuation, WORLD,
} from '../../src/engine';
import type { Bequest, Cents, Company, EstatePart, Id, MotionKind, World } from '../../src/engine';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { syncBoard } from '../../src/engine/board';
import { blocOf, decidedBy } from '../../src/engine/blocs';
import { basisOf } from '../../src/engine/basis';
import { setExtra } from '../../src/engine/columns';
import { bearChild } from '../../src/engine/children';
import type { TaxVariants } from '../../src/engine/estatePack';
import { duesOf } from '../../src/engine/estateTax';
import { WHOLE } from '../../src/engine/legacy';
import { onPlayerPurchase, taxOn } from '../../src/engine/playerBooks';
import { hash01 } from '../../src/engine/rng';
import { annualProfit } from '../../src/engine/valuation';
import { appointCeo } from '../../src/engine/team';
import { estateView } from '../../src/engine/views/estate';
import { familyOf } from './dynasties';
import { game, now } from './games';
import { DAYS_PER_YEAR } from './players';

// ---- The scene

const M = 1_000_000_00;
/** What the company is worth, at least and at most: by the rates, one of each of the three. */
export const SIZES = { small: [3 * M, 10 * M], middle: [20 * M, 100 * M], large: [200 * M, 1_500 * M] } as const;
export type Size = keyof typeof SIZES;
export type WillKind = 'none' | 'all' | 'halves';
export interface FounderSetup {
  seed: number;
  size: Size;
  /** Their cash, as a part of what their shares are worth. */
  cashPart: number;
  /** Their part of the company. */
  stake?: number;
  /** One that the market trades in, in place of a private one. */
  listed?: boolean;
  /** Ages of the children, the eldest first; none, and no spouse, for who has nobody. */
  children?: readonly number[];
  age?: number;
}
const PICK = 4_021;
/** As old as somebody may be who begins a game: the rest they are given afterwards. */
const OLDEST = 60;
/** For how long the world has lived by itself when they are put in it. */
const SETTLED = 200;

/**
 * About one new world in fifty is born with something in its past that ends before it begins, and a save of it is refused (R257: being mended). Such a world is left out, and named. TO BE TAKEN AWAY with the mend.
 */
export function unlessBornBroken<T>(seed: number, play: () => T): T | null {
  try {
    return play();
  } catch (error) {
    if (!/ends before it begins/.test(`${(error as Error).message} ${JSON.stringify(error)}`)) throw error;
    console.log(`world ${seed} left out: it is born with something that ends before it begins (R257)`);
    return null;
  }
}

const byWorld = new Map<number, string>();
/** The same world for all that is asked of a seed: made once. */
function settled(seed: number): World {
  if (!byWorld.has(seed)) {
    byWorld.clear();
    const w = createWorld(loadDataPack(rawFittizioIt), { seed });
    advanceDays(w, SETTLED);
    byWorld.set(seed, serialize(w));
  }
  return deserialize(byWorld.get(seed)!);
}
/** The very same world, to be lived twice. */
export const twinOf = (w: World): World => deserialize(serialize(w));

/** What they have of a company that they have led since they founded it, and which has cost them next to nothing; and a family. Of a private company of that size that earns something, drawn by the seed. */
export function founderOf({ seed, size, cashPart, stake = 0.7, children = [36, 33], age = 68, listed = false }: FounderSetup): { w: World; me: Id; companyId: Id; children: Id[] } {
  const w = settled(seed), begins = Math.min(age, OLDEST), me = addPlayer(w, { firstName: 'Paola', lastName: 'Attenti', sex: 'f', age: begins, start: 'medium' });
  w.persons[me]!.birthDay -= Math.round((age - begins) * DAYS_PER_YEAR);
  const [least, most] = SIZES[size];
  const c = Object.values(w.companies).filter((one) => one.listed === listed && one.holding === undefined && one.stage !== 'decline' && balance(w, one.id) >= 0 && annualProfit(one) > 0 && trueValuation(w, one) > 0)
    // Where there is none of that size, the nearest to it.
    .map((one) => ({ one, far: Math.max(0, Math.log(least / (stake * trueValuation(w, one))), Math.log((stake * trueValuation(w, one)) / most)), u: hash01(seed, one.id, PICK) })).sort((a, b) => a.far - b.far || a.u - b.u)[0]!.one;
  // From each of those who have it, in proportion.
  const wanted = Math.floor(stake * c.sharesOutstanding);
  for (const { holderId, shares } of holdersOf(w, c.id)) transferShares(w, c.id, holderId, me, Math.min(shares, Math.floor((shares * wanted) / c.sharesOutstanding)));
  onPlayerPurchase(w, me, c.id, Math.round(0.02 * worthIn(w, c, me)));
  // Theirs since the company was founded.
  w.player!.costDay[c.id] = c.foundedDay;
  w.heldSince[`${me}:${c.id}`] = c.foundedDay;
  appointCeo(w, c, me, 'founded');
  syncBoard(w, c);
  const cash = Math.round(cashPart * worthIn(w, c, me));
  transfer(w, me, WORLD, Math.max(0, balance(w, me)), 'seed');
  transfer(w, WORLD, me, cash, 'seed');
  // Who is to leave it to nobody has no parents left either.
  if (children.length === 0) setExtra(w.persons[me]!, 'kin', { parents: [], partners: [], children: [] });
  const born = (years: number) => w.day - Math.ceil(years * DAYS_PER_YEAR) - 3;
  if (children.length > 0) {
    const { id } = bringKin(w, { familyId: null, firstName: 'Ugo', lastName: 'Sereni', sex: 'm', birthDay: born(age - 2), kin: { parents: [], partners: [], children: [] } });
    beginWedding(w, me, id, { ownWorth: 0, warmth: 60 });
    w.persons[me]!.wed!.day = born(age - 30);
    w.persons[id]!.wed!.day = born(age - 30);
  }
  const spouse = w.persons[me]!.wed?.to;
  return { w, me, companyId: c.id, children: children.map((years) => bearChild(w, spouse === undefined ? [me] : [me, spouse], born(years))) };
}

/** At the price of the market, or at the true value. */
export const worthIn = (w: World, c: Company, id: Id): Cents => Math.round(((c.shares[id] ?? 0) / c.sharesOutstanding) * marketValue(w, c));
/** What somebody would have once they had sold all and paid all they owe: the tax on gains nobody has taken yet included, or to put it off would look like having more. */
export const netOf = (w: World, id: Id): Cents => balance(w, id) - duesOf(w, id) + companiesOf(w, id).reduce((sum, companyId) => {
  const worth = worthIn(w, w.companies[companyId]!, id), cost = basisOf(w, id, companyId);
  return sum + worth - (cost === null ? 0 : taxOn(w, Math.max(0, worth - cost)));
}, 0);
export const netOfFamily = (w: World): Cents => familyOf(w).reduce((sum, id) => sum + netOf(w, id), 0);

const all = (id: Id): Bequest[] => [[id, WHOLE]];
export function writeWill(w: World, kind: WillKind, children: readonly Id[]): void {
  if (kind === 'none' || children.length === 0) return;
  const rest: Bequest[] = kind === 'all' || children.length < 2 ? all(children[0]!) : [[children[0]!, WHOLE / 2], [children[1]!, WHOLE / 2]];
  const result = applyCommand(w, { c: 'writeWill', will: { heirId: children[0]!, shares: {}, cash: [], rest } });
  if (!result.ok) throw new Error(`no will: ${result.error}`);
}
/** Who is played dies today, and the game goes on as that person, or as the first who is offered. What they have had, the tax on it included; null if there is nobody, or nothing. */
export function passTo(w: World, heirId?: Id): EstatePart | null {
  w.persons[w.playerId!]!.deathDay = w.day + 1;
  advanceDay(w);
  if (w.passing === null) return null;
  const personId = heirId ?? w.passing.playable[0]!, part = w.passing.parts.find((one) => one.personId === personId) ?? null;
  const result = applyCommand(w, { c: 'chooseHeir', personId });
  if (!result.ok) throw new Error(`cannot go on as ${personId}: ${result.error}`);
  return part;
}

/** Whoever is played does not die by themself from now on, as in the first years of an old game: for what is measured not to end with them. */
export const promiseYears = (w: World): void => { w.dynasty!.grace = { until: Number.MAX_SAFE_INTEGER, came: true }; };

// ---- What the heir does

/** Who never answers anything; who says no to what would take the company from them, for the game stops and asks, and does nothing else; and who does what the page advises. */
export type Heir = 'silent' | 'still' | 'advised';
/** To sell the company whole, or to close it; and new shares, of which somebody without money has none, unless the company would not live without them. */
const TAKES_IT: readonly MotionKind[] = ['acquisition', 'seekSale', 'liquidation'];
const LIVES_ON_MONTHS = 12;
const needsMoney = (w: World, c: Company): boolean => balance(w, c.id) + Math.min(0, (LIVES_ON_MONTHS / 12) * annualProfit(c)) < LIVES_ON_MONTHS / 4 * c.costsM;
function defends(w: World): void {
  const { open, board } = decisionsView(w, w.playerId!);
  for (const m of [...open, ...board]) {
    if (m.myVote !== null || m.waitsForMeeting || !(m.kind === 'dividend' || m.kind === 'capitalIncrease' || TAKES_IT.includes(m.kind))) continue;
    applyCommand(w, { c: 'castVote', motionId: m.id, vote: m.kind === 'dividend' || (m.kind === 'capitalIncrease' && needsMoney(w, w.companies[m.companyId]!)) ? 'yes' : 'no' });
  }
}
/** What stays theirs of a company in which they decide, whatever they sell. */
const KEEPS = 0.51;
/** What is asked for a share, against the middle of what it seems worth: a little less every month until somebody takes it. */
const ASK = { first: 1.05, monthly: 0.95, last: 0.75 };

/** Whether they decide by themself. */
export const commands = (w: World, companyId: Id, id: Id): boolean => w.companies[companyId] !== undefined && 2 * decidedBy(w, w.companies[companyId]!, id) > w.companies[companyId]!.sharesOutstanding;

/** Who has the most votes, the public left out. */
const mostVotes = (w: World, c: Company): Id | null => Object.entries(blocOf(w, c)).filter(([id]) => Number(id) !== PUBLIC).map(([id, n]) => ({ id: Number(id), n })).sort((a, b) => b.n - a.n)[0]?.id ?? null;

/**
 * What the page of the passage advises to who has not the money for the tax, and nothing else: a dividend where one may be had, whatever the shares pay and cash do not cover sold calmly, a little under what it
 * is worth and never below a half of the company; and the years there are.
 */
export function advised(companyId: Id): (w: World) => void {
  let months = 0;
  return (w) => {
    const me = w.playerId!;
    const view = estateView(w, me), need = view?.need ?? null;
    for (const { id } of dealsView(w, me).myListings) applyCommand(w, { c: 'cancelListing', listingId: id });
    if (view === null || need === null) return;
    // In a year there will be another part, and another dividend: what is there already for this one need not be found.
    for (const { company } of view.ways) applyCommand(w, { c: 'proposeMotion', companyId: company.id, kind: 'dividend' });
    const c = w.companies[companyId], missing = need.part - Math.max(0, headerView(w, me).cash);
    if (c === undefined || missing <= 0) {
      months = 0;
      return;
    }
    // Whoever does not decide there anyway has nothing to keep a half for.
    const spare = (c.shares[me] ?? 0) - (commands(w, companyId, me) ? Math.ceil(KEEPS * c.sharesOutstanding) : 0);
    if (spare <= 0) return;
    if (c.listed) {
      const shares = Math.min(spare, Math.ceil(missing / (0.98 * c.price!)));
      applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares: Math.max(1, Math.min(shares, Math.floor(0.01 * c.sharesOutstanding))) });
      return;
    }
    const { bids } = dealsView(w, me), price = Math.max(1, Math.floor((marketValue(w, c) / c.sharesOutstanding) * Math.max(ASK.last, ASK.first * ASK.monthly ** months)));
    let left = Math.min(spare, Math.ceil(missing / price));
    for (const bid of bids) if (bid.companyId === companyId && left > 0 && applyCommand(w, { c: 'acceptBid', bidId: bid.id, shares: Math.min(left, bid.shares) }).ok) left -= Math.min(left, bid.shares);
    if (left > 0) applyCommand(w, { c: 'listForSale', companyId, shares: left, pricePerShare: price });
    months += 1;
  };
}

export interface Passage extends FounderSetup {
  will: WillKind;
  heir: Heir;
  /** Rates in place of those of the game, from the first: 10%, 20%, 30%. */
  rates?: readonly [number, number, number];
  /** In how many yearly parts, in place of those of the game: five. */
  parts?: number;
  /** Rules that may be chosen (R241). */
  rules?: TaxVariants;
  years?: number;
}
export interface AfterPassage {
  /** What the company and the cash were, what the heir had of it and the tax on it. */
  worth: Cents;
  part: Cents;
  tax: Cents;
  /** Of the company, on the day and at the end. */
  stake: [number, number];
  /** Whether they decided by themself on the day, and years later. */
  commanded: boolean;
  commands: boolean;
  /** The year in which the company was sold whole, or ended; and the first in which it was there and they did not decide any more. */
  goneIn: number | null;
  lostIn: number | null;
  /** At the end of the fifth year and of the tenth, if so many are lived: their part of it, whether they decide by themself, which takes more than half, and whether at least nobody has more votes than they do. */
  at: Record<number, { stake: number; commands: boolean; first: boolean }>;
  /** The tax on what they had that they have been asked for in all: what waited for who commands too, if it has fallen due. */
  asked: Cents;
  /** Shares sold in a hurry, or for the tax, as a part of the company; sold by choice. */
  forced: number;
  sold: number;
  inRed: number;
  bankrupt: boolean;
  /** Nobody was left to go on as. */
  ended: boolean;
  /** What the family has after it all, and still owes. */
  net: Cents;
  due: Cents;
}

/** That world goes by those rules from now on. */
export function setRules(w: World, { rates, parts, rules }: Pick<Passage, 'rates' | 'parts' | 'rules'>): void {
  const { estate } = w.pack.params, { tax } = estate;
  const brackets = tax.brackets.map(([from, rate], i) => [from, rates?.[i] ?? rate] as [number, number]);
  w.pack = { ...w.pack, params: { ...w.pack.params, estate: { ...estate, tax: { ...tax, ...rules, years: parts ?? tax.years, brackets } } } };
}

/**
 * That founder, and then two more heads of thirty years each, all to one child each time; or the same hands that never die: what the family has once all is sold and every tax paid, five years after the third
 * death, and whether the last of them still decides. Whoever is played does what the page advises. Nobody who dies goes on leading the company, and who comes after them does not lead it: so who never dies
 * leaves it to a manager on the first day (R250), or what is compared is how they lead and not that they die.
 */
export function liveGenerations({ rates, parts, rules, dies, ...setup }: Omit<Passage, 'will' | 'heir' | 'years'> & { dies: boolean }): { net: Cents; start: Cents; commands: boolean; there: boolean; taxPaid: Cents; asked: number[]; bankrupt: boolean } {
  const { w, me, companyId, children } = founderOf(setup);
  setRules(w, { rates, parts, rules });
  const start = netOfFamily(w), act = advised(companyId), asked: number[] = [];
  if (dies) writeWill(w, 'all', children);
  else appointCeo(w, w.companies[companyId]!, null, 'resigned');
  promiseYears(w);
  for (let year = 0; year < 66 && !w.player!.gameOver; year++) {
    if (dies && year % 30 === 0 && year < 61) {
      // Whom the will says: they may have had others, who have nothing of it.
      const part = passTo(w);
      asked.push((part?.tax ?? 0) / Math.max(1, part?.value ?? 1));
      promiseYears(w);
      // Of an age to follow them in thirty years; and they are not old by then themself.
      const next = w.playerId!;
      w.persons[next]!.birthDay = w.day - Math.round(33 * DAYS_PER_YEAR);
      const child = bearChild(w, [next], w.day - Math.round(3 * DAYS_PER_YEAR));
      writeWill(w, 'all', [child]);
    } else if (!dies && year % 30 === 0) w.persons[me]!.birthDay = w.day - Math.round(33 * DAYS_PER_YEAR);
    for (let day = 0; day < 365 && !w.player!.gameOver; day++) {
      advanceDay(w);
      if (w.day % 7 === 0) defends(w);
      if (w.day % 30 === 0) act(w);
    }
  }
  return { net: netOfFamily(w), start, commands: commands(w, companyId, w.playerId!), there: w.companies[companyId] !== undefined, taxPaid: w.player!.taxPaidTotal, asked, bankrupt: w.player!.gameOver };
}

/** Lives through the death of that founder and the years after. */
export function livePassage({ will, heir, rates, parts, rules, years = 5, ...setup }: Passage): AfterPassage {
  const { w, me, companyId, children } = founderOf(setup);
  setRules(w, { rates, parts, rules });
  const worth = worthIn(w, w.companies[companyId]!, me) + balance(w, me);
  writeWill(w, will, children);
  w.persons[me]!.deathDay = w.day + 1;
  advanceDay(w);
  const heirId = children[0] ?? w.passing?.playable[0], part = w.passing?.parts.find(({ personId }) => personId === heirId);
  const stakeOf = () => heirId === undefined ? 0 : (w.companies[companyId]?.shares[heirId] ?? 0) / (w.companies[companyId]?.sharesOutstanding ?? 1);
  const seen: AfterPassage = {
    worth, part: part?.value ?? 0, tax: part?.tax ?? 0, stake: [stakeOf(), 0], commanded: heirId !== undefined && commands(w, companyId, heirId), commands: false, goneIn: null, lostIn: null, at: {}, asked: part?.tax ?? 0, forced: 0, sold: 0, inRed: 0, bankrupt: false, ended: false, net: 0, due: 0,
  };
  if (heirId === undefined) return { ...seen, ended: true };
  if (!applyCommand(w, { c: 'chooseHeir', personId: heirId }).ok) throw new Error('the heir cannot be played');
  promiseYears(w);
  const act = heir === 'advised' ? advised(companyId) : () => undefined;
  const begun = w.day, yearOf = () => Math.ceil((w.day - begun) / DAYS_PER_YEAR), last = addMonths(w.day, 12 * years) + 40;
  const waitsOf = (): Cents => w.taxDue.reduce((sum, due) => (due.personId === heirId && due.held !== undefined ? sum + due.left : sum), 0), fifth = addMonths(w.day, 60), tenth = addMonths(w.day, 120);
  let [held, month, waited] = [w.companies[companyId]!.shares[heirId] ?? 0, 0, waitsOf()];
  const today = (kinds: readonly string[]) => w.news.some(({ day, kind, companyId: of }) => day === w.day && of === companyId && kinds.includes(kind));
  while (w.day < last && !w.player!.gameOver) {
    advanceDay(w);
    const c = w.companies[companyId], has = c?.shares[heirId] ?? 0;
    // Taken whole, whether or not it lives on under who has bought it.
    if (seen.goneIn === null && (c === undefined || (has === 0 && today(['acquired'])))) seen.goneIn = yearOf();
    else if (c !== undefined && has < held) seen[today(['playerForcedSale', 'taxSale']) ? 'forced' : 'sold'] += (held - has) / c.sharesOutstanding;
    held = has;
    const waits = waitsOf();
    // Gone while they still command, it is owed no more; or else it is asked for as any other.
    if (waits < waited && !commands(w, companyId, heirId)) seen.asked += waited - waits;
    waited = waits;
    if ((w.day === fifth || w.day === tenth) && c !== undefined) seen.at[w.day === fifth ? 5 : 10] = { stake: stakeOf(), commands: commands(w, companyId, heirId), first: mostVotes(w, c) === heirId };
    if (balance(w, heirId) < 0) seen.inRed += 1;
    if (seen.lostIn === null && seen.goneIn === null && seen.commanded && !commands(w, companyId, heirId)) seen.lostIn = yearOf();
    // Before a vote is over, whichever day it is opened.
    if (heir !== 'silent' && w.day % 7 === 0) defends(w);
    if (Math.floor((w.day - begun) / 30) === month) continue;
    month += 1;
    act(w);
  }
  const problems = checkInvariants(w);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return { ...seen, stake: [seen.stake[0], stakeOf()], commands: commands(w, companyId, heirId), bankrupt: w.player!.gameOver, net: netOfFamily(w), due: duesOf(w, heirId) };
}

/** The same in each of those worlds. All that is asked of a world is played by one, so that it is made once. */
export function livePassages(name: string, seeds: readonly number[], plays: Record<string, Omit<Passage, 'seed'>>): { seed: number; after: Record<string, AfterPassage> }[] {
  return seeds.flatMap((seed) => game(`${now.file()} > passages, ${name}, ${Object.keys(plays).join()}, ${Object.values(plays).reduce((sum, { years = 5 }) => sum + years, 10)} years, seed ${seed}`, () => (
    unlessBornBroken(seed, () => ({ seed, after: Object.fromEntries(Object.entries(plays).map(([key, play]) => [key, livePassage({ seed, ...play })])) }))
  )) ?? []);
}
