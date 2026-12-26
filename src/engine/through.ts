/**
 * Acting through a holding: whose cash, shares, books and limits a command of the player uses. The trades are those of the player (player.ts, bids.ts), at the same prices and
 * within the same limits. Where the holding has others in it they agree first to whatever is a large part of it, and to every deal with who decides for it.
 */
import { acceptBid } from './bids';
import { isTheirs } from './blocs';
import { syncBoard } from './board';
import { booksOf, onProceeds, onPurchase } from './books';
import { transferShares } from './captable';
import { isDecidingExit, openMotion, pendingMotions } from './governance';
import { isHoldingId } from './holdingIds';
import { isHolding, mayOwn, throughValue } from './holdings';
import { isByIdea } from './ideaWorth';
import { mayTrade } from './inside';
import { estimate } from './knowledge';
import { balance, transfer } from './ledger';
import { addNews } from './news';
import { cancelSubscriptionTo, listForSale, offerBuyPrivate, subscribeRound, tradeOnMarket } from './player';
import type { Actor } from './player';
import { playerOf, saleBlock } from './playerBooks';
import { proposeMotion, voteOnMotion } from './proposals';
import { chargeBlock, isAllTheirs, publicWorth, spareOf, TERMS_SLACK } from './reshape';
import { isRaising } from './rounds';
import { isInOwnHands } from './success';
import { PUBLIC, WORLD } from './types';
import type { Cents, Command, CommandResult, Company, ErrorCode, Id, Motion, RelatedDeal, World } from './types';
import { companyOf } from './util';

/** The commands that may be done through a holding: those with a `via`, but for `contribute`, which reshape.ts answers. */
export const THROUGH = ['subscribeRound', 'cancelSubscription', 'tradeListed', 'offerBuyPrivate', 'listForSale', 'acceptBid', 'castVote', 'proposeMotion'] as const;
export type ThroughCommand = Extract<Command, { c: (typeof THROUGH)[number] }>;
/** Those with which it buys or sells. */
type Trade = Exclude<ThroughCommand, { c: 'cancelSubscription' | 'castVote' | 'proposeMotion' }>;

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** Whether the player has asked for it to be done through a holding. */
export const isThrough = (cmd: Command): cmd is ThroughCommand & { via: Id } => 'via' in cmd && cmd.via !== undefined && (THROUGH as readonly string[]).includes(cmd.c);

/**
 * Does it with the cash, the shares and the books of the holding, under the limits that the player has themself (`voiceOf`), and with the yes of the others in it for what is a
 * large part of it (`holding.boardPart`). It votes as the player does: what they have and what their holdings have is one vote.
 */
export function carryOutThrough(w: World, playerId: Id, cmd: ThroughCommand & { via: Id }): CommandResult {
  const block = chargeBlock(w, playerId, cmd.via);
  if (block !== null) return refuse(block);
  const actor: Actor = { id: playerId, state: playerOf(w)!.state, holder: cmd.via };
  switch (cmd.c) {
    case 'cancelSubscription':
      return cancelSubscriptionTo(w, actor, cmd.roundId);
    case 'castVote':
      return voteOnMotion(w, playerId, cmd.motionId, cmd.vote);
    case 'proposeMotion':
      return proposeMotion(w, playerId, cmd.companyId, cmd.kind, cmd.personId);
    default:
      return trade(w, actor, cmd);
  }
}

/** Beyond how much, bought or sold at once, the others in the holding must agree. */
export const asksFrom = (w: World, c: Company): Cents => Math.floor(w.pack.params.holding.boardPart * publicWorth(w, c));

/** Buys or sells, or asks the others first where they must agree: only for what could be done today. */
function trade(w: World, actor: Actor, cmd: Trade): CommandResult {
  const { id: playerId, holder } = actor;
  // Between holdings of theirs, or with one of these, there are other rules (`dealWithin`).
  if (cmd.c === 'offerBuyPrivate' && isWithin(w, playerId, cmd.sellerId, holder)) return perform(w, actor, cmd);
  // Nor does it pay a relative more than what everybody finds fair: that would be a way to take its money out without the tax there is on it.
  if (cmd.c === 'offerBuyPrivate' && isTheirSide(w, playerId, cmd.sellerId) && w.companies[cmd.companyId] !== undefined && !isFair(w, w.companies[cmd.companyId]!, cmd.pricePerShare)) return refuse('unfairPrice');
  if (isAllTheirs(w, playerId, holder)) return perform(w, actor, cmd);
  const could = perform(w, { ...actor, asks: true }, cmd);
  if (!could.ok) return could;
  const deal = dealOf(w, holder, cmd);
  const other = deal.fromId === holder ? deal.toId : deal.fromId;
  if (deal.shares * deal.pricePerShare <= asksFrom(w, companyOf(w, holder)) && !isTheirSide(w, playerId, other)) return perform(w, actor, cmd);
  if (isAsking(w, holder)) return refuse('alreadyOpen');
  openMotion(w, holder, 'related', playerId, { ...deal });
  return OK;
}

