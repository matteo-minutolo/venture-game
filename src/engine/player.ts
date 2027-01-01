/**
 * The player: who they are, what they ask for, and what each day and month does
 * to their money. They trade through the same functions, at the same prices and
 * within the same limits as the investors run by the game.
 */
import { averageAbility } from './abilities';
import { stepBidsDay, stepBidsMonth } from './bids';
import { knowsOfBidFor, syncBoard } from './board';
import { isYearStart } from './calendar';
import { isTheirs } from './blocs';
import { onPurchase } from './books';
import { companiesOf, isFounder, transferShares } from './captable';
import { meet, tidyBound } from './careers';
import { setExtra } from './columns';
import { characterOf, checkCharacter } from './creation';
import { beginPlayedHouse } from './houses';
import { beginKnown, beginPublic } from './publicLife';
import { isMinor } from './kin';
import { noteDeal } from './remembered';
import { countIn, leverOf } from './traits';
import { addContacts, addParents, meetParents } from './family';
import { livingCostM } from './household';
import { holdsLockedGift, paidBy } from './founded';
import { KIN_FROM } from './kinIds';
import { buyersOfIdea } from './founding';
import { evenBetween } from './fairPrice';
import { isDecidingExit } from './governance';
import { isByIdea } from './ideaWorth';
import { mayTrade, mostToSubscribe } from './inside';
import { FORCED_SALE_MONTHS, settleShortfall } from './insolvency';
import { aiEstimateValue, distributeExit, matchingInvestors } from './investors';
import { middle, seesFromWithin, worthEstimate } from './knowledge';
import { balance, newId, transfer } from './ledger';
import { isHolding, mayOwn } from './holdings';
import { marketBlock, tradeListed } from './listed';
import { attach, count, isMuchMoney, marksOf, movedBy } from './marks';
import type { TraitMark } from './marks';
import { addNews } from './news';
import { wasPaidToday } from './pay';
import { cancelListing, cancelOffer, toTakeBack } from './pending';
import { isInOwnHands } from './success';
import { swayOf, WORTH_TELLING } from './sways';
import { tiltOf } from './bonds';
import { isOwnSide, noteDealt } from './ownDeals';
import { createPerson } from './people';
import {
  buyersPart,
  dealsOf, playerEscrow, playerOf, playerShortfall, saleBlock, sellPrivate,
} from './playerBooks';
import { hash01 } from './rng';
import { askSeat, commit, commitBlock, withdraw } from './rounds';
import { dealWithin, isHeldToEven, isWithin, newSharesBlock } from './through';
import { ESCROW, WORLD } from './types';
import type {
  BuyOffer, Cents, Command, CommandResult, Company, Day, ErrorCode, Id, InvestorProfile,
  PlayerSetup, PlayerState, World,
} from './types';
import { companyOf, mulDiv } from './util';

export { applyCommand } from './commands';
export { cancelPendingOn } from './pending';
export { onPlayerProceeds, realise } from './playerBooks';

const DAYS_PER_YEAR = 365.2425;
/** Days a seller takes to answer an offer. */
const DECISION_DAYS = { min: 3, max: 10 };
/** What a seller wants on top of what they think the shares would sell for. */
const SELLER_PREMIUM = { min: 0.1, max: 0.3 };
/** A founder keeps at least 1 / this of the company. */
const FOUNDER_PART = 10;
/** For less than so much of what is fair on the day they answer, who is on the player's side does not sell to a holding either: no estimate moves so much in the days they take. */
const LEAST_OF_EVEN = 0.5;
/** Days between two looks of the investors at what is for sale. */
const LISTING_CHECK_DAYS = 7;
export const MAX_NET_WORTH_POINTS = 600;
/** Keep the draws of this module apart from others with `hash01`. */
const PREMIUM_SALT = 4, DECISION_SALT = 5, BIRTHDAY_SALT = 6;

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });
const isPositiveInteger = (n: number) => Number.isSafeInteger(n) && n > 0;

/**
 * Puts the player in a world that has none, with their parents and whoever knows their family, without any draw from `world.rng`.
 * They are what `previewCharacter` has shown: of who they are nothing depends on the world, but for their birthday.
 */
