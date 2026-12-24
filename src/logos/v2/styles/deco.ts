/** The twenties: symmetry, fans of thin lines, steps. Metal and one enamel. */
import { circle } from '../../geometry';
import { at, box, cut, fill, fine, mirrored, polar, polygon, stroke, times, type Drawing, type Part, type Point } from '../pen';

const line = (width: number, ...d: string[]): Part => ({ ...stroke(0, width, ...d), square: true });
const ray = (cx: number, cy: number, r0: number, r1: number, a: number) => `M${at(...polar(cx, cy, r0, a))}L${at(...polar(cx, cy, r1, a))}`;
const wedge = (cx: number, cy: number, r0: number, r1: number, a: number, w: number) => polygon([polar(cx, cy, r0, a - w / 2), polar(cx, cy, r1, a - w / 2), polar(cx, cy, r1, a + w / 2), polar(cx, cy, r0, a + w / 2)] as Point[]);

const half = (d: string) => d + mirrored(d);

export const DECO: Record<string, Drawing> = {
  'mountain.deco': [
    fill(0, ...times(17, (i) => wedge(50, 62, 20, i % 2 === 0 ? 60 : 50, -172 + i * 10.25, 1.9))),
    cut(polygon([[50, 14], [100, 92], [0, 92]])),
    fill(0, polygon([[50, 20], [55, 27.8], [55, 88], [45, 88], [45, 27.8]])),
    fill(1, half(polygon([[58, 32.5], [66, 45], [66, 88], [58, 88]]))), fill(0, half(polygon([[69, 49.6], [77, 62], [77, 88], [69, 88]]))), fill(1, half(polygon([[80, 66.8], [88, 79.2], [88, 88], [80, 88]]))),
    fill(0, box(4, 92, 92, 2.6)), fine(fill(0, box(16, 97, 68, 1.6))),
  ],
  // Wings of long quills that step down from the shoulder.
  'bird.deco': [
    ...times(6, (i): Part => { const [x, top, foot] = [60 + i * 7, 22 + i * 3, 82 - i * 8.6]; return fill(i % 2, half(`M${x} ${top + 7}C${x} ${top + 3} ${x + 2} ${top} ${x + 5.4} ${top}L${x + 5.4} ${foot}L${x} ${foot + 6}Z`)); }),
    fill(0, 'M43 20A7 7 0 0 1 57 20L57 74L50 96L43 74Z'), cut(polygon([[50, 32], [53.6, 40], [53.6, 70], [50, 84], [46.4, 70], [46.4, 40]])), fill(1, polygon([[50, 37], [52, 42], [52, 69], [50, 77], [48, 69], [48, 42]])),
    fill(0, polygon([[44, 14], [30, 21], [44, 23]])), cut(circle(48, 18, 1.6)),
  ],
  'wheat.deco': [
    ...[-52, -26, 0, 26, 52].flatMap((a, k): Part[] => {
      const long = 80 - Math.abs(a) * 0.32;
      const to = (r: number, off: number): Point => { const [x, y] = polar(50, 96, r, a - 90); const n = ((a) * Math.PI) / 180; return [x + Math.cos(n) * off, y + Math.sin(n) * off]; };
      const grains = times(4, (i) => { const r = long - 34 + i * 8.6; return [1, -1].map((w) => polygon([to(r, 0.9 * w), to(r + 4, 6.6 * w), to(r + 11.2, 6.6 * w), to(r + 7.2, 0.9 * w)])).join(''); }).join('');
      return [fill(k % 2, grains, polygon([to(long + 1, 0), to(long + 6, 3.4), to(long + 15, 0), to(long + 6, -3.4)])), line(1.5, `M${at(...to(12, 0))}L${at(...to(long + 1, 0))}`)];
    }),
    fill(0, 'M36 86H64L60 91H40Z', 'M41 93H59L56 97H44Z'),
  ],
  // A tower with a door, seen from the street.
  'house.deco': [
    ...[-38, -28, -18, 18, 28, 38].map((a) => fine(line(1.2, ray(50, 44, 34, 52, a - 90)))),
    fill(0, box(48.8, -2, 2.4, 14), 'M44 12H56V20H44Z', 'M38 22H62V38H38Z', 'M30 40H70V60H30Z', 'M20 62H80V92H20Z'),
    cut(...[46, 50, 54].map((x) => box(x - 0.9, 23, 1.8, 14)), ...[36, 43, 50, 57, 64].map((x) => box(x - 1.1, 42, 2.2, 17)), ...[26, 33.5, 66.5, 74].map((x) => box(x - 1.4, 65, 2.8, 24))),
    cut('M40 92V76A10 10 0 0 1 60 76V92Z'), fill(1, 'M42.4 92V76A7.6 7.6 0 0 1 57.6 76V92Z'), cut(box(49.3, 66, 1.4, 26)),
    fill(0, box(12, 94, 76, 2.4)),
  ],
  'drop.deco': [
    ...[0, 9, 18].map((k) => line(2.6, `M50 ${4 + k * 1.35}C${62 - k * 0.3} ${24 + k * 0.6} ${82 - k} ${42 + k * 0.2} ${82 - k} ${64}A${32 - k} ${32 - k} 0 0 1 ${18 + k} ${64}C${18 + k} ${42 + k * 0.2} ${38 + k * 0.3} ${24 + k * 0.6} 50 ${4 + k * 1.35}Z`)),
    fill(1, 'M50 46C54 53 60.5 58 60.5 65A10.5 10.5 0 0 1 39.5 65C39.5 58 46 53 50 46Z'),
    fill(0, half(polygon([[58, 97], [92, 97], [88, 93], [66, 93]]))),
  ],
  'gear.deco': [
    fill(0, ...times(24, (i) => wedge(50, 50, 38, i % 2 === 0 ? 50 : 44, i * 15, 8))), line(2, circle(50, 50, 35.5)),
    fill(1, ...times(12, (i) => wedge(50, 50, 17, 31, i * 30, 16))), fill(0, ...times(12, (i) => wedge(50, 50, 17, 31, i * 30 + 15, 4))), line(2, circle(50, 50, 13.5)), fill(0, circle(50, 50, 6)),
  ],
  'rocket.deco': [
    fill(0, 'M49 0C40 14 37 28 37 44V74H49Z', 'M51 0C60 14 63 28 63 44V74H51Z'), cut(box(41, 48, 1.8, 26), box(45, 48, 1.8, 26), box(53.2, 48, 1.8, 26), box(57.2, 48, 1.8, 26), circle(50, 33, 7)), fill(1, circle(50, 33, 5)),
    fill(1, half(polygon([[34, 48], [28, 56], [28, 84], [34, 78]]))), fill(0, half(polygon([[25, 60], [19, 68], [19, 92], [25, 86]]))),
    fill(0, box(49, 77, 2, 23)), fill(1, half(box(44, 77, 2.2, 17))), fill(0, half(box(39, 77, 2.2, 11))),
  ],
  // Three rows of fans, one resting on the next.
  'mark.deco': [[50, 34], [33.4, 60], [66.6, 60], [16.8, 86], [50, 86], [83.2, 86]].flatMap(([x, y]) => [15.6, 11.4, 7.2, 3].map((r, i): Part => (
    fill(i % 2, i === 3 ? `M${x! - r} ${y}A${r} ${r} 0 0 1 ${x! + r} ${y}Z` : `M${x! - r} ${y}A${r} ${r} 0 0 1 ${x! + r} ${y}H${x! + r - 2.8}A${r - 2.8} ${r - 2.8} 0 0 0 ${x! - r + 2.8} ${y}Z`)))),
};
