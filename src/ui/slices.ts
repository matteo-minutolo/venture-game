/**
 * Work that many parts of a page ask for at once, done a little at a time so that the page never stands still:
 * the first pieces at once, as long as they are quick, and the others in turns of a few milliseconds. Never while a list moves.
 */
import { isMoving, whenStill } from './stillness';

const TURN_MS = 10;
/** Between two turns, for the page to be drawn. */
const REST_MS = 16;

interface Job { work(): void; done(): void }
const waiting = new Set<Job>();
let spent = 0;
let isCounting = false;
let isRunning = false;

/** Whether there is still time to do it now, before the page is drawn. */
export function hasTime(): boolean {
  return waiting.size === 0 && spent < TURN_MS && !isMoving();
}

/** Does it now, and counts how long it took. */
export function now<T>(work: () => T): T {
  const from = performance.now();
  const result = work();
  spent += performance.now() - from;
  if (!isCounting) {
    isCounting = true;
    setTimeout(() => { isCounting = false; spent = 0; });
  }
  return result;
}

/** Does it when its turn comes, then says so. Returns what takes it out of the line. */
export function soon(work: () => void, done: () => void): () => void {
  const job = { work, done };
  waiting.add(job);
  if (!isRunning) {
    isRunning = true;
    whenStill(turn);
  }
  return () => { waiting.delete(job); };
}

function turn(): void {
  if (isMoving()) {
    whenStill(turn);
    return;
  }
  const from = performance.now();
  const made: Job[] = [];
  for (const job of waiting) {
    waiting.delete(job);
    job.work();
    made.push(job);
    if (performance.now() - from >= TURN_MS) break;
  }
  if (waiting.size > 0) setTimeout(turn, REST_MS);
  else isRunning = false;
  for (const job of made) job.done();
}

const onSight = new WeakMap<Element, () => void>();
let eye: IntersectionObserver | null = null;
/** Around the window, and around lists that scroll by themselves where the browser knows how. */
const AHEAD = '400px';

/** Does it when its turn comes after the element has come near the window: a browser takes longer to open a picture than we to make it. */
export function soonSeen(element: Element | null, work: () => void, done: () => void): () => void {
  if (element === null || typeof IntersectionObserver === 'undefined') return soon(work, done);
  eye ??= new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) onSight.get(entry.target)?.();
  }, { rootMargin: AHEAD, scrollMargin: AHEAD } as IntersectionObserverInit);
  let leave: (() => void) | null = null;
  onSight.set(element, () => { eye!.unobserve(element); leave ??= soon(work, done); });
  eye.observe(element);
  return () => { eye!.unobserve(element); onSight.delete(element); leave?.(); };
}