export function addPlayer(w: World, s: PlayerSetup): Id {
  if (w.playerId !== null || w.player !== null) throw new Error('there is already a player');
  const { params, traits: catalogue } = w.pack;
  const problems = checkCharacter(params, catalogue, s);
  if (problems.length > 0) throw new RangeError(`there can be no such character: ${problems.map(({ why }) => why).join(', ')}`);
  const { schooling, traits, origin, abilities, fameStars, cash, salaryM, lifestyle, contacts } = characterOf(params, catalogue, s);
  // As in `randomBirthDay`, the margins absorb leap days.
  const sinceBirthday = Math.floor(hash01(w.seed, BIRTHDAY_SALT) * 361);
  const person = createPerson(w, {
    firstName: s.firstName.trim(),
    lastName: s.lastName.trim(),
    sex: s.sex,
    birthDay: w.day - Math.ceil(s.age * DAYS_PER_YEAR) - 2 - sinceBirthday,
    flat: averageAbility(w),
  });
  person.isPlayer = true;
  if (params.abilities.grows) {
    setExtra(person, 'schooling', schooling);
    setExtra(person, 'abilities', [...abilities.map(({ now }) => now), ...abilities.map(({ max }) => max)]);
  }
  if (s.character !== undefined) setExtra(person, 'look', s.character.look);
  setExtra(person, 'traits', traits);
  setExtra(person, 'origin', origin);
  // What people make of the name: nobody has heard of them, or everybody has of their family.
  person.repIndustry = (fameStars - 1) / 4;
  transfer(w, WORLD, person.id, cash, 'seed');
  w.playerId = person.id;
  w.player = {
    lifestyle,
    salaryM,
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
    jobOffers: {},
    applications: {},
    delegated: {},
    knownTraits: {},
    lifeCards: {},
    lifeLast: {},
    favours: {},
    lifeLoans: {},
    lifeBusy: [],
    courtship: null,
    publicLife: beginPublic(params.publicLife.credit.start),
  };
  w.dynasty = { familyId: person.familyId, founderId: person.id, nextKinId: KIN_FROM, heads: [{ personId: person.id, from: w.day, to: null, why: 'founded' }] };
  beginPlayedHouse(w);
  beginKnown(w, person.id);
  addParents(w, person);
  if (countIn(w)) meetParents(w);
  addContacts(w, person.id, contacts);
  return person.id;
}

/** Whether a post the player has in the company, or has just left, keeps them from dealing in its shares today. */
const isBound = (w: World, player: Id, companyId: Id) => !mayTrade(w, player, companyOf(w, companyId)).ok;

/**
 * Who does what the player asks for: themself, or a holding for which they decide (through.ts), and then it is its cash, its shares and its books that count (`holder`), under
 * the limits that the player has. `asks`: only whether it could be done today, before others are asked to agree.
 */
export interface Actor { id: Id; state: PlayerState; holder: Id; asks?: true }

/** The player by themself. */
export const themself = ({ id, state }: { id: Id; state: PlayerState }): Actor => ({ id, state, holder: id });

/** As what they do is written down: nothing if it is by themself. */
const via = ({ id, holder }: Actor): { via?: Id } => (holder === id ? {} : { via: holder });

/** Whether what the player has asked for through that holding may still go on: they decide for it, and its holders agree. */
const stillActs = (w: World, player: Id, holding: Id | undefined): boolean => holding === undefined || isTheirs(w, player, holding);

export function subscribeRound(w: World, { id: player, holder, asks }: Actor, roundId: Id, amount: Cents, wantsSeat: boolean): CommandResult {
  if (!isPositiveInteger(amount)) return refuse('invalidAmount');
  const round = w.rounds[roundId];
  if (round === undefined) return refuse('notFound');
  // Whoever sits where a bid for the company is being decided knows what its new shares will be paid.
  if (round.status === 'open' && knowsOfBidFor(w, round.companyId)) return refuse('purchaseKnown');
  const before = round.commitments[holder] ?? 0;
  if (round.status === 'open') {
    // What was put in before stands, as it does for who would take it back.
    const most = mostToSubscribe(w, round, holder);
    if (most !== null && (amount > most || amount < before)) return refuse('insiderPeriod');
  }
  // Asking for more than is offered would crowd out the others; no investor does it.
  if (round.status === 'open' && amount <= balance(w, holder) + before && amount > round.targetAmount) {
    return refuse('invalidAmount');
  }
  const block = commitBlock(w, roundId, holder, amount) ?? newSharesBlock(w, player, holder, round);
  if (block !== null) return refuse(block);
  if (asks) return OK;
  commit(w, roundId, holder, amount);
  // Each subscription says anew whether it asks for the seat of whoever leads the round.
  askSeat(w, roundId, holder, wantsSeat);
  return OK;
}

