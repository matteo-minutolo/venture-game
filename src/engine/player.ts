/**
 * The player: who they are, what they ask for, and what each day and month does
 * to their money. They trade through the same functions, at the same prices and
 * within the same limits as the investors run by the game.
 */
import { companiesOf, holdersOf, transferShares } from './captable';
import type { Start } from './datapack';
import { aiEstimateValue, distributeExit } from './investors';
import { balance, newId, transfer } from './ledger';
import { tradableToday, tradeListed } from './listed';
import { addNews } from './news';
import { cancelListing, cancelOffer, cancelSubscription, refundOffer } from './pending';
import { createPerson } from './people';
import {
  onPlayerProceeds, onPlayerPurchase, playerEscrow, playerOf, playerShortfall,
} from './playerBooks';
import { hash01 } from './rng';
import { commit, withdraw } from './rounds';
import { ESCROW, PUBLIC, WORLD } from './types';
import type {
  BuyOffer, Cents, Command, CommandResult, Company, Day, ErrorCode, Id, Listing, PlayerSetup,
  PlayerState, World,
} from './types';
import { companyOf, mulDiv } from './util';

export { cancelPendingOn } from './pending';
export { onPlayerProceeds, realise } from './playerBooks';

const AGE = { min: 18, max: 70 };
const PLAYER_SKILL = 0.5;
const DAYS_PER_YEAR = 365.2425;
/** Days a seller takes to answer an offer. */
const DECISION_DAYS = { min: 3, max: 10 };
/** What a seller wants on top of their own estimate. */
const SELLER_PREMIUM = { min: 0.1, max: 0.3 };
/** A founder keeps at least 1 / this of the company. */
const FOUNDER_PART = 10;
/** Part of their own estimate at which an investor buys what the player has for sale. */
const BUYER_DISCOUNT = 0.9;
/** Days between two looks of the investors at what is for sale. */
const LISTING_CHECK_DAYS = 7;
/** Month ends in a row with negative cash before the player's things are sold. */
export const FORCED_SALE_MONTHS = 3;
/** Part of the buyer's estimate paid for private shares in a forced sale. */
const FORCED_SALE_PRICE = 0.5;
export const MAX_NET_WORTH_POINTS = 600;
/** Keep the draws of this module apart from others with `hash01`. */
const PREMIUM_SALT = 4, DECISION_SALT = 5, BIRTHDAY_SALT = 6;

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });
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
  transfer(w, WORLD, person.id, cash, 'seed');
  w.playerId = person.id;
  w.player = {
    lifestyle,
    salaryM: salary,
    costBasis: {},
    lossCarry: 0,
    taxPaidTotal: 0,
    negativeMonths: 0,
    gameOver: false,
    listings: {},
    offers: {},
    netWorthHistory: [],
  };
  return person.id;
}

