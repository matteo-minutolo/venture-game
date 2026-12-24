import { circle, rect } from '../../../geometry';
import { blob, box, cut, cutLine, fill, fine, mirrored, polar, polygon, stroke, times } from '../../pen';
import type { LetterSubject } from './info';

const WHITE = '#ffffff';
const both = (d: string) => d + mirrored(d);
const star = (r: number, k: number) => times(10, (i) => polar(50, 55, i % 2 === 0 ? r : r * k, i * 36 - 90));

/** Stands in for a letter made of stems and arms. */
export const STRAIGHT: Record<string, LetterSubject> = {
  penguin: { name: 'Pinguino', letters: ['I'], wide: 0.62, parts: ['Mantello', 'Petto', 'Becco e zampe'], inks: ['#5aa9f0', WHITE, '#ffa62e'], drawing: [
    fill(2, blob('24,100! 26,91 36,89 48,94! 48,100!', 0.3), blob('76,100! 74,91 64,89 52,94! 52,100!', 0.3)),
    fill(0, blob('50,-2 68,6 73,24 80,52 76,82 62,95 38,95 24,82 20,52 27,24 32,6', 0.36), both(blob('27,30! 17,46 12,66 17,76 25,62', 0.34))),
    fill(1, blob('50,24! 57,14 67,18 67,32 72,56 67,80 50,89 33,80 28,56 33,32 33,18 43,14', 0.34)),
    cut(circle(42, 25, 3.4), circle(58, 25, 3.4)), fill(2, polygon([[43, 32], [57, 32], [50, 42]])),
  ] },
  // Two leaves on a stem: the arms of the Y.
  leaf: { name: 'Foglia', letters: ['Y'], wide: 1.06, parts: ['Foglia sinistra', 'Foglia destra', 'Gambo'], inks: ['#57c267', '#2f9e5b', WHITE], drawing: [
    fill(2, blob('38,100! 39,70 34,56! 50,48! 66,56! 61,70 62,100!', 0.3)), cutLine(5, 'M50 62C44 40 24 24 -3 0', 'M50 62C56 40 76 24 103 0'),
    fill(0, blob('-4,0! 26,-2 46,14 50,58! 20,54 2,34', 0.36)), fill(1, blob('104,0! 74,-2 54,14 50,58! 80,54 98,34', 0.36)),
    fine(cutLine(4, 'M12 13C28 22 40 34 47 52', 'M88 13C72 22 60 34 53 52')),
  ] },
  pizza: { name: 'Pizza', letters: ['V', 'A'], wide: 1.18, parts: ['Formaggio', 'Crosta', 'Salame'], inks: ['#ffc845', '#e0813a', '#dc3b32'], drawing: [
    fill(0, blob('2,16! 98,16! 62,93 50,102 38,93', 0.2)),
    fill(1, rect(-8, 0, 116, 22, 11)), cutLine(4, 'M4 24H96'),
    fill(2, circle(33, 40, 9.5), circle(62, 46, 9.5), circle(48, 72, 8)),
  ] },
  // The cone is an open V, the scoop fills it.
  iceCream: { name: 'Gelato', letters: ['V'], wide: 1.1, parts: ['Cialda', 'Pallina', 'Ciliegia'], inks: ['#ffcf8a', '#ff8fab', '#e23b4e'], drawing: [
    fill(2, circle(50, -14, 8)), fill(1, 'M12 32A38 38 0 0 1 88 32Z', blob('10,30! 90,30! 86,42 74,44 66,37 58,48 46,46 38,37 28,45 15,42', 0.34)),
    cutLine(5, 'M-6 30L4 30L50 96L96 30H106'),
    fill(0, polygon([[-4, 30], [22, 30], [50, 66], [78, 30], [104, 30], [60, 102], [40, 102]])),
    fine(cutLine(3.4, 'M8 38L46 100', 'M92 38L54 100', 'M32 52L20 66', 'M44 68L31 82', 'M68 52L80 66', 'M56 68L69 82')),
  ] },
  beer: { name: 'Birra', letters: ['U'], wide: 1.12, parts: ['Boccale', 'Birra', 'Schiuma'], inks: [WHITE, '#ffb52e', '#fff1cf'], drawing: [
    stroke(0, 12, 'M78 34H88A12 12 0 0 1 100 46V62A14 14 0 0 1 86 76H78'),
    fill(0, 'M2 20H82V84A16 16 0 0 1 66 100H18A16 16 0 0 1 2 84Z'), cut(box(21, 14, 42, 66)),
    fill(1, 'M26 30H58V69A6 6 0 0 1 52 75H32A6 6 0 0 1 26 69Z'),
    cutLine(7, 'M2 20H82', circle(14, 6, 13), circle(40, 0, 17), circle(68, 6, 14)), fill(2, circle(14, 7, 14), circle(40, 0, 18), circle(68, 6, 15), rect(0, 8, 84, 16, 8), rect(30, 14, 14, 30, 7)),
  ] },
  chefHat: { name: 'Cappello da cuoco', letters: ['T'], wide: 1.12, parts: ['Cappello', 'Fascia'], inks: [WHITE, '#ff6b4a'], drawing: [
    fill(0, circle(50, 22, 27), circle(17, 30, 23), circle(83, 30, 23), blob('26,40! 74,40! 69,60 68,80! 32,80! 31,60', 0.3)),
    fill(1, 'M30 82H70V94A6 6 0 0 1 64 100H36A6 6 0 0 1 30 94Z'), fine(cutLine(4, 'M43 74V54', 'M57 74V54')), cutLine(4, 'M28 81H72'),
  ] },
  hammer: { name: 'Martello', letters: ['T'], wide: 1.06, parts: ['Testa', 'Manico'], inks: [WHITE, '#ff7a3d'], drawing: [
    fill(1, blob('40,20! 60,20! 60,56 64,92! 58,101 42,101 36,92! 40,56', 0.3)), cutLine(5, 'M32 32H68'),
    fill(0, box(-4, -3, 22, 36), box(16, 3, 22, 24), blob('36,0! 64,0! 86,2 105,28! 82,20 66,32! 36,32!', 0.3)), cut(box(18.4, 0, 3.4, 30)),
  ] },
  // Seen from the side: the screen is the stem, the keyboard the foot.
  laptop: { name: 'Computer', letters: ['L'], wide: 0.84, parts: ['Scocca', 'Schermo', 'Tasti'], inks: [WHITE, '#4d9bff', '#4d9bff'], drawing: [
    fill(0, polygon([[6, 0], [46, 12], [46, 76], [94, 76], [94, 86], [86, 100], [6, 100]])),
    cut(polygon([[13, 11], [39, 18.6], [39, 70], [13, 70]])), fill(1, polygon([[17, 17], [35, 22.2], [35, 66], [17, 66]])),
    fine(cutLine(3.6, 'M12 77H46')), fill(2, ...times(4, (i) => box(48 + i * 11, 66, 7.4, 7))),
  ] },
  bolt: { name: 'Fulmine', letters: ['I'], wide: 0.76, parts: ['Metà alta', 'Metà bassa'], inks: ['#ffd23f', '#ff9f1c'], drawing: [
    fill(0, polygon([[40, 0], [84, 0], [64, 38], [55, 58], [14, 58]])), fill(1, polygon([[59, 38], [88, 38], [26, 104], [41, 58], [50, 58]])),
  ] },
  star: { name: 'Stella', letters: ['A'], wide: 1.12, parts: ['Stella', 'Faccia in ombra'], inks: ['#ffc83d', '#ff9a2e'], drawing: [
    fill(0, polygon(star(56, 0.46))), fill(1, ...times(5, (i) => polygon([[50, 55], polar(50, 55, 56, i * 72 - 90), polar(50, 55, 25.8, i * 72 - 54)]))),
    cut(polygon([[50, 70], [84, 104], [16, 104]])),
  ] },
  airplane: { name: 'Aereo', letters: ['A'], wide: 1.16, parts: ['Fusoliera', 'Ali', 'Coda'], inks: [WHITE, '#4db5ff', '#ff6b57'], drawing: [
    fill(1, both(blob('46,28! 50,28! 50,70! 42,68! -6,92! -4,80 8,68', 0.2))), fill(2, both(polygon([[50, 74], [44, 78], [26, 98], [50, 94]]))),
    cutLine(5, blob('50,-4 60,14 60,60 54,102 46,102 40,60 40,14', 0.3)), fill(0, blob('50,-4 60,14 60,60 54,102 46,102 40,60 40,14', 0.3)),
    fine(cut(blob('43,16! 50,12 57,16! 56,22 44,22', 0.3))),
  ] },
};
