/** A person on a card or on a page, painted: a solid head in a warm light, its features drawn over it. */
import type { Anatomy } from './anatomy';
import { bustOf } from './bust';
import { inCradle, laid } from './cradle';
import { browOf, eyeOf, earOf, headOf, mouthAt, ORIGIN, partedAt, place, along, UNIT } from './features';
import type { Head, Side } from './features';
import { irisColour, hex, mix, rgb, times } from './palette';
import type { Rgb } from './palette';
import { viewOf } from './light';
import type { Point } from './light';
import { outlineOf, paintSkin, skinTone, wallOf } from './skin';
import { blob, box, brush, closed, cornered, disc, line } from './shapes';
import type { Drawing, Group, Shape } from './shapes';
import { earrings, eyeglasses } from './jewels';
import { hairdoOf } from './hairdo';
import { beardAt, beardHair, beardOf } from './beard';
import { rootsOf } from './hair';
import { headField, neckField } from './solid';
import type { Large, Outfit } from './sizes';

type Tone = (t: number) => Rgb;
/** How fine the light is worked out, in centimetres. */
const FINE = { page: { head: 0.16, neck: 0.34, edge: 90 }, card: { head: 0.34, neck: 0.6, edge: 56 } } as const;

export function painted(a: Anatomy, size: Large, outfit: Outfit): Drawing {
  const fine = FINE[size];
  const view = viewOf(a), field = headField(a.form), head = headOf(a, view, field);
  const tone = skinTone(a);
  const edge = outlineOf(field, view, [view.turn(0, 0, 2)[0], 0], fine.edge);
  const grid = (step: number, x0: number, x1: number, y0: number, y1: number) => ({ step, x0, y0, cols: Math.ceil((x1 - x0) / step), rows: Math.ceil((y1 - y0) / step) });
  const xs = edge.map((p) => (p[0] - ORIGIN[0]) / UNIT), ys = edge.map((p) => (p[1] - ORIGIN[1]) / UNIT);
  const hairdo = hairdoOf(head, size === 'page' ? 1 : 0.42), hair = hairdo.tone;
  const roots = rootsOf(a), beard = beardOf(a), growth = beardAt(a, beard.zone), full = beard.zone === 'shadow' ? 0.26 : 0.72, veiled = hairdo.cut === 'veil';
  const cover = (x: number, y: number, z: number) => Math.max(veiled ? 0 : 0.94 * roots(x, y, z), full * growth(x, y, z));
  const locks = beardHair(head, beard, hair, size === 'page' ? 1 : 0.35);
  const skin = paintSkin(a, field, view, grid(fine.head, Math.min(...xs), Math.max(...xs) + fine.head, Math.min(...ys), Math.max(...ys) + fine.head), { face: true, soft: (size === 'page' ? 0.07 : 0.14) + 0.07 * a.old, steps: size === 'page' ? 7 : 4, cover, hair: hair(0.3) });
  // The neck follows the head a little less than half the way.
  const nview = viewOf({ yaw: a.yaw * 0.4, pitch: 0 }), nfield = neckField(a.form);
  const shade = (x: number, y: number, z: number) => field(...view.back(...nview.turn(x, y, z)));
  const neck = paintSkin(a, nfield, nview, grid(fine.neck, -11, 12, 3, 24), { face: false, soft: 0.25, steps: 6, shade });
  const nedge = neckEdge(nfield, nview);
  const { behind, front } = bustOf(a, outfit);
  const lean: Pick<Group, 'turn'> = { turn: [a.roll, ORIGIN[0], ORIGIN[1] + 25] };
  const person: Drawing = [
    { ...lean, shapes: hairdo.behind },
    ...behind,
    { clip: closed(nedge), shapes: [neck] },
    ...front,
    { ...lean, shapes: [
      ...(veiled ? [] : ear(head, 1, tone)),
      { clip: closed(edge), shapes: [
        skin,
        ...(hairdo.mass === '' ? [] : [{ blur: 1.1, shapes: [{ d: hairdo.mass, stroke: hex(tone(0.02)), width: hairdo.massWide + 1.5, opacity: 0.5 }] }]),
      ] },
      ...(veiled ? [] : ear(head, -1, tone)),
      ...locks.front,
      ...face(head, tone, hair, size),
      ...(veiled ? [] : earrings(head, hairdo.cut, outfit.means)),
      ...(a.glasses ? eyeglasses(head, size === 'page') : []),
      ...hairdo.front,
    ] },
  ];
  const picture: Drawing = [...background(a), ...(inCradle(a) ? [laid(person)] : person)];
  // Some look the other way: the light of their picture comes from the other side.
  return a.mirrored ? [{ mirror: true, shapes: picture }] : picture;
}

