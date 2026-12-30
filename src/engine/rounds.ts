/**
 * Funding rounds: a company offers new shares at a fixed price, investors
 * commit cash that waits in escrow, and on the closing day the shares are
 * issued and what was not spent is given back.
 */
import { tieWith } from './bonds';
import { ymd } from './calendar';
import { monthsOfCash } from './founding';
import { voiceOf } from './blocs';
import { holdersOf, issueShares } from './captable';
import { isHoldingId } from './holdingIds';
import { mayOwn } from './holdings';
import { BURN_MONTHS, monthlyBurn, wantedStaff } from './financials';
import { isClosing, isDecidingExit, openMotion, pendingMotions, voidLapsed } from './governance';
import { sectorById } from './datapack';
import { fameOf, fameStars, leadFame } from './fame';
import { endLean, foundedOf, leanPart, notePaid } from './founded';
import { firstMoney, foundedValue, hasBackers, isByIdea, noteRoundPrice, putIn } from './ideaWorth';
import { aiEstimateValue, allInvestors, chooseTicket, investorChoosiness, lookersToday } from './investors';
import { balance, newId, transfer } from './ledger';
import { addNews, concernsPlayer } from './news';
import { onMoneyIn, onPurchase } from './books';
import { keepInMind } from './ownDeals';
import { openOffersTotal } from './playerBooks';
import { noteRescue, noteWatered } from './remembered';
import { recordStory } from './story';
import { hash01 } from './rng';
import { averageAbility } from './abilities';
import { areaSkill } from './atWork';
import { raisesAlone, warnOfCash } from './mandate';
import { boldChance, priceLimits } from './roundPrice';
import type { PriceByAmount } from './roundPrice';
import { isInOwnHands } from './success';
import { isSeenRaising, mayBeTold } from './proposals';
import { isPlayersCare } from './red';
import { ESCROW, WORLD } from './types';
import type { Cents, Company, Day, Id, Motion, NotOpened, OwnBlock, Round, World } from './types';
import { companyOf, insertAscending, mulDiv } from './util';
import { annualProfit, facesPayM, teamPayM, trueValuation } from './valuation';

/** Smallest ticket as a fraction of the target. */
const MIN_TICKET_SHARE = 0.005;
/** Smallest target proposed, in minimum tickets. */
const MIN_TARGET_TICKETS = 4;
const RETENTION_DAYS = 365;
/** After a failed round, days in which the company does not ask for money again. */
export const RETRY_DAYS = 90;
/** Months in a row that a company may close below zero, whatever it is waiting for. */
export const MOST_MONTHS_BELOW = 6;
const CENTS_PER_EURO = 100;
/** Keeps the draw behind a round's price apart from other draws with `hash01`. */
const PRICE_SALT = 2;

/** By number of rounds closed before; later ones are all 'D+'. */
const LABELS = ['pre-seed', 'seed', 'A', 'B', 'C'] as const;

/** What the next round of a company is called, by how many it has closed. */
export function roundLabel(roundsClosed: number): Round['label'] {
  return LABELS[roundsClosed] ?? 'D+';
}

/** Which one a round with that label is among those of its company, from 1; null for the later ones, all labelled alike. */
export function roundOrdinal(label: Round['label']): number | null {
  const at = (LABELS as readonly string[]).indexOf(label);
  return at < 0 ? null : at + 1;
}

function roundOf(w: World, roundId: Id): Round {
  const round = w.rounds[roundId];
  if (round === undefined) throw new Error(`unknown round ${roundId}`);
  return round;
}

function commitmentsById(round: Round): { holderId: Id; amount: Cents }[] {
  return Object.entries(round.commitments)
    .map(([holderId, amount]) => ({ holderId: Number(holderId), amount }))
    .sort((a, b) => a.holderId - b.holderId);
}

function committedTotal(round: Round): Cents {
  let sum = 0;
  for (const key in round.commitments) sum += round.commitments[key as unknown as Id]!;
  return sum;
}

/** What has been put in each open round so far, kept beside the world and never saved: it is asked every day, and changes when somebody commits or takes it back. */
const soFar = new WeakMap<Round, Cents>();

function putInSoFar(round: Round): Cents {
  let sum = soFar.get(round);
  if (sum === undefined) soFar.set(round, sum = committedTotal(round));
  return sum;
}

/** The company's latest round, or undefined if it had none lately. */
function lastRound(w: World, companyId: Id): Round | undefined {
  const { lastRoundId } = companyOf(w, companyId);
  return lastRoundId === null ? undefined : w.rounds[lastRoundId];
}

export function hasOpenRound(w: World, companyId: Id): boolean {
  return lastRound(w, companyId)?.status === 'open';
}

/** What a share costs in the round of the company that is open; null if none is. */
export function openRoundPrice(w: World, companyId: Id): Cents | null {
  const round = lastRound(w, companyId);
  return round?.status === 'open' ? round.pricePerShare : null;
}

/** True if a round is open, or closed just today: there is money of others on its way, which nothing else is to share out. */
export function isRoundOpen(w: World, companyId: Id): boolean {
  const round = lastRound(w, companyId);
  return round?.status === 'open' || (round?.status === 'closed' && round.closesDay === w.day);
}

/**
 * True if a round is open or closed just today, or the shareholders are deciding
 * on one or have approved one that is not applied yet.
 */
