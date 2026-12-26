/** What several answers to the interface share: who a holder is, what a stake looks worth, the round a company has open. */
import { companiesDecidedBy, waysOf } from '../blocs';
import { booksOf } from '../books';
import { isoFromDay, yearsBetween } from '../calendar';
import { stake } from '../captable';
import { mostToSubscribe } from '../inside';
import type { TradesOnceLeft } from '../inside';
import { estimate, eyesOn, growthTrend, middle, worthEstimate } from '../knowledge';
import { personName } from '../people';
import { waitMarks } from '../player';
import { lockedShares, playerEscrow, playerOf } from '../playerBooks';
import { isCheapForFounder, proRataOf } from '../rounds';
import { PUBLIC, WORLD } from '../types';
import type { BuyOffer, Cents, Company, Estimate, Id, Listing, PlayerState, Round, SectorPhase, Setback, TradingBlock, World } from '../types';
import { companyOf, mulDiv } from '../util';
import type { AcquirerView, CompanyRow, ListingView, OfferView, PositionView, RoundOffer, RoundView, ThroughView, TradesOnceLeftView, TradingBlockView } from '../viewTypes';

/** Days before something that waits for the player ends when they are told of it again. */
export const REMINDER_DAYS = 5;
/** The name of the public, for the interface to translate. */
const PUBLIC_NAME = 'public';
export const byItalian = new Intl.Collator('it').compare;

export function holderOf(w: World, id: Id): { name: string; kind: string } {
  if (id === PUBLIC) return { name: PUBLIC_NAME, kind: 'public' };
  const person = personName(w, id);
  if (person !== null) return { name: person, kind: 'person' };
  const fund = w.funds[id];
  if (fund !== undefined) return { name: fund.name, kind: 'fund' };
  // An offer or a vote may outlive whoever made it.
  return { name: w.companies[id]?.name ?? w.tombstones[id]?.name ?? '', kind: 'company' };
}

export function acquirerOf(w: World, id: unknown): AcquirerView | null {
  if (typeof id !== 'number') return null;
  const company = w.companies[id] ?? w.tombstones[id];
  if (company !== undefined) return { id, name: company.name, isCompany: true };
  const fund = w.funds[id];
  return fund === undefined ? null : { id, name: fund.name, isCompany: false };
}

/** What the shares of a company count for in what the observer owns: what they think those would go for, rounded outwards. */
export function holdingValue(w: World, obs: Id, c: Company): Estimate {
  const { low, high, exact } = worthEstimate(w, obs, obs, c);
  const part = (total: number) => mulDiv(total, c.shares[obs] ?? 0, c.sharesOutstanding);
  const top = part(high);
  return { low: part(low).quotient, high: top.quotient + (top.remainder > 0 ? 1 : 0), exact };
}

function openRoundOf(w: World, c: Company): Round | null {
  const round = c.lastRoundId === null ? undefined : w.rounds[c.lastRoundId];
  return round?.status === 'open' ? round : null;
}

/** With whose shares the player is in the company: their own, or else those of the holding of theirs that has most. */
function holderFor(w: World, obs: Id, companyId: Id): Id {
  const ways = waysOf(w, companyOf(w, companyId), obs);
  return ways.length === 0 || ways[0]!.holderId === obs ? obs : ways.reduce((best, way) => (way.shares > best.shares ? way : best)).holderId;
}

/**
 * Open rounds of the companies the player holds, by themself or through a holding, to which they have not subscribed and
 * may subscribe, soonest to close first; none for any other observer.
 */
export function roundsAwaiting(w: World, obs: Id): Round[] {
  const state = stateOf(w, obs);
  if (state === null || state.gameOver) return [];
  return companiesDecidedBy(w, obs)
    .flatMap((id) => {
      const round = openRoundOf(w, companyOf(w, id)), ways = round === null ? [] : waysOf(w, companyOf(w, id), obs).map(({ holderId }) => holderId);
      if (round === null || ways.some((one) => round.commitments[one] !== undefined)) return [];
      const holder = holderFor(w, obs, id);
      const most = mostToSubscribe(w, round, holder) ?? (isCheapForFounder(w, round, holder) ? proRataOf(w, round, holder) : null);
      // Kept from trading by a post, and with too few shares for the part that is theirs to buy one more.
      return most === null || most >= round.pricePerShare ? [round] : [];
    })
    .sort((a, b) => a.closesDay - b.closesDay || a.id - b.id);
}

