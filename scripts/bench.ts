import { execFileSync } from 'node:child_process';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { advanceDay, createWorld, loadDataPack } from '../src/engine';

const [what, seed, reach] = process.argv.slice(2);
if (what === 'run') {
  const raw = structuredClone(rawFittizioIt) as unknown as { params: { holding: { reach: string } } };
  raw.params.holding.reach = reach!;
  const w = createWorld(loadDataPack(raw), { seed: Number(seed), scale: 1 });
  for (let i = 0; i < 1100; i++) advanceDay(w);
  let years = 0;
  const start = process.cpuUsage();
  for (let i = 0; i < 1100; i++) { advanceDay(w); years += w.companyIds.length / 365; }
  const { user, system } = process.cpuUsage(start);
  console.log(JSON.stringify([(user + system) / 1000 / years, w.holdingIds.length]));
} else {
  const logs: number[] = [];
  for (const one of [1, 61, 62, 63, 64, 65, 66, 67]) {
    const least: Record<string, number> = { player: Infinity, world: Infinity };
    let holdings = 0;
    for (let turn = 0; turn < 3; turn++) for (const mode of turn % 2 ? ['world', 'player'] : ['player', 'world']) {
      const [ms, n] = JSON.parse(execFileSync(process.execPath, [...process.execArgv, process.argv[1]!, 'run', String(one), mode], { encoding: 'utf8' })) as [number, number];
      least[mode] = Math.min(least[mode]!, ms);
      if (mode === 'world') holdings = n;
    }
    logs.push(Math.log(least.world! / least.player!));
    console.log(`BORN seed ${one} holdings ${holdings} without ${least.player!.toFixed(3)} with ${least.world!.toFixed(3)} ms per company-year x${(least.world! / least.player!).toFixed(3)}`);
  }
  const mean = logs.reduce((a, b) => a + b, 0) / logs.length, sd = Math.sqrt(logs.reduce((a, b) => a + (b - mean) ** 2, 0) / (logs.length - 1));
  console.log(`BORN mean x${Math.exp(mean).toFixed(3)} +-${(sd / Math.sqrt(logs.length)).toFixed(3)}`);
}
