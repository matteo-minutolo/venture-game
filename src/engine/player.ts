/**
 * The player: who they are, what they ask for, and what each day and month does
 * to their money. They trade through the same functions, at the same prices and
 * within the same limits as the investors run by the game.
 */
import { acceptBid, refuseBid, stepBidsDay, stepBidsMonth } from './bids';
import { knowsOfBidFor, syncBoard } from './board';
import { isYearStart } from './calendar';
import { companiesOf, isFounder, transferShares } from './captable';
import { meet } from './careers';
import type { Start } from './datapack';
import { companiesWithAVote, isBoardVoting, isDecidingExit, refreshAttention } from './governance';
import { FORCED_SALE_MONTHS, settleShortfall } from './insolvency';
import { aiEstimateValue, distributeExit, matchingInvestors } from './investors';
import { seesFromWithin } from './knowledge';
import { balance, newId, transfer } from './ledger';
import { tradeListed } from './listed';
import { addNews } from './news';
import { cancelListing, cancelOffer, refundOffer, sharesForSale } from './pending';
import { createPerson } from './people';
import {
  onPlayerPurchase, playerEscrow, playerOf, playerShortfall, sellPrivate,
} from './playerBooks';
import { proposeCourse, proposeMotion, voteOnMotion } from './proposals';
import { hash01 } from './rng';
import { askSeat, commit, withdraw } from './rounds';
import { ESCROW, WORLD } from './types';
import type {
  BuyOffer, Cents, Command, CommandResult, Company, Day, ErrorCode, Id, InvestorProfile,
  PlayerSetup, PlayerState, World,
} from './types';
import { companyOf, mulDiv } from './util';

export { cancelPendingOn } from './pending';
export { onPlayerProceeds, realise } from './playerBooks';

const AGE = { min: 18, max: 70 };
const PLAYER_SKILL = 0.5;
const DAYS_PER_YEAR = 365.2425;
/** Days a seller takes to answer an offer. */
const DECISION_DAYS = { min: 3, max: 10 };
/** What a seller wants on top of what they think the shares would sell for. */
const SELLER_PREMIUM = { min: 0.1, max: 0.3 };
/** A founder keeps at least 1 / this of the company. */
const FOUNDER_PART = 10;
/** Days between two looks of the investors at what is for sale. */
const LISTING_CHECK_DAYS = 7;
export const MAX_NET_WORTH_POINTS = 600;
/** Keep the draws of this module apart from others with `hash01`. */
const PREMIUM_SALT = 4, DECISION_SALT = 5, BIRTHDAY_SALT = 6;

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });
const isPart = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1;
const isPositiveInteger = (n: number) => Number.isSafeInteger(n) && n > 0;

function checkSetup(w: World, s: PlayerSetup): Start {
  const { starts } = w.pack.params;
  if (s.firstName.trim() === '' || s.lastName.trim() === '') throw new RangeError('missing name');
  if (s.sex !== 'm' && s.sex !== 'f') throw new RangeError(`invalid sex ${String(s.sex)}`);
  if (!Number.isInteger(s.age) || s.age < AGE.min || s.age > AGE.max) {
    throw new RangeError(`invalid age ${s.age}`);
  }
  if (!Object.hasOwn(starts, s.start)) throw new RangeError(`invalid start ${s.start}`);
  return starts[s.start];
}

