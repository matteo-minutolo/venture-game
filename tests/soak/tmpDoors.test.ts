/** Temporary: every door, on enough worlds to decide. */
import { expect, it } from 'vitest';
import { against, playFounders } from './foundlife';
import { followedBy, open } from './publicPlay';
import { everyDoor } from './talkPlay';

const SEEDS = [...Array.from({ length: 30 }, (_, i) => 1 + i), ...Array.from({ length: 270 }, (_, i) => 2001 + i)];
it('every door', () => {
  const play = (isShown: boolean) => playFounders(`DOORS ${isShown ? 'known by all' : 'private'}`, everyDoor({ isShown, waits: 104 }), SEEDS, { start: 'medium', years: 20, adjust: open, arrange: followedBy(15_000_000) });
  const [known, hidden] = [play(true), play(false)];
  if (known.length === 0) return;
  for (const [what, from, to] of [['all', 0, 300], ['1-30', 0, 30], ['2001 up', 30, 300]] as const) for (const year of [2, 5, 10, 20]) against(`RESULT doors ${what}`, known.slice(from, to), hidden.slice(from, to), year);
  const worth = (g: (typeof known)[number], y: number) => (g.years[y - 1]!.inHand + g.years[y - 1]!.grown) / g.start;
  console.log(`DATA ${JSON.stringify(known.map((g, i) => [g.seed, ...[2, 5, 10, 20].flatMap((y) => [+worth(g, y).toFixed(3), +worth(hidden[i]!, y).toFixed(3)]), g.did, hidden[i]!.did, +g.fame.last.toFixed(2), +hidden[i]!.fame.last.toFixed(2)]))}`);
  expect(known.length).toBe(300);
}, 6_000_000);
