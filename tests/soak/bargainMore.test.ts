/** Temporary: the comparison with who takes the first word, in other worlds and more of them. */
import { expect, it } from 'vitest';
import { newTeam } from './bargainPlay';
import { ledBy } from './founders';
import { against, famous, headOfThree, playFounders } from './foundlife';
import { soakSeeds } from './players';

it('a new team, more worlds', () => {
  const play = (bargains?: 'boldly' | 'wisely') => playFounders(`a new team ${bargains}`, newTeam(bargains), soakSeeds(120), { start: 'medium', years: 5, arrange: headOfThree });
  const asked = play();
  for (const how of ['boldly', 'wisely'] as const) {
    const games = play(how);
    for (const years of [1, 2, 3, 4, 5]) expect(against(`team, ${how}`, games, asked, years).mean).toBeLessThanOrEqual(1.15);
  }
}, 3_000_000);

it('a month later, other worlds', () => {
  const play = (bargains?: 'boldly' | 'wisely') => playFounders(`later ${bargains}`, ledBy('anybody', { later: 5, ...(bargains !== undefined && { bargains }) }), soakSeeds(60), { start: 'medium', years: 20, arrange: famous, endowment: 10_000_000_00 });
  const asked = play();
  for (const how of ['boldly', 'wisely'] as const) {
    const games = play(how);
    for (const years of [5, 10, 15, 20]) expect(against(`later, ${how}`, games, asked, years).mean).toBeLessThanOrEqual(1.15);
  }
}, 3_000_000);
