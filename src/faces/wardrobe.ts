/** Clothes, for the styles that model volumes. Points are in heads' units; `P` puts them on the drawing. */
import type { Anatomy } from './anatomy';
import { SCALE } from './features';
import type { Point } from './head';
import { clothOf, hex, mix, ramp, rgb, times } from './palette';
import type { Rgb } from './palette';
import { blob, brush, closed, cornered, disc, line, polygon } from './shapes';
import type { Drawing, Paint, Shape } from './shapes';
import type { Dress, Size } from './sizes';

type Put = (x: number, y: number) => Point;
/** The middle of the chest: the body is turned as the head is. */
const MID = 0.12;
const shades = (main: Rgb) => ramp([[0, times(main, rgb('#3f3e4a'))], [0.5, main], [1, mix(main, rgb('#ffe9cf'), 0.32)]]);

export function clothes(a: Anatomy, dress: Dress, size: Size, body: Point[], P: Put): { behind: Drawing; front: Drawing } {
  const behind: Shape[] = [];
  const front = worn();
  return { behind, front };

  function worn(): Shape[] {
  const f = a.sex === 'f', plain = size === 'row';
  const { main, shirt, accent } = clothOf(a, dress !== 'relaxed');
  const at = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => P(x, y));
  const cloth = shades(main), linen = shades(shirt);
  const [l, r] = [-a.neck - 0.13, a.neck + 0.19];
  const w = a.shoulders;
  const lit = (tone: (t: number) => Rgb): Paint => ({ line: [P(-w, 0)[0], 90, P(w, 0)[0], 100], stops: [[0, hex(tone(0.12))], [0.4, hex(tone(0.42))], [0.74, hex(tone(0.68))], [1, hex(tone(0.45))]] });
  /** The shadow under the arms and the chin, and the light on the far shoulder. */
  const volume: Shape[] = plain ? [] : [
    { d: closed(at([[-w + 0.3, 2.05], [-w + 0.45, 2.7], [-w + 0.34, 3.5], [-w + 0.6, 3.5], [-w + 0.62, 2.7]])), fill: hex(cloth(0)), opacity: 0.13 },
    { d: closed(at([[w - 0.3, 2.1], [w - 0.42, 2.7], [w - 0.28, 3.5], [w - 0.55, 3.5], [w - 0.6, 2.7]])), fill: hex(cloth(0)), opacity: 0.12 },
    { d: brush(at([[0.95, 1.72], [w - 0.25, 1.95], [w - 0.02, 2.3]]), (t) => 2.4 * Math.sin(Math.PI * t)), fill: hex(cloth(1)), opacity: 0.16 },
  ];

  const round = (from: Rgb, wide: number, deep: number): { front: Shape; edge: Point[] } => {
    const tone = shades(from);
    const edge = at([[l - 0.02, 1.38], [l + 0.05, 1.62], [(l + MID) / 2, 1.76 + deep], [MID, 1.82 + deep], [(r + MID) / 2, 1.76 + deep], [r - 0.05, 1.62], [r + 0.02, 1.38]]);
    behind.push({ d: brush(at([[l + 0.06, 1.42], [MID, 1.32], [r - 0.08, 1.42]]), () => wide * 0.8), fill: hex(tone(0.05)) });
    return {
      edge,
      front: { d: brush(edge, () => wide), fill: { line: [edge[0]![0], 0, edge.at(-1)![0], 0], stops: [[0, hex(tone(0.12))], [0.6, hex(tone(0.8))], [1, hex(tone(0.45))]] } },
    };
  };
  const pullover = (tone: (t: number) => Rgb, edge: Point[]): Shape => ({ d: cornered([edge[0]!, ...body.slice(1, -1), edge.at(-1)!], [...edge].reverse()), fill: lit(tone) });
  const polo = (from: Rgb): Shape[] => {
    const tone = shades(from);
    const across: Paint = { line: [P(l, 0)[0], 0, P(r, 0)[0], 0], stops: [[0, hex(tone(0.1))], [0.62, hex(tone(0.8))], [1, hex(tone(0.4))]] };
    return [
      { d: blob(at([[l - 0.01, 1.2], [MID - 0.1, 1.42], [r + 0.01, 1.2], [r + 0.12, 1.66], [MID, 1.86], [l - 0.1, 1.66]])), fill: across },
      ...(plain ? [] : [{ d: brush(at([[l + 0.02, 1.46], [MID, 1.64], [r - 0.02, 1.46]]), (t: number) => 1.1 * Math.sin(Math.PI * t)), fill: hex(tone(0.05)), opacity: 0.35 }]),
    ];
  };
  const turnover = (tone: (t: number) => Rgb, deep: number): Shape[] => ([-1, 1] as const).map((s) => {
    const o = s < 0 ? l : r;
    return { d: cornered(at([[o * 0.96, 1.3], [o * 0.86, 1.56], [MID + s * 0.05, deep - 0.05]]), at([[MID + s * 0.42, deep + 0.17], [o + s * 0.1, 1.66], [o + s * 0.03, 1.36]])), fill: hex(tone(s < 0 ? 0.36 : 0.66)) };
  });
  const buttons = (tone: (t: number) => Rgb, ys: readonly number[], x = MID): Shape[] => (plain ? [] : [{ d: ys.map((y) => { const [cx, cy] = P(x, y); return disc(cx, cy, 0.55); }).join(''), fill: hex(tone(0.02)), opacity: 0.7 }]);

  if (dress === 'relaxed') {
    const kind = Math.floor(a.draw(41) * 4);
    if (kind === 0) return [{ d: closed(body), fill: lit(cloth) }, ...volume, ...polo(main)];
    if (kind === 1) {
      // A shirt alone, open at the neck.
      const vee = at([[l, 1.4], [MID, 1.9], [r, 1.4]]);
      return [
        { d: cornered([vee[0]!, ...body.slice(1, -1), vee[2]!], [vee[1]!]), fill: lit(cloth) }, ...volume,
        ...(plain ? [] : [{ d: line(at([[MID + 0.09, 1.95], [MID + 0.11, 3.5]])), stroke: hex(cloth(0.05)), width: 0.4, opacity: 0.6 }]),
        ...buttons(cloth, [2.2, 2.62]), ...turnover(cloth, 1.95),
      ];
    }
    const neck = round(main, 2.9, 0.06);
    // Under the pullover, the collar of a shirt.
    const under = kind === 3 && !f ? turnover(linen, 1.74) : [];
    return [...under, pullover(cloth, neck.edge), ...volume, neck.front];
  }

  const all: Shape[] = [];
  const deep = f ? 2.62 : 2.55;
  const inner = a.draw(42);
  const chest = (tone: (t: number) => Rgb, top: Point[], pointed = false): Shape => ({
    d: cornered(...(pointed ? top.map((p) => [p]) : [top]), at([[1.1, 1.8], [0.8, 3.5]]), at([[-0.6, 3.5], [-0.9, 1.8]])),
    fill: { line: [P(-0.6, 0)[0], 0, P(0.85, 0)[0], 0], stops: [[0, hex(tone(0.14))], [0.5, hex(tone(0.5))], [0.8, hex(tone(0.62))], [1, hex(tone(0.4))]] },
  });
  if (dress === 'formal' && !f) {
    all.push(
      chest(linen, at([[l, 1.4], [MID, 1.66], [r, 1.4]])),
      { d: polygon(at([[0.06, 1.88], [0.2, 1.88], [0.35, 2.55], [0.4, 3.5], [-0.14, 3.5], [-0.08, 2.55]])), fill: { line: [P(-0.08, 0)[0], 0, P(0.36, 0)[0], 0], stops: [[0, hex(times(accent, rgb('#808088')))], [0.6, hex(accent)], [1, hex(times(accent, rgb('#b8b0b0')))]] } },
      ...stripes(a, accent, at, plain),
      { d: closed(at([[-0.01, 1.68], [0.13, 1.65], [0.27, 1.68], [0.22, 1.9], [0.05, 1.9]])), fill: hex(mix(accent, rgb('#ffffff'), 0.08)) },
      ...turnover(linen, 1.68),
    );
  } else if (f ? inner < 0.4 : inner < 0.3) {
    // A fine pullover under the jacket.
    const colour = f ? (inner < 0.2 ? shirt : accent) : mix(main, rgb('#20242c'), 0.45);
    if (!f || inner < 0.2) all.push(chest(shades(colour), at([[l, 1.4], [MID, 1.7], [r, 1.4]])), ...polo(colour));
    else {
      const neck = round(colour, 1.8, 0.16);
      all.push(chest(shades(colour), neck.edge), neck.front);
    }
  } else {
    all.push(chest(linen, at([[l, 1.36], [MID, f ? 2.12 : 1.92], [r, 1.36]]), true), ...turnover(linen, f ? 2.17 : 1.97));
    if (!f) all.push(...buttons(linen, [2.2]));
  }
  if (f && !plain && inner >= 0.2) {
    const chain = at([[l + 0.06, 1.46], [-0.18, 1.74], [MID, 1.83], [0.42, 1.73], [r - 0.05, 1.46]]);
    if (a.draw(43) < 0.35) all.push({ d: line(chain), stroke: '#d9b56d', width: 0.55 });
    else if (a.draw(43) < 0.6) all.push({ d: Array.from({ length: 17 }, (_, i) => { const k = (i / 16) * 3.999, j = Math.floor(k), [p, q] = [chain[j]!, chain[j + 1]!]; return disc(p[0] + (q[0] - p[0]) * (k - j), p[1] + (q[1] - p[1]) * (k - j), 0.85); }).join(''), fill: '#ece4da' });
  }

  // The jacket: two halves, the collar, the lapels.
  const half = (s: 1 | -1): Point[] => (s < 0
    ? [P(l - 0.03, 1.32), ...body.slice(1, 5), P(MID + 0.06, 3.5), P(MID + 0.06, deep + 0.1), P(MID - 0.02, deep)]
    : [P(r + 0.03, 1.32), ...body.slice(5, -1).reverse(), P(MID, 3.5), P(MID, deep)]);
  all.push({ d: polygon(half(1)), fill: lit(cloth) }, { d: polygon(half(-1)), fill: lit(cloth) }, ...volume);
  for (const s of [1, -1] as const) {
    const o = s < 0 ? l : r;
    const out = f ? 0.3 : 0.36, light = s < 0 ? 0.36 : 0.76;
    const edge = at([[o + s * 0.02, 1.36], [o - s * 0.0, 1.72], [MID + s * 0.27, 2.14], [MID + s * 0.02, deep]]);
    const lapel = [edge, at([[MID + s * 0.38, deep - 0.18], [o + s * (out + 0.06), 2.06]]), at([[o + s * (out - 0.06), 1.92]]), at([[o + s * 0.13, 1.62]])];
    const collar = [at([[o + s * 0.0, 1.3], [o + s * 0.13, 1.5], [o + s * (out - 0.02), 1.87]]), at([[o + s * (out - 0.13), 1.95], [o + s * 0.05, 1.76], [o - s * 0.0, 1.66]])];
    if (!plain) all.push({ d: cornered(...lapel.map((part) => part.map(([x, y]): Point => [x + s * 0.7 - 0.3, y + 0.9]))), fill: hex(cloth(0)), opacity: 0.35 });
    all.push({ d: cornered(...lapel), fill: hex(cloth(light)) }, { d: cornered(...collar), fill: hex(cloth(light - 0.13)) });
    if (!plain) all.push({ d: line(edge.slice(1)), stroke: hex(cloth(Math.min(1, light + 0.22))), width: 0.35, opacity: 0.7 });
  }
  if (!plain) {
    all.push(...buttons(cloth, [deep + 0.24], MID + 0.05));
    const [x, y] = P(1.02, 2.62);
    if (!f && dress === 'formal' && a.draw(44) < 0.6) all.push({ d: polygon([[x - 5, y + 0.4], [x - 4.4, y - 1.9], [x - 2.6, y - 0.9], [x - 1, y - 2.1], [x + 0.6, y - 0.4]]), fill: hex(linen(0.5)) });
    if (!f) all.push({ d: brush([[x - 5.4, y + 0.6], [x + 1, y - 0.2]], () => 0.9), fill: hex(cloth(0.2)) });
  }
  return all;
  }
}

function stripes(a: Anatomy, accent: Rgb, at: (points: readonly (readonly [number, number])[]) => Point[], plain: boolean): Shape[] {
  if (plain || a.draw(45) < 0.5) return [];
  const lines = [2.0, 2.2, 2.4, 2.6, 2.8].map((y) => {
    const out = 0.08 + (y - 1.88) * 0.21;
    return line(at([[0.13 - out, y + 0.1], [0.13 + out, y - 0.06]]));
  });
  return [{ d: lines.join(''), stroke: hex(mix(accent, rgb('#ffffff'), 0.45)), width: 0.03 * SCALE }];
}
