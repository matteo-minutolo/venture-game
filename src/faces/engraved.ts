/** Third style: engraved, as on a banknote or an old share. One ink on paper; the lines swell where it is dark. */
import { smoothstep } from './anatomy';
import type { Anatomy } from './anatomy';
import { earOf, edgeOf, eyeOf, browOf, mouthOf, nostrilsOf, ORIGIN, place, SCALE, wingOf } from './features';
import { beardAt, beardOf, cutOf, growHair, strands } from './hair';
import { headOf } from './head';
import type { Head, Point, Relief } from './head';
import { bustOf, eyeglasses, wrinkles } from './bust';
import { hairColour, hex, mix, rgb, SKINS } from './palette';
import type { Rgb } from './palette';
import { blob, box, brighter, brush, closed, disc, line, loose, polygon } from './shapes';
import type { Drawing, Paint, Shape } from './shapes';
import type { Dress, Size } from './sizes';

const INK = rgb('#14313a'), PAPER = rgb('#efe6d0');
const FINE = {
  page: { cell: 0.035, lines: 0.036, mass: 560, locks: 1000, hair: 5 },
  card: { cell: 0.05, lines: 0.052, mass: 290, locks: 180, hair: 4 },
  row: { cell: 0.115, lines: 0, mass: 80, locks: 60, hair: 2 },
} as const;
const lightness = (c: Rgb) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
/** How a colour comes out in one ink. */
const tint = (c: Rgb) => hex(mix(INK, PAPER, Math.min(1, lightness(c) ** 0.8 * 1.04)));
const inked = (paint: Paint): Paint => (typeof paint === 'string' ? tint(rgb(paint)) : { ...paint, stops: paint.stops.map(([at, c, o]) => (o === undefined ? [at, tint(rgb(c))] : [at, tint(rgb(c)), o])) });
const inOneInk = (all: Drawing): Drawing => all.map((item) => ('shapes' in item
  ? { ...item, shapes: inOneInk(item.shapes) }
  : { ...item, ...(item.fill === undefined ? {} : { fill: inked(item.fill) }), ...(item.stroke === undefined ? {} : { stroke: tint(rgb(item.stroke)) }) }));

