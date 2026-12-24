import { circle, rect } from '../../../geometry';
import { blob, box, cut, cutLine, fill, fine, mirrored, oval, place, polar, polygon, stroke, times, type Part } from '../../pen';
import type { LetterSubject } from './info';

const WHITE = '#ffffff';
const both = (d: string) => d + mirrored(d);
const square = (part: Part): Part => ({ ...part, square: true });
const TOOTH = blob('50,10 66,0 86,0 101,16 100,40 90,64 84,96 76,102! 66,98 60,70 50,60 40,70 34,98 24,102! 16,96 10,64 0,40 -1,16 14,0 34,0', 0.36);
const strip = (a: number, x: number, y: number, w: number, h: number, r = 0) => place(r === 0 ? box(x, y, w, h) : `${box(x + r, y, w - 2 * r, h)}${oval(x + r, y + h / 2, r, h / 2)}${oval(x + w - r, y + h / 2, r, h / 2)}`, 50, 50, 1, a);

/** Stands in for a letter with slanting or curved strokes: A, N, M, X, S, and the U. */
export const SLOPES: Record<string, LetterSubject> = {
  network: { name: 'Rete', letters: ['A'], wide: 1.14, parts: ['Collegamenti', 'Nodo in alto', 'Nodi in basso'], inks: [WHITE, '#ff8a3d', '#4db5ff'], drawing: [
    stroke(0, 13, 'M50 12L9 88', 'M50 12L91 88', 'M27 58H73'), cut(circle(50, 11, 21), circle(9, 87, 19), circle(91, 87, 19)), fill(1, circle(50, 11, 17)), fill(2, circle(9, 87, 15), circle(91, 87, 15)),
  ] },
  flask: { name: 'Beuta', letters: ['A'], wide: 1.06, parts: ['Vetro', 'Liquido', 'Bolle'], inks: [WHITE, '#38cfa8', '#d5fff0'], drawing: [
    fill(0, rect(26, -6, 48, 13, 5), blob('35,2! 65,2! 65,32! 101,86 100,97 90,101! 10,101! 0,97 -1,86 35,32!', 0.22)), cut(polygon([[46, 8], [54, 8], [54, 35], [87, 86], [84, 90], [16, 90], [13, 86], [46, 35]])),
    fill(1, polygon([[34, 60], [66, 60], [82, 85], [80, 87], [20, 87], [18, 85]])), fill(2, circle(43, 74, 5), circle(58, 79, 4), circle(53, 66, 3)),
  ] },
  pylon: { name: 'Traliccio', letters: ['A'], wide: 1.04, parts: ['Traliccio', 'Isolatori'], inks: [WHITE, '#ffc42e'], drawing: [
    square(stroke(0, 13, 'M47 -3L10 101', 'M53 -3L90 101')), stroke(0, 8, 'M8 20H92'), stroke(0, 7, 'M33 48H67', 'M23 74H77'), fine(stroke(0, 5, 'M35 48L74 74', 'M65 48L26 74')), fill(1, circle(8, 31, 6.4), circle(92, 31, 6.4), circle(25, 31, 5), circle(75, 31, 5)),
  ] },
  hanger: { name: 'Gruccia', letters: ['A'], wide: 1.24, parts: ['Gruccia', 'Gancio'], inks: ['#ff9a4d', WHITE], drawing: [
    stroke(1, 8, 'M50 30V18C50 8 64 8 64 -4A14 14 0 0 0 36 -4'), stroke(0, 21, 'M50 38L100 89H0Z'), fine(cutLine(3.6, 'M6 90H94')),
  ] },
  dress: { name: 'Abito', letters: ['A'], wide: 1.04, parts: ['Abito', 'Cintura', 'Pieghe'], inks: ['#ff6a9a', WHITE, '#c93a72'], drawing: [
    fill(0, blob('30,-3! 38,-3! 42,10 50,16 58,10 62,-3! 70,-3! 72,20 66,40! 34,40! 28,20', 0.34)), fill(1, box(33, 42, 34, 7)), fill(0, blob('34,51! 66,51! 82,76 102,95! 76,102 50,104 24,102 -2,95! 18,76', 0.3)),
    fill(2, blob('44,60! 38,88 26,101! 34,102 44,103! 47,84', 0.3), blob('57,60! 62,88 74,101! 66,102 57,103! 54,84', 0.3)),
  ] },
  stairs: { name: 'Scala', letters: ['A'], wide: 1.04, parts: ['Montanti', 'Gradini'], inks: [WHITE, '#ff9a2e'], drawing: [
    fill(1, box(32, 32, 36, 10), box(24, 54, 52, 10), box(16, 76, 68, 10)), square(cutLine(23, 'M42 4L8 104', 'M58 4L92 104')), square(stroke(0, 15, 'M42 4L9 101', 'M58 4L91 101')), fill(0, rect(29, -3, 42, 15, 5)),
  ] },
  roof: { name: 'Tetto', letters: ['A'], wide: 1.2, parts: ['Tetto e comignolo', 'Muri', 'Finestra'], inks: ['#ff6a4d', WHITE, '#ffc42e'], drawing: [
    fill(0, box(74, 6, 15, 34)), fill(1, polygon([[50, 26], [90, 64], [90, 101], [10, 101], [10, 64]])), cut(blob('37,104! 37,82 43,74 50,72 57,74 63,82 63,104!', 0.34)), square(cutLine(28, 'M-4 65L50 12L104 65')), square(stroke(0, 19, 'M-4 60L50 8L104 60')), cut(circle(50, 52, 10)), fill(2, circle(50, 52, 6.6)),
  ] },
  paperPlane: { name: 'Aereo di carta', letters: ['A'], wide: 1.04, parts: ['Ala in luce', 'Ala in ombra', 'Piega'], inks: [WHITE, '#a9d8ff', '#4db5ff'], drawing: [
    fill(0, polygon([[50, -6], [38, 78], [-1, 98]])), fill(1, polygon([[50, -6], [101, 98], [62, 78]])), fill(2, polygon([[50, 4], [59, 79], [50, 104], [41, 79]])), cutLine(3, 'M50 -6L39.5 80L50 106', 'M50 -6L60.5 80L50 106'),
  ] },
  trend: { name: 'Andamento', letters: ['N'], wide: 1.12, parts: ['Primo tratto', 'Freccia'], inks: [WHITE, '#38cf8c'], drawing: [
    fill(0, polygon([[2, 0], [28, 0], [60, 53], [60, 100], [53, 100], [27, 58], [27, 100], [2, 100]])), cut(box(56.6, 10, 44, 96)), fill(1, box(61, 19, 25, 81), polygon([[73.5, -15], [101, 21], [46, 21]])),
  ] },
  pulse: { name: 'Battito', letters: ['M'], wide: 1.28, parts: ['Tracciato', 'Cuore'], inks: ['#ff5f6b', WHITE], drawing: [
    stroke(0, 20, 'M-8 89H8L25 14L50 84L75 14L92 89H108'), fill(1, blob('50,26! 53,17 62,18 63,28 58,37 50,45! 42,37 37,28 38,18 47,17', 0.36)),
  ] },
  tooth: { name: 'Dente', letters: ['M'], wide: 1.06, parts: ['Dente', 'Scintilla'], inks: [WHITE, '#4dd0ff'], drawing: [
    fill(0, TOOTH), fine(cutLine(5, 'M12 32C10 22 15 13 25 12')), cut(place(blob('0,-23! 4,-4 23,0! 4,4 0,23! -4,4 -23,0! -4,-4', 0.3), 94, 8)), fill(1, place(blob('0,-17! 3,-3 17,0! 3,3 0,17! -3,3 -17,0! -3,-3', 0.3), 94, 8)),
  ] },
  arches: { name: 'Arco', letters: ['M'], wide: 1.2, parts: ['Pietra', 'Chiavi di volta'], inks: ['#e8b87a', WHITE], drawing: [
    fill(0, box(-8, 0, 116, 100)), cut('M14 104V60A15 16 0 0 1 44 60V104Z', 'M56 104V60A15 16 0 0 1 86 60V104Z'), cutLine(3.4, 'M-10 17H110'),
    fine(cutLine(3.2, 'M10 0V17', 'M50 0V17', 'M90 0V17', 'M-10 60H13', 'M87 60H110')),
    ...[29, 71].flatMap((x) => { const d = polygon([[x - 7, 22], [x + 7, 22], [x + 4.4, 46], [x - 4.4, 46]]); return [cutLine(4, d), fill(1, d)]; }),
  ] },
  notes: { name: 'Nota musicale', letters: ['M'], wide: 1.12, parts: ['Gambi e barra', 'Teste'], inks: [WHITE, '#ff6a8a'], drawing: [
    fill(0, polygon([[17, 8], [101, -6], [101, 84], [84, 84], [84, 28], [34, 36.4], [34, 92], [17, 92]])), cut(place(oval(0, 0, 25, 19), 14, 88, 1, -20), place(oval(0, 0, 25, 19), 81, 82, 1, -20)), fill(1, place(oval(0, 0, 21, 15.4), 14, 88, 1, -20), place(oval(0, 0, 21, 15.4), 81, 82, 1, -20)),
  ] },
  plaster: { name: 'Cerotto', letters: ['X'], wide: 1.04, parts: ['Cerotto sotto', 'Cerotto sopra', 'Garza'], inks: ['#ffb98a', '#ff8a5c', WHITE], drawing: [
    fill(0, strip(48, -64, -15, 128, 30, 15)), cutLine(6, strip(-48, -64, -15, 128, 30, 15)), fill(1, strip(-48, -64, -15, 128, 30, 15)), fill(2, strip(-48, -14, -15, 28, 30)),
    fine(cut(...[-50, -40, -30, 30, 40, 50].flatMap((x) => [-6, 6].map((y) => place(oval(x, y, 2.2), 50, 50, 1, -48))), ...[-50, -40, -30, 30, 40, 50].flatMap((x) => [-6, 6].map((y) => place(oval(x, y, 2.2), 50, 50, 1, 48))))),
  ] },
  bow: { name: 'Papillon', letters: ['X'], wide: 1.16, parts: ['Fiocco', 'Pieghe', 'Nodo'], inks: ['#ff5f6b', '#b92c4c', WHITE], drawing: [
    fill(0, both(blob('-8,8! 10,8 34,24 50,40! 50,62! 34,76 10,92 -8,92! -1,70 -2,30', 0.32))), fill(1, both(blob('38,46! 14,36! 22,46', 0.3)), both(blob('38,56! 14,66! 22,56', 0.3))), cut(rect(32, 30, 36, 42, 12)), fill(2, rect(36, 34, 28, 34, 9)),
  ] },
  route: { name: 'Percorso', letters: ['S'], wide: 1.06, parts: ['Strada', 'Mezzeria', 'Arrivo'], inks: [WHITE, '#ff8a3d', '#ff5f5a'], drawing: [
    square(stroke(0, 27, 'M92 13.5H31A18.2 18.2 0 0 0 31 50H69A18.2 18.2 0 0 1 69 86.5H4')), square(stroke(1, 4.6, 'M12 86.5H26', 'M36 86.5H50', 'M60 86.5H70', 'M66 50H54', 'M46 50H34', 'M32 13.5H44', 'M54 13.5H62')),
    cutLine(10, blob('84,-26 98,-20 103,-7 96,6 84,20! 72,6 65,-7 70,-20', 0.36)), fill(2, blob('84,-26 98,-20 103,-7 96,6 84,20! 72,6 65,-7 70,-20', 0.36)), cut(circle(84, -7, 7)),
  ] },
  tube: { name: 'Provetta', letters: ['U'], wide: 0.9, parts: ['Vetro', 'Liquido', 'Bolle'], inks: [WHITE, '#a05cf0', '#e6d2ff'], drawing: [
    fill(0, rect(3, -3, 30, 13, 5), rect(67, -3, 30, 13, 5), 'M12 4H28V63A22 22 0 0 0 72 63V4H88V63A38 38 0 0 1 12 63Z'), fill(1, 'M32 46H68V63A18 18 0 0 1 32 63Z'), fill(2, circle(43, 60, 4.6), circle(56, 66, 3.6)), fill(1, circle(46, 34, 4.4), circle(57, 24, 3.4)),
  ] },
  magnet: { name: 'Magnete', letters: ['U'], wide: 0.98, parts: ['Ferro di cavallo', 'Punte', 'Scintille'], inks: ['#ff4f55', WHITE, '#ffc42e'], drawing: [
    fill(0, 'M2 28H31V54A19 19 0 0 0 69 54V28H98V54A48 48 0 0 1 2 54Z'), fill(1, box(2, 0, 29, 23), box(69, 0, 29, 23)), stroke(2, 5, 'M42 12L48 18L52 8L58 14'), fine(stroke(2, 5, 'M42 30L48 36L52 26L58 32')),
  ] },
  armchair: { name: 'Poltrona', letters: ['U'], wide: 1.08, parts: ['Poltrona', 'Cuscino', 'Piedi'], inks: ['#ff8a4d', WHITE, '#ffc42e'], drawing: [
    fill(2, polygon([[10, 90], [26, 90], [22, 104], [14, 104]]), polygon([[74, 90], [90, 90], [86, 104], [78, 104]])), fill(0, blob('-3,14 2,3 13,0 24,3 29,14! 29,74! 71,74! 71,14! 76,3 87,0 98,3 103,14! 103,84! 100,93 92,95! 8,95! 0,93 -3,84!', 0.34)), fill(1, rect(33, 52, 34, 18, 7)),
  ] },
  smile: { name: 'Sorriso', letters: ['U'], wide: 1.02, parts: ['Sorriso', 'Occhi'], inks: ['#ffc42e', WHITE], drawing: [
    fill(0, blob('0,30 1,20 14,15 27,21 29,32! 32,56 50,69 68,56 71,32! 73,21 86,15 99,20 100,30! 97,72 76,98 50,103 24,98 3,72', 0.36)), fill(1, circle(37, 4, 10), circle(63, 4, 10)),
  ] },
};
