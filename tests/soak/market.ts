/**
 * Players who only trade listed shares, by rules that need no judgement of a
 * company: one buys what is cheap for its accounts next to the others of its
 * sector, one runs after the news of the sectors. Neither may be a money machine.
 */
import { applyCommand, companiesView, companyView, headerView, newsView, sectorsView } from '../../src/engine';
import type { Cents, CompanyView, Estimate, Id, SectorPhase, Stage, World } from '../../src/engine';
import { median } from './players';

type Week = (w: World, me: Id, week: number) => void;

/** Cash always kept, and the least worth a trade. */
const KEPT: Cents = 20_000_00, LEAST: Cents = 2_000_00;
const TEN = 10;

const middle = ({ low, high }: Estimate) => (low + high) / 2;

interface Share {
  id: Id;
  stage: Stage;
  sectorId: string;
  foundedIso: string;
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
  return seen.map(({ row: { id, sectorId, stage, foundedIso }, price, position, multiple }) => {
    const other = going.get(sectorId) ?? null;
    return {
      id, stage, sectorId, foundedIso, price, gap: multiple === null || other === null ? null : Math.log(multiple / other),
      held: position.shares, buyable: position.buyableToday, sellable: position.sellableToday,
    };
  });
}

const sell = (w: World, { id, held, sellable }: Share) => {
  const shares = Math.min(held, sellable);
  if (shares > 0) applyCommand(w, { c: 'tradeListed', companyId: id, side: 'sell', shares });
};

