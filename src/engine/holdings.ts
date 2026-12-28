/**
 * Holdings: companies whose business is to own others, holdings included. Who is one, how they are found, who is above and under whom, and what there is at the
 * bottom of them. They are among `World.companies`, for their shares, boards and motions are those of any company, but not in `companyIds`, which lists those that work:
 * so whatever goes through it leaves them alone, and what must see them too goes through `everyCompany`.
 * Loads nothing that values companies: who asks what a group is worth says how to value one that works.
 */
import { heldBy, voiceOf } from './blocs';
import { yearsBetween } from './calendar';
import { companiesOf, stake } from './captable';
import { foundedOf } from './founded';
import { isHoldingId } from './holdingIds';
import { balance } from './ledger';
import { hasDirectors, rolesOf, seatOf } from './roles';
import { HOLDING_SECTOR, PUBLIC } from './types';
import type { Cents, Company, Holding, Id, OwnBlock, Stage, World } from './types';
import { companiesById, companyOf } from './util';

/** The most levels a save may have, for the groups of real companies; a game makes no more than `holding.maxLevels`. */
export const MOST_LEVELS = 8;

/** Whether the company is a holding, and does not work: nothing that asks for a sector, sales or a product is for it. */
export const isHolding = (c: Company): c is Company & { holding: Holding } => c.holding !== undefined;

/** Every holding, by ascending id. */
export const holdingsById = (w: World): (Company & { holding: Holding })[] => w.holdingIds.map((id) => w.companies[id] as Company & { holding: Holding });

/** Every live company, those that work and then the holdings, by ascending id. */
export const everyCompany = (w: World): Company[] => (w.holdingIds.length === 0 ? companiesById(w) : [...companiesById(w), ...holdingsById(w)]);

/** The companies that work of which the holder has shares, ascending: what is asked of a company with sales, a sector and people is asked of these. */
export const workingOf = (w: World, holderId: Id): Id[] => (w.holdingIds.length === 0 ? companiesOf(w, holderId) : companiesOf(w, holderId).filter((id) => !isHoldingId(id)));

/** The holdings of which the holder has shares, ascending. */
export const holdingsOf = (w: World, holderId: Id): Id[] => (w.holdingIds.length === 0 ? [] : companiesOf(w, holderId).filter(isHoldingId));

const isHoldingOf = (w: World, id: Id) => w.companies[id]?.holding !== undefined;

/** How many holdings there are in the longest line that goes down from it, itself included if it is one: 0 for a company that works and has shares of none. */
export function levelsUnder(w: World, id: Id): number {
  if (w.holdingIds.length === 0) return 0;
  return longest(id, (one) => companiesOf(w, one));
}

/** How many there are in the longest line that comes down to it, itself included if it is one. */
export function levelsOver(w: World, id: Id): number {
  if (w.holdingIds.length === 0) return 0;
  return longest(id, (one) => ownersOf(w, one));
}

/** The companies that have shares of the company, ascending. */
const ownersOf = (w: World, id: Id): Id[] => Object.keys(w.companies[id]?.shares ?? {}).map(Number).filter((holderId) => w.companies[holderId] !== undefined);

/**
 * Works out something of a company from the same of those it leads to, each once however many ways there are to it: a group where all have a part of all has thousands of ways.
 * What leads back to itself counts for nothing the second time: companies that work may own one another in a world of before.
 */
function throughAll(id: Id, work: (id: Id, of: (id: Id) => number) => number): number {
  const known = new Map<Id, number>();
  const of = (one: Id): number => {
    if (!known.has(one)) {
      known.set(one, 0);
      known.set(one, work(one, of));
    }
    return known.get(one)!;
  };
  return of(id);
}

/** The holdings on the longest way from there. */
const longest = (from: Id, next: (id: Id) => Id[]): number =>
  throughAll(from, (id, of) => next(id).reduce((most, one) => Math.max(most, of(one)), 0) + (isHoldingId(id) ? 1 : 0));

