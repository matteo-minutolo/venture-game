/** First style: painted. The light models a true volume, tone upon tone, as with a brush. */
import { smoothstep } from './anatomy';
import type { Anatomy } from './anatomy';
import { bustOf, eyeglasses, soft, wrinkles } from './bust';
import { beardAt, beardOf, cutOf, growHair, strands } from './hair';
import { browOf, earOf, edgeOf, eyeOf, mouthOf, nostrilsOf, ORIGIN, place, SCALE, wingOf } from './features';
import { headOf } from './head';
import type { Head, Point } from './head';
import { hairColour, hex, irisColour, LIPS, mix, ramp, rgb, SKINS, times } from './palette';
import type { Rgb } from './palette';
import { blob, box, brighter, brush, closed, cornered, disc, line, loose, polygon } from './shapes';
import type { Drawing, Shape } from './shapes';
import type { Dress, Size } from './sizes';

/** How fine the drawing is at each size: cells of light, tones of skin, locks of hair. */
const FINE = {
  page: { cell: 0.03, tones: 15, mass: 560, locks: 1100, hair: 7 },
  card: { cell: 0.05, tones: 9, mass: 290, locks: 180, hair: 5 },
  row: { cell: 0.1, tones: 8, mass: 80, locks: 60, hair: 0 },
} as const;


export function painted(a: Anatomy, size: Size, dress: Dress): Drawing {
  const fine = FINE[size];
  const head = headOf(a);
  const skin = SKINS[a.gene.skin]!;
  const dark = a.gene.skin / 9;
  const tone = ramp([
    [0, times(skin, rgb(dark > 0.6 ? '#3a2422' : '#4c2b28'))], [0.22, times(skin, rgb('#8c5c52'))], [0.45, times(skin, rgb('#d1a596'))], [0.68, skin],
    [0.86, mix(skin, rgb('#fff0de'), 0.34 - 0.1 * dark)], [1, mix(skin, rgb('#fff8ee'), 0.7 - 0.3 * dark)],
  ]);
  const rel = head.relief(fine.cell);
  const edge = edgeOf(rel);
  const skinTones: Shape[] = Array.from({ length: fine.tones }, (_, i) => {
    // Seen small, dark skin needs its lights sooner.
    const t = (i + 0.5) / fine.tones + (size === 'row' ? 0.16 * dark : 0);
    return { d: i === 0 ? polygon(edge) : brighter(rel, 0.1 + 0.88 * (i / fine.tones), place), fill: hex(tone(t)) };
  });
  const colour = hairColour(a);
  const hair = ramp([[0, times(colour, rgb('#4a4244'))], [0.35, times(colour, rgb('#a59c98'))], [0.6, colour], [1, mix(mix(colour, rgb('#c98f5a'), 0.25 * (1 - a.grey)), rgb('#fff0dc'), 0.2 + 0.0009 * (colour[0] + colour[1]) * 0.5)]]);
  const cut = cutOf(a);
  const mass = growHair(a, head, cut, fine.mass * (cut.coils && size !== 'card' ? 1.4 : 1), 1, size === 'row' ? 0.12 : 0.075), locks = size === 'row' ? [] : growHair(a, head, cut, fine.locks, 2, 0);
  const inTones = <T extends { light: number }>(all: T[], count: number, from: number, to: number, draw: (items: T[], colour: string) => Shape): Shape[] => (
    Array.from({ length: count }, (_, i) => draw(all.filter(({ light }) => Math.min(count - 1, Math.floor(light * count)) === i), hex(hair(from + ((to - from) * (i + 0.5)) / count))))
  );
  const layer = (front: boolean): Shape[] => {
    if (size === 'row') {
      const all = strands(mass, front);
      const under = all.map(({ points }) => loose(points.slice(0, 3).map(place))).join('');
      return [{ d: under, stroke: hex(hair(front ? 0.3 : 0.05)), width: 7 }, ...inTones(all, 3, front ? 0.12 : 0, front ? 0.95 : 0.3, (items, stroke) => ({
        d: items.map(({ points }) => loose(points.map(place))).join(''), stroke, width: cut.length < 0.25 ? 4.6 : 5.6,
      }))];
    }
    const wide = cut.coils ? 3.4 : cut.length < 0.25 ? 2.8 : 5.4;
    const scalp: Shape[] = front ? [{
      d: mass.flatMap((lock) => (lock[0]!.facing > 0.3 ? [line(lock[0]!.points.slice(0, 2).map(place))] : [])).join(''),
      stroke: hex(mix(hair(0.12), tone(0.3), 0.35)), width: 3.7, opacity: cut.length < 0.25 ? 0.75 : 1,
    }] : [];
    return [
      ...scalp,
      ...inTones(strands(mass, front), 4, front ? 0.08 : 0, front ? 0.55 : 0.25, (items, fill) => ({
        d: items.map(({ points }) => brush(points.map(place), (t) => wide * (0.12 + 0.88 * Math.sin(Math.PI * (0.12 + 0.8 * t)) ** 0.8))).join(''), fill,
      })),
      ...inTones(locks.flat().filter((l, i) => l.front === front && (front || i % 2 === 0)), fine.hair, front ? 0.1 : 0.02, front ? 1 : 0.45, (items, stroke) => ({
        d: items.map(({ points }) => line(points.map(place))).join(''), stroke, width: size === 'page' ? 0.55 : 1.1,
      })),
    ];
  };
  const { back, neck, front } = bustOf(a, tone, size, dress);
  return [
    ...background(a, size),
    ...layer(false),
    ...back, ...neck, ...front,
    { turn: [a.roll, ORIGIN[0], ORIGIN[1] + 30], shapes: [
      ...ear(a, head, tone, size),
      { clip: polygon(edge), shapes: [...skinTones, ...blush(a, head, skin), ...beard(a, head, hair, size)] },
      ...face(a, head, tone, hair, size),
      ...(a.glasses ? eyeglasses(a, head) : []),
      ...layer(true),
    ] },
  ];
}

