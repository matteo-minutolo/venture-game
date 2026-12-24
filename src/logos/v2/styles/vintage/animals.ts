import { circle } from '../../../geometry';
import { blob, box, curve, cut, cutLine, fill, fine, mirrored, oval, shade, stroke, times, type Drawing, type Part } from '../../pen';
import { taper } from '../brush';

/** A piece of a colour, seen only on the shape it lies on. */
const on = (shape: string, part: Part): Part => ({ ...part, inside: shape });
const both = (d: string) => d + mirrored(d);
const RIGHT = box(50, -5, 60, 115);

const bearBody = blob('2,50 7,45 14,42 18,37! 18,29 26,28 29,35! 37,33 47,24 59,28 73,28 87,33 95,45 93,56 91,64 96,75 98,84! 80,84! 80,76 74,65 67,59 57,62 51,64 51,74 53,84! 35,84! 36,74 33,64 27,59 19,58 11,60 3,57');
const bear: Drawing = [
  fill(1, blob('30,56 42,62 32,72 31,84! 15,84! 19,72 24,62'), blob('56,56 70,56 70,68 75,84! 59,84! 60,72 54,64')),
  cutLine(2.6, bearBody), fill(0, bearBody),
  on(bearBody, fill(1, blob('100,36! 90,46 84,54 70,53 54,56 44,52 34,50 24,53 12,55 0,53! 0,66! 26,66! 30,90! 100,90!'))),
  cut(circle(15.5, 47.5, 1.7), blob('1,49 5,46.6 7,49 4,52')), cutLine(1.3, curve('3,54.6 8,55.6 13,54')), fine(cut(blob('21,33 24,31 26,34 23,36'))),
  fine(cutLine(1.3, 'M39 84V80', 'M43 84V80', 'M84.6 84V80', 'M89 84V80')),
  fill(3, blob('0,88! 30,87 70,87 100,88! 92,92 60,93 30,93 8,92')),
];

const fishBody = blob('3,49 14,37 32,29 52,31 70,41 85,47! 85,53! 70,60 52,68 32,68 14,60', 0.34);
const fish: Drawing = [
  fill(2, blob('83,46! 99,28 94,50 99,71! 91,62 83,54!'), blob('32,30! 41,16 54,15 62,20 60,37!', 0.3), blob('38,66! 40,80 51,83 54,66!', 0.3), blob('64,61! 70,70 78,69 76,56!', 0.3)),
  cutLine(2.4, fishBody), fill(0, fishBody), on(fishBody, fill(1, blob('0,52! 20,55 40,56 62,52 88,49! 88,80! 0,80!'))),
  cutLine(2.2, curve('25,33 31,43 30,54 24,64')), cut(circle(16, 44.6, 2.6)), cutLine(1.7, curve('3,52 8,54 12,53')),
  fine(cutLine(1.4, ...times(4, (i) => curve(`${38 + i * 9},${36 + i * 2} ${41.4 + i * 9},${41 + i * 1.6} ${38 + i * 9},${46 + i * 1.2}`)), ...times(3, (i) => curve(`${42.5 + i * 9},${47 + i * 0.6} ${46 + i * 9},${51.4 + i * 0.2} ${42.5 + i * 9},${56 - i * 0.4}`)))),
  fine(cutLine(1.4, 'M88 45L95 37', 'M89 50H95', 'M88 54L95 63', 'M43 28L45 20', 'M51 28L54 20')),
  stroke(3, 3.4, curve('6,86 15,81 24,86 33,91 42,86 51,81 60,86 69,91 78,86 87,81 95,86')), stroke(3, 3.4, curve('28,97 36,93 44,97 52,101 60,97 68,93 75,97')),
];