/** Whether a way leads from the company down to the other through a holding, one of the two included: what a circle would be made of. */
function leadsThroughHolding(w: World, fromId: Id, toId: Id): boolean {
  if (w.holdings[fromId] === undefined) return false;
  const seen = [new Set<Id>(), new Set<Id>()] as const;
  const goes = (id: Id, before: boolean): boolean => {
    const through = before || isHoldingId(id);
    if (id === toId && through) return true;
    // Each at most twice: with a holding on the way, and without.
    const been = seen[through ? 1 : 0];
    if (been.has(id)) return false;
    been.add(id);
    return companiesOf(w, id).some((one) => goes(one, through));
  };
  return companiesOf(w, fromId).some((one) => goes(one, isHoldingId(fromId)));
}

/** Whether the first has a part of the second, directly or through others. */
export function ownsPartOf(w: World, ownerId: Id, companyId: Id, seen = new Set<Id>()): boolean {
  if (seen.has(companyId)) return false;
  seen.add(companyId);
  const shares = w.companies[companyId]?.shares;
  if (shares === undefined) return false;
  if ((shares[ownerId] ?? 0) > 0) return true;
  // Of most companies no other company has a share: asked for each of the news.
  for (const key in shares) if (w.companies[Number(key)] !== undefined && ownsPartOf(w, ownerId, Number(key), seen)) return true;
  return false;
}

/**
 * Why a company may not come to have shares of that one; null if it may, and for whoever is no company. Asked when a deal is agreed and again on the day it is carried
 * out (R156), before anything is paid, and at last by `captable.ts` (R204, R205): nobody comes to own themself through a holding, by however many companies that work; no line has
 * more levels than there may be; a company that works has no holding under it, where what it is worth would be counted nowhere; and what the player has founded and is still
 * valued for its idea stays with people and funds (R127, R132).
 */
export function mayOwn(w: World, ownerId: Id, companyId: Id): OwnBlock | null {
  const owner = w.companies[ownerId];
  if (owner === undefined) return null;
  if (ownerId === companyId) return 'ownShares';
  const c = companyOf(w, companyId);
  // Between companies that work alone the worlds of before had no such rule, and go on as they were.
  if (w.holdingIds.length === 0) return null;
  if (isHolding(owner) ? ownsPartOf(w, companyId, ownerId) : leadsThroughHolding(w, companyId, ownerId)) return 'circle';
  if (isHolding(c) && !isHolding(owner)) return 'worksItself';
  if (isHolding(owner) && foundedOf(w, companyId) !== null && !c.listed && (c.stage === 'idea' || c.stage === 'seed')) return 'stillAnIdea';
  // Between companies that work no line grows longer by a holding.
  if (!isHolding(owner) && w.holdings[companyId] === undefined) return null;
  return levelsOver(w, ownerId) + levelsUnder(w, companyId) > w.pack.params.holding.maxLevels ? 'tooManyLevels' : null;
}

/**
 * What there is under a holding: its cash, or what it owes if that is below zero, and its part of each company, down to those that work, valued as `valueOf` says; never below
 * nothing at any level, for nobody answers for the debts of what they own. Worth is counted here alone, and never the price of a holding on top of that of another. Not rounded.
 */
export function throughValue(w: World, holdingId: Id, valueOf: (c: Company) => number): number {
  return throughAll(holdingId, (id, of) => {
    const c = companyOf(w, id);
    return isHolding(c) ? Math.max(0, companiesOf(w, id).reduce((sum, under) => sum + stake(w, under, id) * of(under), balance(w, id))) : valueOf(c);
  });
}

/** The part, 0..1, of the money of the company that would come to the holder through all the ways there are; of its votes `blocs.ts` says. */
export function moneyPart(w: World, holderId: Id, companyId: Id): number {
  return throughAll(companyId, (id, of) => stake(w, id, holderId) + ownersOf(w, id).reduce((sum, owner) => (owner === holderId ? sum : sum + stake(w, id, owner) * of(owner)), 0));
}

/** What makes a holding go for less than what is under it, each part 0..1; `total` is what they come to, and never more than `discount.most`. */
export interface Discount { base: number; levels: number; minority: number; noDividend: number; total: number }

/**
 * By how much a share of the holding goes for less than what is under it: one discount for the whole line beneath, and not one for each link. Always something; more for
 * each level under it, if whoever decides has put in less than half of the money, and if it has paid nothing to its holders for years. All of it is what everybody can read.
 */
