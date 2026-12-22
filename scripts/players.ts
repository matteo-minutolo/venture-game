/**
 * Measures what each scripted player of tests/soak/players.ts makes of a start.
 * Every number is in millions of euros: net worth and, in brackets, cash; X is bankrupt.
 *
 *   npx tsx scripts/players.ts --strategy careful --start medium --years 30 --seeds 1,2,3,4,5
 *   ... --salary 0    with that many euros a month, in place of the start's own
 */
import { parseArgs } from 'node:util';
import { playGame, STRATEGIES } from '../tests/soak/players';
import type { StrategyName } from '../tests/soak/players';
import type { PlayerSetup } from '../src/engine';

const { values } = parseArgs({
  options: {
    strategy: { type: 'string', default: Object.keys(STRATEGIES).join() },
    start: { type: 'string', default: 'medium' },
    years: { type: 'string', default: '30' },
    seeds: { type: 'string', default: '1,2,3,4,5' },
    salary: { type: 'string' },
  },
});
const start = values.start as PlayerSetup['start'];
const millions = (cents: number) => (cents / 100_000_000).toFixed(2);

for (const strategy of values.strategy.split(',') as StrategyName[]) {
  for (const seed of values.seeds.split(',').map(Number)) {
    const { ends } = playGame(strategy, {
      seed, start, years: Number(values.years),
      adjust: (w) => {
        if (values.salary !== undefined) w.pack.params.starts[start].salary = Number(values.salary) * 100;
      },
    });
    const shown = ends.filter(({ year }) => year === 5 || year % 10 === 0).map(
      (e) => `${e.year}y ${millions(e.worth)} (${millions(e.cash)})${e.bankrupt ? ' X' : ''}`,
    );
    console.log(strategy, start, `seed ${seed}:`, shown.join('  '), ` tax ${millions(ends.at(-1)!.taxPaid)}`);
  }
}
