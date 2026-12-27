/**
 * Acquisitions of private companies, by a larger company of the sector or by a
 * private-equity fund. Where the acquirer is a company with a board, the board
 * decides first to make the offer; the shareholders of the target then vote on it.
 */
import { voiceOf } from './blocs';
import { knowsOfBidFor, noteInsider, syncBoard } from './board';
import { onProceeds, onPurchase } from './books';
import { companiesOf, holdersOf, transferShares } from './captable';
import { onCompanyEvent } from './fame';
import { hasInterestIn, isDecidingExit, openMotion, pendingMotions, voidMotionsOf } from './governance';
import { takenAgainst } from './houseTies';
import { isByIdea, valueOf, valuePerShare } from './ideaWorth';
import { aiEstimateValue, distributeExit, matchingInvestors } from './investors';
import { balance, transfer } from './ledger';
import { dividendReserve, endCompany } from './lifecycle';
import { attach } from './marks';
import type { TraitMark } from './marks';
import { addNews, concernsPlayer } from './news';
import { cancelPendingOn } from './pending';
import { lastPurchase, tellPurchase } from './purchases';
import { noteGain } from './remembered';
import { GROUP_DRAW } from './kinIds';
import { chance, hash01, rand } from './rng';
import { mostToPayOut } from './holdingMoney';
import { holdingsById, isHolding, mayOwn, throughValue } from './holdings';
import { isRaising, voidRoundsOf } from './rounds';
import { recordStory } from './story';
import { hasDirectors } from './roles';
import { onSaleOrListing } from './success';
import type { Cents, Company, Id, Motion, PurchaseWhy, World } from './types';
import { companiesById, companyOf } from './util';

/** An acquiring company is worth at least this many times the target. */
const ACQUIRER_VALUE_RATIO = 3;
/** Relative change of the chance of an offer at full sentiment. */
const SENTIMENT_ON_OFFERS = 0.5;

/** Shares an acquirer has to pay for: all but its own. */
function sharesToBuy(target: Company, acquirerId: Id): number {
  return target.sharesOutstanding - (target.shares[acquirerId] ?? 0);
}

/** Whether the acquirer has the cash for the shares it lacks and for the target's overdraft. */
export function canAfford(w: World, target: Company, acquirerId: Id, pricePerShare: Cents): boolean {
  const overdraft = Math.max(0, -balance(w, target.id));
  const cost = sharesToBuy(target, acquirerId) * pricePerShare + overdraft;
  return balance(w, acquirerId) >= w.pack.params.model.mna.cashCoverage * cost;
}

/** False for the company itself, for one it has shares in, and wherever else a company may not have shares of that one (`mayOwn`): asked before anything is paid. */
function canBeAcquiredBy(w: World, target: Company, acquirerId: Id): boolean {
  const heldInAcquirer = w.companies[acquirerId]?.shares[target.id] ?? 0;
  return acquirerId !== target.id && heldInAcquirer === 0 && mayOwn(w, acquirerId, target.id) === null;
}

/** How deep the crisis of its sector is, 0..1: the strong buy the weak, and for less. */
const crisisOf = (w: World, c: Company) => Math.max(0, -w.markets[c.sectorId]!.mood);

function offerProbability(w: World, c: Company): number {
  if (c.listed || c.stage === 'idea' || c.sharesOutstanding === 0 || isByIdea(w, c)) return 0;
  const { mna: { offerProbabilityM, seekingSaleMultiplier }, cycle } = w.pack.params.model;
  const seeking = c.seekingSaleUntil !== null && c.seekingSaleUntil > w.day;
  return (
    offerProbabilityM[c.stage] *
    (seeking ? seekingSaleMultiplier : 1) *
    (1 + SENTIMENT_ON_OFFERS * w.macro.sentiment) *
    (1 + cycle.crisisOffers * crisisOf(w, c))
  );
}

/** A company large enough to buy another, and what it is worth once somebody has asked. */
interface Buyer {
  company: Company;
  value: number | null;
}

