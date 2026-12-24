import { circle, rect } from '../../../geometry';
import { blob, box, cut, cutLine, fill, fine, oval, place, polar, polygon, stroke, times } from '../../pen';
import type { LetterSubject } from './info';

const WHITE = '#ffffff';
const BALL = circle(50, 50, 50);
const hex = (r: number, i: number) => polar(50, 50, r, i * 60 - 90);
const RING = oval(50, 50, 50, 51);
const HOLLOW = cut(oval(50, 50, 24, 25));

/** Stands in for an O, now and then for a letter close to it. */
export const RINGS: Record<string, LetterSubject> = {
  // A block with a hole bored through: three faces around the counter.
  cube: { name: 'Cubo', letters: ['O'], wide: 1, parts: ['Faccia in alto', 'Faccia a sinistra', 'Faccia a destra'], inks: ['#ffd76a', '#ff9a3d', '#e2592b'], drawing: [
    ...[0, 2, 1].map((i, c) => ({ ...fill(c, polygon([[50, 50], hex(56, i * 2 - 1), hex(56, i * 2), hex(56, i * 2 + 1)])), swell: 0.2 })),
    ...[0, 2, 1].map((i, c) => fill([2, 0, 1][c]!, polygon([[50, 50], hex(32, i * 2 + 2), hex(32, i * 2 + 3), hex(32, i * 2 + 4)]))), cut(polygon(times(6, (i) => hex(20, i)))),
  ] },
  orbit: { name: 'Orbita', letters: ['O'], wide: 1.14, parts: ['Orbita', 'Pianeta', 'Sole'], inks: [WHITE, '#4db5ff', '#ffb52e'], drawing: [
    fill(0, RING), cut(circle(50, 50, 33)), fill(2, circle(50, 50, 17)), cut(circle(86, 16, 25)), fill(1, circle(86, 16, 18.5)), fine(cutLine(4, 'M73 22C80 26 92 24 100 14')),
  ] },
  film: { name: 'Pellicola', letters: ['O', 'Q'], wide: 1.2, parts: ['Bobina', 'Pellicola', 'Perno'], inks: [WHITE, '#ff6a4d', '#ff6a4d'], drawing: [
    fill(1, 'M50 78H116V100H50Z'), cut(...times(4, (i) => rect(74 + i * 11, 81.6, 5.4, 4.4, 1)), ...times(4, (i) => rect(74 + i * 11, 92, 5.4, 4.4, 1))),
    cutLine(9, BALL), fill(0, BALL), cut(...times(5, (i) => circle(...polar(50, 50, 29.5, i * 72 - 90), 11.6))), cut(circle(50, 50, 8.6)), fill(2, circle(50, 50, 5.4)),
  ] },
  speech: { name: 'Fumetto', letters: ['O', 'Q'], wide: 1.12, parts: ['Fumetto', 'Puntini'], inks: ['#38cfa8', WHITE], drawing: [
    fill(0, oval(50, 45, 55, 46), blob('14,68! 46,86! 34,98 8,107! 17,92', 0.3)), cut(rect(16, 24, 68, 42, 21)), fill(1, ...times(3, (i) => circle(31 + i * 19, 45, 7.4))),
  ] },
  aperture: { name: 'Diaframma', letters: ['O'], wide: 1.02, parts: ['Lamelle in luce', 'Lamelle in ombra'], inks: [WHITE, '#ff7a4d'], drawing: [
    ...times(6, (i) => {
      const [a, b, c] = [hex(22, i - 1), hex(22, i), hex(22, i + 1)];
      const far = (p: readonly number[], q: readonly number[]) => [p[0]! + (q[0]! - p[0]!) * 5, p[1]! + (q[1]! - p[1]!) * 5] as const;
      return { ...fill(i % 2, polygon([b, far(a, b), hex(140, i + 1.6), far(b, c)])), inside: BALL };
    }),
    cutLine(4.4, ...times(6, (i) => polygon([hex(22, i), [hex(22, i)[0] + (hex(22, i + 1)[0] - hex(22, i)[0]) * 4, hex(22, i)[1] + (hex(22, i + 1)[1] - hex(22, i)[1]) * 4]]))),
  ] },
  globe: { name: 'Globo', letters: ['O'], wide: 1.08, parts: ['Globo', 'Terre', 'Sostegno'], inks: ['#4db5ff', WHITE, '#ffb52e'], drawing: [
    stroke(2, 7, `M${polar(47, 43, 49, -62).join(' ')}A49 49 0 0 1 ${polar(47, 43, 49, 118).join(' ')}`), fill(2, 'M24 105A24 13 0 0 1 72 105Z', box(44, 88, 8, 8)),
    cut(circle(47, 43, 44)), fill(0, circle(47, 43, 41)),
    { ...fill(1, blob('8,28 22,14 34,2 52,2 56,12 46,18 50,28 38,32 34,42 24,40 18,34', 0.34), blob('26,50 40,46 52,54 50,66 42,76 38,88 30,80 30,66', 0.34), blob('64,26 78,18 92,30 92,52 84,60 78,48 66,44 60,34', 0.34)), inside: circle(47, 43, 41) },
  ] },
  headphones: { name: 'Cuffia', letters: ['O'], wide: 1.4, parts: ['Lettera', 'Archetto', 'Padiglioni'], inks: [WHITE, '#8d6bf0', '#ff6a8a'], drawing: [
    fill(0, RING), HOLLOW, stroke(1, 9, 'M-9 50V44A59 57 0 0 1 109 44V50'), cut(rect(-22, 28, 31, 50, 13), rect(91, 28, 31, 50, 13)), fill(2, rect(-20, 32, 25, 42, 11), rect(95, 32, 25, 42, 11)),
  ] },
  camera: { name: 'Macchina fotografica', letters: ['O'], wide: 1.3, parts: ['Corpo', 'Obiettivo', 'Pulsante'], inks: [WHITE, '#4db5ff', '#ff6a4d'], drawing: [
    fill(2, rect(-4, 2, 20, 14, 5)), fill(0, rect(-14, 12, 128, 88, 17), polygon([[24, 14], [34, -3], [66, -3], [76, 14]])), cut(circle(50, 54, 32)), fill(1, circle(50, 54, 25)), cut(circle(50, 54, 12)), fine(cut(circle(97, 30, 5.6))),
  ] },
  egg: { name: 'Uovo', letters: ['O'], wide: 1, parts: ['Guscio', 'Tuorlo', 'Riflesso'], inks: [WHITE, '#ffb52e', '#ffe6a3'], drawing: [
    fill(0, blob('50,-4 76,10 96,42 96,72 77,96 50,103 23,96 4,72 4,42 24,10', 0.36)), cut(circle(50, 58, 28)), fill(1, circle(50, 58, 21.5)), fine(stroke(2, 5.4, 'M37 57A13 13 0 0 1 48 45')),
  ] },
  button: { name: 'Bottone', letters: ['O'], wide: 1.02, parts: ['Bottone', 'Filo'], inks: ['#38cfc0', WHITE], drawing: [
    fill(0, BALL), cut(...[[36, 36], [64, 36], [36, 64], [64, 64]].map(([x, y]) => circle(x!, y!, 9))), stroke(1, 7.4, 'M36 36L64 64', 'M64 36L36 64'), fine(cutLine(4, circle(50, 50, 39))),
  ] },
  hat: { name: 'Cappello', letters: ['O'], wide: 1.1, parts: ['Lettera', 'Cappello', 'Nastro'], inks: [WHITE, '#d98a4a', '#e2433a'], drawing: [
    fill(0, RING), HOLLOW, ...[cutLine(10, place(blob('-52,6 -30,-2! -24,-34 -12,-42 0,-36 12,-42 24,-34 30,-2! 52,6 30,15 0,18 -30,15', 0.34), 40, 11, 1, -13)), fill(1, place(blob('-52,6 -30,-2! -24,-34 -12,-42 0,-36 12,-42 24,-34 30,-2! 52,6 30,15 0,18 -30,15', 0.34), 40, 11, 1, -13))],
    fill(2, place(blob('-30,-2! -28,-14! 0,-9 28,-14! 30,-2! 0,4', 0.34), 40, 11, 1, -13)),
  ] },
  mask: { name: 'Maschera', letters: ['O', 'U'], wide: 1.02, parts: ['Viso', 'Metà in ombra', 'Guance e labbra'], inks: [WHITE, '#ffc9a0', '#f0483e'], drawing: [
    fill(0, blob('2,4! 26,11 50,13 74,11 98,4! 99,44 84,80 50,104 16,80 1,44', 0.36)), { ...fill(1, blob('2,4! 26,11 50,13 74,11 98,4! 99,44 84,80 50,104 16,80 1,44', 0.36)), inside: box(50, -10, 60, 130) },
    cut(blob('15,44! 22,33 32,32 42,42! 32,40 24,40', 0.34), blob('85,44! 78,33 68,32 58,42! 68,40 76,40', 0.34), blob('22,58! 36,66 50,68 64,66 78,58! 74,78 50,90 26,78', 0.36)), fill(2, blob('34,81! 42,75 50,74 58,75 66,81! 50,89', 0.34)), fine(fill(2, circle(17, 56, 5), circle(83, 56, 5))),
  ] },
  keyhole: { name: 'Serratura', letters: ['O'], wide: 1.02, parts: ['Piastra', 'Bordo', 'Viti'], inks: ['#ffc83d', '#ff9a2e', WHITE], drawing: [
    fill(1, BALL), fill(0, circle(50, 50, 38)), cut(circle(50, 40, 16), blob('43,46! 57,46! 65,79! 35,79!', 0.2)), fine(fill(2, circle(50, 6, 3), circle(50, 94, 3), circle(6, 50, 3), circle(94, 50, 3))),
  ] },
  clock: { name: 'Orologio', letters: ['O'], wide: 1.02, parts: ['Cassa', 'Lancette', 'Tacche'], inks: [WHITE, '#ff6a4d', '#ffb52e'], drawing: [
    fill(0, BALL), cut(circle(50, 50, 35)), fill(2, ...times(4, (i) => circle(...polar(50, 50, 28, i * 90), 3.4))), stroke(1, 8.4, 'M50 50V29'), stroke(1, 8.4, 'M50 50L63 59'), fill(1, circle(50, 50, 6.5)),
  ] },
  dice: { name: 'Dado da gioco', letters: ['O'], wide: 1.06, parts: ['Dado', 'Punto al centro'], inks: ['#ff5f5a', WHITE], drawing: [
    fill(0, place(blob('-48,-30 -47,-47 -30,-48! 30,-48! 47,-47 48,-30! 48,30! 47,47 30,48! -30,48! -47,47 -48,30! -48,-30!', 0.36), 50, 50, 1, -9)),
    cut(...[[-27, -27], [27, -27], [-27, 27], [27, 27]].map(([x, y]) => place(oval(x!, y!, 9), 50, 50, 1, -9)), circle(50, 50, 14)), fill(1, circle(50, 50, 8.4)),
  ] },
  palette: { name: 'Tavolozza', letters: ['O', 'Q'], wide: 1.14, parts: ['Tavolozza', 'Colore caldo', 'Colore freddo', 'Colore chiaro'], inks: [WHITE, '#ff5f5a', '#4db5ff', '#ffc42e'], drawing: [
    fill(0, blob('50,-2 82,8 105,36 104,62 90,72 76,72 72,82 72,96 56,102 26,96 2,74 -5,46 10,14', 0.36)), cut(oval(44, 58, 18, 16)),
    fill(1, circle(23, 35, 10)), fill(2, circle(49, 20, 10)), fill(3, circle(76, 32, 10)), fine(fill(1, circle(89, 53, 6))),
  ] },
  pin: { name: 'Segnaposto', letters: ['O', 'V'], wide: 1, parts: ['Segnaposto', 'Lato in ombra', 'Centro'], inks: ['#ff7a3d', '#e0482e', WHITE], drawing: [
    fill(0, blob('50,-10 78,-1 97,22 98,46 84,70 64,92 50,110! 36,92 16,70 2,46 3,22 22,-1', 0.36)), { ...fill(1, blob('50,-10 78,-1 97,22 98,46 84,70 64,92 50,110! 36,92 16,70 2,46 3,22 22,-1', 0.36)), inside: box(50, -20, 60, 140) }, cut(circle(50, 38, 25)), fill(2, circle(50, 38, 11)),
  ] },
  football: { name: 'Pallone', letters: ['O'], wide: 1.02, parts: ['Pallone', 'Toppe'], inks: [WHITE, '#38c987'], drawing: [
    fill(0, BALL), cut(polygon(times(5, (i) => polar(50, 50, 22, i * 72 - 90)))), { ...cut(...times(5, (i) => polygon([[11, -40], [15, -56], [-15, -56], [-11, -40], [0, -33.5]].map(([x, y]) => polar(50, 50, Math.hypot(x!, y!), (Math.atan2(y!, x!) * 180) / Math.PI + i * 72))))), inside: BALL },
    cutLine(5, ...times(5, (i) => polygon([polar(50, 50, 20, i * 72 - 90), polar(50, 50, 35, i * 72 - 90)]))), fill(1, polygon(times(5, (i) => polar(50, 50, 15.5, i * 72 - 90)))), { ...fill(1, ...times(5, (i) => polygon([[8, -44], [12, -60], [-12, -60], [-8, -44], [0, -39.5]].map(([x, y]) => polar(50, 50, Math.hypot(x!, y!), (Math.atan2(y!, x!) * 180) / Math.PI + i * 72))))), inside: BALL },
  ] },
  basketball: { name: 'Pallone da basket', letters: ['O'], wide: 1.02, parts: ['Pallone', 'Spicchi laterali'], inks: ['#ff8a3a', '#e25a26'], drawing: [
    fill(0, BALL), { ...fill(1, circle(-6, 34, 34), circle(106, 66, 34)), inside: BALL }, cutLine(5.4, circle(-6, 34, 34), circle(106, 66, 34), 'M36 -4C48 26 52 70 64 104', 'M-4 64C28 52 66 48 104 36'),
  ] },
  bubbles: { name: 'Bolla', letters: ['O'], wide: 1.22, parts: ['Bolla grande', 'Bolle piccole', 'Riflesso'], inks: ['#5cc8ff', '#a58bff', WHITE], drawing: [
    fill(0, circle(46, 54, 47)), cut(circle(46, 54, 27)), stroke(2, 6.4, `M${polar(46, 54, 37, 188).join(' ')}A37 37 0 0 1 ${polar(46, 54, 37, 246).join(' ')}`), fill(2, circle(...polar(46, 54, 37, 268), 3.4)),
    cut(circle(94, 12, 23)), fill(1, circle(94, 12, 17)), cut(circle(94, 12, 7)), fill(1, circle(106, 44, 6.4), circle(66, -10, 5)),
  ] },
  shell: { name: 'Conchiglia', letters: ['O'], wide: 1.12, parts: ['Guscio', 'Spira interna'], inks: ['#ff8a7a', '#ffd3b8'], drawing: [
    fill(0, blob('104,56! 107,92! 76,102 40,102 10,86 -4,54 6,20 36,0 68,4 88,26 90,56', 0.36)), fine(cutLine(4, 'M34 54L-6 52', 'M36 44L10 12', 'M46 36L46 -4', 'M58 38L82 14', 'M36 66L10 90', 'M48 72L44 106')),
    cutLine(6, blob('68,52 66,68 50,74 34,66 28,50 36,36 52,32 64,40', 0.36)), fill(1, blob('68,52 66,68 50,74 34,66 28,50 36,36 52,32 64,40', 0.36)), cutLine(6, 'M66 60C58 64 48 62 46 54C45 48 52 45 55 50'),
  ] },
  // Two at a time.
  glasses: { name: 'Occhiale', letters: ['OO'], wide: 2.3, parts: ['Montatura', 'Lenti', 'Riflessi'], inks: [WHITE, '#4db5ff', '#d8f0ff'], drawing: [
    stroke(0, 13, 'M36 44C42 34 58 34 64 44'), fill(0, circle(-9, 50, 50), circle(109, 50, 50)), fill(0, blob('-54,28! -72,22 -74,34 -58,46!', 0.3), blob('154,28! 172,22 174,34 158,46!', 0.3)), cut(circle(-9, 50, 34), circle(109, 50, 34)), fill(1, circle(-9, 50, 28), circle(109, 50, 28)),
    fine(stroke(2, 6, 'M-26 50L-10 32', 'M-14 58L4 38', 'M92 50L108 32', 'M104 58L122 38')),
  ] },
  chain: { name: 'Catena', letters: ['OO'], wide: 1.54, parts: ['Anello a sinistra', 'Anello a destra'], inks: [WHITE, '#ff9a2e'], drawing: [
    stroke(0, 19, oval(23, 50, 41)), cutLine(28, oval(77, 50, 41)), stroke(1, 19, oval(77, 50, 41)), { ...cutLine(28, oval(23, 50, 41)), inside: box(22, 50, 56, 54) }, { ...stroke(0, 19, oval(23, 50, 41)), inside: box(20, 49, 60, 56) },
  ] },
};
