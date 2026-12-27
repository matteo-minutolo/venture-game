/**
 * The player's books: what their shares cost, gains, losses and taxes. The
 * modules that sell shares to the player or pay them call in here, so that
 * player.ts can build on those modules without a cycle.
 */
import { note, tiltOf } from './bonds';
import { founderLock, foundedOf, notePaid } from './founded';
import { companiesOf, returnShares, stake, transferShares } from './captable';
import { isHoldingId } from './holdingIds';
import { discountOf, mayDissolveAlone, moneyPart } from './holdings';
import { meet, meetThoseOf } from './careers';
import { onProceeds } from './books';
import { takeWithCost } from './gifts';
import { isByIdea, noteBuyer } from './ideaWorth';
import { balance, transfer } from './ledger';
import { addNews } from './news';
import { isInOwnHands, onRealisedGain } from './success';
import { leverOf } from './traits';
import { WORLD } from './types';
import { addWorkNews } from './workIds';
import type { Cents, Company, Day, ExecArea, Id, LeaveHow, LostWhy, News, NewsKind, PlayerState, PostRef, World } from './types';
import { cancelListing, sharesForSale } from './pending';
import { companyOf, mulDiv } from './util';

/** The state and id of the player, or null in a world without one. */
export function playerOf(w: World): { id: Id; state: PlayerState } | null {
  return w.playerId === null || w.player === null ? null : { id: w.playerId, state: w.player };
}

/** The tax on that amount, rounded to the nearest cent. */
export function taxOn(w: World, taxable: Cents): Cents {
  const millionths = Math.round(w.pack.params.taxRate * 1_000_000);
  const { quotient, remainder } = mulDiv(taxable, millionths, 1_000_000);
  return quotient + (remainder >= 500_000 ? 1 : 0);
}

/** Takes the tax on an amount the player has just earned, and returns it. */
export function payTax(w: World, taxable: Cents): Cents {
  const player = playerOf(w)!;
  const tax = taxOn(w, taxable);
  transfer(w, player.id, WORLD, tax, 'tax');
  player.state.taxPaidTotal += tax;
  return tax;
}

/** Adds what the player paid for shares to their cost; does nothing for any other holder. */
export function onPlayerPurchase(w: World, holderId: Id, companyId: Id, paid: Cents): void {
  const player = playerOf(w);
  if (player?.id !== holderId || paid === 0) return;
  player.state.everHeld[companyId] ??= w.day;
  meetThoseOf(w, companyOf(w, companyId));
  const { costBasis, costDay } = player.state;
  const before = costBasis[companyId] ?? 0;
  const since = costDay[companyId];
  // The day moves towards today by the part of the money that is spent today.
  if (before === 0) costDay[companyId] = w.day;
  else if (since !== undefined) costDay[companyId] = since + Math.round(((w.day - since) * paid) / (before + paid));
  costBasis[companyId] = before + paid;
}

/** Notes that the company has given the player shares with a post: they have cost nothing, and are taxed whole once sold. */
export function onPlayerGrant(w: World, holderId: Id, companyId: Id): void {
  const player = playerOf(w);
  if (player?.id === holderId) player.state.everHeld[companyId] ??= w.day;
}

/** The shares the company has given the player with a post and they still have, oldest first; empty in a world without a player. */
const givenTo = (w: World, c: Company): Company['grants'] => (w.playerId === null ? [] : c.grants.filter(({ to }) => to === w.playerId));

const inAll = (grants: Company['grants']) => grants.reduce((sum, { shares }) => sum + shares, 0);

/** Of those shares, the ones that are not wholly theirs yet: given less than `jobs.earlyLeaveDays` ago, by a company that is still private. */
export function unvested(w: World, c: Company): Company['grants'] {
  return c.listed ? [] : givenTo(w, c).filter(({ day }) => w.day - day < w.pack.params.jobs.earlyLeaveDays);
}

/**
 * The part of what somebody thinks shares go for that they pay the player, `usual` for anybody: what they keep for themself is as little as half for who
 * thinks well of the player, and up to half as much again for who does not. Never more than they think the shares go for.
 */
export const buyersPart = (w: World, player: Id, buyerId: Id, usual: number): number =>
  1 - Math.max(0, 1 - usual) * (1 - w.pack.params.bonds.moves.premium * tiltOf(w, buyerId, player));

/**
 * The shares of the company that the player may not sell or offer yet, because they founded it, which holds for all
 * of theirs, or because they came with a post, also if they have lost it since; and the first day on which all of them are free; null if there are none. They
 * follow those of everybody when the whole company is sold, or listed.
 */
