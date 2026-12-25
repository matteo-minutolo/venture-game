import { circle, rect } from '../../../geometry';
import { blob, box, curve, cut, cutLine, fill, fine, oval, place, polar, polygon, polyline, shade, stroke, times, type Drawing, type Part, type Point } from '../../pen';

const on = (shape: string, part: Part): Part => ({ ...part, inside: shape });

const claw = blob('-24,-38! -13,-38! -9,-35! 4,-36! 14,-35 25,-28 30,-17! 20,-23 9,-23! 5,-19! -5,-19! -9,-23! -13,-20! -24,-20!', 0.3);
const shaft = blob('-4,-20! 4,-20! 4.4,10 6,30 5,52! -5,52! -6,30 -4.4,10', 0.3);
const tilt = (d: string) => place(d, 44, 47, 1.02, 38);
const hammer: Drawing = [
  fill(0, tilt(shaft)), on(tilt(shaft), fill(1, tilt(box(0, -30, 20, 90)))), cutLine(1.8, tilt('M-8 24L8 24'), tilt('M-8 28L8 28')), on(tilt(shaft), fill(2, tilt(box(-9, 29, 18, 26)))), on(tilt(shaft), shade(-0.28, fill(2, tilt(box(0.6, 29, 18, 26))))),
  cutLine(3, tilt(claw)), fill(3, tilt(claw)), on(tilt(claw), shade(0.3, fill(3, tilt(box(-30, -40, 80, 7.6))))), cutLine(2, tilt('M-13 -42V-16')),
];

// Drawn upright, jaws at the top, then leant over.
const lean = (d: string) => place(d, 50, 51, 1.04, 40);
const head = blob('-8,-8! -15,-13 -19,-22! -19,-25! 5,-25! 5,-48! 13,-49 21,-41 22,-29 16,-15 8,-8!', 0.3);
const jaw = blob('-5,-28! -5,-48! -12,-47 -19,-39 -20,-28!', 0.3);
const grip = blob('-7,-12! 7,-12! 6,8 7.4,34 6,48 0,51 -6,48 -7.4,34 -6,8', 0.3);
const wrench: Drawing = [
  fill(0, lean(grip)), on(lean(grip), fill(1, lean(box(0.6, -20, 20, 80)))), on(lean(grip), fill(2, lean(box(-10, 12, 20, 50)))), on(lean(grip), shade(-0.28, fill(2, lean(box(0.6, 12, 20, 50))))),
  cutLine(2, lean('M-10 12L10 12')), fine(cut(lean(oval(0, 43, 2.3, 2.3)))),
  fill(0, lean(head), lean(jaw)), on(lean(head), fill(1, lean(blob('13,-54! 14,-36 9,-22 1,-12 1,-4! 30,-4! 30,-54!')))),
  cut(lean(box(-14, -22, 13, 8.6))), fill(3, lean(box(-12.6, -20.8, 10.2, 6.2))), fine(cutLine(1.1, ...[-10, -7.4, -4.8].map((x) => lean(`M${x + 0.8} -22L${x - 0.8} -13`)))),
];

const smoke = (x: number, y: number, s: number) => place(blob('0,0! -7,-5 -5,-13 2,-14 4,-22 14,-24 20,-18 29,-20 35,-13 31,-6 22,-6 18,-1 10,-4 6,2'), x, y, s);
const teeth = polygon([[4, 88], [4, 57], [22, 45], [22, 57], [40, 45], [40, 57], [58, 45], [58, 88]]);
const factory: Drawing = [
  fill(0, smoke(68, 17, 0.86)), fill(1, smoke(84, 32, 0.46)),
  fill(2, polygon([[64, 20], [73, 20], [75, 60], [62, 60]])), shade(-0.28, fill(2, polygon([[69, 20], [73, 20], [75, 60], [69, 60]]))), fill(2, polygon([[81, 35], [88, 35], [90, 60], [79, 60]])), shade(-0.28, fill(2, polygon([[85, 35], [88, 35], [90, 60], [85, 60]]))),
  cut(box(60, 25, 18, 2.4), box(76, 40, 18, 2.2)), fill(1, box(58, 58, 38, 30)), fill(3, box(56, 53, 41, 5)),
  fill(0, teeth), ...[4, 22, 40].map((x) => fill(3, polygon([[x, 57], [x + 18, 45], [x + 18, 51], [x, 63]]))), cutLine(1.4, ...[4, 22, 40].map((x) => `M${x} 63.6L${x + 18} 51.6`)), cutLine(2, 'M58 40V90'),
  cut(...[9, 25, 41].map((x) => rect(x, 66, 12, 7, 0.6))), fine(fill(1, ...[9, 25, 41].map((x) => box(x + 5.3, 66, 1.4, 7)))),
  fill(2, 'M23 88V80A8 8 0 0 1 39 80V88Z'), cut(box(30.3, 71, 1.5, 17)), cut(...[64, 74.6, 85].map((x) => box(x, 65, 6, 8)), ...[64, 74.6, 85].map((x) => box(x, 77, 6, 6))),
  fill(3, box(0, 90, 100, 4)),
];

