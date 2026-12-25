/** Hair of the face: where it grows, and how thick. */
import { smoothstep } from './anatomy';
import type { Anatomy } from './anatomy';

export interface Beard { zone: 'none' | 'shadow' | 'moustache' | 'chin' | 'short' | 'full'; length: number }
export function beardOf(a: Anatomy): Beard {
  if (a.sex === 'f' || a.age < 30) return { zone: a.sex === 'm' && a.gene.beard > 2 ? 'shadow' : 'none', length: 0 };
  return ([
    { zone: 'none', length: 0 }, { zone: 'none', length: 0 }, { zone: 'none', length: 0 }, { zone: 'shadow', length: 0 },
    { zone: a.age >= 45 ? 'moustache' : 'shadow', length: 0.09 }, { zone: 'chin', length: 0.1 }, { zone: 'short', length: 0.07 }, { zone: 'full', length: 0.14 },
  ] as const)[a.gene.beard]!;
}

/** How thick the beard is at a point of the face: 0 where there is none. */
export function beardAt(a: Anatomy, zone: Beard['zone'], x: number, y: number, width: number): number {
  const s = Math.abs(x);
  const { mouthY, mouthW, noseY, chin } = a;
  if (zone === 'none') return 0;
  const upper = smoothstep(noseY + 0.09, noseY + 0.15, y) * smoothstep(mouthY + 0.02, mouthY - 0.045, y) * smoothstep(mouthW + 0.09, mouthW - 0.02, s);
  if (zone === 'moustache') return upper;
  const lipsFree = 1 - smoothstep(1.25, 1.0, Math.hypot(s / (mouthW * 0.95), (y - mouthY - 0.02) / (a.lipDown + 0.035)));
  const chinPart = smoothstep(mouthY + 0.05, mouthY + 0.16, y) * smoothstep(0.32, 0.2, s) * lipsFree;
  const beside = smoothstep(mouthW - 0.02, mouthW + 0.03, s) * smoothstep(mouthW + 0.12, mouthW + 0.05, s) * smoothstep(mouthY - 0.08, mouthY, y);
  if (zone === 'chin') return Math.min(1, upper + chinPart + beside) * smoothstep(chin + 0.06, chin, y);
  // The line on the cheek goes from the ear to the corner of the mouth.
  const edge = mouthY - 0.09 - 0.72 * smoothstep(mouthW, width * 0.99, s) ** 1.5;
  return Math.min(1, upper + smoothstep(edge - 0.03, edge + 0.07, y) * lipsFree * smoothstep(mouthW - 0.12, mouthW + 0.05, s + 0.9 * Math.max(0, y - mouthY)));
}
