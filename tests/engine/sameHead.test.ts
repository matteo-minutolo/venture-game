/** Who commands a holding afterwards is the same, whether who was played has died or has retired, with the same will: and it is whom the will said, and the page before retiring. */
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../src/engine/commands';
import { setExtra } from '../../src/engine/columns';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf } from '../../src/engine/kin';
import { transfer } from '../../src/engine/ledger';
import { bringKin } from '../../src/engine/people';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Bequest, Id, World } from '../../src/engine/types';
import { whoDecides } from '../../src/engine/will';
import { estateView, heirDayView, retirementView } from '../../src/engine/views';
import { addFamily, mkHolding, smallWorld, withPlayer } from './helpers';

/** Three children and their father, and a holding of the player's over three companies. */
function scene() {
  const w = withPlayer('large', { world: smallWorld(5, 0.05) }), me = w.playerId!, { son, daughter, spouse } = addFamily(w);
  const third = bringKin(w, { firstName: 'Zoe', lastName: 'Bruni', sex: 'f', birthDay: w.day - 30 * 366, familyId: w.persons[me]!.familyId, kin: { parents: [me, spouse], partners: [], children: [] } }).id;
  for (const id of [me, spouse]) setExtra(w.persons[id]!, 'kin', { ...kinOf(w, id), children: [...kinOf(w, id).children, third] });
  w.persons[me]!.birthDay = w.day - 70 * 366;
  for (const id of [son, daughter, third]) {
    w.persons[id]!.birthDay = w.day - 30 * 366 - id % 7;
    setExtra(w.persons[id]!, 'upbringing', undefined);
  }
  transfer(w, WORLD, me, 50_000_000_00, 'seed');
  const holding = mkHolding(w, { ceoId: me, holders: [[me, 1_200_000]], owns: w.companyIds.filter((id) => w.companies[id]!.stage !== 'idea').slice(0, 3).map((id): [Id, number] => [id, 0.6]) }).id;
  return { w, me, holding, heirs: [son, daughter, third, spouse] as const };
}
type Heirs = ReturnType<typeof scene>['heirs'];
const WILLS: [name: string, parts: (heirs: Heirs, main: Id) => Bequest[], alone: boolean][] = [
  ['40, 30 and 30', (heirs, main) => heirs.slice(0, 3).map((id) => [id, id === main ? 400 : 300]), false],
  ['34, 33 and 33', (heirs, main) => heirs.slice(0, 3).map((id) => [id, id === main ? 340 : 330]), false],
  ['a quarter each', (heirs) => heirs.map((id) => [id, 250]), false],
  ['more than half', (heirs, main) => heirs.slice(0, 3).map((id) => [id, id === main ? 600 : 200]), true],
];

const dies = (w: World, heirId: Id) => {
  w.persons[w.playerId!]!.deathDay = w.day + 1;
  advanceDay(w);
  expect(applyCommand(w, { c: 'chooseHeir', personId: heirId })).toEqual({ ok: true });
};

describe.each(WILLS)('with %s', (_name, parts, isAlone) => {
  // The father too, who has the lowest id of all, and so comes first among equals.
  it.each(_name === 'a quarter each' ? [0, 1, 2, 3] : [0, 1, 2])('it is the same whoever goes on: of the heirs, the one at %d', (at) => {
    const said = (['dies', 'retires'] as const).map((how) => {
      const { w, me, holding, heirs } = scene(), main = heirs[at]!;
      expect(applyCommand(w, { c: 'writeWill', will: { heirId: main, shares: { [holding]: parts(heirs, main) }, cash: [], rest: heirs.map((id): Bequest => [id, 250]) } })).toEqual({ ok: true });
      const rule = estateView(w, me)!.rules.find(({ company }) => company.id === holding)!;
      const before = heirDayView(w, me, main)!.held.find(({ company }) => company.id === holding)!;
      if (how === 'dies') dies(w, main);
      else expect(applyCommand(w, { c: 'retire', heirId: main, tax: retirementView(w, me)!.tax })).toEqual({ ok: true });
      const now = whoDecides(w, holding);
      expect([w.playerId, now, w.companies[holding]!.ceoId]).toEqual([main, rule.after!.id, now]);
      // The page before retiring says the same as the will, and so do the companies under it.
      expect([before.ruler?.id, before.leader?.id, rule.isSure]).toEqual([now, now, isAlone]);
      for (const id of w.holdings[holding]!) expect(whoDecides(w, id)).toBe(now);
      expect(checkInvariants(w)).toEqual([]);
      return heirs.indexOf(now!);
    });
    expect(said[0]).toBe(said[1]);
    if (_name !== 'a quarter each') expect(said[0]).toBe(at);
  }, 60_000);
});
