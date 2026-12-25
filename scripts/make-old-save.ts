/**
 * Makes a save with the engine of another checkout, for the fixtures of the published
 * versions: `npx tsx scripts/make-old-save.ts <path-to-a-checkout> <out.vgsave>`.
 * A year and a bit of a small world, with a player who holds listed shares; the file
 * has the format of `src/storage/file.ts`. Fixtures are made this way, never by hand.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const [checkout, out] = process.argv.slice(2);
if (checkout === undefined || out === undefined) {
  console.error('usage: npx tsx scripts/make-old-save.ts <path-to-a-checkout> <out.vgsave>');
  process.exit(1);
}

const from = (path: string) => import(pathToFileURL(resolve(checkout, path)).href);
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine of another version has no type here */
const engine: any = await from('src/engine/index.ts');
const { rawFittizioIt }: any = await from('src/datapacks/fittizio-it/index.ts');

const w = engine.createWorld(engine.loadDataPack(rawFittizioIt), { seed: 77, scale: 0.05 });
engine.addPlayer(w, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large' });
const companyId = w.companyIds.find((id: number) => w.companies[id].listed);
if (companyId === undefined) throw new Error('no listed company to buy shares of');
const bought = engine.applyCommand(w, { c: 'tradeListed', companyId, side: 'buy', shares: 100 });
if (!bought.ok) throw new Error(`the player could not buy: ${bought.error}`);
engine.advanceDays(w, 400);
/* eslint-enable @typescript-eslint/no-explicit-any */

const text: string = engine.serialize(w);
writeFileSync(out, gzipSync(text));
console.log(`version ${JSON.parse(text).version}, day ${w.day}, ${w.companyIds.length} companies -> ${out}`);
