import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { addPlayer, advanceDay, createWorld, deserialize, loadDataPack, serialize } from '../src/engine';
import { addWorldGroups } from '../tests/soak/groups';

const DIR = '/tmp/hidden';
const cpu = () => { const { user, system } = process.cpuUsage(); return (user + system) / 1000; };
const [what, file] = process.argv.slice(2);
if (what === 'make') {
  const [, , , , seed, scale] = process.argv;
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: Number(seed), scale: Number(scale) });
  addPlayer(w, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large' });
  const text = serialize(w);
  for (const [g, l] of [[30, 0], [1, 1], [30, 1], [30, 5]] as const) { const one = deserialize(text); addWorldGroups(one, g, l); writeFileSync(`${DIR}/${g}x${l}.json`, serialize(one)); }
} else if (what === 'run') {
  const w = deserialize(readFileSync(file!, 'utf8'));
  for (let i = 0; i < 25; i++) advanceDay(w);
  const start = cpu();
  for (let i = 0; i < 65; i++) advanceDay(w);
  console.log(cpu() - start);
} else {
  mkdirSync(DIR, { recursive: true });
  const again = (...args: string[]) => execFileSync(process.execPath, [...process.execArgv, process.argv[1]!, ...args], { encoding: 'utf8', maxBuffer: 1e8 });
  for (const [scale, seeds, turns] of [[1, 12, 5], [8, 5, 3]] as const) {
    const names = scale < 2 ? ['30x0', '1x1', '30x1', '30x5'] : ['30x0', '1x1', '30x5'];
    const logs = names.map((): number[] => []);
    for (let seed = 21; seed < 21 + seeds; seed++) {
      again('make', String(seed), String(scale));
      const least = names.map(() => Infinity);
      for (let turn = 0; turn < turns; turn++) for (const i of turn % 2 ? names.map((_, j) => names.length - 1 - j) : names.map((_, j) => j)) least[i] = Math.min(least[i]!, Number(again('run', `${DIR}/${names[i]}.json`)));
      least.forEach((ms, i) => logs[i]!.push(Math.log(ms / least[0]!)));
      console.log(`HIDDEN scale ${scale} seed ${seed} ${names.map((n, i) => `${n} ${least[i]!.toFixed(0)} x${(least[i]! / least[0]!).toFixed(3)}`).join('  ')}`);
    }
    logs.forEach((all, i) => {
      const mean = all.reduce((a, b) => a + b, 0) / all.length, sd = Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / (all.length - 1));
      console.log(`HIDDEN scale ${scale} mean ${names[i]} x${Math.exp(mean).toFixed(3)} +-${(sd / Math.sqrt(all.length)).toFixed(3)}`);
    });
  }
}