export function discountParts(w: World, c: Company & { holding: Holding }): Discount {
  const { base, perLevel, minority, noDividend, years, most } = w.pack.params.holding.discount;
  const voice = voiceOf(w, c.id);
  const parts = {
    base, levels: perLevel * (levelsUnder(w, c.id) - 1),
    minority: voice === null || moneyPart(w, voice, c.id) < 0.5 ? minority : 0,
    noDividend: yearsBetween(c.holding.lastPaidOut ?? c.foundedDay, w.day) >= years ? noDividend : 0,
  };
  return { ...parts, total: Math.min(most, parts.base + parts.levels + parts.minority + parts.noDividend) };
}

export const discountOf = (w: World, c: Company): number => (isHolding(c) ? discountParts(w, c).total : 0);

/** How many shares of the company are in somebody's hands: their own, and those of the holdings they decide for. A pact makes nothing worth more, nor lets anybody see more. */
export function decidedShares(w: World, personId: Id, c: Company): number {
  return heldBy(w, c, personId);
}

/** Whether they could dissolve the holding with their own votes, and have what is under it: two thirds. To them it is worth just that. */
export const mayDissolveAlone = (w: World, personId: Id, c: Company): boolean => c.sharesOutstanding > 0 && 3 * decidedShares(w, personId, c) >= 2 * c.sharesOutstanding;

/** What all of a holding is worth to one of its holders: what there is under it for who could dissolve it alone, what it goes for to the others. */
export function worthTo(w: World, holderId: Id, c: Company, valueOf: (c: Company) => number): number {
  if (mayDissolveAlone(w, holderId, c)) return throughValue(w, c.id, valueOf);
  return c.listed && c.price !== null ? c.price * c.sharesOutstanding : priceOfHolding(w, c, valueOf);
}

/** Whether the public has shares of the holding, and this has shares that are not listed: it is not closed before they are sold, or moved (R204). */
export const hasPrivateFor = (w: World, c: Company): boolean => (c.shares[PUBLIC] ?? 0) > 0 && companiesOf(w, c.id).some((id) => !w.companies[id]!.listed);

/** What a holding costs a month, for itself and for each company directly under it; who leads it and sits on its board is paid besides. */
export function holdingCostsM(w: World, companies: number): Cents {
  const { costY, perCompanyY } = w.pack.params.holding;
  return Math.round((costY + perCompanyY * companies) / 12);
}

/** The holdings above it, in every line, each once. */
function holdingsOver(w: World, id: Id, seen = new Set<Id>()): Set<Id> {
  for (const over of ownersOf(w, id)) {
    if (seen.has(over)) continue;
    if (isHoldingOf(w, over)) seen.add(over);
    holdingsOver(w, over, seen);
  }
  return seen;
}

/** What a post in a holding may be paid for: leading it, chairing its board, or sitting there by nobody's right. */
function paidPost(w: World, personId: Id, c: Company): 'ceo' | 'seat' | null {
  // Who decides for it, where nobody sits who could agree on a pay, takes what they want of it as any holder: by a dividend.
  if (c.ceoId === personId) return !hasDirectors(c) && voiceOf(w, c.id) === personId ? null : 'ceo';
  return c.board?.chairId === personId || seatOf(c, personId)?.kind === 'independent' ? 'seat' : null;
}

/**
 * Whether that is the holding that pays the person: one alone does, however many they lead or sit in, one above the other or side by side (R205). Of a line it is the highest;
 * of several lines where they lead before where they sit, then the largest, then the first there was.
 */
export function isPaidBy(w: World, personId: Id, holdingId: Id): boolean {
  // Most have no such post, and nothing else is to be looked at.
  const c = w.companies[holdingId];
  if (c === undefined || paidPost(w, personId, c) === null) return false;
  const all = [...new Set(rolesOf(w, personId).flatMap(({ companyId }) => (isHoldingId(companyId) ? [companyId] : [])))].map((id) => w.companies[id]!);
  const paid = all.filter((c) => paidPost(w, personId, c) !== null);
  // Where they have a post above, paid or not, the line pays nothing beneath.
  const highest = paid.filter((c) => ![...holdingsOver(w, c.id)].some((over) => all.some(({ id }) => id === over)));
  const best = highest.sort((a, b) => Number(b.ceoId === personId) - Number(a.ceoId === personId) || SIZES.indexOf(b.stage) - SIZES.indexOf(a.stage) || a.id - b.id)[0];
  return best?.id === holdingId;
}
const SIZES: readonly Stage[] = ['early', 'growth', 'mature'];