export function isRaising(w: World, companyId: Id): boolean {
  return (
    isRoundOpen(w, companyId) ||
    pendingMotions(w, companyId).some(
      (m) => m.kind === 'capitalIncrease' && m.status !== 'rejected',
    )
  );
}

/**
 * Whether investors have turned the company down, or those who decide on it an increase, too lately for it to ask again. A round asked for against the odds, to which nobody came
 * (`Round.unheard`), keeps it from asking again only as long as investors would not hear of it: whoever has tried too early must not miss the day on which they would come.
 */
export function failedLately(w: World, c: Company): boolean {
  const isLate = (day: Day | null) => day !== null && w.day - day < RETRY_DAYS;
  if (isLate(c.lastRefusedRoundDay ?? null)) return true;
  if (!isLate(c.lastFailedRoundDay)) return false;
  const wasUnheard = c.lastRoundId !== null && w.rounds[c.lastRoundId]?.unheard === true;
  return !(wasUnheard && ideaRound(w, c, Math.max(leastTarget(w), usualTarget(w, c))) !== null);
}

/** The increase that is being voted on, or was approved and is not carried out yet; undefined if there is none. */
const votedIncrease = (w: World, c: Company): Motion | undefined =>
  pendingMotions(w, c.id).find((m) => m.kind === 'capitalIncrease' && m.status !== 'rejected');

/**
 * Whether new capital on its way keeps the company from failing at the close of this month: a round that is open, or a vote on one. Of
 * the companies held to it (`isPlayersCare`), one vote alone each time it goes below zero, and nothing for more than half a year.
 */
export function isSpared(w: World, c: Company): boolean {
  if (!isPlayersCare(w, c)) return isRaising(w, c.id);
  if (c.distressMonths > MOST_MONTHS_BELOW) return false;
  const vote = votedIncrease(w, c);
  return vote === undefined ? isRaising(w, c.id) : hasOpenRound(w, c.id) || (c.savedByVote ?? vote.id) === vote.id;
}

/** The day until which new capital on its way keeps the company from failing, as far as that person may know of it; null if none does. */
export function sparedUntil(w: World, obs: Id, c: Company): Day | null {
  if (hasOpenRound(w, c.id)) return lastRound(w, c.id)!.closesDay;
  const vote = votedIncrease(w, c);
  return vote !== undefined && isSeenRaising(w, c.id, obs) && (c.savedByVote ?? vote.id) === vote.id ? vote.deadlineDay : null;
}

/** Notes, at the close of a month below zero, the vote that may keep the company from failing. */
export function noteSavingVote(w: World, c: Company): void {
  const vote = votedIncrease(w, c);
  if (vote !== undefined && c.savedByVote === undefined && isPlayersCare(w, c)) c.savedByVote = vote.id;
}

/** The least a company may ask investors for. */
export const leastTarget = (w: World): Cents => MIN_TARGET_TICKETS * w.pack.params.minTicketFloor;

/** Before its first month a new idea has no history: its costs are its burn. */
const isNewIdea = (c: Company): boolean => c.stage === 'idea' && c.history.length === 0 && c.costsM > 0;

/** What a company asks for when it is left to itself: what it loses in the months a round is to last, to the euro, or the least there is. */
export function usualTarget(w: World, c: Company): Cents {
  const burn = isNewIdea(c) ? c.costsM : monthlyBurn(c);
  const wanted = Math.max((leanPart(w, c) < 1 ? askCostsM(w, c) : burn) * w.pack.params.roundTargetMonths, leastTarget(w));
  return Math.round(wanted / CENTS_PER_EURO) * CENTS_PER_EURO;
}

/**
 * Opens a motion for a capital increase if the company is running out of cash,
 * unless its shareholders are deciding on a sale or a listing, or investors have
 * turned it down in the last 90 days (or it could put off bankruptcy forever). Not where the
 * player leads it and has kept the matter to themself.
 */
export function maybeProposeRound(w: World, c: Company): Motion | null {
  // Before it asks for any: what it has is what the player is told of.
  warnOfCash(w, c);
  if (!raisesAlone(w, c) || failedLately(w, c)) return null;
  const runway = isNewIdea(c) && !isByIdea(w, c) ? Math.max(0, balance(w, c.id)) / c.costsM : monthsOfCash(w, c);
  if (runway >= w.pack.params.roundRunwayTriggerMonths) return null;
  if (c.listed && annualProfit(c) > 0) return null;
  if (isRaising(w, c.id) || isDecidingExit(w, c.id) || isClosing(w, c.id)) return null;

  const targetAmount = usualTarget(w, c);
  if (isByIdea(w, c)) {
    // Nobody is asked to vote on money that nobody would put in.
    const round = ideaRound(w, c, targetAmount);
    return round === null ? null : openMotion(w, c.id, 'capitalIncrease', null, {
      targetAmount: round.target, pricePerShare: round.price[1], ofShares: c.sharesOutstanding, counted: round.byAmount.before,
    });
  }
  return openMotion(w, c.id, 'capitalIncrease', null, { targetAmount });
}

/**
 * What the company and its backers agree it is worth: near the truth but not on
 * it, so that the price of a round does not give the truth away.
 */
