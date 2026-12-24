// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { dayFromIso, isoFromDay } from '../../src/engine/calendar';
import { Autosave } from '../../src/ui/autosave';
import { SaveStatus, SaveTrouble } from '../../src/ui/components/SaveStatus';
import { useStore } from '../../src/ui/store';
import { HEADER } from './helpers';

const initial = useStore.getState();
let autosave: Autosave;
const START = dayFromIso('2027-01-01');
const headerOf = (day: number) => ({ ...HEADER, day, dateIso: isoFromDay(day) });

beforeEach(() => {
  autosave = new Autosave({ pack: () => new Promise(() => {}), write: async () => {}, report() {} }, headerOf(START), 'auto');
  useStore.setState({ autosave, header: headerOf(START), speed: 0 });
  render(<SaveStatus />);
});
afterEach(() => {
  cleanup();
  autosave.stop();
  useStore.setState(initial, true);
});

const word = () => screen.getByTestId('save-status').textContent;
const set = (change: Partial<ReturnType<typeof useStore.getState>>) => act(() => useStore.setState(change));
const day = (n: number) => {
  autosave.tick(headerOf(START + n));
  set({ header: headerOf(START + n) });
};

test('is saved only when time is still and the present is in a save', () => {
  expect(word()).toBe('Salvato');
  day(5);
  expect(word()).toBe('Ultimo salvataggio: 1 gen 2027');
  autosave.kept(1, autosave.mark());
  set({ lastSlot: 1 });
  expect(word()).toBe('Salvato');
  // On the same day, but after something the player has done.
  autosave.acted();
  set({ commands: 1 });
  expect(word()).toBe('Ultimo salvataggio: 6 gen 2027');
});

test('says the same thing from day to day while time runs', () => {
  set({ speed: 30 });
  const words = new Set([word()]);
  for (let n = 1; n < 20; n++) {
    day(n);
    words.add(word());
  }
  expect([...words]).toEqual(['Ultimo salvataggio: 1 gen 2027']);
  // Even on the very day of a save.
  autosave.kept('auto', autosave.mark());
  set({ saving: 'saved' });
  expect(word()).toBe('Ultimo salvataggio: 20 gen 2027');
});

test('says that a save is under way, by itself or by hand', () => {
  day(1);
  set({ saving: 'saving' });
  expect(word()).toBe('Salvataggio…');
  set({ saving: 'saved', savingByHand: true });
  expect(word()).toBe('Salvataggio…');
  set({ savingByHand: false });
  expect(word()).toBe('Ultimo salvataggio: 1 gen 2027');
});

test('says that the last save failed until one goes well, whatever else is true', () => {
  set({ saveProblem: 'storageFull' });
  expect(word()).toBe('Non salvato');
  set({ saving: 'saving' });
  expect(word()).toBe('Non salvato');
  set({ saveProblem: null, saving: 'saved' });
  expect(word()).toBe('Salvato');
  set({ isTaken: true });
  expect(word()).toBe('Non salvato');
});

test('claims nothing for a game that has no save yet', () => {
  autosave = new Autosave({ pack: () => new Promise(() => {}), write: async () => {}, report() {} }, headerOf(START), null);
  set({ autosave });
  expect(word()).toBe('');
});

test('says that nothing is kept from before the crisis', () => {
  set({ crisisNote: 'none' });
  expect(word()).toContain('non ha conservato una copia automatica precedente alla crisi');
});

test('says of a copy with real names in it that it is to be kept private, and of the others nothing', () => {
  render(<SaveTrouble />);
  set({ saveProblem: 'gameDamaged' });
  const trouble = () => screen.getByTestId('save-trouble').textContent;
  expect(trouble()).not.toContain('nomi reali');
  set({ identities: { packId: 'x', title: 'X', logos: {} } });
  expect(trouble()).toContain('Contiene nomi reali: tienila per te');
});
