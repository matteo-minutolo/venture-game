/**
 * Whoever is in a holding with others: relatives who put what they have in it, investors, the market; what they want of it, and what happens when they disagree. Nothing here
 * draws from the generator of the world: whoever plays with no holdings sees nothing move.
 */
import { blocOf, byHand, decidedBy, voiceIn, voiceOf, waysOf } from './blocs';
import { controllerOf, syncBoard } from './board';
import { note, opinionAtQuarter, opinionOf } from './bonds';
import { onProceeds, onPurchase } from './books';
import { quarterStart, yearsBetween } from './calendar';
import { companiesOf, stake, transferShares } from './captable';
import { isBarred } from './dealDay';
import { holdsLockedGift } from './founded';
import { openMotion, pendingMotions } from './governance';
import { isHoldingId } from './holdingIds';
import { stepHoldingDividends } from './holdingMoney';
import { discountOf, holdingsById, isHolding, ownsPartOf, throughValue } from './holdings';
import { mayTrade } from './inside';
import { aiEstimateValue, distributeExit } from './investors';
import { isInHand, isMinor } from './kin';
import { throughEstimate } from './knowledge';
import { GROUP_DRAW } from './kinIds';
import { balance, transfer } from './ledger';
import { addNews, concernsPlayer } from './news';
import { cancelListing } from './pending';
import { rejectedLately } from './proposals';
import { FAIR_WITHIN, publicWorth } from './fairPrice';
import { barOfChange, chargeBlock, newContribution, newDissolution, proposeChange, termsToday } from './reshape';
import { hash01 } from './rng';
import { PUBLIC, RESHAPES, WORLD } from './types';
import type { Cents, CommandResult, Company, Day, ErrorCode, Holding, Id, ListBlock, Motion, PartnerCommand, Reshape, World } from './types';
import { companyOf } from './util';
import { marketValue } from './valuation';

type HoldingCompany = Company & { holding: Holding };

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/** Keep apart the draws of groups that are made here; 1 to 3 are taken (board.ts, bids.ts, mna.ts). */
const FOR_ANSWER = 4, FOR_VIEW = 5, FOR_PRICE = 6;

/** What the holder thinks a share of the holding is worth to who could have all that is under it. */
const throughBy = (w: World, holderId: Id, c: Company): number => throughValue(w, c.id, (one) => aiEstimateValue(w, holderId, one.id)) / c.sharesOutstanding;

// ---- Relatives, and whoever has a part of a company of the group

/** How far who is asked trusts that the discount is not a loss, before what they think of the player: a relative more than anybody else; and how much more, or less, by that. */
const TRUST = { relative: 0.8, other: 0.4, byOpinion: 0.7 };
/** The part of what they give that who thinks as well as can be of the player would leave them, and who thinks as badly would want on top. */
const FAVOUR = 0.1;

/**
 * Whether somebody would put those shares of theirs in the holding for so many of its own. They count both by what everybody can tell (`publicWorth`), and never by what they know:
 * their answers would give it away (R216). What they get they count for something between what they could sell it for and what there is under it, the nearer to this the more they
 * trust the player: by what they thought of them when the quarter began, so that the same is answered all the quarter. Whoever leads a company and has more than half of it stays on
 * their own.
 */
export function wouldBringIn(w: World, personId: Id, holding: Company, companyId: Id, shares: number, newShares: number): boolean {
  const c = companyOf(w, companyId);
  if (c.ceoId === personId && 2 * (c.shares[personId] ?? 0) > c.sharesOutstanding) return false;
  const liking = opinionAtQuarter(w, personId) / 100;
  const trust = clamp((isInHand(w, personId) ? TRUST.relative : TRUST.other) + TRUST.byOpinion * liking, 0, 1);
  const gets = ((publicWorth(w, holding) * newShares) / holding.sharesOutstanding) * (1 - discountOf(w, holding) * (1 - trust));
  return gets >= ((publicWorth(w, c) * shares) / c.sharesOutstanding) * (1 - FAVOUR * liking);
}

type Join = Extract<PartnerCommand, { c: 'askToJoin' }>;

