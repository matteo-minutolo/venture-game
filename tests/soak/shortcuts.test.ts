/**
 * Rules of thumb that anyone could follow must not make a fortune almost surely:
 * the prices of private shares already count the stars that everybody sees. The
 * rules are split among files, which run side by side.
 */
import { expect, it } from 'vitest';
import { median, playSeeds, soakSeeds } from './players';

it('the careful choice of whoever judges from outside does not multiply the money by more than 8 in 20 years', () => {
  expect(median(playSeeds('outsider', 'outsider', soakSeeds(20)).after[20])).toBeLessThanOrEqual(8);
}, 2_400_000);
