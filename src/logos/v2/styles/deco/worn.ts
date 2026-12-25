/** What is worn or carried. */
import { blob, box, curve, cut, cutLine, fill, fine, oval, polar, polygon, stroke, times, type Drawing, type Part } from '../../pen';
import { band, clip, half, leaf, line, wedge, within } from './ruler';

const SHOULDERS = half(blob('50,30! 62,33 84,46 100,60! 99,68 92,68 76,57 62,50 50,48!', 0.3));
const hanger: Drawing = [
  stroke(0, 3.4, curve('50,30! 50,22 58,18 58,10 50,4 42,10')), fill(0, SHOULDERS), cut(half(blob('50,34! 62,37 80,47 92,60! 78,52 64,45.6 50,43.6!', 0.3))), fill(1, half(blob('50,36! 62,39 76,47 84,53.4! 74,48.4 63,43.8 50,41.6!', 0.3))),
  fill(0, half(box(83, 62, 2.8, 10)), box(14.2, 72, 71.6, 3)), ...times(15, (i): Part => { const x = 18.4 + i * 4.4; const long = 22 - Math.abs(i - 7) * 2.4; return fill(i % 2, polygon([[x - 1.4, 77], [x + 1.4, 77], [x + 1.4, 77 + long], [x, 80 + long], [x - 1.4, 77 + long]])); }),
];

const BODICE = blob('37,3! 42,3! 44,14 50,24! 56,14 58,3! 63,3! 64,16 61,32 61,50! 39,50! 39,32 36,16', 0.3);
const SKIRT = polygon([[39, 59], [61, 59], [82, 92], [18, 92]]);
const dress: Drawing = [
  fill(0, BODICE), cutLine(1.5, 'M50 29V50', half('M45.6 25V50'), half('M41.6 14V50')), cut(polygon([[50, 30], [56, 39], [50, 48], [44, 39]])), fill(1, polygon([[50, 33], [54, 39], [50, 45], [46, 39]])),
  fill(1, box(37.4, 51.8, 25.2, 5.2)), ...times(11, (i): Part => clip(SKIRT, fill(i % 2, wedge(50, 26, 0, 90, 90 + (i - 5) * 6.8, 5.2)))), ...times(11, (i): Part => { const [x, y] = [21 + i * 5.8, 93.4]; return fill((i + 1) % 2, polygon([[x - 2, y], [x + 2, y], [x, y + 6]])); }),
];

const WINGS = half(blob('56,40! 70,28 86,20 98,22! 95,40 95,60 98,78! 86,80 70,72 56,60!', 0.26));
const bow: Drawing = [
  cut(WINGS), ...times(9, (i): Part => clip(WINGS, fill(i % 2, half(wedge(46, 50, 0, 64, (i - 4) * 8.4, 6.2))))), line(2.2, WINGS),
  cut('M40 32H60V68H40Z'), fill(0, 'M44 35H56V38H59V62H56V65H44V62H41V38H44Z'), cutLine(1.4, 'M47 39V61', 'M53 39V61'), cut(polygon([[50, 42], [54, 50], [50, 58], [46, 50]])), fill(1, polygon([[50, 44.6], [52.6, 50], [50, 55.4], [47.4, 50]])),
];

const PUMP = blob('0,87! 6,79 18,74 33,69! 48,70 66,54 80,27! 88,33 91,45 88,59! 76,62 64,74 52,86 42,90! 20,90', 0.32);
const heel: Drawing = [
  fill(0, PUMP), cutLine(1.7, curve('86,37 84,46 76,53 64,62 52,76 42,82 22,84')), fill(1, blob('80,64.4! 90,61! 87.4,74 89,92! 82.6,92! 83,76', 0.24)), fill(0, box(81, 93.6, 9.6, 2.6)),
  cut(band(31, 70, 0, 16, 180, 360)), ...times(7, (i): Part => fill((i + 1) % 2, wedge(31, 71, 5, i % 2 === 0 ? 20 : 16.4, -168 + i * 26, 19))), fill(0, oval(31, 71, 3.6)), fill(0, box(-2, 97.6, 104, 2.4)), fill(1, box(14, 102.6, 72, 2)),
];

