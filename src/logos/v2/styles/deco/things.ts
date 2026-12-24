import { circle } from '../../../geometry';
import { blob, box, curve, cut, cutLine, fill, fine, oval, polygon, times, type Drawing, type Part } from '../../pen';
import { half, line, ray, wedge } from './ruler';

const bottle: Drawing = [
  ...[-48, -32, -16, 16, 32, 48].map((a) => fine(line(1.3, ray(50, 24, 12, Math.abs(a) === 32 ? 30 : 24, a - 90)))),
  fill(0, polygon([[45, 2], [55, 2], [55, 8], [45, 8]]), blob('45.6,10! 54.4,10! 54.4,30 63,42 65,52! 65,96! 35,96! 35,52! 37,42 45.6,30', 0.3)),
  cutLine(1.6, half('M46.6 34V54'), half('M42.4 42V54'), half('M38.6 48V54')), cut(box(33, 56, 34, 28)), fill(1, box(35, 58, 30, 24)), fill(0, ...[12, 8.4, 4.8].map((r) => `M${50 - r} 78A${r} ${r} 0 0 1 ${50 + r} 78H${50 + r - 1.7}A${r - 1.7} ${r - 1.7} 0 0 0 ${50 - r + 1.7} 78Z`)), cut(box(39, 88, 22, 1.7)),
  fill(0, half(blob('72,46! 97,46! 96,62 85.6,69! 83.4,69! 73,62', 0.3)), half(polygon([[83.6, 68], [85.4, 68], [85.4, 91], [94, 93.4], [94, 96], [75, 96], [75, 93.4], [83.6, 91]]))), cut(half(polygon([[73.8, 48], [95.2, 48], [95, 54], [74, 54]]))), cutLine(1.4, half(curve('74,55.4! 84,56 95,55.4!'))), fill(1, half(blob('75.6,56! 93.4,56! 91.6,62 84.6,66 77.4,62', 0.3))),
];

const factory: Drawing = [
  ...[[53, 8], [58.4, 14], [63.8, 20]].map(([x, y], k): Part => fill(k % 2, half(`M${x} 27C${x} ${y! + 6} ${x! + 6} ${y} ${x! + 16} ${y}L${98 - k * 6} ${y}L${95 - k * 6} ${y! + 3.2}L${x! + 16} ${y! + 3.2}C${x! + 8} ${y! + 3.2} ${x! + 3.2} ${y! + 8} ${x! + 3.2} 27Z`))),
  fill(0, polygon([[42, 30], [58, 30], [60, 70], [40, 70]]), half(polygon([[70, 38], [81, 38], [83, 70], [68, 70]]))), cut(box(40, 34, 20, 1.8), box(40, 38, 20, 1.8), half(polygon([[66, 42], [84, 42], [84, 43.8], [66, 43.8]])), ...[45.6, 49.2, 52.8].map((x) => box(x, 43, 1.6, 24)), half(polygon([[74.8, 47], [76.4, 47], [76.4, 66], [74.8, 66]]))),
  cut(box(0, 56, 100, 1.8)), fill(0, 'M28 58H72V66H92V94H8V66H28Z'), cut(...times(3, (i) => box(13 + i * 8, 71, 5.6, 17)), ...times(3, (i) => box(65.4 + i * 8, 71, 5.6, 17))), fill(1, ...times(3, (i) => box(14.2 + i * 8, 72.2, 3.2, 14.6)), ...times(3, (i) => box(66.6 + i * 8, 72.2, 3.2, 14.6))),
  cut('M39 94V78H42V73H46V69H54V73H58V78H61V94Z'), fill(1, 'M41.4 94V80.4H44.4V75.4H48.4V71.4H49.2V94Z', 'M50.8 94V71.4H51.6V75.4H55.6V80.4H58.6V94Z'), cutLine(1.4, 'M34 62H66'),
  fill(0, box(2, 96, 96, 2.6)),
];

const towers: Drawing = [
  ...[-54, -40, -26, 26, 40, 54].map((a) => fine(line(1.3, ray(50, 40, 32, Math.abs(a) === 40 ? 52 : 44, a - 90)))),
  fill(0, polygon([[50, -3], [51.6, 14], [48.4, 14]]), 'M45 14H55V22H59V34H63V94H37V34H41V22H45Z'), cut(...[46, 50, 54].map((x) => box(x - 0.8, 25, 1.6, 64)), ...[41.6, 58.4].map((x) => box(x - 0.8, 38, 1.6, 51)), box(49.2, 16.4, 1.6, 5)),
  fill(1, half(polygon([[66, 48], [70, 48], [70, 42], [76, 42], [76, 48], [80, 48], [80, 94], [66, 94]]))), cut(half(polygon([[69.4, 53], [71, 53], [71, 89], [69.4, 89]])), half(polygon([[75, 53], [76.6, 53], [76.6, 89], [75, 89]]))),
  fill(0, half(polygon([[83, 66], [88, 66], [88, 61], [93, 61], [93, 66], [96, 66], [96, 94], [83, 94]]))), cut(half(polygon([[86.6, 70], [88, 70], [88, 89], [86.6, 89]])), half(polygon([[91, 70], [92.4, 70], [92.4, 89], [91, 89]]))),
  fill(0, box(0, 96, 100, 2.6)),
];