/** Puts the player in a world that has none, without any draw from `world.rng`. */
export function addPlayer(w: World, s: PlayerSetup): Id {
  if (w.playerId !== null || w.player !== null) throw new Error('there is already a player');
  const { cash, salary, lifestyle } = checkSetup(w, s);
  // As in `randomBirthDay`, the margins absorb leap days.
  const sinceBirthday = Math.floor(hash01(w.seed, BIRTHDAY_SALT) * 361);
  const person = createPerson(w, {
    firstName: s.firstName.trim(),
    lastName: s.lastName.trim(),
    sex: s.sex,
    birthDay: w.day - Math.ceil(s.age * DAYS_PER_YEAR) - 2 - sinceBirthday,
    skill: PLAYER_SKILL,
  });
  person.isPlayer = true;
  // Nobody has heard of them yet.
  person.repIndustry = w.pack.params.fame.initial[0];
  transfer(w, WORLD, person.id, cash, 'seed');
  w.playerId = person.id;
  w.player = {
    lifestyle,
    salaryM: salary,
    costBasis: {},
    costDay: {},
    lossCarry: 0,
    taxPaidTotal: 0,
    negativeMonths: 0,
    gameOver: false,
    listings: {},
    offers: {},
    bids: {},
    insiderSince: {},
    met: {},
    everHeld: {},
    received: {},
    netWorthHistory: [],
    longWorth: [],
    careerHistory: [],
  };
  return person.id;
}

function subscribeRound(w: World, player: Id, roundId: Id, amount: Cents, wantsSeat: boolean): CommandResult {
  if (!isPositiveInteger(amount)) return refuse('invalidAmount');
  const round = w.rounds[roundId];
  if (round === undefined) return refuse('notFound');
  // Whoever sits where a bid for the company is being decided knows what its new shares will be paid.
  if (round.status === 'open' && knowsOfBidFor(w, round.companyId)) return refuse('notAllowed');
  const available = balance(w, player) + (round.commitments[player] ?? 0);
  // Asking for more than is offered would crowd out the others; no investor does it.
  if (round.status === 'open' && amount <= available && amount > round.targetAmount) {
    return refuse('invalidAmount');
  }
  const result = commit(w, roundId, player, amount);
  if (result !== 'ok') return refuse(result);
  // Each subscription says anew whether it asks for the seat of whoever leads the round.
  askSeat(w, roundId, player, wantsSeat);
  return OK;
}

function cancelSubscriptionTo(w: World, player: Id, roundId: Id): CommandResult {
  const round = w.rounds[roundId];
  if (round === undefined) return refuse('notFound');
  if (round.status !== 'open') return refuse('roundClosed');
  if (round.commitments[player] === undefined) return refuse('notFound');
  withdraw(w, roundId, player);
  return OK;
}

function tradeOnMarket(
  w: World,
  player: Id,
  companyId: Id,
  side: 'buy' | 'sell',
  shares: number,
): CommandResult {
  // A message the types do not allow.
  if (side !== 'buy' && side !== 'sell') return refuse('notAllowed');
  if (!isPositiveInteger(shares)) return refuse('invalidAmount');
  if (w.companies[companyId] === undefined) return refuse('notFound');
  const result = tradeListed(w, player, companyId, side, shares);
  return result === 'ok' ? OK : refuse(result);
}

function offerBuyPrivate(
  w: World,
  { id: player, state }: { id: Id; state: PlayerState },
  { companyId, sellerId, shares, pricePerShare }: Extract<Command, { c: 'offerBuyPrivate' }>,
): CommandResult {
  if (!isPositiveInteger(shares) || !isPositiveInteger(pricePerShare)) return refuse('invalidAmount');
  const company = w.companies[companyId];
  if (company === undefined) return refuse('notFound');
  const canSell = w.persons[sellerId] !== undefined || w.funds[sellerId] !== undefined;
  if (company.listed || !canSell || sellerId === player) return refuse('notAllowed');
  // Whoever knows what is about to be paid for the company would trade without risk.
  if (isDecidingExit(w, companyId) || knowsOfBidFor(w, companyId)) return refuse('notAllowed');
  const isOpen = Object.values(state.offers).some(
    (o) => o.companyId === companyId && o.sellerId === sellerId,
  );
  if (isOpen) return refuse('alreadyOpen');
  if ((company.shares[sellerId] ?? 0) < shares) return refuse('insufficientShares');
  const amount = shares * pricePerShare;
  if (amount > balance(w, player)) return refuse('insufficientCash');

  transfer(w, player, ESCROW, amount, 'purchase');
  const id = newId(w);
  const { min, max } = DECISION_DAYS;
  const wait = min + Math.floor(hash01(w.seed, id, DECISION_SALT) * (max - min + 1));
  state.offers[id] = {
    id, companyId, sellerId, shares, pricePerShare, openedDay: w.day, decidesDay: w.day + wait,
  };
  return OK;
}