/** Finds those of a sector, by ascending id; and the holdings of the world with a company that works in it. */
interface Buyers {
  (sectorId: string): Buyer[];
  groups: (sectorId: string) => Buyer[];
}

/** The holdings that buy by themselves, as the companies of the world do: those of the groups that it has made, and never one that is the player's to decide on. */
function groupsWithCash(w: World): Company[] {
  if (w.holdingIds.length === 0 || w.pack.params.holding.reach !== 'world') return [];
  return holdingsById(w).filter((c) => {
    const voice = voiceOf(w, c.id);
    return voice !== null && voice !== w.playerId && c.holding.blockedSince === null && mostToPayOut(w, c) > 0;
  });
}

/**
 * Looks for them when first asked about a sector. Good as long as no company
 * changes, ends, or gains or loses cash.
 */
function buyersBySector(w: World): Buyers {
  const found = new Map<string, Buyer[]>(), ofGroups = new Map<string, Buyer[]>();
  let withCash: Company[] | undefined;
  const groups = (sectorId: string) => {
    withCash ??= groupsWithCash(w);
    let buyers = ofGroups.get(sectorId);
    if (buyers === undefined) {
      const sector = w.pack.sectors.findIndex(({ id }) => id === sectorId), { elsewhere } = w.pack.params.holding.groups;
      // Now and then one looks where it has nothing.
      buyers = withCash.filter(({ id }) => companiesOf(w, id).some((one) => w.companies[one]!.sectorId === sectorId) || hash01(w.seed, GROUP_DRAW, FOR_ELSEWHERE, w.day, id, sector) < elsewhere)
        .map((company) => ({ company, value: null }));
      ofGroups.set(sectorId, buyers);
    }
    return buyers;
  };
  const companies = (sectorId: string) => {
    let buyers = found.get(sectorId);
    if (buyers === undefined) {
      buyers = companiesById(w)
        .filter((c) => c.sectorId === sectorId && isBuyer(c))
        .map((company) => ({ company, value: null }));
      found.set(sectorId, buyers);
    }
    return buyers;
  };
  return Object.assign(companies, { groups });
}

/** Who could buy the target at this price, by ascending id. */
function eligibleAcquirers(w: World, buyers: Buyers, target: Company, pricePerShare: Cents): Id[] {
  if (isByIdea(w, target)) return [];
  const affordable = (id: Id) =>
    sharesToBuy(target, id) > 0 && canAfford(w, target, id, pricePerShare);
  const leastValue = ACQUIRER_VALUE_RATIO * valueOf(w, target);

  const companies = buyers(target.sectorId)
    .filter((buyer) => {
      const { id } = buyer.company;
      // Where the player decides alone, nobody buys companies in their place.
      if (buyer.company.ceoId === w.playerId && !hasDirectors(buyer.company)) return false;
      if (!canBeAcquiredBy(w, target, id) || !affordable(id)) return false;
      buyer.value ??= valueOf(w, buyer.company);
      return buyer.value >= leastValue;
    })
    .map(({ company }) => company);
  const funds = Object.values(w.funds).filter((f) => {
    const profile = w.investorProfiles[f.id];
    return (
      f.kind === 'pe' &&
      profile !== undefined &&
      profile.stages.includes(target.stage) &&
      (profile.sectors === null || profile.sectors.includes(target.sectorId)) &&
      affordable(f.id)
    );
  });
  // As a fund that buys whole, but mostly in the sectors where it is already, one that sells already, and with what it can spare; what it buys lives on under it.
  const groups = target.stage === 'seed' ? [] : buyers.groups(target.sectorId).filter((buyer) => {
    const { company } = buyer, cost = sharesToBuy(target, company.id) * pricePerShare;
    if (!canBeAcquiredBy(w, target, company.id) || !affordable(company.id) || cost > mostToPayOut(w, company)) return false;
    buyer.value ??= throughValue(w, company.id, (one) => valueOf(w, one));
    return buyer.value >= leastValue;
  }).map(({ company }) => company);
  return [...companies, ...funds, ...groups].map(({ id }) => id).sort((a, b) => a - b);
}