const BAG = polygon([[17, 44], [83, 44], [96, 90], [90, 95], [10, 95], [4, 90]]);
const handbag: Drawing = [
  ...[[29, 0], [21.4, 1], [13.8, 0]].map(([r, c]): Part => fill(c!, band(50, 35, r! - 4, r!, 180, 360))), fill(0, half(box(75, 34.6, 4, 4)), half(box(59.8, 34.6, 4, 4))), fill(0, box(14, 37.4, 72, 5)),
  fill(0, BAG), cut(within(BAG, 50, 71, 0.9)), ...times(13, (i): Part => clip(within(BAG, 50, 71, 0.84), fill(i % 2, wedge(50, 95, 15, 74, -180 + (i + 0.5) * 13.85, 10.4)))), cut(band(50, 93, 0, 14, 180, 360)), fill(0, band(50, 92.4, 8.4, 11.4, 180, 360), band(50, 92.4, 0, 5.4, 180, 360)),
  cut(oval(50, 45, 8)), fill(1, oval(50, 45, 6)), cut(oval(50, 45, 2.6)),
];

const button: Drawing = [
  fill(0, oval(50, 50, 48)), cut(oval(50, 50, 43.4)), fill(0, ...times(24, (i) => wedge(50, 50, 32, 41, i * 15, 4))), fill(1, ...times(24, (i) => wedge(50, 50, 32, 41, i * 15 + 7.5, 7))), fill(0, oval(50, 50, 29.6)), cutLine(1.6, oval(50, 50, 25)),
  cut(...[[41, 41], [59, 41], [41, 59], [59, 59]].map(([x, y]) => oval(x!, y!, 5))), cutLine(6.4, 'M41 41L59 59', 'M59 41L41 59'), stroke(1, 3.4, 'M41 41L59 59'), cutLine(5.6, 'M55 45L45 55'), stroke(1, 3.4, 'M59 41L41 59'),
];

const CROWN = blob('27,8! 38,6 62,6 73,8! 69,30 70,62! 30,62! 31,30', 0.24);
const hat: Drawing = [
  fill(0, CROWN), cutLine(1.7, ...[38, 44, 50, 56, 62].map((x) => `M${x} 12V44`)), cut(box(20, 46.4, 60, 16.6)), fill(1, box(30.2, 48.4, 39.6, 11)), cut(box(41, 47, 18, 16)), fill(0, half(polygon([[51.4, 54], [57, 48.6], [57, 59.4]])), oval(50, 54, 2.4)),
  fill(0, blob('0,59! 10,61.6 20,63.6 30,63.6! 70,63.6! 80,63.6 90,61.6 100,59! 94,68 76,73.4 50,74.6 24,73.4 6,68', 0.3)), cutLine(1.4, curve('16,67 34,70.4 50,71 66,70.4 84,67')),
  fill(0, box(12, 85, 76, 3.2), oval(9, 86.6, 5)), fill(1, box(80, 84, 5, 5.2)), fill(0, box(88, 85, 6, 3.2)),
];

const LENS = polygon([[57, 36], [62, 30], [88, 30], [95, 36], [95, 54], [84, 67], [68, 67], [57, 56]]);
const glasses: Drawing = [
  fill(0, half(polygon([[52, 38], [55, 31], [61, 25.4], [90, 25.4], [100, 32], [104, 32], [104, 41], [100, 42], [100, 56], [86, 72], [66, 72], [52, 58]]))), fill(0, 'M44 36H56V41H44Z', 'M46 44H54V47H46Z'), cut(half(LENS)), ...times(5, (i): Part => clip(half(within(LENS, 76, 48, 0.88)), fill(1, half(polygon([[62 + i * 10, 24], [69 + i * 10, 24], [49 + i * 10, 76], [42 + i * 10, 76]]))))),
  ...times(7, (i): Part => fine(line(1.6, `M${41 + i * 3} ${18 - (3 - Math.abs(i - 3)) * 3}V${26 - (3 - Math.abs(i - 3)) * 0.5}`))),
];