export function lockedShares(w: World, c: Company): { why: 'post' | 'founder'; shares: number; until: Day } | null {
  const grants = unvested(w, c);
  const held = c.shares[w.playerId!] ?? 0;
  const given = Math.min(inAll(grants), held);
  const until = Math.max(...grants.map(({ day }) => day)) + w.pack.params.jobs.earlyLeaveDays;
  const lock = founderLock(w, c);
  if (lock !== null && held > 0) return { why: 'founder', shares: held, until: Math.max(lock.until, until) };
  return given === 0 ? null : { why: 'post', shares: given, until };
}

/** Why the player, or the holding whose shares they are, may not sell or offer that many shares of a private company today, whatever its price; null if they may. */
export function saleBlock(w: World, c: Company, shares: number, sellerId: Id = w.playerId!): 'insufficientShares' | 'sharesLocked' | null {
  // Those of a holding came with no post, and it has founded nothing.
  if (sellerId !== w.playerId) return shares > (c.shares[sellerId] ?? 0) - sharesForSale(w, c.id, sellerId) ? 'insufficientShares' : null;
  // Shares up for sale are promised to whoever takes them at that price.
  // Nor are those of a company of theirs that they have promised to who leads it.
  const theirs = (c.shares[w.playerId!] ?? 0) - sharesForSale(w, c.id) - (foundedOf(w, c.id)?.lead?.sharesDue ?? 0);
  if (shares > theirs) return 'insufficientShares';
  return shares > theirs - (lockedShares(w, c)?.shares ?? 0) ? 'sharesLocked' : null;
}

/**
 * The player gives back shares they had been given with a post. They had cost nothing: what was paid for
 * the others stays their cost, and is lost only if none are left.
 */
export function giveBackShares(w: World, companyId: Id, shares: number): void {
  const { id } = playerOf(w)!;
  const held = companyOf(w, companyId).shares[id] ?? 0;
  if (shares === held) realise(w, companyId, shares, 0);
  returnShares(w, companyId, id, shares);
  withdrawListings(w, companyId, held - shares);
}

/** Withdraws the latest listings of shares of the company that the player no longer has. */
function withdrawListings(w: World, companyId: Id, held: number): void {
  for (const listing of Object.values(playerOf(w)!.state.listings).reverse()) {
    if (sharesForSale(w, companyId) <= held) return;
    if (listing.companyId === companyId && listing.via === undefined) cancelListing(w, listing, 'withdrawn');
  }
}

/**
 * The player gives shares of a company they founded to who works there. It is no sale and no loss: what they had cost
 * stays the cost of those the player keeps.
 */
export function giveAway(w: World, companyId: Id, to: Id, shares: number): void {
  const { id, state } = playerOf(w)!;
  const left = companyOf(w, companyId).shares[id]! - shares;
  transferShares(w, companyId, id, to, shares);
  note(w, to, id, 'gaveShares', companyId);
  if (left === 0) {
    delete state.costBasis[companyId];
    delete state.costDay[companyId];
    delete state.received[companyId];
  }
  withdrawListings(w, companyId, left);
}

/** How many shares of the company are wholly the player's: all but those that may still have to be given back. Those promised to who leads it are theirs until they are given. */
export const whollyTheirs = (w: World, c: Company): number => Math.max(0, (c.shares[w.playerId!] ?? 0) - inAll(unvested(w, c)));

/** How many of them may go to somebody by right, sale or no sale: not those they have promised. */
export const mayHandOver = (w: World, c: Company): number => Math.max(0, whollyTheirs(w, c) - (foundedOf(w, c.id)?.lead?.sharesDue ?? 0));

/**
 * That many shares go to somebody by right, and nobody pays for them: no gain, no tax and no loss. What they had cost goes with them, so that those the player
 * keeps are taxed one day as much as they would have been.
 */
