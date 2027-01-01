/**
 * Acting through a holding: whose cash, shares, books and limits a command of the player uses. The trades are those of the player (player.ts, bids.ts), at the same prices and
 * within the same limits. Where the holding has others in it they agree first to whatever is a large part of it, and to every deal with who decides for it.
 */
import { acceptBid } from './bids';
import { isTheirs } from './blocs';
import { syncBoard } from './board';
import { booksOf, onProceeds, onPurchase } from './books';
import { transferShares } from './captable';
import { isBarred } from './dealDay';
import type { Bar } from './dealDay';
import { FAIR_WITHIN, isEvenPrice, publicWorth } from './fairPrice';
import { isDecidingExit, isSideOf, openMotion, pendingMotions } from './governance';
import { foundedOf } from './founded';
import { isHoldingId } from './holdingIds';
import { mayOwn } from './holdings';
import { isByIdea } from './ideaWorth';
import { balance, transfer } from './ledger';
import { addNews } from './news';
import { cancelSubscriptionTo, listForSale, offerBuyPrivate, subscribeRound, tradeOnMarket } from './player';
import type { Actor } from './player';
import { playerOf, saleBlock } from './playerBooks';
import { proposeMotion, voteOnMotion } from './proposals';
import { dealtLately, noteDealt } from './ownDeals';
import { chargeBlock, isAllTheirs, spareOf } from './reshape';
import { isRaising } from './rounds';
import { PUBLIC, WORLD } from './types';
import type { Cents, Command, CommandResult, Company, ErrorCode, Id, Motion, RelatedDeal, Round, World } from './types';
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

/** Whether the others in the holding are asked for any new share of that company, however few: it is one for which who decides for the holding decides too. */
export const asksForNew = (w: World, playerId: Id, holdingId: Id, companyId: Id): boolean => !isAllTheirs(w, playerId, holdingId) && isTheirSide(w, playerId, companyId);