function neckEdge(field: ReturnType<typeof neckField>, view: ReturnType<typeof viewOf>): Point[] {
  const { m } = view;
  const hits = (sx: number, sy: number) => {
    const [ox, oy, oz] = view.back(sx, sy, 0);
    for (let k = 0, z = 9; k < 30 && z > -12; k++) {
      const d = field(ox + m[6]! * z, oy + m[7]! * z, oz + m[8]! * z);
      if (d < 0.04) return true;
      z -= Math.max(0.15, d * 0.95);
    }
    return false;
  };
  const side = (s: Side) => along(9, (t): Point => {
    const y = 2 + 18 * t;
    let [lo, hi] = [0, 9.5];
    for (let k = 0; k < 9; k++) { const mid = (lo + hi) / 2; if (hits(s * mid, y)) lo = mid; else hi = mid; }
    return place([s * lo, y]);
  });
  return [...side(-1), ...side(1).reverse()];
}

function background(a: Anatomy): Shape[] {
  const [near, far] = wallOf(a, false);
  return [{ d: box(0, 0, 120, 150), fill: { round: [78, 58, 86, 100], stops: [[0, near], [1, far]] } }];
}

function ear(head: Head, side: Side, tone: Tone): Drawing {
  const { outline, helix, bowl, fold, near } = earOf(head, side);
  const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [lo, hi] = near ? [0.3, 0.52] : [0.42, 0.62];
  const red = (t: number) => hex(times(tone(t), rgb('#fff0ea')));
  return [{ clip: closed(outline), shapes: [
    { d: closed(outline), fill: { line: [x0, y1, x1, y0], stops: [[0, red(hi)], [0.5, red((lo + hi) / 2)], [1, red(lo + 0.1)]] } },
    { d: closed(bowl), fill: red(lo - 0.16), opacity: 0.55 },
    { d: brush(fold, (t) => 1.5 * Math.sin(Math.PI * (0.1 + 0.8 * t))), fill: red(hi + 0.08), opacity: 0.6 },
    { d: brush(helix.map(([x, y]): Point => [x + (near ? 0.55 : -0.4), y + 0.5]), (t) => 1.1 * Math.sin(Math.PI * (0.1 + 0.85 * t))), fill: red(lo - 0.16), opacity: 0.6 },
    { d: brush(helix, (t) => 1.3 * Math.sin(Math.PI * (0.05 + 0.9 * t))), fill: red(hi + 0.12), opacity: 0.7 },
  ] }];
}

