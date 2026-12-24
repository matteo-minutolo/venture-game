/** Players who follow the signs of a fall, by views and commands alone, dropped into a grown world. */
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { addMonths, addPlayer, advanceDay, advanceDays, applyCommand, checkInvariants, companiesView, companyView, createWorld, deserialize, headerView, loadDataPack, newsView, portfolioView, serialize } from '../src/engine';
import { sectorShares } from '../src/engine';
import type { Id, World } from '../src/engine';
import { smallWorld } from '../tests/engine/helpers';

const mid = ({ low, high }: { low: number; high: number }) => (low + high) / 2;
const KEPT = 20_000_00;
const buy = (w: World, me: Id, id: Id, amount: number) => {
  const v = companyView(w, me, id);
  if (v.price === null || v.position === null) return;
  const shares = Math.min(v.position.buyableToday, Math.floor(Math.min(amount, 0.98 * (headerView(w, me).cash - KEPT)) / v.price));
  if (shares > 0) applyCommand(w, { c: 'tradeListed', companyId: id, side: 'buy', shares });
};
const sell = (w: World, me: Id, id: Id) => {
  const v = companyView(w, me, id);
  const shares = v.position?.sellableToday ?? 0;
  if (v.price !== null && shares > 0) applyCommand(w, { c: 'tradeListed', companyId: id, side: 'sell', shares });
};
type Day = (w: World, me: Id, day: number) => void;
/** The signs told today. */
const today = (w: World, me: Id, kind: 'challenged' | 'overtaken'): Id[] => {
  const { dateIso } = headerView(w, me);
  return newsView(w, me, 0, 60, false, [kind]).rows.filter((n) => n.dateIso === dateIso && n.companyId !== null).map((n) => n.companyId!)
    .filter((id) => w.companies[id] !== undefined && companyView(w, me, id).price !== null);
};
const top = (w: World, me: Id, n = 20) => companiesView(w, me, { listed: true }, { by: 'valuation', dir: 'desc' }, 0, n).rows.map((r) => r.id);
const spread = (w: World, me: Id, ids: Id[]) => {
  const cash = headerView(w, me).cash - KEPT;
  for (const id of ids) buy(w, me, id, cash / ids.length);
};