function perform(w: World, actor: Actor, cmd: Trade): CommandResult {
  switch (cmd.c) {
    case 'subscribeRound':
      return subscribeRound(w, actor, cmd.roundId, cmd.amount, cmd.wantsSeat === true);
    case 'tradeListed':
      return tradeOnMarket(w, actor, cmd.companyId, cmd.side, cmd.shares);
    case 'offerBuyPrivate':
      return offerBuyPrivate(w, actor, cmd);
    case 'listForSale':
      return listForSale(w, actor, cmd);
    case 'acceptBid': {
      const error = acceptBid(w, actor, cmd.bidId, cmd.shares);
      return error === null ? OK : refuse(error);
    }
  }
}

/** Whether the holding is asking its holders already for a deal, or a change of the group: one at a time, or each would be judged on what the other changes. */
const isAsking = (w: World, holdingId: Id): boolean =>
  pendingMotions(w, holdingId).some(({ kind, status }) => (kind === 'related' || kind === 'reshape') && status !== 'rejected');

/** Whether whoever is on the other side of a deal is on the player's: a relative, a company or a fund in their hands. Nobody is, of the public, or of who is still to come. */
const isTheirSide = (w: World, playerId: Id, otherId: Id): boolean => otherId !== WORLD && otherId !== PUBLIC && isInOwnHands(w, playerId, otherId);

/** What a trade comes to, as those who vote on it are shown: `how` and what follows are for whoever carries it out. */
function dealOf(w: World, holder: Id, cmd: Trade): RelatedDeal {
  const how = THROUGH.indexOf(cmd.c);
  switch (cmd.c) {
    case 'subscribeRound': {
      const { companyId, pricePerShare } = w.rounds[cmd.roundId]!;
      const shares = Math.max(1, Math.floor(cmd.amount / pricePerShare));
      return { companyId, fromId: companyId, toId: holder, shares, pricePerShare, how, amount: cmd.amount, seat: cmd.wantsSeat === true ? 1 : 0, refId: cmd.roundId };
    }
    case 'tradeListed': {
      const [fromId, toId] = cmd.side === 'buy' ? [PUBLIC, holder] : [holder, PUBLIC];
      return { companyId: cmd.companyId, fromId, toId, shares: cmd.shares, pricePerShare: companyOf(w, cmd.companyId).price!, how };
    }
    case 'offerBuyPrivate':
      return { companyId: cmd.companyId, fromId: cmd.sellerId, toId: holder, shares: cmd.shares, pricePerShare: cmd.pricePerShare, how };
    case 'listForSale':
      return { companyId: cmd.companyId, fromId: holder, toId: 0, shares: cmd.shares, pricePerShare: cmd.pricePerShare, how };
    case 'acceptBid': {
      const { companyId, buyerId, pricePerShare } = w.player!.bids[cmd.bidId]!;
      return { companyId, fromId: holder, toId: buyerId, shares: cmd.shares, pricePerShare, how, refId: cmd.bidId };
    }
  }
}

/** The command that such a deal was; null if it is none, or if the market asks by now more than was agreed to, or gives less. */
function tradeOf(w: World, holder: Id, { companyId, fromId, shares, pricePerShare, how = -1, amount = 0, seat = 0, refId = 0 }: RelatedDeal): Trade | null {
  switch (THROUGH[how]) {
    case 'subscribeRound':
      return { c: 'subscribeRound', roundId: refId, amount, wantsSeat: seat === 1 };
    case 'tradeListed': {
      const price = w.companies[companyId]?.price ?? null, side = fromId === holder ? 'sell' : 'buy';
      const isWorse = price === null || (side === 'buy' ? price > pricePerShare * (1 + TERMS_SLACK) : price < pricePerShare * (1 - TERMS_SLACK));
      return isWorse ? null : { c: 'tradeListed', companyId, side, shares };
    }
    case 'offerBuyPrivate':
      return { c: 'offerBuyPrivate', companyId, sellerId: fromId, shares, pricePerShare };
    case 'listForSale':
      return { c: 'listForSale', companyId, shares, pricePerShare };
    case 'acceptBid':
      return { c: 'acceptBid', bidId: refId, shares };
    default:
      return null;
  }
}

