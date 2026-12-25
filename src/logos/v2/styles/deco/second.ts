/** The second group of subjects, under the names the program knows them by. */
import { flatten, place, polygon, polyline, type Drawing } from '../../pen';
import { DECO_GROWING } from './growing';
import { DECO_TOWN } from './town';
import { DECO_WORN } from './worn';
import { DECO_WORTH } from './worth';

/** Points only, for the outlines that `place` cannot take. */
const loose = (d: string) => (/[HVA]/.test(d) ? flatten(d, 8).map((run) => (d.includes('Z') ? polygon(run) : polyline(run))).join('') : d);
/** Made smaller, and brought to the middle, where it goes out of the box. */
function fitted(drawing: Drawing): Drawing {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const q of drawing) {
    if (q.cut === true) continue;
    for (const [x, y] of flatten(q.inside ?? q.d, 6).flat()) { const w = (q.line ?? 0) / 2; [x0, y0, x1, y1] = [Math.min(x0, x - w), Math.min(y0, y - w), Math.max(x1, x + w), Math.max(y1, y + w)]; }
  }
  const by = Math.min(1.12, 100 / (x1 - x0), 100 / (y1 - y0));
  const put = (d: string) => place(loose(d), 50 - ((x0 + x1) / 2) * by, 50 - ((y0 + y1) / 2) * by, by);
  return drawing.map((q) => ({ ...q, d: put(q.d), ...(q.line === undefined ? {} : { line: q.line * by }), ...(q.inside === undefined ? {} : { inside: put(q.inside) }) }));
}

/** Each fitted when it is asked for: all of them at once would hold the page. */
export const DECO_SECOND: Record<string, () => Drawing> = Object.fromEntries(Object.entries({ ...DECO_WORTH, ...DECO_GROWING, ...DECO_WORN, ...DECO_TOWN }).map(([subject, drawing]) => [`${subject}.deco`, () => fitted(drawing)]));
