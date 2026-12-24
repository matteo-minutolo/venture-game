import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
const root = pathToFileURL(process.argv[2] + '/').href;
const { smallWorld } = await import(root + 'tests/engine/helpers.ts'); const e = await import(root + 'src/engine/index.ts');
for (const seed of [657, 658]) {
  const w = smallWorld(seed, 0.12);
  e.addPlayer(w, { firstName: 'A', lastName: 'B', sex: 'f', age: 30, start: 'large' });
  const hs = [];
  for (const y of [10, 20, 30]) { e.advanceDays(w, e.addMonths(w.startDay, 12 * y) - w.day); hs.push(createHash('sha1').update(JSON.stringify({ ...w, pack: null, past: Object.values(w.past).map((p: any) => ({ ...p, wealth: null })) })).digest('hex').slice(0, 10)); }
  console.log(seed, hs.join(' '));
}
