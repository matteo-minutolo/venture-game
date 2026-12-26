/** Hair of the face: where it grows, how thick, and its short locks, which leave the skin as those of the head do. */
import { smoothstep } from './anatomy';
import type { Anatomy } from './anatomy';
import { lipsAt, mouthAt, UNIT } from './features';
import type { Head } from './features';
import type { HairTone, Laid } from './hair';
import { KEY } from './light';
import type { Point } from './light';
import { hex } from './palette';
import { brush, loose } from './shapes';

export interface Beard { zone: 'none' | 'shadow' | 'moustache' | 'chin' | 'short' | 'full'; long: number }
export function beardOf(a: Anatomy): Beard {
  if (a.sex === 'f' || a.age < 25) return { zone: 'none', long: 0 };
  const own = a.draw('beard length');
  const all: readonly Beard[] = [
    { zone: 'none', long: 0 }, { zone: 'none', long: 0 }, { zone: 'shadow', long: 0.2 }, { zone: 'shadow', long: 0.2 },
    // A moustache grows out of stubble: with the years something is added, never taken away.
    a.age >= 35 ? { zone: 'moustache', long: 0.62 + 0.4 * own } : { zone: 'shadow', long: 0.2 }, { zone: 'chin', long: 0.8 + 0.8 * own }, { zone: 'short', long: 0.6 + 0.35 * own }, { zone: 'full', long: 1.4 + 1.3 * own },
  ];
  const { zone, long } = all[a.gene.beard]!;
  // The first beard is short, and full only past thirty.
  return a.age < 35 && long > 0.6 ? { zone: zone === 'full' ? 'short' : zone, long: 0.6 + (long - 0.6) * (a.age < 30 ? 0.15 : 0.5) } : { zone, long };
}

/** How thick the beard is at a point of the face: 0 where there is none. */
export function beardAt(a: Anatomy, zone: Beard['zone']): (x: number, y: number, z: number) => number {
  const { mouthY, mouthW, noseY, noseW, chinY } = a.form;
  if (zone === 'none') return () => 0;
  const low = 0.8 * a.draw('beard edge');
  return (x, y, z) => {
    const s = Math.abs(x);
    if (y < 0 || z < -2.5) return 0;
    const uneven = 0.12 * Math.sin(x * 7.3 + y * 3) * Math.sin(y * 6.1 - x * 2);
    const line = mouthAt(a, x / mouthW), [up, down] = lipsAt(a, x / mouthW);
    const upper = smoothstep(noseY + 0.2, noseY + 0.75, y + uneven + 0.12 * s) * smoothstep(line - up + 0.12, line - up - 0.1, y) * smoothstep(mouthW + (zone === 'moustache' ? 0.45 : 0.9), mouthW - 0.1, s);
    if (zone === 'moustache') return upper;
    const lips = y > line + down + 0.15 || s > mouthW + 0.05 ? 1 : 0;
    const under = lips * smoothstep(line + down + 0.05, line + down + 0.6, y);
    const beside = smoothstep(mouthW + 0.0, mouthW + 0.35, s) * smoothstep(mouthY - 1.4, mouthY - 0.4, y);
    if (zone === 'chin') return Math.max(upper, smoothstep(2.9, 2.0, s) * Math.max(under * smoothstep(0.2, 0.9, y - mouthY - 0.6 + 0.4 * s), beside * smoothstep(mouthW + 1.0, mouthW + 0.5, s))) * smoothstep(chinY + 1.4, chinY + 0.2, y);
    // The edge on the cheek goes from the ear down to the corner of the mouth.
    const back = smoothstep(6.8, 0.5, z), edge = mouthY - 0.9 + low - 7.2 * back ** 1.6 + uneven * 2;
    const cheek = smoothstep(edge - 0.5, edge + 0.9, y) * Math.max(smoothstep(mouthW - 0.1, mouthW + 0.5, s), under);
    return Math.max(upper * (s < noseW + 3 ? 1 : 0), cheek) * smoothstep(-2.4, 0.2, z);
  };
}

