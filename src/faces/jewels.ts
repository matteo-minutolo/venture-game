/** What is worn on the face: glasses and earrings. */
import type { Anatomy } from './anatomy';
import { earOf, place } from './features';
import type { CutName } from './hair';
import type { Head, Point } from './head';
import { closed, disc, line } from './shapes';
import type { Shape } from './shapes';
import type { Means, Size } from './sizes';

/** Shapes of lens: half width, half height, how square, how much the outer corner rises. */
const LENSES = [
  [0.215, 0.165, 0.95, 0], [0.235, 0.145, 0.6, 0], [0.235, 0.165, 0.5, 0.01], [0.24, 0.15, 0.7, 0.045], [0.225, 0.13, 0.75, 0], [0.24, 0.18, 0.78, 0.01],
] as const;
/** Tortoiseshell, black, steel, gold, dark red, blue. */
const FRAMES = [['#5b3a22', 1.2], ['#1d1a1a', 1.2], ['#7b7f85', 0.6], ['#a5803f', 0.6], ['#5a2428', 1.1], ['#26374c', 1.1]] as const;

/** Frames drawn over the eyes; the near arm goes to the ear. */
export function eyeglasses(a: Anatomy, head: Head): Shape[] {
  const [frame, width] = FRAMES[Math.floor((a.sex === 'm' ? 4.4 : 6) * a.draw(51))]!;
  const shape = Math.floor(6 * a.draw(52));
  const [w, h, square, cat] = LENSES[a.sex === 'm' && shape === 3 ? 1 : shape]!;
  // Some frames hold the lenses from above only.
  const half = width < 1 && a.draw(53) < 0.4;
  const z = head.depth(a.eyeX, 0.0) + 0.1;
  const P = (x: number, y: number): Point => {
    const [sx, sy] = head.turn(x, y, z - 0.55 * Math.max(0, Math.abs(x) - 0.2) ** 2);
    return place([sx, sy]);
  };
  const lens = (s: 1 | -1) => Array.from({ length: 16 }, (_, i): Point => {
    const t = (2 * Math.PI * i) / 16, [c, d] = [Math.cos(t), Math.sin(t)];
    const x = w * Math.sign(c) * Math.abs(c) ** square;
    return P(s * (a.eyeX + 0.005 + x), 0.025 + h * Math.sign(d) * Math.abs(d) ** square * (d > 0 ? 1.05 : 0.95) - (d < 0.3 ? cat * Math.max(0, x / w) : 0));
  });
  const both = [lens(-1), lens(1)];
  const [x0, y0] = P(-a.eyeX - w, -0.045);
  const joined = line([P(-a.eyeX + w, -0.03), P(0, -0.062), P(a.eyeX - w, -0.03)]) + line([[x0, y0], place([-a.cheek * 0.9 - 0.02, -0.04])]);
  return [
    { d: both.map((l) => closed(l)).join(''), fill: '#dfeef2', opacity: 0.1 },
    ...(half ? [{ d: both.map((l) => closed(l)).join(''), stroke: frame, width: 0.3, opacity: 0.6 }, { d: both.map((l) => line([...l.slice(8), l[0]!])).join('') + joined, stroke: frame, width: 1 }]
      : [{ d: both.map((l) => closed(l)).join('') + joined, stroke: frame, width }]),
    { d: line([P(-a.eyeX - w * 0.5, -h * 0.55), P(-a.eyeX - w * 0.05, -h * 0.72)]) + line([P(a.eyeX - w * 0.1, -h * 0.68), P(a.eyeX + w * 0.4, -h * 0.6)]), stroke: '#ffffff', width: 0.7, opacity: 0.35 },
  ];
}

/** Cuts that leave the near ear free. */
const FREE: readonly CutName[] = ['shorn', 'crop', 'pixie', 'chignon', 'highBun', 'puff', 'tail', 'crown', 'afro', 'longBack', 'sideBob'];
export function earrings(a: Anatomy, head: Head, cut: CutName, size: Size, means: Means): Shape[] {
  if (a.sex === 'm' || size === 'row' || !FREE.includes(cut) || a.draw(55) < 0.25) return [];
  const { outline } = earOf(a, head, -1);
  const [x, y] = [(outline[6]![0] + outline[7]![0]) / 2, outline[6]![1] - 0.6];
  const metal = a.draw(56) < 0.65 ? '#d9b264' : '#c9ced2', kind = a.draw(57);
  if (kind < 0.35) return [{ d: disc(x, y, 0.95), fill: means === 'rich' ? '#f2ece2' : metal }, { d: disc(x + 0.3, y - 0.3, 0.3), fill: '#ffffff', opacity: 0.8 }];
  if (kind < 0.6) return [{ d: disc(x, y + 2.3, 1.9, 2.4), stroke: metal, width: 0.6 }];
  const stone = means === 'rich' ? ['#3f7d68', '#7a2f3d', '#f2ece2', '#35567d'][Math.floor(4 * a.draw(58))]! : metal;
  return [{ d: line([[x, y], [x, y + 2.4]]), stroke: metal, width: 0.45 }, { d: disc(x, y + 3.3, 0.95, 1.35), fill: stone }, { d: disc(x + 0.25, y + 2.9, 0.28), fill: '#ffffff', opacity: 0.7 }];
}