const bridge: Drawing = [
  fill(1, 'M34 63A16 16 0 0 1 66 63Z'), fine(fill(1, ...times(7, (i) => wedge(50, 63, 19, i % 2 === 0 ? 33 : 28, -159 + i * 23, 3)))),
  line(2.2, 'M24 16C30 44 40 57 50 57C60 57 70 44 76 16', half('M24 16C20 38 12 54 0 61')), fine(line(1.3, ...[32, 38, 44, 50].map((x) => half(`M${x} ${[40, 50, 55.4, 57][(x - 32) / 6]}L${x} 64`)), half('M16 46L16 64'), half('M8 56L8 64'))),
  cut(box(17.6, 8, 12.8, 84), box(69.6, 8, 12.8, 84)), fill(0, ...[24, 76].map((x) => `M${x - 2} 6H${x + 2}V11H${x + 4.6}V44H${x + 6}V88H${x - 6}V44H${x - 4.6}V11H${x - 2}Z`)), cut(...[24, 76].flatMap((x) => [box(x - 1.7, 16, 3.4, 12), box(x - 1.7, 32, 3.4, 12), box(x - 2.4, 48, 4.8, 13), box(x - 2.4, 74, 4.8, 14)])),
  cut(box(0, 62.6, 100, 8)), fill(0, box(0, 64.4, 100, 4.4)), fill(0, half(polygon([[14, 88], [34, 88], [36, 91], [12, 91]]))),
  fill(1, box(34, 77, 32, 2.6), box(38, 83.4, 24, 2.6), half(polygon([[0, 77], [14, 77], [14, 79.6], [0, 79.6]]))), fill(0, box(4, 95, 92, 2.4)),
];

const lighthouse: Drawing = [
  ...[-24, -12, 0, 12, 24].map((a, i): Part => fill(i % 2, half(wedge(50, 19, 14, [44, 49, 46, 49, 44][i]!, a, 5.4)))),
  fill(0, 'M50 -2L52 5H56V9H44V5H48Z', 'M40 28H60V32H57.4L62 78H38L42.6 32H40Z'), line(2, 'M43 11V28', 'M57 11V28'), fill(1, polygon([[50, 11.4], [54, 19], [50, 26.6], [46, 19]])),
  cut(polygon([[46, 36], [47.6, 36], [45.8, 74], [44, 74]]), polygon([[52.4, 36], [54, 36], [56, 74], [54.2, 74]]), box(49.2, 36, 1.6, 26)), cut('M46.6 78V69A3.4 3.4 0 0 1 53.4 69V78Z'),
  fill(0, 'M32 80H68V85H74V90H26V85H32Z'),
  fill(1, box(14, 92.6, 72, 2.6)), fill(0, box(4, 97.4, 92, 2.4)),
];

const airplane: Drawing = [
  ...times(4, (i): Part => { const x = 58 + i * 10.6; const y = (v: number) => 34 + (v - 55) * 0.42; return fill(i % 2, half(polygon([[x, y(x)], [x + 8.8, y(x + 8.8)], [x + 8.8, 54 + (x + 8.8 - 55) * 0.22], [x, 54 + (x - 55) * 0.22]]))); }),
  cut(half(polygon([[69, 30], [77, 30], [77, 62], [69, 62]]))), fill(0, half(blob('73,30! 75.6,35 75.6,58! 73,63! 70.4,58! 70.4,35', 0.3))), fill(0, half(polygon([[66, 31.4], [80, 31.4], [80, 33], [66, 33]]))),
  fill(0, blob('50,0 55,9 56,24 55.4,60 52,88! 48,88! 44.6,60 44,24 45,9', 0.34)), cut(polygon([[46.4, 13], [49.2, 11], [49.2, 17.4], [46, 18.4]]), polygon([[53.6, 13], [50.8, 11], [50.8, 17.4], [54, 18.4]])), cutLine(1.5, 'M50 24V84', half('M47 26L47 60')),
  fill(1, half(polygon([[54.6, 74], [70, 83], [70, 88], [53.6, 85]]))), fill(0, polygon([[48.6, 90], [51.4, 90], [50, 99]])),
  ...[62, 67.6, 78.6, 84.2].map((x, i) => fine(line(1.3, half(`M${x} ${66 - i}L${x} ${[78, 76, 88, 80][i]}`)))),
];