const LEVELS = 6, BANDS = 9;
/** The locks of a beard, from the top down: those above lie over those below. */
export function beardHair(head: Head, { zone, long }: Beard, tone: HairTone, fine: number): Laid {
  const laid: Laid = { behind: [], front: [], mass: '' };
  const shadow = zone === 'shadow';
  if (long === 0 || (shadow && fine < 0.8)) return laid;
  const { a, view, field, put } = head, at = beardAt(a, zone), { mouthY, noseY, chinY, mouthW } = a.form, page = fine > 0.8;
  const n = Math.round(1500 * fine * (zone === 'moustache' || zone === 'chin' ? 1.5 : 1)), narrow = zone === 'moustache' || zone === 'chin' ? 0.6 : 1.45;
  const from = zone === 'full' || zone === 'short' || shadow ? 0 : noseY;
  const cells = Array.from({ length: BANDS }, () => Array.from({ length: LEVELS }, () => ''));
  const wide = shadow ? 0.075 : (page ? 0.3 : 0.17 / Math.sqrt(fine) + 0.27) * (long > 1.2 ? 1.25 : 1), curl = 0.1 * a.gene.hairKind;
  for (let i = 0; i < n; i++) {
    const draw = (k: number) => a.draw('beard hairs', 8 * i + k);
    const w = (2 * ((i * 0.754877) % 1) - 1) * narrow, y0 = from + ((i * 0.569840) % 1) * (chinY + 0.6 - from);
    const [c, s] = [Math.cos(w), Math.sin(w)];
    let r = 11;
    for (let k = 0; k < 22 && r > 2; k++) {
      const d = field(r * s, y0, 0.5 + r * c);
      if (d < 0.04) break;
      r -= d * 0.95;
    }
    const x = r * s, z = 0.5 + r * c;
    if (r <= 2.5 || at(x, y0, z) < 0.25 + 0.6 * draw(0)) continue;
    const e = 0.35, f = field(x, y0, z);
    let [nx, ny, nz] = [field(x + e, y0, z) - f, field(x, y0 + e, z) - f, field(x, y0, z + e) - f];
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    [nx, ny, nz] = [nx / len, ny / len, nz / len];
    const [vx, vy, vz] = view.turn(nx, ny, nz);
    if (vz < (y0 < mouthY - 0.4 ? 0.34 : -0.15)) continue;
    const upper = y0 < mouthAt(a, x / mouthW) && Math.abs(x) < mouthW + 0.7;
    // Out from the middle under the nose; down and a little forward on the jaw.
    const side = Math.sign(x) || 1, [dx, dy, dz] = upper ? [side * (0.25 + 0.22 * Math.abs(x)), 0.8, 0.1] : [0.12 * -x * 0.3 + 0.35 * (draw(1) - 0.5), 1, 0.25 + 0.3 * smoothstep(chinY - 3, chinY, y0)];
    const dot = dx * nx + dy * ny + dz * nz, l = long * (0.65 + 0.7 * draw(2)) * (upper ? Math.min(1, 0.95 / long) * (zone === 'moustache' ? 1.15 : 0.9) : 0.55 + 0.45 * smoothstep(mouthY - 2, chinY - 1, y0));
    const [tx, ty, tz] = [dx - dot * nx * 0.85, dy - dot * ny * 0.85, dz - dot * nz * 0.85], swing = curl * (draw(3) - 0.5) * 2;
    const points = [0, 0.35, 0.7, 1].map((t, k): Point => {
      const o = 0.05 + 0.32 * l * t * (1 - 0.35 * t), b = swing * Math.sin(3.4 * t + k * 0);
      return put(x + tx * l * t + nx * o + b, y0 + ty * l * t + ny * o + 0.12 * l * t * t, z + tz * l * t + nz * o);
    });
    const light = 0.1 + 0.6 * Math.max(0, (vx * KEY[0] + vy * KEY[1] + vz * KEY[2] + 0.2) / 1.2) + 0.34 * (draw(4) - 0.5);
    const band = Math.min(BANDS - 1, Math.max(0, Math.floor(((y0 - from) / (chinY + 0.6 - from)) * BANDS)));
    laid.mass += loose([points[0]!, points[2]!]);
    cells[band]![Math.min(LEVELS - 1, Math.max(0, Math.floor(light * LEVELS)))] += brush(points, (t) => wide * UNIT * (0.55 + 0.9 * t) * (1 - t ** 2.2) + 0.08);
  }
  if (shadow) {
    laid.front.push({ d: cells.flat().join(''), fill: hex(tone(0.08, 0.2)), opacity: 0.32 });
    laid.mass = '';
    return laid;
  }
  laid.front.push({ blur: 0.35, shapes: [{ d: laid.mass, stroke: hex(tone(fine < 0.2 ? 0.3 : 0.14, 0.2)), width: wide * UNIT * (fine < 0.2 ? 2.1 : 1.3), opacity: 0.8 }] });
  if (fine < 0.2) return laid;
  for (let b = BANDS - 1; b >= 0; b--) cells[b]!.forEach((d, j) => { if (d !== '') laid.front.push({ d, fill: hex(tone(0.04 + (0.86 * j) / (LEVELS - 1), 0.2)) }); });
  return laid;
}
