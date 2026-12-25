/**
 * The same person beside a name in a list, a finger's nail wide: few flat shapes, from the same
 * measures. Hundreds of them must cost next to nothing, to draw and to show.
 */
import type { Anatomy } from './anatomy';
import { beardAt, beardOf } from './beard';
import { browOf, earOf, eyeOf, mouthOf, ORIGIN, place } from './features';
import { hairdoOf } from './hairdo';
import { headOf } from './head';
import type { Head, Point } from './head';
import { eyeglasses } from './jewels';
import { clothOf, hex, irisColour, LIPS, mix, rgb, times } from './palette';
import type { Rgb } from './palette';
import { skinTone, wallOf } from './skin';
import { box, brush, disc, loose, polygon } from './shapes';
import type { Drawing, Shape } from './shapes';
import type { Outfit } from './sizes';

const thinned = (points: readonly Point[], every: number): Point[] => points.filter((_, i) => i % every === 0 || i === points.length - 1);

/** The edge of the head as it is seen, down the near side and down the far one. */
function sidesOf(head: Head, a: Anatomy): [near: Point[], far: Point[]] {
  const near: Point[] = [], far: Point[] = [];
  for (const y of [-1.13, -1.05, -0.85, -0.55, -0.2, 0.2, 0.5, 0.72, 0.9, a.chin - 0.08, a.chin + 0.02]) {
    let [left, right] = [9, -9];
    for (const u of [-1, -0.97, -0.88, -0.7, -0.4, 0, 0.4, 0.7, 0.88, 0.97, 1]) {
      const [x] = head.turn(u * head.width(y), y, head.oval(u * head.width(y), y));
      if (x < left) left = x;
      if (x > right) right = x;
    }
    near.push(place([left, y]));
    far.push(place([right, y]));
  }
  return [near, far];
}

