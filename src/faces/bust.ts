/** The clothes below the head. Their measures are in units of about ten centimetres, from between the eyes. */
import type { Anatomy } from './anatomy';
import { bodyOf } from './child';
import { blanket, inCradle } from './cradle';
import { ORIGIN } from './features';
import type { Point } from './light';
import type { Drawing } from './shapes';
import type { Outfit } from './sizes';
import { clothes } from './wardrobe';

export const SCALE = 27;

export function bustOf(a: Anatomy, outfit: Outfit): { behind: Drawing; front: Drawing } {
  if (inCradle(a)) return blanket(a);
  // The neck of a woman is slighter, and shorter.
  const up = a.sex === 'f' ? 0.27 : 0.2, small = a.child === undefined ? null : bodyOf(a.child, up);
  const P = small !== null ? (x: number, y: number): Point => { const [px, py] = small(x, y); return [ORIGIN[0] + SCALE * px, ORIGIN[1] + SCALE * py]; } : (x: number, y: number): Point => [ORIGIN[0] + SCALE * x, ORIGIN[1] + SCALE * (y - up)];
  const w = a.shoulders, slope = a.sex === 'f' ? 0.05 : 0;
  const body = [P(-0.52, 1.5), P(-0.95, 1.68 + slope), P(-w + 0.12, 1.92 + slope), P(-w - 0.08, 2.35), P(-w - 0.2, 3.4), P(w + 0.25, 3.4), P(w + 0.1, 2.35), P(w - 0.02, 1.94 + slope), P(1.05, 1.68 + slope), P(0.66, 1.5)];
  return clothes(a, outfit, body, P);
}