export function cancelSubscriptionTo(w: World, { id: player, holder }: Actor, roundId: Id): CommandResult {
  const round = w.rounds[roundId];
  if (round === undefined) return refuse('notFound');
  if (round.status !== 'open') return refuse('roundClosed');
  if (round.commitments[holder] === undefined) return refuse('notFound');
  // What they put in before stands: free to take it back, they would decide by what they know now.
  if (isBound(w, player, round.companyId)) return refuse('insiderPeriod');
  withdraw(w, roundId, holder);
  return OK;
}

export function tradeOnMarket(
  w: World,
  { id: player, holder, asks }: Actor,
  companyId: Id,
  side: 'buy' | 'sell',
  shares: number,
): CommandResult {
  // A message the types do not allow.
  if (side !== 'buy' && side !== 'sell') return refuse('notAllowed');
  if (!isPositiveInteger(shares)) return refuse('invalidAmount');
  const company = w.companies[companyId];
  if (company === undefined) return refuse('notFound');
  if (company.listed && isBound(w, player, companyId)) return refuse('insiderPeriod');
  const block = marketBlock(w, holder, companyId, side, shares);
  if (block !== null) return refuse(block);
  if (!asks) tradeListed(w, holder, companyId, side, shares);
  return OK;
}

export function offerBuyPrivate(
  w: World,
  actor: Actor,
  { companyId, sellerId, shares, pricePerShare }: Extract<Command, { c: 'offerBuyPrivate' }>,
): CommandResult {
  const { id: player, state, holder, asks } = actor;
  // Between them and a holding of theirs, or two of these, there is nobody to wait for.
  if (isWithin(w, player, sellerId, holder)) return dealWithin(w, player, { companyId, fromId: sellerId, toId: holder, shares, pricePerShare });
  if (!isPositiveInteger(shares) || !isPositiveInteger(pricePerShare)) return refuse('invalidAmount');
  const company = w.companies[companyId];
  if (company === undefined) return refuse('notFound');
  const canSell = w.persons[sellerId] !== undefined || w.funds[sellerId] !== undefined;
  if (company.listed || !canSell || sellerId === player) return refuse('notAllowed');
  // Whoever knows what is about to be paid for the company would trade without risk.
  if (isDecidingExit(w, companyId)) return refuse('notAllowed');
  if (knowsOfBidFor(w, companyId)) return refuse('purchaseKnown');
  if (isBound(w, player, companyId)) return refuse('insiderPeriod');
  if (holdsLockedGift(w, company, sellerId)) return refuse('sharesLocked');
  const isOpen = Object.values(state.offers).some(
    (o) => o.companyId === companyId && o.sellerId === sellerId,
  );
  if (isOpen) return refuse('alreadyOpen');
  if ((company.shares[sellerId] ?? 0) < shares) return refuse('insufficientShares');
  const block = mayOwn(w, holder, companyId);
  if (block !== null) return refuse(block);
  const amount = shares * pricePerShare;
  if (amount > balance(w, holder)) return refuse('insufficientCash');
  if (asks) return OK;

  transfer(w, holder, ESCROW, amount, 'purchase');
  const id = newId(w);
  const wait = answersIn(w, player, id, companyId);
  count(w, 'wait', waitMoved(w, player, id, companyId));
  state.offers[id] = {
    id, companyId, sellerId, ...via(actor), shares, pricePerShare, openedDay: w.day, decidesDay: w.day + wait,
  };
  return OK;
}

export function listForSale(
  w: World,
  actor: Actor,
  { companyId, shares, pricePerShare }: Extract<Command, { c: 'listForSale' }>,
): CommandResult {
  const { id: player, state, holder, asks } = actor;
  if (!isPositiveInteger(shares) || !isPositiveInteger(pricePerShare)) return refuse('invalidAmount');
  // No balance could hold such a total.
  if (!Number.isSafeInteger(shares * pricePerShare)) return refuse('invalidAmount');
  const company = w.companies[companyId];
  if (company === undefined) return refuse('notFound');
  if (company.listed || isDecidingExit(w, companyId)) return refuse('notAllowed');
  if (knowsOfBidFor(w, companyId)) return refuse('purchaseKnown');
  if (isBound(w, player, companyId)) return refuse('insiderPeriod');
  const block = saleBlock(w, company, shares, holder);
  if (block !== null) return refuse(block);
  if (asks) return OK;
  const id = newId(w);
  state.listings[id] = { id, companyId, ...via(actor), shares, pricePerShare, openedDay: w.day };
  return OK;
}

