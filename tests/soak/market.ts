/**
 * Players who only trade listed shares, by rules that need no judgement of a
 * company: one buys what is cheap for its accounts next to the others of its
 * sector, one runs after the news of the sectors. Neither may be a money machine.
 */
import { applyCommand, companiesView, companyView, headerView, sectorsView } from '../../src/engine';
import type { Cents, Estimate, Id, SectorPhase, World } from '../../src/engine';
import { median } from './players';

type Week = (w: World, me: Id, week: number) => void;

/** Cash always kept, and the least worth a trade. */
const KEPT: Cents = 20_000_00, LEAST: Cents = 2_000_00;
const TEN = 10;

const middle = ({ low, high }: Estimate) => (low + high) / 2;

interface Share {
  id: Id;
  sectorId: string;
  price: Cents;
  /** How far the price is from what the accounts call for, as a logarithm; null if it cannot be told. */
  gap: number | null;
  held: number;
  buyable: number;
  sellable: number;
}

/** Every listed company, the mature ones compared with the going multiple of profits in their sector. */
function sharesOnSale(w: World, me: Id): Share[] {
  const { rows } = companiesView(w, me, { listed: true }, { by: 'valuation', dir: 'desc' }, 0, Infinity);
  const seen = rows.flatMap((row) => {
    const { price, position, profitY, cash, sharesOutstanding } = companyView(w, me, row.id);
    if (price === null || position === null || profitY === null || cash === null) return [];
    const business = price * sharesOutstanding - cash.low;
    const multiple = row.stage === 'mature' && profitY.low > 0 && business > 0 ? business / profitY.low : null;
    return [{ row, price, position, multiple }];
  });
  const usual = (sectorId: string) => {
    const known = seen.flatMap(({ row, multiple }) => (row.sectorId === sectorId && multiple !== null ? [multiple] : []));
    return known.length < 4 ? null : median(known);
  };
  const going = new Map(w.pack.sectors.map(({ id }) => [id, usual(id)]));
  return seen.map(({ row: { id, sectorId }, price, position, multiple }) => {
    const other = going.get(sectorId) ?? null;
    return {
      id, sectorId, price, gap: multiple === null || other === null ? null : Math.log(multiple / other),
      held: position.shares, buyable: position.buyableToday, sellable: position.sellableToday,
    };
  });
}

const sell = (w: World, { id, held, sellable }: Share) => {
  const shares = Math.min(held, sellable);
  if (shares > 0) applyCommand(w, { c: 'tradeListed', companyId: id, side: 'sell', shares });
};

/** Buys up to a tenth of net worth in the company, as far as the cash goes. */
function buy(w: World, me: Id, { id, held, price, buyable }: Share): void {
  const { cash, netWorth } = headerView(w, me);
  const room = Math.min(cash - KEPT, middle(netWorth) / TEN - held * price);
  // Something is left for the cost of the trade.
  const shares = Math.min(buyable, Math.floor((0.98 * room) / price));
  if (shares > 0 && shares * price > LEAST) applyCommand(w, { c: 'tradeListed', companyId: id, side: 'buy', shares });
}

/** Buys mature shares 8% cheaper than their sector and sells them at par, looking every so many weeks. */
export const valueTrader = (every: number) => (): Week => (w, me, week) => {
  if (week % every !== 0) return;
  const shares = sharesOnSale(w, me);
  for (const s of shares) if (s.held > 0 && (s.gap === null || s.gap > -0.01)) sell(w, s);
  const cheap = shares.filter((s) => s.gap !== null && s.gap < -0.08).sort((a, b) => a.gap! - b.gap!);
  for (const s of cheap) buy(w, me, s);
};

/** The phases in which the news trader has the largest shares of a sector. */
const GOOD: SectorPhase[] = ['boom', 'expansion'];

/** Buys the largest listed companies of a sector as soon as it turns for the better, and sells them as soon as it turns back. */
export const newsTrader = (): Week => {
  const before: Record<string, SectorPhase> = {};
  const wanted = new Set<string>();
  return (w, me) => {
    for (const { id, phase } of sectorsView(w)) {
      if (before[id] !== undefined && before[id] !== phase) {
        if (GOOD.includes(phase)) wanted.add(id);
        else wanted.delete(id);
      }
      before[id] = phase;
    }
    const shares = sharesOnSale(w, me);
    for (const s of shares) if (s.held > 0 && !wanted.has(s.sectorId)) sell(w, s);
    const count: Record<string, number> = {};
    for (const s of shares) {
      if (wanted.has(s.sectorId) && (count[s.sectorId] = (count[s.sectorId] ?? 0) + 1) <= 5) buy(w, me, s);
    }
  };
};
