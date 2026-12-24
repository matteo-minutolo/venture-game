// What becomes of companies after the signs, and of who holds them.
import { smallWorld } from '../tests/engine/helpers';
import { addMonths, advanceDays, balance, checkInvariants, marketValue } from '../src/engine';
import { annualRevenue } from '../src/engine/valuation';
const [seed, scale] = process.argv.slice(2).map(Number);
const w = smallWorld(seed!, scale!);
type R = { id: number; day: number; v0: number; r0: number; share: number; at: Record<number, string> };
const rs: R[] = [];
const divs: Record<number, [number, number][]> = {};
let ended = 0;
for (let m = 0; m < 12 * 95; m++) {
  const before = new Map(w.companyIds.map((id) => [id, marketValue(w, w.companies[id]!)]));
  advanceDays(w, addMonths(w.startDay, m + 1) - w.day);
  for (const n of w.news) if (n.kind === 'dividend' && n.day > addMonths(w.startDay, m)) (divs[n.companyId!] ??= []).push([n.day, Number(n.data.total)]);
  for (const id of w.companyIds) { const c = w.companies[id]!; if (c.challenge?.sinceDay === w.day) rs.push({ id, day: w.day, v0: before.get(id)!, r0: annualRevenue(c), share: c.marketShare, at: {} }); }
  for (const r of rs) for (const y of [1, 2, 4, 6, 10]) if (w.day === addMonths(r.day, 12 * y)) {
    const c = w.companies[r.id];
    r.at[y] = c === undefined ? w.tombstones[r.id]?.fate ?? 'gone' : `${(marketValue(w, c) / r.v0).toFixed(2)}/${(annualRevenue(c) / r.r0).toFixed(2)}/${c.stage[0]}`;
    if (y === 10 && c === undefined) ended++;
  }
}
const sumDiv = (r: R, a: number, b: number) => (divs[r.id] ?? []).filter(([d]) => d >= addMonths(r.day, 12 * a) && d < addMonths(r.day, 12 * b)).reduce((s, [, t]) => s + t, 0) / r.v0;
for (const r of rs.filter((r) => r.at[10] !== undefined).slice(0, 25)) console.log(r.id, 'share', r.share.toFixed(2), JSON.stringify(r.at), 'div/v0 3y before', sumDiv(r, -3, 0).toFixed(2), '3y after', sumDiv(r, 0, 3).toFixed(2), '3-10y', sumDiv(r, 3, 10).toFixed(2));
const done = rs.filter((r) => r.at[10] !== undefined);
const vals = (y: number) => done.map((r) => Number(r.at[y]!.split('/')[0])).map((x) => (Number.isNaN(x) ? 0 : x)).sort((a, b) => a - b);
for (const y of [1, 2, 4, 6, 10]) { const v = vals(y); console.log(y, 'q10', v[Math.floor(v.length / 10)], 'median', v[Math.floor(v.length / 2)], 'q90', v[Math.floor(0.9 * v.length)]); }
console.log(done.length, 'ended within 10y', ended, checkInvariants(w));
