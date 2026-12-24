/** Faces, hands and feet that are not all alike, and what lets a character be drawn in any size and then fitted. */
import { blob, curve, fill, fine, flatten, oval, place, polygon, shade, stroke, type Drawing, type Part } from '../../pen';
import { ACCENT, eye, LINE, put, W, WHITE } from './kit';

const FIELD = 'M-80 -80L200 -80L200 200L-80 200Z';
/** A body lit from the upper left: outline, colour, and a shadow along the edges on the other side. */
export const lit = (c: number, d: string, light?: string, by: readonly [number, number] = [7, 5], tone = 0): Part[] => [
  stroke(LINE, W * 2, d), shade(tone, fill(c, d)),
  { ...shade(tone - 0.2, fill(c, FIELD + place(d, -by[0], -by[1]))), evenOdd: true, inside: d },
  ...(light === undefined ? [] : [{ ...shade(tone + 0.4, fill(c, light)), inside: d, fine: true }]),
];
/** A lit ball with its glint. */
export const ball = (c: number, x: number, y: number, rx: number, ry = rx, tone = 0): Part[] => lit(c, oval(x, y, rx, ry),
  place(blob('-0.8,0.02 -0.68,-0.4 -0.3,-0.74 -0.12,-0.74 -0.42,-0.46 -0.62,-0.06'), x, y, 1).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a: string, b: string) => `${(x + (Number(a) - x) * rx).toFixed(2)} ${(y + (Number(b) - y) * ry).toFixed(2)}`),
  [rx * 0.24, ry * 0.18], tone);

/** Two dark round eyes with a glint. */
export const dots = (x: number, y: number, gap: number, r = 4): Part[] => [
  fill(LINE, oval(x - gap, y, r, r * 1.24), oval(x + gap, y, r, r * 1.24)), fill(WHITE, oval(x - gap + r * 0.32, y - r * 0.46, r * 0.36), oval(x + gap + r * 0.32, y - r * 0.46, r * 0.36)),
];
/** One heavy-lidded eye; the lid has the colour of the body. */
export const lidded = (x: number, y: number, r: number, c = 0, look = 0): Part[] => [
  ...eye(x, y, r, look), { ...fill(c, polygon([[x - r * 2, y - r * 2], [x + r * 2, y - r * 2], [x + r * 2, y - r * 0.1], [x - r * 2, y - r * 0.1]])), inside: oval(x, y, r, r * 1.28) },
  stroke(LINE, 1.6, oval(x, y, r, r * 1.28)), stroke(LINE, 2.6, `M${x - r * 1.05} ${y - r * 0.1}L${x + r * 1.05} ${y - r * 0.1}`),
];
/** Wide open, with a tiny pupil: too much coffee, or a fright. */
export const startled = (x: number, y: number, r: number): Part[] => [fill(WHITE, oval(x, y, r)), stroke(LINE, 1.8, oval(x, y, r)), fill(LINE, oval(x, y, r * 0.34))];
export const smile = (x: number, y: number, w: number, deep = 0.55, line = 2.8): Part => stroke(LINE, line, curve(`${x - w},${y} ${x},${y + w * deep} ${x + w},${y}`));
/** A mouth that whistles, sings or marvels. */
export const ooh = (x: number, y: number, rx: number, ry = rx * 1.2, tongue = ACCENT): Part[] => [
  fill(LINE, oval(x, y, rx, ry)), { ...fill(tongue, oval(x, y + ry * 0.75, rx * 0.8, ry * 0.5)), inside: oval(x, y, rx * 0.84, ry * 0.86) }];