function negotiatedValuation(w: World, company: Company, roundId: Id): number {
  const { roundPriceNoise, roundPriceSentiment } = w.pack.params.model;
  const u = 2 * hash01(w.seed, company.id, roundId, PRICE_SALT) - 1;
  const mood = 1 + roundPriceSentiment * w.macro.sentiment;
  // Who looks after finance bargains for the company: on the price of the new shares alone.
  const { financeRoundPrice } = w.pack.params.team.effects;
  const bargain = 1 + financeRoundPrice * (areaSkill(w, company, 'finance') - averageAbility(w));
  return trueValuation(w, company) * (1 + roundPriceNoise) ** u * mood * bargain;
}

/**
 * What a company of that sector and stage, with such sales, usually spends in a month: led and run by average people, with the posts of
 * its stage filled and paid as the stage pays, on the course such companies hold. Nothing its founder
 * chooses enters it but its sales: not even what they save while they do much of the work themself (`leanPart`).
 */
export function usualCostsM(w: World, c: Company): Cents {
  const { model: p, team: { ceoPayM, execSalaryM, postsByStage, course, courseByStage } } = w.pack.params;
  const { stage } = c;
  const sector = sectorById(w.pack, c.sectorId);
  const recent = c.history.slice(-BURN_MONTHS);
  const revenueM = recent.length === 0 ? c.revenueM : recent.reduce((sum, { revenue }) => sum + revenue, 0) / recent.length;
  const overhead = p.overheadM[stage] * (1 + p.capitalOverhead * sector.capitalIntensity);
  const staff = wantedStaff(w, { ...c, revenueM }, sector) * p.employeeCostM;
  const variable = revenueM * (1 - sector.margin) * (1 - p.payrollShare);
  return Math.round((overhead + staff + variable) * course[courseByStage[stage]].costs + ceoPayM[stage] + postsByStage[stage] * execSalaryM[stage]);
}

/**
 * What investors take a company valued for its idea to spend in a month: as much as in the last three closed, and no more than such ones usually do.
 * What its founder saves by leading it is put back (`leanPart`): it ends when that money comes in. The months left are counted without.
 */
export function askCostsM(w: World, c: Company): Cents {
  const recent = c.history.slice(-BURN_MONTHS);
  const spent = recent.length === 0 ? c.costsM : recent.reduce((sum, { revenue, profit }) => sum + revenue - profit, 0) / recent.length;
  const pay = Math.min(spent, teamPayM(w, c) + facesPayM(c));
  return Math.round(Math.min(pay + (spent - pay) / leanPart(w, c), usualCostsM(w, c)));
}

/** For how many months the money of a company valued for its idea still lasts, if for too many to ask investors for more (Infinity if it loses nothing); null if it may ask. */
export function moneyLasts(w: World, c: Company): number | null {
  if (!isByIdea(w, c)) return null;
  const months = monthsOfCash(w, c);
  return months < w.pack.params.founder.idea.rounds.askBelowMonths ? null : months;
}

/** Whether investors believe in the idea today, however much money it still has. */
export const isBelievedIn = (w: World, c: Company): boolean => hasBackers(w, c) && askCostsM(w, c) > 0;

/** What a company valued for its idea can ask of investors today: the most money, and between which prices of a share. */
export interface IdeaRound {
  target: Cents;
  price: [Cents, Cents];
  /** What the prices for less money hang on (`priceLimits`). */
  byAmount: PriceByAmount;
}

/** What the price of its shares hangs on, if investors take it for that much before their money comes in. */
function priceByAmount(w: World, c: Company, before: Cents): PriceByAmount {
  const { partMost } = w.pack.params.founder.idea.rounds;
  const newMost = Math.floor((c.sharesOutstanding * partMost) / (1 - partMost));
  return { least: 1, before, shares: c.sharesOutstanding, newMost, partMost };
}

/**
 * The round of a company valued for its idea, which would like that much; null if nobody would put money in it, if what it has still lasts
 * (`moneyLasts`), or if it is valued as any other (`isByIdea`). At the lowest price, and at the most money, the new shares are still no more than `rounds.partMost` of the company
 * (`firstMoney`); the highest is what the company counts for before the money comes in.
 */
export function ideaRound(w: World, c: Company, wanted: Cents): IdeaRound | null {
  if (!isByIdea(w, c) || moneyLasts(w, c) !== null) return null;
  const money = firstMoney(w, c, wanted, trueValuation(w, c), askCostsM(w, c));
  if (money === null) return null;
  const byAmount = priceByAmount(w, c, money.before);
  const { newMost } = byAmount;
  const most = Math.max(1, Math.floor(money.before / c.sharesOutstanding));
  const target = Math.min(money.target, most * newMost);
  if (target < leastTarget(w)) return null;
  return { target, price: priceLimits({ minPrice: 1, maxPrice: most, byAmount }, target), byAmount };
}

/** The most of the company that may be asked for against the odds: who comes all the same wants a larger part. */
const BOLD_PART = 0.4;
/** The chance that somebody comes all the same: where nobody believes in the idea, and where they do but its money still lasts; what the fame of who leads it adds at the most, and each friend who invests, up to two. */
const BOLD = { nobody: 0.12, lasts: 0.3, fame: 0.1, friend: 0.1 };
const BOLD_DRAW = 61;

/** What a company valued for its idea may ask for when investors would not hear of it: `why`, and the chance that somebody comes all the same, before the price counts (`boldChance`). */
export interface BoldRound extends IdeaRound {
  why: 'lasts' | 'nobody';
  base: number;
}