/** Carries out a deal to which the others in the holding have agreed, if it can still be done and the player still decides for it; whether it was. */
export function settleThrough(w: World, m: Motion): boolean {
  const player = playerOf(w);
  const deal = m.payload as unknown as RelatedDeal;
  if (player === null || player.state.gameOver || m.proposerId !== player.id) return false;
  if (isWithin(w, player.id, deal.fromId, deal.toId)) return dealWithin(w, player.id, { ...deal, agreed: (deal.agreed ?? 0) | bitOf(deal, m.companyId) }).ok;
  if (!isTheirs(w, player.id, m.companyId)) return false;
  const cmd = tradeOf(w, m.companyId, deal);
  return cmd !== null && perform(w, { id: player.id, state: player.state, holder: m.companyId }, cmd).ok;
}

/** Whether both sides of a deal are the player's: themself or a holding for which they decide. */
export function isWithin(w: World, playerId: Id, fromId: Id, toId: Id): boolean {
  const isMine = (id: Id) => id === playerId || (isHoldingId(id) && isTheirs(w, playerId, id));
  return (isHoldingId(fromId) || isHoldingId(toId)) && isMine(fromId) && isMine(toId);
}

const bitOf = ({ fromId }: RelatedDeal, holdingId: Id): number => (holdingId === fromId ? 1 : 2);

/** What the whole company may be worth for all that anybody can tell: a holding what there is under it, valued so. */
function publicBand(w: World, c: Company): { low: number; high: number } {
  if (!isHolding(c)) return estimate(w, WORLD, c, 'valuation');
  const [low, high] = (['low', 'high'] as const).map((end) => throughValue(w, c.id, (one) => estimate(w, WORLD, one, 'valuation')[end])) as [number, number];
  return { low, high };
}

/** Whether that is a price for a share of the company that anybody could find right, to the cent of a share. */
function isFair(w: World, c: Company, pricePerShare: Cents): boolean {
  const { low, high } = publicBand(w, c), whole = pricePerShare * c.sharesOutstanding;
  return whole >= low - c.sharesOutstanding && whole <= high + c.sharesOutstanding;
}

/** Why the player may not have shares of a private company go from one of their hands to another for that price today; null if they may. */
function withinBlock(w: World, playerId: Id, { companyId, fromId, toId, shares, pricePerShare }: RelatedDeal, asked: Id[]): ErrorCode | null {
  if (!Number.isSafeInteger(shares) || shares < 1 || !Number.isSafeInteger(pricePerShare) || pricePerShare < 1 || !Number.isSafeInteger(shares * pricePerShare)) return 'invalidAmount';
  const c = w.companies[companyId];
  if (c === undefined) return 'notFound';
  if (fromId === toId || c.listed || isDecidingExit(w, companyId)) return 'notAllowed';
  if (isRaising(w, companyId)) return 'raising';
  const block = mayOwn(w, toId, companyId) ?? (isByIdea(w, c) ? 'stillAnIdea' : null) ?? saleBlock(w, c, shares, fromId);
  if (block !== null) return block;
  // Where others are in it, they would deal with them by what these do not know.
  if (asked.length > 0 && !mayTrade(w, playerId, c).ok) return 'insiderPeriod';
  if (!isFair(w, c, pricePerShare)) return 'unfairPrice';
  const payer = w.companies[toId];
  return shares * pricePerShare > (payer === undefined ? balance(w, toId) : spareOf(w, payer)) ? 'insufficientCash' : null;
}

/**
 * Shares go from the player to a holding of theirs, back, or from one of these to another, for cash and at a price within what everybody finds fair: a sale as any other, with its
 * tax. The others in either agree first (`related`), whatever its size.
 */
export function dealWithin(w: World, playerId: Id, deal: RelatedDeal): CommandResult {
  const { companyId, fromId, toId, shares, pricePerShare } = deal;
  const others = [fromId, toId].filter((id) => isHoldingId(id) && !isAllTheirs(w, playerId, id));
  const block = withinBlock(w, playerId, deal, others);
  if (block !== null) return refuse(block);
  const next = others.find((id) => ((deal.agreed ?? 0) & bitOf(deal, id)) === 0);
  if (next !== undefined) {
    if (isAsking(w, next)) return refuse('alreadyOpen');
    openMotion(w, next, 'related', playerId, { ...deal });
    return OK;
  }
  const amount = shares * pricePerShare;
  transfer(w, toId, fromId, amount, 'purchase');
  onPurchase(w, toId, companyId, amount);
  const books = booksOf(w, fromId), lossCarry = books?.lossCarry ?? 0;
  onProceeds(w, fromId, companyId, 'sale', amount, shares, toId);
  // A loss made with oneself is none: the shares are still theirs, and whoever has them now would pay less on what they gain.
  if (books !== null) books.lossCarry = Math.min(books.lossCarry, lossCarry);
  transferShares(w, companyId, fromId, toId, shares);
  syncBoard(w, companyOf(w, companyId));
  const data = { side: toId === playerId ? 'buy' : 'sell', shares, pricePerShare };
  addNews(w, { kind: 'playerTrade', companyId, personId: null, data }, true);
  return OK;
}
