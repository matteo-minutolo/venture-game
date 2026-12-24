import { circle, rect, sector } from '../../../geometry';
import { blob, box, cut, cutLine, fill, fine, oval, place, polar, polygon, stroke, times } from '../../pen';
import type { LetterSubject } from './info';

const WHITE = '#ffffff';
const STAR = polygon(times(10, (i) => polar(82, 18, (i % 2 === 0 ? 40 : 19), i * 36 - 78)));
/** Stands in for a round letter, or one with a round side. */
export const ROUND: Record<string, LetterSubject> = {
  // A bee as round as an O, in flight.
  bee: { name: 'Ape', letters: ['O'], wide: 1.12, parts: ['Corpo', 'Ali', 'Strisce, occhio e antenne'], inks: ['#ffc42e', WHITE, '#9a5426'], drawing: [
    fill(0, blob('88,40! 112,56! 88,70!', 0.2)),
    fill(0, circle(50, 52, 48)),
    ...[fill(2, box(46, 0, 15, 104)), fill(2, box(73, 0, 14, 104))].map((q) => ({ ...q, inside: circle(50, 52, 48) })),
    fill(2, circle(24, 45, 7)), fine(stroke(2, 4.5, 'M15 62C18 69 25 71 31 67')),
    stroke(2, 5, 'M26 10C24 0 18 -7 9 -9', 'M36 6C36 -3 32 -11 25 -16'),
    cutLine(9, blob('54,30! 40,8 44,-18 58,-26 70,-14 67,10', 0.36), blob('58,32! 66,8 84,-10 100,-8 102,8 84,24', 0.36)),
    fill(1, blob('54,30! 40,8 44,-18 58,-26 70,-14 67,10', 0.36)), cutLine(5, blob('58,32! 66,8 84,-10 100,-8 102,8 84,24', 0.36)), fill(1, blob('58,32! 66,8 84,-10 100,-8 102,8 84,24', 0.36)),
  ] },
  // The O stays whole, the star lands on its shoulder.
  star: { name: 'Stella', letters: ['O', 'Q'], wide: 1.12, parts: ['Anello', 'Stella', 'Faccia in ombra'], inks: [WHITE, '#ffc83d', '#ff9a2e'], drawing: [
    fill(0, oval(50, 50, 54, 51)), cut(oval(50, 50, 27, 25)),
    cutLine(11, STAR), cut(STAR), fill(1, STAR),
    fill(2, ...times(5, (i) => polygon([[82, 18], polar(82, 18, 40, i * 72 - 78), polar(82, 18, 19, i * 72 - 42)]))),
  ] },
  apple: { name: 'Mela', letters: ['O'], wide: 1.02, parts: ['Buccia', 'Foglia', 'Semi e gambo'], inks: ['#f0483e', '#58c26a', '#a9632f'], drawing: [
    stroke(2, 7, 'M50 16C50 4 48 -4 43 -10'), fill(1, blob('52,2! 58,-12 72,-18 86,-17! 82,-4 68,4', 0.36)),
    fill(0, blob('50,13! 64,5 84,8 98,28 97,56 82,86 64,101 50,96! 36,101 18,86 3,56 2,28 16,8 36,5', 0.36)),
    cut(blob('50,28! 68,38 73,58 62,76 50,82! 38,76 27,58 32,38', 0.36)),
    fill(2, blob('46,44! 46,62 41,67 37,60', 0.36), blob('54,44! 54,62 59,67 63,60', 0.36)),
  ] },
  lemon: { name: 'Limone', letters: ['O', 'Q'], wide: 1.12, parts: ['Buccia', 'Spicchi', 'Foglia'], inks: ['#ffcf24', '#fff0a0', '#4fb565'], drawing: [
    fill(2, blob('60,4! 64,-10 78,-18 94,-17! 90,-4 76,5', 0.36)),
    fill(0, blob('-6,52 -4,44 4,40 18,14 50,0 82,14 96,40 104,44 106,52 98,60 82,88 50,101 18,88 2,60', 0.33)), cut(oval(50, 50, 35)),
    fill(1, ...times(6, (i) => sector(...polar(50, 50, 4.4, i * 60 + 30), 27, i * 60 + 1, i * 60 + 59))),
  ] },
  // A pod bent into a C: the stalk closes it above, the tip below.
  chilli: { name: 'Peperoncino', letters: ['C'], wide: 0.98, parts: ['Buccia', 'Picciolo', 'Riflesso'], inks: ['#f0382e', '#57b85f', '#ff9a86'], drawing: [
    fill(0, blob('73,4! 40,-3 8,16 1,52 18,90 54,103 94,82! 62,82 38,70 33,50 44,31 76,31!', 0.36)),
    fill(1, blob('68,-1! 79,2 84,10 85,22 80,33 70,36! 72,28 66,24 70,17 64,10 70,6', 0.3)), stroke(1, 8, 'M82 14C90 13 95 8 97 0'),
    fine(stroke(2, 6, 'M15 58C13 42 20 26 34 17')),
  ] },
  cloud: { name: 'Nuvola', letters: ['O'], wide: 1.42, parts: ['Nuvola', 'Sole'], inks: [WHITE, '#ffc62e'], drawing: [
    fill(1, circle(94, 18, 21)), cutLine(9, circle(56, 38, 36)),
    fill(0, circle(56, 38, 38), circle(8, 68, 32), circle(94, 66, 34), box(8, 60, 86, 40)),
    cut(circle(56, 42, 17), circle(26, 66, 12), circle(80, 64, 13), box(26, 54, 54, 24)),
  ] },
  robot: { name: 'Robot', letters: ['O', 'D'], wide: 1.0, parts: ['Testa', 'Occhi', 'Antenna e orecchie'], inks: [WHITE, '#35d6c4', '#35d6c4'], drawing: [
    stroke(2, 6, 'M50 0V-10'), fill(2, circle(50, -15, 8), rect(-4, 36, 14, 30, 5), rect(90, 36, 14, 30, 5)),
    cutLine(5, rect(6, 0, 88, 100, 26)), fill(0, rect(6, 0, 88, 100, 26)), cut(rect(24, 26, 52, 36, 13)),
    fill(1, circle(39, 44, 7.6), circle(61, 44, 7.6)), fine(cutLine(5, 'M38 79H62')),
  ] },
  planet: { name: 'Pianeta', letters: ['O'], wide: 1.44, parts: ['Globo', 'Anello', 'Riflesso'], inks: ['#ff8a4c', WHITE, '#ffc49a'], drawing: [
    fill(0, circle(50, 50, 50)), { ...stroke(2, 8, 'M50 14A36 36 0 0 0 15 44'), fine: true },
    { ...cutLine(24, place(oval(0, 0, 72, 19), 50, 52, 1, -18)), inside: place(box(-120, 0, 240, 90), 50, 52, 1, -18) },
    { ...stroke(1, 12, place(oval(0, 0, 72, 19), 50, 52, 1, -18)), inside: `${place(box(-120, -1, 240, 90), 50, 52, 1, -18)}${place(box(-120, -60, 68, 62), 50, 52, 1, -18)}${place(box(52, -60, 68, 62), 50, 52, 1, -18)}` },
  ] },
  bicycle: { name: 'Bicicletta', letters: ['OO'], wide: 2.2, parts: ['Ruote', 'Telaio', 'Mozzi'], inks: [WHITE, '#ff6a3d', '#ff6a3d'], drawing: [
    fill(0, circle(-8, 50, 50), circle(108, 50, 50)), cut(circle(-8, 50, 32), circle(108, 50, 32)),
    cutLine(18, 'M-8 50L22 -6H84L48 50Z'), cutLine(18, 'M108 50L78 -22'),
    stroke(1, 9, 'M-8 50L22 -6H84L48 50Z', 'M48 50L16 -20', 'M108 50L78 -22H94'), stroke(1, 10, 'M4 -21H28'), fill(2, circle(-8, 50, 9), circle(108, 50, 9), circle(48, 50, 11)),
  ] },
  heart: { name: 'Cuore', letters: ['V', 'O'], wide: 1.12, parts: ['Cuore', 'Riflesso'], inks: ['#ff4560', '#ffb3b8'], drawing: [
    fill(0, blob('50,32! 57,9 74,-1 94,3 107,22 104,46 86,70 50,102! 14,70 -4,46 -7,22 6,3 26,-1 43,9', 0.36)),
    fine(stroke(1, 8, 'M9 36C6 25 11 16 21 14')),
  ] },
};