/** After how many days the seller answers that offer. */
function answersIn(w: World, player: Id, offerId: Id, companyId: Id): number {
  const { min, max } = DECISION_DAYS;
  // Whoever is in no hurry waits in the longer half of the time it may take, who cannot wait in the shorter.
  const pace = Math.sign(leverOf(w, player, 'patience', companyId, true));
  const u = hash01(w.seed, offerId, DECISION_SALT);
  return min + Math.floor((pace === 0 ? u : (u + (pace > 0 ? 1 : 0)) / 2) * (max - min + 1));
}

/** By how many days each trait of the player has the answer come sooner, or later. */
const waitMoved = (w: World, player: Id, offerId: Id, companyId: Id) => movedBy(w, () => -answersIn(w, player, offerId, companyId));

/** What there is to say of how long the seller takes to answer. */
export const waitMarks = (w: World, player: Id, { id, companyId }: BuyOffer): TraitMark[] => marksOf(w, 'wait', waitMoved(w, player, id, companyId));

/**
 * The traits of the player for which the seller says yes, or no, who without them would have said the other. If there is a deal, with about how
 * much less they pay for it: by what they know themself, the price and how people bargain, and not by what the seller thinks the shares are worth.
 */
function dealMarks(w: World, player: Id, offer: BuyOffer): TraitMark[] {
  const { companyId, shares, pricePerShare } = offer;
  const { min, max } = SELLER_PREMIUM;
  const saved = movedBy(w, () => ((dealsOf(w, player, companyId) * (max - min)) / (1 + (min + max) / 2)) * shares * pricePerShare);
  return movedBy(w, () => (sellerAccepts(w, offer) ? 1 : 0)).map(({ trait, by }): TraitMark => {
    const cents = by > 0 ? Math.round(Math.max(0, saved.find((one) => one.trait === trait)?.by ?? 0)) : 0;
    return { trait, way: by > 0 ? 'helped' : 'hurt', what: 'price', size: isMuchMoney(w, cents) ? 'much' : 'some', ...(cents > 0 && { cents }) };
  });
}

/** What the seller thinks the whole company is worth to them: of a holding that they could dissolve alone, all that is under it. */
const thinksWorth = (w: World, sellerId: Id, c: Company): Cents =>
  (isHolding(c) ? Math.round(middle(worthEstimate(w, sellerId, sellerId, c))) : aiEstimateValue(w, sellerId, c.id));

/** Whether it is a holding of theirs that asks a relative, or who is in their hands: these may not have more than what everybody finds fair (`isHeldToEven`), and so do not ask for it. */
const isAmongThem = (w: World, { companyId, sellerId, via: holding }: BuyOffer): boolean =>
  holding !== undefined && w.playerId !== null && isHeldToEven(w, w.playerId, sellerId, { companyId, fromId: sellerId });

function sellerAccepts(w: World, offer: BuyOffer): boolean {
  const { companyId, sellerId, shares, pricePerShare } = offer;
  const company = companyOf(w, companyId);
  const held = company.shares[sellerId] ?? 0;
  if (held < shares || holdsLockedGift(w, company, sellerId)) return false;
  const left = held - shares;
  if (isFounder(w, company, sellerId) && left * FOUNDER_PART < company.sharesOutstanding) {
    return false;
  }
  // Whoever has paid for shares of an idea does not give them back to its founder for less: the money they brought is still there.
  const had = isByIdea(w, company) ? paidBy(w, companyId, sellerId) : null;
  if (had !== null && pricePerShare * had.shares < had.paid) return false;
  // It was a fair price on the day it was offered, or it would not have been (through.ts): the estimate of the next quarter does not undo it. But of who was a stranger that day nobody has judged it.
  if (isAmongThem(w, offer)) return pricePerShare >= evenBetween(w, company)[0] * LEAST_OF_EVEN;
  const estimated = thinksWorth(w, sellerId, company) / company.sharesOutstanding;
  return pricePerShare >= estimated * (1 + askedOnTop(w, offer));
}