export const roundViewsAwaiting = (w: World, obs: Id) =>
  roundsAwaiting(w, obs).map((r) => roundView(w, obs, companyOf(w, r.companyId), holderFor(w, obs, r.companyId))!);

/** The setbacks that wait for a choice of the player's, by ascending id; none for any other observer. */
export function setbacksAwaiting(w: World, obs: Id): Setback[] {
  return (stateOf(w, obs)?.gameOver ?? true) ? [] : Object.values(w.setbacks);
}

const VERDICTS: RoundOffer['verdict'][] = ['below', 'within', 'above'];

/** Compares the price of the company's open round with what the observer thinks; null without a round. */
export function offerOf(w: World, obs: Id, c: Company): RoundOffer | null {
  const round = openRoundOf(w, c);
  if (round === null) return null;
  const agreed = round.pricePerShare * c.sharesOutstanding;
  const known = estimate(w, eyesOn(w, obs, c), c, 'valuation');
  const verdict = agreed < known.low ? 'below' : agreed > known.high ? 'above' : 'within';
  // First by verdict, since ranges may be wider or narrower, then by how many times the estimate it is.
  const dearness = VERDICTS.indexOf(verdict) + agreed / (agreed + middle(known));
  return { agreed, estimate: known, verdict, dearness };
}

export function rowOf(w: World, obs: Id, c: Company): CompanyRow {
  const eyes = eyesOn(w, obs, c);
  return {
    id: c.id,
    name: c.name,
    sectorId: c.sectorId,
    stage: c.stage,
    foundedIso: isoFromDay(c.foundedDay),
    listed: c.listed,
    revenueY: estimate(w, eyes, c, 'revenueY'),
    valuation: estimate(w, eyes, c, 'valuation'),
    myStake: stake(w, c.id, obs),
    offer: offerOf(w, obs, c),
    growthTrend: growthTrend(w, eyes, c),
    sectorPhase: phaseOf(w, c.sectorId),
  };
}

/** The phase of a sector, unless the game has no cycles; holdings are of none. */
export function phaseOf(w: World, sectorId: string): SectorPhase | null {
  return w.pack.params.model.cycle.on ? w.markets[sectorId]?.phase ?? null : null;
}

/** The holding through which something is done, if it is not the player themself. */
export const throughOf = (w: World, via: Id | undefined): ThroughView => (via === undefined ? {} : { via: { id: via, name: w.companies[via]?.name ?? w.tombstones[via]?.name ?? '' } });

/** `holder`: the observer, or a holding of theirs for which they ask. */
export function roundView(w: World, obs: Id, c: Company, holder: Id = obs): RoundView | null {
  const round = openRoundOf(w, c);
  if (round === null) return null;
  const held = c.shares[holder] ?? 0;
  const most = obs === w.playerId ? mostToSubscribe(w, round, holder) : null;
  const isCheap = obs === w.playerId && most === null && isCheapForFounder(w, round, holder) && proRataOf(w, round, holder) < round.targetAmount;
  return {
    id: round.id,
    companyId: c.id,
    companyName: c.name,
    sectorId: c.sectorId,
    stage: c.stage,
    label: round.label,
    targetAmount: round.targetAmount,
    pricePerShare: round.pricePerShare,
    minTicket: round.minTicket,
    closesIso: isoFromDay(round.closesDay),
    daysLeft: round.closesDay - w.day,
    status: round.status,
    ...throughOf(w, holder === obs ? undefined : holder),
    myCommitment: round.commitments[holder] ?? 0,
    myPreemption: proRataOf(w, round, holder),
    most: isCheap ? proRataOf(w, round, holder) : most,
    ...(isCheap && { cheapForFounder: true as const }),
    myShares: held,
    sharesOutstanding: c.sharesOutstanding,
    offer: offerOf(w, obs, c)!,
    seat: {
      offered: round.seatOffered,
      asked: round.seatRequests.includes(holder),
      minPart: w.pack.params.team.board.seatRoundMinPart,
    },
  };
}

