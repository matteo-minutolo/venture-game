/** What happens to a player out of cash for too long: forced sales and, in the end, game over. */
import { syncBoard } from './board';
import { companiesOf, holdersOf } from './captable';
import { callBackGifts } from './gifts';
import { payTheirOwner } from './holdingMoney';
import { livingCostM } from './household';
import { mostToTake } from './ideaWorth';
import { aiEstimateValue, matchingInvestors } from './investors';
import { incomeM } from './jobs';
import { balance } from './ledger';
import { tradableToday, tradeListed } from './listed';
import { addNews } from './news';
import { cancelBid, cancelListing, cancelOffer, cancelSubscription, sharesForSale } from './pending';
import { maySellTo, playerOf, playerShortfall, sellPrivate } from './playerBooks';
import { closeStudyOf } from './study';
import { PUBLIC } from './types';
import type { Cents, Company, Id, PlayerState, World } from './types';
import { companyOf } from './util';

/** Month ends in a row with negative cash before the player's things are sold. */
export const FORCED_SALE_MONTHS = 3;
/**
 * Month ends in a row with negative cash after which the game ends even if the
 * player still has shares, when nobody at all wants them.
 */
export const LAST_MONTH = 12;
/** Part of what the buyer thinks they would sell for paid for private shares in a forced sale. */
const PRIVATE_PRICE = 0.5;

/**
 * What is still to be found for a player in the red: the hole, and what the next
 * `forcedSaleBufferMonths` will cost them beyond what their posts pay, or they would be in
 * the red again a month later. Nothing beyond the hole for who earns enough.
 */
function stillNeeded(w: World): Cents {
  const { id } = playerOf(w)!;
  const { forcedSaleBufferMonths } = w.pack.params;
  const { net, generic } = incomeM(w, id);
  const spentM = Math.max(0, livingCostM(w) - net - (generic ?? 0));
  return Math.max(0, Math.round(forcedSaleBufferMonths * spentM) - balance(w, id));
}

/** Takes back money waiting in escrow, one item at a time, until there is enough. */
function releaseEscrow(w: World, state: PlayerState): void {
  for (const offer of Object.values(state.offers)) {
    if (stillNeeded(w) > 0) cancelOffer(w, offer, 'outOfCash');
  }
  for (const roundId of w.roundIds) {
    if (stillNeeded(w) > 0) cancelSubscription(w, roundId, 'outOfCash');
  }
}

/** What a forced sale has sold of a company, to be told once it is clear what it was enough for. */
interface Sale {
  companyId: Id;
  shares: number;
  amount: Cents;
}

/**
 * Sells as many shares as what is still needed asks for, and no more, `atMost` at
 * a time (0 to stop). It takes a few rounds when there is tax to pay on the sale.
 */
function sellUntil(
  needed: () => Cents,
  price: Cents,
  atMost: () => number,
  sell: (shares: number) => void,
): number {
  let sold = 0;
  for (;;) {
    const shares = Math.min(Math.ceil(needed() / price), atMost());
    if (shares <= 0) return sold;
    sell(shares);
    sold += shares;
  }
}

/** Listed shares go to the market, within the daily cap like anyone's. */
function sellListed(w: World, player: Id, c: Company): Sale {
  const price = c.price!;
  // What is left of the price of a share once the trade is paid for.
  const net = price * (1 - w.pack.params.model.stockMarket.dealingCost);
  const atMost = () => Math.min(c.shares[player] ?? 0, tradableToday(w, player, c));
  const sold = sellUntil(() => stillNeeded(w), net, atMost, (shares) => {
    const result = tradeListed(w, player, c.id, 'sell', shares);
    if (result !== 'ok') throw new Error(`forced sale of company ${c.id}: ${result}`);
  });
  return { companyId: c.id, shares: sold, amount: sold * price };
}

/** Who may be asked to take private shares: the other holders, largest first, then investors. */
function possibleBuyers(w: World, player: Id, c: Company): Set<Id> {
  const holders = holdersOf(w, c.id).map(({ holderId }) => holderId);
  const investors = matchingInvestors(w, c).map(({ holderId }) => holderId);
  const buyers = new Set([...holders, ...investors]);
  buyers.delete(player);
  buyers.delete(PUBLIC);
  return new Set([...buyers].filter((id) => maySellTo(w, c, id)));
}