export function engraved(a: Anatomy, size: Size, dress: Dress): Drawing {
  const fine = FINE[size], row = size === 'row';
  const head = headOf(a);
  const rel = head.relief(fine.cell);
  const edge = edgeOf(rel);
  const ink = hex(INK);
  // Darker skin takes more ink, and keeps all of its lights.
  const own = 1 - lightness(SKINS[a.gene.skin]!);
  const { zone } = beardOf(a);
  const seen: Relief = { ...rel, tone: rel.tone.map((t) => t * (1.12 - 0.72 * own) + 0.1 - 0.12 * own) };
  const skin: Shape[] = row
    ? [0, 0.32, 0.46, 0.6].map((level, i) => ({ d: i === 0 ? polygon(edge) : brighter(seen, level, place), fill: hex(mix(INK, PAPER, [0.24, 0.52, 0.8, 1][i]!)) }))
    : [
      ...[0, 0.34, 0.52].map((level, i) => ({ d: i === 0 ? polygon(edge) : brighter(seen, level, place), fill: hex(mix(PAPER, INK, (size === 'card' ? [0.5, 0.22, 0.02] : [0.2, 0.1, 0.03])[i]! + 0.14 * own)) })),
      { d: hatch(seen, fine.lines, 0, 0.78), fill: ink },
      { d: hatch(seen, fine.lines * 1.15, 0.9, 0.36), fill: ink, opacity: 0.85 },
    ];
  const cut = cutOf(a);
  const grown = growHair(a, head, cut, fine.mass, 1, row ? 0.11 : 0.06);
  const [mass, behind] = [strands(grown, true), strands(grown, false)];
  const locks = row ? [] : growHair(a, head, cut, fine.locks, 2, 0).flat();
  const shade = lightness(hairColour(a));
  const dark = shade < 0.27;
  const wide = cut.coils ? 3.4 : cut.length < 0.25 ? 2.8 : 5;
  const taper = (all: typeof mass, width: number) => all.map(({ points }) => brush(points.map(place), (t) => width * (0.12 + 0.88 * Math.sin(Math.PI * (0.12 + 0.8 * t)) ** 0.8))).join('');
  const base = dark ? mix(INK, PAPER, 0.05) : mix(PAPER, INK, Math.max(0.04, 0.5 - 0.62 * shade));
  /** Hair: on dark hair the light is left out of the ink, on fair hair the shadow is put in. */
  const layer = (front: boolean): Shape[] => {
    const of = locks.filter((l) => l.front === front);
    const line2 = (from: number, to: number) => of.filter(({ light }) => light >= from && light < to).map(({ points }) => line(points.map(place))).join('');
    if (row) return [{ d: (front ? mass : behind).map(({ points }) => loose(points.map(place))).join(''), stroke: hex(front ? (dark ? base : mix(PAPER, INK, 0.75 - 0.7 * shade)) : mix(base, INK, 0.3)), width: cut.coils ? 8 : 6 }];
    const unit = size === 'card' ? 1.05 : 0.5;
    const all: Shape[] = [{ d: taper(front ? mass : behind, wide), fill: hex(front ? base : mix(base, INK, dark ? 0.45 : Math.max(0.08, 1 - 1.25 * shade))) }];
    if (dark) return [...all, { d: line2(0.42, 0.62), stroke: hex(mix(INK, PAPER, front ? 0.42 : 0.2)), width: unit * 0.7 }, { d: line2(0.62, 2), stroke: hex(mix(INK, PAPER, front ? 0.85 : 0.3)), width: unit }];
    const heavy = 1.25 - shade, pale = hex(mix(INK, PAPER, 0.6 * smoothstep(0.35, 0.85, shade)));
    return [...all, { d: line2(0.5, 0.68), stroke: hex(mix(PAPER, INK, 0.5)), width: unit * 0.6 * heavy }, { d: line2(0.3, 0.5), stroke: pale, width: unit * 0.9 * heavy }, { d: line2(0, 0.3), stroke: pale, width: unit * 1.7 * heavy }];
  };
  const { neck, front, back } = bustOf(a, (t) => mix(INK, mix(PAPER, INK, 0.55 * own), Math.min(1, 0.3 + 1.15 * t)), size, dress);
  const cloth: Shape[] = row ? [] : [{ d: ruled(size === 'page' ? 1.15 : 2), stroke: hex(PAPER), width: size === 'page' ? 0.22 : 0.4, opacity: 0.42 }];
  return [
    ...ground(size),
    ...layer(false),
    ...inOneInk([...back, ...neck]),
    ...(row ? [] : [{ clip: ('shapes' in neck[0]! ? neck[0].clip : undefined) ?? '', shapes: [{ d: hoops(fine.lines), stroke: ink, width: fine.lines * 10, opacity: 0.55 + 0.3 * own }] }]),
    ...inOneInk(front),
    ...cloth.map((shape): Drawing[number] => ({ clip: front.map((s) => ('d' in s ? s.d : '')).join(''), shapes: [shape] })),
    { turn: [a.roll, ORIGIN[0], ORIGIN[1] + 30], shapes: [
      ...ear(a, head, own, row),
      { clip: polygon(edge), shapes: skin },
      ...(row ? [] : [{ d: polygon(edge), stroke: ink, width: 0.42 }]),
      ...features(a, head, own, size),
      ...whiskers(a, head, zone, dark, base, size),
      ...(a.glasses ? inOneInk(eyeglasses(a, head)) : []),
      ...layer(true),
    ] },
  ];
}

/** Lines across the head, bent as if they went round it, each as wide as the place is dark. */
function hatch(rel: Relief, gap: number, slope: number, below: number): string {
  const { x0, y0, step, cols, rows, tone, left, right } = rel;
  const at = (x: number, y: number): number => {
    const [c, r] = [(x - x0) / step, (y - y0) / step];
    const [i, j] = [Math.floor(c), Math.floor(r)];
    if (i < 0 || j < 0 || i + 1 >= cols || j + 1 >= rows || left[j]! > x + 0.02 || right[j]! < x - 0.02) return 9;
    const [u, v] = [c - i, r - j], k = j * cols + i;
    return (tone[k]! * (1 - u) + tone[k + 1]! * u) * (1 - v) + (tone[k + cols]! * (1 - u) + tone[k + cols + 1]! * u) * v;
  };
  let d = '';
  const along = gap < 0.05 ? 0.045 : 0.07;
  const reach = slope === 0 ? 0.35 : 1.3;
  for (let y = y0 - reach; y < y0 + rows * step + reach; y += gap) {
    let run: Point[] = [], widths: number[] = [];
    const flush = () => {
      if (run.length > 2) {
        const w = widths;
        d += brush(run, (t) => w[Math.round(t * (w.length - 1))]!);
      }
      [run, widths] = [[], []];
    };
    for (let x = -0.95; x < 1.02; x += along) {
      const bent = y + slope * x + 0.3 * (y - 0.05) * (x - 0.12) ** 2 * (slope === 0 ? 1 : 0.4);
      const t = at(x, bent);
      const w = t > 8 ? 0 : (gap * SCALE * 1.02) * Math.min(0.92, Math.max(0, (below - t) / (below * 0.92))) ** 1.15;
      if (w < 0.09) { flush(); continue; }
      run.push(place([x, bent]));
      widths.push(w);
    }
    flush();
  }
  return d;
}