/** Why the player may not ask that of them, whatever they would say; null if they may. */
export function askingBlock(w: World, playerId: Id, { holdingId, personId, companyId }: Join): ErrorCode | null {
  const block = chargeBlock(w, playerId, holdingId);
  if (block !== null) return block;
  const c = w.companies[companyId];
  if (w.persons[personId] === undefined || c === undefined) return 'notFound';
  // A relative, or whoever has with them a part of what is in the group: nobody asks a stranger for what is theirs.
  if (personId === playerId || !(isInHand(w, personId) || ownsPartOf(w, holdingId, companyId))) return 'notAllowed';
  if (isMinor(w, personId)) return 'underAge';
  if (holdsLockedGift(w, c, personId)) return 'sharesLocked';
  // They would be dealing with somebody by what this one does not know.
  return mayTrade(w, playerId, c).ok ? null : 'insiderPeriod';
}

/** The change that it would be if they said yes. */
export const changeOfJoin = ({ personId, ...cmd }: Join): Reshape => newContribution({ ...cmd, fromId: personId });

/** What it would come to if they said yes, which it does not tell (groupPreview.ts). */
export function joinTerms(w: World, playerId: Id, cmd: Join): { block: ErrorCode } | { block: null; change: Reshape; newShares: number; cash: Cents } {
  const block = askingBlock(w, playerId, cmd);
  if (block !== null) return { block };
  const change = changeOfJoin(cmd), terms = termsToday(w, change);
  return terms.ok ? { block: null, change, newShares: terms.newShares, cash: 0 } : { block: whoseBar(w, playerId, change, terms.error) };
}

/** The same refusal, but said of who is asked where it is them, and not the player, that what they know keeps from it. */
function whoseBar(w: World, playerId: Id, change: Reshape, error: ErrorCode): ErrorCode {
  const bar = error === 'insiderPeriod' ? barOfChange(w, change) : null;
  return bar === null || isBarred(w, { ...bar, people: bar.people.filter((id) => id === playerId) }) ? error : 'partnerBarred';
}

function askToJoin(w: World, playerId: Id, cmd: Join): CommandResult {
  const block = askingBlock(w, playerId, cmd);
  if (block !== null) return refuse(block);
  const { holdingId, personId, companyId, shares, newShares } = cmd;
  const holding = companyOf(w, holdingId);
  const change = changeOfJoin(cmd), result = proposeChange(w, playerId, change, (today) => (today !== newShares ? 'termsChanged' : wouldBringIn(w, personId, holding, companyId, shares, newShares) ? null : 'wontJoin'));
  return result === null ? OK : refuse(whoseBar(w, playerId, change, result));
}

// ---- What they think of a change of the group

/** Whether two are the same change asked again: the same shares of the same company, from and to the same. */
const isSameChange = (a: Motion['payload'], b: Motion['payload']): boolean => (['what', 'companyId', 'otherId', 'fromId', 'shares'] as const).every((key) => a[key] === b[key]);

/** What the holder has answered to that very change this quarter; null if they were not asked. Nobody finds out more by asking again (R215). */
export function answeredBefore(w: World, { id, companyId, payload }: Pick<Motion, 'payload'> & Partial<Pick<Motion, 'id' | 'companyId'>>, holderId: Id): 'yes' | 'no' | null {
  const since = quarterStart(w.day);
  for (let i = w.motionIds.length - 1; i >= 0; i--) {
    const m = w.motions[w.motionIds[i]!]!;
    if (m.openedDay < since) return null;
    if (m.id !== id && m.kind === 'reshape' && m.companyId === companyId && isSameChange(m.payload, payload) && m.votes[holderId] !== undefined) return m.votes[holderId]!;
  }
  return null;
}

/**
 * Whether a change of the group suits a holder, once its terms are even by what everybody can tell, which is all they judge them by (governance.ts): what they know themself they
 * would give away with their answers. By their own interest it does not if it takes their half of the votes from them, for which no price is fair; nor by what they think of the
 * player, if it is with them that they would come to have more in common.
 */
export function suitsThem(w: World, c: Company, { what, companyId, otherId, shares, newShares, fromId = 0 }: Reshape, holderId: Id, askedBy: Id | null | undefined): boolean {
  const theirs = decidedBy(w, c, holderId), had = theirs / c.sharesOutstanding;
  const keepsHalf = (has: number) => had < 0.5 || has >= 0.5;
  const gladly = askedBy == null || askedBy !== w.playerId || opinionOf(w, holderId, askedBy) > DISLIKED;
  switch (RESHAPES[what]) {
    case 'contribute':
      return gladly && (fromId === c.id || keepsHalf(theirs / (c.sharesOutstanding + newShares)));
    case 'branch':
      return keepsHalf(theirs / Math.max(1, c.sharesOutstanding - shares));
    case 'merge': {
      const into = w.companies[otherId], all = (into?.sharesOutstanding ?? 0) + newShares;
      return gladly && into !== undefined && keepsHalf(companyId === c.id ? (had * newShares) / all : theirs / all);
    }
    default:
      return true;
  }
}

