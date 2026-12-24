import { describe, expect, it } from 'vitest';
import { contrast, distance, isColour } from '../../src/logos/colours';
import { mainColours, pairsOf, pictureSize } from '../../src/logos/pictureColours';

/** A picture of blocks of colour, each as many pixels as said. */
function pixels(...blocks: [string, number, number?][]): Uint8ClampedArray {
  return Uint8ClampedArray.from(blocks.flatMap(([hex, count, alpha = 255]) => {
    const x = parseInt(hex.slice(1), 16);
    return Array.from({ length: count }, (_, i) => [(x >> 16) + (i % 3), ((x >> 8) & 255) - (i % 2), x & 255, alpha]).flat();
  }));
}

describe('mainColours', () => {
  it('finds the colours that take most room, joining their shades', () => {
    const found = mainColours(pixels(['#1f4fbf', 500], ['#f6cf47', 300], ['#1f4cb8', 100], ['#cf2f35', 4]));
    expect(found).toHaveLength(2);
    expect(distance(found[0]!, '#1f4fbf')).toBeLessThan(20);
    expect(distance(found[1]!, '#f6cf47')).toBeLessThan(20);
  });

  it('puts a real colour before the white around it, and leaves out what is transparent', () => {
    const found = mainColours(pixels(['#ffffff', 900], ['#cf2f35', 300], ['#00ff00', 2000, 0]));
    expect(distance(found[0]!, '#cf2f35')).toBeLessThan(20);
    expect(found.some((c) => distance(c, '#00ff00') < 60)).toBe(false);
  });

  it('finds nothing in nothing', () => {
    expect(mainColours(new Uint8ClampedArray())).toEqual([]);
    expect(mainColours(pixels(['#123456', 50, 0]))).toEqual([]);
  });
});

describe('pairsOf', () => {
  it('makes pairs that can be read out of any colours', () => {
    for (const colours of [['#808080'], ['#1f4fbf', '#f6cf47'], ['#777777', '#7a7a7a', '#818181'], ['#ffffff'], ['#000000', '#010101']]) {
      const pairs = pairsOf(colours);
      expect(pairs.length).toBeGreaterThanOrEqual(2);
      for (const { ground, ink } of pairs) {
        expect(isColour(ground) && isColour(ink)).toBe(true);
        expect(contrast(ground, ink)).toBeGreaterThanOrEqual(3.6);
        expect(colours.includes(ground) || colours.includes(ink)).toBe(true);
      }
    }
    expect(pairsOf(['#1f4fbf', '#f6cf47'])[0]).toEqual({ ground: '#1f4fbf', ink: '#f6cf47' });
    expect(pairsOf([])).toEqual([]);
  });
});

describe('pictureSize', () => {
  const png = (w: number, h: number) => Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, ...[w, h].flatMap((x) => [x >>> 24, (x >> 16) & 255, (x >> 8) & 255, x & 255]),
  ]);

  it('reads the measures of a PNG and of a JPEG', () => {
    expect(pictureSize(png(640, 70_000))).toEqual({ width: 640, height: 70_000 });
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc2, 0, 11, 8, 0x01, 0x2c, 0x02, 0x58, 3, 0, 0, 0]);
    expect(pictureSize(jpeg)).toEqual({ width: 600, height: 300 });
  });

  it('refuses everything else, whatever its name says', () => {
    for (const bytes of [[], [0xff, 0xd8], [0xff, 0xd8, 0xff, 0xe0, 0, 0], [...'<svg xmlns="http://www.w3.org/2000/svg">'].map((c) => c.charCodeAt(0)), [...png(1, 1).slice(0, 18)], [...png(0, 5)]]) {
      expect(pictureSize(Uint8Array.from(bytes))).toBeNull();
    }
  });
});