/** What the seller wants on top of what they think the shares are worth, as a part of it. */
function askedOnTop(w: World, { companyId, sellerId }: BuyOffer): number {
  const { min, max } = SELLER_PREMIUM;
  // Whoever deals better gets a part of it for themself, the seller or the player, and so does the player who takes their time; never below what the seller thinks the shares are worth.
  const dealt = leverOf(w, sellerId, 'bargain', companyId, true) - (w.playerId === null ? 0 : dealsOf(w, w.playerId, companyId));
  const usual = Math.max(0, min + (max - min) * (hash01(w.seed, sellerId, PREMIUM_SALT) + dealt));
  // For who thinks well of the player as little as half of it will do, who does not wants up to half as much again.
  return usual * (1 - (w.playerId === null ? 0 : w.pack.params.bonds.moves.premium * tiltOf(w, sellerId, w.playerId)));
}

function resolveOffer(
  w: World,
  { id: player, state }: { id: Id; state: PlayerState },
  offer: BuyOffer,
): void {
  // They may have come to a post there since, and would buy with what they know now.
  // And whoever was to have the shares may have come to be theirs meanwhile, or not to answer to the player any more: asked before anybody is paid.
  const holder = offer.via ?? player;
  if (isDecidingExit(w, offer.companyId) || isBound(w, player, offer.companyId) || !stillActs(w, player, offer.via) || mayOwn(w, holder, offer.companyId) !== null) {
    cancelOffer(w, offer, 'company');
    return;
  }
  const { id, companyId, sellerId, shares, pricePerShare } = offer;
  const accepts = sellerAccepts(w, offer);
  const marks = dealMarks(w, player, offer);
  // That they ask for more, or less, of the player than of others: not that it decided, which would tell how much they think the shares are worth.
  const sways = isAmongThem(w, offer) ? [] : swayOf(w, 'price', sellerId, () => -askedOnTop(w, offer), { least: WORTH_TELLING });
  const company = companyOf(w, companyId);
  const estimate = thinksWorth(w, sellerId, company) / company.sharesOutstanding;
  noteDeal(w, company, sellerId, { shares, had: company.shares[sellerId] ?? 0, pricePerShare, estimate }, 'buys', accepts);
  if (!accepts) {
    cancelOffer(w, offer, 'refused');
    attach(w, 'pendingCancelled', companyId, [...marks, ...sways.filter(({ way }) => way === 'hurt')]);
    return;
  }
  const amount = shares * pricePerShare;
  delete state.offers[id];
  meet(w, sellerId);
  transfer(w, ESCROW, sellerId, amount, 'purchase');
  if (w.funds[sellerId] !== undefined) distributeExit(w, sellerId, amount);
  onPurchase(w, holder, companyId, amount, shares);
  transferShares(w, companyId, sellerId, holder, shares);
  // From a relative it is as from the player.
  if (offer.via !== undefined && isOwnSide(w, offer.via, sellerId)) noteDealt(w, offer.via, companyId, 'in', sellerId, shares, amount);
  reportTrade(w, companyId, 'buy', shares, pricePerShare, offer.via);
  attach(w, 'playerTrade', companyId, [...marks, ...sways]);
  count(w, 'price', marks.map(({ trait, cents = 0 }) => ({ trait, by: cents })));
  // A seat follows the stake at once.
  syncBoard(w, companyOf(w, companyId));
}