/** Buys or sells, or asks the others first where they must agree: only for what could be done today. */
function trade(w: World, actor: Actor, cmd: Trade): CommandResult {
  const { id: playerId, holder } = actor;
  // Between holdings of theirs, or with one of these, there are other rules (`dealWithin`).
  if (cmd.c === 'offerBuyPrivate' && isWithin(w, playerId, cmd.sellerId, holder)) return perform(w, actor, cmd);
  const could = perform(w, { ...actor, asks: true }, cmd);
  if (!could.ok) return could;
  const deal = dealOf(w, holder, cmd);
  const other = deal.fromId === holder ? deal.toId : deal.fromId;
  if (hasDealtLately(w, playerId, holder, other, deal)) return refuse('dealtLately');
  if (!isEvenWith(w, playerId, other, deal)) return refuse('unfairPrice');
  if (isAllTheirs(w, playerId, holder)) return perform(w, actor, cmd);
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

/** Whether whoever is on the other side of a deal is on the player's: a relative, or a company or a fund that they or these decide for (`isSideOf`). Nobody is, of the public, or of who is still to come. */
const isTheirSide = (w: World, playerId: Id, otherId: Id): boolean => otherId !== WORLD && otherId !== PUBLIC && isSideOf(w, playerId, otherId);

/**
 * Why the player, or a holding of theirs (`holderId`), may not buy new shares of a company for which they decide too, at the price of that round; null if they may. Within a group,
 * where others are in the one or in the other, new shares are sold as those there are: at the middle of what everybody can tell (R211). Not of a company the player founded: of that
 * they may buy as much as they like at the price of its round, themself or through a holding, and who shares the holding with them votes on it.
 */
export function newSharesBlock(w: World, playerId: Id, holderId: Id, { companyId, pricePerShare }: Round): 'unfairPrice' | null {
  const c = companyOf(w, companyId);
  if (!isHoldingId(holderId) && !isHoldingId(companyId)) return null;
  if (foundedOf(w, companyId) !== null || !isTheirSide(w, playerId, companyId) || isEvenPrice(w, c, pricePerShare)) return null;
  const isAlone = isAllTheirs(w, playerId, companyId) && (holderId === playerId || isAllTheirs(w, playerId, holderId));
  return isAlone ? null : 'unfairPrice';
}

/**
 * Whether the price is one for that side: to a relative it pays, and from one it takes, what everybody finds fair, or it would be a way to take its money out without the tax there
 * is on it. Of a listed company the market makes the price, and of new shares `newSharesBlock` answers.
 */
const isEvenWith = (w: World, playerId: Id, otherId: Id, deal: RelatedDeal): boolean => {
  const c = w.companies[deal.companyId];
  return c === undefined || !isHeldToEven(w, playerId, otherId, deal) || isEvenPrice(w, c, deal.pricePerShare);
};

/** Whether the rule for the price of a deal between a holding of theirs and that one holds for it. */
export const isHeldToEven = (w: World, playerId: Id, otherId: Id, { companyId, fromId }: Pick<RelatedDeal, 'companyId' | 'fromId'>): boolean =>
  w.companies[companyId]?.listed === false && fromId !== companyId && isTheirSide(w, playerId, otherId);

/** Whether, where there are others in the holding, a relative or a company of theirs would take back what went the other way lately, or bring it back: it is as if the player did. Not of new shares, nor on the market. */
const hasDealtLately = (w: World, playerId: Id, holder: Id, otherId: Id, { companyId, fromId }: RelatedDeal): boolean =>
  fromId !== companyId && w.companies[companyId]?.listed === false && isTheirSide(w, playerId, otherId) && !isAllTheirs(w, playerId, holder) && dealtLately(w, holder, companyId, fromId === holder ? 'out' : 'in');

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
      const isWorse = price === null || (side === 'buy' ? price > pricePerShare * (1 + FAIR_WITHIN) : price < pricePerShare * (1 - FAIR_WITHIN));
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

/** Who may keep a deal of a holding from being carried out today by what they know: the player, of the company it is about. Of new shares the round has its own rule. */
export const barOfDeal = (w: World, { companyId, how = -1 }: RelatedDeal): Bar | null =>
  (w.playerId === null || THROUGH[how] === 'subscribeRound' ? null : { people: [w.playerId], companies: [companyId] });

const errorOf = (result: CommandResult): ErrorCode | null => (result.ok ? null : result.error);

/** Carries out a deal to which the others in the holding have agreed, if it can still be done and the player still decides for it; null if it was, or why not. */
export function settleThrough(w: World, m: Motion): ErrorCode | null {
  const player = playerOf(w);
  const deal = m.payload as unknown as RelatedDeal;
  if (player === null || player.state.gameOver || m.proposerId !== player.id) return 'notAllowed';
  if (isWithin(w, player.id, deal.fromId, deal.toId)) return errorOf(dealWithin(w, player.id, { ...deal, agreed: (deal.agreed ?? 0) | bitOf(deal, m.companyId) }));
  if (!isTheirs(w, player.id, m.companyId)) return 'notInCharge';
  // First of all, for the price of a day on which it may not be done says nothing.
  if (isBarred(w, barOfDeal(w, deal))) return 'insiderPeriod';
  const other = deal.fromId === m.companyId ? deal.toId : deal.fromId, cmd = tradeOf(w, m.companyId, deal);
  if (hasDealtLately(w, player.id, m.companyId, other, deal)) return 'dealtLately';
  // The price is judged by what everybody can tell today.
  if (cmd === null || !isEvenWith(w, player.id, other, deal)) return 'unfairPrice';
  return errorOf(perform(w, { id: player.id, state: player.state, holder: m.companyId }, cmd));
}

/** Whether both sides of a deal are the player's: themself or a holding for which they decide. */
export function isWithin(w: World, playerId: Id, fromId: Id, toId: Id): boolean {
  const isMine = (id: Id) => id === playerId || (isHoldingId(id) && isTheirs(w, playerId, id));
  return (isHoldingId(fromId) || isHoldingId(toId)) && isMine(fromId) && isMine(toId);
}

const bitOf = ({ fromId }: RelatedDeal, holdingId: Id): number => (holdingId === fromId ? 1 : 2);

/** Why the player may not have shares of a private company go from one of their hands to another for that price today; null if they may. */
function withinBlock(w: World, { companyId, fromId, toId, shares, pricePerShare }: RelatedDeal): ErrorCode | null {
  if (!Number.isSafeInteger(shares) || shares < 1 || !Number.isSafeInteger(pricePerShare) || pricePerShare < 1 || !Number.isSafeInteger(shares * pricePerShare)) return 'invalidAmount';
  const c = w.companies[companyId];
  if (c === undefined) return 'notFound';
  if (fromId === toId || c.listed || isDecidingExit(w, companyId)) return 'notAllowed';
  if (isRaising(w, companyId)) return 'raising';
  const block = mayOwn(w, toId, companyId) ?? (isByIdea(w, c) ? 'stillAnIdea' : null) ?? saleBlock(w, c, shares, fromId);
  if (block !== null) return block;
  if (dealtLately(w, fromId, companyId, 'out') || dealtLately(w, toId, companyId, 'in')) return 'dealtLately';
  if (!isEvenPrice(w, c, pricePerShare)) return 'unfairPrice';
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
  const next = others.find((id) => ((deal.agreed ?? 0) & bitOf(deal, id)) === 0);
  // Where others are in it, they would deal with them by what these do not know. Before the rest: a deal that has passed waits, whatever the price is meanwhile.
  if (others.length > 0 && (deal.agreed === undefined || next === undefined) && isBarred(w, barOfDeal(w, deal))) return refuse('insiderPeriod');
  const block = withinBlock(w, deal);
  if (block !== null) return refuse(block);
  if (next !== undefined) {
    if (isAsking(w, next)) return refuse('alreadyOpen');
    openMotion(w, next, 'related', playerId, { ...deal });
    return OK;
  }
  const amount = shares * pricePerShare;
  transfer(w, toId, fromId, amount, 'purchase');
  onPurchase(w, toId, companyId, amount, shares);
  const books = booksOf(w, fromId), lossCarry = books?.lossCarry ?? 0;
  onProceeds(w, fromId, companyId, 'sale', amount, shares, toId);
  // A loss made with oneself is none: the shares are still theirs, and whoever has them now would pay less on what they gain.
  if (books !== null) books.lossCarry = Math.min(books.lossCarry, lossCarry);
  transferShares(w, companyId, fromId, toId, shares);
  noteDealt(w, fromId, companyId, 'out', toId, shares, amount);
  noteDealt(w, toId, companyId, 'in', fromId, shares, amount);
  syncBoard(w, companyOf(w, companyId));
  const data = { side: toId === playerId ? 'buy' : 'sell', shares, pricePerShare, ...(fromId !== playerId && { viaId: fromId }) };
  addNews(w, { kind: 'playerTrade', companyId, personId: null, data }, true);
  return OK;
}
