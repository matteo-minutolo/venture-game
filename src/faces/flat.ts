/** Second style: flat colours. Few clean shapes, two tones of light, a bright ground: a poster more than a painting. */
import { smoothstep } from './anatomy';
import type { Anatomy } from './anatomy';
import { bustOf, eyeglasses, wrinkles } from './bust';
import { browOf, earOf, edgeOf, eyeOf, mouthOf, ORIGIN, place, SCALE } from './features';
import { beardAt, beardOf, cutOf, growHair, strands } from './hair';
import type { Lock } from './hair';
import { headOf } from './head';
import type { Head, Point, Relief } from './head';
import { hairColour, hex, irisColour, LIPS, mix, rgb, SKINS, times } from './palette';
import type { Rgb } from './palette';
import { blob, box, brighter, brush, closed, disc, polygon } from './shapes';
import type { Drawing, Paint, Shape } from './shapes';
import type { Dress, Size } from './sizes';

const GROUNDS = ['#e8b04a', '#d9765a', '#5fa39a', '#7d93c4', '#c9b79a', '#b98aa6', '#8fae7a', '#4f8aa8'].map(rgb);

/** One colour where the model has many that fade. */
const even = (paint: Paint): Paint => (typeof paint === 'string' ? paint : paint.stops[Math.floor(paint.stops.length / 2)]![1]);
const evenly = (all: Drawing): Drawing => all.map((item) => ('shapes' in item ? { ...item, shapes: evenly(item.shapes) } : item.fill === undefined ? item : { ...item, fill: even(item.fill) }));

export function flat(a: Anatomy, size: Size, dress: Dress): Drawing {
  const row = size === 'row';
  const head = headOf({ ...a, yaw: 0.2 + 0.4 * (a.yaw - 0.33) });
  const rel = head.relief(size === 'page' ? 0.035 : row ? 0.09 : 0.06);
  const edge = edgeOf(rel);
  const soft = blurred(rel, 0.06);
  const skin = SKINS[a.gene.skin]!;
  const shadow = mix(times(skin, rgb('#c98f86')), rgb('#5a3050'), 0.08), light = mix(skin, rgb('#fff1dc'), 0.4 - 0.022 * a.gene.skin);
  const hair = hairColour(a), hairDark = mix(times(hair, rgb(a.grey > 0.5 ? '#bcb7b2' : '#9a8d98')), rgb('#1b1626'), 0.12 * (1 - a.grey)), hairLight = mix(hair, rgb('#ffe6c4'), 0.24);
  const cut = cutOf(a);
  const locks = growHair(a, head, cut, row ? 160 : 620, 1, 0.035 + 0.05 * a.bald + (cut.comb === 'down' ? 0.05 : 0));
  const wide = cut.coils ? 0.1 : cut.length < 0.25 ? 0.08 : 0.095;
  const front = masses(locks, true, wide, row), behind = masses(locks, false, wide, row);
  const { back, neck, front: worn } = bustOf(a, () => skin, size, dress);
  const ground = GROUNDS[Math.floor(8 * a.draw(33))]!;
  const [x, y] = place([0.08, 0]);
  return [
    { d: box(0, 0, 120, 150), fill: hex(mix(ground, rgb('#fff4de'), 0.15)) },
    ...(row ? [] : [{ d: disc(x, y + 4, 45), fill: hex(mix(ground, rgb('#fff4de'), 0.45)) }]),
    { d: behind.all, fill: hex(hairDark) },
    ...evenly(back), ...column(neck, edge, skin, shadow), ...evenly(worn),
    { turn: [a.roll, ORIGIN[0], ORIGIN[1] + 30], shapes: [
      ...ear(a, head, skin, shadow),
      { clip: polygon(edge), shapes: [
        { d: polygon(edge), fill: hex(shadow) },
        { d: brighter(soft, 0.42, place), fill: hex(skin) },
        { d: brighter(soft, 0.79, place), fill: hex(light) },
        ...whiskers(a, head, hair, skin, size),
      ] },
      ...features(a, head, skin, shadow, size),
      ...(a.glasses ? eyeglasses(a, head).slice(0, 2) : []),
      { d: front.all, fill: hex(hair) }, { d: front.dark, fill: hex(hairDark) }, ...(row ? [] : [{ d: front.light, fill: hex(hairLight) }]),
    ] },
  ];
}

