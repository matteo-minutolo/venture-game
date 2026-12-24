/** Neither a listing nor a new stage may be the moment in which a price jumps for whoever saw it coming. */
import { expect, it } from 'vitest';
import { playSeeds, soakSeeds } from './players';
import { prelisting } from './prelisting';
import { gateWaiter } from './stages';

it('buying despised companies just before they are listed is no quick fortune', () => {
  const { after, bought } = playSeeds('prelisting', prelisting, soakSeeds(10), { years: 5 });
  expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
  // The tactics must really have been tried.
  expect(Math.min(...bought)).toBeGreaterThan(5);
}, 1_200_000);

it('nor is buying them just before they pass to the next stage', () => {
  const tally = { n: 0 };
  const { after } = playSeeds('waiting by the gates', gateWaiter(() => (tally.n += 1)), soakSeeds(10), { years: 5, tally });
  expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
  expect(tally.n).toBeGreaterThan(50);
}, 1_200_000);