/** One of the candidate acquirers at random, the more likely the more cash it has; all have some. */
function pickByCash(w: World, ids: Id[]): Id {
  let left = rand(w) * ids.reduce((sum, id) => sum + balance(w, id), 0);
  for (const id of ids) {
    left -= balance(w, id);
    if (left < 0) return id;
  }
  return ids[ids.length - 1]!; // only reached through rounding
}

/** This month's offers: each opens a motion for the shareholders of the target. */
export function stepAcquisitionsMonth(w: World): void {
  const [minPremium, maxPremium] = w.pack.params.acquisitionPremium;
  // Offers open votes and close what the player had pending: no company changes meanwhile,
  // nor does its cash.
  const buyers = buyersBySector(w);
  for (const target of companiesById(w)) {
    const probability = offerProbability(w, target);
    if (probability === 0 || !chance(w, probability)) continue;
    if (isRaising(w, target.id) || isDecidingExit(w, target.id)) continue;

    const usual = minPremium + rand(w) * (maxPremium - minPremium);
    const premium = usual * (1 - w.pack.params.model.cycle.crisisPremium * crisisOf(w, target));
    const pricePerShare = Math.round(valuePerShare(w, target) * (1 + premium));
    const acquirers = eligibleAcquirers(w, buyers, target, pricePerShare);
    if (acquirers.length === 0) continue;
    const acquirerId = pickByCash(w, acquirers);
    const acquirer = w.companies[acquirerId];
    if (acquirer === undefined || !hasDirectors(acquirer)) {
      openMotion(w, target.id, 'acquisition', null, { acquirerId, pricePerShare });
      cancelPendingOn(w, target.id);
      continue;
    }
    // Its board decides first, on the premium: the price is that of the day the target is asked.
    askAcquirerBoard(w, acquirerId, target.id, Math.round(premium * 1000));
  }
  offerForHoldings(w);
}

/** Among the draws of groups, that of who would buy a holding whole; and of a holding that looks at a sector where it has nothing. */
const FOR_WHOLE = 3, FOR_ELSEWHERE = 9;

/**
 * This month's offers for whole holdings: from funds that buy grown companies, who take them as they are, with all there is under them. They give what they think it goes for and
 * something on top, as for any company, but never more than what they think there is under it. Nothing is drawn from the generator of the world.
 */
function offerForHoldings(w: World): void {
  const [minPremium, maxPremium] = w.pack.params.acquisitionPremium;
  const { offerProbabilityM, seekingSaleMultiplier } = w.pack.params.model.mna;
  for (const c of holdingsById(w)) {
    const u = (n: number) => hash01(w.seed, GROUP_DRAW, FOR_WHOLE, w.day, c.id, n);
    const seeking = c.seekingSaleUntil !== null && c.seekingSaleUntil > w.day;
    if (c.listed || c.sharesOutstanding === 0 || u(0) >= offerProbabilityM.mature * (seeking ? seekingSaleMultiplier : 1)) continue;
    if (isRaising(w, c.id) || isDecidingExit(w, c.id)) continue;
    const premium = minPremium + u(1) * (maxPremium - minPremium);
    const offers = matchingInvestors(w, c).flatMap(({ holderId }) => {
      if (w.funds[holderId]?.kind !== 'pe' || sharesToBuy(c, holderId) === 0) return [];
      const most = throughValue(w, c.id, (one) => aiEstimateValue(w, holderId, one.id));
      const pricePerShare = Math.floor(Math.min(most, aiEstimateValue(w, holderId, c.id) * (1 + premium)) / c.sharesOutstanding);
      return pricePerShare >= 1 && canAfford(w, c, holderId, pricePerShare) ? [{ acquirerId: holderId, pricePerShare }] : [];
    });
    if (offers.length === 0) continue;
    openMotion(w, c.id, 'acquisition', null, offers[Math.floor(u(2) * offers.length)]!);
    cancelPendingOn(w, c.id);
  }
}

/**
 * Puts to the board of the acquirer whether to offer that premium for the target;
 * null, and nothing happens, if it is already deciding on a purchase. If the player
 * sits on that board, or leads the company, they now know what nobody else does: what they had pending on
 * the target is called off, and they may not trade it until the board has decided
 * (`knowsOfBidFor`).
 */
