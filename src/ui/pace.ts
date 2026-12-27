/**
 * How often the pages ask while time runs. Their answers are worked out by the very worker that runs the days, so all that is on show asks together, and then lets ten times as long go by as that took:
 * whatever a page costs, time keeps nine tenths of its pace. What opens, and what the player does, is never made to wait, nor is anything once time stands still.
 */
import type { SimClient } from '../worker/client';
import { useStore } from './store';

/** Nothing is asked again sooner than this, however little it takes. */
const REFRESH_MS = 500;
/** So many times what the last answers took. */
const REST = 10;
/** Nor later than this, however long: on a machine so slow what is on show would be of too long ago. */
const LONGEST_MS = 30_000;

export class Pace {
  /** Asked and not answered yet, and since when there has been any. */
  private open = 0;
  private since = 0;
  /** Before then nobody asks again while time runs. */
  private restedAt = 0;
  private askedAt = -Infinity;
  private readonly waiting = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Counts what an answer takes: the questions asked together are answered one after the other, and count once. */
  async count<T>(answer: Promise<T>): Promise<T> {
    const start = performance.now();
    if (this.open++ === 0) this.since = start;
    this.askedAt = start;
    try {
      return await answer;
    } finally {
      const end = performance.now();
      if (--this.open === 0) this.restedAt = Math.min(end + LONGEST_MS, Math.max(this.restedAt, end) + REST * (end - this.since));
      this.arm();
    }
  }

  /** Asks again as soon as it may, with all the others that wait. */
  later(ask: () => void): void {
    this.waiting.add(ask);
    this.arm();
  }

  forget(ask: () => void): void {
    this.waiting.delete(ask);
  }

  private arm(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (this.waiting.size === 0) return;
    const runs = useStore.getState().speed !== 0;
    // While something is still being worked out nobody knows how long it takes.
    if (runs && this.open > 0) return;
    this.timer = setTimeout(() => {
      const asking = [...this.waiting];
      this.waiting.clear();
      for (const ask of asking) ask();
    }, Math.max(0, this.askedAt + REFRESH_MS - performance.now(), runs ? this.restedAt - performance.now() : 0));
  }
}

const paces = new WeakMap<SimClient, Pace>();

/** One for each game: all its pages share it. */
export function paceOf(client: SimClient): Pace {
  const known = paces.get(client);
  if (known !== undefined) return known;
  const pace = new Pace();
  paces.set(client, pace);
  return pace;
}