// ---- What they keep in mind of the deals of who leads it with it

/** For how many years whoever has lost by such a deal says no to the next. */
const REMEMBERED_YEARS = 5;

/** Whether what went by the last deal between the holding and who decides for it is worth less today, if it came in, or more, if it went out: by the same measure, and beyond what any price may be off. */
function wentBadly(w: World, { lastDeal }: Holding): boolean {
  if (lastDeal === undefined || yearsBetween(lastDeal.day, w.day) >= REMEMBERED_YEARS) return false;
  const { companyId, way, shares, value } = lastDeal, c = w.companies[companyId];
  // One that has failed is worth nothing; of one that others have bought, or that was closed, nobody can say.
  if (c === undefined) return way === 'in' && w.tombstones[companyId]?.fate === 'bankrupt';
  const now = (publicWorth(w, c) * shares) / c.sharesOutstanding;
  return way === 'in' ? now < value * (1 - FAIR_WITHIN) : now > value * (1 + FAIR_WITHIN);
}

/** Whether they had a part of the holding on that day, by themself or through others. */
const wasThere = (w: World, c: Company, personId: Id, day: Day): boolean =>
  (personId === PUBLIC ? [{ holderId: PUBLIC }] : waysOf(w, c, personId)).some(({ holderId }) => (w.heldSince[`${holderId}:${c.id}`] ?? c.foundedDay) <= day);

/** Whether that holder has lost by the last deal of the holding with who decides for it today: they say no to another, whatever its price (R223). */
export function lostByLast(w: World, c: Company, voterId: Id): boolean {
  // The public judges as whoever only watches (governance.ts).
  const holderId = voterId === WORLD ? PUBLIC : voterId;
  const deal = c.holding?.lastDeal;
  return deal !== undefined && deal.withId === voiceOf(w, c.id) && deal.withId !== holderId && deal.byId !== holderId && wasThere(w, c, holderId, deal.day) && wentBadly(w, c.holding!);
}

/** Each quarter: whoever has lost by a deal of the player's with a holding of theirs thinks the worse of them, once for each deal. */
function resent(w: World, c: HoldingCompany): void {
  const deal = c.holding.lastDeal;
  if (deal === undefined || deal.felt === true || deal.withId !== w.playerId || !wentBadly(w, c.holding)) return;
  deal.felt = true;
  for (const key in byHand(w, c)) if (w.persons[Number(key)] !== undefined && lostByLast(w, c, Number(key))) note(w, Number(key), w.playerId, 'ownDeal', c.id);
}

// ---- What they think of who leads it

/** For how many years who has put money in a holding waits for a dividend. */
const PATIENCE_YEARS = 3;
/** What somebody thinks of the player from which they are against them. */
const DISLIKED = -25;
/** For how long how they have voted says whose side they are on. */
const SIDES_DAYS = 365;

/** The motions of each holding, oldest first, some of which may be forgotten: asked every day of those with partners, they are a few among tens of thousands. New ones have ever higher ids. */
const motionsOfHoldings = new WeakMap<World, { last: Id; byHolding: Map<Id, Id[]> }>();

function motionsOf(w: World, holdingId: Id): readonly Id[] {
  let known = motionsOfHoldings.get(w);
  if (known === undefined) motionsOfHoldings.set(w, known = { last: -1, byHolding: new Map() });
  let from = w.motionIds.length;
  while (from > 0 && w.motionIds[from - 1]! > known.last) from--;
  for (const id of w.motionIds.slice(from)) {
    const { companyId } = w.motions[id]!;
    if (!isHoldingId(companyId)) continue;
    const theirs = known.byHolding.get(companyId);
    if (theirs === undefined) known.byHolding.set(companyId, [id]);
    else theirs.push(id);
  }
  known.last = w.motionIds.at(-1) ?? known.last;
  return known.byHolding.get(holdingId) ?? [];
}

