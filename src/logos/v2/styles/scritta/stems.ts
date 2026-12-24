import { circle, rect, sector } from '../../../geometry';
import { blob, box, cut, cutLine, fill, fine, place, polygon, stroke, times } from '../../pen';
import type { LetterSubject } from './info';

const WHITE = '#ffffff';
const CAP = blob('-4,42 4,18 24,2 50,-4 76,2 96,18 104,42 96,52! 74,46 50,45 26,46 4,52!', 0.36);
const SOLE = blob('50,-2 68,6 74,26 70,46 64,58! 36,58! 28,46 26,26 32,6', 0.36);

const PADS = [blob('58,-3! 84,-2 95,4 97,14 94,27! 57,27!', 0.3), blob('58,103! 84,102 95,96 97,86 94,73! 57,73!', 0.3)];

/** Stands in for a letter with a straight stem: I, T, Y, L, E, F, H. */
export const STEMS: Record<string, LetterSubject> = {
  toggles: { name: 'Interruttore', letters: ['I'], wide: 0.56, parts: ['Interruttore', 'Pomello'], inks: ['#38cf8c', WHITE], drawing: [
    fill(0, rect(24, 0, 52, 100, 26)), fill(1, circle(50, 26, 18.5)), fine(cut(rect(46.4, 58, 7.2, 24, 3.6))),
  ] },
  capsule: { name: 'Capsula', letters: ['I'], wide: 0.5, parts: ['Metà alta', 'Metà bassa', 'Granelli'], inks: ['#ff5f6b', WHITE, '#ff9a2e'], drawing: [
    fill(0, 'M28 47V22A22 22 0 0 1 72 22V47Z'), fill(1, 'M28 53H72V78A22 22 0 0 1 28 78Z'), fine(stroke(1, 6, 'M38 34V23')),
    fill(2, circle(40, 65, 5), circle(57, 62, 5), circle(49, 76, 5), circle(62, 77, 5), circle(43, 89, 4.6), circle(57, 90, 4.6)),
  ] },
  syringe: { name: 'Siringa', letters: ['I'], wide: 0.5, parts: ['Cilindro e ago', 'Liquido', 'Stantuffo'], inks: [WHITE, '#36d1b0', '#4db5ff'], drawing: [
    fill(2, rect(32, -14, 36, 9, 4), box(45, -8, 10, 30)), fill(0, 'M28 10H72V74A10 10 0 0 1 62 84H56L52 114H48L44 84H38A10 10 0 0 1 28 74Z', rect(22, 6, 56, 10, 5)),
    cut('M37 22H63V70A6 6 0 0 1 57 76H43A6 6 0 0 1 37 70Z'), fill(2, box(40, 20, 20, 10)), fill(1, 'M40 38H60V69A4 4 0 0 1 56 73H44A4 4 0 0 1 40 69Z'), fine(cutLine(3, 'M53 47H62', 'M53 55H62', 'M53 63H62')),
  ] },
  pencil: { name: 'Matita', letters: ['I'], wide: 0.42, parts: ['Fusto', 'Fascia e legno', 'Gomma e punta'], inks: ['#ffc42e', WHITE, '#ff5f6b'], drawing: [
    fill(2, 'M32 8V1A8 8 0 0 1 40 -7H60A8 8 0 0 1 68 1V8Z'), fill(1, box(32, 11, 36, 8)), fill(0, box(32, 22, 36, 50)), cutLine(3, 'M44 22V72', 'M56 22V72'),
    fill(1, polygon([[32, 75], [68, 75], [58, 96], [42, 96]])), fill(2, polygon([[43.4, 99], [56.6, 99], [50, 113]])),
  ] },
  guitar: { name: 'Chitarra', letters: ['I'], wide: 0.62, parts: ['Cassa', 'Manico', 'Paletta, buca e ponte'], inks: ['#ff9a3d', WHITE, '#b8482e'], drawing: [
    fill(0, blob('50,38 66,42 70,54 67,64 78,74 80,90 68,102 50,105 32,102 20,90 22,74 33,64 30,54 34,42', 0.36)), fill(2, circle(50, 66, 9.5), rect(37, 87, 26, 6, 2)),
    cutLine(5, box(44, 6, 12, 48)), fill(1, box(43.4, 6, 13.2, 50)), fill(2, polygon([[39, -14], [61, -14], [57, 5], [43, 5]])), fill(1, circle(36, -9, 3.6), circle(64, -9, 3.6), circle(38, 0, 3.6), circle(62, 0, 3.6)), fine(cutLine(2.2, 'M43 16H57', 'M43 26H57', 'M43 36H57')),
  ] },
  footprint: { name: 'Orma di scarpa', letters: ['I'], wide: 0.54, parts: ['Suola', 'Tacco'], inks: [WHITE, '#ff8a3d'], drawing: [
    fill(0, SOLE), { ...cutLine(5, ...times(4, (i) => `M20 ${20 + i * 11}L50 ${12 + i * 11}L80 ${20 + i * 11}`)), inside: SOLE }, fill(1, blob('35,64! 65,64! 67,80 63,96 50,102 37,96 33,80', 0.34)), fine(cutLine(4.4, 'M42 76H58', 'M42 86H58')),
  ] },
  mushroom: { name: 'Fungo', letters: ['T'], wide: 1.12, parts: ['Cappella', 'Gambo e macchie'], inks: ['#f0433e', WHITE], drawing: [
    fill(1, blob('37,50! 63,50! 62,72 69,96 60,102 40,102 31,96 38,72', 0.34)), cutLine(5, CAP), fill(0, CAP),
    { ...fill(1, circle(30, 20, 9.5), circle(60, 12, 8), circle(79, 31, 8.4), circle(50, 33, 6.4), circle(8, 38, 6.6)), inside: CAP },
  ] },
  tshirt: { name: 'Maglietta', letters: ['T'], wide: 1.12, parts: ['Stoffa', 'Righe'], inks: ['#4db5ff', WHITE], drawing: [
    fill(0, blob('34,-2! 40,8 50,11 60,8 66,-2! 84,6 106,28! 90,46! 74,36! 74,100! 26,100! 26,36! 10,46! -6,28! 16,6', 0.36)), fill(1, box(26, 54, 48, 10), box(26, 72, 48, 10)), fine(cutLine(3.4, 'M14 16L24 34', 'M86 16L76 34')),
  ] },
  rainUmbrella: { name: 'Ombrello', letters: ['T'], wide: 1.14, parts: ['Spicchi colorati', 'Spicchi chiari', 'Asta e manico'], inks: ['#8d6bf0', '#cdbcff', WHITE], drawing: [
    stroke(2, 11, 'M50 40V90A12 12 0 0 0 74 90V86'), cutLine(5, 'M-6 50A56 56 0 0 1 106 50A9.4 9.4 0 0 0 87.4 50A9.4 9.4 0 0 0 68.8 50A18.8 12 0 0 0 31.2 50A9.4 9.4 0 0 0 12.6 50A9.4 9.4 0 0 0 -6 50Z'), stroke(2, 7, 'M50 -4V-11'),
    fill(0, 'M-6 50A56 56 0 0 1 106 50A18.6 11 0 0 0 68.8 50A18.8 12 0 0 0 31.2 50A18.6 11 0 0 0 -6 50Z'), fill(1, 'M31.2 50A19 56 0 0 1 50 -6A19 56 0 0 1 68.8 50A18.8 12 0 0 0 31.2 50Z'),
  ] },
  lamp: { name: 'Lampada', letters: ['T', 'I'], wide: 0.98, parts: ['Paralume', 'Asta e base', 'Catenella'], inks: ['#ffc42e', WHITE, '#ff7a3d'], drawing: [
    fill(1, box(43, 40, 14, 54), 'M26 101A12 12 0 0 1 38 89H62A12 12 0 0 1 74 101Z'), cut(box(0, 42, 100, 5)), fill(0, blob('27,-1! 73,-1! 98,42! 2,42!', 0.2)), stroke(2, 3.6, 'M72 48V60'), fill(2, circle(72, 63, 5)), fine(cutLine(4, 'M36 9L26 33')),
  ] },
  plug: { name: 'Spina elettrica', letters: ['Y'], wide: 0.94, parts: ['Corpo', 'Spinotti', 'Cavo'], inks: ['#ffb52e', WHITE, '#ff7a3d'], drawing: [
    fill(1, 'M18 0A7 7 0 0 1 32 0V32H18Z', 'M68 0A7 7 0 0 1 82 0V32H68Z'), fill(0, blob('4,29! 96,29! 96,40! 90,58 76,71 61,77! 39,77! 24,71 10,58 4,40!', 0.34)), cutLine(4, 'M36 79H64'), fill(2, box(39, 81, 22, 20)), fine(cutLine(3.4, 'M37 88H63', 'M37 95H63')),
  ] },
  molecule: { name: 'Molecola', letters: ['Y'], wide: 1.16, parts: ['Legami', 'Atomi in alto', 'Atomo al centro', 'Atomo in basso'], inks: [WHITE, '#4db5ff', '#ffb52e', '#ff6a6a'], drawing: [
    stroke(0, 13, 'M8 10L50 52L92 10', 'M50 52V88'), cut(circle(8, 10, 21), circle(92, 10, 21), circle(50, 52, 23), circle(50, 90, 18.5)), fill(1, circle(8, 10, 17), circle(92, 10, 17)), fill(2, circle(50, 52, 19)), fill(3, circle(50, 90, 14.6)),
  ] },
  sneaker: { name: 'Scarpa da ginnastica', letters: ['L'], wide: 1, parts: ['Tomaia', 'Suola e punta', 'Lacci'], inks: ['#ff5f5a', WHITE, WHITE], drawing: [
    fill(0, blob('4,2! 20,-3 44,4! 44,30 52,46! 66,58 82,62 97,82! 2,82! 7,40', 0.3)), fill(1, blob('76,82! 74,70 80,60! 94,66 98,82!', 0.34)), cutLine(4, 'M0 84H102'), fill(1, blob('0,86! 100,86! 99,96 92,102! 8,102! 1,96', 0.3)),
    stroke(2, 5, 'M30 18H46', 'M32 32H48', 'M40 46L54 42'), fine(cutLine(3.6, 'M8 12C18 9 30 10 42 14')),
  ] },
  comb: { name: 'Pettine', letters: ['E'], wide: 0.8, parts: ['Pettine', 'Riflesso'], inks: ['#ff8fab', WHITE], drawing: [
    fill(0, blob('14,-1! 82,-1! 87,8 82,17! 40,17! 40,83! 82,83! 87,92 82,101! 14,101! 10,50', 0.22), ...times(4, (i) => rect(36, 24.4 + i * 14, 44, 9, 4))), fine(stroke(1, 5, 'M23 22V54')),
  ] },
  barsRising: { name: 'Grafico', letters: ['E'], wide: 0.86, parts: ['Barra corta e asse', 'Barra media', 'Barra lunga'], inks: [WHITE, '#4db5ff', '#ffb52e'], drawing: [
    fill(0, box(8, 0, 18, 100), blob('26,0! 50,0! 56,13 50,26! 26,26!', 0.3)), fill(1, blob('30,37! 68,37! 74,50 68,63! 30,63!', 0.3)), fill(2, blob('30,74! 88,74! 94,87 88,100! 30,100!', 0.3)),
  ] },
  piano: { name: 'Pianoforte', letters: ['E'], wide: 0.8, parts: ['Tasti bianchi', 'Tasti neri'], inks: [WHITE, '#8d6bf0'], drawing: [
    fill(0, rect(10, 0, 80, 100, 6)), cutLine(3.2, 'M8 33.3H92', 'M8 66.7H92'), cut(box(38, 23, 60, 20.6), box(38, 56.4, 60, 20.6)), fill(1, 'M43 27H90V39.6H43Z', 'M43 60.4H90V73H43Z'),
  ] },
  flag: { name: 'Bandiera', letters: ['F', 'P'], wide: 0.96, parts: ['Asta', 'Bandiera grande', 'Bandiera piccola'], inks: [WHITE, '#ff6a4d', '#ffb52e'], drawing: [
    fill(0, box(6, -4, 17, 105), circle(14.5, -8, 11)), fill(1, blob('27,0! 44,-5 60,3 78,4 100,-3! 88,16! 98,33! 78,39 60,36 44,29 27,34!', 0.34)), fill(2, blob('27,44! 42,40 56,46 76,43! 67,55! 74,69! 56,71 42,64 27,68!', 0.34)),
  ] },
  soundwave: { name: 'Onda sonora', letters: ['H'], wide: 1.04, parts: ['Onde alte', 'Onde basse'], inks: [WHITE, '#ff6a8a'], drawing: [
    fill(0, rect(-1, 0, 22, 100, 11), rect(79, 0, 22, 100, 11)), fill(1, rect(26, 36, 12, 28, 6), rect(44, 26, 12, 48, 6), rect(62, 36, 12, 28, 6)),
  ] },
  puzzle: { name: 'Puzzle', letters: ['H'], wide: 1.14, parts: ['Pezzo', 'Incastro'], inks: ['#38c987', '#ffc42e'], drawing: [
    fill(1, circle(97, 50, 14.5), box(80, 42, 12, 16)), cutLine(4, 'M88 30V70'), fill(0, rect(-3, 0, 90, 100, 6)), cut(circle(42, 25, 15.5)), cut(circle(42, 75, 15.5)), cut(polygon([[34, -4], [50, -4], [48, 25], [36, 25]])), cut(polygon([[36, 75], [48, 75], [50, 104], [34, 104]])),
  ] },
  phone: { name: 'Telefono', letters: ['C'], wide: 0.94, parts: ['Cornetta', 'Padiglioni'], inks: ['#ff5f5a', WHITE], drawing: [
    fill(0, sector(56, 50, 54, 72, 288, 31)), ...PADS.flatMap((pad, k) => [fill(0, pad), cutLine(5, `M52 ${k === 0 ? 27 : 73}H104`), fill(1, rect(56, k === 0 ? 30 : 63, 40, 7, 3))]),
  ] },
  playBars: { name: 'Riproduzione', letters: ['D'], wide: 0.94, parts: ['Triangolo', 'Barre'], inks: ['#8d6bf0', WHITE], drawing: [
    stroke(0, 26, 'M18 14L84 50L18 86Z'), fill(0, polygon([[18, 14], [84, 50], [18, 86]])), cut(rect(17, 27, 9, 46, 4.5), rect(32, 34, 9, 32, 4.5), rect(47, 41, 9, 18, 4.5)), fill(1, circle(68, 50, 4.6)),
  ] },
  tag: { name: 'Cartellino', letters: ['D'], wide: 1, parts: ['Cartellino', 'Spago'], inks: ['#38cfa8', WHITE], drawing: [
    fill(0, blob('12,0! 56,0! 66,6 97,43 97,57 66,94 56,100! 12,100! 3,96 1,88! 1,12! 3,4', 0.34)), cut(circle(56, 50, 17)), stroke(1, 6, 'M56 50C70 60 88 34 104 26'), fine(cutLine(5, 'M18 26V74')),
  ] },
};