const gem: Drawing = [
  ...times(9, (i) => fine(fill(0, wedge(50, 46, 34, i % 2 === 0 ? 52 : 44, -150 + i * 15, 2)))),
  fill(0, half(polygon([[28, 22], [8, 38], [28.6, 38]])), half(polygon([[31, 22], [48.4, 22], [40, 31]])), half(polygon([[31.6, 38], [40, 33.6], [49, 38]]))), fill(1, half(polygon([[29.6, 24], [38, 32.4], [30.4, 36.6]])), polygon([[50, 24], [58, 32.4], [50, 36.6], [42, 32.4]])),
  fill(1, half(polygon([[8, 41], [28.6, 41], [44, 87]]))), fill(0, half(polygon([[31.4, 41], [48.9, 41], [48.9, 91]]))), cutLine(1.5, half('M40 41L49 78')),
];

const balance: Drawing = [
  fill(0, box(48.5, 18, 3, 64), 'M42 82H58V86H64V90H70V94H30V90H36V86H42Z'), fill(1, polygon([[50, 2], [54, 9], [50, 16], [46, 9]])), fill(0, circle(50, 25, 5.4)), cut(circle(50, 25, 2.4)),
  fill(0, half(blob('44,23! 32,20 20,22 12,28! 14,30.4! 22,26 33,24.6 44,27.4!', 0.34))), fill(0, half(oval(13, 28.4, 3))), line(1.4, half('M13 30L1.6 60'), half('M13 30L24.4 60'), half('M13 30L13 60')),
  fill(0, half(polygon([[0, 60], [26, 60], [26, 62.8], [0, 62.8]]))), ...[11, 7.6, 4.2].map((r, i): Part => fill((i + 1) % 2, `M${13 - r} 64.6A${r} ${r} 0 0 0 ${13 + r} 64.6Z`, `M${87 - r} 64.6A${r} ${r} 0 0 0 ${87 + r} 64.6Z`)),
  fine(fill(1, ...[-60, -36, 36, 60].map((a) => wedge(50, 82, 8, 24, a - 90, 7)))), fill(0, box(22, 96, 56, 2.4)),
];

const lid = (x: number) => 50 - 25 * (1 - ((x - 50) / 48) ** 2) ** 0.9;
const eye: Drawing = [
  ...times(9, (i): Part => { const x = 14 + i * 9; const a = Math.atan2(lid(x) - 96, x - 50); const y = lid(x) - 4; const long = i % 2 === 0 ? 17 : 12; const [c, s] = [Math.cos(a), Math.sin(a)]; return fill(i % 2 === 0 ? 0 : 1, polygon([[x - s * -1, y + c * -1], [x + c * long - s * -1.9, y + s * long + c * -1.9], [x + c * long - s * 1.9, y + s * long + c * 1.9], [x - s, y + c]])); }),
  ...times(7, (i): Part => { const x = 23 + i * 9; const y = 100 - lid(x) + 4; const a = Math.atan2(y - 4, x - 50); const long = i % 2 === 0 ? 7 : 11; const [c, s] = [Math.cos(a), Math.sin(a)]; return fine(line(1.5, `M${x} ${y}L${(x + c * long).toFixed(1)} ${(y + s * long).toFixed(1)}`)); }),
  line(3, 'M2 50C20 18 80 18 98 50C80 82 20 82 2 50Z'), fine(line(1.4, 'M9.4 50C24 25 76 25 90.6 50C76 75 24 75 9.4 50Z')),
  cut(circle(50, 50, 20.6)), line(2, circle(50, 50, 18.6)), fill(1, circle(50, 50, 15.4)), cut(...times(12, (i) => wedge(50, 50, 8, 16, i * 30, 4.6)), circle(50, 50, 8.4)), fill(0, circle(50, 50, 6)), cut(circle(52, 48, 1.8)),
];

export const DECO_THINGS: Record<string, Drawing> = {
  'bottle.deco': bottle, 'factory.deco': factory, 'towers.deco': towers, 'bridge.deco': bridge, 'lighthouse.deco': lighthouse, 'airplane.deco': airplane, 'gem.deco': gem, 'balance.deco': balance, 'eye.deco': eye,
};
