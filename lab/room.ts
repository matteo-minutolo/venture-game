// How much the room in a sector moves its prices from one month to the next, and why.
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { addMonths, advanceDays, createWorld, loadDataPack, roomOnPrice } from '../src/engine';
import { smallWorld } from '../tests/engine/helpers';
export function room(seed: number, from: number, to: number, scale: number): string[] {
const log: string[] = [];
const w = scale ? smallWorld(seed, scale) : createWorld(loadDataPack(rawFittizioIt), { seed: seed });
advanceDays(w, addMonths(w.startDay, 12 * from) - w.day);
const f = (id: string) => Math.log(roomOnPrice(w, { sectorId: id, stage: 'mature' } as never));
let was = new Map(w.pack.sectors.map(({ id }) => [id, f(id)])); const moves: number[] = [];
for (let m = 12 * from + 1; m <= 12 * to; m++) {
  const shares = new Map(w.companyIds.map((id) => [id, w.companies[id]!])); const sold = Object.fromEntries(Object.entries(w.markets).map(([k, v]) => [k, v.sold]));
  advanceDays(w, addMonths(w.startDay, m) - w.day);
  for (const { id } of w.pack.sectors) {
    const now = f(id), d = now - was.get(id)!; was.set(id, now); moves.push(d);
    if (Math.abs(d) > 0.05) log.push([(m / 12).toFixed(2), id, 'sold', sold[id]?.toFixed(3), '->', w.markets[id]!.sold!.toFixed(3), 'price x', Math.exp(d).toFixed(3), 'ended:', [...shares.values()].filter((c) => c.sectorId === id && w.companies[c.id] === undefined && c.marketShare > 0.003).map((c) => `${c.marketShare.toFixed(3)} ${w.tombstones[c.id]?.fate}`).join(', ')].join(' '));
  }
}
const a = moves.map(Math.abs).sort((x, y) => x - y); log.push(['months x sectors', a.length, 'median', a[a.length >> 1]!.toFixed(4), 'p90', a[Math.floor(.9 * a.length)]!.toFixed(4), 'p99', a[Math.floor(.99 * a.length)]!.toFixed(4), 'max', a.at(-1)!.toFixed(3), '>5%', a.filter((x) => x > .05).length, 'factor range', Math.min(...was.values()).toFixed(2), Math.max(...was.values()).toFixed(2)].join(' '));

return log;
}
if (process.argv[1]!.endsWith('room.ts')) { const [a, b, c, d] = process.argv.slice(2).map(Number); console.log(room(a!, b!, c!, d!).join('\n')); }
