/** What is worn on the face: glasses and earrings. */
import { along, earOf, UNIT } from './features';
import type { Head } from './features';
import type { CutName } from './hairdo';
import type { Point } from './light';
import { closed, disc, line } from './shapes';
import type { Shape } from './shapes';
import type { Means } from './sizes';

/** Shapes of lens, in centimetres: half width, half height, how square, how much the outer corner rises. */
const LENSES = [
  [2.15, 1.7, 0.95, 0], [2.4, 1.5, 0.6, 0], [2.4, 1.7, 0.5, 0.1], [2.4, 1.55, 0.7, 0.45], [2.3, 1.4, 0.75, 0], [2.45, 1.85, 0.78, 0.1],
] as const;
/** Tortoiseshell, black, steel, gold, dark red, blue. */
const FRAMES = [['#5b3a22', 1.05], ['#1d1a1a', 1.05], ['#8b8f95', 0.5], ['#b08a48', 0.5], ['#5a2428', 0.95], ['#26374c', 0.95]] as const;

/** Frames that stand before the eyes; their arms go back to the ears. */
export function eyeglasses({ a, put }: Head, page: boolean): Shape[] {
  const [frame, width] = FRAMES[Math.floor((a.sex === 'm' ? 4.4 : 6) * a.draw('frame colour'))]!;
  const shape = Math.floor(6 * a.draw('frame shape'));
  const [w, h, square, cat] = LENSES[a.sex === 'm' && shape === 3 ? 1 : shape]!;
  // Some frames hold the lenses from above only.
  const half = width < 0.9 && a.draw('frame half') < 0.4, { eyeX, eyeZ, cheek } = a.form, wide = page ? width : width * 1.5;
  const P = (x: number, y: number): Point => put(x, y, eyeZ + 3.0 - 0.055 * x * x);
  const lens = (s: 1 | -1) => along(19, (q): Point => {
    const t = (2 * Math.PI * q * 19) / 20, [c, d] = [Math.cos(t), Math.sin(t)], x = w * Math.sign(c) * Math.abs(c) ** square;
    return P(s * (eyeX + 0.05 + x), 0.3 + h * Math.sign(d) * Math.abs(d) ** square * (d > 0 ? 1.08 : 0.94) - (d < 0.3 ? cat * Math.max(0, x / w) : 0));
  });
  const both = [lens(-1), lens(1)], glass = both.map((l) => closed(l)).join('');
  const arm = (s: 1 | -1) => line([P(s * (eyeX + w), -0.4), put(s * (cheek + 0.25), -0.55, 5), put(s * (cheek + 0.55), -0.7, -0.3)]);
  const joined = line([P(-eyeX + w, -0.2), P(0, -0.55), P(eyeX - w, -0.2)]) + arm(-1);
  const cast = (d: string): Shape => ({ d, stroke: '#2a120c', width: wide * 1.3, opacity: 0.16 });
  return [
    { ...cast(both.map((l) => closed(l.map(([x, y]): Point => [x - 0.7, y + 1.1]))).join('')) },
    { d: glass, fill: '#dfeef2', opacity: 0.09 },
    ...(half ? [{ d: glass, stroke: frame, width: wide * 0.5, opacity: 0.6 }, { d: both.map((l) => line([...l.slice(10), l[0]!])).join('') + joined, stroke: frame, width: wide * 1.5 }]
      : [{ d: glass + joined, stroke: frame, width: wide }]),
    ...(page ? [{ d: both.map((l) => line(l.slice(12, 17).map(([x, y]): Point => [x - 0.08, y - 0.12]))).join(''), stroke: '#ffffff', width: 0.22, opacity: 0.45 },
      { d: [-1, 1].map((s) => line([P(s * eyeX - w * 0.55, -h * 0.5), P(s * eyeX - w * 0.15, -h * 0.66)])).join(''), stroke: '#ffffff', width: 0.7, opacity: 0.28 }] : []),
  ];
}

/** Cuts that leave the near ear free. */
const FREE: readonly CutName[] = ['shorn', 'fade', 'pixie', 'chignon', 'highBun', 'puff', 'tail', 'crown'];
export function earrings(head: Head, cut: CutName, means: Means): Shape[] {
  const { a } = head;
  if (a.sex === 'm' || a.child !== undefined || !FREE.includes(cut) || a.draw('earrings') < 0.25) return [];
  const [x, y] = earOf(head, -1).lobe;
  const metal = a.draw('metal') < 0.65 ? '#d9b264' : '#c9ced2', kind = a.draw('earring kind'), U = UNIT / 2.75;
  if (kind < 0.35) return [{ d: disc(x, y, 0.95 * U), fill: means === 'rich' ? '#f2ece2' : metal }, { d: disc(x + 0.3, y - 0.3, 0.3), fill: '#ffffff', opacity: 0.8 }];
  if (kind < 0.6) return [{ d: disc(x, y + 2.6, 1.7, 2.7), stroke: metal, width: 0.6 }, { d: line([[x + 1.2, y + 0.9], [x + 1.65, y + 2.4], [x + 1.4, y + 4]]), stroke: '#fff6e0', width: 0.25, opacity: 0.8 }];
  const stone = means === 'rich' ? ['#3f7d68', '#7a2f3d', '#f2ece2', '#35567d'][Math.floor(4 * a.draw('stone'))]! : metal;
  return [{ d: line([[x, y], [x, y + 2.4]]), stroke: metal, width: 0.45 }, { d: disc(x, y + 3.4, 0.95, 1.45), fill: stone }, { d: disc(x + 0.25, y + 2.9, 0.28), fill: '#ffffff', opacity: 0.7 }];
}
