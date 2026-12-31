/** What keeps the engine from being compiled anew (loosen.ts) changes no number, and does what it is for. */
import { setFlagsFromString } from 'node:v8';
import { describe, expect, it } from 'vitest';
import { HOLDING_FROM } from '../../src/engine/holdingIds';
import { GREAT_FROM, KIN_FROM } from '../../src/engine/kinIds';
import { bornCompany } from '../../src/engine/lifecycle';
import { give, loosen, withRoom } from '../../src/engine/loosen';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { advanceDays } from '../../src/engine/tick';
import type { Company, World } from '../../src/engine/types';
import { addFamily, addGroups, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

setFlagsFromString('--allow-natives-syntax');
/** Whether the two are kept in the same way: of a company that is not, everything that reads companies has to learn. */
const isAlike = new Function('a', 'b', 'return %HaveSameMap(a, b)') as (a: object, b: object) => boolean;

const born = (w: World): Company => bornCompany(w, { sectorId: w.pack.sectors[0]!.id, name: `Prova ${w.nextId}`, quality: 0.5, ceoId: mkPerson(w).id });
/** The id as it comes out of a list where there are fractions too. */
const outOfFractions = (id: number): number => [id, 0.5][0]!;

it('no number is changed, whatever it is: ids of any range, larger ones, fractions, zeros', () => {
  const numbers = [0, -0, 1, -1, 0.5, 12, HOLDING_FROM, KIN_FROM, GREAT_FROM, 2 ** 30, 2 ** 31, 2 ** 31 + 7, 3_000_000_000, 2 ** 32, Number.MAX_SAFE_INTEGER, -(2 ** 52), 1e300];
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

describe('what a company comes to have only in play', () => {
  const VALUES = { effects: [], challenge: { sinceDay: 1, fallsOn: 2, endsOn: 3, keep: 0.5, fallen: false, answer: 0 }, faces: [], drawn: 0.25 }, KEYS = Object.keys(VALUES) as (keyof typeof VALUES)[];
  const ordersOf = <T,>(all: readonly T[]): T[][] => (all.length < 2 ? [[...all]] : all.flatMap((one, i) => ordersOf([...all.slice(0, i), ...all.slice(i + 1)]).map((rest) => [one, ...rest])));

  it('is in a save in the order in which it came, whatever comes, goes and comes back, as if no place had been kept', () => {
    const w = withPlayer('large');
    for (const order of ordersOf(KEYS)) for (const goes of KEYS) {
      const c = born(w), plain = JSON.parse(JSON.stringify(c)) as Company;
      const both = () => expect(JSON.stringify(c)).toBe(JSON.stringify(plain));
      for (const key of order) { give(c, key, VALUES[key]); Object.assign(plain, { [key]: VALUES[key] }); both(); }
      c[goes] = undefined; delete plain[goes]; both();
      Object.assign(c, { lastRefusedRoundDay: 7 }); Object.assign(plain, { lastRefusedRoundDay: 7 }); both();
      give(c, goes, VALUES[goes]); Object.assign(plain, { [goes]: VALUES[goes] }); both();
      expect(JSON.stringify(withRoom(JSON.parse(JSON.stringify(c)) as Company))).toBe(JSON.stringify(plain));
    }
  });

  it('makes no company unlike the others, when it comes and when it goes', () => {
    const w = withPlayer('large'), [one, other] = [born(w), born(w)];
    for (const key of KEYS) { give(one, key, VALUES[key]); expect(isAlike(one, other), key).toBe(true); }
    for (const key of KEYS) { one[key] = undefined; expect(isAlike(one, other), key).toBe(true); }
  });
});

it('after some years of a world with contracts, setbacks and people talked about, companies are still kept alike', () => {
  const w = smallWorld(6, 0.1);
  advanceDays(w, 4 * 365);
  const all = w.companyIds.map((id) => w.companies[id]!);
  expect(all.some(({ faces }) => faces !== undefined)).toBe(true);
  expect(all.some(({ effects }) => effects !== undefined)).toBe(true);
  expect(all.filter((c) => !isAlike(c, all[0]!)).map(({ id }) => id)).toEqual([]);
}, 30_000);

it('whoever leads, owns or sits where a family and its holdings are at work is who they were, day after day and after a reload', () => {
  const w = withPlayer('large', { world: smallWorld(874, 0.05) });
  const { spouse, former, son } = addFamily(w);
  addGroups(w);
  const mine = mkHolding(w, { ceoId: former, holders: [[former, 700], [spouse, 300]] });
  expect(mine.ceoId).toBe(former);
  appointCeo(w, mine, spouse, 'resigned');
  expect(mine.ceoId).toBe(spouse);
  const c = w.companies[w.companyIds.find((id) => w.companies[id]!.board !== null && w.companies[id]!.ceoId !== w.playerId)!]!;
  appointCeo(w, c, former, 'resigned');
  expect([c.ceoId, w.roles[former]!.some((role) => role.companyId === c.id && role.kind === 'ceo')]).toEqual([former, true]);
  const again = deserialize(serialize(w));
  expect(JSON.stringify(again)).toBe(JSON.stringify(w));
  expect([again.companies[c.id]!.ceoId, again.companies[mine.id]!.ceoId, w.persons[son]!.id]).toEqual([former, spouse, son]);
});
