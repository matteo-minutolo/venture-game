/**
 * The same search, for who would get round what is asked by who is to lead a new company: they found it alone, lead it for a month, and then put the best of all there. No better than to
 * do the same with the best of the month's few. The limits are those of `sought.test.ts`, and were written before any of these games was played.
 */
import { expect, it } from 'vitest';
import { ledBy } from './founders';
import { against, famous, playFounders, triedIn } from './foundlife';
import type { FounderGame } from './foundlife';
import { DAYS_PER_YEAR, soakSeeds } from './players';

const LONG = 3_000_000;
const WORLDS = 60, A_MONTH = 5;

const alive = (games: readonly FounderGame[], years: number) =>
  games.filter(({ stories: [first] }) => first !== undefined && (first.ended === null || first.ended > years * DAYS_PER_YEAR)).length;

it('who founds a company alone, and a month later puts at its head the best of all who would come, does not win the game either', () => {
  const play = (lead: 'best' | 'anybody'): FounderGame[] =>
    playFounders(`a month later, ${lead === 'best' ? 'the best of the month' : 'the best of all'}`, ledBy(lead, { later: A_MONTH }), soakSeeds(WORLDS), { start: 'medium', years: 20, arrange: famous, endowment: 10_000_000_00 });
  const [all, month] = [play('anybody'), play('best')];
  for (const years of [10, 20]) {
    const [some, others] = [alive(all, years), alive(month, years)];
    console.log(`still there after ${years} years: ${some} against ${others}, of ${all.length}`);
    expect(some - Math.sqrt(some + 1.5 ** 2 * others)).toBeLessThanOrEqual(1.5 * others);
    expect(against('a month later, the best of all', all, month, years).mean).toBeLessThanOrEqual(1.5);
  }
  for (const games of [all, month]) expect(triedIn(games, 'head put there')).toBeGreaterThan(games.length / 2);
}, LONG);
