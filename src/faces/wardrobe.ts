/** Clothes, for the styles that model volumes. Points are in heads' units; `P` puts them on the drawing. */
import type { Anatomy } from './anatomy';
import { SCALE } from './bust';
import { childGarment } from './child';
import type { Point } from './light';
import { clothOf, hex, mix, ramp, rgb, times } from './palette';
import type { Rgb } from './palette';
import { blob, brush, closed, cornered, disc, line, polygon } from './shapes';
import type { Drawing, Paint, Shape } from './shapes';
import type { Outfit } from './sizes';

type Put = (x: number, y: number) => Point;
const shades = (main: Rgb) => ramp([[0, times(main, rgb('#3f3e4a'))], [0.5, main], [1, mix(main, rgb('#ffe9cf'), 0.32)]]);

export function clothes(a: Anatomy, { dress, means }: Outfit, body: Point[], P: Put): { behind: Drawing; front: Drawing } {
  /** The middle of the chest: the body is turned a little, as the head is. */
  const MID = 0.03 + 0.28 * a.yaw;
  const behind: Shape[] = [];
  /** The cloth nearest to the neck. */
  let inside: (t: number) => Rgb = () => [0, 0, 0];
  const front = worn();
  // The inside of its collar, in shade, seen where the neck does not fill it.
  const [l0, r0] = [-a.neck - 0.13, a.neck + 0.19], top = P(0, 1.36)[1];
  behind.push({
    d: closed([[l0 - 0.04, 1.52], [l0 + 0.02, 1.4], [MID, 1.34], [r0 - 0.02, 1.4], [r0 + 0.04, 1.52], [MID, 2.1]].map(([x, y]) => P(x!, y!))),
    fill: { line: [0, top, 0, top + 9], stops: [[0, hex(inside(0.32))], [1, hex(inside(0.14))]] },
  });
  return { behind, front };

  function worn(): Drawing {
  const f = a.sex === 'f' && a.child === undefined;
  const { main, shirt, accent } = clothOf(a, dress !== 'relaxed', means);
  const at = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => P(x, y));
  const cloth = shades(main), linen = shades(shirt);
  const [l, r] = [-a.neck - 0.13, a.neck + 0.19];
  const w = a.shoulders;
  inside = cloth;
  const lit = (tone: (t: number) => Rgb): Paint => ({ line: [P(-w, 0)[0], 90, P(w, 0)[0], 100], stops: [[0, hex(tone(0.12))], [0.4, hex(tone(0.42))], [0.74, hex(tone(0.68))], [1, hex(tone(0.45))]] });
  const rich = means === 'rich', modest = means === 'modest';
  const swell = (wide: number, from = 0.06) => (t: number) => wide * Math.sin(Math.PI * (from + (0.96 - from) * t)) ** 1.2;
  /**
   * The body under the cloth, and how the cloth falls: the shadow of the arms and of the chin, the light on
   * the far shoulder, and folds that start where it is held, each a dark hollow with a lit edge beside it.
   * Worn cloth creases more, tailored cloth hardly at all. `cut` is the outline of the garment.
   */
  const drape = (cut: string, tone: (t: number) => Rgb, soft: number): Drawing => {
    const dark: string[] = [], pale: string[] = [], n = Math.round(4 + 3 * soft + (modest ? 2 : rich ? -1 : 0));
    const fold = (points: readonly (readonly [number, number])[], wide: number) => {
      dark.push(brush(at(points), swell(wide)));
      pale.push(brush(at(points.map(([x, y]) => [x + 0.055, y - 0.03])), swell(wide * 0.6)));
    };
    for (let i = 0; i < n; i++) {
      const s = i % 2 === 0 ? -1 : 1, u = a.draw('fold place', i), v = a.draw('fold length', i), k = Math.floor(i / 2);
      // From under the arm towards the middle, lower and lower; from the shoulder down.
      if (k < 2) fold([[s * (w - 0.34), 2.42 + 0.3 * k + 0.12 * u], [s * (w - 0.72 - 0.2 * v), 2.52 + 0.34 * k + 0.2 * u], [s * (0.62 + 0.3 * u) + MID, 2.9 + 0.3 * k + 0.3 * v]], 1.5 + 1.6 * soft * v);
      else fold([[s * (0.74 + 0.4 * u) + MID, 1.86 + 0.1 * v], [s * (0.66 + 0.35 * u) + MID, 2.3 + 0.2 * v], [s * (0.72 + 0.4 * v) + MID, 3.0]], 1.2 + 1.7 * soft * u);
    }
    // At the bend of the sleeves.
    for (const s of [-1, 1]) for (let k = 0; k < (soft > 0.5 || modest ? 3 : 2); k++) fold([[s * (w + 0.12), 2.5 + 0.24 * k], [s * (w - 0.08), 2.62 + 0.24 * k + 0.08 * a.draw('sleeve folds', k)], [s * (w - 0.3), 2.58 + 0.26 * k]], 1.1 + 0.9 * soft);
    return [{ clip: cut, shapes: [{ blur: 1.6, shapes: [
      { d: closed(at([[-w - 0.3, 1.9], [-w + 0.3, 2.05], [-w + 0.5, 2.7], [-w + 0.42, 3.6], [-w - 0.4, 3.6]])), fill: hex(tone(0)), opacity: 0.42 },
      { d: brush(at([[-w + 0.42, 2.1], [-w + 0.6, 2.6], [-w + 0.5, 3.5]]), (t) => 3.5 * Math.sin(Math.PI * (0.1 + 0.8 * t))) + brush(at([[w - 0.4, 2.15], [w - 0.52, 2.7], [w - 0.4, 3.5]]), (t) => 3.5 * Math.sin(Math.PI * (0.1 + 0.8 * t))), fill: hex(tone(0)), opacity: 0.4 },
      { d: brush(at([[0.95, 1.8], [w - 0.35, 2.0], [w - 0.12, 2.4]]), (t) => 5 * Math.sin(Math.PI * (0.05 + 0.9 * t))), fill: hex(tone(1)), opacity: rich ? 0.34 : modest ? 0.14 : 0.22 },
      { d: closed(at([[l - 0.3, 1.5], [MID, 1.55], [r + 0.2, 1.5], [r + 0.1, 1.95], [MID - 0.1, 2.25], [l - 0.25, 1.95]])), fill: hex(tone(0)), opacity: 0.3 },
    ] }, { blur: 0.7, shapes: [
      { d: dark.join(''), fill: hex(tone(0)), opacity: 0.3 + 0.12 * soft }, { d: pale.join(''), fill: hex(tone(1)), opacity: 0.2 + 0.08 * soft },
    ] }] }];
  };
  /** What the cloth is woven or knitted of, seen only from near: ribs, a check, a thin stripe. */
  const weave = (cut: string, tone: (t: number) => Rgb, kind: 'knit' | 'check' | 'stripe' | 'plain'): Drawing => {
    if (kind === 'plain') return [];
    const down = (gap: number, from = 0) => { const n = Math.floor((2 * w + 0.6) / gap); return Array.from({ length: n }, (_, i) => { const x = -w - 0.3 + from + gap * i; return line(at([[x * 0.94, 1.5], [x * 1.03, 3.5]])); }).join(''); };
    const across = (gap: number) => Array.from({ length: Math.floor(1.9 / gap) }, (_, i) => line(at([[-w - 0.3, 1.72 + gap * i], [0, 1.8 + gap * i], [w + 0.3, 1.72 + gap * i]]))).join('');
    const shapes: Drawing = kind === 'knit' ? [{ d: down(0.062), stroke: hex(tone(0)), width: 0.5, opacity: 0.12 }]
      : kind === 'stripe' ? [{ d: down(0.19), stroke: hex(tone(1)), width: 0.24, opacity: 0.2 }]
      : [{ d: down(0.15) + across(0.15), stroke: hex(tone(0)), width: 0.7, opacity: 0.13 }, { d: down(0.45, 0.07) + across(0.45), stroke: hex(tone(1)), width: 0.3, opacity: 0.2 }];
    return [{ clip: cut, shapes }];
  };

  /** A garment in its cloth. */
  const garment = (cut: string, tone: (t: number) => Rgb, kind: Parameters<typeof weave>[2], soft: number): Drawing => [{ d: cut, fill: lit(tone) }, ...weave(cut, tone, kind), ...drape(cut, tone, soft)];
  const round = (from: Rgb, wide: number, deep: number): { front: Shape; edge: Point[] } => {
    const tone = inside = shades(from);
    const edge = at([[l - 0.02, 1.38], [l + 0.05, 1.62], [(l + MID) / 2, 1.76 + deep], [MID, 1.82 + deep], [(r + MID) / 2, 1.76 + deep], [r - 0.05, 1.62], [r + 0.02, 1.38]]);
    return {
      edge,
      front: { d: brush(edge, () => wide), fill: { line: [edge[0]![0], 0, edge.at(-1)![0], 0], stops: [[0, hex(tone(0.12))], [0.6, hex(tone(0.8))], [1, hex(tone(0.45))]] } },
    };
  };
  const pullover = (edge: Point[]): string => cornered([edge[0]!, ...body.slice(1, -1), edge.at(-1)!], [...edge].reverse());
  const polo = (from: Rgb): Shape[] => {
    const tone = inside = shades(from);
    const across: Paint = { line: [P(l, 0)[0], 0, P(r, 0)[0], 0], stops: [[0, hex(tone(0.1))], [0.62, hex(tone(0.8))], [1, hex(tone(0.4))]] };
    return [
      { d: cornered(at([[l + 0.06, 1.16], [MID - 0.05, 1.34], [r - 0.06, 1.16]]), at([[r - 0.01, 1.38], [r + 0.1, 1.64], [(r + MID) / 2, 1.82], [MID, 1.86], [(l + MID) / 2, 1.82], [l - 0.09, 1.64], [l, 1.38]])), fill: across },
      { d: brush(at([[l + 0.02, 1.46], [MID, 1.64], [r - 0.02, 1.46]]), (t: number) => 1.1 * Math.sin(Math.PI * t)), fill: hex(tone(0.05)), opacity: 0.35 },
    ];
  };
  const turnover = (tone: (t: number) => Rgb, deep: number): Shape[] => {
    inside = tone;
    return ([-1, 1] as const).map((s) => {
      const o = s < 0 ? l : r;
      return { d: cornered(at([[o * 0.96, 1.3], [o * 0.86, 1.56], [MID + s * 0.05, deep - 0.05]]), at([[MID + s * 0.42, deep + 0.17], [o + s * 0.1, 1.66], [o + s * 0.03, 1.36]])), fill: hex(tone(s < 0 ? 0.36 : 0.66)) };
    });
  };
  const buttons = (tone: (t: number) => Rgb, ys: readonly number[], x = MID): Shape[] => ([{ d: ys.map((y) => { const [cx, cy] = P(x, y); return disc(cx, cy, 0.55); }).join(''), fill: hex(tone(0.02)), opacity: 0.7 }]);

  /** A garment that opens in a point, with a border of its own: pullovers and dresses. */
  const pointed = (tone: (t: number) => Rgb, low: number, border: string | null, wide = 1.5): Drawing => {
    const vee = at([[l - 0.02, 1.36], [l + 0.1, 1.7], [MID, low], [r - 0.1, 1.7], [r + 0.02, 1.36]]);
    return [
      ...garment(cornered([vee[0]!, ...body.slice(1, -1), vee[4]!], [vee[3]!], [vee[2]!], [vee[1]!]), tone, 'knit', 0.7),
      ...(border === null ? [] : [{ d: line(vee.slice(0, 3)) + line(vee.slice(2)), stroke: border, width: wide }]),
    ];
  };
  /** A jacket without a collar, or a cardigan: the border runs round the neck and down. */
  const collarless = (tone: (t: number) => Rgb, border: Rgb, low: number, wide: number, knit = false): Drawing => {
    const side = (s: 1 | -1) => at([[(s < 0 ? l : r) + s * 0.05, 1.34], [(s < 0 ? l : r) + s * 0.02, 1.66], [MID + s * 0.2, low], [MID + s * 0.05, low + 0.45], [MID + s * 0.05, 3.5]]);
    const [near, far] = [side(-1), side(1)];
    return [
      ...garment(cornered([near[0]!, ...body.slice(1, 5)], [near[4]!], [...near].reverse().slice(1)) + cornered([far[0]!, ...body.slice(5, -1).reverse()], [far[4]!], [...far].reverse().slice(1)), tone, knit ? 'knit' : 'plain', 0.4),
      { d: brush(near, () => wide) + brush(far, () => wide), fill: hex(border) },
      { d: line(near), stroke: hex(mix(border, rgb('#ffffff'), 0.35)), width: 0.25, opacity: 0.5 },
    ];
  };
  const chain = at([[l + 0.06, 1.46], [MID - 0.3, 1.74], [MID, 1.83], [MID + 0.3, 1.73], [r - 0.05, 1.46]]);
  /** Beads, a chain, a pendant: what the neck of a woman may carry. */
  const necklace = (often: number): Shape[] => {
    const u = a.draw('necklace');
    if (!f || u > often + (rich ? 0.3 : modest ? -0.25 : 0)) return [];
    const metal = a.draw('metal') < 0.65 ? '#d9b56d' : '#c9ced2';
    if (rich ? u < 0.4 : u < 0.12) return [{ d: Array.from({ length: 19 }, (_, i) => { const k = (i / 18) * 3.999, j = Math.floor(k), [p, q] = [chain[j]!, chain[j + 1]!]; return disc(p[0] + (q[0] - p[0]) * (k - j), p[1] + (q[1] - p[1]) * (k - j), 0.8); }).join(''), fill: '#ece4da' }];
    const [x, y] = chain[2]!;
    return [{ d: line(chain), stroke: metal, width: rich ? 0.7 : 0.45 }, ...(a.draw('pendant') < 0.5 ? [{ d: disc(x, y + 1.2, 0.9, 1.2), fill: rich ? '#3f7d68' : metal }] : [])];
  };
  const chest = (tone: (t: number) => Rgb, top: Point[], point = false): Shape => ({
    d: cornered(...(point ? top.map((p) => [p]) : [top]), at([[1.1, 1.8], [0.8, 3.5]]), at([[-0.6, 3.5], [-0.9, 1.8]])),
    fill: { line: [P(-0.6, 0)[0], 0, P(0.85, 0)[0], 0], stops: [[0, hex(tone(0.14))], [0.5, hex(tone(0.5))], [0.8, hex(tone(0.62))], [1, hex(tone(0.4))]] },
  });
  /** Over a shirt or a vest. */
  const cardigan = (tone: (t: number) => Rgb): Drawing => {
    const vest = round(shirt, 1.4, 0.18);
    return [...(f ? [chest(linen, vest.edge), vest.front, ...necklace(0.5)] : [chest(linen, at([[l, 1.36], [MID, 1.92], [r, 1.36]]), true), ...turnover(linen, 1.97)]), ...collarless(tone, tone(0.3), 2.2, 2.6, true), ...buttons(linen, [2.85, 3.2], MID + 0.03)];
  };
  // Nobody over fifty in a hood; the older, the more often a cardigan.
  const drawn = a.draw('relaxed garment'), elder = a.age >= 50 && drawn >= 0.4 && drawn < (a.age >= 65 ? 0.66 : 0.54);
  if (dress === 'relaxed' && (a.age >= 60 ? elder || a.draw('cardigan') < 0.3 : elder && f)) return cardigan(cloth);
  const kind = a.child !== undefined ? childGarment(a) : elder ? 0.95 : drawn;

  if (dress === 'relaxed') {
    if (kind < 0.14) return [...garment(closed(body), cloth, 'knit', 0.7), ...polo(main)];
    if (kind < 0.4) {
      // A shirt alone, open at the neck; or a polo shirt.
      const vee = at([[l, 1.4], [MID, 1.9], [r, 1.4]]);
      const short = kind < 0.24;
      return [
        ...necklace(0.4),
        ...garment(cornered([vee[0]!, ...body.slice(1, -1), vee[2]!], [vee[1]!]), cloth, !short && a.draw('cloth pattern') < 0.4 ? 'check' : 'plain', 1),
        { d: line(at([[MID + 0.09, 1.95], [MID + 0.11, short ? 2.6 : 3.5]])), stroke: hex(cloth(0.05)), width: 0.4, opacity: 0.6 },
        ...buttons(cloth, short ? [2.12, 2.4] : [2.2, 2.62, 3.04]), ...turnover(cloth, 1.95),
      ];
    }
    if (kind < 0.54) {
      // A sweatshirt with its hood down behind the neck.
      const neck = round(main, 2, 0.1);
      behind.push({ d: blob(at([[l - 0.34, 1.72], [l - 0.16, 1.18], [MID, 1.05], [r + 0.16, 1.18], [r + 0.34, 1.72]])), fill: hex(cloth(0.12)) });
      return [
        ...garment(pullover(neck.edge), cloth, 'plain', 1),
        { d: brush(at([[l + 0.02, 1.24], [l - 0.12, 1.62], [MID - 0.2, 2.0], [MID, 2.1]]), (t) => 5.5 * (1 - 0.55 * t)), fill: hex(cloth(0.34)) },
        { d: brush(at([[r - 0.02, 1.24], [r + 0.12, 1.62], [MID + 0.2, 2.0], [MID, 2.1]]), (t) => 5.5 * (1 - 0.55 * t)), fill: hex(cloth(0.72)) },
        { d: line(at([[MID - 0.13, 2.05], [MID - 0.16, 2.35], [MID - 0.14, 2.62]])) + line(at([[MID + 0.12, 2.05], [MID + 0.15, 2.3], [MID + 0.13, 2.55]])), stroke: hex(linen(0.45)), width: 0.7 },
      ];
    }
    if (kind < 0.66) {
      // A work jacket, zipped, its collar standing, over a vest.
      const neck = round(shirt, 1.6, 0.04);
      const tough = shades(mix(main, rgb('#3a434c'), 0.45));
      return [
        chest(linen, neck.edge), neck.front, ...collarless(tough, tough(0.3), 1.98, 2.6),
        { d: polygon(at([[l - 0.02, 1.2], [l + 0.02, 1.62], [l - 0.3, 1.82], [l - 0.24, 1.4]])), fill: hex(tough(0.3)) }, { d: polygon(at([[r + 0.02, 1.2], [r - 0.02, 1.62], [r + 0.3, 1.82], [r + 0.24, 1.4]])), fill: hex(tough(0.75)) },
        { d: line(at([[MID, 2.5], [MID, 3.5]])), stroke: '#b9bec2', width: 0.5 }, { d: line(at([[MID - 0.75, 2.6], [MID - 0.4, 2.6]])) + line(at([[MID + 0.45, 2.6], [MID + 0.85, 2.6]])), stroke: hex(tough(0.02)), width: 0.6, opacity: 0.6 },
      ];
    }
    if (kind < 0.78) return [...necklace(0.45), ...pointed(cloth, 2.0, hex(cloth(0.72)))];
    const neck = round(main, 2.9, 0.06);
    // Under the pullover, the collar of a shirt.
    const under = kind > 0.88 && !f && a.child === undefined ? turnover(linen, 1.74) : [];
    return [...under, ...garment(pullover(neck.edge), cloth, 'knit', 0.7), neck.front];
  }
  const other = a.draw('smart garment');
  const softer = shades(clothOf(a, false, means).main);
  if (dress === 'smart' && other < (f ? 0.42 : 0.3)) {
    if (f && other < 0.16) {
      // A blouse that crosses over in front.
      return [...necklace(0.7), ...pointed(softer, 2.3, hex(softer(0.78)), 1.1), ...[0, 0.3, 0.62].map((k) => ({ d: brush(at([[MID + 0.55 - k * 0.2, 1.75 + k * 0.5], [MID, 2.55 + k * 0.5], [MID - 0.75, 2.95 + k]]), (t: number) => 1.1 * Math.sin(Math.PI * t)), fill: hex(softer(0.05)), opacity: 0.3 }))];
    }
    if (f ? other < 0.28 : other < 0.16) {
      return cardigan(softer);
    }
    // A fine pullover with a pointed neck, over a shirt.
    return [chest(linen, at([[l, 1.36], [MID, 1.92], [r, 1.36]]), true), ...pointed(softer, 2.22, hex(softer(0.3)), 2), ...turnover(linen, f ? 2.0 : 1.94)];
  }
  if (dress === 'formal' && f && other < 0.24) {
    // A plain dress, cut close to the neck, and a brooch for those who have one.
    const neck = round(main, 1.4, 0.24);
    const [x, y] = P(MID + 0.75, 2.2);
    return [...garment(pullover(neck.edge), cloth, 'plain', 0.5), neck.front, ...necklace(0.8), ...(rich ? [{ d: disc(x, y, 1.7, 1.3), fill: '#d9b264' }, { d: disc(x, y, 1, 0.75), fill: '#7a2f3d' }] : [])];
  }
  if (f && other > (dress === 'formal' ? 0.74 : 0.86)) {
    // A short jacket without a collar, edged in another colour.
    const vest = round(mix(shirt, main, 0.1), 1.2, 0.2);
    return [chest(linen, vest.edge), vest.front, ...necklace(0.75), ...collarless(cloth, rich ? mix(rgb('#e8dcc4'), main, 0.15) : cloth(0.85), 2.15, rich ? 2.2 : 1.4), ...(rich ? buttons(ramp([[0, rgb('#d9b264')], [1, rgb('#d9b264')]]), [2.75, 3.15], MID + 0.18) : [])];
  }

  // Tweed and checks come with the years and outside of offices, a chalk stripe with money and a tie.
  const pattern = a.draw('cloth pattern'), stuff = dress === 'formal' ? (pattern < (rich ? 0.42 : modest ? 0 : 0.16) ? 'stripe' : 'plain') : pattern < (a.age >= 55 ? 0.5 : 0.2) ? 'check' : 'plain';
  const all: Drawing[number][] = [];
  // For men: two rows of buttons, or a waistcoat; more often for those who can afford a tailor.
  const cutBy = a.draw('jacket cut'), rows = !f && cutBy < (rich ? 0.36 : modest ? 0 : 0.13), waistcoat = !f && dress === 'formal' && !rows && cutBy > (rich ? 0.68 : 0.88);
  const deep = f ? 2.62 : rows ? 2.4 : waistcoat ? 2.8 : 2.55;
  const inner = a.draw('under the jacket');
  if (dress === 'formal' && !f && a.draw('bow tie') < (rich ? 0.12 : 0.06)) {
    // A bow tie.
    const wing = (s: 1 | -1): Shape => ({ d: closed(at([[MID + s * 0.03, 1.74], [MID + s * 0.17, 1.64], [MID + s * 0.3, 1.62], [MID + s * 0.3, 1.9], [MID + s * 0.17, 1.86], [MID + s * 0.03, 1.8]])), fill: hex(s < 0 ? times(accent, rgb('#a0a0a8')) : accent) });
    all.push(chest(linen, at([[l, 1.4], [MID, 1.66], [r, 1.4]])), ...buttons(linen, [2.12, 2.42]), ...turnover(linen, 1.68), wing(-1), wing(1), { d: disc(...P(MID, 1.765), 1.3, 1.6), fill: hex(times(accent, rgb('#c8c8cc'))) });
  } else if (dress === 'formal' && !f) {
    all.push(
      chest(linen, at([[l, 1.4], [MID, 1.66], [r, 1.4]])),
      { d: polygon(at([[MID - 0.06, 1.88], [MID + 0.08, 1.88], [MID + 0.23, 2.55], [MID + 0.28, 3.5], [MID - 0.26, 3.5], [MID - 0.2, 2.55]])), fill: { line: [P(MID - 0.2, 0)[0], 0, P(MID + 0.24, 0)[0], 0], stops: [[0, hex(times(accent, rgb('#808088')))], [0.6, hex(accent)], [1, hex(times(accent, rgb('#b8b0b0')))]] } },
      ...stripes(a, accent, at, MID),
      { d: closed(at([[MID - 0.13, 1.68], [MID + 0.01, 1.65], [MID + 0.15, 1.68], [MID + 0.1, 1.9], [MID - 0.07, 1.9]])), fill: hex(mix(accent, rgb('#ffffff'), 0.08)) },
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
  if (waistcoat) all.push({ d: cornered(at([[l + 0.1, 1.95], [MID - 0.24, 2.2], [MID, 2.46]]), at([[MID + 0.24, 2.2], [r - 0.1, 1.95]]), at([[0.9, 3.5]]), at([[-0.7, 3.5]])), fill: lit(shades(mix(main, rgb('#8d8a86'), 0.12))) }, ...buttons(cloth, [2.62], MID));
  // A silk scarf, a bow: colour near the face.
  if (f && a.draw('jacket cut') < (rich ? 0.34 : 0.16)) {
    const silk = shades(accent);
    if (a.draw('bow tie') < 0.5) all.push({ d: blob(at([[l + 0.02, 1.34], [l + 0.12, 1.66], [MID, 1.98], [r - 0.12, 1.66], [r - 0.02, 1.34], [MID + 0.2, 1.62], [MID - 0.12, 1.64]])), fill: hex(silk(0.45)) }, { d: blob(at([[MID - 0.09, 1.74], [MID + 0.09, 1.72], [MID + 0.2, 2.5], [MID - 0.2, 2.56]])), fill: hex(silk(0.62)) }, { d: line(at([[l + 0.1, 1.5], [MID - 0.1, 1.82], [r - 0.12, 1.5]])) + line(at([[MID - 0.02, 1.9], [MID - 0.06, 2.45]])), stroke: hex(silk(0.95)), width: 0.45, opacity: 0.7 });
    else all.push(...([-1, 1] as const).flatMap((s): Shape[] => [{ d: blob(at([[MID, 1.78], [MID + s * 0.2, 1.62], [MID + s * 0.42, 1.74], [MID + s * 0.32, 1.96]])), fill: hex(silk(s < 0 ? 0.35 : 0.7)) }, { d: blob(at([[MID - s * 0.03, 1.8], [MID + s * 0.09, 1.82], [MID + s * 0.24, 2.4], [MID + s * 0.08, 2.44]])), fill: hex(silk(s < 0 ? 0.28 : 0.6)) }]), { d: disc(...P(MID, 1.8), 1.4, 1.5), fill: hex(silk(0.5)) });
  } else if (f && inner >= 0.2) {
    all.push(...necklace(0.6));
  }

  // The jacket: two halves, the collar, the lapels.
  const half = (s: 1 | -1): Point[] => (s < 0
    ? [P(l - 0.03, 1.32), ...body.slice(1, 5), P(MID + 0.06, 3.5), P(MID + 0.06, deep + 0.1), P(MID - 0.02, deep)]
    : [P(r + 0.03, 1.32), ...body.slice(5, -1).reverse(), P(MID, 3.5), P(MID, deep)]);
  all.push(...garment(polygon(half(1)) + polygon([...half(-1)].reverse()), cloth, stuff, 0.15));
  for (const s of [1, -1] as const) {
    const o = s < 0 ? l : r;
    const out = f ? 0.3 : 0.36, light = s < 0 ? 0.36 : 0.76;
    const edge = at([[o + s * 0.02, 1.36], [o - s * 0.0, 1.72], [MID + s * 0.27, 2.14], [MID + s * 0.02, deep]]);
    const lapel = [edge, at([[MID + s * 0.38, deep - 0.18], [o + s * (out + (rows ? 0.16 : 0.06)), rows ? 1.94 : 2.06]]), at([[o + s * (out - 0.06), 1.92]]), at([[o + s * 0.13, 1.62]])];
    const collar = [at([[o + s * 0.0, 1.3], [o + s * 0.13, 1.5], [o + s * (out - 0.02), 1.87]]), at([[o + s * (out - 0.13), 1.95], [o + s * 0.05, 1.76], [o - s * 0.0, 1.66]])];
    all.push({ d: cornered(...lapel.map((part) => part.map(([x, y]): Point => [x + s * 0.7 - 0.3, y + 0.9]))), fill: hex(cloth(0)), opacity: 0.35 });
    all.push({ d: cornered(...lapel), fill: hex(cloth(light)) }, { d: cornered(...collar), fill: hex(cloth(light - 0.13)) });
    all.push({ d: line(edge.slice(1)), stroke: hex(cloth(Math.min(1, light + 0.22))), width: 0.35, opacity: 0.7 });
  }
  {
    if (rows) all.push(...buttons(cloth, [deep + 0.2, deep + 0.62], MID - 0.3), ...buttons(cloth, [deep + 0.2, deep + 0.62], MID + 0.38), { d: line(at([[MID, deep], [MID + 0.46, deep + 0.36], [MID + 0.5, 3.5]])), stroke: hex(cloth(0.02)), width: 0.5, opacity: 0.6 });
    else all.push(...buttons(cloth, [deep + 0.24], MID + 0.05));
    const [x, y] = P(1.02, 2.62);
    if (!f && dress === 'formal' && a.draw('pocket square') < (rich ? 0.9 : modest ? 0 : 0.35)) all.push({ d: polygon([[x - 5, y + 0.4], [x - 4.4, y - 1.9], [x - 2.6, y - 0.9], [x - 1, y - 2.1], [x + 0.6, y - 0.4]]), fill: hex(linen(0.5)) });
    if (!f) all.push({ d: brush([[x - 5.4, y + 0.6], [x + 1, y - 0.2]], () => 0.9), fill: hex(cloth(0.2)) });
  }
  return all;
  }
}

function stripes(a: Anatomy, accent: Rgb, at: (points: readonly (readonly [number, number])[]) => Point[], mid: number): Shape[] {
  if (a.draw('tie stripes') < 0.5) return [];
  const lines = [2.0, 2.2, 2.4, 2.6, 2.8].map((y) => {
    const out = 0.08 + (y - 1.88) * 0.21;
    return line(at([[mid + 0.01 - out, y + 0.1], [mid + 0.01 + out, y - 0.06]]));
  });
  return [{ d: lines.join(''), stroke: hex(mix(accent, rgb('#ffffff'), 0.45)), width: 0.03 * SCALE }];
}
