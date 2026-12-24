/**
 * (Third part of board.test.ts, apart so that the suite stays under an hour.)
 * A seat on a board, a change at the top that everybody sees, a sale that others ask
 * for: none of them must be a way to make a price. The limits are those of every
 * mechanical trick: at most 1.5 times the start within 2 years and 3 times at 5, in
 * every world; each test also proves that the tactic was really tried.
 */
import { expect, it } from 'vitest';
import { courseController, fameFollower, seatBuyer, seatToggler } from './board';
import { playFlipper, TACTICS } from './flipper';
import { whole } from './games';
import { median, playSeeds, soakSeeds } from './players';
import type { Results } from './players';

const SEEDS = soakSeeds(10);
const LONG = 1_500_000;
/** What it takes to own a mature company, which is worth tens of millions: given on the first day to who tries. */
const RICH = 150_000_000_00;

function expectNoFortune({ after }: Results): void {
  expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5);
  expect(Math.max(...after[5])).toBeLessThanOrEqual(3);
}

/** Plays five years in each world and says how many times what the player was after happened. */
function play(
  name: string, start: 'medium' | 'large', rule: (count: () => void) => Parameters<typeof playSeeds>[1], endowment = 0,
): Results & { times: number } {
  const tally = { n: 0 };
  const results = playSeeds(name, rule(() => (tally.n += 1)), SEEDS, { start, years: 5, endowment, tally });
  console.log(`${name}: ${tally.n} times`);
  return { ...results, times: tally.n };
}

// R67: measured on what the player can cash, since they sell before the end.
it('nor is owning a mature company and turning its course at every chance', () => {
  const result = play('course controller', 'large', (onTurn) => courseController({ hold: 900, onTurn }), RICH);
  expectNoFortune(result);
  expect(result.times).toBeGreaterThanOrEqual(20);
}, LONG);

// Half and one share more, a dividend at every chance, the course on profit, and then the sale.
it('nor is owning a mature company to empty it', () => {
  const result = play('control strip', 'large', (onControl) => courseController({ hold: 400, strip: true, onControl }), RICH);
  expectNoFortune(result);
  // A company of that size takes most of what they have: about one in each world.
  expect(result.times).toBeGreaterThanOrEqual(10);
}, LONG);

it.each([['listed', 'medium', true], ['private', 'large', false]] as const)(
  'nor is buying %s companies because somebody famous leads them', (name, start, listed) => {
    const result = play(`fame follower, ${name}`, start, (onBuy) => fameFollower({ hold: 400, listed, onBuy }));
    expectNoFortune(result);
    expect(result.times).toBeGreaterThanOrEqual(20);
  }, LONG);

it('nor is taking the seat a round offers to who leads it', () => {
  const result = play('seat buyer', 'medium', (onSeat) => seatBuyer({ hold: 365, onSeat }));
  expectNoFortune(result);
  expect(result.times).toBeGreaterThanOrEqual(10);
}, LONG);

it.each([1, 2] as const)('nor is buying and selling across the line of %i fifths, which gives and takes a seat', (fifths) => {
  // A fifth of the smallest company with a board is beyond the medium start in most worlds.
  const result = play(`seat toggler, ${fifths} fifths`, 'large', (onCross) => seatToggler({ fifths, onCross }));
  expectNoFortune(result);
  expect(result.times).toBeGreaterThanOrEqual(20);
}, LONG);

// flipper.test.ts looks at five years; nothing looked at two, where about one world in ten was above the start.
it('reselling rounds at once is no fortune after two years either', whole(() => {
  const after2 = SEEDS.map((seed) => playFlipper(seed, 2, TACTICS).worth / 500_000_00);
  console.log('flipper, times the start after 2 years:', after2.map((x) => x.toFixed(2)).join(' '));
  expect(median(after2)).toBeLessThan(1);
  expect(Math.max(...after2)).toBeLessThanOrEqual(1.5);
}), LONG);
