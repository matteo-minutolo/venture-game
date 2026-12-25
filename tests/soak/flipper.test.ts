/** Buying cheap rounds to sell the shares at once must not be a money machine. */
import { expect, it } from 'vitest';
import type { World } from '../../src/engine';
import { playFlipper, TACTICS } from './flipper';
import { whole } from './games';
import { soakSeeds } from './players';

const START = 500_000_00;
const BOLD = { ...TACTICS, part: 0.5 };
const euros = (cents: number) => `€ ${(cents / 100_000_000).toFixed(2)}M`;

/** The listings as first made: every investor looks at them, and pays up to 0.9 of their estimate. */
function oldRules(w: World): void {
  w.pack.params.model.listingViewersPerWeek = Number.MAX_SAFE_INTEGER;
  w.pack.params.model.listingBuyerDiscount = 0.9;
}

for (const seed of soakSeeds(3)) {
  it(`reselling makes no money in 5 years (seed ${seed})`, whole(() => {
    // Both take every bid they receive.
    const cautious = playFlipper(seed, 5, TACTICS);
    const bold = playFlipper(seed, 5, BOLD);
    // The same choice of rounds without selling, only for comparison.
    const control = playFlipper(seed, 5, { ...TACTICS, resell: false });
    console.log(
      `seed ${seed}: flipper ${euros(cautious.worth)} (${cautious.rounds} rounds, ${cautious.sold} lots sold,`,
      `${cautious.bids} of them to bidders), bold ${euros(bold.worth)} (${bold.bids} to bidders),`,
      `without reselling ${euros(control.worth)}`,
    );
    for (const { worth, rounds, sold, bids } of [cautious, bold]) {
      expect(worth).toBeLessThan(START);
      // The tactics must really have been tried.
      expect(rounds).toBeGreaterThan(50);
      expect(sold).toBeGreaterThan(20);
      expect(bids).toBeGreaterThan(10);
    }
  }), 300_000);

  it(`nor does taking only the bids that pay well, or none (seed ${seed})`, whole(() => {
    const dear = playFlipper(seed, 5, { ...TACTICS, bids: 'dear' });
    const none = playFlipper(seed, 5, { ...TACTICS, bids: 'none' });
    console.log(
      `seed ${seed}: taking only dear bids ${euros(dear.worth)} (${dear.bids} taken),`,
      `taking none ${euros(none.worth)}`,
    );
    expect(dear.worth).toBeLessThan(START);
    expect(none.worth).toBeLessThan(START);
    expect(dear.bids).toBeGreaterThan(0);
  }), 300_000);

  it(`nor does choosing rounds that are large for the company, whose money comes in at once (seed ${seed})`, whole(() => {
    for (const tactics of [TACTICS, BOLD]) {
      const { worth, rounds, sold } = playFlipper(seed, 5, { ...tactics, size: 0.5, cheap: 1.02 });
      console.log(`seed ${seed}: large rounds, ${tactics.part} of the cash in each: ${euros(worth)} (${rounds} rounds, ${sold} sold)`);
      expect(worth).toBeLessThan(START);
      expect(rounds).toBeGreaterThan(50);
      expect(sold).toBeGreaterThan(10);
    }
  }), 300_000);

  // Without this, the test above could pass because the flipper plays badly.
  it(`it is the rule on listings that stops it (seed ${seed})`, whole(() => {
    // Without the bids, which came later and pay less than those listings did.
    const cautious = playFlipper(seed, 5, { ...TACTICS, bids: 'none' }, oldRules);
    const bold = playFlipper(seed, 5, { ...BOLD, bids: 'none' }, oldRules);
    console.log(`seed ${seed}, old rules: flipper ${euros(cautious.worth)}, bold ${euros(bold.worth)}`);
    expect(cautious.worth).toBeGreaterThan(START);
    expect(bold.worth).toBeGreaterThan(START);
  }), 300_000);
}