/** The last time that both have voted on something of the holding, whether they voted otherwise; null if they have not lately. */
function votedApart(w: World, c: Company, oneId: Id, otherId: Id): boolean | null {
  const ids = motionsOf(w, c.id);
  for (let i = ids.length - 1; i >= 0; i--) {
    const m = w.motions[ids[i]!];
    if (m === undefined || m.body !== 'assembly') continue;
    if (w.day - m.openedDay >= SIDES_DAYS) return null;
    const [one, other] = [m.votes[oneId], m.votes[otherId]];
    if (one !== undefined && other !== undefined) return one !== other;
  }
  return null;
}

/** Whether that holder has been in the holding for years and has never been paid anything: only who is in it for the money, not a relative of who leads. */
function isFedUp(w: World, c: HoldingCompany, holderId: Id): boolean {
  const since = Math.max(w.heldSince[`${holderId}:${c.id}`] ?? w.day, c.holding.lastPaidOut ?? c.foundedDay);
  return yearsBetween(since, w.day) >= PATIENCE_YEARS && !(c.ceoId === w.playerId && isInHand(w, holderId));
}

/** Whether a holder of the holding is against who leads it: they have voted otherwise lately, or think badly of them, or have waited too long for a dividend. */
export function isAgainstLeader(w: World, c: Company, holderId: Id): boolean {
  const who = voiceIn(w, c, holderId) ?? holderId;
  if (!isHolding(c) || who === c.ceoId || who === PUBLIC) return false;
  if (votedApart(w, c, who, c.ceoId) === true) return true;
  // What the player thinks nobody knows: they say it by voting.
  if (who === w.playerId) return false;
  return (c.ceoId === w.playerId && opinionOf(w, who, w.playerId) <= DISLIKED) || isFedUp(w, c, holderId);
}

/** Who was last seen to have more than half of each holding by themself: asked of all of them every day, and nearly always the same. It is looked at again each time, so nobody has to be told. */
const majority = new WeakMap<Company, Id>();

/** Whether somebody has more than half of its shares by themself, whoever the others answer to. */
function hasMajority(c: Company): boolean {
  const before = majority.get(c);
  if (before !== undefined && 2 * (c.shares[before] ?? 0) > c.sharesOutstanding) return true;
  const now = controllerOf(c.shares, c.sharesOutstanding);
  if (now !== null) majority.set(c, now);
  return now !== null;
}

/**
 * Whether the holders disagree so much that nobody decides: none has more than half, and those against who leads are as many as those who are not, neither with more than half
 * of the shares. With more than half they would have another leader; with fewer they lose. Neither the public nor who decides nothing themself is of any side.
 */
function isSplit(w: World, c: HoldingCompany): boolean {
  if (hasMajority(c)) return false;
  const by = blocOf(w, c);
  if (controllerOf(by, c.sharesOutstanding) !== null) return false;
  let [against, others] = [0, 0];
  for (const key in by) {
    const id = Number(key);
    if (id === PUBLIC || isHoldingId(id)) continue;
    if (isAgainstLeader(w, c, id)) against += by[id]!;
    else others += by[id]!;
  }
  const { sharesOutstanding } = c;
  return against >= others && 3 * against >= sharesOutstanding && 2 * against <= sharesOutstanding;
}

/** Blocks a holding whose holders disagree, or frees it once they do no more; those under it follow the same day. */
function judge(w: World, c: HoldingCompany): void {
  const split = isSplit(w, c);
  if (split === (c.holding.blockedSince !== null)) return;
  c.holding.blockedSince = split ? w.day : null;
  syncBoard(w, c);
  // Told of those the player has to do with, and of those everybody has heard of.
  const isPlayers = concernsPlayer(w, c.id, null) || (w.playerId !== null && companiesOf(w, c.id).some((id) => concernsPlayer(w, id, null)));
  const isFamous = c.listed || companiesOf(w, c.id).some((id) => companyOf(w, id).listed);
  if (isPlayers || isFamous) addNews(w, { kind: 'holdingBlocked', companyId: c.id, personId: null, data: { name: c.name, on: split ? 1 : 0 } }, isPlayers);
}

/** The same at once, where the votes have come to be counted otherwise; nothing for a company that works. */
export function judgeHolding(w: World, c: Company): void {
  if (isHolding(c)) judge(w, c);
}

// ---- One names a price, the other chooses

