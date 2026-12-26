/** Throwaway: honest founders side by side, only told. */
import { it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import * as F from './founders';
import { able, famous, playFounders, tellOfHonest } from './foundlife';
import { soakSeeds } from './players';
const WHO = [['unknown least', 'least', { start: 'modest' }], ['unknown medium', 'most', { start: 'medium' }], ['able least', 'least', { start: 'modest', arrange: able }], ['famous least', 'least', { start: 'modest', arrange: famous }]] as const;
export function compare(set: Record<string, unknown>, name: string, rule: (capital: 'least' | 'most') => F.FounderRule, seeds: number, whom: readonly string[]): void {
  for (const [path, value] of Object.entries(set)) {
    const keys = path.split('.'); const last = keys.pop()!;
    const parent = keys.reduce((o: any, key) => o?.[key], rawFittizioIt.params.founder as any);
    if (parent?.[last] === undefined) throw new Error(`no parameter ${path}`);
    parent[last] = value;
  }
  for (const [who, capital, options] of WHO) {
    if (!whom.includes(who)) continue;
    it(`${name} ${who}`, () => {
      const games = playFounders(`x ${name} ${who}`, rule(capital), soakSeeds(seeds), options as any);
      tellOfHonest(`HON ${name} | ${who}`, games);
      if (games.length > 0) console.log(`GAM ${name} | ${who} | ${JSON.stringify(games.map((g) => { const s = g.stories[0]; const y = g.years.at(-1)!; return [g.seed, s?.sectorId, s?.firstRound, s?.firstRaised, s?.grown, s?.fate, s?.ended, s && s.back / s.putIn, (y.inHand + y.onPaper + y.grown) / g.start]; }))}`);
    }, 3e6);
  }
}
