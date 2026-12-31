/** The stock market: listing, daily prices and trades against the public. */
import { companiesInOrder } from './beside';
import { holdingsDecidedBy, voiceOf } from './blocs';
import { syncBoard } from './board';
import { ymd } from './calendar';
import { issueShares, multiplyShares, transferShares } from './captable';
import { onCompanyEvent, timeAtTheHead } from './fame';
import { everyCompany, isHolding, mayOwn } from './holdings';
import { mayList } from './partners';
import { isClosing, isDecidingExit, openMotion, pendingMotions } from './governance';
import { balance, transfer } from './ledger';
import { written } from './marks';
import { addNews, concernsPlayer } from './news';
import { onGrown } from './prestige';
import { cancelPendingOn } from './pending';
import { publicEvent } from './publicLife';
import { onMoneyIn, onProceeds, onPurchase } from './books';
import { chance, rand, randNormal } from './rng';
import { isRaising, voidRoundsOf } from './rounds';
import { noteDeed } from './deeds';
import { recordStory } from './story';
import { onSaleOrListing } from './success';
import { PUBLIC, WORLD } from './types';
import type { Cents, Company, Id, Motion, OwnBlock, World } from './types';
import { companyOf, mulDiv } from './util';
import { annualRevenue, trueValuePerShare } from './valuation';

/** Whether a private company is large enough to be listed. */
export function isReadyToList(w: World, c: Company): boolean {
  if (isHolding(c)) return !c.listed && mayList(w, c) === null;
  return !c.listed && (c.stage === 'growth' || c.stage === 'mature') && annualRevenue(c) >= w.pack.params.ipoMinRevenueY;
}

/** The quarterly check of a private company: may open a motion to be listed. */
export function maybeProposeIpo(w: World, c: Company): Motion | null {
  const { model } = w.pack.params;
  if (!isReadyToList(w, c)) return null;
  const { mood } = w.markets[c.sectorId]!;
  if (w.macro.sentiment + model.cycle.listings * mood <= 0) return null;
  if (isRaising(w, c.id) || isDecidingExit(w, c.id) || isClosing(w, c.id)) return null;
  if (!chance(w, model.mna.ipoQuarterlyProbability)) return null;
  const motion = openMotion(w, c.id, 'ipo', null);
  cancelPendingOn(w, c.id);
  return motion;
}

/**
 * Lists the company, selling new shares to the public at their true value. An
 * open round is voided first: its price dates from before the listing. What the
 * player has pending on private shares is called off too.
 */
export function executeIpo(w: World, companyId: Id): void {
  const company = companyOf(w, companyId);
  if (company.listed) throw new Error(`company ${companyId} is already listed`);
  cancelPendingOn(w, companyId);
  voidRoundsOf(w, companyId);
  const [min, max] = w.pack.params.ipoFloat;
  // Nothing of a holding draws from the generator of the world.
  const float = isHolding(company) ? w.pack.params.holding.listing.float : min + rand(w) * (max - min);
  // So that the new shares are `float` of the total after the issue.
  const shares = Math.round((float * company.sharesOutstanding) / (1 - float));
  // Priced as the market will price it from tomorrow, or the difference would be free money.
  company.listed = true;
  const price = trueValuePerShare(w, company);
  const raised = shares * price;

  issueShares(w, companyId, PUBLIC, shares);
  transfer(w, PUBLIC, companyId, raised, 'investment');
  onMoneyIn(w, companyId, raised);
  // The public is a shareholder like no founder, and the stakes of the others are smaller.
  syncBoard(w, company);
  company.price = price;
  // From now on everybody sees what it goes for; what it was worth before is nobody's business.
  for (const p of company.history) p.valuation = 0;
  if (isHolding(company)) company.holding.listedOn = w.day;
  recordStory(w, companyId, 'ipo');
  if (!isHolding(company) && company.stage !== 'mature' && company.stage !== 'decline') onGrown(w, company);
  noteDeed(w, company.ceoId, 'listed', company);
  // To list what one owns teaches nothing, and is no success of who leads a company.
  const marks = isHolding(company) ? [] : onCompanyEvent(w, company, 'ipo');
  if (!isHolding(company)) onSaleOrListing(w, company, null);
  if (w.playerId !== null && (company.ceoId === w.playerId || company.board?.chairId === w.playerId)) publicEvent(w, 'listing', timeAtTheHead(w, company, w.playerId));
  addNews(w, { kind: 'ipo', companyId, personId: null, data: { price, shares, raised, ...written(marks) } });
}

/**
 * Moves every listed price: a random walk pulled towards the true value. Prices
 * are rounded up or down at random, in proportion to the fraction of a cent, so
 * that even a price of 1 cent can rise. Each company takes the same random draws.
 */
export function stepPricesDay(w: World): void {
  const { mna: { priceDailyVol }, stockMarket: { halfLifeDays } } = w.pack.params.model;
  const pull = Math.LN2 / halfLifeDays;
  for (const c of companiesInOrder(w)) {
    if (!c.listed || c.price === null) continue;
    const gap = Math.log(trueValuePerShare(w, c) / c.price);
    const change = pull * gap + priceDailyVol * randNormal(w, 0, 1);
    c.price = Math.max(1, Math.floor(c.price * Math.exp(change) + rand(w)));
  }
}