/** The other half of a holding, for one of its holders: who has most of the rest; null if there is nobody, for the public is nobody. */
function otherHalf(w: World, c: Company, holderId: Id): Id | null {
  const mine = voiceIn(w, c, holderId);
  let best: Id | null = null;
  for (const key in c.shares) {
    const id = Number(key);
    if (id === PUBLIC || id === holderId || voiceIn(w, c, id) === mine) continue;
    if (best === null || c.shares[id]! > c.shares[best]!) best = id;
  }
  return best;
}

/** Why the holder may not name a price today to the other half; null if they may. */
function namingBlock(w: World, c: HoldingCompany, holderId: Id, toId: Id | null, pricePerShare: Cents): ErrorCode | null {
  const { everyDays } = w.pack.params.holding.buyout, { buyout, blockedSince, lastBuyout } = c.holding;
  if (!Number.isSafeInteger(pricePerShare) || pricePerShare < 1 || !Number.isSafeInteger(pricePerShare * c.sharesOutstanding)) return 'invalidAmount';
  if (toId === null) return 'nobodyElse';
  if (blockedSince === null) return 'notAllowed';
  if (buyout !== null) return 'alreadyOpen';
  if (lastBuyout !== null && w.day - lastBuyout < everyDays) return 'namedLately';
  // Whoever names a price is ready to pay it.
  return balance(w, holderId) < pricePerShare * c.shares[toId]! ? 'insufficientCash' : null;
}

function name(w: World, c: HoldingCompany, byId: Id, toId: Id, pricePerShare: Cents): void {
  c.holding.buyout = { byId, toId, pricePerShare, openedDay: w.day, until: w.day + w.pack.params.holding.buyout.answerDays };
  c.holding.lastBuyout = w.day;
  const isMine = byId === w.playerId || toId === w.playerId;
  if (isMine) addNews(w, { kind: 'buyoutNamed', companyId: c.id, personId: null, data: { how: byId === w.playerId ? 'named' : 'asked', pricePerShare, otherId: byId === w.playerId ? toId : byId } }, true);
}

/** The least for which whoever will not buy sells: as little below the middle of what anybody can tell as a fair price may be. */
export const sellsFrom = (w: World, c: Company): Cents => Math.max(1, Math.floor(((1 - FAIR_WITHIN) * publicWorth(w, c)) / Math.max(1, c.sharesOutstanding)));

/** Why who is asked neither buys nor sells: they would buy, and have not the money, or think it is dear enough; and for them to sell it is less than anybody can tell it is worth. */
export type BuyoutNo = 'noMoney' | 'tooLow';

/**
 * What who is asked does with the price (R222). They buy if it is less than what they think there is under the holding for each share, and they have the money; if not they sell, so
 * long as it is not below what anybody can tell; and otherwise they say no. Nobody has to sell for little because the other knows them to be short.
 */
export function answerFor(w: World, c: Company): 'buy' | 'sell' | BuyoutNo {
  const { byId, toId, pricePerShare } = c.holding!.buyout!;
  const wants = pricePerShare < throughBy(w, toId, c), can = balance(w, toId) >= pricePerShare * (c.shares[byId] ?? 0);
  if (wants && can) return 'buy';
  if (pricePerShare >= sellsFrom(w, c)) return 'sell';
  return wants ? 'noMoney' : 'tooLow';
}

/** What has come of a price: one of the two has bought from the other, or they have said no, and why; or who named it has not the money any more (`youShort`), or there is nothing left to choose, for nobody answered in time, somebody has no more shares, or the holders agree again. */
type BuyoutEnd = 'bought' | 'sold' | BuyoutNo | 'youShort' | 'late' | 'left' | 'agreed';

/** Tells the player what has come of a price that they have named, or that was named to them; `bought` and `sold` are said of who was asked. */
function tellBuyout(w: World, c: Company, { byId, toId, pricePerShare }: NonNullable<Holding['buyout']>, how: BuyoutEnd, shares = 0): void {
  if (byId !== w.playerId && toId !== w.playerId) return;
  addNews(w, {
    kind: 'buyoutNamed', companyId: c.id, personId: null,
    data: { how, mine: byId === w.playerId ? 1 : 0, pricePerShare, otherId: byId === w.playerId ? toId : byId, ...(shares > 0 && { shares }) },
  }, true);
}

/** Nothing has come of it: from today others may be named, once some months have gone by. */
function drop(w: World, c: HoldingCompany, how: BuyoutEnd): void {
  const { buyout } = c.holding;
  c.holding.buyout = null;
  c.holding.lastBuyout = w.day;
  tellBuyout(w, c, buyout!, how);
}