export function askAcquirerBoard(w: World, acquirerId: Id, targetId: Id, premiumPermille: number): Motion | null {
  const deciding = pendingMotions(w, acquirerId).some((m) => m.kind === 'acquire' && m.status === 'open');
  if (deciding) return null;
  const motion = openMotion(w, acquirerId, 'acquire', null, { targetId, premiumPermille });
  noteInsider(w, motion);
  if (knowsOfBidFor(w, targetId)) cancelPendingOn(w, targetId);
  return motion;
}

/** What an offer at that premium over the value of today comes to for each share; the name is inside the value. */
export function offeredPerShare(w: World, target: Company, premiumPermille: number): Cents {
  return Math.round(valuePerShare(w, target) * (1 + premiumPermille / 1000));
}

/** Whether the acquirer could make that offer for the target today. */
export function canStillOffer(w: World, acquirerId: Id, targetId: Id, premiumPermille: number): boolean {
  const target = w.companies[targetId];
  if (target === undefined || target.listed || target.sharesOutstanding === 0 || isByIdea(w, target)) return false;
  if (w.companies[acquirerId] === undefined && w.funds[acquirerId] === undefined) return false;
  if (isRaising(w, targetId) || isDecidingExit(w, targetId)) return false;
  if (!canBeAcquiredBy(w, target, acquirerId) || sharesToBuy(target, acquirerId) <= 0) return false;
  const pricePerShare = offeredPerShare(w, target, premiumPermille);
  return pricePerShare > 0 && canAfford(w, target, acquirerId, pricePerShare);
}

/** Whether the company is of those that buy others. */
export const isBuyer = (c: Company): boolean => c.stage === 'growth' || c.stage === 'mature';

/**
 * Whether a company could ever be bought by that one, as far as everybody can see. Nobody buys whole one that is still valued for the
 * idea of who founded it: they would pay the founder for money that investors have just put in.
 */
export function isPossibleTarget(w: World, acquirer: Company, target: Company): boolean {
  return !target.listed && target.stage !== 'idea' && !isByIdea(w, target) && target.sharesOutstanding > 0 && target.sectorId === acquirer.sectorId
    && canBeAcquiredBy(w, target, acquirer.id) && sharesToBuy(target, acquirer.id) > 0;
}

/**
 * The offer that the player, who leads the acquirer, has asked for: on what they think a share of
 * the target goes for, not on the truth, which its price would tell them.
 */
export function askedPerShare(w: World, target: Company, premiumPermille: number): Cents {
  return Math.round(aiEstimateValue(w, w.playerId!, target.id) * (1 + premiumPermille / 1000) / target.sharesOutstanding);
}

/** Whether the acquirer has the cash for that offer and keeps the reserve that a dividend would leave. An overdraft of the target is not for them to know. */
export function canPayAsked(w: World, acquirer: Company, target: Company, premiumPermille: number): boolean {
  const pricePerShare = askedPerShare(w, target, premiumPermille);
  const cost = w.pack.params.model.mna.cashCoverage * sharesToBuy(target, acquirer.id) * pricePerShare;
  return pricePerShare > 0 && Number.isSafeInteger(Math.ceil(cost)) && balance(w, acquirer.id) >= cost + dividendReserve(w, acquirer);
}

/**
 * Whether the shareholders of the target can be asked today for the offer that the player has asked
 * for: as for any other, and not if the player has come to have an interest in the target since.
 */
export function canStillAsk(w: World, acquirerId: Id, targetId: Id, premiumPermille: number): boolean {
  const [acquirer, target] = [w.companies[acquirerId], w.companies[targetId]];
  if (acquirer === undefined || target === undefined || !isPossibleTarget(w, acquirer, target)) return false;
  if (isRaising(w, targetId) || isDecidingExit(w, targetId) || hasInterestIn(w, w.playerId!, targetId)) return false;
  return canPayAsked(w, acquirer, target, premiumPermille);
}

