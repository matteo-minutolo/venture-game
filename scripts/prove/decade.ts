/**
 * Ten years of one world, with the engine of a folder, in a process of its own: `decade.ts <folder> <seed>`. Of the folder it asks only the engine and its data, so that a commit that knows nothing of this
 * can be timed too. Two engines that do not play the same game make two worlds of the same seed, one with more in it than the other: hence how many companies there have been, beside the time.
 */
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const YEARS = 10;

/** What one world has taken: seconds elapsed, those the processor worked, and the companies there were at the end of each year, added up. */
export interface Decade { seed: number; elapsed: number; processor: number; companies: number }

interface Engine {
  createWorld: (pack: unknown, options: { seed: number; scale: number }) => { day: number; companyIds: unknown[] };
  loadDataPack: (raw: unknown) => unknown;
  addMonths: (day: number, months: number) => number;
  advanceDays: (world: unknown, days: number) => unknown;
}

async function live(folder: string, seed: number): Promise<Decade> {
  const from = <T>(path: string) => import(pathToFileURL(join(resolve(folder), path)).href) as Promise<T>;
  const { createWorld, loadDataPack, addMonths, advanceDays } = await from<Engine>('src/engine/index.ts');
  const { rawFittizioIt } = await from<{ rawFittizioIt: unknown }>('src/datapacks/fittizio-it/index.ts');
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: 1 });
  const cpu = process.cpuUsage(), start = performance.now();
  let companies = 0;
  for (let year = 0; year < YEARS; year++) {
    advanceDays(w, addMonths(w.day, 12) - w.day);
    companies += w.companyIds.length;
  }
  const elapsed = (performance.now() - start) / 1000, { user, system } = process.cpuUsage(cpu);
  return { seed, elapsed, processor: (user + system) / 1e6, companies };
}

if (process.argv[1]?.endsWith('decade.ts')) console.log(JSON.stringify(await live(process.argv[2]!, Number(process.argv[3]))));