/** One of the two has all that the other had, at the price named; false, and nothing is done, if who is to pay has not the money. */
function carryOutBuyout(w: World, c: HoldingCompany, how: 'buy' | 'sell'): boolean {
  const { byId, toId, pricePerShare } = c.holding.buyout!;
  const [buyerId, sellerId] = how === 'buy' ? [toId, byId] : [byId, toId];
  const shares = c.shares[sellerId]!, amount = shares * pricePerShare;
  if (balance(w, buyerId) < amount) return false;
  c.holding.buyout = null;
  // All of theirs go: whatever they had up for sale is not there any more.
  for (const listing of Object.values(w.player?.listings ?? {})) if (listing.companyId === c.id && (listing.via ?? w.playerId) === sellerId) cancelListing(w, listing, 'company');
  transfer(w, buyerId, sellerId, amount, 'purchase');
  if (w.funds[sellerId] !== undefined) distributeExit(w, sellerId, amount);
  onPurchase(w, buyerId, c.id, amount, shares);
  onProceeds(w, sellerId, c.id, 'sale', amount, shares, buyerId);
  transferShares(w, c.id, sellerId, buyerId, shares);
  syncBoard(w, c);
  if (buyerId === w.playerId || sellerId === w.playerId) {
    addNews(w, { kind: 'playerTrade', companyId: c.id, personId: null, data: { side: buyerId === w.playerId ? 'buy' : 'sell', shares, pricePerShare } }, true);
  }
  judge(w, c);
  return true;
}

function offerBuyout(w: World, playerId: Id, holdingId: Id, pricePerShare: Cents): CommandResult {
  const c = w.companies[holdingId];
  if (c === undefined) return refuse('notFound');
  if (!isHolding(c)) return refuse('notAHolding');
  if ((c.shares[playerId] ?? 0) === 0) return refuse('notInCharge');
  const toId = otherHalf(w, c, playerId);
  const block = namingBlock(w, c, playerId, toId, pricePerShare);
  if (block !== null) return refuse(block);
  name(w, c, playerId, toId!, pricePerShare);
  return OK;
}

function answerBuyout(w: World, playerId: Id, holdingId: Id, how: 'buy' | 'sell'): CommandResult {
  const c = w.companies[holdingId];
  if (c === undefined) return refuse('notFound');
  if (!isHolding(c)) return refuse('notAHolding');
  if (c.holding.buyout?.toId !== playerId) return refuse('notFound');
  if (how !== 'buy' && how !== 'sell') return refuse('notAllowed');
  // If it is the other who has not the money any more, it is `buyerShort`.
  return carryOutBuyout(w, c, how) ? OK : refuse(how === 'buy' ? 'insufficientCash' : 'buyerShort');
}

/** Somebody who is played dies, or retires: the prices they have named, or that wait for their answer, are no more, and whoever comes after them hears of it with all the rest that is closed (`closeAffairs`, succession.ts). How many they were. */
export function closeBuyoutsOf(w: World, personId: Id): number {
  const theirs = holdingsById(w).filter(({ holding: { buyout } }) => buyout?.byId === personId || buyout?.toId === personId);
  for (const { holding } of theirs) holding.buyout = null;
  return theirs.length;
}

/** Why the price named stands no more: one of the two has no shares or is dead, somebody decides again, or it has waited too long; null if it stands. */
function whyGone(w: World, c: HoldingCompany): 'left' | 'agreed' | 'late' | null {
  const { byId, toId, until } = c.holding.buyout!;
  // Of who is played, on the day they die it is closed with all the rest that is theirs (`closeBuyoutsOf`).
  if (![byId, toId].every((id) => (c.shares[id] ?? 0) > 0 && (id === w.playerId || (w.persons[id]?.deathDay ?? null) === null))) return 'left';
  return c.holding.blockedSince === null ? 'agreed' : w.day < until ? null : 'late';
}

/** After each command and each day: a price named by who has no more shares, or to them, is no more. */
export function tidyPartners(w: World): void {
  for (const c of holdingsById(w)) {
    const why = c.holding.buyout === null ? null : whyGone(w, c);
    if (why !== null) drop(w, c, why);
  }
}