function face(head: Head, tone: Tone, hair: Tone, size: Large): Drawing {
  const { a, put, on, skin } = head, page = size === 'page', { old, form } = a, f = a.sex === 'f' && a.child === undefined;
  const all: Drawing[number][] = [];
  const dark = hex(times(tone(0.02), rgb('#b08078')));
  // The nostrils, and the crease around the near wing.
  for (const side of [-1, 1] as const) {
    const z = form.noseOut - form.tipR - 1.0, x = side * (form.noseW * 0.48);
    if (side > 0 && a.yaw > 0.42) continue;
    const y = form.noseY + 0.02;
    all.push({ d: blob([put(x - side * 0.3, y + 0.05, z + 0.25), put(x - side * 0.12, y - 0.17, z + 0.4), put(x + side * 0.26, y - 0.2, z + 0.1), put(x + side * 0.4, y + 0.02, z - 0.2), put(x + side * 0.05, y + 0.1, z - 0.1)]), fill: dark, opacity: 0.62 });
  }
  // The line between the lips.
  const between = along(12, (t) => { const u = (2 * t - 1) * 1.03, x = u * form.mouthW, y = mouthAt(a, u); return put(x, y, skin(x, y) + 0.05); });
  if (form.gap > 0.04) {
    const inner = (k: 0 | 1, by = 1) => along(12, (t) => { const u = (2 * t - 1) * 0.98, x = u * form.mouthW, y = mouthAt(a, u); return put(x, y + (k === 0 ? -1 : 1) * partedAt(a, u)[k] * by, skin(x, y) - 0.1); });
    const [over, under] = [inner(0), inner(1)], hole = cornered(over, [...under].reverse());
    const teeth = mix(rgb('#f3ebdf'), rgb('#d9c49c'), 0.55 * old), [x0, x1] = [over[0]![0], over.at(-1)![0]];
    all.push({ clip: hole, shapes: [
      { d: hole, fill: hex(times(tone(0.05), rgb('#a8605c'))) },
      { d: cornered(over, [...inner(1, 0.55)].reverse()), fill: { line: [x0, 0, x1, 0], stops: [[0.06, hex(times(teeth, rgb('#6b5552')))], [0.3, hex(times(teeth, rgb('#d5cac4')))], [0.6, hex(teeth)], [0.94, hex(times(teeth, rgb('#7d6662')))]] } },
      { d: line(over), stroke: hex(tone(0.04)), width: 0.55, opacity: 0.5 },
    ] });
  } else all.push({ d: brush(between, (t) => 0.25 + 0.55 * Math.sin(Math.PI * t) ** 0.6), fill: hex(times(tone(0.06), rgb('#c87f78'))), opacity: 0.85 });
  const [lx, ly] = on(0.25, form.mouthY + 0.6 * form.gap + form.lipDown * 0.55);
  all.push(glow(lx, ly, 3.2, 0.95, rgb('#fff0e6'), (f ? 0.26 : 0.1) * (1 - 0.6 * old)));
  if (page && old > 0.12) all.push({ d: wrinkles(head), fill: hex(tone(0.14)), opacity: 0.3 + 0.2 * old + 0.2 * a.mid + 0.2 * a.late });
  for (const side of [1, -1] as const) all.push(...eyePainted(head, side, tone, hair, page));
  return all;
}
/** The finest lines that the years write, beside the eyes and on the lips: the light alone does not show them. */
function wrinkles({ a, on }: Head): string {
  const { old, eyeW } = a, { eyeX, mouthW, mouthY, lipUp } = a.form, all: Point[][] = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2 + Math.round(2 * old); k++) {
      const x = eyeX + eyeW + 0.35, y = -0.25 + 0.42 * (k - 0.4), long = (0.5 + 0.9 * old) * (0.8 + 0.4 * a.draw('crow feet', k));
      all.push([on(side * x, y), on(side * (x + long * 0.5), y + 0.14 * (k - 1.2)), on(side * (x + long), y + 0.42 * (k - 1.1))]);
    }
    if (old > 0.55) for (let k = 0; k < 3; k++) {
      const x = side * mouthW * (0.2 + 0.24 * k), y = mouthY - lipUp - 0.12;
      all.push([on(x, y), on(x * 1.03, y - 0.28), on(x * 1.08, y - 0.5)]);
    }
  }
  if (old > 0.25) for (let k = 0; k < 1 + Math.round(2.2 * old); k++) {
    const y = -4.1 - 1.05 * k, w = 3.4 - 0.5 * k;
    all.push([-1, -0.5, 0, 0.5, 1].map((u) => on(u * w + 0.3 * (a.draw('forehead shift', k) - 0.5), y + 0.12 * Math.sin(5 * u + 9 * a.draw('forehead wave', k)) + 0.2 * u * u)));
  }
  return all.map((p) => brush(p, (t) => 0.34 * Math.sin(Math.PI * (0.06 + 0.88 * t)))).join('');
}
/** A patch of light that fades at its edge. */
const glow = (cx: number, cy: number, rx: number, ry: number, colour: Rgb, opacity: number): Shape => ({
  d: box(cx - rx, cy - ry, cx + rx, cy + ry), fill: { round: [cx, cy, rx, ry], stops: [[0, hex(colour), opacity], [0.5, hex(colour), opacity * 0.55], [1, hex(colour), 0]] },
});

