/** A face on a card or on a page, painted: the light models a true volume, tone upon tone. */
import { smoothstep } from './anatomy';
import type { Anatomy } from './anatomy';
import { bustOf, soft, wrinkles } from './bust';
import { earrings, eyeglasses } from './jewels';
import { beardAt, beardOf } from './beard';
import { hairdoOf } from './hairdo';
import { browOf, earOf, edgeOf, eyeOf, mouthOf, nostrilsOf, ORIGIN, place, SCALE, wingOf } from './features';
import { headOf } from './head';
import type { Head, Point } from './head';
import { hex, irisColour, LIPS, mix, rgb, times } from './palette';
import type { Rgb } from './palette';
import { skinTone, wallOf } from './skin';
import { blob, box, brighter, brush, closed, cornered, disc, line, polygon } from './shapes';
import type { Drawing, Group, Shape } from './shapes';
import type { Outfit, Large } from './sizes';

/** How fine the drawing is at each size: cells of light, tones of skin. */
const FINE = {
  page: { cell: 0.035, tones: 13 },
  card: { cell: 0.06, tones: 8 },
} as const;


export function painted(a: Anatomy, size: Large, outfit: Outfit): Drawing {
  const fine = FINE[size];
  const head = headOf(a);
  const tone = skinTone(a, false), skin = tone(0.68);
  const rel = head.relief(fine.cell);
  const edge = edgeOf(rel);
  const skinTones: Shape[] = Array.from({ length: fine.tones }, (_, i) => {
    return { d: i === 0 ? polygon(edge) : brighter(rel, 0.1 + 0.88 * (i / fine.tones), place), fill: hex(tone((i + 0.5) / fine.tones)) };
  });
  const hairdo = hairdoOf(a, head, size), hair = hairdo.tone;
  const { back, neck, front } = bustOf(a, tone, outfit);
  const lean: Pick<Group, 'turn'> = { turn: [a.roll, ORIGIN[0], ORIGIN[1] + 30] };
  const picture: Drawing = [
    ...background(a),
    { ...lean, shapes: hairdo.behind },
    ...back, ...neck, ...front,
    { ...lean, shapes: [
      ...(hairdo.cut === 'scarf' ? [] : [...ear(a, head, 1, tone), ...ear(a, head, -1, tone)]),
      { clip: polygon(edge), shapes: [
        skinTones[0]!, { blur: size === 'page' ? 0.7 : 0.9, shapes: skinTones }, ...blush(a, head, skin), ...beard(a, head, hair, size),
        // The hair darkens the skin below it.
        ...(hairdo.edge === '' || hairdo.cut === 'scarf' ? [] : [{ blur: 1.3, shapes: [{ d: hairdo.edge, fill: hex(tone(0.04)), stroke: hex(tone(0.04)), width: 2.6, opacity: 0.5 }] }]),
      ] },
      ...face(a, head, tone, hair, size),
      ...earrings(a, head, hairdo.cut, size, outfit.means),
      ...(a.glasses ? eyeglasses(a, head) : []),
      ...hairdo.front,
    ] },
  ];
  // Some look the other way: the light of their picture comes from the other side.
  return a.mirrored ? [{ mirror: true, shapes: picture }] : picture;
}

function background(a: Anatomy): Shape[] {
  const [near, far] = wallOf(a, false);
  return [{ d: box(0, 0, 120, 150), fill: { round: [78, 58, 86, 100], stops: [[0, near], [1, far]] } }];
}

function blush(a: Anatomy, head: Head, skin: Rgb): Shape[] {
  const red = times(skin, rgb('#d8685c'));
  const strength = (a.sex === 'f' ? 0.13 : 0.1) * (1.25 - 0.7 * Math.min(1, 2 * a.old));
  const [near, far, nose, chin, brow] = [[-0.47, 0.33], [0.47, 0.33], [0, a.noseY - 0.03], [0, a.chin - 0.1], [0, -0.55]].map(([x, y]) => place(head.at(x!, y!)));
  return [
    soft(near![0], near![1], 8.5, 7, red, strength), soft(far![0], far![1], 5.5, 7, red, strength), soft(nose![0], nose![1], 5, 4.5, red, strength * 0.9),
    soft(chin![0], chin![1], 6, 3.5, red, 0.12), soft(brow![0], brow![1], 14, 7, rgb('#e8c078'), 0.07),
  ];
}

function beard(a: Anatomy, head: Head, hair: (t: number) => Rgb, size: Large): Drawing {
  const { zone, length } = beardOf(a);
  if (zone === 'none') return [];
  const strokes: { points: Point[]; light: number }[] = [];
  const n = size === 'page' ? 2300 : 700;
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
  const width = size === 'page' ? 0.6 : 1.2;
  const under: Drawing = [{ blur: 0.9, shapes: [{ d: strokes.filter((_, i) => i % 3 === 0).map((s) => line(s.points)).join(''), stroke: hex(hair(shadow ? 0.15 : 0.26)), width: shadow ? 2 : 3.4, opacity: shadow ? 0.26 : 0.75 }] }];
  return [...under, ...[0, 1, 2].map((k) => ({
    d: strokes.filter((s) => Math.min(2, Math.max(0, Math.floor(s.light * 4))) === k).map((s) => line(s.points)).join(''),
    stroke: hex(shadow ? hair(0.1 * k) : hair(0.1 + 0.3 * k)), width: shadow ? width * 0.8 : width, opacity: shadow ? 0.14 : 0.8,
  }))];
}