export function handOver(w: World, companyId: Id, to: Id, shares: number): void {
  const { id, state } = playerOf(w)!;
  const c = companyOf(w, companyId);
  const held = c.shares[id] ?? 0;
  if (shares > mayHandOver(w, c)) throw new Error(`the player may not hand over ${shares} shares of company ${companyId}`);
  if (shares === 0) return;
  // As when they sell: those that came with a post go last.
  forgetGiven(w, c, Math.max(0, shares - Math.max(0, held - inAll(givenTo(w, c)))));
  // Whoever has them pays, the day they sell, what the player would have (R227).
  takeWithCost(w, to, companyId, shares, mulDiv(state.costBasis[companyId] ?? 0, shares, held).quotient);
  if (shares === held) {
    delete state.costBasis[companyId];
    delete state.costDay[companyId];
    delete state.received[companyId];
  } else if (state.costBasis[companyId] !== undefined) state.costBasis[companyId] -= mulDiv(state.costBasis[companyId], shares, held).quotient;
  transferShares(w, companyId, id, to, shares);
  withdrawListings(w, companyId, held - shares);
}

/** Which post some news is about; the area only for an executive. */
export const postData = ({ kind, area }: { kind: PostRef['kind']; area: ExecArea | null }): News['data'] =>
  (area === null ? { kind } : { kind, area });

/** Tells the player something of their working life: it takes nothing from the world (see workIds.ts). */
export function tellOfWork(w: World, kind: NewsKind, companyId: Id, data: News['data']): void {
  addWorkNews(w, { kind, companyId, personId: w.playerId, data }, true);
}

/**
 * Notes in the log that the player has a post no more. Also when it is they who leave it (`how` is then
 * `resigned`): the log is what tells for how long the company will not have them back (see jobs.ts). `why`: for who was let go.
 */
export function reportPostLost(
  w: World, c: Company, post: { kind: PostRef['kind']; area: ExecArea | null }, how: LeaveHow, why?: LostWhy,
): void {
  tellOfWork(w, 'postLost', c.id, { ...postData(post), how, ...(why !== undefined && { why }) });
}

/** That many of the shares that came with a post are the player's no more. */
function forgetGiven(w: World, c: Company, shares: number): void {
  if (shares === 0) return;
  let left = shares;
  c.grants = c.grants.flatMap((grant) => {
    if (grant.to !== w.playerId || left === 0) return [grant];
    const gone = Math.min(left, grant.shares);
    left -= gone;
    return gone === grant.shares ? [] : [{ ...grant, shares: grant.shares - gone }];
  });
}

/**
 * Settles shares of the player that are about to leave them, already paid for:
 * their part of the cost goes, a loss is carried forward, and a gain is taxed
 * once past losses are used up. The part of the cost is rounded down. `buyerId` is null
 * if nobody bought them.
 */
export function realise(w: World, companyId: Id, sharesSold: number, proceeds: Cents, buyerId: Id | null = null): void {
  const player = playerOf(w);
  if (player === null) return;
  const { state } = player;
  const held = companyOf(w, companyId).shares[player.id] ?? 0;
  if (sharesSold > held) throw new Error(`the player has ${held} shares, not ${sharesSold}`);
  if (sharesSold === 0) return;

  const basis = state.costBasis[companyId] ?? 0;
  const cost = mulDiv(basis, sharesSold, held).quotient;
  const since = state.costDay[companyId];
  // Those they have bought go first, and those that came with a post after them, oldest first.
  const company = companyOf(w, companyId);
  const bought = Math.max(0, held - inAll(givenTo(w, company)));
  const boughtSold = Math.min(sharesSold, bought);
  if (buyerId !== null && boughtSold > 0) {
    // It takes money put in to succeed as an investor: what was given counts for nothing.
    onRealisedGain(w, {
      personId: player.id, companyId, buyerId,
      cost: mulDiv(basis, boughtSold, bought).quotient, proceeds: mulDiv(proceeds, boughtSold, sharesSold).quotient,
      heldDays: since === undefined ? null : w.day - since,
    });
  }
  forgetGiven(w, company, sharesSold - boughtSold);
  if (sharesSold === held) {
    delete state.costBasis[companyId];
    delete state.costDay[companyId];
    delete state.received[companyId];
  } else state.costBasis[companyId] = basis - cost;

  const gain = proceeds - cost;
  if (gain <= 0) {
    state.lossCarry -= gain;
    return;
  }
  const offset = Math.min(gain, state.lossCarry);
  state.lossCarry -= offset;
  payTax(w, gain - offset);
}

/**
 * To be called when the player has been paid for shares, before the shares leave
 * them, or has received a dividend (`sharesSold` is then 0): takes the tax. `buyerId`
 * is who bought them; null for what nobody buys.
 */
export function onPlayerProceeds(
  w: World,
  companyId: Id,
  kind: 'sale' | 'acquisition' | 'liquidation' | 'dividend',
  amount: Cents,
  sharesSold: number,
  buyerId: Id | null = null,
): void {
  if (playerOf(w) === null) return;
  if (kind === 'dividend') reportDividend(w, companyId, amount, payTax(w, amount));
  else realise(w, companyId, sharesSold, amount, buyerId);
}