function eyePainted(head: Head, side: Side, tone: Tone, hair: Tone, page: boolean): Drawing {
  // No lashes to speak of on a child, boy or girl.
  const { a } = head, { old } = a, f = a.sex === 'f' && a.child === undefined, skinDark = a.gene.skin / 9;
  const eye = eyeOf(head, side), iris = irisColour(a);
  const [ix, iy] = eye.iris, r = eye.radius;
  const white = mix(mix(rgb('#f1e9e0'), rgb('#e2cfae'), 0.3 * old), tone(0.5), 0.1 + 0.12 * skinDark);
  const lash = mix(rgb('#150c0a'), hair(0.1), 0.2 + 0.3 * old);
  const top = Math.min(...eye.upper.map((p) => p[1])), low = Math.max(...eye.lower.map((p) => p[1]));
  const shadow = eye.upper.map(([x, y], i): Point => [x, y + 0.75 * Math.sin((Math.PI * i) / 10) + 0.05]);
  const corner = eye.spot(0.07, 0.03);
  const all: Drawing[number][] = [
    { clip: closed(eye.outline), shapes: [
      { d: closed(eye.outline), fill: { line: [0, top, 0, low], stops: [[0, hex(times(white, rgb('#a08d86')))], [0.45, hex(white)], [1, hex(times(white, rgb('#eadcd4')))]] } },
      { d: disc(corner[0], corner[1], 0.75, 0.6), fill: hex(mix(rgb('#c4796c'), tone(0.4), 0.4)), opacity: 0.75 },
      { d: disc(ix, iy, r), fill: { round: [ix - r * 0.15, iy + r * 0.45, r * 1.25, r * 1.25], stops: [[0, hex(mix(iris, rgb('#ffe2ae'), 0.34))], [0.55, hex(iris)], [0.95, hex(times(iris, rgb('#55494a')))]] } },
      { d: disc(ix, iy, r - 0.09), stroke: hex(times(iris, rgb('#3a3032'))), width: 0.24, opacity: 0.75 },
      { d: disc(ix, iy, r * 0.42), fill: '#0b0807' },
      { d: cornered(eye.upper, [...shadow].reverse()), fill: '#1c100d', opacity: 0.42 },
      { d: disc(ix + r * 0.36, iy - r * 0.4, r * 0.21), fill: '#fffaf0', opacity: 0.95 },
      { d: disc(ix - r * 0.4, iy + r * 0.42, r * 0.14), fill: '#fff4e2', opacity: 0.28 },
    ] },
  ];
  const beyond = (u: number, up: number) => eye.spot(u, a.slant * (0.35 - u) - up);
  const upper = [...eye.upper.slice(1, -1), ...(f ? [beyond(1.0, 0.03), beyond(1.09, 0.13)] : [beyond(1.01, -0.02)])];
  const heavy = f ? 1.0 - 0.4 * old : 0.72 - 0.15 * old;
  all.push(
    { d: brush(eye.crease, (t) => 0.2 + 0.75 * Math.sin(Math.PI * (0.08 + 0.8 * t))), fill: hex(tone(0.14)), opacity: 0.5 },
    { d: line(eye.lower.slice(1).map(([x, y]): Point => [x, y + 0.16])), stroke: hex(mix(tone(0.8), rgb('#e8a89a'), 0.35)), width: 0.34, opacity: 0.5 },
    { d: brush(eye.lower.slice(3).map(([x, y]): Point => [x, y + 0.3]), (t) => 0.1 + 0.36 * t), fill: hex(mix(lash, tone(0.2), 0.45)), opacity: 0.5 },
    { d: brush(upper, (t) => 0.22 + heavy * Math.min(1, 0.35 + 0.95 * t) * Math.min(1, 5 * (1.02 - t))), fill: hex(lash), opacity: 0.94 },
  );
  if (f && page) all.push({ d: along(5, (t) => {
    const u = 0.62 + 0.42 * t;
    const [x0, y0] = eye.spot(u, lidEdge(a, u)), long = (0.45 + 0.6 * t) * (1 - 0.4 * old);
    return line([[x0, y0], [x0 + side * long * (0.25 + 0.5 * t), y0 - long * 0.45], [x0 + side * long * (0.45 + 0.75 * t), y0 - long * 0.95]]);
  }).join(''), stroke: hex(lash), width: 0.26, opacity: 0.75 });
  // The brow: its mass, then its hairs.
  const mid = browOf(head, side), thick = a.browThick * UNIT;
  const shade = hair(0.25);
  const profile = (t: number) => thick * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.12))) * (1 - 0.85 * Math.max(0, (t - 0.5) / 0.5) ** 1.3);
  all.push({ d: brush(mid, (t) => profile(t) * (page ? 0.8 : 1)), fill: { line: [mid[0]![0], 0, mid.at(-1)![0], 0], stops: [[0, hex(shade), 0.25], [0.25, hex(shade), 0.75], [1, hex(shade), 0.8]] } });
  if (page) {
    const n = 40;
    all.push({ d: along(n, (q) => {
      const t = q * 0.97, at = t * (mid.length - 1), k = Math.min(mid.length - 2, Math.floor(at)), i = Math.round(q * n);
      const [p, w] = [mid[k]!, mid[k + 1]!], off = (a.draw('brow hairs', i) - 0.5) * profile(t) * 0.75;
      const x = p[0] + (w[0] - p[0]) * (at - k), y = p[1] + (w[1] - p[1]) * (at - k) + off, long = 1.35 * (1.05 - 0.4 * t);
      return line([[x - side * long * 0.35, y + long * (0.5 - 0.75 * t)], [x + side * long * 0.7, y - long * (0.45 - 0.65 * t)]]);
    }).join(''), stroke: hex(hair(0.12)), width: 0.3, opacity: inCradle(a) ? 0.12 : 0.6 });
  }
  return all;
}
const lidEdge = (a: Anatomy, u: number) => a.slant * (0.35 - u) - (u < 1 ? a.eyeUp * Math.sin(Math.PI * u ** 0.88) ** 0.72 : 0);