/** Buys on the day of the signs, sells so many days later; the rest of the time in cash, or in the largest companies. */
const rebound = (days: number, index: boolean) => (): Day => {
  let bought: Id[] = [], on = -1;
  return (w, me, day) => {
    const signs = today(w, me, 'challenged');
    // The index is sold on 20 December to have cash on 1 January.
    const { dateIso } = headerView(w, me);
    if (index && dateIso.slice(5) >= '12-20') for (const r of portfolioView(w, me)) sell(w, me, r.companyId);
    if (signs.length > 0) { bought = signs; on = day; }
    if (on >= 0 && day - on < 4) spread(w, me, bought);
    if (on >= 0 && day - on >= days) { for (const id of bought) if (w.companies[id]) sell(w, me, id); if (day - on > days + 5) on = -1; }
    if (index && on < 0 && dateIso.slice(5) < '12-15' && day % 28 === 0) spread(w, me, top(w, me));
  };
};
/** Holds from the signs to the day the fall is told. */
const toTheFall = (): Day => {
  let on = -1, bought: Id[] = [];
  return (w, me, day) => {
    const signs = today(w, me, 'challenged');
    if (signs.length > 0) { bought = signs; on = day; }
    if (on >= 0 && day - on < 4) spread(w, me, bought);
    const fell = new Set(newsView(w, me, 0, 300, false, ['overtaken']).rows.map((n) => n.companyId));
    for (const r of portfolioView(w, me)) if (fell.has(r.companyId)) sell(w, me, r.companyId);
  };
};
/** Buys fallen companies once their sales have stopped going down, holds them two years. */
const bottom = (hold: number) => (): Day => {
  const since: Record<Id, number> = {}, fell: Record<Id, number> = {};
  return (w, me, day) => {
    if (day % 7 !== 0) return;
    const now = Date.parse(headerView(w, me).dateIso) / 86_400_000;
    for (const n of newsView(w, me, 0, 400, false, ['overtaken']).rows) if (n.companyId !== null) fell[n.companyId] ??= Date.parse(n.dateIso) / 86_400_000;
    for (const r of portfolioView(w, me)) if (day - (since[r.companyId] ?? day) > hold) sell(w, me, r.companyId);
    const good: Id[] = [];
    for (const [key, at] of Object.entries(fell)) {
      const id = Number(key);
      if (w.companies[id] === undefined || since[id] !== undefined || now - at < 24 * 30.4 || now - at > 42 * 30.4) continue;
      const v = companyView(w, me, id);
      const h = v.history;
      if (v.price === null || h === null || h.length < 9) continue;
      const q = (a: number, b?: number) => h.slice(a, b).reduce((s, p) => s + p.revenue, 0);
      if (q(-3) > 0.985 * q(-6, -3)) good.push(id);
    }
    if (good.length > 0 && headerView(w, me).cash > 50_000_00) { spread(w, me, good); for (const id of good) since[id] = day; }
  };
};
const index = (): Day => (w, me, day) => { if (day % 91 === 0 && headerView(w, me).cash > 40_000_00) spread(w, me, top(w, me)); };
/** With more than a player can know (the part of each market that is sold): once a year, the largest of the two emptiest sectors, or of the two fullest. */
const sector = (empty: boolean) => (): Day => (w, me, day) => {
  if (day % 365 > 3) return;
  const sold = [...sectorShares(w)].sort((a, b) => (empty ? a[1] - b[1] : b[1] - a[1])).slice(0, 2).map(([id]) => id);
  const ids = companiesView(w, me, { listed: true }, { by: 'valuation', dir: 'desc' }, 0, Infinity).rows.filter((r) => sold.includes(r.sectorId)).slice(0, 12).map((r) => r.id);
  if (day % 365 === 0) for (const r of portfolioView(w, me)) if (!ids.includes(r.companyId)) sell(w, me, r.companyId);
  spread(w, me, ids);
};
const yearOf = (h: { revenue: number }[], a: number, b?: number) => h.slice(a, b).reduce((x, p) => x + p.revenue, 0);
/** By the published accounts alone, twice a year: the established companies of the stock market whose sales have grown the most in a year (`one`), or those of the two sectors where the sales of all of them have. */
const growers = (one: boolean) => (): Day => (w, me, day) => {
  if (day % 182 > 3) return;
  const seen = companiesView(w, me, { listed: true }, { by: 'valuation', dir: 'desc' }, 0, Infinity).rows.flatMap((r) => {
    const h = companyView(w, me, r.id).history;
    return h === null || h.length < 24 || yearOf(h, -24, -12) <= 0 ? [] : [{ id: r.id, sector: r.sectorId, stage: r.stage, now: yearOf(h, -12), before: yearOf(h, -24, -12) }];
  });
  const sums = new Map<string, [number, number]>();
  for (const x of seen) { const s = sums.get(x.sector) ?? [0, 0]; sums.set(x.sector, [s[0] + x.now, s[1] + x.before]); }
  const best = [...sums].sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]).slice(0, 2).map(([id]) => id);
  const ids = one
    ? seen.filter((x) => x.stage === 'mature').sort((a, b) => b.now / b.before - a.now / a.before).slice(0, 12).map((x) => x.id)
    : seen.filter((x) => best.includes(x.sector)).slice(0, 12).map((x) => x.id);
  if (day % 182 === 0) for (const r of portfolioView(w, me)) if (!ids.includes(r.companyId)) sell(w, me, r.companyId);
  spread(w, me, ids);
};
const RULES: Record<string, () => Day> = {
  idle: () => () => {}, index, rebound15: rebound(15, false), reboundIndex: rebound(15, true), toTheFall, bottom2y: bottom(730), empty: sector(true), full: sector(false), growSector: growers(false), growOne: growers(true),
};
export const NAMES = Object.keys(RULES);

export function play(seed: number, grown: number, years: number, scale = 1, fixes = [false, true]) {
  const pack = loadDataPack(rawFittizioIt);
  const base = scale === 1 ? createWorld(pack, { seed }) : smallWorld(seed, scale);
  if (process.env.NOLONG) base.pack.params.model.long = { ...base.pack.params.model.long, ramp: [900, 1000], marketsFade: [900, 1000] };
  advanceDays(base, addMonths(base.startDay, 12 * grown) + 100 - base.day);
  const text = serialize(base);
  const out: Record<string, number[]> = {};
  for (const fix of fixes) for (const [name, rule] of Object.entries(RULES)) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue;
    if (fix && !name.startsWith('rebound') && name !== 'toTheFall') continue;
    (globalThis as { LAB_FIX?: boolean }).LAB_FIX = fix;
    const w = deserialize(text);
    if (process.env.NOROOM) { const { long } = w.pack.params.model; w.pack.params.model.long = { ...long, room: { ...long.room, thinPush: 0, thinBirths: 0, ...(process.env.NOROOM === 'all' && { max: 0 }) } }; }
    const me = addPlayer(w, { firstName: 'Paola', lastName: 'Attenti', sex: 'f', age: 30, start: 'medium' });
    const start = headerView(w, me).cash;
    const act = rule();
    const ends: number[] = [];
    for (let day = 0; day < Math.round(years * 365.2425); day++) {
      advanceDay(w);
      act(w, me, day);
      if ([2, 5, 10].some((y) => day + 1 === Math.round(y * 365.2425))) ends.push(Math.round((100 * mid(headerView(w, me).netWorth)) / start) / 100);
    }
    const bad = checkInvariants(w);
    if (bad.length > 0) throw new Error(bad.slice(0, 3).join());
    out[name + (fix ? '+fix' : '')] = ends;
  }
  return out;
}
if (process.argv[2] !== undefined && process.argv[1]!.endsWith('signs.ts')) {
  const [seed, grown, years, scale] = process.argv.slice(2).map(Number);
  console.log(seed, JSON.stringify(play(seed!, grown!, years!, scale)));
}