function reportTrade(
  w: World,
  companyId: Id,
  side: 'buy' | 'sell',
  shares: number,
  pricePerShare: Cents,
  viaId?: Id,
): void {
  const data = { side, shares, pricePerShare, ...(viaId !== undefined && viaId !== w.playerId && { viaId }) };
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
 * than their largest ticket on a company in a week, however small the lots. For shares of a company valued
 * for its idea come only those who ask for them that year, once each (`buyersOfIdea`).
 */
function sellListings(w: World, { id: player, state }: { id: Id; state: PlayerState }): void {
  const spent: Record<string, Cents> = {};
  const { listingBuyerDiscount } = w.pack.params.model;
  for (const listing of Object.values(state.listings)) {
    const { id, companyId, shares, pricePerShare, via: holding } = listing;
    // Called off by what an earlier sale of today did to a board.
    if (state.listings[id] !== listing) continue;
    if (isDecidingExit(w, companyId) || isBound(w, player, companyId) || !stillActs(w, player, holding)) {
      cancelListing(w, listing, 'company');
      continue;
    }
    const company = companyOf(w, companyId);
    const amount = shares * pricePerShare;
    // Nor is what a holding of theirs sells bought cheap by who is in their hands.
    const pays = (holderId: Id) => (holding === undefined || !isInOwnHands(w, player, holderId)) &&
      buyersPart(w, player, holderId, listingBuyerDiscount) * aiEstimateValue(w, holderId, companyId) / company.sharesOutstanding >= pricePerShare;
    const buyer = isByIdea(w, company) ? buyersOfIdea(w, company, listingBuyerDiscount).find(({ amountMost, value }) =>
      amount <= amountMost && pricePerShare * company.sharesOutstanding <= value) : viewersOf(w, company).find(({ holderId, ticketMax }) => {
      const alreadySpent = spent[`${holderId}:${companyId}`] ?? 0;
      if (amount > Math.min(balance(w, holderId), ticketMax - alreadySpent)) return false;
      return pays(holderId);
    });
    if (buyer === undefined) continue;
    const key = `${buyer.holderId}:${companyId}`;
    spent[key] = (spent[key] ?? 0) + amount;
    delete state.listings[id];
    const estimate = aiEstimateValue(w, buyer.holderId, companyId) / company.sharesOutstanding;
    noteDeal(w, company, buyer.holderId, { shares, had: (company.shares[buyer.holderId] ?? 0) + shares, pricePerShare, estimate }, 'sells', true);
    const sways = swayOf(w, 'price', buyer.holderId, () => buyersPart(w, player, buyer.holderId, listingBuyerDiscount), { least: WORTH_TELLING });
    sellPrivate(w, companyId, buyer.holderId, shares, pricePerShare, holding);
    reportTrade(w, companyId, 'sell', shares, pricePerShare, holding);
    if (!isByIdea(w, company)) attach(w, 'playerTrade', companyId, sways);
    syncBoard(w, company);
  }
}

/** Notes since when the player has seen each company from within; it starts again after falling below. */
export function noteWithin(w: World, { id: player, state }: { id: Id; state: PlayerState }): void {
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
  noteWithin(w, player);
  if (w.day % LISTING_CHECK_DAYS === 0) sellListings(w, player);
  stepBidsDay(w);
}

/** Everything the player owns, as far as they can tell: the middle of what each holding would go for. */
function believedNetWorth(w: World, player: Id): Cents {
  return companiesOf(w, player).reduce((sum, companyId) => {
    const c = companyOf(w, companyId);
    const value = Math.round(middle(worthEstimate(w, player, player, c)));
    return sum + mulDiv(value, c.shares[player]!, c.sharesOutstanding).quotient;
  }, balance(w, player) + playerEscrow(w));
}

function recordNetWorth(w: World, player: Id, state: PlayerState, day: Day): void {
  const value = believedNetWorth(w, player);
  if (isYearStart(day)) state.longWorth.push({ day, value });
  state.netWorthHistory.push({ day, value });
  if (state.netWorthHistory.length > MAX_NET_WORTH_POINTS) state.netWorthHistory.shift();
}

/** The salary of the game, if no post of theirs has paid them, and living costs; what happens to who has been out of cash for too long, then new bids. */
export function stepPlayerMonth(w: World): void {
  const player = playerOf(w);
  if (player === null || player.state.gameOver) return;
  const { id, state } = player;
  tidyBound(w);
  // Whoever is not of age earns nothing yet, and lives on what there is: they owe nobody for it, and do not go bankrupt (R224).
  const isYoung = isMinor(w, id);
  if (!isYoung && !wasPaidToday(w)) transfer(w, WORLD, id, state.salaryM, 'salary');
  const costs = livingCostM(w);
  // What they have promised elsewhere is there too, or they would live for nothing by promising it on the last day of each month.
  if (isYoung) for (const { takeBack } of toTakeBack(w, id, costs - balance(w, id), 'living')) takeBack();
  transfer(w, id, WORLD, isYoung ? Math.min(costs, Math.max(0, balance(w, id))) : costs, 'living');
  state.negativeMonths = !isYoung && playerShortfall(w) > 0 ? state.negativeMonths + 1 : 0;
  if (state.negativeMonths >= FORCED_SALE_MONTHS) settleShortfall(w);
  stepBidsMonth(w);
  recordNetWorth(w, id, state, w.day);
}