export function offerView(w: World, o: BuyOffer): OfferView {
  const seller = holderOf(w, o.sellerId);
  // Offers are the player's alone.
  const marks = waitMarks(w, w.playerId!, o);
  return {
    id: o.id,
    companyId: o.companyId,
    companyName: companyOf(w, o.companyId).name,
    ...throughOf(w, o.via),
    sellerId: o.sellerId,
    sellerName: seller.name,
    sellerKind: seller.kind,
    shares: o.shares,
    pricePerShare: o.pricePerShare,
    decidesIso: isoFromDay(o.decidesDay),
    ...(marks.length > 0 && { marks }),
  };
}

/** Since when the observer has held shares of the company, what they have paid, and how long ago the player paid for them. `via`: the same of a holding of theirs. */
export function heldFor(
  w: World, obs: Id, state: PlayerState, companyId: Id, via?: Id,
): Pick<PositionView, 'heldSinceIso' | 'heldDays' | 'dividends' | 'costDays' | 'locked'> {
  const since = w.heldSince[`${via ?? obs}:${companyId}`];
  const paidOn = (via === undefined ? state : booksOf(w, via)!).costDay[companyId];
  const locked = via === undefined ? lockedShares(w, companyOf(w, companyId)) : null;
  return {
    heldSinceIso: since === undefined ? null : isoFromDay(since),
    heldDays: since === undefined ? null : w.day - since,
    dividends: since === undefined || via !== undefined ? 0 : (state.received[companyId]?.net ?? 0),
    costDays: paidOn === undefined ? null : w.day - paidOn,
    locked: locked === null ? null : { why: locked.why, shares: locked.shares, untilIso: isoFromDay(locked.until) },
  };
}

export function listingView(w: World, obs: Id, l: Listing): ListingView {
  const company = companyOf(w, l.companyId);
  return {
    id: l.id,
    companyId: l.companyId,
    companyName: company.name,
    ...throughOf(w, l.via),
    shares: l.shares,
    pricePerShare: l.pricePerShare,
    openedIso: isoFromDay(l.openedDay),
    isAboveEstimate: l.pricePerShare * company.sharesOutstanding > estimate(w, obs, company, 'valuation').high,
    // On the anniversary it is exactly a year, not more.
    isOld: yearsBetween(l.openedDay, w.day - 1) >= 1,
  };
}

/**
 * What anyone can tell a company would go for: the market price if listed, or else
 * the outsiders' estimate, name included. League tables are built on nothing better.
 */
export function publicValue(w: World, c: Company): Estimate {
  return estimate(w, WORLD, c, 'valuation');
}

/** The cash that each has in escrow, for rounds that are still open: still theirs, and nobody is told that it waits there. */
export function waitingCash(w: World): (holderId: Id) => Cents {
  const waiting = new Map<Id, Cents>();
  for (const roundId of w.roundIds) {
    const { status, commitments } = w.rounds[roundId]!;
    if (status === 'open') for (const id in commitments) waiting.set(Number(id), (waiting.get(Number(id)) ?? 0) + commitments[id]!);
  }
  if (w.playerId !== null) waiting.set(w.playerId, playerEscrow(w));
  return (id) => waiting.get(id) ?? 0;
}

/** The player's state, or null for any other observer. */
export function stateOf(w: World, obs: Id) {
  const player = playerOf(w);
  return player?.id === obs ? player.state : null;
}

export const blockView = ({ why, left, day, dayIs }: TradingBlock): TradingBlockView =>
  ({ why, left, dayIso: day === null ? null : isoFromDay(day), dayIs });

export function tradesLeftView(then: TradesOnceLeft | null): TradesOnceLeftView | null {
  if (then === null) return null;
  const { block, open } = then;
  return {
    block: block === null ? null : blockView(block),
    open: open === null ? null : { untilIso: isoFromDay(open.until), againIso: isoFromDay(open.again) },
  };
}