function background(a: Anatomy, size: Size): Shape[] {
  const wall = [['#5c6a66', '#1c2a2f'], ['#6b6250', '#262521'], ['#53616f', '#1a2430'], ['#6d5a52', '#271f1f']][Math.floor(4 * a.draw(31))]!;
  return [{ d: box(0, 0, 120, 150), fill: { round: [78, 58, 86, 100], stops: [[0, hex(mix(rgb(wall[0]!), rgb('#a9b4ae'), size === 'row' ? 0.35 : 0))], [1, wall[1]!]] } }];
}

function blush(a: Anatomy, head: Head, skin: Rgb): Shape[] {
  const red = times(skin, rgb('#d8685c'));
  const strength = (a.sex === 'f' ? 0.2 : 0.16) * (1.25 - 0.7 * Math.min(1, 2 * a.old));
  const [near, far, nose, chin, brow] = [[-0.47, 0.33], [0.47, 0.33], [0, a.noseY - 0.03], [0, a.chin - 0.1], [0, -0.55]].map(([x, y]) => place(head.at(x!, y!)));
  return [
    soft(near![0], near![1], 8.5, 7, red, strength), soft(far![0], far![1], 5.5, 7, red, strength), soft(nose![0], nose![1], 5, 4.5, red, strength * 0.9),
    soft(chin![0], chin![1], 6, 3.5, red, 0.12), soft(brow![0], brow![1], 14, 7, rgb('#e8c078'), 0.07),
  ];
}