/** Notes what the player has had from the company, and what was taken of it. `forced`: a holding of theirs has paid because they were short. */
export function reportDividend(w: World, companyId: Id, gross: Cents, tax: Cents, more: { forced?: 1 } = {}): void {
  const { received } = playerOf(w)!.state;
  const before = received[companyId] ?? { net: 0, tax: 0 };
  received[companyId] = { net: before.net + gross - tax, tax: before.tax + tax };
  const data = { gross, tax, net: gross - tax, ...more };
  addNews(w, { kind: 'playerDividend', companyId, personId: null, data }, true);
}

/**
 * Whether the player may sell that holder shares of the company: not of one valued for its idea to who is in their own hands, a
 * relative or a company of theirs, or the money that others have put in the one would be paid for the other.
 */
export const maySellTo = (w: World, c: Company, buyerId: Id): boolean =>
  !isByIdea(w, c) || !isInOwnHands(w, w.playerId!, buyerId);

/** The part of what is left to agree on in a deal that goes to the player: by how well they bargain, and by how long they are ready to wait. */
export const dealsOf = (w: World, playerId: Id, companyId: Id): number =>
  leverOf(w, playerId, 'bargain', companyId, true) + leverOf(w, playerId, 'patience', companyId, true);

/** Moves private shares of the player, or of a holding for which they decide, to a buyer who has the cash, and to whom they may sell (`maySellTo`). */
export function sellPrivate(
  w: World,
  companyId: Id,
  buyerId: Id,
  shares: number,
  pricePerShare: Cents,
  sellerId: Id = w.playerId!,
): void {
  const c = companyOf(w, companyId);
  if (!maySellTo(w, c, buyerId)) throw new Error(`the player may not sell shares of company ${companyId} to ${buyerId}`);
  const amount = shares * pricePerShare;
  noteBuyer(w, c, buyerId, amount);
  meet(w, buyerId);
  transfer(w, buyerId, sellerId, amount, 'purchase');
  if (sellerId === w.playerId) onPlayerProceeds(w, companyId, 'sale', amount, shares, buyerId);
  else onProceeds(w, sellerId, companyId, 'sale', amount, shares, buyerId);
  transferShares(w, companyId, sellerId, buyerId, shares);
  notePaid(w, companyId, buyerId, shares, amount);
}

/** Cash in escrow for the player's buy offers, and for those of their holdings. */
export function openOffersTotal(w: World): Cents {
  return Object.values(w.player?.offers ?? {}).reduce(
    (sum, o) => sum + o.shares * o.pricePerShare, 0,
  );
}

/**
 * How much of a cent that a holding has set aside is the player's: their part of it, by whatever way, for as much as the shares they have themself go for. So their wealth is the same before an offer of the
 * holding, while it waits and once it is taken back. `isWhole`: with nothing taken off for being in a holding, as between two who separate.
 */
function partSetAside(w: World, playerId: Id, holdingId: Id, isWhole: boolean): number {
  return companiesOf(w, playerId).filter(isHoldingId).reduce((sum, id) => {
    const c = companyOf(w, id), theirs = stake(w, id, playerId) * (id === holdingId ? 1 : moneyPart(w, id, holdingId));
    return sum + (isWhole || mayDissolveAlone(w, playerId, c) ? theirs : theirs * (1 - discountOf(w, c)));
  }, 0);
}

/** The player's money waiting in escrow, which is still theirs: what they have offered or promised themself, and of what a holding has offered their part alone (R240). */
export function playerEscrow(w: World, { isWhole = false }: { isWhole?: boolean } = {}): Cents {
  const player = playerOf(w);
  if (player === null) return 0;
  return w.roundIds
    .map((id) => w.rounds[id]!)
    .filter((r) => r.status === 'open')
    .reduce((sum, r) => sum + (r.commitments[player.id] ?? 0), Object.values(player.state.offers).reduce((sum, { shares, pricePerShare, via }) => (
      sum + (via === undefined ? shares * pricePerShare : Math.round(shares * pricePerShare * partSetAside(w, player.id, via, isWhole)))), 0));
}

/** How far below zero the player's cash is. */
export function playerShortfall(w: World): Cents {
  const player = playerOf(w);
  return player === null ? 0 : Math.max(0, -balance(w, player.id));
}