/** Whether the last purchase that the company has decided on is that one, and it was the player who asked for it. */
function wasAskedFor(w: World, acquirerId: Id, targetId: Id): boolean {
  const last = w.playerId === null ? null : lastPurchase(w, acquirerId);
  return last !== null && last.payload.targetId === targetId && last.proposerId === w.playerId;
}

/**
 * Asks the shareholders of the target, once the acquirer has decided to make the
 * offer: at the price of today, worked out as `stepAcquisitionsMonth` does. Null,
 * and nothing happens, if the target is gone, listed, raising capital or deciding
 * an exit, or the acquirer is gone or can no longer pay.
 */
export function openAcquisitionVote(w: World, acquirerId: Id, targetId: Id, premiumPermille: number): Motion | null {
  if (wasAskedFor(w, acquirerId, targetId)) {
    if (!canStillAsk(w, acquirerId, targetId, premiumPermille)) return null;
    const asked = askedPerShare(w, w.companies[targetId]!, premiumPermille);
    return openMotion(w, targetId, 'acquisition', null, { acquirerId, pricePerShare: asked });
  }
  if (!canStillOffer(w, acquirerId, targetId, premiumPermille)) return null;
  const pricePerShare = offeredPerShare(w, w.companies[targetId]!, premiumPermille);
  return openMotion(w, targetId, 'acquisition', null, { acquirerId, pricePerShare });
}

/** Why the offer that the company has decided on cannot be put to the shareholders of the target today. */
function whyNotPut(w: World, acquirer: Company, targetId: Id): PurchaseWhy {
  const target = w.companies[targetId];
  if (target === undefined) return 'targetGone';
  if (!isPossibleTarget(w, acquirer, target)) return 'notForSale';
  if (isRaising(w, targetId) || isDecidingExit(w, targetId)) return 'targetBusy';
  return wasAskedFor(w, acquirer.id, targetId) && hasInterestIn(w, w.playerId!, targetId) ? 'conflict' : 'noCash';
}

/**
 * Puts the offer that the company has decided on to the shareholders of the target (`openAcquisitionVote`), or tells the
 * player, if they are to know, why it was not. `isBusy`: something the target has decided today is still to be done.
 */
export function putOffer(w: World, acquirerId: Id, targetId: Id, premiumPermille: number, isBusy = false): Motion | null {
  const acquirer = w.companies[acquirerId];
  const vote = isBusy ? null : openAcquisitionVote(w, acquirerId, targetId, premiumPermille);
  if (vote === null && acquirer !== undefined) {
    tellPurchase(w, acquirerId, targetId, 'notPut', isBusy ? 'targetBusy' : whyNotPut(w, acquirer, targetId));
  }
  return vote;
}

/**
 * Carries out an offer that the shareholders of the target have answered, and tells the player how it ended, if they are to
 * know. True if the target has changed hands or is no more.
 */
export function settleOffer(w: World, m: Motion): boolean {
  const { acquirerId, pricePerShare } = m.payload as { acquirerId: Id; pricePerShare: Cents };
  const target = w.companies[m.companyId];
  if (m.status !== 'passed' || target === undefined) {
    if (m.status === 'rejected') tellPurchase(w, acquirerId, m.companyId, 'refused');
    else tellPurchase(w, acquirerId, m.companyId, 'fellThrough', 'targetGone');
    return false;
  }
  const resent = takenAgainst(w, m);
  if (executeAcquisition(w, target.id, acquirerId, pricePerShare)) {
    resent();
    tellPurchase(w, acquirerId, target.id, 'bought');
    return true;
  }
  const isForSale = !target.listed && canBeAcquiredBy(w, target, acquirerId);
  tellPurchase(w, acquirerId, target.id, 'fellThrough', isForSale ? 'noCash' : 'notForSale');
  return false;
}

