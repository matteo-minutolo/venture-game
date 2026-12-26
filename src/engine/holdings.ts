/**
 * Holdings: companies whose business is to own others, holdings included. Who is one, how they are found, who is above and under whom, and what there is at the
 * bottom of them. They are among `World.companies`, for their shares, boards and motions are those of any company, but not in `companyIds`, which lists those that work:
 * so whatever goes through it leaves them alone, and what must see them too goes through `everyCompany`.
 * Loads nothing that values companies: who asks what a group is worth says how to value one that works.
 */
import { companiesOf, stake } from './captable';
import { foundedOf } from './founded';
import { isHoldingId } from './holdingIds';
import { balance } from './ledger';
import { HOLDING_SECTOR } from './types';
import type { Cents, Company, Holding, Id, OwnBlock, World } from './types';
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
  return longest(w, id, (one) => companiesOf(w, one), new Set());
}

/** How many there are in the longest line that comes down to it, itself included if it is one. */
export function levelsOver(w: World, id: Id): number {
  if (w.holdingIds.length === 0) return 0;
  return longest(w, id, (one) => ownersOf(w, one), new Set());
}

/** The companies that have shares of the company, ascending. */
const ownersOf = (w: World, id: Id): Id[] => Object.keys(w.companies[id]?.shares ?? {}).map(Number).filter((holderId) => w.companies[holderId] !== undefined);

/** The holdings on the longest way from there; `Infinity` if one leads back to itself. */
function longest(w: World, id: Id, next: (id: Id) => Id[], on: Set<Id>): number {
  if (on.has(id)) return Infinity;
  on.add(id);
  const most = next(id).reduce((sofar, one) => Math.max(sofar, longest(w, one, next, on)), 0);
  on.delete(id);
  return most + (isHoldingOf(w, id) ? 1 : 0);
}

/** Whether the first has a part of the second, directly or through others. */
export function ownsPartOf(w: World, ownerId: Id, companyId: Id, seen = new Set<Id>()): boolean {
  if (seen.has(companyId)) return false;
  seen.add(companyId);
  return (w.companies[companyId]?.shares[ownerId] ?? 0) > 0 || ownersOf(w, companyId).some((id) => ownsPartOf(w, ownerId, id, seen));
}

/**
 * Why a company may not come to have shares of that one; null if it may, and for whoever is no company. Asked when a deal is agreed and again on the day it is carried
 * out (R156): nobody comes to own themself, through companies that work either, no line has more levels than there may be, and what the player has founded and is still
 * valued for its idea stays with people and funds (R127, R132).
 */
export function mayOwn(w: World, ownerId: Id, companyId: Id): OwnBlock | null {
  const owner = w.companies[ownerId];
  if (owner === undefined) return null;
  if (ownerId === companyId) return 'ownShares';
  if (ownsPartOf(w, companyId, ownerId)) return 'circle';
  const c = companyOf(w, companyId);
  if (isHolding(owner) && foundedOf(w, companyId) !== null && !c.listed && (c.stage === 'idea' || c.stage === 'seed')) return 'stillAnIdea';
  return levelsOver(w, ownerId) + levelsUnder(w, companyId) > w.pack.params.holding.maxLevels ? 'tooManyLevels' : null;
}

/**
 * What there is under a holding: its cash and its part of each company, down to those that work, valued as `valueOf` says; never below nothing at any level, for nobody
 * answers for the debts of what they own. Worth is counted here alone, and never the price of a holding on top of that of another. Not rounded.
 */
export function throughValue(w: World, holdingId: Id, valueOf: (c: Company) => number): number {
  return companiesOf(w, holdingId).reduce((sum, id) => {
    const c = companyOf(w, id);
    return sum + stake(w, id, holdingId) * (isHolding(c) ? throughValue(w, id, valueOf) : valueOf(c));
  }, Math.max(0, balance(w, holdingId)));
}

/** The part, 0..1, of the money of the company that would come to the holder through all the ways there are; of its votes `blocs.ts` says. */
export function moneyPart(w: World, holderId: Id, companyId: Id): number {
  return stake(w, companyId, holderId) + ownersOf(w, companyId).reduce((sum, id) => (id === holderId ? sum : sum + stake(w, companyId, id) * moneyPart(w, holderId, id)), 0);
}

/** By how much a share of the holding goes for less than what is under it, 0..1. STUB of Task H2: nothing. */
export function discountOf(w: World, c: Company): number {
  void [w, c];
  return 0;
}

/** What a holding goes for: what there is under it, less the discount, which is one for the whole line; with the companies that work valued as `valueOf` says. */
export function priceOfHolding(w: World, c: Company, valueOf: (c: Company) => number): Cents {
  return Math.round(throughValue(w, c.id, valueOf) * (1 - discountOf(w, c)));
}

/**
 * Points of attention that leading the holding takes from the player: of a line only the highest counts. From who is run by the game nothing: they are at the head of what is theirs
 * besides the company they lead, which alone takes nearly all there is. STUB of Task H2: those of the table, for each.
 */
export function holdingAttention(w: World, personId: Id, c: Company): number {
  void c;
  return personId === w.playerId ? w.pack.params.holding.attention : 0;
}

/** Each month, after the companies that work have had theirs: what each holding costs, whom it pays, and how large it is. STUB of Task H2: nothing. */
export function stepHoldingsMonth(w: World): void {
  void w;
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
    const levels = levelsUnder(w, id);
    if (levels > MOST_LEVELS) report(`holding ${id}: ${levels === Infinity ? 'it owns itself' : `${levels} levels`}`);
  }
}

function checkHolding(w: World, c: Company & { holding: Holding }, report: (problem: string) => void): void {
  const { books, buyout } = c.holding;
  const what = `holding ${c.id}`;
  if (c.revenueM !== 0 || c.marketShare !== 0 || c.debt !== 0 || Object.values(c.execs).some((exec) => exec !== null)) report(`${what}: it has sales, debts or executives`);
  for (const list of [books.costBasis, books.costDay]) for (const id in list) if ((w.companies[Number(id)]?.shares[c.id] ?? 0) === 0) report(`${what}: books of company ${id}, but no shares`);
  if (buyout !== null && ((c.shares[buyout.byId] ?? 0) === 0 || (c.shares[buyout.toId] ?? 0) === 0)) report(`${what}: a price between who has no shares`);
  if ((c.holding.listedOn !== undefined) !== c.listed) report(`${what}: listed on day ${String(c.holding.listedOn)}`);
}
