/** The stock market: listing, daily prices and trades against the public. */
import { issueShares, transferShares } from './captable';
import { isDecidingExit, openMotion } from './governance';
import { balance, transfer } from './ledger';
import { addNews } from './news';
import { chance, rand, randNormal } from './rng';
import { isRaising, voidRoundsOf } from './rounds';
import { PUBLIC } from './types';
import type { Company, Id, Motion, World } from './types';
import { companyOf, mulDiv } from './util';
import { annualRevenue, trueValuePerShare } from './valuation';

/** Days in which a price closes half its distance from the true value, on average. */
const PRICE_HALF_LIFE_DAYS = 60;

/** The quarterly check of a private company: may open a motion to be listed. */
export function maybeProposeIpo(w: World, c: Company): Motion | null {
  const { ipoMinRevenueY, model } = w.pack.params;
  if (c.listed || (c.stage !== 'growth' && c.stage !== 'mature')) return null;
  if (w.macro.sentiment <= 0 || annualRevenue(c) < ipoMinRevenueY) return null;
  if (isRaising(w, c.id) || isDecidingExit(w, c.id)) return null;
  return chance(w, model.mna.ipoQuarterlyProbability) ? openMotion(w, c.id, 'ipo', null) : null;
}

/**
 * Lists the company, selling new shares to the public at their true value. An
 * open round is voided first: its price dates from before the listing.
 */
export function executeIpo(w: World, companyId: Id): void {
  const company = companyOf(w, companyId);
  if (company.listed) throw new Error(`company ${companyId} is already listed`);
  voidRoundsOf(w, companyId);
  const [min, max] = w.pack.params.ipoFloat;
  const float = min + rand(w) * (max - min);
  // So that the new shares are `float` of the total after the issue.
  const shares = Math.round((float * company.sharesOutstanding) / (1 - float));
  const price = trueValuePerShare(w, company);
  const raised = shares * price;

  issueShares(w, companyId, PUBLIC, shares);
  transfer(w, PUBLIC, companyId, raised, 'investment');
  company.listed = true;
  company.price = price;
  addNews(w, { kind: 'ipo', companyId, personId: null, data: { price, shares, raised } });
}

/**
 * Moves every listed price: a random walk pulled towards the true value. Prices
 * are rounded up or down at random, in proportion to the fraction of a cent, so
 * that even a price of 1 cent can rise. Each company takes the same random draws.
 */
export function stepPricesDay(w: World): void {
  const pull = Math.LN2 / PRICE_HALF_LIFE_DAYS;
  const { priceDailyVol } = w.pack.params.model.mna;
  for (const c of Object.values(w.companies).sort((a, b) => a.id - b.id)) {
    if (!c.listed || c.price === null) continue;
    const gap = Math.log(trueValuePerShare(w, c) / c.price);
    const change = pull * gap + priceDailyVol * randNormal(w, 0, 1);
    c.price = Math.max(1, Math.floor(c.price * Math.exp(change) + rand(w)));
  }
}

/** Shares of the company one holder may trade in a day; the fraction is read in millionths. */
function dailyCap(w: World, company: Company): number {
  const millionths = Math.round(w.pack.params.listedDailyVolumeCap * 1_000_000);
  return mulDiv(company.sharesOutstanding, millionths, 1_000_000).quotient;
}

/** Buys from or sells to the public at today's price. Anything but 'ok' changes nothing. */
export function tradeListed(
  w: World,
  holderId: Id,
  companyId: Id,
  side: 'buy' | 'sell',
  shares: number,
): 'ok' | 'notListed' | 'insufficientCash' | 'insufficientShares' | 'volumeCap' {
  const company = companyOf(w, companyId);
  if (!company.listed || company.price === null) return 'notListed';
  if (!Number.isSafeInteger(shares) || shares <= 0) {
    throw new RangeError(`invalid number of shares: ${shares}`);
  }
  const key = `${holderId}:${companyId}`;
  const traded = (w.tradedToday[key] ?? 0) + shares;
  if (traded > dailyCap(w, company)) return 'volumeCap';

  const [seller, buyer] = side === 'buy' ? [PUBLIC, holderId] : [holderId, PUBLIC];
  const amount = shares * company.price;
  // The public always has the cash.
  if (side === 'buy' && balance(w, holderId) < amount) return 'insufficientCash';
  if ((company.shares[seller] ?? 0) < shares) return 'insufficientShares';

  transferShares(w, companyId, seller, buyer, shares);
  transfer(w, buyer, seller, amount, 'purchase');
  w.tradedToday[key] = traded;
  return 'ok';
}

/** A new day: everyone may trade up to the cap again. */
export function resetDailyTrading(w: World): void {
  w.tradedToday = {};
}
