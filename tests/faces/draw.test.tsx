/** Faces as pictures: always the same, light, different from one another, and safe whatever comes in. */
import { createHash } from 'node:crypto';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { bornLook, GENES } from '../../src/engine/looks';
import { anatomyOf } from '../../src/faces/anatomy';
import { drawFace } from '../../src/faces/draw';
import type { Manner } from '../../src/faces/draw';
import { Face } from '../../src/faces/Face';
import { cutOf } from '../../src/faces/hair';
import { painted } from '../../src/faces/painted';
import { small } from '../../src/faces/small';
import { markup } from '../../src/faces/svg';

const sizes = ['row', 'card', 'page'] as const;
/** Without the memory of `drawFace`: every call draws. */
const fresh = (look: string, sex: 'm' | 'f', age: number, size: (typeof sizes)[number]) => {
  const [a, outfit] = [anatomyOf(look, sex, age), { dress: 'smart', means: 'comfortable' } as const];
  return markup(size === 'row' ? small(a, outfit) : painted(a, size, outfit));
};
const NUMBERS = /NaN|Infinity|undefined|null/;
const hashOf = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 12);

describe('a face', () => {
  it('is always the same picture', () => {
    const look = bornLook(4, 1, 2);
    for (const size of sizes) {
      expect(fresh(look, 'f', 47, size)).toBe(fresh(look, 'f', 47, size));
      expect(drawFace(look, 'f', 47, size)).toBe(fresh(look, 'f', 47, size));
    }
  });

  it('is well written at every age, in every cut and at the ends of every scale', () => {
    const at = GENES.findIndex(({ id }) => id === 'style');
    const cuts = Array.from({ length: GENES[at]!.steps }, (_, i) => bornLook(6, i, 100 + i).split('').map((x, k) => (k === at ? i.toString(36) : x)).join(''));
    const ends = [GENES.map(() => '0').join(''), GENES.map(({ steps }) => (steps - 1).toString(36)).join('')];
    const sound = (svg: string) => {
      expect(svg).not.toMatch(NUMBERS);
      expect(svg.match(/<g/g)?.length).toBe(svg.match(/<\/g>/g)?.length);
    };
    for (const look of [...ends, ...cuts]) for (const sex of ['m', 'f'] as const) for (const age of [18, 45, 70, 104]) sound(fresh(look, sex, age, 'row'));
    for (const look of [...ends, ...cuts]) sound(fresh(look, 'f', 40, 'card'));
    for (const look of ends) for (const size of ['card', 'page'] as const) sound(fresh(look, 'm', 60, size));
  });

  it('is light: a list of them weighs little', () => {
    const most = { row: 9_000, card: 110_000, page: 260_000 };
    for (const size of sizes) {
      const weights = Array.from({ length: 24 }, (_, i) => fresh(bornLook(9, i, 500 + i), i % 2 === 0 ? 'm' : 'f', 25 + 3 * i, size).length);
      expect(Math.max(...weights), size).toBeLessThan(most[size]);
    }
  });

  it('is quick to draw in a list', () => {
    const draw = (from: number) => {
      const start = performance.now();
      for (let i = 0; i < 100; i++) fresh(bornLook(9, from + i, 7000 + i), i % 2 === 0 ? 'm' : 'f', 25 + (i % 60), 'row');
      return performance.now() - start;
    };
    // About half a millisecond each on a free core; the limit is for a busy machine.
    expect(Math.min(draw(0), draw(200), draw(400))).toBeLessThan(500);
  });

  it('gives no two of fifty people the same face', () => {
    const all = Array.from({ length: 50 }, (_, i) => fresh(bornLook(12, i, 300 + i), 'm', 60, 'row'));
    expect(new Set(all).size).toBe(50);
  });

  it('draws something plain when the numbers are spoiled', () => {
    for (const spoiled of ['', '<script>', 'é'.repeat(GENES.length), undefined, null, 5, {}] as unknown as string[]) {
      const svg = drawFace(spoiled, 'x' as 'm', Number.NaN, 'card', { warm: Number.NaN, dress: '<script>' } as unknown as Manner);
      expect(svg).toContain('<path');
      expect(svg).not.toMatch(/script|NaN/);
    }
  });

  it('is what it was when faces were published', () => {
    // The measures, not the text: a browser may round the last digit of a sine as it likes.
    const measures = [bornLook(1, 100, 200), bornLook(2, 7, 8)].flatMap((look) => [25, 65].map((age) => {
      const a = anatomyOf(look, 'f', age);
      return [cutOf(a), ...[a.yaw, a.smile, a.jaw, a.eyeUp, a.noseY, a.grey].map((x) => x.toFixed(3))].join(' ');
    }));
    expect(measures).toMatchInlineSnapshot(`
      [
        "shorn 0.280 0.066 0.584 0.095 0.377 0.000",
        "shorn 0.280 0.059 0.629 0.078 0.397 0.721",
        "layered 0.194 0.066 0.584 0.083 0.409 0.000",
        "layered 0.194 0.059 0.629 0.068 0.429 0.601",
      ]
    `);
    expect(sizes.map((size) => hashOf(fresh(bornLook(1, 100, 200), 'f', 47, size)))).toMatchInlineSnapshot(`
      [
        "989a3d3e630a",
        "ae4ceb16a8ad",
        "e2c6ae2aca7c",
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
    for (const bone of ['eyeX', 'yaw', 'chin'] as const) expect(old[bone]).toBe(young[bone]);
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

  it('takes the hair of some men, and of no woman', () => {
    const bald = (sex: 'm' | 'f') => Array.from({ length: 300 }, (_, i) => anatomyOf(bornLook(3, i, 900 + i), sex, 70).bald).filter((b) => b > 0.4).length;
    expect(bald('f')).toBe(0);
    expect(bald('m')).toBeGreaterThan(60);
    expect(bald('m')).toBeLessThan(240);
  });
});

it('is decoration beside a name', () => {
  const html = renderToStaticMarkup(<Face look={bornLook(4, 1, 2)} sex="f" age={40} size="row" />);
  expect(html).toMatch(/^<svg aria-hidden="true"/);
  expect(html).toContain('width="24"');
});
