/** Buying cheap rounds to sell the shares at once must not be a money machine. */
import { expect, it } from 'vitest';
import { playFlipper, TACTICS } from './flipper';

const START = 500_000_00;
const euros = (cents: number) => `€ ${(cents / 100_000_000).toFixed(2)}M`;

// Against the listings as first made, the two flippers ended with € 2.2-2.7M and € 3.2-4.8M.
for (const seed of [1, 2, 3]) it(`reselling does not double the money in 5 years (seed ${seed})`, () => {
  const cautious = playFlipper(seed, 5, TACTICS);
  const bold = playFlipper(seed, 5, { ...TACTICS, part: 0.5 });
  // The same choice of rounds without selling, only for comparison.
  const control = playFlipper(seed, 5, { ...TACTICS, resell: false });
  console.log(
    `seed ${seed}: flipper ${euros(cautious.worth)} (${cautious.rounds} rounds, ${cautious.sold} lots sold),`,
    `bold ${euros(bold.worth)}, without reselling ${euros(control.worth)}`,
  );
  for (const { worth, rounds, sold } of [cautious, bold]) {
    expect(worth).toBeLessThan(2 * START);
    // The tactics must really have been tried.
    expect(rounds).toBeGreaterThan(50);
    expect(sold).toBeGreaterThan(20);
  }
}, 300_000);