/** The neck, with the shadow of the jaw cut on it. */
function column(neck: Drawing, edge: readonly Point[], skin: Rgb, shadow: Rgb): Drawing {
  return neck.flatMap((part) => ('shapes' in part ? [{ ...part, shapes: [
    { d: box(0, 0, 120, 150), fill: hex(skin) }, { d: closed(edge.filter((_, i) => i % 3 === 0).map(([x, y]): Point => [x - 1.5, y + 7])), fill: hex(shadow) },
    { d: box(0, 0, place([-0.3, 0])[0], 150), fill: hex(shadow) },
  ] }] : []));
}

/** The same light, without its small marks. */
function blurred(rel: Relief, radius: number): Relief {
  const { cols, rows, step } = rel;
  const reach = Math.max(1, Math.round(radius / step));
  let from = rel.tone;
  for (const [dc, dr] of [[1, 0], [0, 1], [1, 0], [0, 1]] as const) {
    const to = new Float32Array(from.length);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += from[Math.min(rows - 1, Math.max(0, r + k * dr)) * cols + Math.min(cols - 1, Math.max(0, c + k * dc))]!;
      to[r * cols + c] = sum / (2 * reach + 1);
    }
    from = to;
  }
  return { ...rel, tone: from };
}

const FADING = Array.from({ length: 96 }, (_, i) => Math.exp(-(i + 0.5) / 32));
/** Locks melted into clean shapes: all of them, and those in the shade and in the light. */
function masses(locks: readonly Lock[], front: boolean, fine: number, row: boolean): { all: string; dark: string; light: string } {
  const step = row ? 0.09 : 0.05, x0 = -1.5, y0 = -1.65, cols = Math.ceil(3.1 / step), rows = Math.ceil((row ? 3.2 : 4.2) / step);
  const wide = row ? fine * 1.25 : fine;
  const sum = new Float32Array(cols * rows), lit = new Float32Array(cols * rows);
  const reach = Math.ceil((1.75 * wide) / step);
  for (const { points, light } of strands(locks, front)) {
    for (let i = 0; i + 1 < points.length; i++) for (const t of row ? [0] : [0, 0.5]) {
      const [x, y] = [points[i]![0] + t * (points[i + 1]![0] - points[i]![0]), points[i]![1] + t * (points[i + 1]![1] - points[i]![1])];
      const [c0, r0] = [Math.round((x - x0) / step), Math.round((y - y0) / step)];
      for (let r = Math.max(0, r0 - reach); r <= Math.min(rows - 1, r0 + reach); r++) for (let c = Math.max(0, c0 - reach); c <= Math.min(cols - 1, c0 + reach); c++) {
        const [dx, dy] = [x0 + c * step - x, y0 + r * step - y];
        const d = (dx * dx + dy * dy) / (wide * wide);
        if (d >= 3) continue;
        const w = FADING[Math.floor(d * 32)]!;
        sum[r * cols + c]! += w;
        lit[r * cols + c]! += w * light;
      }
    }
  }
  const cover = sum.map((s) => Math.min(1, s));
  const field = (tone: Float32Array): Relief => ({ x0, y0, step, cols, rows, tone, left: tone, right: tone });
  const shade = lit.map((l, i) => (sum[i]! > 0.05 ? (i % cols > (0.3 - x0) / step ? Math.max(0.36, l / sum[i]!) : l / sum[i]!) : 0.35));
  const wash = blurred(field(shade), 0.11).tone;
  const only = (from: number, f: (light: number) => number) => brighter(field(cover.map((c, i) => Math.min(c - from, f(wash[i]!)))), 0, place);
  return { all: brighter(field(cover), 0.55, place), dark: only(0.5, (l) => 6 * (0.3 - l)), light: only(0.6, (l) => 6 * (l - 0.5)) };
}

function ear(a: Anatomy, head: Head, skin: Rgb, shadow: Rgb): Shape[] {
  const { outline, inner } = earOf(a, head);
  return [{ d: blob(outline), fill: hex(mix(skin, shadow, 0.35)) }, { d: blob(inner), fill: hex(times(shadow, rgb('#d8b0b0'))) }];
}