const sunRay = (a: number, r: number, w: number) => polygon([polar(50, 50, 28, a - w), polar(50, 50, r, a), polar(50, 50, 28, a + w)] as Point[]);
const wavyRay = (a: number) => place(blob('-4.4,-27! -7,-34 -1,-40 1,-49! 6,-42 2.6,-35 4.4,-27!', 0.36), 50, 50, 1, a);
const sun: Drawing = [
  fill(2, ...times(8, (i) => sunRay(i * 45 - 90, 50, 9.4))), on(times(8, (i) => sunRay(i * 45 - 90, 50, 9.4)).join(''), shade(-0.28, fill(2, ...times(8, (i) => polygon([[50, 50], polar(50, 50, 52, i * 45 - 90), polar(50, 50, 52, i * 45 - 78)] as Point[]))))),
  fill(1, ...times(8, (i) => wavyRay(i * 45 + 22.5))),
  cut(circle(50, 50, 27.4)), fill(0, circle(50, 50, 25)), on(circle(50, 50, 25), fill(1, blob('52,20! 56,30 53,38 57,51! 52,56! 54,64 51,80! 90,80! 90,20!'))),
  cutLine(2.2, curve('35,43 40,46.6 45,43'), curve('58,43 63,46.6 68,43')), cutLine(1.9, curve('33,37.6 39,35 46,37.4!'), curve('57,37.4! 62,35 68,37.6')),
  cutLine(2.4, curve('40,59 45,63.6 50,64.4 55,63.6 60,59')), fine(cutLine(1.7, curve('52,38 57,51 51,55'))), fill(2, oval(36.4, 53, 3.6, 2.6), oval(65, 53, 3.6, 2.6)),
];

const outerFlame = blob('48,2! 62,14 66,27 65,34! 72,31 75,23! 86,40 85,60 74,75 50,80 27,75 15,60 17,43 27,30! 28,39 33,43! 34,26 45,16');
const innerFlame = blob('52,33! 62,46 69,58 64,71 50,77 37,72 32,60 38,50! 41,55 45,56! 45,44');
const log = (turn: number) => place(box(-43, -6, 86, 12), 50, 86, 1, turn);
const flame: Drawing = [
  fill(2, outerFlame), on(outerFlame, shade(-0.28, fill(2, blob('58,0! 60,20 70,40 78,52 70,80! 95,80! 95,0!')))), cutLine(1.6, innerFlame), fill(0, innerFlame), on(innerFlame, fill(1, blob('54,30! 56,48 61,60 54,80! 80,80! 80,30!'))),
  cutLine(3, log(13)), shade(-0.28, fill(1, log(13))), cutLine(2.6, log(-13)), fill(1, log(-13)),
  ...[[7.6, 95.8, -13], [92.4, 95.8, 13]].flatMap(([x, y, t]) => [cutLine(1.4, place(oval(0, 0, 3.8, 6), x!, y!, 1, t)), fill(0, place(oval(0, 0, 3.8, 6), x!, y!, 1, t))]), fine(cutLine(1.4, place('M-28 -1.6L-6 -1.6M2 2L24 2', 50, 86, 1, -13))),
];

