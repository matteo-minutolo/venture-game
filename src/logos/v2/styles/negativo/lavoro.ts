/** Offices, laboratories and power: what is missing from each thing is another thing. */
import { blob, curve, cut, cutLine, fill, oval, place, polar, times, type Drawing } from '../../pen';
import { both, circle, gon, line, rect } from './kit';

/** `#` where a pixel is missing. */
const DUCK = ['..........', '...###....', '...#.##...', '.#####....', '....##....', '...###..#.', '..#######.', '..#######.', '...#####..', '..........'];

export const LAVORO: Record<string, Drawing> = {
  // Between the braces somebody has left a bug.
  'brackets.negativo': [
    ...both(blob('47.6,2! 47.6,98! 34,98 19,94 14,84 15,70 12,59 0,52! 0,48! 12,41 15,30 14,16 19,6 34,2', 0.34)).map((d, i) => fill(i, d)),
    cut(oval(50, 58, 14.5, 21), oval(50, 31, 9.5, 8)),
    cutLine(3.6, ...both('M40 48L30 42L28 34'), ...both('M38 59L25 59'), ...both('M40 69L30 75L28 84'), ...both(curve('46,26 43,19 37,16'))),
    fill(0, blob('48.6,42! 48.6,75! 40,71 39,58 41,48', 0.34)), fill(1, blob('51.4,42! 51.4,75! 60,71 61,58 59,48', 0.34)),
  ],
  // The window that waits for a command has pricked up its ears.
  'prompt.negativo': [
    fill(0, blob('6,30! 8,4! 14,3 34,18! 66,18! 86,3 92,4! 94,30! 98,40! 98,84! 97,92 90,96! 10,96! 3,92 2,84! 2,40!', 0.3)),
    cut(gon(10, 36, 90, 36, 90, 88, 10, 88)),
    line(0, 6.6, 'M24 47L36 56L24 65'), line(0, 6.6, 'M62 63H78'),
    fill(1, blob('45,66! 55,66! 50,71.6', 0.3)), line(1, 3, curve('41,75 46,78 50,73! 54,78 59,75')),
    cut(circle(41, 27, 2.6), circle(50, 27, 2.6), circle(59, 27, 2.6)),
  ],
  // The pixels that are off draw a duck.
  'pixels.negativo': [
    fill(0, ...DUCK.flatMap((row, y) => [...row].map((cell, x) => (cell === '#' ? '' : rect(1 + x * 9.85, 1 + y * 9.85, 9.1, 9.1, 1.2))))),
  ],
  // The edges that meet at the corner are the trunk and boughs of a tree.
  'cube.negativo': [
    { ...fill(0, gon(50, 3, 91, 26, 91, 74, 50, 97, 9, 74, 9, 26)), swell: 2 },
    cutLine(4.4, 'M50 102V50L10 27', 'M50 50L90 27'),
    cutLine(3.4, 'M50 78L29 66', 'M50 70L73 57', 'M50 88L70 77'),
    cut(...([[29, 66, -62], [73, 57, 62], [70, 77, 62], [33, 40, 25], [67, 40, -25], [22, 33, 200], [80, 32, 160], [50, 48, 0], [36, 70, 200]] as const).map(([x, y, turn]) => place(blob('0,2! 7,-5 6,-14 0,-20! -6,-14 -7,-5', 0.34), x, y, 0.78, turn))),
  ],
  // An elephant for a chip that forgets nothing.
  'chip.negativo': [
    fill(0, rect(12, 12, 76, 76, 8), ...times(5, (i) => rect(21.4 + i * 12.8, 0, 6, 100, 2) + rect(0, 21.4 + i * 12.8, 100, 6, 2))),
    cut(blob('30,33 38,28 46,31! 58,28 70,32 76,42 77,56 77,74! 65,74! 64,62 58,60 54,62 53,74! 41,74! 41,60 38,56 34,58! 33,68 29,73 23,71 22,66! 26,66 27,60 25,50 26,40', 0.34)),
    line(0, 2.6, curve('47,35 53,42 52,51 46,53 42,48')), fill(0, circle(34, 41.6, 1.9)),
  ],
  // On is day and off is night.
  'toggles.negativo': [
    fill(0, rect(1, 4, 98, 43, 21.5)), fill(1, rect(1, 53, 98, 43, 21.5)),
    cut(circle(76, 25.5, 9)), cutLine(3.4, ...times(8, (i) => { const [a, b] = [polar(76, 25.5, 12.4, i * 45), polar(76, 25.5, 16, i * 45)]; return `M${a.join(' ')}L${b.join(' ')}`; })),
    cut(blob('28,59! 17,61 10,70 11,81 20,90 33,89 40,81! 30,83 22,76 22,66', 0.35)),
  ],
  // What takes a slice off the price is a knife.
  'percent.negativo': [
    fill(0, circle(50, 50, 49)), cut(circle(29, 34, 11.5), circle(71, 66, 11.5)),
    cut(place(blob('-5,48! -6,20 -5.4,6! -8,4! -8,0! 7.4,0! 8,-18 5,-34 -5,-49! -7,-30 -7,-10 -5.4,0! 5.4,6! 6,20 5,48', 0.3), 50, 50, 0.92, 33)),
    fill(1, ...[14, 25, 36].map((y) => { const a = (33 * Math.PI) / 180; return circle(50 - y * Math.sin(a) * 0.92, 50 + y * Math.cos(a) * 0.92, 1.9); })),
  ],
  // The way up is cut through the bars themselves.
  'trend.negativo': [
    fill(0, rect(1, 62, 22, 37, 2), rect(26, 46, 22, 53, 2)), fill(1, rect(51, 24, 22, 75, 2), rect(76, 1, 23, 98, 2)),
    { ...cutLine(7.4, 'M-6 92L24 74L44 78L80 36'), square: true }, cut(gon(67, 32, 93, 20, 89, 49)),
  ],
  // Whatever will be born of it is already written inside the egg.
  'helix.negativo': [
    fill(0, blob('50,0 68,10 82,33 88,58 82,80 68,95 50,100 32,95 18,80 12,58 18,33 32,10', 0.35)),
    cutLine(5.4, curve('37,20 40,30 50,37.5 60,45 63,55 60,65 50,72.5 40,80 38,88'), curve('63,20 60,30 50,37.5 40,45 37,55 40,65 50,72.5 60,80 62,88')),
    { ...cutLine(3.2, 'M39 25H61', 'M41 50H59', 'M39 57H61', 'M42 83H58'), square: true },
  ],
  // The drop, and what it is made of.
  'molecule.negativo': [
    fill(0, blob('50,0! 64,20 80,42 85,62 77,84 61,97 50,99 39,97 23,84 15,62 20,42 36,20', 0.34)),
    cut(circle(50, 58, 14), circle(33, 76, 8), circle(68, 76, 8), circle(50, 31, 6)), cutLine(4, 'M50 58L33 76M50 58L68 76M50 58V31'),
    fill(1, oval(45.4, 53, 3.6, 2.6)),
  ],
  // The nucleus of the cell is somebody asleep.
  'cell.negativo': [
    fill(0, blob('46,2 66,1 80,12 95,26 98,46 92,64 90,82 74,94 56,95 38,99 18,92 8,76 5,58 1,40 9,22 26,14', 0.36)),
    cut(circle(50, 50, 33)),
    fill(1, oval(41, 38, 12.4, 11.6), blob('48,30! 62,30 73,40 76,54 70,68 58,76 45,75 37,69 38,64 45,64 52,66! 45,61 40,57 42,52 49,52 53,55! 50,48', 0.36)),
    cutLine(2.4, curve('50,50 46,52 38,51 35,54'), curve('47,62.5 53,59 60,60')), cut(circle(35.6, 39.4, 1.5)),
    cut(circle(18, 32, 3), circle(84, 32, 2.6), circle(82, 78, 3.4), circle(24, 82, 2.6)),
  ],
  // Something has taken root at the bottom of the tube.
  'tube.negativo': [
    fill(0, rect(22, 1, 56, 11, 4), 'M28 16H72V77A22 22 0 0 1 28 77Z'),
    cutLine(4, curve('50,92 50,72 50,46')), cut(blob('50,66! 50,55 57,46 68,45! 68,56 61,65', 0.34), blob('50,58! 49,49 42,42 32,42! 32,52 39,58', 0.34), blob('50,46! 44,38 45,31 50,24! 55,31 56,40', 0.34)),
  ],
};
