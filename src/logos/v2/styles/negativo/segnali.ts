/** Medicine, energy and signals. */
import { blob, curve, cut, cutLine, fill, oval, place, polar, times, type Drawing } from '../../pen';
import { both, circle, gon, line, rect } from './kit';

const LEAF = blob('0,2! 8,-6 8,-18 0,-28! -8,-18 -8,-6', 0.35);
/** A blade of a wind turbine from its hub. */
const BLADE = blob('-1.6,0! -4.4,-7 -3.4,-16 0,-39! 2.4,-16 2,-6 1.6,0!', 0.3);

export const SEGNALI: Record<string, Drawing> = {
  // The tubes go round a heart.
  'stethoscope.negativo': [
    fill(0, blob('46,86! 30,74 9,56 2,36 8,17 24,8 40,12 50,21! 60,12 76,8 92,17 98,36 91,56 70,74 54,86', 0.35)),
    cut(blob('50,74! 32,59 18,46 14,34 18,24 28,19 40,24 50,37! 60,24 72,19 82,24 86,34 82,46 68,59', 0.35)),
    cut(gon(41, 0, 59, 0, 59, 18, 50, 27, 41, 18)),
    line(0, 7, curve('33,14 33,7 40,3')), line(0, 7, curve('67,14 67,7 60,3')),
    line(0, 8, curve('50,82 50,92 58,97 68,95 74,88')), cut(circle(76, 79, 15)), fill(1, circle(76, 79, 12)), cut(circle(76, 79, 5)),
  ],
  // Half medicine, half plant.
  'capsule.negativo': (() => {
    const turned = (d: string) => place(d, 50, 50, 1, 45);
    return [
      fill(0, turned(blob('-23,-3! -23,-32 -16,-48 0,-55 16,-48 23,-32 23,-3!', 0.36))), fill(1, turned(blob('-23,3! 23,3! 23,32 16,48 0,55 -16,48 -23,32', 0.36))),
      cut(turned(place(LEAF, 0, 8, 1.26, 180))), line(1, 2.8, turned('M0 10L0 52')), line(1, 2.4, turned('M0 34L7 26'), turned('M0 34L-7 26'), turned('M0 25L6 18'), turned('M0 25L-6 18')),
      cut(turned(oval(-11, -28, 3.2, 10))),
    ];
  })(),
  // The sun and the wind, at work together.
  'turbine.negativo': [
    fill(0, circle(50, 50, 49)),
    cut(gon(48, 46, 52, 46, 54.5, 102, 45.5, 102)), cut(...times(3, (i) => place(BLADE, 50, 42, 0.98, i * 120 + 12))), cut(circle(50, 42, 5.4)), fill(1, circle(50, 42, 2.4)),
    cut(blob('-2,84! 16,74 34,78 48,88 62,80 82,76 102,84! 102,88! 82,81 64,85 48,93 33,83 16,79 -2,89!', 0.34)),
  ],
  // The cells give back the sun that is in them.
  'solarPanel.negativo': [
    fill(0, gon(18, 6, 82, 6, 99, 76, 1, 76)), fill(1, gon(46, 80, 54, 80, 54, 88, 70, 91, 70, 96, 30, 96, 30, 91, 46, 88)),
    { ...cutLine(2.8, 'M10 29H90', 'M4 53H96', 'M34 5L25 77', 'M66 5L75 77', 'M50 5V77') }, fill(0, oval(50, 41, 26, 24)),
    cut(oval(50, 41, 11.6, 10.8)), { ...cutLine(4.2, ...times(12, (i) => { const [a, b] = polar(0, 0, 1, i * 30); return `M${50 + a * 16} ${41 + b * 15}L${50 + a * 21.6} ${41 + b * 20}`; })) },
  ],
  // The arm already has the whole works in its grip.
  'robotArm.negativo': [
    fill(0, 'M2 98V40L26 24V40L50 24V40L74 24V40L98 24V98Z', rect(80, 2, 12, 40)),
    cut(rect(18, 84, 28, 7, 2), 'M25 84L28 74H36L39 84Z'), cutLine(8, 'M32 74L36 53L62 47'), cut(circle(32, 74, 6.4), circle(36, 52, 6.4), circle(62, 47, 5.6)),
    cutLine(4.6, 'M62 47L70 56'), cutLine(4, 'M70 56L62 63L64 71M70 56L79 60L79 69'),
    fill(1, circle(32, 74, 2.4), circle(36, 52, 2.4)),
  ],
  // The curtain parts, and the show can start.
  'playBars.negativo': [
    fill(1, blob('6,16! 94,16! 93,50 97,86! 86,89 74,86 62,89 50,86 38,89 26,86 14,89 3,86! 7,50', 0.3)), cutLine(2.2, ...both(curve('16,20! 17,54 14,92')), ...both(curve('27,20! 28,54 26,92')), ...both(curve('38.6,20! 39,54 38,92')), 'M50 20V92'),
    cut(blob('32,38! 36,35.6! 73,56.4! 73,60.6! 36,81.4! 32,79!', 0.3)),
    cut(blob('0,14! 0,24! 8,35 24,36 33.4,26! 42,36 58,36 66.6,26! 76,36 92,35 100,24! 100,14!', 0.36)), fill(0, blob('0,1! 100,1! 100,22! 92,31 76,32 67.6,20! 67.6,14! 65.8,14! 65.8,20! 58,32 42,32 34.2,20! 34.2,14! 32.4,14! 32.4,20! 24,32 8,31 0,22!', 0.36), rect(0, 92.6, 100, 6.4, 2)),
    cutLine(2, 'M0 9H100'),
  ],
  // A bird has taken the place of the singer.
  'microphone.negativo': [
    fill(0, rect(25, 0, 50, 66, 25)), line(0, 6.4, 'M14 42V46A36 34 0 0 0 86 46V42'), line(0, 6.4, 'M50 82V95M32 96.6H68'),
    cut(blob('31,27! 37,24.6 41,18 48,17 54,21 57,29 64,37 74,50! 66,48 62,49 55,55 47,55 39,49 36,40 37,31', 0.34)), cutLine(2.4, 'M47 54L45 62', 'M52 54L53 62'),
    fill(1, circle(45, 24.4, 1.7), blob('46,36! 54,36 60,42 63,46! 55,48 49,45', 0.34)),
  ],
  // The sound is all in the head of whoever listens.
  'soundwave.negativo': [
    fill(0, blob('30,99! 30,85 20,70 11,54 10,34 20,14 40,3 60,3 78,13 86,28 87,38 96,55! 93,59 88,60 88,66 86,70 87,75 84,83 72,85 67,86 66,99!', 0.32)),
    cutLine(5.6, ...([[22, 7], [33, 17], [44, 28], [55, 14], [66, 22], [77, 7]] as const).map(([x, h]) => `M${x} ${42 - h * 0.86}V${42 + h * 0.86}`)),
  ],
  // A tree that puts out waves instead of leaves.
  'antenna.negativo': [
    fill(0, blob('50,0 62,3 72,8! 84,10 92,20 91,31! 99,40 98,53 89,60! 86,71 74,77 63,73! 56,78 44,78 37,73! 26,77 14,71 11,60! 2,53 1,40 9,31! 8,20 16,10 28,8! 38,3', 0.4)),
    cut(gon(42, 104, 48.4, 40, 51.6, 40, 58, 104), circle(50, 38, 6)),
    cutLine(5, ...both(curve('37.6,26 33.6,38 37.6,50')), ...both(curve('27,17 20.6,38 27,59'))),
    fill(1, gon(44, 100, 49, 46, 51, 46, 56, 100)), cutLine(2.2, 'M48 64L54 73L46 82L57 93', 'M52 64L46 73L54 82L43 93'),
  ],
  // Between the blades, for a hundredth of a second, there was a butterfly.
  'aperture.negativo': (() => {
    const at = (r: number, a: number) => polar(50, 50, r, a);
    return [
      fill(0, circle(50, 50, 49)), cut(gon(...times(6, (i) => at(30, i * 60)).flat())),
      cutLine(3, ...times(6, (i) => `M${at(30, i * 60).join(' ')}L${at(51, i * 60 + 62).join(' ')}`)),
      fill(1, ...both(blob('51.6,47! 56,36 65,30 71,32 72,42 67,49 60,51! 65,54 66,61 61,68 55,66 51.6,54!', 0.36)).map((d) => place(d, 7.6, 7.6, 0.85))),
      line(1, 2.4, 'M50 61L50 45'), line(1, 1.7, ...both(curve('50,45! 49,39 46,35'))),
    ];
  })(),
  // One goes, and in the space it leaves the other comes back.
  'exchange.negativo': [
    fill(0, gon(2, 12, 60, 12, 60, 1, 98, 25, 60, 49, 60, 38, 2, 38)),
    fill(1, gon(2, 42.6, 55.6, 42.6, 55.6, 56, 98, 56, 98, 99, 2, 99)), cut(gon(102, 63, 46, 63, 46, 50, 9, 74, 46, 97, 46, 85, 102, 85)),
  ],
  // The way to the top.
  'route.negativo': [
    fill(0, blob('46,20! 54,20! 63,38 72,45 84,68 99,97! 1,97! 14,72 24,60 36,36', 0.3)),
    cut(blob('24,104! 30,92 46,86 62,82 66,76 56,70 40,66 36,58 42,50 52,44 52,38 48,33 50,24! 55,31 60,38 58,46 48,52 45,57 52,61 70,66 79,75 74,86 58,92 50,104!', 0.36)),
    line(1, 3, 'M50 22V1'), fill(1, blob('51,1! 60,3 72,2! 67,8! 72,14! 60,14 51,13!', 0.3)),
  ],
};
