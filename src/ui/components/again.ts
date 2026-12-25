/** Files that did not come are asked for again until they do, by whoever still needs them. */

/** Pauses before the first new attempts; then one at each beat. */
const AGAIN_MS = [1000, 4000, 15_000];
/** The same for all, so that what many need is asked for once. */
const BEAT_MS = 30_000;

const hoping = new Set<() => void>();
let beat: ReturnType<typeof setInterval> | undefined;
const tryAll = () => { if (document.visibilityState === 'visible') for (const attempt of [...hoping]) attempt(); };

function hope(attempt: () => void): void {
  hoping.add(attempt);
  if (beat !== undefined) return;
  beat = setInterval(tryAll, BEAT_MS);
  // Reasons to believe that the network is back.
  window.addEventListener('online', tryAll);
  document.addEventListener('visibilitychange', tryAll);
}
function giveUp(attempt: () => void): void {
  hoping.delete(attempt);
  if (hoping.size > 0) return;
  clearInterval(beat);
  beat = undefined;
  window.removeEventListener('online', tryAll);
  document.removeEventListener('visibilitychange', tryAll);
}

/** Loads until it succeeds, and says how each attempt went. Returns what makes it stop. */
export function loadUntilHere(load: () => Promise<unknown>, onHere: () => void, onFailed?: () => void): () => void {
  let isGone = false;
  let isLoading = false;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const attempt = () => {
    if (isLoading || isGone) return;
    isLoading = true;
    clearTimeout(timer);
    load().then(() => {
      if (isGone) return;
      stop();
      onHere();
    }, () => {
      isLoading = false;
      if (isGone) return;
      if (failures < AGAIN_MS.length) timer = setTimeout(attempt, AGAIN_MS[failures]);
      failures += 1;
      hope(attempt);
      onFailed?.();
    });
  };
  const stop = () => {
    isGone = true;
    clearTimeout(timer);
    giveUp(attempt);
  };
  attempt();
  return stop;
}