/** Clenched teeth, `w` wide on each side. */
export const teeth = (x: number, y: number, w: number, h: number, bend = 2, n = 5): Part[] => {
  const d = blob(`${x - w},${y - bend}! ${x},${y} ${x + w},${y - bend}! ${x + w * 0.92},${y + h - bend * 0.5} ${x},${y + h} ${x - w * 0.92},${y + h - bend * 0.5}`);
  return [fill(WHITE, d), { ...stroke(LINE, 1.5, ...Array.from({ length: n - 1 }, (_, i) => bar(x - w + (2 * w * (i + 1)) / n, y - bend - 2, x - w + (2 * w * (i + 1)) / n, y + h + 2)), bar(x - w, y + h * 0.48 - bend * 0.4, x + w, y + h * 0.48 - bend * 0.4)), inside: d }, stroke(LINE, 2.6, d)];
};
export const cheeks = (x: number, y: number, gap: number, r = 3.6, c = ACCENT, tone = 0): Part => fine({ ...shade(tone, fill(c, oval(x - gap, y, r, r * 0.66), oval(x + gap, y, r, r * 0.66))), opacity: 0.75 });
/** Eyebrows; `tilt` above zero is cross, below is worried. */
export const brows = (x: number, y: number, gap: number, w = 5, tilt = 0, line = 2.8): Part => stroke(LINE, line, curve(`${x - gap - w},${y - tilt} ${x - gap},${y - w * 0.4} ${x - gap + w},${y + tilt}`), curve(`${x + gap - w},${y + tilt} ${x + gap},${y - w * 0.4} ${x + gap + w},${y - tilt}`));
export const lashes = (x: number, y: number, r: number, way: 1 | -1): Part => stroke(LINE, 1.8, `M${x + way * r * 0.8} ${y - r * 0.6}L${x + way * r * 1.7} ${y - r * 1.2}`, `M${x + way * r} ${y}L${x + way * r * 2} ${y - r * 0.3}`);
/** Handlebars. */
export const moustache = (x: number, y: number, w: number, c = LINE, tone = 0): Part[] => {
  const d = place(blob('0,-3 5,-6 12,-4 18,1 25,-5! 24,5 16,9 7,7 0,2 -7,7 -16,9 -24,5 -25,-5! -18,1 -12,-4 -5,-6'), x, y, w / 25);
  return [stroke(LINE, 3, d), shade(tone, fill(c, d))];
};

/** A mitten of the colour of the body: a round hand and its thumb. */
export const mitt = (c: number, x: number, y: number, s = 1, turn = 0, mirror = false): Part[] => put([
  stroke(LINE, W * 2, blob('-6,5 -7,-3 -3,-9 3,-9 6,-5 11,-8 13,-4 9,2 5,7 -2,8')), fill(c, blob('-6,5 -7,-3 -3,-9 3,-9 6,-5 11,-8 13,-4 9,2 5,7 -2,8')),
], x, y, s, turn, mirror);
/** A rubber boot seen from the side; `y` is the ground. */
export const boot = (c: number, x: number, y: number, s = 1, mirror = false): Part[] => put([
  ...lit(c, blob('-6,-17! 5,-17! 5,-8 12,-6 15,0! -6,0!', 0.3), undefined, [3, 2]), stroke(LINE, 1.6, 'M-6 -12.6L5 -12.6'),
], x, y, s, 0, mirror);
/** A plain bare foot. */
export const foot = (c: number, x: number, y: number, rx = 9, ry = 5): Part[] => lit(c, blob(`${x - rx},${y + ry}! ${x - rx * 0.8},${y - ry * 0.7} ${x},${y - ry} ${x + rx * 0.8},${y - ry * 0.7} ${x + rx},${y + ry}!`), undefined, [2, 1.5]);

/** A straight piece of line, written so that it can be moved and turned. */
export const bar = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0}L${x1} ${y1}`;
export const dim = (parts: readonly Part[], by: number): Part[] => parts.map((p) => (p.c === LINE ? p : { ...p, shade: (p.shade ?? 0) + by }));
export const turned = (parts: readonly Part[], turn: number, x = 50, y = 50): Part[] => put(put(parts, -x, -y), x, y, 1, turn);

/** Brings a character, however it was drawn, to fill the field of 100 by 100. */
export function fit(parts: Drawing, margin = 2): Drawing {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    if (p.inside !== undefined) continue;
    const by = (p.line ?? 0) / 2;
    for (const [x, y] of flatten(p.d, 5).flat()) [x0, y0, x1, y1] = [Math.min(x0, x - by), Math.min(y0, y - by), Math.max(x1, x + by), Math.max(y1, y + by)];
  }
  const s = (100 - 2 * margin) / Math.max(x1 - x0, y1 - y0);
  return put(parts, 50 - ((x0 + x1) / 2) * s, 50 - ((y0 + y1) / 2) * s, s);
}