const crenels = (x: number, y: number, w: number, count: number, h = 5) => box(x, y + h, w, h) + times(count, (i) => { const t = w / (count * 2 - 1); return box(x + i * 2 * t, y, t, h + 0.2); }).join('');
const pennant = (x: number, y: number, turned = 1): Part[] => [stroke(1, 1.6, `M${x} ${y}V${y - 16}`), fill(2, polygon([[x, y - 16], [x + 13 * turned, y - 12], [x, y - 7.6]]))];
const castle: Drawing = [
  ...pennant(50, 25), ...pennant(15, 38), ...pennant(85, 38, -1),
  fill(0, box(36, 34, 28, 40), crenels(33, 24, 34, 4)), fill(1, box(52, 34, 12, 40), box(52, 29, 15, 5), ...[52.4, 62.2].map((x) => box(x, 24, 4.8, 5.4))),
  cutLine(2.6, crenels(24, 55, 52, 6) + box(24, 62, 52, 32)), fill(0, crenels(24, 55, 52, 6), box(24, 62, 52, 32)),
  cut(box(4, 46, 22.4, 48), box(73.6, 46, 22.4, 48)), fill(0, box(6, 46, 18, 48), crenels(3, 37, 24, 3), box(76, 46, 18, 48), crenels(73, 37, 24, 3)), fill(1, box(16, 46, 8, 48), box(16, 42, 11, 5), box(22.2, 37, 4.8, 5.4), box(86, 46, 8, 48), box(86, 42, 11, 5), box(92.2, 37, 4.8, 5.4)),
  cut('M38 94V80A12 12 0 0 1 62 80V94Z'), fill(3, 'M40.4 94V80A9.6 9.6 0 0 1 59.6 80V94Z'), cutLine(1.3, 'M45 70V94', 'M50 68V94', 'M55 70V94', 'M40 78H60', 'M40 86H60'),
  cut(...[[14, 54], [86, 54], [50, 40]].map(([x, y]) => `M${x! - 2} ${y! + 8}V${y! + 2}A2 2 0 0 1 ${x! + 2} ${y! + 2}V${y! + 8}Z`)), fine(cut(...([[9, 70, 6], [16, 78, 6], [10, 86, 6], [30, 70, 6], [66, 74, 6], [79, 72, 6], [84, 82, 6], [40, 48, 5]] as const).map(([x, y, w]) => box(x, y, w, 1.5)))),
  fill(3, box(0, 95, 100, 4)),
];

const tower = polygon([[41, 32], [59, 32], [66, 86], [34, 86]]);
const lighthouse: Drawing = [
  fill(1, polygon([[38, 21], [38, 26], [2, 36], [2, 9]]), polygon([[62, 21], [62, 26], [98, 36], [98, 9]])),
  fill(0, tower), on(tower, fill(2, polygon([[30, 48], [70, 41], [70, 53], [30, 60]]), polygon([[30, 73], [70, 65], [70, 78], [30, 86]]))), { ...cut(polygon([[52, 30], [59, 30], [70, 90], [54, 90]])), cut: false, c: 1, inside: tower }, on(tower, shade(-0.28, fill(2, ...[[[52, 44.2], [70, 41], [70, 53], [53, 56]], [[53.6, 68.6], [70, 65], [70, 78], [54.4, 81]]].map((p) => polygon(p as unknown as Point[]))))),
  fill(3, rect(35, 28.6, 30, 4.4, 1), blob('40,13! 50,3! 60,13!', 0.2), circle(50, 3, 2.2)), fill(0, box(42, 15, 16, 12)), fill(1, box(50, 15, 8, 12)), cutLine(1.4, 'M46 14V28', 'M54 14V28'),
  cut('M46.6 40V36A3 3 0 0 1 51 36V40Z', 'M46 67V62A3 3 0 0 1 51 62V67Z'),
  cutLine(2.6, blob('14,97! 18,87! 30,88! 36,81! 47,84! 58,80! 68,86! 80,85! 88,97!', 0.1)), fill(3, polygon([[12, 97], [18, 87], [30, 88], [36, 81], [47, 84], [58, 80], [68, 86], [80, 85], [90, 97]])), fine(cutLine(1.5, polyline([[36, 81], [40, 90], [34, 97]]), polyline([[58, 80], [60, 89], [68, 97]]))),
];