/** The highest holdings, each at the head of a group: under no other. Ascending. */
export const topHoldings = (w: World): (Company & { holding: Holding })[] => holdingsById(w).filter(({ id }) => holdingsOver(w, id).size === 0);

/** What a holding goes for: what there is under it, less the discount, which is one for the whole line; with the companies that work valued as `valueOf` says. */
export function priceOfHolding(w: World, c: Company, valueOf: (c: Company) => number): Cents {
  return Math.round(throughValue(w, c.id, valueOf) * (1 - discountOf(w, c)));
}

/**
 * Points of attention that leading the holding takes from the player: they lead one group, however many holdings it is made of, and the first of them takes it all (R203, R205).
 * From who is run by the game nothing: they are at the head of what is theirs besides the company they lead, which alone takes nearly all there is.
 */
export function holdingAttention(w: World, personId: Id, c: Company): number {
  if (personId !== w.playerId) return 0;
  const first = rolesOf(w, personId).find(({ kind, companyId }) => kind === 'ceo' && isHoldingId(companyId));
  return first === undefined || first.companyId === c.id ? w.pack.params.holding.attention : 0;
}

/** Why this does not hold together; the levels are those a save may have. */
export function checkHoldings(w: World, report: (problem: string) => void): void {
  let listed = 0;
  for (const [key, c] of Object.entries(w.companies)) {
    const id = Number(key);
    if ((c.sectorId === HOLDING_SECTOR) !== isHolding(c)) report(`company ${id}: a holding by half`);
    if (isHolding(c) !== isHoldingId(id)) report(`company ${id}: ${isHolding(c) ? 'a holding' : 'a company that works'} with that id`);
    if (!isHolding(c)) continue;
    listed += 1;
    checkHolding(w, c, report);
  }
  if (listed !== w.holdingIds.length || w.holdingIds.some((id, i) => !isHoldingOf(w, id) || (i > 0 && id <= w.holdingIds[i - 1]!))) report(`holdingIds: ${w.holdingIds.length} listed, ${listed} are`);
  if (listed === 0) return;
  for (const id of w.holdingIds) {
    if (leadsThroughHolding(w, id, id)) report(`holding ${id}: it owns itself`);
    else if (levelsUnder(w, id) > MOST_LEVELS) report(`holding ${id}: ${levelsUnder(w, id)} levels`);
  }
}

function checkHolding(w: World, c: Company & { holding: Holding }, report: (problem: string) => void): void {
  const { books, buyout } = c.holding, { answerDays } = w.pack.params.holding.buyout;
  const what = `holding ${c.id}`;
  if (c.revenueM !== 0 || c.marketShare !== 0 || c.employees !== 0 || c.debt !== 0 || Object.values(c.execs).some((exec) => exec !== null)) report(`${what}: it has sales, debts or people at work`);
  for (const list of [books.costBasis, books.costDay]) for (const id in list) if ((w.companies[Number(id)]?.shares[c.id] ?? 0) === 0) report(`${what}: books of company ${id}, but no shares`);
  if (buyout !== null && ((c.shares[buyout.byId] ?? 0) === 0 || (c.shares[buyout.toId] ?? 0) === 0)) report(`${what}: a price between who has no shares`);
  if (buyout !== null && (buyout.byId === buyout.toId || buyout.until > buyout.openedDay + answerDays)) report(`${what}: a price to oneself, or for longer than it stands`);
  if (c.holding.votedIn !== undefined && c.holding.votedIn !== c.ceoId) report(`${what}: ${c.holding.votedIn} was voted in, and does not lead it`);
  if ((c.holding.listedOn !== undefined) !== c.listed) report(`${what}: listed on day ${String(c.holding.listedOn)}`);
}
