/** Which part of what an ally of the great families comes to in a century is of the weddings, and which of how they live. */
import { expect, it } from 'vitest';
import { dynast, playDynasties } from './dynasties';
import { allyWhoBuysNothing } from './houseTricks';
import type { World } from '../../src/engine/types';
import type { HouseRule } from './houseTricks';
import { soakSeeds } from './players';

const line = (rule: HouseRule) => ({ ...dynast, life: (count: (what: string, times?: number) => void) => rule({ count, from: new Set() }) });
it('played', () => {
  const options = { years: 100, endowment: 50_000_000_00 }, seeds = soakSeeds(30);
  const of = (money: number) => ({ ...options, adjust: (w: World) => { w.pack.params.houses.ways.marriedOutMoney = money; } });
  const a = playDynasties('marries into them and buys nothing, with nothing from those they marry', line(allyWhoBuysNothing), seeds, of(0));
  const b = playDynasties('marries into them and buys nothing, with the money', line(allyWhoBuysNothing), seeds, of(1));
  expect(a.length).toBe(b.length);
}, 6_000_000);