/** Null where investors would come as things are (`ideaRound`), or if it is valued as any other. Whoever leads it may ask for capital in any case: whether it is worth trying is theirs to judge. */
export function boldRound(w: World, c: Company, wanted: Cents): BoldRound | null {
  if (!isByIdea(w, c) || c.sharesOutstanding === 0 || ideaRound(w, c, wanted) !== null) return null;
  const least = leastTarget(w);
  const before = Math.max(foundedValue(w, c, trueValuation(w, c)), Math.ceil((least * (1 - BOLD_PART)) / BOLD_PART));
  const byAmount: PriceByAmount = { least: 1, before, shares: c.sharesOutstanding, newMost: Math.max(1, Math.floor((c.sharesOutstanding * BOLD_PART) / (1 - BOLD_PART))), partMost: BOLD_PART };
  const most = Math.max(1, Math.ceil(before / c.sharesOutstanding));
  const target = Math.max(least, Math.min(wanted, most * byAmount.newMost));
  const why = moneyLasts(w, c) !== null && isBelievedIn(w, c) ? 'lasts' : 'nobody';
  const friends = allInvestors(w).filter(({ holderId }) => w.persons[holderId] !== undefined && tieWith(w, holderId)?.tie === 'friend').length;
  const base = BOLD[why] + (BOLD.fame * (fameStars(fameOf(w, c.ceoId)) - 1)) / 4 + BOLD.friend * Math.min(2, friends);
  return { target, price: priceLimits({ minPrice: 1, maxPrice: most, byAmount }, target), byAmount, why, base };
}

/** Whether somebody comes to a round of that company asked for against the odds, at that price: the same answer for half a year, so that asking again at the same price does not change it. */
function hearsOfIt(w: World, c: Company, targetAmount: Cents, pricePerShare: Cents): boolean {
  const bold = boldRound(w, c, targetAmount);
  if (bold === null) return true;
  const { y, m } = ymd(w.day);
  const [, highest] = priceLimits({ minPrice: 1, maxPrice: 1, byAmount: bold.byAmount }, targetAmount);
  return hash01(w.seed, BOLD_DRAW, c.id, y, m > 6 ? 1 : 0) < boldChance(bold.base, pricePerShare, highest);
}

/**
 * Why the round of a company valued for its idea cannot open today as it was confirmed; null if it can. Investors stand by what they took it
 * for on the day it was asked for (`counted`): its costs change a little every month.
 */
function notAsConfirmed(w: World, c: Company, targetAmount: Cents, pricePerShare: Cents, counted: Cents): NotOpened | null {
  const money = firstMoney(w, c, targetAmount, trueValuation(w, c), askCostsM(w, c));
  if (money === null) return isBelievedIn(w, c) ? 'less' : 'nobody';
  if (money.target < targetAmount) return 'less';
  const [low, high] = priceLimits({ minPrice: 1, maxPrice: 1, byAmount: priceByAmount(w, c, Math.max(counted, money.before)) }, targetAmount);
  return pricePerShare < low || pricePerShare > high ? 'price' : null;
}

/** Tells who said yes to a round that it does not open. Only where nobody would come are they not asked again for a while. */
function tellNotOpened(w: World, c: Company, targetAmount: Cents, why: NotOpened): null {
  if (why === 'nobody') c.lastFailedRoundDay = w.day;
  const data = { name: c.name, label: roundLabel(c.roundsClosed), targetAmount, why };
  addNews(w, { kind: 'roundFailed', companyId: c.id, personId: null, data }, concernsPlayer(w, c.id, c.ceoId));
  return null;
}

function tellNotNeeded(w: World, c: Company, targetAmount: Cents): null {
  addNews(w, { kind: 'capitalNotNeeded', companyId: c.id, personId: null, data: { name: c.name, targetAmount } }, concernsPlayer(w, c.id, c.ceoId));
  return null;
}

/**
 * Opens the round that the company has decided on. With a price that was confirmed (`asked`), when the shares were so many (`ofShares`) and the company counted for that much (`counted`), it
 * opens at that price and for that much, or not at all: null then, and it is told why. One valued for its idea, with no price confirmed,
 * asks for what investors would put in today at the most they would pay. `isBold`: whoever leads it asked for it knowing that investors would not hear of it: it opens, and may find nobody.
 */
export function openDecidedRound(w: World, c: Company, targetAmount: Cents, asked?: Cents, ofShares?: number, counted: Cents = 0, isBold = false): Round | null {
  if (isClosing(w, c.id)) return tellNotOpened(w, c, targetAmount, 'closing');
  if (ofShares !== undefined && ofShares !== c.sharesOutstanding) return tellNotOpened(w, c, targetAmount, 'shares');
  if (!isByIdea(w, c)) return openRound(w, c.id, targetAmount, asked);
  if (isBold && asked !== undefined) {
    const isHeard = hearsOfIt(w, c, targetAmount, asked), round = openRound(w, c.id, targetAmount, asked);
    if (!isHeard) round.unheard = true;
    return round;
  }
  if (moneyLasts(w, c) !== null && isBelievedIn(w, c)) return tellNotNeeded(w, c, targetAmount);
  if (asked === undefined) {
    const round = ideaRound(w, c, targetAmount);
    return round === null ? tellNotOpened(w, c, targetAmount, 'nobody') : openRound(w, c.id, round.target, round.price[1]);
  }
  const why = notAsConfirmed(w, c, targetAmount, asked, counted);
  return why === null ? openRound(w, c.id, targetAmount, asked) : tellNotOpened(w, c, targetAmount, why);
}