const comb: Drawing = [
  ...times(11, (i): Part => fill(i % 2, wedge(50, 50, 19, i % 2 === 0 ? 49 : 43, -174 + i * 16.8, 13))), cut(band(50, 50, 28.4, 30, 180, 360)), fill(0, band(50, 50, 12.4, 16.4, 180, 360)), fill(1, band(50, 50, 6.6, 10, 180, 360)), fill(0, band(50, 50, 0, 4.4, 180, 360)),
  fill(0, 'M2 52H98V60H2Z'), cutLine(1.4, 'M8 56H92'), ...times(13, (i): Part => { const x = 5 + i * 7.5; const long = 98 - Math.abs(i - 6) * 2; return fill(0, polygon([[x - 2.2, 61.6], [x + 2.2, 61.6], [x + 1.7, long - 4], [x, long], [x - 1.7, long - 4]])); }),
];

const FACE = blob('50,58! 60,52 76,48 98,42! 99,60 92,76 78,84 64,80 54,72 50,72! 46,72 36,80 22,84 8,76 1,60 2,42! 24,48 40,52', 0.32);
const mask: Drawing = [
  ...times(9, (i): Part[] => { const a = -90 + (i - 4) * 15; const c = i % 2; const [p, q] = [polar(50, 66, 12, a), polar(50, 66, [44, 50, 57, 60, 67, 60, 57, 50, 44][i]!, a)]; return [fill(c, leaf(...p, ...q, 9.6)), cutLine(1.3, `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${polar(50, 66, 48, a).map((v) => v.toFixed(1)).join(' ')}`)]; }).flat(),
  cut(within(FACE, 50, 64, 1.07)), fill(0, FACE), cut(half(blob('60,66! 68,57 82,55 91,59! 84,70 70,72'))), stroke(1, 2, half(curve('58,60 68,52.6 82,50.6 94,50'))), cut(polygon([[50, 58], [53.6, 63], [50, 70], [46.4, 63]])), fill(1, polygon([[50, 59.6], [52.4, 63], [50, 67.6], [47.6, 63]])),
  fill(1, half(polygon([[93, 78], [96.4, 84], [93, 96], [89.6, 84]]))),
];

const DOME = polygon([...times(31, (i) => [50 - 48 * Math.cos((i * Math.PI) / 30), 50 - 40 * Math.sin((i * Math.PI) / 30)] as const)]);
const rainUmbrella: Drawing = [
  fill(0, box(48.8, 3, 2.4, 10)), clip(DOME, fill(0, oval(50, 50, 48, 40))), ...[[33.4, 1], [18, 0], [5.6, 1]].flatMap(([r, c]): Part[] => [clip(DOME, cut(oval(50, 50, r! + 1.8, 41.4))), clip(DOME, fill(c!, oval(50, 50, r!, 40)))]),
  cut(...[-40.8, -25.6, -10, 10, 25.6, 40.8].map((x) => oval(50 + x, 51.6, 8.4, 6.4)), oval(50, 51.6, 4.6, 6)), fill(0, box(48.6, 44, 2.8, 44)), stroke(0, 3.4, curve('50,86! 50,94 44,98 38,95 37,88')), fill(1, oval(50, 80, 3.6)),
  ...times(4, (i): Part => fill(i % 2, half(leaf(60 + i * 10, 58 + (i % 2) * 8, 60 + i * 10, 74 + (i % 2) * 8, 3.4)))),
];

export const DECO_WORN: Record<string, Drawing> = { hanger, dress, bow, heel, handbag, button, hat, glasses, comb, mask, rainUmbrella };
