/** Faces as pictures: always the same, light, different from one another, and safe whatever comes in. */
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { bornLook, GENES, SEED_LENGTH, withGene } from '../../src/engine/looks';
import { anatomyOf } from '../../src/faces/anatomy';
import type { Anatomy } from '../../src/faces/anatomy';
import { drawFace } from '../../src/faces/draw';
import type { Manner } from '../../src/faces/draw';
import { Face } from '../../src/faces/Face';
import { beardOf } from '../../src/faces/beard';
import { cutOf } from '../../src/faces/hairdo';
import { together } from '../../src/faces/hair';
import { headOf } from '../../src/faces/features';
import { viewOf } from '../../src/faces/light';
import { headField } from '../../src/faces/solid';
import { painted } from '../../src/faces/painted';
import { small } from '../../src/faces/small';
import { png } from '../../src/faces/png';
import { markup } from '../../src/faces/svg';

// Thousands of pictures, on a machine that may be busy.
vi.setConfig({ testTimeout: 60_000 });

const sizes = ['row', 'card', 'page'] as const;
/** Without the memory of `drawFace`: every call draws. */
const fresh = (look: string, sex: 'm' | 'f', age: number, size: (typeof sizes)[number]) => {
  const [a, outfit] = [anatomyOf(look, sex, age), { dress: 'smart', means: 'comfortable' } as const];
  return markup(size === 'row' ? small(a, outfit) : painted(a, size, outfit));
};
const NUMBERS = /NaN|Infinity|undefined|null/;
/** Without the small pictures inside, whose letters may spell anything. */
const bare = (svg: string) => svg.replaceAll(/base64,[A-Za-z0-9+/=]*/g, '');
/** What a picture is made of, to be told from another without its last digits, which are of the machine: its parts, its numbers, and their mean. */
const measureOf = (svg: string) => {
  const numbers = bare(svg).replaceAll(/#[\w-]+/g, '').match(/-?\d+(\.\d+)?/g)!.map(Number);
  return { parts: svg.match(/</g)!.length, numbers: numbers.length, mean: Math.round(numbers.reduce((sum, x) => sum + x, 0) / numbers.length) };
};
/** A look with these characters for its genes. */
const withGenes = (genes: string) => `1${'0'.repeat(SEED_LENGTH)}${genes}`;

describe('a face', () => {
  it('is always the same picture', () => {
    const look = bornLook(4, 1, 2);
    for (const size of sizes) {
      expect(fresh(look, 'f', 47, size)).toBe(fresh(look, 'f', 47, size));
      expect(drawFace(look, 'f', 47, size)).toBe(fresh(look, 'f', 47, size));
    }
  });

  it('is well written at every age, in every cut and at the ends of every scale', () => {
    const cuts = Array.from({ length: GENES.find(({ id }) => id === 'style')!.steps }, (_, i) => withGene(bornLook(6, i, 100 + i), 'style', i));
    const ends = [GENES.map(() => '0').join(''), GENES.map(({ steps }) => (steps - 1).toString(36)).join('')].map(withGenes);
    const sound = (svg: string) => {
      expect(bare(svg)).not.toMatch(NUMBERS);
      expect(svg.match(/<g/g)?.length).toBe(svg.match(/<\/g>/g)?.length);
    };
    for (const look of [...ends, ...cuts]) for (const sex of ['m', 'f'] as const) for (const age of [18, 45, 70, 104]) sound(fresh(look, sex, age, 'row'));
    for (const look of [...ends, ...cuts]) sound(fresh(look, 'f', 40, 'card'));
    for (const look of ends) for (const size of ['card', 'page'] as const) sound(fresh(look, 'm', 60, size));
  });

  it('keeps all that no gene says when a gene is changed, or when one is added', () => {
    const named = [['yaw'], ['glasses'], ['hair loss end'], ['nose hump'], ['jacket cut'], ['locks 0', 12], ['a draw of tomorrow']] as [string, number?][];
    const rest = (a: ReturnType<typeof anatomyOf>) => [a.yaw, a.pitch, a.roll, a.mirrored, a.bald, a.glasses, ...named.map(([what, i]) => a.draw(what, i))];
    for (let i = 0; i < 60; i++) {
      const born = bornLook(6, i, 100 + i), usual = anatomyOf(born, 'm', 60);
      for (const { id, steps } of GENES) {
        // Early grey goes with early baldness, and which way they look is a gene.
        if (id === 'greying' || id === 'gaze') continue;
        const changed = anatomyOf(withGene(born, id, (usual.gene[id] + 1) % steps), 'm', 60);
        expect(rest(changed), id).toEqual(rest(usual));
      }
    }
    // One of a later game, longer by two genes, is the same picture.
    const born = bornLook(6, 1, 101);
    for (const size of sizes) expect(fresh(`2${born.slice(1)}5z`, 'm', 60, size)).toBe(fresh(born, 'm', 60, size));
  });

  it('is the same whoever is beside it: no two pictures give one name to different things', () => {
    const things = new Map<string, string>();
    for (let i = 0; i < 40; i++) for (const size of sizes) {
      const svg = fresh(bornLook(9, i, 500 + i), i % 2 === 0 ? 'm' : 'f', 25 + (i * 7) % 70, size);
      const own = new Set<string>();
      for (const [thing, , id] of svg.matchAll(/<(\w+) id="([^"]+)".*?<\/\1>/g)) {
        own.add(id!);
        expect(things.get(id!) ?? thing, id).toBe(thing);
        things.set(id!, thing);
      }
      expect(own.size).toBeGreaterThan(5);
      // And it asks for nothing that another would have to bring.
      for (const [, id] of svg.matchAll(/(?:url\(#|href="#)([^)"]+)/g)) expect(own.has(id!), id).toBe(true);
    }
  }, 60_000);

  it('is light: a list of them weighs little', () => {
    const most = { row: 11_000, card: 110_000, page: 260_000 };
    for (const size of sizes) {
      const weights = Array.from({ length: 24 }, (_, i) => fresh(bornLook(9, i, 500 + i), i % 2 === 0 ? 'm' : 'f', 25 + 3 * i, size).length);
      expect(Math.max(...weights), size).toBeLessThan(most[size]);
    }
  }, 30_000);

  it('is quick to draw in a list', () => {
    const draw = (from: number) => {
      const start = performance.now();
      for (let i = 0; i < 100; i++) fresh(bornLook(9, from + i, 7000 + i), i % 2 === 0 ? 'm' : 'f', 25 + (i % 60), 'row');
      return performance.now() - start;
    };
    // About two milliseconds each; the limit is for a very busy machine.
    expect(Math.min(draw(0), draw(200), draw(400))).toBeLessThan(2_000);
  }, 30_000);

  it('gives no two of fifty people the same face', () => {
    const all = Array.from({ length: 50 }, (_, i) => fresh(bornLook(12, i, 300 + i), 'm', 60, 'row'));
    expect(new Set(all).size).toBe(50);
  });

  it('draws something plain when the numbers are spoiled', () => {
    for (const spoiled of ['', '<script>', 'é'.repeat(GENES.length), undefined, null, 5, {}] as unknown as string[]) {
      const svg = drawFace(spoiled, 'x' as 'm', Number.NaN, 'card', { warm: Number.NaN, dress: '<script>' } as unknown as Manner);
      expect(svg).toContain('<path');
      expect(bare(svg)).not.toMatch(/script|NaN/);
    }
  });

  it('of thousands of people is what it was when faces were approved', () => {
    const [sexes, ages] = [['m', 'f'], [19, 33, 47, 61, 78, 92]] as const;
    const people = Array.from({ length: 3000 }, (_, i) => [bornLook(1 + (i % 7), i % 400, 5000 + i), sexes[i % 2]!, ages[i % 6]!] as const);
    // Not the last digits, which are of the machine.
    const round = (_: string, x: unknown) => (typeof x === 'number' ? Number(x.toFixed(3)) : x);
    const digest = (all: unknown) => createHash('sha256').update(JSON.stringify(all, round)).digest('hex').slice(0, 16);
    expect([
      digest(people.map((person) => anatomyOf(...person))),
      digest(people.slice(0, 1000).map((person) => measureOf(fresh(...person, 'row')))),
      digest(people.slice(0, 60).map((person, i) => measureOf(fresh(...person, i % 2 === 0 ? 'card' : 'page')))),
    ]).toEqual(['bbc0a2e7165a3c6d', 'e71a4d11784c66ab', 'f3665dac4cd090d7']);
  }, 60_000);

  describe('of who is under eighteen', () => {
    const kin = Array.from({ length: 12 }, (_, i) => [bornLook(3, 100 + i, 300 + i), i % 2 === 0 ? 'm' : 'f'] as const);

    it('is of nobody from eighteen on, however old they are', () => {
      for (const [look, sex] of kin) for (const age of [18, 18.5, 20, 40, 90, Number.NaN]) {
        const a = anatomyOf(look, sex, age);
        expect('child' in a || 'low' in a.form, `${age}`).toBe(false);
      }
      expect(anatomyOf(...kin[0]!, 17.9).child).toBeGreaterThan(0);
    });

    it('comes to the grown face a little every year, and never goes back', () => {
      for (const [look, sex] of kin) {
        const ages = Array.from({ length: 19 }, (_, age) => anatomyOf(look, sex, age));
        for (const measure of [(a: Anatomy) => a.form.chinY, (a: Anatomy) => a.form.noseY, (a: Anatomy) => a.form.mouthW, (a: Anatomy) => a.shoulders]) {
          const steps = ages.slice(1).map((a, i) => measure(a) - measure(ages[i]!));
          expect(Math.min(...steps)).toBeGreaterThanOrEqual(-1e-9);
          expect(Math.max(...steps)).toBeLessThan((measure(ages[18]!) - measure(ages[0]!)) / 3);
        }
      }
    });

    it('is the same person at every age: skin, eyes, and what way they look', () => {
      for (const [look, sex] of kin) {
        const grown = anatomyOf(look, sex, 18);
        for (const age of [0, 5, 11, 17]) {
          const a = anatomyOf(look, sex, age);
          expect([a.gene, a.part, a.yaw, a.mirrored]).toEqual([grown.gene, grown.part, grown.yaw, grown.mirrored]);
        }
      }
    });

    it('is as in a picture of their school: no beard, no jewels, and the same clothes for rich and poor', () => {
      for (const [look, sex] of kin) for (const age of [0, 7, 13, 17]) {
        expect(beardOf(anatomyOf(look, sex, age)).zone).toBe('none');
        expect(drawFace(look, sex, age, 'card', { dress: 'formal', means: 'rich' })).toBe(drawFace(look, sex, age, 'card', { dress: 'relaxed', means: 'modest' }));
        for (const size of sizes) expect(bare(drawFace(look, sex, age, size))).not.toMatch(/NaN|Infinity/);
      }
    }, 60_000);

    it('lies in a blanket for the first year only', () => {
      const isLaid = (age: number) => drawFace(...kin[0]!, age, 'page').includes('matrix(0.');
      expect([0, 0.9, 1, 3, 18].map(isLaid)).toEqual([true, true, false, false, false]);
    });

    it('has no cut of the grown, and none that is bald', () => {
      const cuts = new Set(Array.from({ length: 400 }, (_, i) => cutOf(anatomyOf(bornLook(4, i, i), i % 2 === 0 ? 'm' : 'f', 2 + (i % 16)))));
      for (const cut of ['thin', 'veil', 'chignon', 'back', 'quiff']) expect([...cuts]).not.toContain(cut);
    });
  });

  it('is what it was when faces were published', () => {
    // The measures, not the text: a browser may round the last digit of a sine as it likes.
    const measures = [bornLook(1, 100, 200), bornLook(2, 7, 8)].flatMap((look) => [25, 65].map((age) => {
      const a = anatomyOf(look, 'f', age);
      return [cutOf(a), ...[a.yaw, a.smile, a.form.jaw, a.eyeUp, a.form.noseY, a.grey].map((x) => x.toFixed(3))].join(' ');
    }));
    expect(measures).toMatchInlineSnapshot(`
      [
        "pixie 0.419 0.179 4.864 0.817 4.172 0.000",
        "pixie 0.419 0.153 5.072 0.657 4.332 0.879",
        "layered 0.301 0.179 5.024 0.740 4.476 0.000",
        "layered 0.301 0.153 5.232 0.587 4.636 0.753",
      ]
    `);
    expect(sizes.map((size) => measureOf(fresh(bornLook(1, 100, 200), 'f', 47, size)))).toMatchInlineSnapshot(`
      [
        {
          "mean": 37,
          "numbers": 1140,
          "parts": 85,
        },
        {
          "mean": 97,
          "numbers": 10927,
          "parts": 415,
        },
        {
          "mean": 68,
          "numbers": 37351,
          "parts": 915,
        },
      ]
    `);
  });
});

describe('expression', () => {
  it('belongs to the person, and a trait or a moment can move it', () => {
    const smiles = Array.from({ length: 200 }, (_, i) => anatomyOf(bornLook(3, i, 900 + i), i % 2 === 0 ? 'm' : 'f', 40).smile);
    // Nobody's mouth points down: the gravest is calm.
    expect(Math.min(...smiles)).toBeGreaterThan(0);
    expect(new Set(smiles).size).toBeGreaterThan(4);
    const look = bornLook(4, 1, 2);
    const usual = anatomyOf(look, 'f', 40);
    expect(anatomyOf(look, 'f', 40, { warm: -1 }).smile).toBeLessThan(usual.smile);
    expect(drawFace(look, 'f', 40, 'row', { warm: -1 })).not.toBe(drawFace(look, 'f', 40, 'row'));
  });
});

describe('ageing', () => {
  it('changes the drawing by steps, never the bones of the person', () => {
    const look = bornLook(4, 1, 2);
    const [young, old] = [anatomyOf(look, 'm', 25), anatomyOf(look, 'm', 85)];
    expect(young.gene).toEqual(old.gene);
    expect(old.yaw).toBe(young.yaw);
    for (const bone of ['eyeX', 'temple', 'gonion'] as const) expect(old.form[bone], bone).toBe(young.form[bone]);
    expect(old.grey).toBeGreaterThan(young.grey);
    expect(anatomyOf(look, 'm', 46)).toMatchObject({ age: anatomyOf(look, 'm', 44).age });
  });

  it('gives forty-five more years than twenty-five', () => {
    for (const sex of ['m', 'f'] as const) {
      const [young, grown, old] = [25, 45, 85].map((age) => anatomyOf(bornLook(4, 1, 2), sex, age).old) as [number, number, number];
      expect(grown - young).toBeGreaterThan(0.3);
      expect(old).toBeLessThan(1);
    }
  });

  it('can be read at forty-five in both sexes alike, and not yet at thirty-five', () => {
    const N = 200;
    const mean = (sex: 'm' | 'f', age: number, of: (a: ReturnType<typeof anatomyOf>) => number) => Array.from({ length: N }, (_, i) => of(anatomyOf(bornLook(3, i, 900 + i), sex, age))).reduce((x, y) => x + y) / N;
    const lines = (a: ReturnType<typeof anatomyOf>) => a.form.fold + a.form.bags + a.form.tear;
    const gained = (sex: 'm' | 'f', age: number) => mean(sex, age, lines) - mean(sex, 25, lines);
    for (const sex of ['m', 'f'] as const) {
      expect(gained(sex, 45)).toBeGreaterThan(0.15);
      expect(gained(sex, 35)).toBeLessThan(0.3 * gained(sex, 45));
      expect(gained(sex, 65)).toBeGreaterThan(gained(sex, 45));
      const grey = Array.from({ length: N }, (_, i) => anatomyOf(bornLook(3, i, 900 + i), sex, 45).grey).filter((g) => g > 0.08).length / N;
      expect(grey).toBeGreaterThan(0.4);
      expect(grey).toBeLessThan(0.95);
    }
    expect(gained('f', 45) / gained('m', 45)).toBeGreaterThan(0.85);
    expect(gained('f', 45) / gained('m', 45)).toBeLessThan(1.15);
  });

  it('takes the hair of men by degrees, from their own age and to their own end, and of no woman', () => {
    const N = 600, SHORT = ['crop', 'shorn'], THIN = [...SHORT, 'thin', 'fade'];
    const lives = Array.from({ length: N }, (_, i) => Array.from({ length: 16 }, (__, k) => anatomyOf(bornLook(3, i, 900 + i), 'm', 20 + 5 * k)));
    for (const life of lives) for (let k = 1; k < life.length; k++) {
      expect(life[k]!.bald - life[k - 1]!.bald).toBeGreaterThanOrEqual(0);
      expect(life[k]!.bald - life[k - 1]!.bald).toBeLessThan(0.34);
      // Never from a full head of hair to a cropped one between two birthdays.
      if (!THIN.includes(cutOf(life[k - 1]!))) expect(SHORT).not.toContain(cutOf(life[k]!));
    }
    const at = (age: number) => lives.map((life) => life[(age - 20) / 5]!.bald);
    const share = (of: number[], is: (bald: number) => boolean) => of.filter(is).length / N;
    expect(share(at(30), (b) => b > 0.3)).toBeLessThan(0.05);
    // At seventy most have hair on their head, and some all of it.
    expect(share(at(70), (b) => b > 0.84)).toBeLessThan(0.3);
    expect(share(at(70), (b) => b > 0.84)).toBeGreaterThan(0.08);
    expect(share(at(70), (b) => b < 0.16)).toBeGreaterThan(0.15);
    const began = new Set(lives.map((life) => life.findIndex(({ bald }) => bald > 0.1)));
    expect(began.size).toBeGreaterThan(5);
    expect(Array.from({ length: 100 }, (_, i) => anatomyOf(bornLook(3, i, 900 + i), 'f', 90).bald).every((b) => b === 0)).toBe(true);
  });

  it('adds to a beard with the years, and never takes it away', () => {
    const much = ['none', 'shadow', 'moustache', 'chin', 'short', 'full'];
    for (let i = 0; i < 300; i++) for (let age = 25; age < 90; age += 5) {
      const [now, then] = [age, age + 5].map((x) => much.indexOf(beardOf(anatomyOf(bornLook(3, i, 900 + i), 'm', x)).zone)) as [number, number];
      expect(then).toBeGreaterThanOrEqual(now);
    }
  });
});

it('leaves no lock of short hair alone, away from the others', () => {
  const lock = (x: number, y: number) => ({ points: [[x, y], [x + 2, y + 3]] as [number, number][] });
  const near = Array.from({ length: 60 }, (_, i) => lock(3 * (i % 12), 4 * Math.floor(i / 12)));
  const [alone, pair] = [lock(70, 40), [lock(-30, 0), lock(-28, 1)]];
  expect(together([alone, ...near, ...pair], 4)).toEqual(near);
  // Two sides that do not meet are both hair.
  const far = near.map(({ points }) => points[0]!).map(([x, y]) => lock(x + 200, y));
  expect(together([...near, ...far], 4)).toHaveLength(120);
  expect(together([], 4)).toEqual([]);
});

it('writes small pictures that any browser can read', () => {
  const pixels = Uint8Array.from({ length: 3 * 5 * 4 }, (_, i) => (i * 37) % 256);
  const file = Buffer.from(png(pixels, 5, 4).replace('data:image/png;base64,', ''), 'base64');
  expect(file.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([5, 4]);
  // Every row begins with the number of its filter: none.
  const rows = inflateSync(file.subarray(41, 41 + file.readUInt32BE(33)));
  expect([...rows]).toEqual(Array.from({ length: 4 }, (_, r) => [0, ...pixels.subarray(15 * r, 15 * r + 15)]).flat());
});

describe('the head', () => {
  it('is one solid: what is on it turns with it', () => {
    const a = anatomyOf(bornLook(4, 1, 2), 'f', 40), field = headField(a.form);
    const across = (yaw: number) => { const head = headOf(a, viewOf({ yaw, pitch: 0 }), field); return [head.on(0, a.form.noseY)[0], head.on(0, a.form.mouthY)[0], head.on(0, a.form.chinY - 1)[0]]; };
    const [front, half, side] = [0, 0.3, 0.6].map(across) as [number[], number[], number[]];
    front.forEach((x, i) => { expect(half[i]).toBeGreaterThan(x); expect(side[i]).toBeGreaterThan(half[i]!); });
    // The nose stands out more than the chin, and so goes farther.
    expect(side[0]! - front[0]!).toBeGreaterThan(side[2]! - front[2]!);
  });
});

it('is decoration beside a name', () => {
  const html = renderToStaticMarkup(<Face look={bornLook(4, 1, 2)} sex="f" age={40} size="row" />);
  expect(html).toMatch(/^<svg aria-hidden="true"/);
  expect(html).toContain('width="24"');
});