/** Withdraws what a company valued for its idea has asked its shareholders, or its board, once its money is enough again. True if there was anything. Only who may know of it is told. */
export function withdrawNeedless(w: World, c: Company): boolean {
  const asks = (m: Motion) => m.kind === 'capitalIncrease' && m.status !== 'rejected' && m.payload.bold !== 1;
  const needless = pendingMotions(w, c.id).filter(asks);
  if (needless.length === 0 || moneyLasts(w, c) === null) return false;
  voidLapsed(w, c, 'notNeeded', asks);
  for (const m of needless) if (mayBeTold(w, m)) tellNotNeeded(w, c, m.payload.targetAmount!);
  return true;
}

/**
 * Offers new shares at a negotiated price, or at the one asked by whoever leads the company
 * (`asked`, for each share). One open round per company.
 */
export function openRound(w: World, companyId: Id, targetAmount: Cents, asked?: Cents): Round {
  const company = companyOf(w, companyId);
  if (!Number.isSafeInteger(targetAmount) || targetAmount <= 0) {
    throw new RangeError(`invalid round target ${targetAmount}`);
  }
  if (asked !== undefined && (!Number.isSafeInteger(asked) || asked <= 0)) throw new RangeError(`invalid round price ${asked}`);
  if (company.sharesOutstanding === 0) throw new Error(`company ${companyId} has no shares`);
  if (hasOpenRound(w, companyId)) {
    throw new Error(`a round is already open for company ${companyId}`);
  }
  const { minTicketFloor, roundOpenDays } = w.pack.params;
  const id = newId(w);
  const perShare = asked ?? negotiatedValuation(w, company, id) / company.sharesOutstanding;
  const round: Round = {
    id,
    companyId,
    label: roundLabel(company.roundsClosed),
    targetAmount,
    pricePerShare: Math.max(1, Math.round(perShare)),
    minTicket: Math.max(minTicketFloor, Math.round(MIN_TICKET_SHARE * targetAmount)),
    openedDay: w.day,
    closesDay: w.day + roundOpenDays,
    commitments: {},
    status: 'open',
    raised: 0,
    // A private company gives whoever leads the round a seat on its board, if they ask.
    seatOffered: !company.listed,
    seatRequests: [],
  };
  w.rounds[round.id] = round;
  w.roundIds.push(round.id);
  company.lastRoundId = round.id;
  // Too many open for a log everyone reads: only the player's companies are news.
  if (concernsPlayer(w, companyId, null)) reportRound(w, company, round, 'roundOpened');
  return round;
}

/** Writes in the log what happened to a round; the amount is what it asks for until it closes. */
function reportRound(
  w: World,
  company: Company,
  round: Round,
  kind: 'roundOpened' | 'roundClosed' | 'roundFailed',
): void {
  const { id: roundId, label, targetAmount, raised, over } = round;
  const amount: Record<string, Cents> = kind === 'roundClosed' ? { raised } : { targetAmount };
  const data = { name: company.name, roundId, label, ...amount, ...(kind === 'roundFailed' && over !== undefined && { over }) };
  // Whoever subscribed wants to know, even without a share.
  const subscribed = w.playerId !== null && round.commitments[w.playerId] !== undefined;
  const aboutPlayer = subscribed || concernsPlayer(w, company.id, null);
  addNews(w, { kind, companyId: company.id, personId: null, data }, aboutPlayer);
}

/**
 * Tells the player what became of the money they put in the round: the shares
 * won, what they cost and what came back; the same for a holding of theirs. Nothing for whoever is not theirs.
 */
function reportAllotment(w: World, round: Round, shares: number, holderId: Id): void {
  const amount = round.commitments[holderId];
  if (amount === undefined || w.playerId === null || (holderId !== w.playerId && (!isHoldingId(holderId) || voiceOf(w, holderId) !== w.playerId))) return;
  const paid = shares * round.pricePerShare;
  const { id: roundId, companyId, label, status } = round;
  const data = { roundId, label, outcome: status, shares, paid, refunded: amount - paid };
  addNews(w, { kind: 'playerAllotment', companyId, personId: null, data }, true);
}

/** The part of the target matching the holder's current stake: taking it whole keeps that stake as it is. */
export function proRataOf(w: World, round: Round, holderId: Id): Cents {
  const { shares, sharesOutstanding } = companyOf(w, round.companyId);
  const held = shares[holderId] ?? 0;
  return held === 0 ? 0 : mulDiv(round.targetAmount, held, sharesOutstanding).quotient;
}

const withinProRata = (w: World, round: Round, holderId: Id, amount: Cents): boolean =>
  amount > 0 && amount <= proRataOf(w, round, holderId);

/** Whether that is the player, or a holding for which they decide: in a round they may put as much as they like, at whatever price. */
const isTheirOwn = (w: World, holderId: Id): boolean => holderId === w.playerId || (isHoldingId(holderId) && voiceOf(w, holderId) === w.playerId);

/**
 * Whether the round, of a company the player founded and leads, sells a share for less than they think it goes for, and `holderId` is somebody in their hands who is not the player nor a
 * holding of theirs: a relative, a company they lead, the fund of their family. Beyond their own part these would take from the others what the price leaves out.
 */