function listForSale(
  w: World,
  { id: player, state }: { id: Id; state: PlayerState },
  { companyId, shares, pricePerShare }: Extract<Command, { c: 'listForSale' }>,
): CommandResult {
  if (!isPositiveInteger(shares) || !isPositiveInteger(pricePerShare)) return refuse('invalidAmount');
  // No balance could hold such a total.
  if (!Number.isSafeInteger(shares * pricePerShare)) return refuse('invalidAmount');
  const company = w.companies[companyId];
  if (company === undefined) return refuse('notFound');
  if (company.listed || isDecidingExit(w, companyId) || knowsOfBidFor(w, companyId)) return refuse('notAllowed');
  const free = (company.shares[player] ?? 0) - sharesForSale(w, companyId);
  if (shares > free) return refuse('insufficientShares');
  const id = newId(w);
  state.listings[id] = { id, companyId, shares, pricePerShare, openedDay: w.day };
  return OK;
}

/** The boards that are voting on an item now, among those of the companies the player holds or sits in; ascending. */
function boardsVotingNear(w: World, player: Id): Id[] {
  return companiesWithAVote(w, player).filter((id) => isBoardVoting(w, w.companies[id]!));
}

/**
 * Does what the player asks, or says why not and changes nothing. A board that was
 * voting had kept its seats as they were; if what the player did ended the vote (their
 * own vote settled it, or their sale took away what it was about), the board follows
 * the shares again here, and not only when the next day comes: the world is whole
 * after every command, and can be saved.
 */
export function applyCommand(w: World, cmd: Command): CommandResult {
  const player = playerOf(w);
  const voting = player === null ? [] : boardsVotingNear(w, player.id);
  const result = carryOut(w, cmd);
  if (!result.ok) return result;
  for (const id of voting) {
    const company = w.companies[id];
    if (company !== undefined && !isBoardVoting(w, company)) syncBoard(w, company);
  }
  // A vote, or a sale of all the shares, leaves nothing to decide.
  refreshAttention(w);
  return result;
}

function carryOut(w: World, cmd: Command): CommandResult {
  const player = playerOf(w);
  if (player === null) return refuse('notAllowed');
  const { id, state } = player;
  if (state.gameOver) return refuse('gameOver');
  switch (cmd.c) {
    case 'subscribeRound':
      return subscribeRound(w, id, cmd.roundId, cmd.amount, cmd.wantsSeat === true);
    case 'cancelSubscription':
      return cancelSubscriptionTo(w, id, cmd.roundId);
    case 'tradeListed':
      return tradeOnMarket(w, id, cmd.companyId, cmd.side, cmd.shares);
    case 'offerBuyPrivate':
      return offerBuyPrivate(w, player, cmd);
    case 'cancelOffer': {
      const offer = state.offers[cmd.offerId];
      if (offer === undefined) return refuse('notFound');
      refundOffer(w, offer);
      return OK;
    }
    case 'listForSale':
      return listForSale(w, player, cmd);
    case 'cancelListing':
      if (state.listings[cmd.listingId] === undefined) return refuse('notFound');
      delete state.listings[cmd.listingId];
      return OK;
    case 'acceptBid': {
      const error = acceptBid(w, cmd.bidId, cmd.shares);
      return error === null ? OK : refuse(error);
    }
    case 'refuseBid': {
      const error = refuseBid(w, cmd.bidId);
      return error === null ? OK : refuse(error);
    }
    case 'setLifestyle':
      if (![0, 1, 2].includes(cmd.level)) return refuse('invalidAmount');
      state.lifestyle = cmd.level;
      return OK;
    case 'castVote':
      return voteOnMotion(w, id, cmd.motionId, cmd.vote);
    case 'proposeMotion':
      return proposeMotion(w, id, cmd.companyId, cmd.kind, cmd.personId);
    case 'proposeCourse':
      return proposeCourse(w, id, cmd.companyId, cmd.course);
    case 'setAutoPause':
      if (typeof cmd.on !== 'boolean') return refuse('notAllowed');
      w.settings.autoPauseOnDecision = cmd.on;
      return OK;
    case 'setPauseThreshold':
      if (!isPart(cmd.stake)) return refuse('invalidAmount');
      w.settings.pauseThreshold = cmd.stake;
      return OK;
    default:
      // A message the types do not allow.
      return refuse('notAllowed');
  }
}