function ear(a: Anatomy, head: Head, side: 1 | -1, tone: (t: number) => Rgb): Shape[] {
  const { outline, inner, fold } = earOf(a, head, side);
  const [x, y] = [side < 0 ? place([0, 0.1])[0] : outline[0]![0] + 27, place([0, 0.1])[1]];
  const all: Shape[] = [{ d: blob(outline), fill: { line: [x - 24, y - 8, x - 15, y + 8], stops: [[0, hex(tone(0.5))], [1, hex(tone(0.3))]] } }];
  all.push({ d: blob(inner), fill: hex(tone(0.14)), opacity: 0.75 }, { d: line(fold), stroke: hex(tone(0.62)), width: 0.8, opacity: 0.7 });
  return all;
}

function face(a: Anatomy, head: Head, tone: (t: number) => Rgb, hair: (t: number) => Rgb, size: Large): Drawing {
  const page = size === 'page';
  const lip = LIPS[a.gene.skin]!;
  const { old } = a;
  const worn = a.sex === 'f' ? 0.82 - 0.15 * old : 0.42;
  const mouth = mouthOf(a, head);
  const all: (Shape | Drawing[number])[] = [
    { d: closed(mouth.upper), fill: hex(times(lip, rgb('#c08a88'))), opacity: worn },
    { d: closed(mouth.lower), fill: hex(lip), opacity: worn },
    { d: brush(mouth.between, (t) => 0.35 + 0.75 * Math.sin(Math.PI * t)), fill: hex(times(tone(0.08), rgb('#c07870'))), opacity: 0.9 },
  ];
  const [lx, ly] = place(head.at(0.06, a.mouthY + a.lipDown * 0.55));
  all.push(soft(lx, ly, 3.6, 0.9, rgb('#ffeadd'), 0.4 * (1 - 0.5 * old)));
  all.push(...nostrilsOf(a, head).map((p) => ({ d: blob(p), fill: hex(tone(0.02)), opacity: 0.8 })));
  all.push({ d: brush(wingOf(a, head, -1), (t) => 0.7 * Math.sin(Math.PI * (0.15 + 0.85 * t))), fill: hex(tone(0.1)), opacity: 0.45 });
  const iris = irisColour(a);
  for (const side of [1, -1] as const) {
    const eye = eyeOf(a, head, side);
    const [ix, iy] = eye.iris, r = eye.radius;
    const white = mix(rgb('#efe4da'), tone(0.6), 0.16 + 0.12 * old);
    const lid = eye.upper.map(([x, y]): Point => [x, y + 0.95]);
    all.push({ clip: closed(eye.outline), shapes: [
      { d: closed(eye.outline.map(([x, y]): Point => [x, y])), fill: hex(white) },
      { d: disc(ix, iy, r), fill: { round: [ix, iy + r * 0.35, r, r], stops: [[0, hex(mix(iris, rgb('#ffe9c0'), 0.32))], [0.7, hex(iris)], [1, hex(times(iris, rgb('#5a5050')))]] } },
      { d: disc(ix, iy, r * 0.42), fill: '#0f0b0a' },
      { d: cornered(eye.upper, [...lid].reverse()), fill: '#2a1512', opacity: 0.5 },
      { d: disc(ix + r * 0.38, iy - r * 0.42, r * 0.2), fill: '#fffaf2' },
    ] });
    const lash = a.sex === 'f' ? 1.15 - 0.35 * old : 0.75 - 0.2 * old;
    all.push(
      { d: brush(eye.upper, (t) => 0.45 + lash * Math.sin(Math.PI * (0.12 + 0.72 * t)) * (0.6 + 0.6 * t)), fill: hex(mix(rgb('#1c1110'), hair(0.1), 0.25)), opacity: 0.92 },
    );
    all.push(
      { d: line(eye.lower), stroke: hex(tone(0.2)), width: 0.45, opacity: 0.6 },
      { d: brush(eye.crease, (t) => 0.3 + 0.85 * Math.sin(Math.PI * (0.1 + 0.8 * t))), fill: hex(tone(0.13)), opacity: 0.55 },
    );
    if (old > 0.12) all.push({ d: brush(eye.bag, (t) => 0.2 + 0.7 * Math.sin(Math.PI * t)), fill: hex(tone(0.2)), opacity: 0.16 + 0.4 * Math.sqrt(old) });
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
  all.push({ d: wrinkles(a, head), fill: hex(tone(0.16)), opacity: 0.12 + 0.46 * Math.sqrt(old) });
  return all;
}