/** Straight lines that make the cloth. */
const ruled = (gap: number) => Array.from({ length: Math.ceil(130 / gap) }, (_, i) => line([[-30 + 1.5 * i * gap, 152], [20 + 1.5 * i * gap, 90]])).join('');

/** The lines that go round the neck. */
const hoops = (gap: number) => Array.from({ length: Math.ceil(1.9 / gap) }, (_, i) => {
  const y = 0.6 + i * gap;
  return line([place([-0.75, y - 0.1]), place([-0.2, y + 0.05]), place([0.35, y + 0.05]), place([0.95, y - 0.1])]);
}).join('');

/** Paper, with a rosette of fine lines behind the head. */
function ground(size: Size): Shape[] {
  const paper: Shape = { d: box(0, 0, 120, 150), fill: hex(PAPER) };
  if (size === 'row') return [{ ...paper, fill: hex(mix(PAPER, rgb('#c9a765'), 0.35)) }];
  const petals = size === 'page' ? 16 : 7;
  const rings = Array.from({ length: petals }, (_, k) => closed(Array.from({ length: 72 }, (_, i): Point => {
    const t = (2 * Math.PI * i) / 72, r = 50 + 7 * Math.cos(9 * t + (k * 2 * Math.PI) / petals) + 3 * Math.cos(18 * t - (k * 4 * Math.PI) / petals);
    return [60 + r * Math.cos(t), 66 + r * 1.06 * Math.sin(t)];
  })));
  return [paper, { d: rings.join(''), stroke: '#a88a4e', width: size === 'page' ? 0.2 : 0.45, opacity: 0.6 }];
}

function ear(a: Anatomy, head: Head, own: number, row: boolean): Shape[] {
  const { outline, inner, fold } = earOf(a, head);
  const all: Shape[] = [{ d: blob(outline), fill: hex(mix(PAPER, INK, 0.22 + 0.5 * own)), ...(row ? {} : { stroke: hex(INK), width: 0.45 }) }];
  if (!row) all.push({ d: blob(inner), fill: hex(INK), opacity: 0.6 }, { d: line(fold), stroke: hex(INK), width: 0.4, opacity: 0.8 });
  return all;
}