function beard(a: Anatomy, head: Head, hair: (t: number) => Rgb, size: Size): Shape[] {
  const { zone, length } = beardOf(a);
  if (zone === 'none') return [];
  const strokes: { points: Point[]; light: number }[] = [];
  const n = { page: 2300, card: 700, row: 200 }[size];
  const shadow = zone === 'shadow';
  for (let i = 0; i < n; i++) {
    const [u, v, w] = [a.draw(100000 + 5 * i), a.draw(100001 + 5 * i), a.draw(100002 + 5 * i)];
    const y = -0.2 + v * (a.chin + 0.22), width = head.width(y), x = (2 * u - 1) * width * 0.985;
    if (w > beardAt(a, shadow ? 'short' : zone, x, y, width)) continue;
    const long = shadow ? 0.02 : length * (0.6 + 0.8 * a.draw(100003 + 5 * i));
    const drift = Math.sign(x) * (y < a.mouthY ? 0.5 : 0.12);
    strokes.push({
      points: [place(head.at(x, y, 0.01)), place(head.at(x + drift * long * 0.5, y + long * 0.55, 0.03)), place(head.at(x + drift * long * 0.7, Math.min(a.chin + 0.02, y + long), 0.03))],
      light: 0.12 + 0.45 * Math.max(0, x / width * 0.5 + 0.35) + 0.4 * (a.draw(100004 + 5 * i) - 0.4),
    });
  }
  const width = { page: 1.05, card: 1.7, row: 3 }[size];
  return [0, 1, 2].map((k) => ({
    d: strokes.filter((s) => Math.min(2, Math.max(0, Math.floor(s.light * 4))) === k).map((s) => line(s.points)).join(''),
    stroke: hex(shadow ? hair(0.1 * k) : hair(0.12 + 0.27 * k)), width, opacity: shadow ? 0.24 : 0.85,
  }));
}

function ear(a: Anatomy, head: Head, tone: (t: number) => Rgb, size: Size): Shape[] {
  const { outline, inner, fold } = earOf(a, head);
  const [x, y] = place([0, 0.1]);
  const all: Shape[] = [{ d: blob(outline), fill: { line: [x - 24, y - 8, x - 15, y + 8], stops: [[0, hex(tone(0.5))], [1, hex(tone(0.3))]] } }];
  if (size !== 'row') all.push({ d: blob(inner), fill: hex(tone(0.14)), opacity: 0.75 }, { d: line(fold), stroke: hex(tone(0.62)), width: 0.8, opacity: 0.7 });
  return all;
}

