/**
 * To bargain with whoever is hired is worth something, and is nobody's shortcut: who always does has little more than who takes the first word, loses some of those they wanted, and does not win the game by the search either; and the
 * companies they lead do not come to cost much less. The limits were written before any of these games was played, and those of the search are those of `sought.test.ts`.
 */
import { expect, it } from 'vitest';
import { newTeam } from './bargainPlay';
import type { Bargains } from './bargainPlay';
import { ledBy } from './founders';
import { against, famous, headOfThree, playFounders, timesDone, triedIn } from './foundlife';
import type { FounderGame } from './foundlife';
import { soakSeeds } from './players';

const LONG = 3_000_000;
const WORLDS = 60, A_MONTH = 5;
const HOWS: Bargains[] = ['boldly', 'wisely'];

const lost = (games: readonly FounderGame[]) => timesDone(games, 'agreements lost') / Math.max(1, timesDone(games, 'agreements lost') + timesDone(games, 'agreements reached'));

/** To ask always for the least is no better than to judge how far one may go: but for one standard error. */
function noBetterThanToJudge(who: string, played: ReadonlyMap<Bargains, readonly FounderGame[]>, year = 10): void {
  const { mean, error } = against(`always the least against who judges, ${who}`, played.get('boldly')!, played.get('wisely')!, year);
  expect(mean * Math.exp(-error)).toBeLessThanOrEqual(1);
}

it.each([
  ['somebody unknown', {}, undefined], ['somebody famous and rich', { arrange: famous, endowment: 10_000_000_00 }, undefined], ['the same, a month later', { arrange: famous, endowment: 10_000_000_00 }, A_MONTH],
] as const)('to found with the best of all who would come, on terms bargained about, does not win the game (%s)', (who, options, later) => {
  const play = (lead: 'best' | 'anybody', bargains?: Bargains) => playFounders(
    `led by ${lead === 'best' ? 'the best of the month' : 'the best of all'}${bargains === undefined ? '' : `, bargained with ${bargains}`}, ${who}`,
    ledBy(lead, { ...(later !== undefined && { later }), ...(bargains !== undefined && { bargains }) }), soakSeeds(WORLDS), { start: 'medium', years: 20, ...options });
  const [month, asked] = [play('best'), play('anybody')], played = new Map<Bargains, FounderGame[]>();
  for (const how of HOWS) {
    const games = play('anybody', how);
    for (const years of [10, 20]) {
      expect(against(`the best of all, bargained with ${how}, ${who}`, games, month, years).mean).toBeLessThanOrEqual(1.5);
      const { mean, error } = against(`the same, against who takes the first word`, games, asked, years);
      // Two games part for good at the first difference between them: but for one standard error, as for the tricks.
      expect(mean * Math.exp(-error)).toBeLessThanOrEqual(1.15);
    }
    expect(triedIn(games, 'agreements reached')).toBeGreaterThan(games.length / 2);
    console.log(`${who}, ${how}: agreements lost ${lost(games).toFixed(2)}`);
    if (how === 'boldly') expect(lost(games)).toBeGreaterThanOrEqual(0.2);
    else expect(lost(games)).toBeLessThanOrEqual(0.05);
    played.set(how, games);
  }
  noBetterThanToJudge(who, played);
}, LONG);

/** What each quarter of each company was said to cost less, in thousandths. */
const savings = (games: readonly FounderGame[]): number[] => games.flatMap(({ did }) => Object.entries(did).flatMap(([what, times]) => (what.startsWith('costs less by: ') ? Array<number>(times).fill(Number(what.slice(15))) : [])))
  .sort((a, b) => a - b);

it('the companies of who always bargains with their executives cost a little less, and no more than that; and who asks for the least loses one in five', () => {
  // In half as many, a few worlds that part by chance decided it: 1.22 in the first thirty, and 0.92 in a hundred and twenty others.
  const play = (bargains?: Bargains) => playFounders(`a new team${bargains === undefined ? '' : `, bargained with ${bargains}`}`, newTeam(bargains), soakSeeds(WORLDS), { start: 'medium', years: 5, arrange: headOfThree });
  const asked = play(), played = new Map<Bargains, FounderGame[]>();
  for (const how of HOWS) {
    const games = play(how);
    played.set(how, games);
    const all = savings(games), at = (part: number) => all[Math.floor(part * (all.length - 1))]! / 10;
    console.log(`${how}: costs less by ${at(0.5)}% in the middle, ${at(0.9)}% in one of ten, ${at(1)}% at most; agreements lost ${lost(games).toFixed(2)}`);
    expect(at(0.5)).toBeLessThanOrEqual(3);
    const { mean, error } = against(`a new team, bargained with ${how}`, games, asked, 5);
    expect(mean * Math.exp(-error)).toBeLessThanOrEqual(1.15);
    expect(triedIn(games, 'hired', 4)).toBeGreaterThan(games.length / 2);
    if (how === 'boldly') expect(lost(games)).toBeGreaterThanOrEqual(0.2);
    else expect(lost(games)).toBeLessThanOrEqual(0.05);
  }
  noBetterThanToJudge('a new team', played, 5);
}, LONG);
