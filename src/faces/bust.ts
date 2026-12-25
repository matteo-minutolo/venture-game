/** What styles that model volumes share: neck and clothes, glasses, the lines of age. */
import type { Anatomy } from './anatomy';
import { place } from './features';
import type { Head, Point } from './head';
import { hex } from './palette';
import type { Rgb } from './palette';
import { box, brush, closed, line } from './shapes';
import type { Drawing, Shape } from './shapes';
import { clothes } from './wardrobe';
import type { Dress, Size } from './sizes';

/** A patch of colour that fades at its edge. */
export const soft = (cx: number, cy: number, rx: number, ry: number, colour: Rgb, opacity: number): Shape => ({
  d: box(cx - rx, cy - ry, cx + rx, cy + ry),
  fill: { round: [cx, cy, rx, ry], stops: [[0, hex(colour), opacity], [0.5, hex(colour), opacity * 0.6], [1, hex(colour), 0]] },
});

/** What the years write: the fine lines that the volume does not show. */
export function wrinkles(a: Anatomy, head: Head): string {
  const { old, eyeX, eyeW, browY } = a;
  if (old < 0.12) return '';
  const all: Point[][] = [];
  const at = (x: number, y: number) => place(head.at(x, y));
  for (let k = 0; k < 1 + Math.round(2.4 * old); k++) {
    const y = browY - 0.17 - 0.095 * k, w = 0.36 - 0.05 * k;
    all.push([-w, -w / 2, 0, w / 2, w].map((x) => at(x, y + 0.012 * Math.sin(9 * x + 5 * a.draw(40 + k)) + 0.03 * x * x)));
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 1 + Math.round(2 * old); k++) {
      const [x, y] = [side * (eyeX + eyeW + 0.035), 0.0 + 0.035 * (k - 0.6)];
      all.push([at(x, y), at(x + side * 0.05, y + 0.03 * (k - 0.8)), at(x + side * 0.1, y + 0.065 * (k - 0.7))]);
    }
    all.push([at(side * 0.05, browY + 0.06), at(side * 0.056, browY + 0.03), at(side * 0.052, browY)]);
  }
  return all.map((p) => brush(p, (t) => 0.55 * Math.sin(Math.PI * (0.08 + 0.84 * t)))).join('');
}

/** Frames drawn over the eyes; the near arm goes to the ear. */
export function eyeglasses(a: Anatomy, head: Head): Shape[] {
  const frame = ['#1d1a1a', '#4a3020', '#6d6f74', '#8a6a35'][Math.floor(4 * a.draw(51))]!;
  const [w, h] = [0.225 + 0.02 * a.draw(52), 0.15 + 0.04 * a.draw(53)], square = 0.55 + 0.4 * a.draw(54);
  const width = frame === '#6d6f74' || frame === '#8a6a35' ? 0.65 : 1.15;
  const z = head.depth(a.eyeX, 0.0) + 0.1;
  const P = (x: number, y: number): Point => {
    const [sx, sy] = head.turn(x, y, z - 0.55 * Math.max(0, Math.abs(x) - 0.2) ** 2);
    return place([sx, sy]);
  };
  const lens = (s: 1 | -1) => Array.from({ length: 14 }, (_, i): Point => {
    const t = (2 * Math.PI * i) / 14, [c, d] = [Math.cos(t), Math.sin(t)];
    return P(s * (a.eyeX + 0.005) + w * Math.sign(c) * Math.abs(c) ** square, 0.02 + h * Math.sign(d) * Math.abs(d) ** square * (d > 0 ? 1.05 : 0.95));
  });
  const [near, far] = [lens(-1), lens(1)];
  const [x0, y0] = P(-a.eyeX - w, -0.045);
  return [
    { d: closed(near) + closed(far), fill: '#dfeef2', opacity: 0.09 },
    { d: [near, far].map((l) => closed(l)).join('') + line([P(-a.eyeX + w, -0.03), P(0, -0.062), P(a.eyeX - w, -0.03)]) + line([[x0, y0], place([-a.cheek * 0.9 - 0.02, -0.04])]), stroke: frame, width },
    { d: line([P(-a.eyeX - w * 0.5, -h * 0.55), P(-a.eyeX - w * 0.05, -h * 0.72)]) + line([P(a.eyeX - w * 0.1, -h * 0.68), P(a.eyeX + w * 0.4, -h * 0.6)]), stroke: '#ffffff', width: 0.7, opacity: 0.35 },
  ];
}

/** The neck and the clothes; `back` is what the neck hides. */
export function bustOf(a: Anatomy, tone: (t: number) => Rgb, size: Size, dress: Dress): { back: Drawing; neck: Drawing; front: Drawing } {
  const f = a.sex === 'f';
  const P = (x: number, y: number): Point => place([x, y - 0.18]);
  const lean = 0.1;
  const n = a.neck;
  const jaw = a.chin;
  // The neck: a column with the shadow of the jaw on it.
  const column = [P(-n * 1.02 - 0.12, 0.5), P(-n * 0.98 - 0.08, 1.2), P(-n * 1.2 - 0.06, 1.62), P(-0.8, 2.6), P(0.95, 2.6), P(n * 1.15 + 0.12, 1.62), P(n * 0.88 + 0.12, 1.2), P(n * 0.86 + 0.14, 0.5)];
  const [cx, cy] = place([lean, jaw]);
  const all: (Shape | Drawing[number])[] = [{ clip: closed(column), shapes: [
    { d: closed(column), fill: { line: [P(-n - 0.1, 0)[0], 0, P(n + 0.15, 0)[0], 0], stops: [[0, hex(tone(0.1))], [0.3, hex(tone(0.3))], [0.62, hex(tone(0.55))], [0.86, hex(tone(0.58))], [1, hex(tone(0.4))]] } },
    ...(size === 'row' ? [] : [
      { d: brush([P(-0.36, 1.05), P(-0.2, 1.35), P(0.02, 1.68)], () => 1.6), fill: hex(tone(0.62)), opacity: 0.22 },
      { d: brush([P(0.5, 1.1), P(0.36, 1.4), P(0.2, 1.68)], () => 1.4), fill: hex(tone(0.16)), opacity: 0.2 + 0.25 * a.old },
      ...(a.old > 0.3 ? [{ d: [1.3, 1.44].map((y) => brush([P(-0.3, y), P(0.05, y + 0.06), P(0.42, y)], (t: number) => 0.6 * Math.sin(Math.PI * t))).join(''), fill: hex(tone(0.12)), opacity: 0.5 * a.old }] : []),
    ]),
    soft(cx - 2, cy + 2, 21, 11, tone(0.02), 0.95),
    soft(cx - 8, cy + 6, 16, 12, tone(0.02), 0.5),
  ] }];
  const w = a.shoulders;
  const slope = f ? 0.05 : 0;
  const body = [P(-0.52, 1.5), P(-0.95, 1.68 + slope), P(-w + 0.12, 1.92 + slope), P(-w - 0.08, 2.35), P(-w - 0.2, 3.4), P(w + 0.25, 3.4), P(w + 0.1, 2.35), P(w - 0.02, 1.94 + slope), P(1.05, 1.68 + slope), P(0.66, 1.5)];
  const { behind, front } = clothes(a, dress, size, body, P);
  return { back: behind, neck: all, front };
}