const sailboat: Drawing = [
  fill(1, box(49.4, 4, 2.8, 70)), fill(2, polygon([[52, 3], [66, 7], [52, 11]])),
  fill(0, blob('47,14! 40,42 14,66! 47,66!', 0.3)), fill(1, blob('47,14! 45,42 34,66! 47,66!', 0.3)), fill(0, blob('55,18! 74,36 84,66! 55,66!', 0.34)), fill(1, blob('62,25! 78,42 84,66! 70,66! 70,44', 0.34)),
  fine(cutLine(1.4, 'M36 45H48', 'M54 50H80')),
  fill(2, blob('6,71! 94,71! 88,80 80,90! 20,90! 11,82', 0.3)), { ...shade(-0.28, fill(2, box(0, 80, 100, 20))), inside: blob('6,71! 94,71! 88,80 80,90! 20,90! 11,82', 0.3) }, cut(...[28, 42, 56, 70].map((x) => circle(x, 76, 1.7))),
  cutLine(3, curve('0,90 8,85 17,90 26,95 35,90 44,85 53,90 62,95 71,90 80,85 90,90 100,94')), cut(blob('0,92! 8,87 17,92 26,97 35,92 44,87 53,92 62,97 71,92 80,87 90,92 100,96! 100,110! 0,110!')),
  stroke(3, 4.2, curve('3,92 9,88.6 17,92 26,97 35,92 44,87 53,92 62,97 71,92 80,87 90,92 97,95.4')),
];

const fuselage = blob('15,43! 24,38 44,37 60,41 86,46! 93,49 92,53 84,56! 60,62 36,64 20,61! 14,55', 0.32);
const airplane: Drawing = [
  fill(2, blob('80,47! 84,28 92,25 97,30 94,50!')), shade(-0.28, fill(2, blob('90,49! 94,40 97,30 94,50!'))),
  stroke(1, 2, 'M30 24L26 64', 'M48 24L44 64', 'M30 64L34 80', 'M46 64L36 80'), stroke(3, 2.4, 'M10 28C6 38 6 62 10 74'), 
  cutLine(2.4, fuselage), fill(0, fuselage), on(fuselage, fill(1, blob('10,52! 40,55 66,52 96,49! 96,72! 10,72!'))), cutLine(1.8, 'M23 36V64'), fill(3, blob('16,46! 8,49! 8,53! 16,55!', 0.2)),
  cut(blob('51,36! 55,41 63,42 66,40! 62,34!')), fill(3, circle(59, 33.6, 5)), fill(2, polygon([[62, 33], [76, 29], [74, 34], [78, 37], [62, 37]])),
  cutLine(2.4, rect(17, 18, 42, 6.4, 3.2), rect(14, 60, 42, 6.4, 3.2)), fill(2, rect(17, 18, 42, 6.4, 3.2), rect(14, 60, 42, 6.4, 3.2)), shade(-0.28, fill(2, rect(42, 18, 17, 6.4, 3.2), rect(39, 60, 17, 6.4, 3.2))),
  cutLine(2, circle(35, 81, 7)), fill(3, circle(35, 81, 7)), cut(circle(35, 81, 2.6)), fill(2, blob('84,51! 98,51! 97,55 84,55!', 0.2)),
  fine(fill(1, rect(62, 73, 26, 2.4, 1.2), rect(72, 79, 16, 2.4, 1.2))),
];

const wheel = (x: number, y: number, r: number): Part[] => [cut(circle(x, y, r + 2)), fill(3, circle(x, y, r)), cut(circle(x, y, r * 0.64)), fill(0, circle(x, y, r * 0.5)), fine(fill(1, circle(x, y, r * 0.2)))];
const body = blob('2,66! 3,56 10,51 27,48! 34,35 42,30 56,29 68,33 77,47! 90,49 97,55 98,66! 96,71! 4,71!', 0.3);
const car: Drawing = [
  fill(2, body), on(body, shade(-0.28, fill(2, box(0, 62, 100, 20)))), on(body, fill(0, blob('24,48! 34,33 42,28 56,27 70,32 79,48!', 0.3))),
  cut(blob('32,47! 38,37 43,34.6 50,34.4! 50,47!', 0.3), blob('53,34.4! 61,35 66,38 71,47! 53,47!', 0.3)), fine(fill(1, polygon([[41, 47], [46, 34.8], [48, 34.8], [43, 47]]))),
  fill(1, blob('4,60! 40,57.6 70,57.4 97,59! 97,61.4! 70,60.4 40,60.6 4,62.6!', 0.3)), cutLine(1.4, curve('51.4,48 52,58 51,70')), fine(cutLine(1.6, 'M55 52H60')),
  fill(0, circle(7, 56.6, 3.6)), cutLine(1.2, circle(7, 56.6, 3.6)), fill(1, rect(0, 67, 19, 5, 2.4), rect(82, 67, 18, 5, 2.4)), ...wheel(25, 71, 10.6), ...wheel(76, 71, 10.6),
];

