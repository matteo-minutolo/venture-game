/** What every character is made of: outline, body, eyes, mouths, hands and shoes. */
import { blob, curve, fill, mirrored, oval, place, shade, stroke, type Part } from '../../pen';

export const FUR = 0;
export const ACCENT = 1;
export const WHITE = 2;
export const LINE = 3;
export const W = 3.4;
/** A body with its outline; the shadow and the light stay inside it. */
export const solid = (c: number, d: string, shadow?: string, light?: string): Part[] => [
  stroke(LINE, W * 2, d), fill(c, d),
  ...(shadow === undefined ? [] : [{ ...shade(-0.2, fill(c, shadow)), inside: d }]),
  ...(light === undefined ? [] : [{ ...shade(0.4, fill(c, light)), inside: d, fine: true }]),
];
export const eye = (x: number, y: number, r: number, look = 0): Part[] => [
  fill(2, oval(x, y, r, r * 1.28)), stroke(LINE, 1.6, oval(x, y, r, r * 1.28)),
  fill(LINE, oval(x + r * (0.22 + look), y + r * 0.2, r * 0.56, r * 0.74)), fill(2, oval(x + r * (0.4 + look), y - r * 0.14, r * 0.2)),
];
export const limb = (c: number, points: string, w = 5): Part[] => [stroke(LINE, w + 4, curve(points)), stroke(c, w - 1.5, curve(points))];
/** A closed glove with its thumb up. */
export const glove = (x: number, y: number, s: number, turn = 0, mirror = false): Part[] => {
  const to = (d: string) => place(d, x, y, s, turn, mirror);
  return [
    ...solid(2, to(blob('-8,-3 -4,-7 -4,-15 0,-18 4,-15 3,-7 9,-6 11,0 9,7 3,10 -5,9 -9,4'))),
    stroke(LINE, 1.6, to(curve('4,-2.6 9.4,-2.4')), to(curve('4,1.4 9.6,1.6')), to(curve('3.4,5.2 8,5.4'))),
  ];
};
export const shoe = (x: number, y: number, mirror = false): Part[] => [
  ...solid(1, place(blob('-5,-4 2,-5 8,-2 12,3 11,6! -5,6! -6,1'), x, y, 1, 0, mirror)), stroke(2, 1.6, place('M-4 4L9 4', x, y, 1, 0, mirror)),
];


/** The other half of an outline given from top to bottom, right side first; points on the axis are not repeated. */
export const twin = (half: string) => {
  const points = half.trim().split(/\s+/);
  const left = points.map((p) => {
    const [x, y] = p.replace('!', '').split(',');
    return { x: Number(x), text: `${(100 - Number(x)).toFixed(2)},${y}${p.endsWith('!') ? '!' : ''}` };
  }).filter((p) => p.x !== 50).reverse();
  return [...points, ...left.map((p) => p.text)].join(' ');
};
export const sym = (half: string, ease?: number) => blob(twin(half), ease);
/** The same shape on the two sides, as one path. */
export const both = (points: string, ease?: number) => { const d = blob(points, ease); return d + mirrored(d); };
export const pair = (c: number, points: string, shadow?: string, light?: string): Part[] => [
  ...solid(c, blob(points), shadow && blob(shadow), light && blob(light)),
  ...solid(c, mirrored(blob(points)), shadow && mirrored(blob(shadow)), light && mirrored(blob(light)))];
/** Parts moved, turned and resized together, their lines too. */
export const put = (parts: readonly Part[], x: number, y: number, s = 1, turn = 0, mirror = false): Part[] => parts.map((p) => ({
  ...p, d: place(p.d, x, y, s, turn, mirror), ...(p.line === undefined ? {} : { line: p.line * s }),
  ...(p.inside === undefined ? {} : { inside: place(p.inside, x, y, s, turn, mirror) }),
}));

/** An angry eye under a slanted lid, drawn for the left side of a face around 0,0. */
const GLARE: Part[] = (() => {
  const d = blob('-8,-5! 7,1! 5.4,6.4 -1.4,7.6 -7,3.4');
  return [fill(WHITE, d), { ...fill(LINE, oval(1.6, 1.6, 3.5, 4.6)), inside: d }, { ...fill(WHITE, oval(2.8, 1.2, 1.2)), inside: d }, stroke(LINE, 1.6, d),
    fill(LINE, blob('-12,-5 -8,-9 2,-5.6! 9.4,-1.4! 9,2.8! 0,-1.4 -9,-3.4'))];
})();
export const glare = (x: number, y: number, s = 1): Part[] => [...put(GLARE, x, y, s), ...put(GLARE, 100 - x, y, s, 0, true)];
/** Two round eyes side by side that look the same way. */
export const eyes = (x: number, y: number, r: number, gap: number): Part[] => [...eye(x - gap, y, r), ...eye(x + gap, y, r, -0.3)];
/** Happy closed eyes. */
export const shut = (x: number, y: number, w: number): Part => stroke(LINE, 2.6, curve(`${x - w},${y + w * 0.35} ${x},${y - w * 0.55} ${x + w},${y + w * 0.35}`));
/** An open laugh with its tongue, `w` wide on each side. */
export const laugh = (x: number, y: number, w: number, tongue = ACCENT): Part[] => {
  const d = blob(`${x - w},${y}! ${x},${y + w * 0.2} ${x + w},${y}! ${x + w * 0.76},${y + w * 0.76} ${x},${y + w * 1.12} ${x - w * 0.76},${y + w * 0.76}`);
  return [fill(LINE, d), { ...fill(tongue, oval(x, y + w * 1.02, w * 0.56, w * 0.36)), inside: d },
    { ...fill(WHITE, blob(`${x - w},${y - 1}! ${x + w},${y - 1}! ${x + w * 0.9},${y + w * 0.2} ${x},${y + w * 0.4} ${x - w * 0.9},${y + w * 0.2}`)), inside: d },
    stroke(LINE, 1.8, d), stroke(LINE, 2.2, curve(`${x - w * 1.18},${y + 0.8} ${x - w},${y - 0.2} ${x - w * 0.92},${y - w * 0.2}`), curve(`${x + w * 1.18},${y + 0.8} ${x + w},${y - 0.2} ${x + w * 0.92},${y - w * 0.2}`))];
};
/** A crooked smile. */
export const smirk = (x: number, y: number, w: number): Part => stroke(LINE, 2.6, curve(`${x - w},${y + w * 0.1} ${x - w * 0.2},${y + w * 0.5} ${x + w},${y - w * 0.3}`), curve(`${x + w * 0.8},${y - w * 0.52} ${x + w},${y - w * 0.3} ${x + w * 1.06},${y}`));
/** An open hand with four fingers, waving. */
export const palm = (x: number, y: number, s: number, turn = 0, mirror = false): Part[] => put([
  ...solid(WHITE, blob('-6,6 -8,-1 -14,-5 -13,-9 -7,-7 -7,-15 -3,-16 -1.4,-8 0.4,-17 4.4,-16.4 4,-7 8,-13 11,-10.6 8,-2 6,6 0,9')),
], x, y, s, turn, mirror);
/** A fist closed around something. */
export const fist = (x: number, y: number, s: number, turn = 0, mirror = false): Part[] => put([
  ...solid(WHITE, blob('-7,-5 0,-8 7,-5 8,2 4,8 -4,8 -8,2')), stroke(LINE, 1.6, curve('-7,-1.6 -1,-1'), curve('-7.4,2.4 -1.4,2.8'), curve('0,-6 1.4,0 -1,6')),
], x, y, s, turn, mirror);
