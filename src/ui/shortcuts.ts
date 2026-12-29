/** The keyboard: Space stops and restarts time, 1 to 4 set its speed, Ctrl+S (or Cmd+S) saves. */
import type { Speed } from '../worker/protocol';
import { useStore } from './store';

export const RUNNING_SPEEDS = [1, 7, 30, 'max'] as const satisfies readonly Speed[];

/** True where keys already mean something: writing, or choosing in a list. */
function takesKeys(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('input, textarea, select') !== null;
}

/** While the player is confirming something, keys belong to the dialog. */
function isConfirming(): boolean {
  // Some windows are only to look at: time is left as it was, and obeys the keyboard.
  return document.querySelector('[aria-modal="true"]:not([data-time-goes-on])') !== null;
}

function isSpace(e: KeyboardEvent): boolean {
  return e.key === ' ' && !takesKeys(e.target);
}

/** A key that stops time, starts it or sets its speed. */
export const isOfTime = ({ key }: { key: string }): boolean => key === ' ' || RUNNING_SPEEDS[Number(key) - 1] !== undefined;

function onKeyDown(e: KeyboardEvent): void {
  const { client, togglePause, setSpeed, quickSave } = useStore.getState();
  if (client !== null && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 's') {
    // Never the browser's own, which would save the page.
    e.preventDefault();
    if (!e.repeat && !isConfirming()) void quickSave();
    return;
  }
  if (client === null || isConfirming() || e.ctrlKey || e.altKey || e.metaKey) return;
  if (isSpace(e)) {
    e.preventDefault();
    if (!e.repeat) togglePause();
    return;
  }
  const speed = RUNNING_SPEEDS[Number(e.key) - 1];
  if (speed !== undefined && !takesKeys(e.target)) setSpeed(speed);
}

/** Space must not also press the button in focus, which happens when the key is released. */
function onKeyUp(e: KeyboardEvent): void {
  if (useStore.getState().client !== null && !isConfirming() && isSpace(e)) e.preventDefault();
}

/** Returns the function that stops listening. */
export function listenToShortcuts(): () => void {
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
}