const upperWing = blob('45,34! 30,14 12,6 2,14 6,28 22,38 42,40!');
const lowerWing = blob('42,43! 24,41 10,50 11,62 24,63 40,51!');
const abdomen = blob('50,43 63,47 68,60 62,77 50,93! 38,77 32,60 37,47');
const bee: Drawing = [
  stroke(3, 2.4, curve('47,14 43,6 36,3'), curve('53,14 57,6 64,3')), fill(3, oval(50, 18, 8.4, 7)),
  fill(0, both(upperWing)), fill(1, both(lowerWing)),
  fine(cutLine(1.5, both(curve('40,36 26,26 12,18') + curve('30,29 18,30 10,26') + curve('38,46 26,50 17,57')))),
  cutLine(2.6, abdomen, oval(50, 35, 11.6, 10.6)), fill(1, oval(50, 35, 11.6, 10.6)), on(oval(50, 35, 11.6, 10.6), fill(0, box(30, 20, 20, 30))),
  fill(2, abdomen), on(abdomen, shade(-0.28, fill(2, RIGHT))),
  { ...cutLine(4.6, curve('28,53 50,59 72,53'), curve('28,65 50,71 72,65'), curve('32,77 50,83 68,77')), inside: abdomen },
  cut(circle(46.6, 17, 1.4), circle(53.4, 17, 1.4)),
];

const roosterBody = blob('23,24 27,15 35,15 40,24 45,35 57,41 73,36! 76,50 68,64 54,73 39,73 27,64 20,51 21,37');
const roosterWing = blob('38,46 50,45 62,50 74,52! 67,59 70,61! 61,63 62,66! 49,65 40,57');
const rooster: Drawing = [
  fill(3, taper('62,54 71,28 84,10 97,22', [12, 13, 10, 1]), taper('62,57 80,36 92,30 99,46', [12, 11, 9, 1]), taper('62,60 82,50 92,51 97,64', [10, 10, 8, 1])),
  fine(cutLine(1.3, curve('70,42 76,26 85,15'), curve('74,48 84,38 93,36'))),
  fill(2, blob('22,18! 17,8 23,11 25,2 30,9 36,3 36,11 42,10 38,19! 30,14')),
  fill(1, blob('24,20! 11,26 10,29! 23,30!', 0.25)),
  stroke(1, 3.4, 'M42 72L41 92', 'M55 71L57 92'), stroke(1, 2.8, 'M31 94L41 91L50 94', 'M47 94L57 91L66 94'),
  cutLine(2.6, roosterBody), fill(0, roosterBody),
  on(roosterBody, fill(1, blob('78,38! 70,56 54,65 40,64 28,56 18,46! 18,80! 80,80!'))),
  cutLine(2.6, roosterWing), fill(0, roosterWing), fine(cutLine(1.4, curve('46,52 56,54 64,55'), curve('46,57 54,59 60,60'))),
  cutLine(2, blob('23,30! 28,33 28,42 23,45 18.6,39')), fill(2, blob('23,30! 28,33 28,42 23,45 18.6,39')),
  cut(circle(29.5, 23, 1.9)), fine(cut(...times(3, (i) => blob(`${31 + i * 5.4},${42 - i * 1.4}! ${32.4 + i * 5.4},${35 - i * 1.4}! ${35 + i * 5.4},${42 - i * 1.4}!`)))),
];

const deerFace = blob('50,41 58,42 63,49 62,60 58,72 57.4,83 58.6,90 54,96 50,97 46,96 41.4,90 42.6,83 42,72 38,60 37,49 42,42');
const antler = [taper('45,45 36,36 21,31 13,19 17,2', [5.4, 5.2, 4.8, 4, 1]), taper('33,36 34,26 30,14', [4.6, 3.6, 0.8]), taper('20,31 11,29 3,20', [4.6, 3.4, 0.8]), taper('14,18 23,14 27,4', [4, 3, 0.8]), taper('42,43 41,35 45,27', [4, 3, 0.8])].join('');
const deer: Drawing = [
  fill(0, antler), fill(1, mirrored(antler)),
  fill(0, blob('41,54! 31,45 17,44 7,49! 15,58 30,61 40,59!')), fill(1, mirrored(blob('41,54! 31,45 17,44 7,49! 15,58 30,61 40,59!'))),
  fill(3, both(blob('36,56! 28,50 17,49! 25,56!'))),
  cutLine(2.6, deerFace), fill(0, deerFace), on(deerFace, fill(1, blob('50,40! 53,56 52,74 56,82 52,90 50,100! 70,100! 70,40!'))),
  cut(both(blob('40,60! 42.6,56.4 46,60! 43.4,62'))), fill(3, blob('50,95 45,91 44.6,86.6 50,85.6 55.4,86.6 55,91')), fine(cutLine(1.3, both(curve('46.6,46 46,51 47.4,56')))),
];

