import { execFileSync } from 'node:child_process';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { advanceDay, createWorld, loadDataPack } from '../src/engine';

const [what, seed, reach, scale, before, days] = process.argv.slice(2);
if (what === 'run') {
  const raw = structuredClone(rawFittizioIt) as unknown as { params: { holding: { reach: string } } };
  raw.params.holding.reach = reach!;
  const w = createWorld(loadDataPack(raw), { seed: Number(seed), scale: Number(scale) });
  for (let i = 0; i < Number(before); i++) advanceDay(w);
  let years = 0;
  const start = process.cpuUsage();
  for (let i = 0; i < Number(days); i++) { advanceDay(w); years += w.companyIds.length / 365; }
  const { user, system } = process.cpuUsage(start);
  console.log(JSON.stringify([(user + system) / 1000 / years, w.holdingIds.length]));
} else {
  for (const [size, first, count, start, length] of [[8, 71, 6, 500, 365], [1, 101, 20, 900, 900]] as const) {
    const logs: number[] = [], sums = { player: 0, world: 0 };
    for (let one = first; one < first + count; one++) {
      const found: Record<string, [number, number]> = {};
      for (const mode of one % 2 ? ['world', 'player'] : ['player', 'world']) {
        found[mode] = JSON.parse(execFileSync(process.execPath, [...process.execArgv, process.argv[1]!, 'run', ...[one, mode, size, start, length].map(String)], { encoding: 'utf8' })) as [number, number];
      }
      const [none, some] = [found.player![0], found.world![0]];
      logs.push(Math.log(some / none));
      sums.player += none;
      sums.world += some;
      console.log(`BORN scale ${size} seed ${one} holdings ${found.world![1]} without ${none.toFixed(3)} with ${some.toFixed(3)} x${(some / none).toFixed(3)}`);
    }
    const mean = logs.reduce((a, b) => a + b, 0) / logs.length, sd = Math.sqrt(logs.reduce((a, b) => a + (b - mean) ** 2, 0) / (logs.length - 1));
    console.log(`BORN scale ${size} mean x${Math.exp(mean).toFixed(3)} +-${(sd / Math.sqrt(logs.length)).toFixed(3)} of sums x${(sums.world / sums.player).toFixed(3)}`);
  }
}
