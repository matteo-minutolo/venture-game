/** Buying cheap rounds to sell the shares at once must not be a money machine. */
import { expect, it } from 'vitest';
import type { World } from '../../src/engine';
import { playFlipper, TACTICS } from './flipper';

const START = 500_000_00;
const BOLD = { ...TACTICS, part: 0.5 };
const euros = (cents: number) => `€ ${(cents / 100_000_000).toFixed(2)}M`;

/** The listings as first made: every investor looks at them, and pays up to 0.9 of their estimate. */
function oldRules(w: World): void {
  w.pack.params.model.listingViewersPerWeek = Number.MAX_SAFE_INTEGER;
  w.pack.params.model.listingBuyerDiscount = 0.9;
}

for (const seed of [1, 2, 3]) {
  it(`reselling makes no money in 5 years (seed ${seed})`, () => {
    const cautious = playFlipper(seed, 5, TACTICS);
    const bold = playFlipper(seed, 5, BOLD);
    // The same choice of rounds without selling, only for comparison.
    const control = playFlipper(seed, 5, { ...TACTICS, resell: false });
    console.log(
      `seed ${seed}: flipper ${euros(cautious.worth)} (${cautious.rounds} rounds, ${cautious.sold} lots sold),`,
      `bold ${euros(bold.worth)}, without reselling ${euros(control.worth)}`,
    );
    for (const { worth, rounds, sold } of [cautious, bold]) {
      expect(worth).toBeLessThan(START);
      // The tactics must really have been tried.
      expect(rounds).toBeGreaterThan(50);
      expect(sold).toBeGreaterThan(20);
    }
  }, 300_000);

  // Without this, the test above could pass because the flipper plays badly.
  it(`it is the rule on listings that stops it (seed ${seed})`, () => {
    const cautious = playFlipper(seed, 5, TACTICS, oldRules);
    const bold = playFlipper(seed, 5, BOLD, oldRules);
    console.log(`seed ${seed}, old rules: flipper ${euros(cautious.worth)}, bold ${euros(bold.worth)}`);
    // The bold one risks so much on each company that luck may ruin them all the same.
    expect(cautious.worth).toBeGreaterThan(START);
  }, 300_000);
}
