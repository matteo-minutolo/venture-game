/** Honours, treasures and other charges: things drawn as they are on a seal, with ribbons, tufts and scrolls. */
import { blob, box, curve, cut, cutLine, fill, fine, mirrored, oval, place, polar, polygon, stroke, times, type Drawing, type Part } from '../../pen';
import { over } from './kit';

const both = (d: string) => [d, mirrored(d)] as const;
const LEAF = blob('0,1! 6,-5 6.4,-13 0,-22! -6.4,-13 -6,-5', 0.35);
const BAY = blob('0,2! 4.6,-5 4.8,-14 0,-25! -4.8,-14 -4.6,-5', 0.35);
/** Two boughs tied at the foot, `r` wide; every leaf over the one before. */
const boughs = (c: number, cx: number, cy: number, r: number, count: number, s: number): Part[] => times(count, (i) => {
  const a = 108 + i * (113 / (count - 1));
  const [x, y] = polar(cx, cy, r, a);
  const at = (d: string, turn: number) => place(d, x, y, s, a + 180 + turn);
  return [-40, 34].flatMap((turn) => [...over(c, at(BAY, turn), mirrored(at(BAY, turn), cx)), fine(cutLine(1.2, at('M0 -5L0 -17', turn), mirrored(at('M0 -5L0 -17', turn), cx)))]);
}).flat();
const ribbon = (c: number, x: number, y: number, s: number): Part[] => {
  const tail = blob('-2,0! -9,8 -8,18 -15,26! -9,25 -7,30! 0,20 0,10 3,2!', 0.34);
  const loop = blob('0,0! -8,-9 -17,-9 -19,-1 -14,6 -6,4', 0.36);
  return [...over(c, place(tail, x, y, s), place(tail, x, y, s, 0, true)), ...over(c, place(loop, x, y, s), place(loop, x, y, s, 0, true)), ...over(c, place(oval(0, 0, 4, 4.6), x, y, s)),
    fine(cutLine(1.3 * s, place(curve('-6,-1 -11,-3 -14,-2'), x, y, s), place(curve('-6,-1 -11,-3 -14,-2'), x, y, s, 0, true)))];
};

export const LAUREL: Drawing = [
  stroke(0, 2.6, curve('50,88 26,81 12,60 13,34 24,15'), curve('50,88 74,81 88,60 87,34 76,15')),
  ...boughs(0, 50, 50, 37, 8, 0.92), ...[[21, 38], [22, 57], [33, 73]].flatMap(([x, y]) => over(1, ...both(oval(x!, y!, 2.8)))),
  ...ribbon(1, 50, 84, 0.78),
];

const coin = (x: number, y: number): Part[] => [...over(0, blob(`${x - 24},${y}! ${x + 24},${y}! ${x + 24},${y + 9}! ${x + 17},${y + 14} ${x},${y + 16.4} ${x - 17},${y + 14} ${x - 24},${y + 9}!`, 0.34)), ...over(0, oval(x, y, 24, 7.6)),
  fine(cutLine(1.4, ...[-19, -13, -6.6, 0, 6.6, 13, 19].map((d) => `M${x + d} ${y + 11 - Math.abs(d) * 0.16}L${x + d} ${y + 14.6 - Math.abs(d) * 0.16}`)))];
/** Two piles, and in front the coin with the crown. */
export const COINS: Drawing = [
  ...times(5, (i) => coin(25, 78 - i * 11.4)).flat(), ...times(3, (i) => coin(75, 78 - i * 11.4)).flat(),
  ...over(1, oval(58, 66, 28)), cutLine(1.7, oval(58, 66, 23)), cut(blob('44,74! 41,57! 50,64! 58,52! 66,64! 75,57! 72,74!', 0.2), box(44.4, 76.4, 27.2, 3)), cut(oval(41, 54.6, 1.9), oval(58, 49.4, 1.9), oval(75, 54.6, 1.9)),
];

