/** The same person in a list, a few points high: the same solid head, seen by fewer lines of sight, and few bold shapes. */
import type { Anatomy } from './anatomy';
import { beardAt, beardHair, beardOf } from './beard';
import { bustOf } from './bust';
import { inCradle, laid } from './cradle';
import { along, browOf, earOf, eyeOf, headOf, mouthAt, ORIGIN, partedAt, place, UNIT } from './features';
import type { Side } from './features';
import { rootsOf } from './hair';
import { hairdoOf } from './hairdo';
import { eyeglasses } from './jewels';
import { glimpse, viewOf } from './light';
import type { Point } from './light';
import { hex, irisColour, mix, rgb, times } from './palette';
import { paintSkin, skinTone, wallOf } from './skin';
import { blob, box, brush, coarsely, disc, line, loose, polygon } from './shapes';
import type { Drawing, Shape } from './shapes';
import type { Outfit } from './sizes';
import { headField } from './solid';

const STEP = 1.25, FINE = 0.12;

export const small = (a: Anatomy, outfit: Outfit): Drawing => coarsely(() => [{ coarse: true, shapes: drawn(a, outfit) }]);

function drawn(a: Anatomy, outfit: Outfit): Drawing {
  const view = viewOf(a), field = headField(a.form, true), head = headOf(a, view, field), tone = skinTone(a);
  const { form, sex } = a, f = sex === 'f' && a.child === undefined;
  const { seen, outline } = glimpse(field, view, STEP, 16), edge = outline.map(place);
  const hairdo = hairdoOf(head, FINE), hair = hairdo.tone, veiled = hairdo.cut === 'veil';
  const roots = rootsOf(a), beard = beardOf(a), growth = beardAt(a, beard.zone), full = beard.zone === 'shadow' ? 0.3 : 0.8;
  const cover = (x: number, y: number, z: number) => Math.max(veiled ? 0 : 0.9 * roots(x, y, z), full * growth(x, y, z));
  const skin = paintSkin(a, field, view, seen, { face: true, soft: 0.3, steps: 0, seen, cover, hair: hair(0.3) });
  const { behind, front } = bustOf(a, outfit);
  const [near, far] = wallOf(a, true), n = form.neckR * 0.98 * UNIT, [cx] = place([0.4, 0]);
  const lean = { turn: [a.roll, ORIGIN[0], ORIGIN[1] + 25] as const };
  const features: Drawing[number][] = [];
  const dark = hex(tone(0.04));
  for (const side of [1, -1] as const) {
    const eye = eyeOf(head, side), [ix, iy] = eye.iris;
    features.push(
      { d: blob(eye.outline.filter((_, i) => i % 3 === 0)), fill: hex(mix(rgb('#f1e6dc'), tone(0.6), 0.2)) },
      { d: disc(ix, iy, 1.9), fill: hex(times(irisColour(a), rgb('#b0a8a8'))) },
      { d: loose(eye.upper.filter((_, i) => i % 3 === 0 || i === 10)), stroke: '#1d110e', width: f ? 1.25 : 0.95, opacity: 0.9 },
      { d: brush(browOf(head, side).filter((_, i) => i % 2 === 0 || i === 7), (t) => a.browThick * UNIT * 1.25 * (1 - 0.6 * t)), fill: hex(hair(0.18)), opacity: 0.85 },
    );
  }
  const { mouthW, noseW, noseY } = form;
  if (form.gap > 0.12) {
    const rim = (side: 0 | 1) => along(4, (t): Point => { const u = 2 * t - 1, x = u * mouthW; return head.put(x, mouthAt(a, u) + (side === 0 ? -1 : 1.15) * partedAt(a, u)[side], 9 - 0.2 * x * x); });
    features.push({ d: polygon([...rim(0), ...rim(1).reverse()]), fill: '#ece2d6', stroke: hex(times(tone(0.12), rgb('#d08a80'))), width: 0.6 });
  } else features.push(
    { d: brush(along(4, (t): Point => { const x = (2 * t - 1) * mouthW; return head.put(x, mouthAt(a, 2 * t - 1), 9 - 0.2 * x * x); }), (t) => 0.5 + 1.1 * Math.sin(Math.PI * t)), fill: hex(times(tone(0.1), rgb('#d08a80'))), opacity: 0.8 });
  features.push(
    { d: line([head.put(-noseW, noseY - 0.1, 9), head.put(0, noseY + 0.2, 10.2), head.put(noseW, noseY - 0.1, 9)]), stroke: dark, width: 0.9, opacity: 0.4 },
  );
  const ear = (side: Side): Drawing => { const { outline } = earOf(head, side); return [{ d: blob(outline.filter((_, i) => i % 2 === 0)), fill: hex(tone(side < 0 ? 0.4 : 0.52)) }]; };
  const person: Drawing = [
    { ...lean, shapes: hairdo.behind },
    ...behind,
    { d: polygon([[cx - n, ORIGIN[1] + 12], [cx + n, ORIGIN[1] + 12], [cx + n * 1.25, 125], [cx - n * 1.25, 125]]), fill: { line: [cx - n, 0, cx + n, 0], stops: [[0, hex(tone(0.14))], [0.7, hex(tone(0.4))], [1, hex(tone(0.3))]] } },
    ...plain(front),
    { ...lean, shapes: [
      ...(veiled ? [] : ear(1)), { clip: blob(edge), shapes: [skin] }, ...(veiled ? [] : ear(-1)),
      ...beardHair(head, beard, hair, 0.035).front, ...features, ...(a.glasses ? eyeglasses(head, false).slice(1) : []), ...hairdo.front,
    ] },
  ];
  const wall: Shape = { d: box(0, 0, 120, 110), fill: { round: [74, 50, 60, 60], stops: [[0, near], [1, far]] } };
  const picture: Drawing = [wall, ...(inCradle(a) ? [laid(person)] : person)];
  return a.mirrored ? [{ mirror: true, shapes: picture }] : picture;
}

/** Without what melts into the rest: at this size nobody would see it. */
const plain = (all: Drawing): Drawing => all.filter((item) => !('shapes' in item));