/** Moves everything the target has into the acquirer and ends it. */
function absorb(w: World, target: Company, acquirer: Company): void {
  acquirer.revenueM += target.revenueM;
  acquirer.costsM += target.costsM;
  acquirer.employees += target.employees;
  acquirer.debt += target.debt;
  for (const companyId of companiesOf(w, target.id)) {
    const held = companyOf(w, companyId).shares[target.id]!;
    transferShares(w, companyId, target.id, acquirer.id, held);
    // The seats the target had there are the acquirer's now.
    syncBoard(w, companyOf(w, companyId));
  }
  // The target must end with no cash, or `endCompany` would pay it to the former holders.
  const cash = balance(w, target.id);
  if (cash >= 0) transfer(w, target.id, acquirer.id, cash, 'acquisition');
  else transfer(w, acquirer.id, target.id, -cash, 'acquisition');
  endCompany(w, target.id, 'acquired', acquirer.id);
}

/** Makes the fund, or the holding, which has already paid, the only holder of a company that lives on. */
function takeOver(w: World, target: Company, fundId: Id): void {
  // Asked now: the player is about to lose their shares.
  const aboutPlayer = concernsPlayer(w, target.id, null);
  cancelPendingOn(w, target.id);
  // While those who were voting still have their shares.
  voidMotionsOf(w, target.id);
  for (const { holderId, shares } of holdersOf(w, target.id)) {
    if (holderId !== fundId) transferShares(w, target.id, holderId, fundId, shares);
  }
  voidRoundsOf(w, target.id);
  // The directors of those who sold go; the fund sends its own.
  syncBoard(w, target);
  // It was the former holders who wanted to sell.
  target.seekingSaleUntil = null;
  recordStory(w, target.id, 'takenOver', { ref: fundId });
  const data = { name: target.name, acquirerId: fundId };
  addNews(w, { kind: 'acquired', companyId: target.id, personId: null, data }, aboutPlayer);
}

/**
 * Buys every share the acquirer does not hold yet, at the same price for all.
 * Does nothing and returns false if the deal is no longer possible: one side is
 * gone, the acquirer cannot pay, or the target has been listed in the meantime.
 */
export function executeAcquisition(
  w: World,
  targetId: Id,
  acquirerId: Id,
  pricePerShare: Cents,
): boolean {
  if (!Number.isSafeInteger(pricePerShare) || pricePerShare <= 0) {
    throw new RangeError(`invalid price per share ${pricePerShare}`);
  }
  const target = w.companies[targetId];
  const acquirer = w.companies[acquirerId];
  if (target === undefined || target.listed || isByIdea(w, target)) return false;
  if (acquirer === undefined && w.funds[acquirerId] === undefined) return false;
  if (!canBeAcquiredBy(w, target, acquirerId)) return false;
  if (!canAfford(w, target, acquirerId, pricePerShare)) return false;

  // Sold for at least what it is worth: asked before any money moves.
  // To sell a holding well says nothing of who leads it: what there is under it goes on as before.
  const soldWell = !isHolding(target) && pricePerShare >= valuePerShare(w, target);
  for (const { holderId, shares } of holdersOf(w, targetId)) {
    if (holderId === acquirerId) continue;
    const proceeds = shares * pricePerShare;
    transfer(w, acquirerId, holderId, proceeds, 'acquisition');
    // A holding has the shares from now on, and what they have cost it; whoever absorbs what it buys has none.
    if (acquirer !== undefined && isHolding(acquirer)) onPurchase(w, acquirerId, targetId, proceeds, shares);
    if (w.funds[holderId] !== undefined) distributeExit(w, holderId, proceeds);
    onProceeds(w, holderId, targetId, 'acquisition', proceeds, shares, acquirerId);
    if (holderId !== w.playerId) noteGain(w, target, holderId, proceeds);
  }
  // While the target still says who was at its top.
  let marks: TraitMark[] = [];
  if (soldWell) {
    marks = onCompanyEvent(w, target, 'soldWell');
    onSaleOrListing(w, target, acquirerId);
  }
  // Bought by a holding, as by a fund, it lives on under it.
  if (acquirer !== undefined && !isHolding(acquirer)) absorb(w, target, acquirer);
  else takeOver(w, target, acquirerId);
  attach(w, 'acquired', targetId, marks);
  return true;
}
