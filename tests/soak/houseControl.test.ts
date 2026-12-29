/** Which part of what an ally of the great families comes to in a century is of the weddings, and which of how they live. */
import { expect, it } from 'vitest';
import { dynast, playDynasties } from './dynasties';
import { allianceFarmer, ordinary } from './houseTricks';
import type { HouseRule } from './houseTricks';
import { soakSeeds } from './players';

const line = (rule: HouseRule) => ({ ...dynast, life: (count: (what: string, times?: number) => void) => rule({ count, from: new Set() }) });
it('played', () => {
  const options = { years: 100, endowment: 50_000_000_00 }, seeds = soakSeeds(30);
  const a = playDynasties('ordinary, four children', line(ordinary), seeds, options);
  const b = playDynasties('allianceFarmer, with nothing from those they marry', line(allianceFarmer), seeds, { ...options, adjust: (w) => { w.pack.params.houses.ways.marriedOutMoney = 0; } });
  expect(a.length).toBe(b.length);
}, 6_000_000);
