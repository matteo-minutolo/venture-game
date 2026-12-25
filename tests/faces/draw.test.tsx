/** Faces as pictures: always the same, light, different from one another, and safe whatever comes in. */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { bornLook, GENES } from '../../src/engine/looks';
import { anatomyOf } from '../../src/faces/anatomy';
import { drawFace, STYLES } from '../../src/faces/draw';
import type { Style } from '../../src/faces/draw';
import { Face } from '../../src/faces/Face';
import { markup } from '../../src/faces/svg';

const styles = Object.keys(STYLES) as Style[];
const sizes = ['row', 'card', 'page'] as const;
/** Without the memory of `drawFace`: every call draws. */
const fresh = (look: string, sex: 'm' | 'f', age: number, size: (typeof sizes)[number], style: Style) => markup(STYLES[style](anatomyOf(look, sex, age), size, 'smart'));
const NUMBERS = /NaN|Infinity|undefined|null/;

describe.each(styles)('a face, %s', (style) => {
  it('is always the same picture', () => {
    const look = bornLook(4, 1, 2);
    for (const size of sizes) {
      expect(fresh(look, 'f', 47, size, style)).toBe(fresh(look, 'f', 47, size, style));
      expect(drawFace(look, 'f', 47, size, 'smart', style)).toBe(fresh(look, 'f', 47, size, style));
    }
  });

  it('is well written at every age and at the ends of every scale', () => {
    const ends = [GENES.map(() => '0').join(''), GENES.map(({ steps }) => (steps - 1).toString(36)).join('')];
    const looks = [...ends, ...Array.from({ length: 12 }, (_, i) => bornLook(6, i, 100 + i))];
    for (const look of looks) for (const sex of ['m', 'f'] as const) for (const age of [18, 45, 70, 104]) {
      const svg = fresh(look, sex, age, 'row', style);
      expect(svg).not.toMatch(NUMBERS);
      expect(svg.match(/<g/g)?.length).toBe(svg.match(/<\/g>/g)?.length);
    }
    for (const look of ends) for (const size of ['card', 'page'] as const) expect(fresh(look, 'm', 60, size, style)).not.toMatch(NUMBERS);
  });

  it('is light: a list of them weighs little', () => {
    const most = { row: 30_000, card: 110_000, page: 260_000 };
    for (const size of sizes) {
      const weights = Array.from({ length: 24 }, (_, i) => fresh(bornLook(9, i, 500 + i), i % 2 === 0 ? 'm' : 'f', 25 + 3 * i, size, style).length);
      expect(Math.max(...weights), size).toBeLessThan(most[size]);
    }
  });

  it('is quick to draw', () => {
    const draw = (from: number) => {
      const start = performance.now();
      for (let i = 0; i < 100; i++) fresh(bornLook(9, from + i, 7000 + i), i % 2 === 0 ? 'm' : 'f', 25 + (i % 60), 'row', style);
      return performance.now() - start;
    };
    // About 2 ms each on one core; the limit is for a busy machine.
    expect(Math.min(draw(0), draw(200), draw(400))).toBeLessThan(1500);
  });

  it('gives no two of fifty people the same face', () => {
    const all = Array.from({ length: 50 }, (_, i) => fresh(bornLook(12, i, 300 + i), 'm', 60, 'card', style));
    expect(new Set(all).size).toBe(50);
  });

  it('draws something plain when the numbers are spoiled', () => {
    for (const spoiled of ['', '<script>', 'é'.repeat(GENES.length), undefined, null, 5, {}] as unknown as string[]) {
      const svg = drawFace(spoiled, 'x' as 'm', Number.NaN, 'card', 'smart', style);
      expect(svg).toContain('<path');
      expect(svg).not.toMatch(/script|NaN/);
    }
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
