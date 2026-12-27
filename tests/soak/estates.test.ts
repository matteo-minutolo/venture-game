/**
 * Three hundred years of what people leave: whatever is divided and taxed, money and shares still sum, looked at every year; what people can do does not drift; and the richest are not the same for ever. A third
 * of the world that is played.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { ABILITIES, advanceDays, checkInvariants, createWorld, loadDataPack, richestPersons } from '../../src/engine';
import { abilityOf } from '../../src/engine/abilities';
import { yearsBetween } from '../../src/engine/calendar';
import { totalCash } from '../../src/engine/ledger';
import type { Id, World } from '../../src/engine/types';
import { whole } from './games';
import { soakSeeds } from './players';

const SCALE = 0.3, YEARS = 300;
const FIRST = 20;

const richest = (w: World): Id[] => [...new Set(richestPersons(w, 10 * FIRST).map(({ personId }) => w.persons[personId]!.familyId))].slice(0, FIRST);
/** The years an average is taken over, and those from the start that the others are compared with, as in abilities.test.ts. */
const SPAN = 20, COMPARED = 60;
/** What people of working age can do today, all five abilities together: the sum, and of how many. */
function able(w: World): [sum: number, people: number] {
  const all = Object.values(w.persons).filter(({ deathDay, birthDay }) => deathDay === null && yearsBetween(birthDay, w.day) >= 25 && yearsBetween(birthDay, w.day) <= 70);
  return [all.reduce((sum, { id }) => sum + ABILITIES.reduce((of, one) => of + abilityOf(w, id, one).now, 0) / ABILITIES.length, 0), all.length];
}

it.each(soakSeeds(2))('fortunes taxed and divided still sum, and go from one family to another (seed %i)', (seed) => whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: SCALE });
  const cash = totalCash(w), spans: [sum: number, people: number][] = [];
  const known: Record<number, Id[]> = {};
  let [most, taxed] = [0, 0];
  for (let year = 1; year <= YEARS; year++) {
    advanceDays(w, 365);
    expect(checkInvariants(w), `year ${year}`).toEqual([]);
    expect(totalCash(w), `year ${year}`).toBe(cash);
    [most, taxed] = [Math.max(most, w.taxDue.length), taxed + w.taxDue.length];
    const [sum, people] = able(w), span = (spans[Math.floor((year - 1) / SPAN)] ??= [0, 0]);
    [span[0], span[1]] = [span[0] + sum, span[1] + people];
    if (year % 100 === 0) known[year] = richest(w);
  }
  const means = spans.map(([sum, people]) => sum / people), first = means.slice(0, COMPARED / SPAN).reduce((sum, one) => sum + one, 0) / (COMPARED / SPAN);
  const furthest = Math.max(...means.slice(COMPARED / SPAN).map((one) => Math.abs(one - first)));
  const stay = (from: number) => known[from]!.filter((id) => known[from + 100]!.includes(id)).length;
  console.log(`seed ${seed}: at most ${most} taxes due at a time, ${taxed} in all; abilities at most ${furthest.toFixed(4)} from those of the first ${COMPARED} years; of the ${FIRST} richest families ${stay(100)} are there after a century, and then ${stay(200)}`);
  expect(taxed).toBeGreaterThan(0);
  expect(furthest).toBeLessThan(0.01);
  // Of a century later there is no limit yet: it is printed, for the calibration of 4D.
  expect(stay(100)).toBeLessThanOrEqual(8);
})(), 3_600_000);