/**
 * Private shares go to whoever has cash, in as many pieces as it takes. They go at
 * half price: only for the hole itself, as long as there are listed shares to sell
 * tomorrow for the months to come. For an idea of the player's they give no more in all than whoever buys by choice (`mostToTake`):
 * the shares left are worth nothing to who is owed money.
 */
function sellPrivately(w: World, player: Id, c: Company): Sale {
  const hasListed = companiesOf(w, player).some((id) => companyOf(w, id).listed);
  const needed = () => (hasListed ? playerShortfall(w) : stillNeeded(w));
  let [sold, amount] = [0, 0];
  for (const buyerId of possibleBuyers(w, player, c)) {
    if (needed() === 0) break;
    const estimated = aiEstimateValue(w, buyerId, c.id) / c.sharesOutstanding;
    const price = Math.max(1, Math.floor(PRIVATE_PRICE * estimated));
    const atMost = () => Math.min(c.shares[player] ?? 0, Math.floor(Math.min(balance(w, buyerId), mostToTake(w, c)) / price));
    const bought = sellUntil(needed, price, atMost, (shares) =>
      sellPrivate(w, c.id, buyerId, shares, price));
    sold += bought;
    amount += bought * price;
  }
  syncBoard(w, c);
  return { companyId: c.id, shares: sold, amount };
}

/** Withdraws the latest listings of shares that are no longer there. */
function trimListings(w: World, player: Id, state: PlayerState, c: Company): void {
  for (const listing of Object.values(state.listings).reverse()) {
    if (sharesForSale(w, c.id) <= (c.shares[player] ?? 0)) return;
    if (listing.companyId === c.id && listing.via === undefined) cancelListing(w, listing, 'outOfCash');
  }
}

/**
 * Tells the player what was sold and what all the sales together were enough for:
 * not even the hole, the hole, or some months of expenses too.
 */
function report(w: World, sales: Sale[]): void {
  const covers = playerShortfall(w) > 0 ? 'part' : stillNeeded(w) > 0 || balance(w, w.playerId!) === 0 ? 'hole' : 'months';
  for (const { companyId, shares, amount } of sales) {
    if (shares === 0) continue;
    const data = { shares, amount, covers };
    addNews(w, { kind: 'playerForcedSale', companyId, personId: null, data }, true);
  }
}

function endGame(w: World, state: PlayerState): void {
  state.gameOver = true;
  for (const listing of Object.values(state.listings)) cancelListing(w, listing, 'outOfCash');
  for (const bid of Object.values(state.bids)) cancelBid(w, bid, 'outOfCash');
  closeStudyOf(w, w.playerId!);
}

/**
 * Finds the money the player lacks, and some months of expenses with it: first
 * what they had set aside, then listed shares, then private ones. If the hole
 * itself is still there the game ends once there is nothing left to sell; shares
 * that nobody could buy today are offered again at the next month ends, up to
 * `LAST_MONTH`.
 */
export function settleShortfall(w: World): void {
  const { id: player, state } = playerOf(w)!;
  releaseEscrow(w, state);
  // What is theirs in a holding comes before what they would sell at half price.
  payTheirOwner(w, () => stillNeeded(w), false);
  const held = companiesOf(w, player).map((id) => companyOf(w, id));
  const sales = held.filter((c) => c.listed).map((c) => sellListed(w, player, c));
  for (const c of held.filter((x) => !x.listed)) {
    sales.push(sellPrivately(w, player, c));
    trimListings(w, player, state, c);
  }
  const isLost = () => companiesOf(w, player).length === 0 || (sales.every(({ shares }) => shares === 0) && state.negativeMonths >= LAST_MONTH);
  // And whatever is in it before they lose the game.
  if (playerShortfall(w) > 0 && state.negativeMonths >= LAST_MONTH - 1) payTheirOwner(w, () => stillNeeded(w), true);
  // And what they had given away lately, if nothing else is left.
  if (playerShortfall(w) > 0 && isLost()) callBackGifts(w, player, () => playerShortfall(w));
  report(w, sales);
  if (playerShortfall(w) === 0) {
    state.negativeMonths = 0;
    return;
  }
  if (isLost()) endGame(w, state);
}
