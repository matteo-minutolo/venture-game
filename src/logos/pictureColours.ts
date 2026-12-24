/** The colours of a picture, and pairs for a logo made from them. Works on bytes already read: it opens and sends nothing. */
import { channels, contrast, distance, SWATCHES } from './colours';

const MOST_COLOURS = 5;
/** Shades nearer than this are the same colour to the eye. */
const SAME = 70;
/** Less than this part of the picture is a detail. */
const LEAST_PART = 0.03;
const GOOD_CONTRAST = 3.6;

/** From the pixels of a picture, four bytes each as a canvas gives them; the most telling colour first. */
export function mainColours(pixels: Uint8ClampedArray): string[] {
  const bins = new Map<number, [number, number, number, number]>();
  let all = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) continue;
    const [r, g, b] = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    bins.set(key, [bin[0] + r, bin[1] + g, bin[2] + b, bin[3] + 1]);
    all++;
  }
  const groups: { hex: string; count: number }[] = [];
  for (const [r, g, b, count] of [...bins.values()].sort((a, b) => b[3] - a[3])) {
    const hex = `#${[r, g, b].map((sum) => Math.round(sum / count).toString(16).padStart(2, '0')).join('')}`;
    const near = groups.find((group) => distance(group.hex, hex) < SAME);
    if (near === undefined) groups.push({ hex, count });
    else near.count += count;
  }
  // White paper and black outlines fill many pictures without being what they are remembered for.
  const weight = ({ hex, count }: (typeof groups)[number]) => {
    const parts = channels(hex);
    return count * (0.15 + (Math.max(...parts) - Math.min(...parts)) / 255);
  };
  return groups.filter(({ count }) => count >= all * LEAST_PART).sort((a, b) => weight(b) - weight(a)).slice(0, MOST_COLOURS).map(({ hex }) => hex);
}

/** Pairs that can be read, those with both colours from the picture first. */
export function pairsOf(colours: readonly string[]): { ground: string; ink: string }[] {
  const both = colours.flatMap((ground) => colours.filter((ink) => contrast(ground, ink) >= GOOD_CONTRAST).map((ink) => ({ ground, ink })));
  const mixed = colours.slice(0, 3).flatMap((colour) => (
    [SWATCHES.white, SWATCHES.ivory, SWATCHES.black, SWATCHES.navy]
      .filter((other) => contrast(colour, other) >= GOOD_CONTRAST)
      .flatMap((other) => [{ ground: colour, ink: other }, { ground: other, ink: colour }])
  ));
  return [...both, ...mixed].filter((pair, i, all) => all.findIndex((p) => p.ground === pair.ground && p.ink === pair.ink) === i);
}

/**
 * The measures written at the start of a PNG or JPEG, or null for any other kind of file.
 * Read before opening the picture: a small file can hold one of a billion pixels.
 */
export function pictureSize(bytes: Uint8Array): { width: number; height: number } | null {
  const at = (i: number) => bytes[i] ?? 0;
  const size = (width: number, height: number) => (width > 0 && height > 0 ? { width, height } : null);
  const isPng = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b);
  if (isPng) {
    const long = (i: number) => ((at(i) << 24) | (at(i + 1) << 16) | (at(i + 2) << 8) | at(i + 3)) >>> 0;
    return bytes.length < 24 ? null : size(long(16), long(20));
  }
  if (at(0) !== 0xff || at(1) !== 0xd8) return null;
  for (let i = 2; i + 8 < bytes.length;) {
    if (at(i) !== 0xff) return null;
    const mark = at(i + 1);
    if (mark === 0xff) {
      i++;
      continue;
    }
    // The start of the image, in any of its forms; the three left out are tables.
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return size((at(i + 7) << 8) | at(i + 8), (at(i + 5) << 8) | at(i + 6));
    const length = (at(i + 2) << 8) | at(i + 3);
    if (length < 2) return null;
    i += 2 + length;
  }
  return null;
}