/** The day on which whoever is run by the game answers a price: some days after it was named, and before it is over. */
const answerDay = (w: World, c: HoldingCompany): Day => {
  const { openedDay, until, byId } = c.holding.buyout!;
  return openedDay + 1 + Math.floor((until - openedDay - 1) * hash01(w.seed, GROUP_DRAW, FOR_ANSWER, c.id, byId, openedDay));
};

/** Each day: whose holders disagree, and since when; and the prices that wait for an answer, from who is run by the game, or that have waited too long. */
export function stepPartnersDay(w: World): void {
  const all = holdingsById(w);
  for (const c of all) if (c.holding.blockedSince !== null || !hasMajority(c)) judge(w, c);
  const named = all.filter(({ holding }) => holding.buyout !== null);
  if (named.length === 0) return;
  tidyPartners(w);
  for (const c of named) {
    if (c.holding.buyout === null || c.holding.buyout.toId === w.playerId || w.day < answerDay(w, c)) continue;
    const { buyout } = c.holding, how = answerFor(w, c), sold = c.shares[how === 'buy' ? buyout.byId : buyout.toId] ?? 0;
    // If it is who named it that has not the money any more, it is as if they had never been answered.
    if (how !== 'buy' && how !== 'sell') drop(w, c, how);
    else if (carryOutBuyout(w, c, how)) tellBuyout(w, c, buyout, how === 'buy' ? 'bought' : 'sold', sold);
    else drop(w, c, buyout.byId === w.playerId ? 'youShort' : 'left');
  }
}

/** Relatives and others in the holding with the player, and the price between two who disagree. */
export function carryOutPartner(w: World, playerId: Id, cmd: PartnerCommand): CommandResult {
  switch (cmd.c) {
    case 'askToJoin':
      return askToJoin(w, playerId, cmd);
    case 'offerBuyout':
      return offerBuyout(w, playerId, cmd.holdingId, cmd.pricePerShare);
    case 'answerBuyout':
      return answerBuyout(w, playerId, cmd.holdingId, cmd.how);
  }
}

// ---- Each quarter

/** For how long two who disagree wait before one of them names a price; and, of who is run by the game, for how long after the last one. */
const QUARREL_DAYS = 90, OTHERS_EVERY_DAYS = 365;

/** Each quarter: dividends that go up a level; who has waited too long for one asks for another leader; and of two who disagree one, run by the game, names a price, or asks to divide all of it. */
export function stepHoldingsQuarter(w: World): void {
  stepHoldingDividends(w);
  for (const c of holdingsById(w)) {
    resent(w, c);
    askForAnother(w, c);
    const { blockedSince } = c.holding;
    if (blockedSince === null || w.day - blockedSince < QUARREL_DAYS) continue;
    const byId = largestOf(w, c);
    const toId = byId === null ? null : otherHalf(w, c, byId);
    if (byId === null || toId === null) continue;
    // Whoever names a price for what they know little of gives the other the choice of the better side: they would rather have each their part of it.
    if (!knowsWell(w, byId, c)) {
      proposeChange(w, byId, newDissolution(c.id, byId));
      continue;
    }
    // The player may every few months; whoever is run by the game gives them time.
    if (c.holding.lastBuyout !== null && w.day - c.holding.lastBuyout < OTHERS_EVERY_DAYS) continue;
    const price = Math.floor(throughBy(w, byId, c));
    if (namingBlock(w, c, byId, toId, price) === null) name(w, c, byId, toId, price);
  }
}

/** Whether what they can tell of it is as little apart as a fair price may be. */
function knowsWell(w: World, holderId: Id, c: Company): boolean {
  const { low, high } = throughEstimate(w, holderId, c);
  return low > 0 && high <= low * (1 + 2 * FAIR_WITHIN);
}

/** Who has most of a holding of those run by the game: a person or a fund. */
function largestOf(w: World, c: Company): Id | null {
  let best: Id | null = null;
  for (const key in c.shares) {
    const id = Number(key);
    if (id === PUBLIC || id === w.playerId || isHoldingId(id)) continue;
    if (best === null || c.shares[id]! > c.shares[best]!) best = id;
  }
  return best;
}

/** Whoever has at least so much of a company may put something to the vote, as for any motion of a holder (proposals.ts). */
const LEAST_TO_ASK = 0.1;

