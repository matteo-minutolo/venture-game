/** What happens to a player out of cash for too long: forced sales and, in the end, game over. */
import { companiesOf, holdersOf } from './captable';
import { aiMarketValue, matchingInvestors } from './investors';
import { balance } from './ledger';
import { tradableToday, tradeListed } from './listed';
import { addNews } from './news';
import { cancelBid, cancelListing, cancelOffer, cancelSubscription, sharesForSale } from './pending';
import { playerOf, playerShortfall, sellPrivate } from './playerBooks';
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
 * `forcedSaleBufferMonths` will cost them beyond their salary, or they would be in
 * the red again a month later. Nothing beyond the hole for who earns enough.
 */
function stillNeeded(w: World): Cents {
  const { id, state } = playerOf(w)!;
  const { lifestyles, forcedSaleBufferMonths } = w.pack.params;
  const spentM = Math.max(0, lifestyles[state.lifestyle] - state.salaryM);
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

/**
 * Sells as many shares as what is still needed asks for, and no more, `atMost` at
 * a time (0 to stop). It takes a few rounds when there is tax to pay on the sale.
 */
function sellForShortfall(
  w: World,
  price: Cents,
  atMost: () => number,
  sell: (shares: number) => void,
): number {
  let sold = 0;
  for (;;) {
    const shares = Math.min(Math.ceil(stillNeeded(w) / price), atMost());
    if (shares <= 0) return sold;
    sell(shares);
    sold += shares;
  }
}

/** Listed shares go to the market, within the daily cap like anyone's. Returns the shares sold. */
function sellListed(w: World, player: Id, c: Company): number {
  const price = c.price!;
  const atMost = () => Math.min(c.shares[player] ?? 0, tradableToday(w, player, c));
  const sold = sellForShortfall(w, price, atMost, (shares) => {
    const result = tradeListed(w, player, c.id, 'sell', shares);
    if (result !== 'ok') throw new Error(`forced sale of company ${c.id}: ${result}`);
  });
  report(w, c.id, sold, sold * price);
  return sold;
}

/** Who may be asked to take private shares: the other holders, largest first, then investors. */
function possibleBuyers(w: World, player: Id, c: Company): Set<Id> {
  const holders = holdersOf(w, c.id).map(({ holderId }) => holderId);
  const investors = matchingInvestors(w, c).map(({ holderId }) => holderId);
  const buyers = new Set([...holders, ...investors]);
  buyers.delete(player);
  buyers.delete(PUBLIC);
  return buyers;
}

/** Private shares go to whoever has cash, in as many pieces as it takes. Returns the shares sold. */
function sellPrivately(w: World, player: Id, c: Company): number {
  let [sold, amount] = [0, 0];
  for (const buyerId of possibleBuyers(w, player, c)) {
    if (stillNeeded(w) === 0) break;
    const estimated = aiMarketValue(w, buyerId, c.id) / c.sharesOutstanding;
    const price = Math.max(1, Math.floor(PRIVATE_PRICE * estimated));
    const atMost = () => Math.min(c.shares[player] ?? 0, Math.floor(balance(w, buyerId) / price));
    const bought = sellForShortfall(w, price, atMost, (shares) =>
      sellPrivate(w, c.id, buyerId, shares, price));
    sold += bought;
    amount += bought * price;
  }
  report(w, c.id, sold, amount);
  return sold;
}

/** Withdraws the latest listings of shares that are no longer there. */
function trimListings(w: World, player: Id, state: PlayerState, c: Company): void {
  for (const listing of Object.values(state.listings).reverse()) {
    if (sharesForSale(w, c.id) <= (c.shares[player] ?? 0)) return;
    if (listing.companyId === c.id) cancelListing(w, listing, 'outOfCash');
  }
}

function report(w: World, companyId: Id, shares: number, amount: Cents): void {
  if (shares === 0) return;
  const data = { shares, amount };
  addNews(w, { kind: 'playerForcedSale', companyId, personId: null, data }, true);
}

function endGame(w: World, state: PlayerState): void {
  state.gameOver = true;
  for (const listing of Object.values(state.listings)) cancelListing(w, listing, 'outOfCash');
  for (const bid of Object.values(state.bids)) cancelBid(w, bid, 'outOfCash');
}

/**
 * Finds the money the player lacks, and some months of expenses with it: first
 * what they had set aside, then listed shares, then private ones. If the hole
 * itself is still there the game ends once there is nothing left to sell; shares that nobody could buy today are offered again at
 * the next month ends, up to `LAST_MONTH`.
 */
export function settleShortfall(w: World): void {
  const { id: player, state } = playerOf(w)!;
  releaseEscrow(w, state);
  const held = companiesOf(w, player).map((id) => companyOf(w, id));
  let sold = 0;
  for (const c of held.filter((x) => x.listed)) sold += sellListed(w, player, c);
  for (const c of held.filter((x) => !x.listed)) {
    sold += sellPrivately(w, player, c);
    trimListings(w, player, state, c);
  }
  if (playerShortfall(w) === 0) {
    state.negativeMonths = 0;
    return;
  }
  const isOver = companiesOf(w, player).length === 0
    || (sold === 0 && state.negativeMonths >= LAST_MONTH);
  if (isOver) endGame(w, state);
}
