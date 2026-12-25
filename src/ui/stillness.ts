/**
 * Whether something on the page is being scrolled. Then all of the time is for moving: logos and faces are worked out and
 * painted once it rests, for what is still in view.
 */
import { useEffect, useState } from 'react';

/** At rest after so long without moving: a little more than there is between two turns of a wheel. */
const REST_MS = 150;

let movedAt = -Infinity;
let timer: ReturnType<typeof setTimeout> | undefined;
const waiting = new Set<() => void>();

// On its way down to the list that moves: this event does not come up from it.
if (typeof document !== 'undefined') document.addEventListener('scroll', () => { movedAt = performance.now(); }, { capture: true, passive: true });

const left = () => movedAt + REST_MS - performance.now();
export const isMoving = (): boolean => left() > 0;

function look(): void {
  if (isMoving()) {
    timer = setTimeout(look, left());
    return;
  }
  timer = undefined;
  const all = [...waiting];
  waiting.clear();
  for (const act of all) act();
}

/** Does it once nothing moves. Returns what takes it back. */
export function whenStill(act: () => void): () => void {
  waiting.add(act);
  timer ??= setTimeout(look, Math.max(0, left()));
  return () => { waiting.delete(act); };
}

/** False for what comes on show while something moves, until it rests; true from then on. */
export function useStill(): boolean {
  const [isStill, setStill] = useState(() => !isMoving());
  useEffect(() => (isStill ? undefined : whenStill(() => setStill(true))), [isStill]);
  return isStill;
}