export function isCheapForFounder(w: World, round: Round, holderId: Id): boolean {
  const { playerId } = w;
  const c = companyOf(w, round.companyId);
  if (playerId === null || c.ceoId !== playerId || foundedOf(w, c.id) === null || isTheirOwn(w, holderId) || !isInOwnHands(w, playerId, holderId)) return false;
  return round.pricePerShare * c.sharesOutstanding < aiEstimateValue(w, playerId, c.id);
}

type CommitBlock = 'belowMinTicket' | 'insufficientCash' | 'roundClosed' | 'notAllowed' | 'cheapForFounder' | OwnBlock;

/**
 * Why the holder may not put that much in the round today, in place of what they have there; null if they may.
 * Shareholders may go below the minimum ticket as long as they stay within their pro-rata.
 */
export function commitBlock(w: World, roundId: Id, holderId: Id, amount: Cents): CommitBlock | null {
  const round = roundOf(w, roundId);
  if (!Number.isSafeInteger(amount)) throw new RangeError(`commit: invalid amount ${amount}`);
  if (round.status !== 'open') return 'roundClosed';
  const block = mayOwn(w, holderId, round.companyId);
  if (block !== null) return block;
  // Their relatives and their companies do not pay the player's idea more than it is worth; the player may, with money of their own.
  if (holderId !== w.playerId && isByIdea(w, companyOf(w, round.companyId)) && isInOwnHands(w, w.playerId!, holderId)) return 'notAllowed';
  if (amount > proRataOf(w, round, holderId) && isCheapForFounder(w, round, holderId)) return 'cheapForFounder';
  if (amount < round.minTicket && !withinProRata(w, round, holderId, amount)) return 'belowMinTicket';
  return amount > balance(w, holderId) + (round.commitments[holderId] ?? 0) ? 'insufficientCash' : null;
}

/** Puts cash in escrow for the round, in place of any earlier commitment by the same holder. Anything but 'ok' changes nothing. */
export function commit(w: World, roundId: Id, holderId: Id, amount: Cents): 'ok' | CommitBlock {
  const block = commitBlock(w, roundId, holderId, amount);
  if (block !== null) return block;
  const round = roundOf(w, roundId);
  withdraw(w, roundId, holderId);
  transfer(w, holderId, ESCROW, amount, 'investment');
  round.commitments[holderId] = amount;
  soFar.delete(round);
  return 'ok';
}

/**
 * Gives a commitment back, and with it the request for a seat; does nothing if there
 * is none or the round is no longer open.
 */
export function withdraw(w: World, roundId: Id, holderId: Id): void {
  const round = roundOf(w, roundId);
  const amount = round.commitments[holderId];
  if (round.status !== 'open' || amount === undefined) return;
  transfer(w, ESCROW, holderId, amount, 'refund');
  delete round.commitments[holderId];
  soFar.delete(round);
  if (round.seatRequests.includes(holderId)) round.seatRequests = round.seatRequests.filter((id) => id !== holderId);
}

/**
 * Notes that a subscriber asks for the seat the round offers to whoever leads it, or
 * no longer does. Only for an open round that offers one, and for who has money in it:
 * anything else is left as it was. Committing again starts from no request.
 */
export function askSeat(w: World, roundId: Id, holderId: Id, on: boolean): void {
  const round = roundOf(w, roundId);
  if (round.status !== 'open' || !round.seatOffered || round.commitments[holderId] === undefined) return;
  const asked = round.seatRequests.includes(holderId);
  if (on && !asked) insertAscending(round.seatRequests, holderId);
  if (!on && asked) round.seatRequests = round.seatRequests.filter((id) => id !== holderId);
}

/** Gives back everything the holder has committed to open rounds. */
export function withdrawAll(w: World, holderId: Id): void {
  for (const id of openRoundIds(w)) withdraw(w, id, holderId);
}

/**
 * Shares won by each commitment, by ascending holder id. When demand exceeds
 * the offer, shareholders are first served up to their pro-rata, then what is
 * left is split in proportion to the demand still unmet; the shares lost to
 * rounding go to the largest remainders, so the whole offer is assigned.
 */
function allocate(company: Company, round: Round): { holderId: Id; amount: Cents; won: number }[] {
  const offered = Math.floor(round.targetAmount / round.pricePerShare);
  const bids = commitmentsById(round).map(({ holderId, amount }) => {
    const demand = Math.floor(amount / round.pricePerShare);
    return { holderId, amount, demand, won: demand };
  });
  if (bids.reduce((sum, b) => sum + b.demand, 0) <= offered) return bids;

  for (const b of bids) {
    const held = company.shares[b.holderId] ?? 0;
    b.won = Math.min(b.demand, mulDiv(offered, held, company.sharesOutstanding).quotient);
  }
  const left = offered - bids.reduce((sum, b) => sum + b.won, 0);
  const unmet = bids.reduce((sum, b) => sum + b.demand - b.won, 0);
  const split = bids.map((bid) => ({ bid, ...mulDiv(left, bid.demand - bid.won, unmet) }));
  for (const { bid, quotient } of split) bid.won += quotient;
  const odd = left - split.reduce((sum, s) => sum + s.quotient, 0);
  split.sort((a, b) => b.remainder - a.remainder || a.bid.holderId - b.bid.holderId);
  for (const { bid } of split.slice(0, odd)) bid.won += 1;
  return bids;
}

/** Ends an open round without issuing shares and gives everything back. */
function refundAll(w: World, round: Round, status: 'failed' | 'void'): void {
  for (const { holderId, amount } of commitmentsById(round)) {
    transfer(w, ESCROW, holderId, amount, 'refund');
  }
  round.status = status;
}