function face(a: Anatomy, head: Head, tone: (t: number) => Rgb, hair: (t: number) => Rgb, size: Size): Drawing {
  const page = size === 'page', row = size === 'row';
  const lip = LIPS[a.gene.skin]!;
  const { old } = a;
  const worn = a.sex === 'f' ? 0.82 - 0.15 * old : 0.42;
  const mouth = mouthOf(a, head);
  const all: (Shape | Drawing[number])[] = [
    { d: closed(mouth.upper), fill: hex(times(lip, rgb('#c08a88'))), opacity: worn },
    { d: closed(mouth.lower), fill: hex(lip), opacity: worn },
    { d: brush(mouth.between, (t) => 0.35 + (row ? 1.3 : 0.75) * Math.sin(Math.PI * t)), fill: hex(times(tone(0.08), rgb('#c07870'))), opacity: 0.9 },
  ];
  if (!row) {
    const [lx, ly] = place(head.at(0.06, a.mouthY + a.lipDown * 0.55));
    all.push(soft(lx, ly, 3.6, 0.9, rgb('#ffeadd'), 0.4 * (1 - 0.5 * old)));
    all.push(...nostrilsOf(a, head).map((p) => ({ d: blob(p), fill: hex(tone(0.02)), opacity: 0.8 })));
    all.push({ d: brush(wingOf(a, head, -1), (t) => 0.7 * Math.sin(Math.PI * (0.15 + 0.85 * t))), fill: hex(tone(0.1)), opacity: 0.45 });
  }
  const iris = irisColour(a);
  for (const side of [1, -1] as const) {
    const eye = eyeOf(a, head, side);
    const [ix, iy] = eye.iris, r = eye.radius;
    const white = mix(rgb('#efe4da'), tone(0.6), 0.16 + 0.12 * old);
    const lid = eye.upper.map(([x, y]): Point => [x, y + 0.95]);
    all.push({ clip: closed(eye.outline), shapes: [
      { d: closed(eye.outline.map(([x, y]): Point => [x, y])), fill: hex(white) },
      { d: disc(ix, iy, r), fill: row ? hex(times(iris, rgb('#a09090'))) : { round: [ix, iy + r * 0.35, r, r], stops: [[0, hex(mix(iris, rgb('#ffe9c0'), 0.32))], [0.7, hex(iris)], [1, hex(times(iris, rgb('#5a5050')))]] } },
      ...(row ? [] : [{ d: disc(ix, iy, r * 0.42), fill: '#0f0b0a' }]),
      { d: cornered(eye.upper, [...lid].reverse()), fill: '#2a1512', opacity: 0.5 },
      ...(row ? [] : [{ d: disc(ix + r * 0.38, iy - r * 0.42, r * 0.2), fill: '#fffaf2' }]),
    ] });
    const lash = a.sex === 'f' ? 1.15 - 0.35 * old : 0.75 - 0.2 * old;
    all.push(
      { d: brush(eye.upper, (t) => (row ? 1.3 : 0.45) + lash * Math.sin(Math.PI * (0.12 + 0.72 * t)) * (0.6 + 0.6 * t)), fill: hex(mix(rgb('#1c1110'), hair(0.1), 0.25)), opacity: 0.92 },
    );
    if (!row) {
      all.push(
        { d: line(eye.lower), stroke: hex(tone(0.2)), width: 0.45, opacity: 0.6 },
        { d: brush(eye.crease, (t) => 0.3 + 0.85 * Math.sin(Math.PI * (0.1 + 0.8 * t))), fill: hex(tone(0.13)), opacity: 0.55 },
      );
      if (old > 0.12) all.push({ d: brush(eye.bag, (t) => 0.2 + 0.7 * Math.sin(Math.PI * t)), fill: hex(tone(0.2)), opacity: 0.16 + 0.4 * Math.sqrt(old) });
    }
    // The brow: its mass, then its hairs.
    const mid = browOf(a, head, side);
    const thick = a.browThick * SCALE * 2;
    const shade = mix(hair(0.22), hair(0.6), 0.35 * a.grey);
    const profile = (t: number) => thick * (0.62 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.12))) * (1 - 0.88 * smoothstep(0.55, 1, t));
    all.push({ d: brush(mid, (t) => profile(t) * (page ? 0.72 : 1)), fill: hex(shade), opacity: page ? 0.6 : 0.85 });
    if (page) {
      const hairs = Array.from({ length: 46 }, (_, i): Point[] => {
        const t = ((i + 0.5) / 46) * 0.97, at = t * (mid.length - 1), k = Math.min(mid.length - 2, Math.floor(at));
        const [p, q] = [mid[k]!, mid[k + 1]!];
        const off = (a.draw(700 + i) - 0.5) * profile(t) * 0.8;
        const [x, y] = [p[0] + (q[0] - p[0]) * (at - k), p[1] + (q[1] - p[1]) * (at - k) + off];
        const long = 1.5 * (1.05 - 0.4 * t);
        return [[x - side * long * 0.35, y + long * (0.55 - 0.7 * t)], [x + side * long * 0.75, y - long * (0.5 - 0.62 * t)]];
      });
      all.push({ d: hairs.map((h) => line(h)).join(''), stroke: hex(mix(shade, hair(0.05), 0.4)), width: 0.42, opacity: 0.8 });
    }
  }
  if (!row) all.push({ d: wrinkles(a, head), fill: hex(tone(0.16)), opacity: 0.12 + 0.46 * Math.sqrt(old) });
  return all;
}
