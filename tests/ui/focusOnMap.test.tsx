// @vitest-environment jsdom
/** Where the keyboard goes once what it was on has gone: found again however late the page comes, never taken from the player, and nothing left running behind. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { focusOnMap } from '../../src/ui/components/group/focusOnMap';

const at = () => (document.activeElement as HTMLElement).id;
const map = '<main><h1 id="title" tabindex="-1">Gruppo</h1><div data-testid="group-map"><button id="box" tabindex="0"></button></div><button id="other"></button></main>';
beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

test('waits for the map however long the page takes, and again if it is drawn anew', () => {
  focusOnMap();
  vi.advanceTimersByTime(3000);
  document.body.innerHTML = map;
  vi.advanceTimersByTime(100);
  expect(at()).toBe('box');
  document.body.innerHTML = map;
  vi.advanceTimersByTime(100);
  expect(at()).toBe('box');
});

test('takes it from nothing, and from nobody who has done something meanwhile', () => {
  document.body.innerHTML = map;
  document.getElementById('other')!.focus();
  focusOnMap();
  vi.advanceTimersByTime(200);
  expect(at()).toBe('other');
  focusOnMap();
  (document.activeElement as HTMLElement).blur();
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  vi.advanceTimersByTime(10_000);
  expect(document.activeElement).toBe(document.body);
});

test('ends by itself, and at once where there is no page any more', () => {
  document.body.innerHTML = map;
  focusOnMap();
  vi.advanceTimersByTime(10_000);
  expect(vi.getTimerCount()).toBe(0);
  focusOnMap();
  for (const name of ['document', 'addEventListener', 'removeEventListener']) vi.stubGlobal(name, undefined);
  try {
    expect(() => vi.advanceTimersByTime(200)).not.toThrow();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});