function sellerAccepts(w: World, offer: BuyOffer): boolean {
  const { companyId, sellerId, shares, pricePerShare } = offer;
  const company = companyOf(w, companyId);
  const held = company.shares[sellerId] ?? 0;
  if (held < shares) return false;
  const left = held - shares;
  if (isFounder(w, company, sellerId) && left * FOUNDER_PART < company.sharesOutstanding) {
    return false;
  }
  const { min, max } = SELLER_PREMIUM;
  const premium = min + (max - min) * hash01(w.seed, sellerId, PREMIUM_SALT);
  const estimated = aiEstimateValue(w, sellerId, companyId) / company.sharesOutstanding;
  return pricePerShare >= estimated * (1 + premium);
}

function resolveOffer(
  w: World,
  { id: player, state }: { id: Id; state: PlayerState },
  offer: BuyOffer,
): void {
  if (isDecidingExit(w, offer.companyId)) {
    cancelOffer(w, offer, 'company');
    return;
  }
  if (!sellerAccepts(w, offer)) {
    cancelOffer(w, offer, 'refused');
    return;
  }
  const { id, companyId, sellerId, shares, pricePerShare } = offer;
  const amount = shares * pricePerShare;
  delete state.offers[id];
  meet(w, sellerId);
  transfer(w, ESCROW, sellerId, amount, 'purchase');
  if (w.funds[sellerId] !== undefined) distributeExit(w, sellerId, amount);
  onPlayerPurchase(w, player, companyId, amount);
  transferShares(w, companyId, sellerId, player, shares);
  reportTrade(w, companyId, 'buy', shares, pricePerShare);
  // A seat follows the stake at once.
  syncBoard(w, companyOf(w, companyId));
}

function reportTrade(
  w: World,
  companyId: Id,
  side: 'buy' | 'sell',
  shares: number,
  pricePerShare: Cents,
): void {
  const data = { side, shares, pricePerShare };
  addNews(w, { kind: 'playerTrade', companyId, personId: null, data }, true);
}

/**
 * The few investors who look this week at what the player has for sale of the
 * company. They depend on the company and the week alone, so that listing the
 * shares again, or in other lots, finds the same people.
 */
function viewersOf(w: World, company: Company): InvestorProfile[] {
  const week = Math.floor(w.day / LISTING_CHECK_DAYS);
  return matchingInvestors(w, company)
    .filter(({ holderId, ticketMin }) => balance(w, holderId) >= ticketMin)
    .map((profile) => ({ profile, draw: hash01(w.seed, company.id, week, profile.holderId) }))
    .sort((a, b) => a.draw - b.draw || a.profile.holderId - b.profile.holderId)
    .slice(0, w.pack.params.model.listingViewersPerWeek)
    .map(({ profile }) => profile);
}

/**
 * The week's sales of what the player has listed: each lot goes whole to the
 * first of those who look at it and find it cheap enough. Nobody spends more
 * than their largest ticket on a company in a week, however small the lots.
 */
