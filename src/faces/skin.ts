/** The skin from shade to light, and the wall behind that lets it be seen. */
import type { Anatomy } from './anatomy';
import { hex, mix, ramp, rgb, SKINS, times } from './palette';
import type { Rgb } from './palette';

export function skinTone(a: Anatomy, tiny: boolean): (t: number) => Rgb {
  // The years take some colour away.
  const pure = mix(SKINS[a.gene.skin]!, rgb('#a08468'), 0.1 * a.old);
  const dark = a.gene.skin / 9;
  // Seen small, dark skin needs its lights sooner.
  const skin = tiny ? mix(pure, rgb('#c08a68'), 0.24 * Math.max(0, 2 * dark - 1)) : pure;
  return ramp([
    [0, times(skin, rgb(dark > 0.6 ? '#4a3230' : '#5a3a36'))], [0.22, times(skin, rgb('#9a6f64'))], [0.45, times(skin, rgb('#d6b0a2'))], [0.68, skin],
    [0.86, mix(skin, rgb('#fff0de'), 0.34)], [1, mix(skin, rgb('#fff8ee'), 0.7 - 0.2 * dark)],
  ]);
}

const WALLS = [['#5c6a66', '#1c2a2f'], ['#6b6250', '#262521'], ['#53616f', '#1a2430'], ['#6d5a52', '#271f1f']] as const;
/** Behind the head, near the light and away from it: lighter for darker skin. */
export function wallOf(a: Anatomy, tiny: boolean): [string, string] {
  const dark = Math.max(0, a.gene.skin - 5) / 4;
  const wall = WALLS[Math.floor(4 * a.draw(31))]!;
  return [hex(mix(rgb(wall[0]), rgb('#a9b4ae'), (tiny ? 0.35 : 0.08) + 0.25 * dark)), hex(mix(rgb(wall[1]), rgb('#8d9a98'), (tiny ? 0.35 : 0.12) * dark))];
}