function features(a: Anatomy, head: Head, skin: Rgb, shadow: Rgb, size: Size): Drawing {
  const row = size === 'row';
  const deep = mix(times(skin, rgb('#6a4040')), rgb('#2a1624'), 0.35);
  const all: Drawing[number][] = [];
  const mouth = mouthOf(a, head);
  const lip = mix(LIPS[a.gene.skin]!, rgb('#c04a48'), a.sex === 'f' ? 0.22 : 0);
  all.push(
    { d: closed(mouth.upper), fill: hex(times(lip, rgb('#cfa8a8'))), opacity: a.sex === 'f' ? 1 : 0.6 },
    { d: closed(mouth.lower), fill: hex(lip), opacity: a.sex === 'f' ? 1 : 0.55 },
    { d: brush(mouth.between, (t) => 0.4 + (row ? 1.4 : 0.8) * Math.sin(Math.PI * t)), fill: hex(deep) },
  );
  // The nose is one shadow on its darker side and one under it.
  const nose = [[-0.05, a.browY + 0.1], [-0.075, 0.08], [-a.noseWide * 0.75, a.noseY - 0.08], [-a.noseWide * 1.25, a.noseY + 0.01], [-a.noseWide * 0.9, a.noseY + 0.07], [0, a.noseY + 0.075], [a.noseWide * 0.95, a.noseY + 0.06], [a.noseWide * 0.3, a.noseY + 0.035], [-a.noseWide * 0.55, a.noseY + 0.01], [-0.035, 0.1]] as const;
  all.push({ d: closed(nose.map(([x, y]) => place(head.at(x, y)))), fill: hex(times(shadow, rgb('#e6c4c0'))) });
  for (const side of [1, -1] as const) {
    const eye = eyeOf(a, head, side), [ix, iy] = eye.iris, r = eye.radius * 1.04;
    if (!row) all.push({ d: blob([...eye.crease, ...[...eye.upper].reverse()]), fill: hex(shadow), opacity: 0.75 });
    all.push({ clip: closed(eye.outline), shapes: [
      { d: closed(eye.outline), fill: '#f6efe6' }, { d: disc(ix, iy, r), fill: hex(row ? deep : irisColour(a)) },
      ...(row ? [] : [{ d: disc(ix, iy, r * 0.48), fill: '#17100f' }, { d: disc(ix + r * 0.36, iy - r * 0.38, r * 0.24), fill: '#ffffff' }]),
    ] });
    all.push({ d: brush(eye.upper, (t) => (row ? 1.5 : 0.7) + (a.sex === 'f' ? 1.1 : 0.6) * Math.sin(Math.PI * (0.12 + 0.72 * t))), fill: hex(deep) });
    const thick = a.browThick * SCALE * 2.1;
    all.push({ d: brush(browOf(a, head, side), (t) => thick * (0.6 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.2 + 0.12))) * (1 - 0.8 * smoothstep(0.5, 1, t))), fill: hex(mix(hairColour(a), rgb('#2a1c1c'), 0.35 * (1 - a.grey))) });
    if (!row && a.old > 0.2) all.push({ d: blob([...eye.lower.slice(1, -1), ...[...eye.bag].reverse()]), fill: hex(shadow), opacity: 0.25 + 0.55 * a.old });
  }
  if (!row) {
    const { noseWide, noseY, mouthW, mouthY, old } = a;
    const folds = old < 0.12 ? '' : ([-1, 1] as const).map((s) => brush([[noseWide + 0.03, noseY - 0.02], [noseWide + 0.12, noseY + 0.1], [mouthW + 0.07, mouthY - 0.05], [mouthW + 0.08, mouthY + 0.05 * old + 0.03]].map(([x, y]): Point => place(head.at(s * x!, y!))), (t) => 0.12 + (0.1 + 0.95 * old) * Math.sin(Math.PI * t))).join('');
    all.push({ d: folds + wrinkles(a, head), fill: hex(times(shadow, rgb('#c89a98'))) });
  }
  return all;
}

function whiskers(a: Anatomy, head: Head, hair: Rgb, skin: Rgb, size: Size): Shape[] {
  const { zone } = beardOf(a);
  if (zone === 'none') return [];
  // Where the beard is, as one clean shape.
  const step = size === 'page' ? 0.04 : size === 'row' ? 0.1 : 0.06, x0 = -0.9, y0 = -0.3, cols = Math.ceil(1.8 / step), rows = Math.ceil((a.chin + 0.45) / step);
  const tone = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [x, y] = [x0 + c * step, y0 + r * step];
    tone[r * cols + c] = Math.abs(x) > 0.86 ? 0 : beardAt(a, zone === 'shadow' ? 'short' : zone, x, y, head.width(Math.min(y, a.chin)) + 0.02);
  }
  const at = ([x, y]: Point) => place(head.at(x, Math.min(y, a.chin + 0.02)));
  return [{ d: brighter({ x0, y0, step, cols, rows, tone, left: tone, right: tone }, 0.42, at), fill: hex(zone === 'shadow' ? mix(skin, hair, 0.42) : mix(hair, rgb('#2a1c1c'), 0.12)), opacity: zone === 'shadow' ? 0.55 : 1 }];
}