/** Whether demand reaches `roundMinFill` of the target; the fraction is read in millionths. */
function filledEnough(w: World, round: Round): boolean {
  const millionths = Math.round(w.pack.params.roundMinFill * 1_000_000);
  const { quotient, remainder } = mulDiv(round.targetAmount, millionths, 1_000_000);
  return committedTotal(round) >= quotient + (remainder > 0 ? 1 : 0);
}

/** Whoever led a round that has issued its shares and won the seat they had asked for; see `closeRound`. */
export interface SeatWon {
  holderId: Id;
  shares: number;
}

/**
 * Closes a round that is due. Where it issues shares, returns who won the seat it
 * offered, if anybody: the subscriber with the most new shares (the lowest id among
 * equals), if they had asked for it and took at least `seatRoundMinPart` of the issue.
 */
function closeRound(w: World, round: Round): SeatWon | null {
  const company = companyOf(w, round.companyId);
  // Whoever has come not to be allowed to own it since has their money back, before anybody pays (R205).
  if (w.holdingIds.length > 0) for (const id of Object.keys(round.commitments).map(Number)) if (mayOwn(w, id, company.id) !== null) withdraw(w, round.id, id);
  const results = filledEnough(w, round) ? allocate(company, round) : [];
  // Commitments may all be smaller than the price of one share.
  if (!results.some((r) => r.won > 0)) {
    refundAll(w, round, 'failed');
    company.lastFailedRoundDay = w.day;
    recordStory(w, company.id, 'roundFailed', { label: round.label });
    reportRound(w, company, round, 'roundFailed');
    for (const id in round.commitments) reportAllotment(w, round, 0, Number(id));
    return null;
  }
  if (w.playerId !== null && company.ceoId === w.playerId && foundedOf(w, company.id) !== null) {
    const theirs = results.filter(({ holderId }) => isTheirOwn(w, holderId)), took = new Set(results.filter(({ won }) => won > 0).map(({ holderId }) => holderId));
    const isBeyond = theirs.reduce((sum, { won }) => sum + won * round.pricePerShare, 0) > theirs.reduce((sum, { holderId }) => sum + proRataOf(w, round, holderId), 0);
    const others = holdersOf(w, company.id).map(({ holderId }) => holderId).filter((id) => !took.has(id) && !isInOwnHands(w, w.playerId!, id));
    if (isBeyond) noteWatered(w, company, round.pricePerShare, aiEstimateValue(w, WORLD, company.id) / company.sharesOutstanding, others);
  }
  for (const { holderId, amount, won } of results) {
    const paid = won * round.pricePerShare;
    transfer(w, ESCROW, company.id, paid, 'investment');
    onMoneyIn(w, company.id, paid);
    transfer(w, ESCROW, holderId, amount - paid, 'refund');
    onPurchase(w, holderId, company.id, paid, won);
    putIn(w, company.id, holderId, paid);
    if (won > 0) issueShares(w, company.id, holderId, won);
    // Of a company of who decides for the holding it is a deal with them.
    if (isHoldingId(holderId)) keepInMind(w, holderId, company.id, 'in', company.id, won, paid);
    notePaid(w, company.id, holderId, won, paid);
    round.raised += paid;
    if (holderId === w.playerId) noteRescue(w, company, paid);
    else if (won > 0) endLean(w, company.id);
  }
  round.status = 'closed';
  noteRoundPrice(w, company, round.pricePerShare);
  company.roundsClosed += 1;
  recordStory(w, company.id, 'round', { label: round.label });
  reportRound(w, company, round, 'roundClosed');
  for (const { holderId, won } of results) reportAllotment(w, round, won, holderId);
  if (!round.seatOffered || round.seatRequests.length === 0) return null;
  // By ascending holder: the first with the most leads.
  let lead = results[0]!;
  let issued = 0;
  for (const result of results) {
    issued += result.won;
    if (result.won > lead.won) lead = result;
  }
  const enough = lead.won >= Math.ceil(w.pack.params.team.board.seatRoundMinPart * issued);
  return enough && round.seatRequests.includes(lead.holderId) ? { holderId: lead.holderId, shares: lead.won } : null;
}

/**
 * The open rounds, kept beside the world and never saved: a year of rounds is
 * remembered, and reading them all every day to find the few still open is too
 * slow in a large world. It says which lists it was made from and how far it has
 * read them, so that it is made anew whenever they are not the ones it knew.
 */
interface OpenRounds {
  rounds: World['rounds'];
  roundIds: Id[];
  /** How many of `roundIds` it has read, and the last of them. */
  read: number;
  lastId: Id;
  /** Ascending; some may have ended since. */
  ids: Id[];
}

const openRounds = new WeakMap<World, OpenRounds>();

function openRoundsOf(w: World): OpenRounds {
  const ids = w.roundIds;
  let known = openRounds.get(w);
  const inStep = known !== undefined && known.rounds === w.rounds && known.roundIds === ids
    && known.read <= ids.length && (known.read === 0 || ids[known.read - 1] === known.lastId);
  if (known === undefined || !inStep) {
    known = { rounds: w.rounds, roundIds: ids, read: 0, lastId: 0, ids: [] };
    openRounds.set(w, known);
  }
  // New rounds are added last: ids ascend.
  for (let i = known.read; i < ids.length; i++) known.ids.push(ids[i]!);
  known.read = ids.length;
  known.lastId = ids[ids.length - 1] ?? 0;
  known.ids = known.ids.filter((id) => w.rounds[id]?.status === 'open');
  return known;
}

