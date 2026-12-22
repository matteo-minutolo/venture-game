import { expect, test } from 'vitest';
import { CrisisWatch } from '../../src/ui/crisis';
import type { CrisisNote, KeptSave } from '../../src/ui/crisis';
import { HEADER } from './helpers';

const save = (dateIso: string): KeptSave => ({ data: new ArrayBuffer(1), dateIso, savedAt: Date.parse(dateIso) });

/** A game whose months in the red are set by hand, with some free places. */
function game({ places = 5, months = 0, cash = 100, first = save('2027-01-01') as KeptSave | 'opened' | null, saves = [] as string[] } = {}) {
  let now = months;
  let month = 1;
  let asked = 0;
  const kept: string[] = [];
  const notes: CrisisNote[] = [];
  const watch = new CrisisWatch({
    months: async () => {
      asked++;
      return now;
    },
    keep: async ({ dateIso }) => {
      if (kept.length >= places) return false;
      kept.push(dateIso);
      return true;
    },
    hasSaveUpTo: (iso) => saves.some((dateIso) => dateIso <= iso),
    report: (note) => void notes.push(note),
  }, { months, save: first }, { ...HEADER, cash });
  watch.begin();
  const tick = async (day: number, cashNow: number) => {
    watch.tick({ ...HEADER, cash: cashNow, dateIso: `${2027 + Math.floor((month - 1) / 12)}-${String(((month - 1) % 12) + 1).padStart(2, '0')}-${day}` });
    await new Promise((resolve) => setTimeout(resolve));
  };
  return {
    kept, notes, watch,
    asked: () => asked,
    /** Another month begins with this much cash, and this many month ends in the red behind. */
    async month(cashNow: number, inTheRed: number) {
      now = inTheRed;
      month++;
      await tick(10, cashNow);
    },
    day: (cashNow: number) => tick(20, cashNow),
  };
}
const good = { cash: 10, monthsInRed: 0 };

test('the save from before the crisis is kept once, at the first month end in the red', async () => {
  const g = game();
  g.watch.saved(good, save('2027-04-01'));
  await g.month(-50, 0);
  // Already in the red, though no month has ended yet: not one to go back to.
  g.watch.saved({ cash: -50, monthsInRed: 0 }, save('2027-07-01'));
  expect(g.kept).toEqual([]);
  await g.month(-60, 1);
  await g.month(-80, 2);
  expect(g.kept).toEqual(['2027-04-01']);
});

test('the month end counts even if the cash is back when the page hears of it', async () => {
  const g = game();
  g.watch.saved(good, save('2027-04-01'));
  // Made after a month ended in the red, before the page has heard of that month.
  g.watch.saved({ cash: 10, monthsInRed: 1 }, save('2027-05-02'));
  await g.month(10, 1);
  expect(g.kept).toEqual(['2027-04-01']);
});

test('the simulation is asked once a month', async () => {
  const g = game();
  await g.month(10, 0);
  await g.day(10);
  await g.day(-10);
  expect(g.asked()).toBe(1);
});

test('a second crisis keeps another, from after the first', async () => {
  const g = game();
  await g.month(-10, 1);
  // Money comes in, but the crisis is over only when a month ends well.
  g.watch.saved({ cash: 10, monthsInRed: 1 }, save('2027-04-01'));
  await g.month(10, 1);
  await g.month(-10, 2);
  expect(g.kept).toEqual(['2027-01-01']);
  await g.month(10, 0);
  g.watch.saved(good, save('2027-07-01'));
  await g.month(-10, 1);
  expect(g.kept).toEqual(['2027-01-01', '2027-07-01']);
});

test('without a free place says so, until the crisis is over', async () => {
  const g = game({ places: 0 });
  await g.month(-10, 1);
  await g.month(-10, 2);
  expect(g.notes).toEqual(['noPlace']);
  await g.month(10, 0);
  expect(g.notes).toEqual(['noPlace', null]);
});

test('a game opened in the red, with nothing from before, says so until it is over', async () => {
  for (const months of [0, 1]) {
    const g = game({ months, cash: -10, first: null });
    expect(g.notes).toEqual(['none']);
    await g.month(-10, months + 1);
    expect(g.kept).toEqual([]);
    expect(g.notes).toEqual(['none']);
    await g.month(10, 0);
    expect(g.notes).toEqual(['none', null]);
    g.watch.saved(good, save('2027-07-01'));
    await g.month(-10, 1);
    expect(g.kept).toEqual(['2027-07-01']);
  }
});

test('a game opened in the red that has an earlier save says nothing', async () => {
  const g = game({ cash: -10, first: null, saves: ['2027-01-01'] });
  await g.month(-10, 1);
  expect(g.notes).toEqual([]);
});

test('a game opened from a good save by hand has that one, and needs no copy', async () => {
  const g = game({ first: 'opened' });
  await g.month(-10, 1);
  expect(g.kept).toEqual([]);
  expect(g.notes).toEqual([]);
});

test('only a save from the last month that began well, or before, counts as earlier', async () => {
  // The first of January, when the header is, began well; with one month end in the red it was December.
  const notes = (months: number, dateIso: string) => game({ months, cash: -10, first: null, saves: [dateIso] }).notes;
  expect(notes(0, '2027-01-01')).toEqual([]);
  expect(notes(0, '2027-01-03')).toEqual(['none']);
  expect(notes(1, '2027-01-01')).toEqual(['none']);
  expect(notes(1, '2026-12-01')).toEqual([]);
  expect(notes(3, '2026-10-01')).toEqual([]);
  expect(notes(3, '2026-10-02')).toEqual(['none']);
});