const cab = blob('4,72! 4,58 9,53 24,51! 28,38 33,34 46,34! 46,72!', 0.3);
const truck: Drawing = [
  fill(0, rect(48, 22, 50, 50, 3)), fill(1, box(48, 64, 50, 8)), fill(1, box(48, 22, 50, 4)), fine(cutLine(1.4, 'M54 30V60', 'M92 30V60', 'M54 30H92', 'M54 60H92')),
  fill(2, cab), on(cab, shade(-0.28, fill(2, box(0, 63, 50, 12)))), cut(blob('29,50! 32,41 35,38.6 42,38.6! 42,50!', 0.3)), cutLine(1.5, 'M27 52V72', 'M36 55H41'), fine(cutLine(1.5, 'M10 58H22', 'M10 61.6H22')),
  fill(0, circle(6, 58, 3.8)), cutLine(1.3, circle(6, 58, 3.8)), fill(1, rect(0, 69, 20, 5, 2.4)),
  fill(2, 'M73 53.4C66 48 62.4 44.6 62.4 40.6C62.4 34.6 70 33.4 73 38.6C76 33.4 83.6 34.6 83.6 40.6C83.6 44.6 80 48 73 53.4Z'),
  ...wheel(24, 74, 10.4), ...wheel(78, 74, 10.4),
];

const tyre = (x: number): Part[] => [stroke(0, 4, circle(x, 68, 19)), fine(stroke(1, 1.1, ...times(6, (i) => { const [a, b] = [polar(x, 68, 17, i * 30 + 15), polar(x, 68, 17, i * 30 + 195)]; return polyline([a, b]); }))), fill(1, circle(x, 68, 3.4))];
const bicycle: Drawing = [
  ...tyre(22), ...tyre(78), stroke(3, 3, 'M3 60A21.6 21.6 0 0 1 30 47', 'M70 47.6A21.6 21.6 0 0 1 97 60'),
  cutLine(6.8, 'M22 68L37 40L67 36L48 68Z', 'M34 33L48 68'), stroke(2, 4.2, 'M22 68L37 40L67 36L48 68Z', 'M34 33L48 68', 'M65 26L78 68'),
  cut(circle(48, 68, 8)), fill(1, circle(48, 68, 6.2)), cut(circle(48, 68, 2.6)), stroke(1, 2.6, 'M48 68L55 80'), fill(1, rect(50, 79, 11, 3.6, 1.6)),
  fill(3, blob('22,29! 32,27 43,29 45,32 38,34 28,36 22,33')), stroke(1, 3.2, curve('65,28 63.4,21 58,18 52,20.6'), 'M66 31H76'), stroke(3, 5, 'M52 20.6L49 22.8'),
  cutLine(2, polygon([[72, 26], [93, 26], [90, 41], [75, 41]])), fill(0, polygon([[72, 26], [93, 26], [90, 41], [75, 41]])), fine(cutLine(1.2, 'M72 31H94', 'M73 36H92', 'M78 26L80 41', 'M83 26V41', 'M88 26L86 41')),
];

export const VINTAGE_THINGS: Record<string, Drawing> = {
  'hammer.vintage': hammer, 'wrench.vintage': wrench, 'factory.vintage': factory, 'sun.vintage': sun, 'flame.vintage': flame, 'castle.vintage': castle,
  'lighthouse.vintage': lighthouse, 'sailboat.vintage': sailboat, 'airplane.vintage': airplane, 'car.vintage': car, 'truck.vintage': truck, 'bicycle.vintage': bicycle,
};
