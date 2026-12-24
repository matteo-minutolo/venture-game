// How far the price after the signs is from what the same company is worth, and what buying then gives.
import { smallWorld } from '../tests/engine/helpers';
import { addMonths, advanceDay, advanceDays, balance, marketValue, checkInvariants } from '../src/engine';
import { trueValuation } from '../src/engine/valuation';
const [seed, scale, years] = process.argv.slice(2).map(Number);
const w = smallWorld(seed!, scale!);
const t0 = Date.now();
advanceDays(w, addMonths(w.startDay, 12 * 50) - w.day);
const med = (x: number[]) => x.sort((a, b) => a - b)[Math.floor(x.length / 2)]!;
const g15: number[] = [], over: number[] = [], late: number[] = [];
for (let y = 51; y <= years!; y++) {
  advanceDays(w, addMonths(w.startDay, 12 * y) - w.day);
  // startDay is 1 January
  const now = w.companyIds.map((id) => w.companies[id]!).filter((c) => c.challenge?.sinceDay === w.day);
  const listed = now.filter((c) => c.listed);
  const p0 = listed.map((c) => c.price!);
  for (const c of listed) over.push(trueValuation(w, c) / marketValue(w, c));
  console.log(y, 'signs', now.length, 'listed', listed.length, listed.map((c) => `${c.id}: cash/value ${(balance(w, c.id) / trueValuation(w, c)).toFixed(2)} true/price ${(trueValuation(w, c) / marketValue(w, c)).toFixed(2)}`).join('; '));
  if (listed.length) { advanceDays(w, 15); listed.forEach((c, i) => w.companies[c.id]?.price && g15.push(w.companies[c.id]!.price! / p0[i]!)); }
}
console.log('n', over.length, 'median true/price', med(over).toFixed(3), 'median gain 15 days', med(g15).toFixed(3), 'min', Math.min(...g15).toFixed(3), 'mean', (g15.reduce((a, b) => a + b, 0) / g15.length).toFixed(3), checkInvariants(w).length, Math.round((Date.now() - t0) / 1000) + 's');
