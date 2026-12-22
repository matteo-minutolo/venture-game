/**
 * A quick look at what a change does to the scripted players, in a minute or two:
 * enough to see the direction, not to prove anything (that is the soak suite's job).
 * Every number is how many times the start a player has at the end; X is bankrupt.
 *
 *   npx tsx scripts/screen.ts prices                 ways to exploit a price
 *   npx tsx scripts/screen.ts choice                 ways to choose companies
 *   npx tsx scripts/screen.ts careful,outsider --seeds 1,2,3,4 --years 20
 *   ... --set model.reputation.perQualityStar=0.8 --set knowledge.holderStarsHalfWidth=1
 *
 * Only on tuning seeds, never on those of tests/soak (see `soakSeeds`).
 */
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { doublings } from '../tests/soak/doublings';
import { eventRaider } from '../tests/soak/events';
import { playFlipper, TACTICS } from '../tests/soak/flipper';
import { median, playGame, STRATEGIES } from '../tests/soak/players';
import type { StrategyName } from '../tests/soak/players';
import { prelisting } from '../tests/soak/prelisting';

type Outcome = { times: number; bankrupt: boolean };
type Play = (seed: number, years: number) => Outcome;

const game = (rule: Parameters<typeof playGame>[0]): Play => (seed, years) => {
  const { world, ends } = playGame(rule, { seed, start: 'medium', years });
  const { worth, bankrupt } = ends.at(-1)!;
  return { times: worth / world.pack.params.starts.medium.cash, bankrupt };
};
const flipper = (tactics: Partial<typeof TACTICS>): Play => (seed, years) => (
  { times: playFlipper(seed, years, { ...TACTICS, ...tactics }).worth / 500_000_00, bankrupt: false });

const PLAYS: Record<string, Play> = {
  ...Object.fromEntries((Object.keys(STRATEGIES) as StrategyName[]).map((name) => [name, game(name)])),
  doublings: game(doublings),
  prelisting: game(prelisting),
  replaceCeo: game(eventRaider({ kinds: ['replaceCeo'], patience: 0 })),
  flipper: flipper({}),
  bigRounds: flipper({ part: 0.5, size: 0.5, cheap: 1.02 }),
};
const SETS: Record<string, string> = {
  prices: 'replaceCeo,flipper,bigRounds,prelisting',
  choice: 'careful,outsider,momentum',
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    seeds: { type: 'string', default: '1,2,3,4' },
    years: { type: 'string', default: '5' },
    set: { type: 'string', multiple: true, default: [] },
    /** One game, played by a process of its own. */
    one: { type: 'boolean', default: false },
  },
});
const years = Number(values.years);
const seeds = values.seeds.split(',').map(Number);
const names = positionals.flatMap((name) => (SETS[name] ?? name).split(','));
const unknown = names.filter((name) => !(name in PLAYS));
if (names.length === 0 || unknown.length > 0) {
  throw new Error(`unknown: ${unknown.join() || 'nothing asked'}; choose from ${[...Object.keys(SETS), ...Object.keys(PLAYS)].join()}`);
}

/** Changes a parameter that exists, by its path in params.json. */
function override(setting: string): void {
  const [path, value] = setting.split('=') as [string, string];
  const keys = path.split('.');
  const last = keys.pop()!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a path given by hand
  const parent = keys.reduce((o: any, key) => o?.[key], rawFittizioIt.params as any);
  if (parent?.[last] === undefined) throw new Error(`no parameter ${path}`);
  parent[last] = JSON.parse(value);
}

if (values.one) {
  values.set.forEach(override);
  console.log(JSON.stringify(PLAYS[names[0]!]!(seeds[0]!, years)));
} else {
  const self = fileURLToPath(import.meta.url);
  const settings = values.set.flatMap((s) => ['--set', s]);
  const tasks = names.flatMap((name) => seeds.map((seed) => ({ name, seed })));
  const outcomes = new Map<string, Outcome>();
  const work = async () => {
    for (let task = tasks.shift(); task !== undefined; task = tasks.shift()) {
      const { name, seed } = task;
      const { stdout } = await promisify(execFile)('npx', [
        'tsx', self, name, '--one', '--seeds', String(seed), '--years', String(years), ...settings,
      ]);
      outcomes.set(`${name} ${seed}`, JSON.parse(stdout.trim().split('\n').at(-1)!) as Outcome);
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, work));
  for (const name of names) {
    const all = seeds.map((seed) => outcomes.get(`${name} ${seed}`)!);
    console.log(
      name.padEnd(11), `${years}y median ${median(all.map((o) => o.times)).toFixed(2)} |`,
      all.map((o) => `${o.times.toFixed(2)}${o.bankrupt ? 'X' : ''}`).join(' '),
    );
  }
}
