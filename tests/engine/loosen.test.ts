/** What keeps the engine from being compiled anew (loosen.ts) changes no number, and does what it is for. */
import { setFlagsFromString } from 'node:v8';
import { describe, expect, it } from 'vitest';
import { GREAT_FROM, KIN_FROM } from '../../src/engine/kinIds';
import { bornCompany } from '../../src/engine/lifecycle';
import { loosen } from '../../src/engine/loosen';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import type { Company, World } from '../../src/engine/types';
import { addFamily, mkPerson, smallWorld, withPlayer } from './helpers';

setFlagsFromString('--allow-natives-syntax');
/** Whether the two are kept in the same way: of a company that is not, everything that reads companies has to learn. */
const isAlike = new Function('a', 'b', 'return %HaveSameMap(a, b)') as (a: object, b: object) => boolean;

const born = (w: World): Company => bornCompany(w, { sectorId: w.pack.sectors[0]!.id, name: `Prova ${w.nextId}`, quality: 0.5, ceoId: mkPerson(w).id });
/** The id as it comes out of a list where there are fractions too. */
const outOfFractions = (id: number): number => [id, 0.5][0]!;

it('no number is changed, whatever it is: ids of any range, larger ones, fractions, zeros', () => {
  const numbers = [0, -0, 1, -1, 0.5, 12, 900_000_000, KIN_FROM, GREAT_FROM, 2 ** 30, 2 ** 31, 2 ** 31 + 7, 3_000_000_000, 2 ** 32, Number.MAX_SAFE_INTEGER, -(2 ** 52), 1e300];
  for (const number of numbers) {
    const list = [number, null], record = { id: number, name: 'x', none: null, list, again: outOfFractions(number) };
    expect(loosen(record)).toBe(record);
    expect(Object.keys(record)).toEqual(['id', 'name', 'none', 'list', 'again']);
    expect([record.id, record.again].every((kept) => Object.is(kept, number))).toBe(true);
    expect([record.name, record.none, record.list]).toEqual(['x', null, list]);
    expect(record.list).toBe(list);
  }
});

describe('companies are all kept alike', () => {
  /** What happens to one of them in a game: an id out of any list at its head, one of a relative, and fractions where there was a zero. */
  function changed(c: Company): void {
    c.ceoId = outOfFractions(c.ceoId);
    c.ceoId = 3_000_000_000;
    Object.assign(c, { maturity: 0.25, debt: 0.5, employees: 2 ** 33 });
    expect(c.ceoId).toBe(3_000_000_000);
  }

  it('from their first day', () => {
    const w = withPlayer('large'), [one, other] = [born(w), born(w)];
    changed(one);
    expect([isAlike(one, other), isAlike(one, born(w))]).toEqual([true, true]);
  });

  it('and in a game that is opened', () => {
    const w = withPlayer('large');
    for (let i = 0; i < 2; i++) born(w);
    // With a field before the others, or they would be kept as those of the test above, which has seen to them already.
    const [one, other] = JSON.parse(JSON.stringify(Object.values(w.companies).map((c) => ({ first: '', ...c })))) as Company[];
    for (const c of [one!, other!]) loosen(c);
    changed(one!);
    expect(isAlike(one!, other!)).toBe(true);
  });
});

it('whoever of a family leads a company is who they were, and after a reload too', () => {
  const w = withPlayer('large', { world: smallWorld(874, 0.05) });
  const { spouse, former } = addFamily(w);
  const [c, other] = w.companyIds.map((id) => w.companies[id]!).filter(({ board, ceoId }) => board !== null && ceoId !== w.playerId) as [Company, Company];
  appointCeo(w, c, former, 'resigned');
  appointCeo(w, other, spouse, 'resigned');
  const again = deserialize(serialize(w));
  expect(JSON.stringify(again)).toBe(JSON.stringify(w));
  for (const { companies } of [w, again]) expect([companies[c.id]!.ceoId, companies[other.id]!.ceoId]).toEqual([former, spouse]);
});