/** The open rounds, by ascending id. */
function openRoundIds(w: World): Id[] {
  return openRoundsOf(w).ids;
}

/** Forgets the rounds that ended long ago. */
function forgetOldRounds(w: World): void {
  const isOld = (id: Id) => {
    const round = w.rounds[id]!;
    return round.status !== 'open' && w.day - round.openedDay > RETENTION_DAYS;
  };
  // Ids ascend with the opening day.
  if (w.roundIds.length === 0 || !isOld(w.roundIds[0]!)) return;
  const known = openRoundsOf(w);
  // In place, so that the list stays the one the open rounds were read from.
  let kept = 0;
  for (const id of w.roundIds) {
    if (!isOld(id)) {
      w.roundIds[kept++] = id;
      continue;
    }
    const company = w.companies[w.rounds[id]!.companyId];
    if (company?.lastRoundId === id) company.lastRoundId = null;
    delete w.rounds[id];
  }
  w.roundIds.length = kept;
  // Only rounds that were over have gone.
  known.read = kept;
  known.lastId = w.roundIds[kept - 1] ?? 0;
}

/**
 * Whether newcomers no longer bother to ask: the target is covered and, the better
 * the reputation of the company, asked for beyond that.
 */
export function isFull(w: World, round: Round): boolean {
  const { crowding } = w.pack.params.model.reputation;
  const renown = Math.max(0, companyOf(w, round.companyId).nameFactor - 1);
  return putInSoFar(round) >= round.targetAmount * (1 + crowding * renown);
}

/**
 * AI commitments of the day, then the rounds due today; forgets those over for long.
 * `onClosed` is told of each round that issued its shares, and of who won the seat it
 * offered, if anybody: the board gives it and follows the new cap table (board.ts,
 * which this module must not know: people.ts reads rounds).
 */
export function stepRoundsDay(
  w: World, onClosed: (company: Company, round: Round, seat: SeatWon | null) => void = () => {},
): void {
  const investors = allInvestors(w);
  const lookingAt = lookersToday(w, investors);
  forgetOldRounds(w);
  const choosiness = investorChoosiness(w, openRoundIds(w).length, investors.length);
  const { fundsAskSeat, fundSeatMinStake } = w.pack.params.team.board;
  for (const id of [...openRoundIds(w)]) {
    const round = w.rounds[id]!;
    if (round.status !== 'open') continue;
    const company = companyOf(w, round.companyId);
    /** Whether the round is full, as long as nobody commits; null if not asked yet. */
    let full: boolean | null = null;
    /** What everybody who appraises the company today starts from: committing money changes none of it. */
    let known: Cents | null = null;
    /** The fame of who leads it: the same for everybody, worked out once. */
    let fame: number | null = null;
    for (const profile of lookingAt(round)) {
      // Whoever has already committed has already decided.
      if (round.commitments[profile.holderId] !== undefined) continue;
      if ((company.shares[profile.holderId] ?? 0) === 0) {
        full ??= isFull(w, round);
        if (full) continue;
      }
      known ??= trueValuation(w, company);
      fame ??= leadFame(w, company);
      const wanted = chooseTicket(w, profile, round, choosiness, known, fame);
      if (wanted === null) continue;
      const ticket = isCheapForFounder(w, round, profile.holderId) ? Math.min(wanted, proRataOf(w, round, profile.holderId)) : wanted;
      if (ticket === 0 || commit(w, round.id, profile.holderId, ticket) !== 'ok') continue;
      full = null;
      // A fund that puts money in wants a say, if it turns out to lead the round; an angel does not
      // ask, nor does a fund for a stake too small to be worth a seat.
      if (fundsAskSeat && profile.kind !== 'angel') {
        const offered = Math.floor(round.targetAmount / round.pricePerShare);
        const after = (company.shares[profile.holderId] ?? 0) + Math.min(offered, Math.floor(ticket / round.pricePerShare));
        if (after >= fundSeatMinStake * (company.sharesOutstanding + offered)) askSeat(w, round.id, profile.holderId, true);
      }
    }
    if (w.day >= round.closesDay) {
      const seat = closeRound(w, round);
      // A round that failed issued nothing.
      if ((round.status as Round['status']) === 'closed') onClosed(company, round, seat);
    }
  }
}

/** Cancels the company's open round and refunds it; the company itself may already be gone. */
export function voidRoundsOf(w: World, companyId: Id): void {
  const company = w.companies[companyId];
  if (company !== undefined) {
    // A live company has one open round at most, and it is its latest.
    const round = company.lastRoundId === null ? undefined : w.rounds[company.lastRoundId];
    if (round?.status === 'open') refundAll(w, round, 'void');
    return;
  }
  for (const id of w.roundIds) {
    const round = w.rounds[id]!;
    if (round.companyId === companyId && round.status === 'open') refundAll(w, round, 'void');
  }
}

/** What escrow must hold: the commitments of every open round and the player's open offers. */
export function escrowExpected(w: World): Cents {
  return Object.values(w.rounds)
    .filter((r) => r.status === 'open')
    .reduce((sum, r) => sum + committedTotal(r), openOffersTotal(w));
}
