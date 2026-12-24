import { circle, rect } from '../../../geometry';
import { blob, box, curve, cut, cutLine, fill, mirrored, oval, place, polar, polygon, stroke, times, type Drawing, type Part } from '../../pen';

const both = (d: string) => [d, mirrored(d)] as const;
const star = (cx: number, cy: number, out: number, inside: number, points = 5, first = -90) =>
  polygon(times(points * 2, (i) => polar(cx, cy, i % 2 === 0 ? out : inside, first + (i * 180) / points)));
const beam = (c: number, line: number, d: string): Part => ({ ...stroke(c, line, d), square: true });

export const COSE: Record<string, Drawing> = {
  // The vein is a road that climbs to the tip.
  'leaf.negativo': [
    fill(0, blob('88,3! 95,30 88,60 66,82 38,86 16,76 9,56 16,34 40,15 66,8', 0.34)),
    cut(blob('80,14! 66,22 60,31 66,40 64,50 46,56 34,66 32,78 34,100! 14,100! 14,80 20,62 36,50 52,43 53,36 50,28 60,19', 0.34)),
    fill(1, blob('24.5,97! 22.5,97! 22,88! 24.4,88!', 0.3), blob('22.2,82! 23.4,73! 26,74! 24.7,82!', 0.3), blob('25.7,67! 30.5,60! 32.4,61.8! 28,68!', 0.3), blob('36,56.5! 44,52.4! 45,54.2! 37.4,58!', 0.3), blob('51,49.5! 57,46! 57.6,47.6! 52,51!', 0.3)),
  ],
  // Cut across, every apple has a star in it.
  'apple.negativo': [
    fill(0, blob('50,27 60,21 74,20 89,30 95,50 88,74 74,92 62,96 50,93 38,96 26,92 12,74 5,50 11,30 26,20 40,21', 0.34)),
    fill(1, blob('51,18! 53,5 66,0 78,2! 75,13 63,18', 0.34)),
    cut(...times(5, (i) => place(blob('0,-6! 5.4,-15 4.4,-23 0,-27! -4.4,-23 -5.4,-15', 0.36), 50, 58, 1, i * 72))),
  ],
  // Two glasses face each other and the bottle stands between them.
  'wine.negativo': [
    ...both(blob('43,3! 43,30! 42,40 33,48 29,56! 29,86! 31,90 36,91! 50,91! 50,98! 2,98! 2,94! 17,91 21.6,84! 21.6,58! 18,51 5,44 0,28 3,3!', 0.32)).map((d, i) => fill(i, d)),
  ],
  // The pleats of the hat are the tines of the fork.
  'chefHat.negativo': [
    fill(0, blob('24,96! 24,60! 9,53 3,38 10,24 27,20! 34,7 50,2 66,7 73,20! 90,24 97,38 91,53 76,60! 76,96!', 0.36)),
    cut('M36 40H40V58H44.6V40H48V58H52V40H55.4V58H60V40H64V62C64 70 58 73 53.6 74V101H46.4V74C42 73 36 70 36 62Z', rect(36, 38, 4, 6, 2), rect(44.3, 38, 4, 6, 2), rect(51.7, 38, 4, 6, 2), rect(60, 38, 4, 6, 2)),
  ],
  // The nail is already in the hammer.
  'hammer.negativo': [
    fill(0, blob('8,10! 30,10! 34,14! 66,14! 78,12 92,18 99,30! 88,27 76,32 66,38! 62,38! 62,40! 38,40! 34,36! 30,40! 8,40!', 0.3), blob('38,38! 62,38! 62,60 66,82 65,97 50,99 35,97 34,82 38,60', 0.3)),
    cut(polygon([[41, 21], [59, 21], [59, 26.5], [53.4, 26.5], [53.4, 80], [50, 90], [46.6, 80], [46.6, 26.5], [41, 26.5]])),
  ],
  // The nut, and the wrench it is waiting for.
  'wrench.negativo': [
    { ...fill(0, polygon(times(6, (i) => polar(50, 50, 45, i * 60)))), swell: 5.5 },
    cut(place(blob('-6,-17! -14,-23 -17,-33 -12,-43 -7,-47! -7,-33! 0,-28! 7,-33! 7,-47! 12,-43 17,-33 14,-23 6,-17! 6,18! 13,24 14.5,33 8,43 0,46 -8,43 -14.5,33 -13,24 -6,18!', 0.34), 50, 50, 0.84, 45)),
    fill(1, polygon(times(6, (i) => polar(31.6, 68.4, 6, i * 60 + 15)))),
  ],
  // The face of the robot is what it says.
  'robot.negativo': [
    fill(0, rect(10, 22, 80, 70, 16), rect(0, 44, 7, 26, 3.5), rect(93, 44, 7, 26, 3.5), rect(47.4, 10, 5.2, 14), circle(50, 8, 7)),
    cut(rect(20, 34, 60, 34, 12), polygon([[34, 64], [56, 64], [36, 84]])),
    fill(1, circle(37, 51, 6.4), circle(63, 51, 6.4)),
  ],
  // On the screen there is a shop, open.
  'laptop.negativo': [
    fill(0, rect(12, 8, 76, 64, 7), blob('1,78! 99,78! 96,86 88,90! 12,90! 4,86', 0.3)),
    cut(polygon([[24, 34], [76, 34], [76, 63], [24, 63]])),
    cut('M25 19H75L80 35A5 5 0 0 1 69 35A5 5 0 0 1 56 35A6 6 0 0 1 44 35A5 5 0 0 1 31 35A5 5 0 0 1 20 35Z'),
    fill(1, 'M35 22H43L42 34H32Z', 'M57 22H65L68 34H58Z', box(30, 43, 20, 13), box(57, 43, 12, 20)),
  ],
  // The rain has not begun and the umbrella is already open.
  'cloud.negativo': [
    fill(0, blob('24,82 8,76 2,60 8,45 23,40! 28,24 44,14 62,18 72,32! 88,35 98,48 97,66 88,78 74,82', 0.35)),
    cut('M22 62A28 28 0 0 1 78 62C75 57.6 67 57.6 64 62C61 57.6 53 57.6 50 62C47 57.6 39 57.6 36 62C33 57.6 25 57.6 22 62Z', rect(48.4, 30, 3.2, 8, 1.6)),
    cutLine(3.6, curve('50,60 50,84!')), stroke(1, 3.6, curve('50,86 50,91 46,95 41,93 40,89')),
  ],
  // The filament of the bulb.
  'bolt.negativo': [
    fill(0, blob('50,0 68,4 82,18 86,36 80,53 70,64 66,76! 34,76! 30,64 20,53 14,36 18,18 32,4', 0.35)), fill(1, rect(35, 80, 30, 7, 3.5), rect(39, 91, 22, 7, 3.5)),
    cut(polygon([[57, 8], [31, 43], [46, 43], [40, 80], [69, 35], [53, 35]])),
  ],
  // The dark of the moon is a sleeper with the mouth just open.
  'moon.negativo': [
    fill(0, blob('70,4! 46,1 20,12 4,34 3,62 16,84 38,97 62,98 82,90! 68,88 62,82 63,75 57,71! 62,67 59,63! 64,58! 72,57 70,52! 58,45 56,38 60,28 58,18 62,9', 0.34)),
    cutLine(2.8, curve('36,41 42,46 50,45')), cutLine(2.2, curve('38,44 35,48'), curve('43,47 42,51')),
    fill(1, star(82, 30, 10, 4)),
  ],
  // The star is somebody who has just won.
  'star.negativo': [
    fill(0, blob('50,1! 62,35! 98,37! 70,59! 80,95! 50,74! 20,95! 30,59! 2,37! 38,35!', 0.3)),
    cut(oval(50, 32, 5.8), place(blob('50,37 57,38 66,42.5 87,40! 86,43 67,51 60,51! 60,60 66,72 73,87! 66,82 56,68 50,62! 44,68 34,82 27,87! 34,72 40,60 40,51! 33,51 14,43 13,40! 34,42.5 43,38', 0.3), 8, 9.4, 0.84)),
  ],
  // The heart of the campfire is the tent.
  'flame.negativo': [
    fill(0, blob('54,0! 57,16 72,30 84,48 88,68 80,88 66,98! 34,98! 18,88 11,70 15,50 26,36! 29,46 36,50! 36,30 42,12', 0.34)),
    cut(polygon([[50, 48], [79, 92], [21, 92]])), fill(1, polygon([[50, 62], [61, 92], [39, 92]])), cutLine(3, 'M50 51L47 43', 'M50 51L53 43'),
  ],
  // The ring is the wake of whoever has just gone round it.
  'planet.negativo': [
    fill(0, circle(48, 52, 38)),
    cut(blob('2,82! 24,75 48,62 68,46 80,30! 86,36! 72,54 52,70 28,81', 0.34)),
    cut(place(blob('0,-22! 8,-12 8,2 6,8! -6,8! -8,2 -8,-12', 0.34), 82, 25, 1.35, 42)),
    fill(1, place(blob('0,-20! 6,-11 6.4,0 5,6! -5,6! -6.4,0 -6,-11', 0.34) + polygon([[6, -3], [12, 5], [11, 10], [5, 6]]) + polygon([[-6, -3], [-12, 5], [-11, 10], [-5, 6]]), 84, 21, 1.05, 42)),
    cut(circle(87, 17, 2.3)),
  ],
  // The sword stands in the gap where the gate should be.
  'castle.negativo': [
    fill(0, 'M4 6H13V15H20V6H30V15H37V6H46V34H54V6H63V15H70V6H80V15H87V6H96V32L90 38V98H10V38L4 32Z'),
    cut(polygon([[50, 98], [44.5, 90], [44.5, 52], [55.5, 52], [55.5, 90]]), rect(32, 45, 36, 6.4, 3.2), rect(47, 28, 6, 18), circle(50, 25, 5.4)),
    cut(rect(20, 46, 6, 13, 3), rect(74, 46, 6, 13, 3)),
    fill(1, box(49.2, 56, 1.6, 30)),
  ],
  // The ship is safe because the light has found it.
  'lighthouse.negativo': [
    fill(0, circle(50, 50, 49)),
    cut(polygon([[62, 24], [101, 6], [101, 46]]), polygon([[52, 24], [-2, 30], [-2, 72]]), blob('51,34! 63,34! 68,84! 104,82! 104,104! 20,104! 34,92 46,84!', 0.3), 'M50 31V20L57 12L64 20V31Z'),
    fill(1, polygon([[4, 47], [24, 47], [20, 55], [8, 55]]), polygon([[13, 45], [13, 32], [4, 45]]), polygon([[15, 45], [15, 36], [22, 45]])),
    fill(0, polygon([[50, 45], [64.3, 45], [65.4, 54], [49, 54]]), polygon([[48, 64], [66.6, 64], [67.8, 74], [47, 74]])),
  ],
  // The wind in the sail has the shape of a dolphin.
  'sailboat.negativo': [
    fill(0, blob('54,0! 76,22 91,46 97,68! 5,68! 28,48 45,24', 0.3)),
    cut(blob('80,51! 74,48 70,42 62,37 54,35! 46,26! 46,35 37,40 30,48 26,55! 16,56! 23,60 25,66! 30,60! 38,53 48,49 55,49! 53,60! 61,54 65,50 72,52', 0.32)),
    fill(1, blob('3,75! 97,75! 92,88 80,96 20,96 8,88', 0.3)),
  ],
  // The aeroplane travels in the suitcase.
  'airplane.negativo': [
    fill(0, rect(4, 24, 92, 70, 11)), beam(0, 6.4, 'M35 26V11A4 4 0 0 1 39 7H61A4 4 0 0 1 65 11V26'),
    cut(place(blob('0,-34 4,-28 4.6,-10! 33,8! 33,15! 4.6,6! 3.6,22! 11,28.5! 11,33! 0,30! -11,33! -11,28.5! -3.6,22! -4.6,6! -33,15! -33,8! -4.6,-10! -4,-28', 0.34), 51, 58, 0.8, 45)),
  ],
  // The road runs up to the windscreen.
  'car.negativo': [
    fill(0, blob('28,12 50,10 72,12 80,20 86,40! 96,48 98,60 98,78! 92,80! 92,92! 76,92! 76,82! 24,82! 24,92! 8,92! 8,80! 2,78! 2,60 4,48 14,40! 20,20', 0.3)),
    cut(blob('32,19 50,17.6 68,19 72,24 76,39! 50,37 24,39! 28,24', 0.3), polygon([[46, 44], [54, 44], [68, 84], [32, 84]])),
    fill(1, polygon([[49.2, 48], [50.8, 48], [51.2, 54], [48.8, 54]]), polygon([[48.5, 58], [51.5, 58], [52, 66], [48, 66]]), polygon([[47.6, 71], [52.4, 71], [53, 82], [47, 82]])),
    cut(...both(blob('10,54! 27,58 30,66! 14,66', 0.3))),
  ],
  // The house is on the move.
  'truck.negativo': [
    fill(0, rect(0, 16, 62, 58, 4), blob('66,32! 82,32 88,36 98,54 100,60! 100,74! 66,74!', 0.24)),
    cut(polygon([[31, 23], [53, 44], [47, 44], [47, 67], [35, 67], [35, 53], [27, 53], [27, 67], [15, 67], [15, 44], [9, 44]]), polygon([[72, 38], [82, 38], [90, 53], [72, 53]])),
    cut(circle(18, 76, 12), circle(81, 76, 12)), fill(1, circle(18, 76, 8.6), circle(81, 76, 8.6)), cut(circle(18, 76, 3), circle(81, 76, 3)),
  ],
  // Where the pin points, there is a bicycle to take.
  'bicycle.negativo': [
    fill(0, blob('50,99! 34,78 14,56 8,38 15,17 32,4 50,0 68,4 85,17 92,38 86,56 66,78', 0.35)),
    cutLine(3.8, oval(31, 48, 11.5), oval(69, 48, 11.5), 'M31 48L41 28H61L48 48H31', 'M48 48L38 23', 'M69 48L59 21L67 20'), cutLine(4.4, 'M33 22H43'),
  ],
  // A hand is all the heart holds.
  'heart.negativo': [
    fill(0, blob('50,97! 18,66 3,42 7,18 26,6 43,11 50,23! 57,11 74,6 93,18 97,42 82,66', 0.35)),
    cut(blob('41,83! 41,75 36,67 27,57 22,50 26,46 32,49 38,56! 36,42 33,29 36,25.6 40,29 44,44! 45,36 45,23 49,19 53,23 53,44! 55,36 58,25 62,23 65,27 62,46! 65,40 69,33 73,34 73.6,39 69,54 66,68 60,75 60,83!', 0.34)),
  ],
  // The nib that signs is the balance that weighs.
  'balance.negativo': [
    fill(0, blob('50,100! 40,82 20,62 12,44 20,22 26,3! 74,3! 80,22 88,44 80,62 60,82', 0.32)),
    cut(circle(50, 23, 5), box(48.6, 26, 2.8, 76)), cutLine(3.4, curve('27,31 38,30 50,33 62,30 73,31')), cutLine(1.8, 'M27 31L20 50M27 31L34 50M73 31L66 50M73 31L80 50'),
    cut(blob('17,49! 37,49! 34,57 27,60 20,57', 0.34), blob('63,49! 83,49! 80,57 73,60 66,57', 0.34)),
  ],
  // Between two pages, enough light to read.
  'book.negativo': [
    ...both(blob('46,97! 34,88 18,86 2,89! 2,31! 16,27 30,30 35,36! 31,48 37,58 45,62!', 0.32)).map((d) => fill(0, d)),
    fill(1, blob('50,2! 54,16 63,28 65,42 58,53 50,56 42,53 35,42 38,31! 42,35! 43,18', 0.34)), cut(blob('50,30! 56,42 50,51 44,42', 0.34)),
  ],
  // Nobody looks through this eye without the key.
  'eye.negativo': [
    fill(0, blob('0,50! 22,26 50,16 78,26 100,50! 78,74 50,84 22,74', 0.32)), cut(circle(50, 50, 27)), fill(1, circle(50, 50, 21)),
    cut(circle(50, 44, 7), polygon([[47, 46], [53, 46], [57, 63], [43, 63]])),
  ],
};