/** Buys up to a tenth of net worth in the company, or another part of it, as far as the cash goes. */
function buy(w: World, me: Id, { id, held, price, buyable }: Share, part = 1 / TEN): void {
  const { cash, netWorth } = headerView(w, me);
  const room = Math.min(cash - KEPT, part * middle(netWorth) - held * price);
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

/** How business goes at the end of each phase, as whoever has played long would know by heart. */
const HEAT: Record<SectorPhase, number> = { boom: 1, expansion: 0.45, normal: 0, slowdown: -0.45, crisis: -1 };
/** What a boom is taken to do to a price. */
const SWING = 0.35;
/** Days in which a price is taken to close half its distance from what it should be. */
const HALF_LIFE = 60;

const dayOf = (iso: string) => Date.parse(iso) / 86_400_000;

type Signal = 'prices' | 'profits';

/** Rise still to come, if prices were slow, by what has changed lately: past prices, or the profits of a mature company. */
function stillToCome(view: CompanyView, signal: Signal, today: number): number | null {
  const { history, row } = view;
  if (history === null || (signal === 'profits' && row!.stage !== 'mature')) return null;
  const figures = signal === 'prices'
    ? history.map((p) => p.valuation)
    : history.map((_, i) => (i < 11 ? null : history.slice(i - 11, i + 1).reduce((sum, p) => sum + p.profit, 0)));
  let gap = 0, known = 0;
  for (let i = Math.max(1, history.length - 24); i < history.length; i++) {
    const [before, now] = [figures[i - 1]!, figures[i]!];
    if (before === null || now === null || before <= 0 || now <= 0) continue;
    known += 1;
    gap += Math.log(now / before) * Math.exp((-Math.LN2 / HALF_LIFE) * (today - dayOf(history[i]!.dateIso)));
  }
  return known < 6 ? null : gap;
}

/**
 * Bets that prices are late: buys the shares whose past prices or profits, with the
 * phase of the sector if asked, promise the largest rise, and sells them once it is over.
 */
export const lagTrader = ({ signal, phases, every = 1 }: { signal: Signal; phases: boolean; every?: number }) => (): Week => {
  const heat: Record<string, number> = {};
  let month = '';
  return (w, me, week) => {
    const { dateIso } = headerView(w, me);
    const today = dayOf(dateIso);
    const sectors = new Map(sectorsView(w).map((s) => [s.id, s]));
    for (const { id, phase, sinceIso } of sectors.values()) {
      const target = HEAT[phase];
      const known = heat[id];
      if (known === undefined) heat[id] = target * (1 - 0.75 ** Math.max(0, (today - dayOf(sinceIso)) / 30.4));
      else if (dateIso.slice(0, 7) !== month) heat[id] = known + 0.25 * (target - known);
    }
    month = dateIso.slice(0, 7);
    if (week % every !== 0) return;
    const views = new Map(sharesOnSale(w, me).map((s) => [s.id, { s, view: companyView(w, me, s.id) }]));
    const promise = ({ s, view }: { s: Share; view: CompanyView }) => {
      const gap = stillToCome(view, signal, today);
      if (gap === null) return null;
      const phase = sectors.get(s.sectorId)?.phase ?? 'normal';
      return gap + (phases ? Math.log((1 + SWING * HEAT[phase]) / (1 + SWING * heat[s.sectorId]!)) : 0);
    };
    const all = [...views.values()].map((x) => ({ s: x.s, promised: promise(x) }));
    for (const { s, promised } of all) if (s.held > 0 && (promised === null || promised < 0.02)) sell(w, s);
    const best = all.filter((x) => x.promised !== null && x.promised > 0.08).sort((a, b) => b.promised! - a.promised!);
    for (const { s } of best) buy(w, me, s);
  };
};

/** Weeks in which the price of a company that has just become mature is still finding its new level. */
const SETTLING = 130;

/**
 * Bets on companies becoming mature, after which their price is reckoned in another
 * way: `before` holds those still growing and sells them the week they get there;
 * `after` buys them that week and holds them until the price has settled; `settled`
 * buys them only then, for a year.
 */
export const passageTrader = (when: 'before' | 'after' | 'settled') => (): Week => {
  const passed: Record<Id, number> = {};
  const growing = new Set<Id>();
  return (w, me, week) => {
    const shares = sharesOnSale(w, me);
    for (const { id, stage } of shares) {
      if (stage === 'mature' && growing.delete(id)) passed[id] = week;
      if (stage === 'growth') growing.add(id);
    }
    const wanted = ({ id, stage }: Share) => {
      if (when === 'before') return stage === 'growth';
      const since = passed[id] === undefined ? null : week - passed[id];
      if (since === null) return false;
      return when === 'after' ? since < SETTLING : since >= SETTLING && since < SETTLING + 52;
    };
    for (const s of shares) if (s.held > 0 && !wanted(s)) sell(w, s);
    for (const s of shares) if (wanted(s)) buy(w, me, s);
  };
};

/** How many shares are held at once by who follows the signs of a fall, or the fastest sales. */
const HELD = 12;
/** News looked back at each week: far more than a week brings. */
const NEWS_READ = 400;

/**
 * Lives off the news of who is about to be overtaken: buys the listed ones as soon as it is
 * told and holds them for so many weeks; between one and the next, the largest of the market.
 */
export const signsBuyer = (hold: number) => (): Week => {
  const told: Record<Id, number> = {};
  return (w, me, week) => {
    const { rows } = newsView(w, me, 0, NEWS_READ, false, ['challenged']);
    for (const { companyId, dateIso } of rows) {
      // Seen this week for the first time, and not an old story of before the player came.
      if (companyId !== null && told[companyId] === undefined) told[companyId] = dayOf(headerView(w, me).dateIso) - dayOf(dateIso) <= 7 ? week : -Infinity;
    }
    const shares = sharesOnSale(w, me);
    const wanted = ({ id }: Share) => week - (told[id] ?? -Infinity) < hold;
    const signs = shares.filter(wanted);
    // Sold only to make room for them: what is large is held otherwise.
    const index = shares.filter((s) => !wanted(s)).slice(0, TEN);
    for (const s of shares) if (s.held > 0 && !wanted(s) && (signs.some((x) => x.held === 0) || !index.includes(s))) sell(w, s);
    for (const s of signs) buy(w, me, s);
    for (const s of index) buy(w, me, s);
  };
};

/** Twice a year, by the published accounts alone, holds the mature listed companies whose sales grew the most: those of a sector filling up. */
export const growthFollower = (): Week => (w, me, week) => {
  if (week % 26 !== 0) return;
  const shares = sharesOnSale(w, me).filter((s) => s.stage === 'mature' || s.held > 0);
  const grew = ({ id, stage }: Share) => {
    const history = companyView(w, me, id).history ?? [];
    const sales = (from: number, to: number) => history.slice(from, to).reduce((sum, p) => sum + p.revenue, 0);
    const before = sales(-24, -12);
    return stage !== 'mature' || history.length < 24 || before <= 0 ? -Infinity : sales(-12, history.length) / before;
  };
  const best = shares.map((s) => ({ s, g: grew(s) })).filter(({ g }) => g > 1).sort((a, b) => b.g - a.g).slice(0, HELD).map(({ s }) => s);
  for (const s of shares) if (s.held > 0 && !best.includes(s)) sell(w, s);
  for (const s of best) buy(w, me, s);
};

/** How many of the large young companies are held at once, and how old they may be. */
const YOUNG_HELD = 20, YOUNG_YEARS = 29;

/** Each quarter holds, in equal parts, the largest listed companies founded less than 29 years ago: age, size and listing are public. */
export const youngGiants = (): Week => (w, me, week) => {
  if (week % 13 !== 0) return;
  const today = dayOf(headerView(w, me).dateIso);
  const shares = sharesOnSale(w, me);
  const largest = shares.filter(({ foundedIso }) => today - dayOf(foundedIso) < YOUNG_YEARS * 365.2425).slice(0, YOUNG_HELD);
  for (const s of shares) if (s.held > 0 && !largest.includes(s)) sell(w, s);
  for (const s of largest) buy(w, me, s, 1 / YOUNG_HELD);
};