function askForAnother(w: World, c: HoldingCompany): void {
  const asks = Object.keys(c.shares).map(Number)
    .filter((id) => id !== PUBLIC && id !== w.playerId && !isHoldingId(id) && stake(w, c.id, id) >= LEAST_TO_ASK && isFedUp(w, c, id) && id !== c.ceoId)
    .sort((a, b) => c.shares[b]! - c.shares[a]! || a - b)[0];
  if (asks === undefined || pendingMotions(w, c.id).some(({ kind, status }) => kind === 'replaceCeo' && status !== 'rejected') || rejectedLately(w, c.id, 'replaceCeo')) return;
  openMotion(w, c.id, 'replaceCeo', asks);
}

// ---- The market

/** The companies that work under a holding, at whatever level, each once. */
function worksUnder(w: World, id: Id, seen = new Set<Id>()): Set<Id> {
  for (const one of companiesOf(w, id)) {
    if (seen.has(one)) continue;
    if (isHoldingId(one)) worksUnder(w, one, seen);
    else seen.add(one);
  }
  return seen;
}

/** The listed holdings of the longest line from there, up or down, itself apart. */
function listedOn(w: World, c: Company, next: (c: Company) => Id[], known = new Map<Id, Company[]>()): Company[] {
  // Each once, however many ways there are to it.
  const before = known.get(c.id);
  if (before !== undefined) return before;
  const line = next(c).map((id) => companyOf(w, id)).filter(isHolding).map((one) => [...(one.listed ? [one] : []), ...listedOn(w, one, next, known)])
    .reduce((most, one) => (one.length > most.length ? one : most), []);
  known.set(c.id, line);
  return line;
}

/** Why the holding may not be listed today; null if it may. */
export function mayList(w: World, c: Company): ListBlock | null {
  const { years, companies, least, inLine, yearsApart } = w.pack.params.holding.listing;
  if (yearsBetween(c.foundedDay, w.day) < years) return 'tooYoung';
  if (worksUnder(w, c.id).size < companies) return 'tooFewCompanies';
  if (publicWorth(w, c) < least) return 'tooSmall';
  const inThisLine = [...listedOn(w, c, (one) => companiesOf(w, one.id)), ...listedOn(w, c, (one) => Object.keys(one.shares).map(Number).filter(isHoldingId))];
  if (inThisLine.length >= inLine) return 'tooManyListed';
  return inThisLine.some(({ holding }) => yearsBetween(holding!.listedOn!, w.day) < yearsApart) ? 'listedLately' : null;
}

/** For how many days the market goes on thinking the same of a holding, more or less. */
const VIEW_DAYS = 500;

/** How the market looks at a holding, -1..1: it goes slowly from one opinion to the next. */
function viewOf(w: World, c: Company): number {
  const at = w.day / VIEW_DAYS, from = Math.floor(at);
  const node = (n: number) => 2 * hash01(w.seed, GROUP_DRAW, FOR_VIEW, c.id, n) - 1;
  const smooth = (at - from) ** 2 * (3 - 2 * (at - from));
  return node(from) + (node(from + 1) - node(from)) * smooth;
}

/** By how many of the steps of that opinion (`stockMarket.view.sd`) the price goes up or down with it: so few that it does not pay to wait for the one and for the other. */
const VIEW_SWING = 1;

/**
 * Each day, after the prices of the companies that work: that of each listed holding goes towards what it goes for, what is under it less the discount, a little more or less by the
 * mood of the market about it; and never above what is under it, for whoever saw it cheaper than its parts would buy those.
 */
export function stepHoldingPricesDay(w: World): void {
  const { mna: { priceDailyVol }, stockMarket: { halfLifeDays, view } } = w.pack.params.model;
  const pull = Math.LN2 / halfLifeDays;
  for (const c of holdingsById(w)) {
    if (!c.listed || c.price === null || c.sharesOutstanding === 0) continue;
    const u = (n: number) => hash01(w.seed, GROUP_DRAW, FOR_PRICE, w.day, c.id, n);
    const through = throughValue(w, c.id, (one) => marketValue(w, one)) / c.sharesOutstanding;
    const aim = Math.max(1, through * (1 - discountOf(w, c)) * Math.exp(VIEW_SWING * view.sd * viewOf(w, c)));
    const swing = Math.sqrt(-2 * Math.log(1 - u(0))) * Math.cos(2 * Math.PI * u(1));
    const price = Math.floor(c.price * Math.exp(pull * Math.log(aim / c.price) + priceDailyVol * swing) + u(2));
    c.price = Math.max(1, Math.min(price, Math.floor(through)));
  }
}