function subscribeRound(w: World, player: Id, roundId: Id, amount: Cents): CommandResult {
  if (!isPositiveInteger(amount)) return refuse('invalidAmount');
  const round = w.rounds[roundId];
  if (round === undefined) return refuse('notFound');
  const available = balance(w, player) + (round.commitments[player] ?? 0);
  // Asking for more than is offered would crowd out the others; no investor does it.
  if (round.status === 'open' && amount <= available && amount > round.targetAmount) {
    return refuse('invalidAmount');
  }
  const result = commit(w, roundId, player, amount);
  return result === 'ok' ? OK : refuse(result);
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

/** Shares of the company the player has put up for sale. */
function sharesForSale(state: PlayerState, companyId: Id): number {
  return Object.values(state.listings)
    .filter((l) => l.companyId === companyId)
    .reduce((sum, l) => sum + l.shares, 0);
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
  if (company.listed) return refuse('notAllowed');
  const free = (company.shares[player] ?? 0) - sharesForSale(state, companyId);
  if (shares > free) return refuse('insufficientShares');
  const id = newId(w);
  state.listings[id] = { id, companyId, shares, pricePerShare, openedDay: w.day };
  return OK;
}

/** Does what the player asks, or says why not and changes nothing. */
export function applyCommand(w: World, cmd: Command): CommandResult {
  const player = playerOf(w);
  if (player === null) return refuse('notAllowed');
  const { id, state } = player;
  if (state.gameOver) return refuse('gameOver');
  switch (cmd.c) {
    case 'subscribeRound':
      return subscribeRound(w, id, cmd.roundId, cmd.amount);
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
    case 'setLifestyle':
      if (![0, 1, 2].includes(cmd.level)) return refuse('invalidAmount');
      state.lifestyle = cmd.level;
      return OK;
    default:
      // Votes, motions and automatic pauses do not exist yet.
      return refuse('notAllowed');
  }
}

/** Whether the holder has been there since the company was founded; only founders have. */
function isFounder(w: World, c: Company, holderId: Id): boolean {
  return (
    w.persons[holderId] !== undefined && w.heldSince[`${holderId}:${c.id}`] === c.foundedDay
  );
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
  if (!sellerAccepts(w, offer)) {
    cancelOffer(w, offer, 'refused');
    return;
  }
  const { id, companyId, sellerId, shares, pricePerShare } = offer;
  const amount = shares * pricePerShare;
  delete state.offers[id];
  transfer(w, ESCROW, sellerId, amount, 'purchase');
  if (w.funds[sellerId] !== undefined) distributeExit(w, sellerId, amount);
  onPlayerPurchase(w, player, companyId, amount);
  transferShares(w, companyId, sellerId, player, shares);
  reportTrade(w, companyId, 'buy', shares, pricePerShare);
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

/** Moves private shares of the player to a buyer who has the cash. */
function sellPrivate(
  w: World,
  player: Id,
  companyId: Id,
  buyerId: Id,
  shares: number,
  pricePerShare: Cents,
): void {
  const amount = shares * pricePerShare;
  transfer(w, buyerId, player, amount, 'purchase');
  onPlayerProceeds(w, companyId, 'sale', amount, shares);
  transferShares(w, companyId, player, buyerId, shares);
}

/** The first investor who wants the whole lot at the price asked, by ascending id. */
function buyerFor(w: World, { companyId, shares, pricePerShare }: Listing): Id | undefined {
  const company = companyOf(w, companyId);
  return Object.values(w.investorProfiles)
    .filter(({ stages, sectors }) =>
      stages.includes(company.stage) && (sectors === null || sectors.includes(company.sectorId)))
    .map(({ holderId }) => holderId)
    .sort((a, b) => a - b)
    .find((id) => {
      if (balance(w, id) < shares * pricePerShare) return false;
      const estimated = aiEstimateValue(w, id, companyId) / company.sharesOutstanding;
      return BUYER_DISCOUNT * estimated >= pricePerShare;
    });
}

/** Answers to the player's offers due today and, once a week, sales of what they have listed. */
export function stepPlayerDay(w: World): void {
  const player = playerOf(w);
  if (player === null || player.state.gameOver) return;
  // Keys that are ids are read in ascending order.
  for (const offer of Object.values(player.state.offers)) {
    if (w.day >= offer.decidesDay) resolveOffer(w, player, offer);
  }
  if (w.day % LISTING_CHECK_DAYS !== 0) return;
  for (const listing of Object.values(player.state.listings)) {
    const buyerId = buyerFor(w, listing);
    if (buyerId === undefined) continue;
    const { id, companyId, shares, pricePerShare } = listing;
    delete player.state.listings[id];
    sellPrivate(w, player.id, companyId, buyerId, shares, pricePerShare);
    reportTrade(w, companyId, 'sell', shares, pricePerShare);
  }
}

/** Takes back money waiting in escrow, one item at a time, until the player's cash is not negative. */
function releaseEscrow(w: World, state: PlayerState): void {
  for (const offer of Object.values(state.offers)) {
    if (playerShortfall(w) > 0) cancelOffer(w, offer, 'outOfCash');
  }
  for (const roundId of w.roundIds) {
    if (playerShortfall(w) > 0) cancelSubscription(w, roundId, 'outOfCash');
  }
}

/**
 * Sells as many shares as the player's shortfall asks for, `atMost` at a time
 * (0 to stop). It takes a few rounds when there is tax to pay on the sale.
 */
function sellForShortfall(
  w: World,
  price: Cents,
  atMost: () => number,
  sell: (shares: number) => void,
): number {
  let sold = 0;
  for (;;) {
    const shares = Math.min(Math.ceil(playerShortfall(w) / price), atMost());
    if (shares <= 0) return sold;
    sell(shares);
    sold += shares;
  }
}

/** Listed shares go to the market, within the daily cap like anyone's. */
function forceListedSale(w: World, player: Id, c: Company): void {
  const price = c.price!;
  const atMost = () => Math.min(c.shares[player] ?? 0, tradableToday(w, player, c));
  const sold = sellForShortfall(w, price, atMost, (shares) => {
    const result = tradeListed(w, player, c.id, 'sell', shares);
    if (result !== 'ok') throw new Error(`forced sale of company ${c.id}: ${result}`);
  });
  reportForcedSale(w, c.id, sold, sold * price);
}

/** Private shares go to the other holders, the largest first, as far as each has cash. */
function forcePrivateSale(w: World, player: Id, state: PlayerState, c: Company): void {
  let [sold, amount] = [0, 0];
  for (const { holderId } of holdersOf(w, c.id)) {
    if (holderId === player || holderId === PUBLIC) continue;
    const estimated = aiEstimateValue(w, holderId, c.id) / c.sharesOutstanding;
    const price = Math.max(1, Math.floor(FORCED_SALE_PRICE * estimated));
    const atMost = () => Math.min(c.shares[player] ?? 0, Math.floor(balance(w, holderId) / price));
    const bought = sellForShortfall(w, price, atMost, (shares) =>
      sellPrivate(w, player, c.id, holderId, shares, price));
    sold += bought;
    amount += bought * price;
  }
  reportForcedSale(w, c.id, sold, amount);
  // What is no longer there cannot stay up for sale.
  for (const listing of Object.values(state.listings).reverse()) {
    if (sharesForSale(state, c.id) <= (c.shares[player] ?? 0)) break;
    if (listing.companyId === c.id) cancelListing(w, listing, 'outOfCash');
  }
}

function reportForcedSale(w: World, companyId: Id, shares: number, amount: Cents): void {
  if (shares === 0) return;
  const data = { shares, amount };
  addNews(w, { kind: 'playerForcedSale', companyId, personId: null, data }, true);
}

/**
 * Finds the money the player lacks: first what they had set aside, then listed
 * shares, then private ones. The game ends if that is not enough, unless listed
 * shares are left that the daily cap keeps from being sold today.
 */
function settleShortfall(w: World, { id: player, state }: { id: Id; state: PlayerState }): void {
  releaseEscrow(w, state);
  const held = companiesOf(w, player).map((id) => companyOf(w, id));
  for (const c of held.filter((x) => x.listed)) forceListedSale(w, player, c);
  for (const c of held.filter((x) => !x.listed)) forcePrivateSale(w, player, state, c);
  if (playerShortfall(w) === 0) {
    state.negativeMonths = 0;
    return;
  }
  if (held.some((c) => c.listed && (c.shares[player] ?? 0) > 0)) return;
  state.gameOver = true;
  state.listings = {};
}

/** Everything the player owns, as far as they can tell: the middle of each estimate. */
function believedNetWorth(w: World, player: Id): Cents {
  return companiesOf(w, player).reduce((sum, companyId) => {
    const c = companyOf(w, companyId);
    const value = aiEstimateValue(w, player, companyId);
    return sum + mulDiv(value, c.shares[player]!, c.sharesOutstanding).quotient;
  }, balance(w, player) + playerEscrow(w));
}

function recordNetWorth(w: World, player: Id, state: PlayerState, day: Day): void {
  state.netWorthHistory.push({ day, value: believedNetWorth(w, player) });
  if (state.netWorthHistory.length > MAX_NET_WORTH_POINTS) state.netWorthHistory.shift();
}

/** Salary and living costs, then what happens to who has been out of cash for too long. */
export function stepPlayerMonth(w: World): void {
  const player = playerOf(w);
  if (player === null || player.state.gameOver) return;
  const { id, state } = player;
  transfer(w, WORLD, id, state.salaryM, 'salary');
  transfer(w, id, WORLD, w.pack.params.lifestyles[state.lifestyle], 'living');
  state.negativeMonths = playerShortfall(w) > 0 ? state.negativeMonths + 1 : 0;
  if (state.negativeMonths >= FORCED_SALE_MONTHS) settleShortfall(w, player);
  recordNetWorth(w, id, state, w.day);
}
