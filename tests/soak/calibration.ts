/** Throwaway: the same games with other numbers, only told. */
import { it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import * as F from './founders';
import { able, famous, playFounders, tellOfHonest } from './foundlife';
import { soakSeeds } from './players';
export function calibrate(name: string, set: Record<string, unknown>, honest: number, tricks: number): void {
  for (const [path, value] of Object.entries(set)) {
    const keys = path.split('.'); const last = keys.pop()!;
    const parent = keys.reduce((o: any, key) => o?.[key], rawFittizioIt.params.founder as any);
    if (parent?.[last] === undefined) throw new Error(`no parameter ${path}`);
    parent[last] = value;
  }
  const honestOnes = [
    ['unknown least modest', F.founder({ capital: 'least' }), { start: 'modest' }], ['unknown most medium', F.founder({ capital: 'most' }), { start: 'medium' }],
    ['able least modest', F.founder({ capital: 'least' }), { start: 'modest', arrange: able }], ['famous least modest', F.founder({ capital: 'least' }), { start: 'modest', arrange: famous }],
  ] as const;
  for (const [what, rule, options] of honestOnes) it(`${name} ${what}`, () => { tellOfHonest(`HON ${name} | ${what}`, playFounders(`x ${name} ${what}`, rule, soakSeeds(what.startsWith("unknown") ? honest : Math.min(honest, 16)), options)); }, 3e6);
  const ALL = { chooses: true, waits: true, adds: true, raises: true, leads: true };
  const tricksOnes = [
    ['buyBack', F.buyBackAndClose, { start: 'medium', arrange: famous }], ['ownMoneyAdder', F.ownMoneyAdder, { start: 'medium', arrange: famous }],
    ['raiseClose famous', F.raiseAndClose, { arrange: famous }], ['raiseClose unknown', F.raiseAndClose, {}], ['ownPayer famous', F.ownPayer, { arrange: famous }], ['ownPayer unknown', F.ownPayer, {}],
    ['serial famous', F.serialFounder(ALL), { arrange: famous }], ['serial modest', F.serialFounder(ALL), {}], ['serial medium', F.serialFounder(ALL), { start: 'medium' }],
    ['selfBuyer famous', F.selfBuyer({}), { start: 'medium', arrange: famous }], ['ideaSeller', F.ideaSeller, {}], ['flip', F.flipFounder({ weeks: 5 }), {}], ['poolPlayer', F.poolPlayer, { start: 'medium' }],
  ] as const;
  for (const [what, rule, options] of tricksOnes) it(`${name} trick ${what}`, () => {
    const games = playFounders(`x ${name} ${what}`, rule, soakSeeds(tricks), options as any);
    if (games.length === 0) return;
    const list = (of: (g: (typeof games)[number]) => number) => games.map((g) => of(g).toFixed(2)).join(' ');
    const closed = games.flatMap(({ stories }) => stories.filter(({ fate }) => fate === 'liquidated').map(({ back, putIn }) => back / putIn));
    console.log(`TRK ${name} | ${what} | hand2 ${list((g) => g.years[1]!.inHand / g.start)} | hand5 ${list((g) => g.years[4]!.inHand / g.start)} | without grown ${list((g) => g.years[4]!.fromIdeas / g.start)} | back/put ${list((g) => g.backEarly / Math.max(1, g.putIn))} | best closed ${closed.length === 0 ? '-' : Math.max(...closed).toFixed(2)} | against ${games.map((g) => g.closedAgainst).join('')} own ${games.map((g) => g.toOwnHands + g.boughtByOwn).join('')} cheap ${games.map((g) => g.did['cheap subscriptions beyond their part'] ?? 0).join('')}`);
  }, 3e6);
}