export function small(a: Anatomy, outfit: Outfit): Drawing {
  const head = headOf(a);
  const tone = skinTone(a, true);
  const at = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => place(head.at(x, y)));
  const [near, far] = sidesOf(head, a);
  const hairdo = hairdoOf(a, head, 'row'), hair = hairdo.tone;
  const { old, noseWide, noseY, mouthY, mouthW, chin, eyeX, eyeW } = a;
  const shade = hex(tone(0.34)), deep = hex(tone(0.16)), light = hex(tone(0.92));
  const [wallNear, wallFar] = wallOf(a, true);
  const w = (y: number) => head.width(y);
  const shapes: Shape[] = [];
  if (hairdo.cut !== 'scarf') for (const side of [1, -1] as const) shapes.push({ d: polygon(earOf(a, head, side).outline), fill: hex(tone(0.4)) });
  shapes.push(
    { d: polygon([...near, ...[...far].reverse()]), fill: hex(tone(0.64)) },
    // The side away from the light, then the hollows, then what stands out.
    { d: polygon([...near.slice(2), ...at([[-w(0.9) * 0.45, 0.93], [-w(0.7) * 0.68, 0.72], [-w(0.4) * 0.74, 0.42], [-w(0.1) * 0.82, 0.1], [-w(-0.4) * 0.72, -0.4], [-w(-0.8) * 0.66, -0.8]])]), fill: shade, opacity: 0.8 },
    { d: [-1, 1].map((s) => polygon(at([[s * (eyeX - eyeW * 1.15), -0.12], [s * eyeX, -0.17], [s * (eyeX + eyeW * 1.1), -0.1], [s * (eyeX + eyeW), 0.08], [s * eyeX, 0.13 + 0.03 * old], [s * (eyeX - eyeW), 0.08]]))).join('')
      + polygon(at([[-0.05, -0.1], [-noseWide - 0.05, noseY - 0.02], [-noseWide, noseY + 0.06], [noseWide, noseY + 0.07], [0.02, noseY + 0.03], [-0.03, noseY - 0.1]]))
      + polygon(at([[-0.15, mouthY + a.lipDown + 0.02], [0.16, mouthY + a.lipDown + 0.02], [0.1, mouthY + a.lipDown + 0.08], [-0.1, mouthY + a.lipDown + 0.08]])), fill: shade, opacity: 0.55 + 0.15 * old },
    { d: polygon(at([[-0.25, -0.62], [0.35, -0.6], [0.4, -0.34], [-0.2, -0.33]])) + polygon(at([[0.0, -0.12], [0.06, -0.12], [0.075, noseY - 0.02], [0.0, noseY - 0.02]])) + [-1, 1].map((s) => polygon(at([[s * 0.28, 0.2], [s * 0.55, 0.16], [s * 0.5, 0.36], [s * 0.3, 0.38]]))).join('') + polygon(at([[-0.1, chin - 0.19], [0.14, chin - 0.19], [0.1, chin - 0.07], [-0.06, chin - 0.07]])), fill: light, opacity: 0.32 },
  );
  if (old > 0.25) {
    shapes.push({ d: [-1, 1].map((s) => loose(at([[s * (noseWide + 0.04), noseY], [s * (mouthW * 0.95), mouthY - 0.16], [s * (mouthW + 0.07), mouthY + 0.03]]))).join('') + (old > 0.5 ? loose(at([[-0.3, -0.45], [0, -0.47], [0.3, -0.45]])) : ''), stroke: deep, width: 1, opacity: 0.2 + 0.45 * old });
  }
  shapes.push(...beard(a, head, hair));
  const lip = LIPS[a.gene.skin]!, mouth = mouthOf(a, head);
  const lips = polygon([...thinned(mouth.upper.slice(0, 13), 3), ...thinned(mouth.lower.slice(13), 3)]);
  shapes.push({ d: lips, fill: hex(lip), opacity: a.sex === 'f' ? 0.85 : 0.5 }, { d: brush(thinned(mouth.between, 3), (t) => 0.5 + 1.2 * Math.sin(Math.PI * t)), fill: hex(times(tone(0.08), rgb('#c07870'))) });
  const whites: string[] = [], irises: string[] = [], lids: string[] = [], brows: string[] = [];
  for (const side of [1, -1] as const) {
    const eye = eyeOf(a, head, side), upper = thinned(eye.upper, 2);
    whites.push(polygon([...upper, ...thinned(eye.lower, 4).slice(1, -1).reverse()]));
    irises.push(disc(eye.iris[0], eye.iris[1] + 0.2, eye.radius * 0.85));
    lids.push(brush(upper, (t) => 1.1 + 0.9 * Math.sin(Math.PI * (0.12 + 0.72 * t))));
    brows.push(brush(thinned(browOf(a, head, side), 2), (t) => a.browThick * 58 * (1 - 0.6 * t)));
  }
  shapes.push(
    { d: whites.join(''), fill: hex(mix(rgb('#efe4da'), tone(0.6), 0.2)) }, { d: irises.join(''), fill: hex(times(irisColour(a), rgb('#908080'))) },
    { d: lids.join(''), fill: '#241513' }, { d: brows.join(''), fill: hex(mix(hair(0.22), hair(0.6), 0.35 * a.grey)), opacity: 0.88 },
    ...(a.glasses ? eyeglasses(a, head).slice(1, -1) : []),
  );
  const { main, shirt } = clothOf(a, outfit.dress !== 'relaxed');
  const n = a.neck, P = (x: number, y: number): Point => place([x, y]);
  const lean = [a.roll, ORIGIN[0], ORIGIN[1] + 30] as const;
  const under = outfit.dress === 'relaxed' ? main : shirt;
  const picture: Drawing = [
    { d: box(0, 0, 120, 150), fill: { round: [78, 58, 86, 100], stops: [[0, wallNear], [1, wallFar]] } },
    { turn: lean, shapes: hairdo.behind },
    { d: polygon([P(-n - 0.08, 0.4), P(-n - 0.1, 1.5), P(n + 0.15, 1.5), P(n + 0.12, 0.4)]), fill: hex(tone(0.2)) },
    { d: polygon([P(-1, 1.5), P(-n - 0.12, 1.14), P(0.05, 1.5), P(n + 0.17, 1.14), P(1.05, 1.5)]), fill: hex(under) },
    ...(outfit.dress === 'relaxed' ? [] : [{ d: polygon([P(-1.3, 1.5), P(-n - 0.2, 1.14), P(-n + 0.02, 1.5)]) + polygon([P(1.3, 1.5), P(n + 0.25, 1.14), P(n + 0.05, 1.5)]), fill: hex(main) }]),
    { turn: lean, shapes: [...shapes, ...hairdo.front] },
  ];
  return a.mirrored ? [{ mirror: true, shapes: picture }] : picture;
}

/** A patch of colour, row by row. */
function beard(a: Anatomy, head: Head, hair: (t: number) => Rgb): Shape[] {
  const { zone } = beardOf(a);
  if (zone === 'none') return [];
  const step = 0.11, fine = 0.075;
  let d = '';
  for (let y = -0.1; y < a.chin; y += step) {
    const wide = head.width(y + step / 2) * 0.99;
    let from: number | null = null;
    for (let x = -wide; x <= wide + fine; x += fine) {
      const has = x <= wide && beardAt(a, zone === 'shadow' ? 'short' : zone, x, y + step / 2, wide) > 0.45;
      if (has) from ??= x;
      else if (from !== null) {
        const right = Math.min(wide, x), low = Math.min(a.chin + 0.02, y + step * 1.15), middle = (from + right) / 2;
        d += polygon([[from, y], [middle, y], [right, y], [right, low], [middle, low], [from, low]].map(([px, py]) => place(head.at(px!, py!))));
        from = null;
      }
    }
  }
  return [{ d, fill: hex(hair(0.24)), opacity: zone === 'shadow' ? 0.3 : 0.9 }];
}
