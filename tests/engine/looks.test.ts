/** The numbers of a face: where they come from, and that relatives share them. */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { bornLook, FACE_GENERATOR, GENES, isLook, lookOf, readLook, SEED_LENGTH, withGene } from '../../src/engine/looks';
import type { Gene, Look } from '../../src/engine/looks';
import { createPerson } from '../../src/engine/people';
import { deserialize, serialize } from '../../src/engine/save';
import { mkWorld } from './helpers';

const steps = (look: Look) => readLook(look).genes;
const shared = (a: Look, b: Look) => steps(a).filter((x, i) => x === steps(b)[i]).length;
/** A look with these characters for its genes. */
const withGenes = (genes: string) => `1${'0'.repeat(SEED_LENGTH)}${genes}`;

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
    const chosen = withGenes(GENES.map(() => '1').join(''));
    const with_ = (look: unknown) => {
      Object.assign(person, { look });
      return lookOf(w, person.id);
    };
    expect(with_(chosen)).toBe(chosen);
    for (const spoiled of ['', 'zzz', chosen.slice(0, -1), withGenes(GENES.map(() => 'z').join('')), withGenes(GENES.map(() => ' ').join('')), withGenes(GENES.map(() => 'A').join('')), '0' + chosen.slice(1), chosen + '1'.repeat(500), 7, null, {}, [chosen]]) expect(with_(spoiled)).toBe(born);
  });

  describe('with genes of a later game', () => {
    /** A made-up future: the second generator brings hats, which those before it do not wear. */
    const LATER: readonly Gene[] = [...GENES, { id: 'hat', steps: 6, since: 2, absent: 0 }];

    it('is read by this one, which leaves out what it does not know', () => {
      const [now, then] = [bornLook(3, 7, 70), bornLook(3, 7, 70, 2, LATER)];
      expect(then.slice(1, -1)).toBe(now.slice(1));
      expect(isLook(then)).toBe(true);
      expect(readLook(then).genes).toEqual(readLook(now).genes);
      expect(isLook(`2${now.slice(1)}zz9`)).toBe(true);
      const w = mkWorld(3), person = createPerson(w);
      Object.assign(person, { look: then });
      expect(lookOf(w, person.id)).toBe(then);
    });

    it('is not needed by those of today: they have none of it, and are what they were', () => {
      const now = bornLook(3, 7, 70);
      expect(isLook(now, LATER, 2)).toBe(true);
      expect(readLook(now, LATER).genes).toEqual([...readLook(now).genes, 0]);
      expect(bornLook(3, 7, 70, FACE_GENERATOR, LATER)).toBe(now);
      expect(isLook(`2${now.slice(1)}`, LATER, 2)).toBe(false);
    });
  });

  it('changes one gene by hand and nothing else', () => {
    const born = bornLook(3, 7, 70), changed = withGene(born, 'hairColour', 6);
    expect(readLook(changed)).toEqual({ ...readLook(born), genes: readLook(born).genes.map((step, i) => (GENES[i]!.id === 'hairColour' ? 6 : step)) });
    expect(isLook(changed)).toBe(true);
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

  it('gives everybody the genes they had when faces were approved', () => {
    const all = Array.from({ length: 3000 }, (_, i) => bornLook(1 + (i % 7), i % 400, 5000 + i)).join();
    expect(createHash('sha256').update(all).digest('hex').slice(0, 16)).toBe('db09f0058c31ba96');
  });

  it('is what it was when faces were published', () => {
    expect([bornLook(1, 100, 200), bornLook(1, 100, 201), bornLook(2, 7, 8)]).toMatchInlineSnapshot(`
      [
        "16to9i32304232125120344433",
        "1o45yc11504233114411324421",
        "1oekg215511301312302424732",
      ]
    `);
  });
});