/** A chest of iron bands; the lid is just open. */
export const VAULT: Drawing = [
  fill(0, blob('6,42! 6,24 12,10 26,4 74,4 88,10 94,24 94,42!', 0.36)), cutLine(1.4, 'M8 18H92', 'M6 30H94'),
  ...both(blob('16,43! 16,26 20,10 26,3! 34,3! 28,10 25,26 25,43!', 0.34)).flatMap((d) => over(1, d)),
  ...over(0, box(6, 46, 88, 44)), cutLine(1.4, 'M6 60.6H94', 'M6 75.4H94'), ...over(1, box(3, 41.4, 94, 7)), ...over(1, box(3, 88, 94, 8)),
  ...both(box(16, 48.6, 9, 40)).flatMap((d) => over(1, d)), fine(cut(...[54, 68, 82].flatMap((y) => both(oval(20.5, y, 1.4))), ...both(oval(21, 26, 1.4)), ...[36, 64].map((x) => oval(x, 92, 1.4)))),
  ...over(1, blob('50,36 58,39 63,46 63,56 59,64 50,70 41,64 37,56 37,46 42,39', 0.34)), cut(oval(50, 49, 4), polygon([[48.4, 50], [51.6, 50], [54, 61], [46, 61]])),
];
/** A temple with fluted columns and a palm of leaves on the gable. */
export const COLUMNS: Drawing = [
  fill(0, polygon([[50, 9], [98, 31], [98, 36], [2, 36], [2, 31]])), cut(polygon([[50, 15.6], [81, 30], [19, 30]])), fill(1, oval(50, 24.6, 4)), ...both(place(LEAF, 45, 27.6, 0.72, -82)).map((d) => fill(1, d)),
  ...both(blob('2,30! 1,24 4,19 9,17! 9,22 11,26!', 0.34)).map((d) => fill(1, d)), fill(1, ...[-50, 0, 50].map((t) => place(LEAF, 50, 10, 0.5, t))),
  fill(0, box(5, 38.6, 90, 6)), ...[15, 38.4, 61.6, 85].flatMap((x) => [
    fill(0, blob(`${x - 5.4},52! ${x + 5.4},52! ${x + 6.4},84! ${x - 6.4},84!`)), fill(1, blob(`${x - 9.6},47! ${x + 9.6},47! ${x + 10},50.6 ${x + 7},52.6 ${x + 5},50.6! ${x - 5},50.6! ${x - 7},52.6 ${x - 10},50.6`, 0.36)), fine(cutLine(1.4, `M${x - 2} 55L${x - 2.3} 82`, `M${x + 2} 55L${x + 2.3} 82`)), fill(0, box(x - 8.6, 84.6, 17.2, 3.6)),
  ]), fill(0, box(4, 90.6, 92, 4)), fill(0, box(0, 96.4, 100, 4)),
];
/** A shield quartered by a cross that a hand has signed. */
export const SHIELD: Drawing = [
  fill(0, blob('50,-1 60,5 74,8 88,4! 96,14! 92,26 95,42 91,64 76,84 50,101! 24,84 9,64 5,42 8,26 4,14! 12,4! 26,8 40,5', 0.35)), cutLine(2.2, blob('50,6.4 61,11 74,14 87,11! 89,15! 86.4,27 88.6,42 85,61 72,78 50,93! 28,78 15,61 11.4,42 13.6,27 11,15! 13,11! 26,14 39,11', 0.35)),
  ...over(1, blob('21,49! 30,42! 34,46 40,58 44,66! 50,48 61,30 78,16! 83,22! 70,38 58,60 49,82! 42,82! 36,66 29,55', 0.34)), fine(cutLine(1.5, curve('78,21 62,38 47,72'), curve('28,48 35,56 41,68'))),
];
/** An old padlock with scrolls round the keyhole. */
export const PADLOCK: Drawing = [
  stroke(1, 9.6, 'M27 48V28A23 23 0 0 1 73 28V48'), fine(cutLine(1.6, 'M27 46V28A23 23 0 0 1 73 28V46')),
  ...over(0, blob('50,41 64,43 78,40 90,43! 89,54 93,64 88,80 74,92 60,95 50,101! 40,95 26,92 12,80 7,64 11,54 10,43! 22,40 36,43', 0.36)),
  cutLine(1.7, blob('50,46.4 64,48 77,45.4 84.6,47.4! 84,55 87.4,64 83,77 71,87 58,90 50,94! 42,90 29,87 17,77 12.6,64 16,55 15.4,47.4! 23,45.4 36,48', 0.36)),
  ...over(1, blob('50,50 57,53 62,59 60,66 57,70 60,78 57,84 50,88 43,84 40,78 43,70 40,66 38,59 43,53', 0.36)), cut(oval(50, 62, 4.6), polygon([[48.2, 64], [51.8, 64], [54, 79], [46, 79]])),
  ...both(curve('33,82 22,76 20,65 27,58 34,62 32,69 27,68')).map((d) => stroke(1, 2.8, d)), ...both(curve('24,56 20,53 21,50')).map((d) => stroke(1, 2.2, d)),
];