function sellListings(w: World, state: PlayerState): void {
  const spent: Record<string, Cents> = {};
  const { listingBuyerDiscount } = w.pack.params.model;
  for (const listing of Object.values(state.listings)) {
    const { id, companyId, shares, pricePerShare } = listing;
    // Called off by what an earlier sale of today did to a board.
    if (state.listings[id] !== listing) continue;
    if (isDecidingExit(w, companyId)) {
      cancelListing(w, listing, 'company');
      continue;
    }
    const company = companyOf(w, companyId);
    const amount = shares * pricePerShare;
    const buyer = viewersOf(w, company).find(({ holderId, ticketMax }) => {
      const alreadySpent = spent[`${holderId}:${companyId}`] ?? 0;
      if (amount > Math.min(balance(w, holderId), ticketMax - alreadySpent)) return false;
      const estimated = aiEstimateValue(w, holderId, companyId) / company.sharesOutstanding;
      return listingBuyerDiscount * estimated >= pricePerShare;
    });
    if (buyer === undefined) continue;
    const key = `${buyer.holderId}:${companyId}`;
    spent[key] = (spent[key] ?? 0) + amount;
    delete state.listings[id];
    sellPrivate(w, companyId, buyer.holderId, shares, pricePerShare);
    reportTrade(w, companyId, 'sell', shares, pricePerShare);
    syncBoard(w, company);
  }
}

/** Notes since when the player has seen each company from within; it starts again after falling below. */
function noteInsider(w: World, { id: player, state }: { id: Id; state: PlayerState }): void {
  const { insiderSince } = state;
  for (const companyId of Object.keys(insiderSince).map(Number)) {
    if (w.companies[companyId] === undefined || !seesFromWithin(w, player, companyId)) {
      delete insiderSince[companyId];
    }
  }
  for (const companyId of companiesOf(w, player)) {
    if (seesFromWithin(w, player, companyId)) insiderSince[companyId] ??= w.day;
  }
}

/** Answers to the player's offers due today, once a week sales of what they have listed, and bids that lapse. */
export function stepPlayerDay(w: World): void {
  const player = playerOf(w);
  if (player === null || player.state.gameOver) return;
  // Keys that are ids are read in ascending order.
  for (const offer of Object.values(player.state.offers)) {
    // An earlier answer of today may have called this one off: a purchase that gives a seat on a
    // board deciding to buy a company takes back what the player had pending on that company.
    if (player.state.offers[offer.id] !== offer) continue;
    if (w.day >= offer.decidesDay) resolveOffer(w, player, offer);
  }
  noteInsider(w, player);
  if (w.day % LISTING_CHECK_DAYS === 0) sellListings(w, player.state);
  stepBidsDay(w);
}

/** Everything the player owns, as far as they can tell: the middle of what each holding would go for. */
function believedNetWorth(w: World, player: Id): Cents {
  return companiesOf(w, player).reduce((sum, companyId) => {
    const c = companyOf(w, companyId);
    const value = Math.round(aiEstimateValue(w, player, companyId));
    return sum + mulDiv(value, c.shares[player]!, c.sharesOutstanding).quotient;
  }, balance(w, player) + playerEscrow(w));
}

function recordNetWorth(w: World, player: Id, state: PlayerState, day: Day): void {
  const value = believedNetWorth(w, player);
  if (isYearStart(day)) state.longWorth.push({ day, value });
  state.netWorthHistory.push({ day, value });
  if (state.netWorthHistory.length > MAX_NET_WORTH_POINTS) state.netWorthHistory.shift();
}

/** Salary and living costs, what happens to who has been out of cash for too long, then new bids. */
export function stepPlayerMonth(w: World): void {
  const player = playerOf(w);
  if (player === null || player.state.gameOver) return;
  const { id, state } = player;
  transfer(w, WORLD, id, state.salaryM, 'salary');
  transfer(w, id, WORLD, w.pack.params.lifestyles[state.lifestyle], 'living');
  state.negativeMonths = playerShortfall(w) > 0 ? state.negativeMonths + 1 : 0;
  if (state.negativeMonths >= FORCED_SALE_MONTHS) settleShortfall(w);
  stepBidsMonth(w);
  recordNetWorth(w, id, state, w.day);
}
