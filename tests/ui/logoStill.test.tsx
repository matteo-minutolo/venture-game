// @vitest-environment jsdom
/** Nothing is worked out for the logos while a list is moving; and what they are drawn with is asked for until it comes. */
import { act, cleanup, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

const work = vi.hoisted(() => ({ made: [] as number[], isDown: false, asked: 0, spent: 0 }));
vi.mock('../../src/logos/v2/generate', async (original) => {
  const real = await original<typeof import('../../src/logos/v2/generate')>();
  return { ...real, companyLogo: (...of: Parameters<typeof real.companyLogo>) => { work.made.push(of[1]); work.spent += 4; return real.companyLogo(...of); } };
});
vi.mock('../../src/logos/v2/packs', async (original) => {
  const real = await original<typeof import('../../src/logos/v2/packs')>();
  return {
    ...real,
    hasPack: (style: string) => !work.isDown && real.hasPack(style),
    loadPacks: (styles: readonly string[]) => { work.asked += 1; return work.isDown ? Promise.reject(new Error('no network')) : real.loadPacks(styles); },
  };
});
import { DRAWN_STYLES, loadPacks } from '../../src/logos/v2/packs';
import { GeneratedMark } from '../../src/ui/components/logos/GeneratedMark';

// One clock for all: what is shared by the marks of a page goes on from one test to the next.
beforeAll(async () => {
  await loadPacks(DRAWN_STYLES);
  vi.useFakeTimers();
  // Each logo takes four milliseconds to work out.
  const now = performance.now.bind(performance);
  vi.spyOn(performance, 'now').mockImplementation(() => now() + work.spent);
});
afterAll(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
beforeEach(async () => {
  await vi.advanceTimersByTimeAsync(1000);
  Object.assign(work, { made: [], isDown: false, asked: 0 });
});
afterEach(cleanup);

/** In steps: what is shown changes only at the end of each. */
async function pass(ms: number) {
  for (let left = ms; left > 0; left -= 100) await act(() => vi.advanceTimersByTimeAsync(Math.min(left, 100)));
}
/** A list moves for so long, a little at each frame. */
async function scroll(ms: number) {
  for (let i = 0; i < ms; i += 20) {
    // As in a browser: on the list, and not on what is around it.
    document.body.dispatchEvent(new Event('scroll', { bubbles: false }));
    await pass(20);
  }
}
const mark = (id: number, seed: number) => <GeneratedMark key={id} seed={seed} companyId={id} name={`Alvella${id} Officine`} sector="moda" version={1} size={20} />;
const pictures = () => document.querySelectorAll('img').length;

describe('while a list is moving', () => {
  test('nothing is worked out, and everything is once it rests', async () => {
    await scroll(20);
    const { rerender } = render(<>{[1, 2, 3].map((id) => mark(id, 501))}</>);
    expect(document.querySelectorAll('.waiting')).toHaveLength(3);
    await scroll(600);
    // Rows that have gone by in the meantime are not worked out at all.
    rerender(<>{[3, 4, 5].map((id) => mark(id, 501))}</>);
    await scroll(600);
    expect([work.made, pictures()]).toEqual([[], 0]);
    await pass(1500);
    expect(pictures()).toBe(3);
    expect(new Set(work.made)).toEqual(new Set([3, 4, 5]));
  });

  test('those already drawn are shown at once', async () => {
    const { unmount } = render(<>{mark(1, 502)}</>);
    await pass(1000);
    expect(pictures()).toBe(1);
    unmount();
    await scroll(20);
    render(<>{mark(1, 502)}</>);
    expect(pictures()).toBe(1);
  });

  test('what was in the line waits too', async () => {
    render(<>{Array.from({ length: 60 }, (_, id) => mark(id, 503))}</>);
    await scroll(20);
    const before = work.made.length;
    expect(before).toBeLessThan(60);
    await scroll(400);
    expect(work.made.length).toBe(before);
    await pass(5000);
    expect(pictures()).toBe(60);
  });
});

describe('without the files of the drawings', () => {
  test('they are asked for until they come, however long it takes', async () => {
    work.isDown = true;
    render(<>{mark(1, 504)}</>);
    await pass(200_000);
    expect(pictures()).toBe(0);
    work.isDown = false;
    await pass(31_000);
    expect(pictures()).toBe(1);
  });

  test.each(['online', 'visible'])('at once when there is reason to hope: %s', async (when) => {
    work.isDown = true;
    render(<>{mark(1, when === 'online' ? 505 : 506)}</>);
    await pass(2000);
    work.isDown = false;
    act(() => void (when === 'online' ? window.dispatchEvent(new Event('online')) : document.dispatchEvent(new Event('visibilitychange'))));
    await pass(100);
    expect(pictures()).toBe(1);
  });

  test('nobody asks any more once the marks are gone', async () => {
    work.isDown = true;
    const { unmount } = render(<>{mark(1, 507)}</>);
    await pass(40_000);
    unmount();
    const { asked } = work;
    await pass(200_000);
    act(() => void window.dispatchEvent(new Event('online')));
    expect(work.asked).toBe(asked);
  });
});
