/** The numbers of a face: where they come from, and that relatives share them. */
import { describe, expect, it } from 'vitest';
import { bornLook, GENES, isLook, lookOf } from '../../src/engine/looks';
import type { Look } from '../../src/engine/looks';
import { createPerson } from '../../src/engine/people';
import { deserialize, serialize } from '../../src/engine/save';
import { mkWorld } from './helpers';

const steps = (look: Look) => [...look].map((x) => parseInt(x, 36));
const shared = (a: Look, b: Look) => [...a].filter((x, i) => x === b[i]).length;

describe('the look of a person', () => {
  it('is the same every time it is asked for, and after a reload', () => {
    const w = mkWorld(3);
    const { id } = createPerson(w);
    const look = lookOf(w, id);
    expect(isLook(look)).toBe(true);
    expect(lookOf(w, id)).toBe(look);
    expect(lookOf(deserialize(serialize(w)), id)).toBe(look);
  });

  it('takes nothing from the world: no draw, no number, nothing in the save', () => {
    const w = mkWorld(3);
    const { id } = createPerson(w);
    const before = serialize(w);
    lookOf(w, id);
    expect(serialize(w)).toEqual(before);
  });

  it('keeps a look of its own, and falls back to the one of birth when that is spoiled', () => {
    const w = mkWorld(3);
    const person = createPerson(w);
    const born = lookOf(w, person.id);
    const chosen = GENES.map(() => '1').join('');
    const with_ = (look: unknown) => {
      Object.assign(person, { look });
      return lookOf(w, person.id);
    };
    expect(with_(chosen)).toBe(chosen);
    for (const spoiled of ['', 'zzz', chosen + '1', GENES.map(() => 'z').join(''), GENES.map(() => ' ').join(''), GENES.map(() => 'A').join(''), 7, null, {}, [chosen]]) expect(with_(spoiled)).toBe(born);
  });

  it('answers for who is not in the world', () => {
    expect(isLook(lookOf(mkWorld(3), 123456789))).toBe(true);
  });

  it('makes relatives resemble one another more than strangers, without being copies', () => {
    let [family, strangers, copies] = [0, 0, 0];
    for (let i = 0; i < 1000; i++) {
      const [a, b, c] = [bornLook(5, 10_000 + i, 3 * i), bornLook(5, 10_000 + i, 3 * i + 1), bornLook(5, 50_000 + i, 3 * i + 2)];
      family += shared(a, b);
      strangers += shared(a, c);
      if (a === b) copies += 1;
      expect(Math.abs(steps(a)[0]! - steps(b)[0]!), 'skin').toBeLessThanOrEqual(2);
    }
    expect(family / 1000).toBeGreaterThan(strangers / 1000 + 3);
    expect(copies).toBe(0);
  });

  it('uses every step of every gene, and only those', () => {
    const seen = GENES.map(() => new Set<number>());
    for (let i = 0; i < 3000; i++) steps(bornLook(8, i, 9000 + i)).forEach((step, gene) => seen[gene]!.add(step));
    expect(seen.map((s) => s.size)).toEqual(GENES.map((g) => g.steps));
  });

  it('is what it was when faces were published', () => {
    expect([bornLook(1, 100, 200), bornLook(1, 100, 201), bornLook(2, 7, 8)]).toMatchInlineSnapshot(`
      [
        "32304232125120344433",
        "11504233114411324421",
        "15511301312302424732",
      ]
    `);
  });
});