function features(a: Anatomy, head: Head, own: number, size: Size): Drawing {
  const row = size === 'row', page = size === 'page';
  const ink = hex(INK);
  const all: Drawing[number][] = [];
  const mouth = mouthOf(a, head);
  const worn = a.sex === 'f' ? 0.5 : 0.24;
  all.push({ d: closed(mouth.upper), fill: ink, opacity: worn + 0.14 }, { d: closed(mouth.lower), fill: ink, opacity: worn * 0.55 });
  all.push({ d: brush(mouth.between, (t) => 0.3 + (row ? 1.4 : 0.75) * Math.sin(Math.PI * t)), fill: ink });
  if (!row) all.push({ d: nostrilsOf(a, head).map((p) => blob(p)).join(''), fill: ink }, { d: brush(wingOf(a, head, -1), (t) => 0.62 * Math.sin(Math.PI * (0.1 + 0.9 * t))), fill: ink });
  for (const side of [1, -1] as const) {
    const eye = eyeOf(a, head, side), [ix, iy] = eye.iris, r = eye.radius;
    const pale = 0.95 - a.gene.eyeColour / 9;
    all.push({ clip: closed(eye.outline), shapes: [
      { d: closed(eye.outline), fill: hex(mix(PAPER, rgb('#ffffff'), 0.4)) },
      { d: disc(ix, iy, r), fill: hex(mix(PAPER, INK, 0.35 + 0.6 * pale)), stroke: ink, width: row ? 0 : 0.4 },
      ...(row ? [] : [{ d: disc(ix, iy, r * 0.45), fill: ink }, { d: disc(ix + r * 0.38, iy - r * 0.4, r * 0.24), fill: '#ffffff' }]),
    ] });
    all.push({ d: brush(eye.upper, (t) => (row ? 1.3 : 0.5) + (a.sex === 'f' ? 1 : 0.65) * Math.sin(Math.PI * (0.12 + 0.72 * t))), fill: ink });
    const brow = browOf(a, head, side), thick = a.browThick * SCALE * 2;
    const profile = (t: number) => thick * (0.62 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.12))) * (1 - 0.88 * smoothstep(0.55, 1, t));
    const pale2 = a.grey > 0.6 ? 0.45 : 0.9;
    if (!page) all.push({ d: brush(brow, profile), fill: ink, opacity: pale2 });
    else {
      const hairs = Array.from({ length: 40 }, (_, i): Point[] => {
        const t = ((i + 0.5) / 40) * 0.97, at = t * (brow.length - 1), k = Math.min(brow.length - 2, Math.floor(at));
        const [p, q] = [brow[k]!, brow[k + 1]!];
        const [x, y] = [p[0] + (q[0] - p[0]) * (at - k), p[1] + (q[1] - p[1]) * (at - k)], h = profile(t);
        return [[x - side * 0.5, y + h * 0.5], [x + side * 0.9, y - h * 0.5 * (1 - 0.4 * t)]];
      });
      all.push({ d: hairs.map((h) => line(h)).join(''), stroke: ink, width: 0.55, opacity: Math.min(1, pale2 + 0.2) });
    }
    if (!row) {
      all.push({ d: line(eye.lower), stroke: ink, width: 0.35, opacity: 0.75 }, { d: brush(eye.crease, (t) => 0.2 + 0.55 * Math.sin(Math.PI * t)), fill: ink, opacity: 0.8 });
      if (a.old > 0.12) all.push({ d: brush(eye.bag, (t) => 0.55 * Math.sin(Math.PI * t)), fill: ink, opacity: 0.35 + 0.5 * a.old });
    }
  }
  if (!row) all.push({ d: wrinkles(a, head), fill: ink, opacity: Math.min(0.9, 0.25 + 0.6 * a.old + 0.1 * own) });
  return all;
}

function whiskers(a: Anatomy, head: Head, zone: ReturnType<typeof beardOf>['zone'], dark: boolean, base: Rgb, size: Size): Shape[] {
  if (zone === 'none') return [];
  const { length } = beardOf(a), shadow = zone === 'shadow';
  const strokes: Point[][] = [];
  const n = { page: 2400, card: 900, row: 300 }[size];
  for (let i = 0; i < n; i++) {
    const [u, v, w, z] = [0, 1, 2, 3].map((k) => a.draw(100000 + 5 * i + k)) as [number, number, number, number];
    const y = -0.2 + v * (a.chin + 0.2), width = head.width(y), x = (2 * u - 1) * width * 0.98;
    if (w > beardAt(a, shadow ? 'short' : zone, x, y, width)) continue;
    const long = shadow ? 0.018 : length * (0.6 + 0.8 * z), drift = Math.sign(x) * (y < a.mouthY ? 0.5 : 0.12);
    strokes.push([place(head.at(x, y, 0.01)), place(head.at(x + drift * long * 0.7, Math.min(a.chin + 0.01 + 0.07 * a.draw(100004 + 5 * i), y + long), 0.03))]);
  }
  const unit = { page: 1, card: 1.7, row: 3 }[size];
  const some = (from: number, to: number) => strokes.filter((_, i) => i % 5 >= from && i % 5 < to).map((s) => line(s)).join('');
  if (shadow) return [{ d: some(0, 5), stroke: hex(INK), width: 0.4 * unit, opacity: 0.5 }];
  return dark
    ? [{ d: some(0, 5), stroke: hex(INK), width: 1.1 * unit }, { d: some(0, 1), stroke: hex(mix(INK, PAPER, 0.6)), width: 0.35 * unit }]
    : [{ d: some(0, 5), stroke: hex(base), width: 1.5 * unit }, { d: some(0, 2), stroke: hex(INK), width: 0.32 * unit, opacity: 0.85 }];
}