const arms = [taper('38,46 22,50 9,43 8,30 17,28 18,35', [13, 11, 8, 6, 4, 2]), taper('40,48 24,63 7,62 3,73 12,78 16,72', [13, 11, 8, 6, 4, 2]), taper('44,50 34,70 20,80 14,91 24,97 28,90', [13, 11, 8, 6, 4, 2]), taper('48,50 44,70 36,86 41,97 48,92', [12, 10, 8, 5, 2])];
const mantle = blob('50,2 66,7 75,22 72,37 65,47 60,56! 50,52 40,56! 35,47 28,37 25,22 34,7');
const octopus: Drawing = [
  shade(-0.28, fill(2, mirrored(arms[1]!), mirrored(arms[3]!))), fill(2, arms[1]!, arms[3]!),
  cutLine(2.2, both(arms[0]! + arms[2]!)), fill(2, arms[0]!, arms[2]!), shade(-0.28, fill(2, mirrored(arms[0]!), mirrored(arms[2]!))),
  cutLine(2, mantle), fill(2, mantle), on(mantle, shade(-0.28, fill(2, blob('54,0! 64,20 60,38 54,60! 90,60! 90,0!')))),
  fill(0, both(oval(40, 35, 6.4, 7.4))), cut(both(oval(41.4, 36, 2.8, 4))), cutLine(1.8, curve('45,47 50,49 55,47')),
  fine(fill(0, blob('34,20 38,11 45,8! 40,14 37,22', 0.3))),
  fine(fill(0, both([[29, 54, 1.9], [21, 54, 1.7], [13, 49.6, 1.4], [30, 61.4, 1.8], [22, 66, 1.6], [13.6, 66, 1.3], [38, 68, 1.8], [31, 77, 1.6], [23, 84, 1.3]].map(([x, y, r]) => oval(x!, y!, r!)).join('')))),
];

const cowFace = blob('50,24 61,24 69,30 70,44 66,58 65,68 35,68 34,58 30,44 31,30 39,24');
const muzzle = blob('50,60 64,61 73,70 71,82 61,90 50,91 39,90 29,82 27,70 36,61');
const cow: Drawing = [
  fill(1, both(blob('37,28! 25,26 16,18 17,5! 22,14 31,17 41,21!'))),
  fill(0, blob('33,34! 21,28 8,31 2,40! 11,47 25,46 33,42!')), fill(1, mirrored(blob('33,34! 21,28 8,31 2,40! 11,47 25,46 33,42!'))),
  cutLine(2.6, cowFace), fill(0, cowFace), on(cowFace, fill(3, blob('54,18! 56,34 62,48 60,58 68,62 80,60! 80,18!'))),
  fill(0, blob('43,26! 41,17 47,19 50,12 54,18 59,17 57,26!')),
  cut(oval(40, 45, 2.6, 3.4)), fill(0, oval(61, 45, 3.6, 4.4)), cut(oval(60.4, 45, 2.2, 3)),
  cutLine(2.6, muzzle), fill(2, muzzle), on(muzzle, shade(-0.28, fill(2, blob('56,58! 60,72 54,84 48,94! 80,94! 80,58!')))),
  cut(both(blob('36,72 40,69 43,73 39,76'))), cutLine(1.9, curve('40,83 50,86 60,83')),
];

export const VINTAGE_ANIMALS: Record<string, Drawing> = {
  'bear.vintage': bear, 'fish.vintage': fish, 'bee.vintage': bee, 'rooster.vintage': rooster, 'deer.vintage': deer, 'octopus.vintage': octopus, 'cow.vintage': cow,
};