/** A listed share that costs more than this is split, */
const SPLIT_ABOVE: Cents = 1_000_00;
/** each into this many, as often as it takes, */
const SPLIT_INTO = 10;
/** as long as the shares of the company are no more than this. */
const MOST_SHARES = 2 ** 50;
/** Keeps the ids of the news of a split apart, by day and company, from the other news that take none of the world's. */
const SPLIT_NEWS = 2 ** 52 + 2 ** 51 + 2 ** 50, SPLIT_SPAN = 2 ** 31;

/**
 * Each 1 January the companies whose shares have become too dear for most people split
 * them: ten new shares for each old one at a tenth of the price, again until one costs
 * less than `SPLIT_ABOVE`. Nobody is richer or poorer for it, nor has more or less of
 * the company. It waits for another year while the shareholders are voting on something
 * or new shares are being sold. It draws nothing at random and takes no id of the world.
 */
export function splitDearShares(w: World): void {
  for (const c of everyCompany(w)) {
    const { id } = c;
    if (!c.listed || c.price === null || c.price <= SPLIT_ABOVE) continue;
    if (isRaising(w, id) || pendingMotions(w, id).some((m) => m.body === 'assembly')) continue;
    let ratio = 1;
    while (c.price / ratio > SPLIT_ABOVE && c.sharesOutstanding * ratio * SPLIT_INTO <= MOST_SHARES) ratio *= SPLIT_INTO;
    if (ratio === 1) continue;
    multiplyShares(w, id, ratio);
    c.price = Math.max(1, Math.round(c.price / ratio));
    for (const key in w.tradedToday) if (key.endsWith(`:${id}`)) w.tradedToday[key]! *= ratio;
    if (!concernsPlayer(w, id, null)) continue;
    const news = { kind: 'split', companyId: id, personId: null, data: { name: c.name, ratio } } as const;
    addNews(w, news, true, -(SPLIT_NEWS + ymd(w.day).y * SPLIT_SPAN + id));
  }
}

/** Shares the holder may still trade today; the cap is a fraction read in millionths, and one for whoever decides and all the holdings that answer to them. */
export function tradableToday(w: World, holderId: Id, company: Company): number {
  const millionths = Math.round(w.pack.params.listedDailyVolumeCap * 1_000_000);
  const cap = mulDiv(company.sharesOutstanding, millionths, 1_000_000).quotient;
  const traded = sameVoice(w, holderId).reduce((sum, id) => sum + (w.tradedToday[`${id}:${company.id}`] ?? 0), 0);
  return Math.max(0, cap - traded);
}

/** Whoever decides for that holder, and every holding for which they decide; the holder alone where nobody does. */
function sameVoice(w: World, holderId: Id): Id[] {
  if (w.holdingIds.length === 0) return [holderId];
  const voice = voiceOf(w, holderId);
  return voice === null ? [holderId] : [voice, ...holdingsDecidedBy(w, voice)];
}

/** What it costs to buy or sell for this amount on the market, borne by the one who trades with the public. */
export function dealingCost(w: World, amount: Cents): Cents {
  return Math.round(amount * w.pack.params.model.stockMarket.dealingCost);
}

/** Why the holder may not trade that with the public today; null if they may. */
export function marketBlock(
  w: World,
  holderId: Id,
  companyId: Id,
  side: 'buy' | 'sell',
  shares: number,
): 'notListed' | 'insufficientCash' | 'insufficientShares' | 'volumeCap' | OwnBlock | null {
  const company = companyOf(w, companyId);
  if (!company.listed || company.price === null) return 'notListed';
  if (!Number.isSafeInteger(shares) || shares <= 0) {
    throw new RangeError(`invalid number of shares: ${shares}`);
  }
  const block = side === 'buy' ? mayOwn(w, holderId, companyId) : null;
  if (block !== null) return block;
  if (shares > tradableToday(w, holderId, company)) return 'volumeCap';
  const amount = shares * company.price;
  // The public always has the cash.
  if (side === 'buy' && balance(w, holderId) < amount + dealingCost(w, amount)) return 'insufficientCash';
  return (company.shares[side === 'buy' ? PUBLIC : holderId] ?? 0) < shares ? 'insufficientShares' : null;
}

/** Buys from or sells to the public at today's price. Anything but 'ok' changes nothing. */
export function tradeListed(
  w: World,
  holderId: Id,
  companyId: Id,
  side: 'buy' | 'sell',
  shares: number,
): 'ok' | Exclude<ReturnType<typeof marketBlock>, null> {
  const block = marketBlock(w, holderId, companyId, side, shares);
  if (block !== null) return block;
  const company = companyOf(w, companyId);
  const key = `${holderId}:${companyId}`;
  const [seller, buyer] = side === 'buy' ? [PUBLIC, holderId] : [holderId, PUBLIC];
  const amount = shares * company.price!;
  const cost = dealingCost(w, amount);

  transfer(w, buyer, seller, amount, 'purchase');
  if (cost > 0) transfer(w, holderId, WORLD, cost, 'costs');
  if (side === 'buy') onPurchase(w, holderId, companyId, amount + cost, shares);
  else onProceeds(w, holderId, companyId, 'sale', amount - cost, shares, PUBLIC);
  transferShares(w, companyId, seller, buyer, shares);
  // A seat follows the stake at once.
  syncBoard(w, company);
  w.tradedToday[key] = (w.tradedToday[key] ?? 0) + shares;
  return 'ok';
}

/** A new day: everyone may trade up to the cap again. */
export function resetDailyTrading(w: World): void {
  w.tradedToday = {};
}
