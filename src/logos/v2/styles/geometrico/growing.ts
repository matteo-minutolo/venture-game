import { circle, rect, regular, sector, turn } from '../../../geometry';
import { cut, cutLine, fill, fine, polar, polygon, stroke, times } from '../../pen';
import type { Subject } from './info';

const GRAPES = [[20, 38], [40, 38], [60, 38], [80, 38], [30, 55.5], [50, 55.5], [70, 55.5], [40, 73], [60, 73], [50, 90.5]] as const;

/** Plants and food. */
export const GROWING: Record<string, Subject> = {
  leaf: { name: 'Foglia', parts: ['Metà in luce', 'Metà in ombra', 'Nervature chiare', 'Gambo'], inks: ['#5cc46b', '#1f8a5b', '#d8f3a6', '#a9713a'], drawing: [
    stroke(3, 6, 'M26 74L6 94'),
    fill(0, 'M92 8H50A34 34 0 0 0 16 42V84Z'), fill(1, 'M92 8V50A34 34 0 0 1 58 84H16Z'),
    fill(2, 'M38 62V36A26 26 0 0 1 38 62Z', 'M58 42V16A26 26 0 0 1 58 42Z'),
    fill(2, 'M38 62H64A26 26 0 0 0 38 62Z', 'M58 42H84A26 26 0 0 0 58 42Z'),
    fine(cutLine(2.4, 'M16 84L92 8')),
  ] },
  sunflower: { name: 'Girasole', parts: ['Petali', 'Gambo e foglie', 'Semi chiari', 'Cuore'], inks: ['#ffc62e', '#2f9a5c', '#ffb066', '#6b3219'], drawing: [
    fill(1, 'M47 60H53V98H47Z', 'M53 98V88A22 22 0 0 1 75 76H81A24 24 0 0 1 57 98Z', 'M47 98V88A22 22 0 0 0 25 76H19A24 24 0 0 0 43 98Z'),
    cut(circle(50, 36, 27)),
    fill(0, times(14, (i) => turn('M50 24A15 15 0 0 1 50 0A15 15 0 0 1 50 24Z', (i * 360) / 14, 50, 36)).join('')),
    fill(0, circle(50, 36, 21)), fill(3, circle(50, 36, 18)),
    fine(fill(2, circle(50, 36, 2.2), ...times(6, (i) => circle(...polar(50, 36, 6.6, i * 60), 1.8)), ...times(12, (i) => circle(...polar(50, 36, 12.6, i * 30 + 15), 1.6)))),
  ] },
  grapes: { name: 'Uva', parts: ['Acini', 'Acini in ombra', 'Riflessi e foglia', 'Tralcio'], inks: ['#9b5de5', '#6a34ad', '#8fd16a', '#a9713a'], drawing: [
    stroke(3, 5.5, 'M50 30V12A10 10 0 0 0 40 2H34'),
    fill(2, 'M53 26A24 24 0 0 1 77 2H86V11A24 15 0 0 1 62 26Z'),
    fill(0, ...GRAPES.map(([x, y]) => circle(x, y, 9.4))),
    fill(1, ...GRAPES.map(([x, y]) => sector(x, y, 9.4, -45, 135))),
  ] },
  apple: { name: 'Mela', parts: ['Buccia in luce', 'Buccia in ombra e gambo', 'Polpa e foglia', 'Semi'], inks: ['#f0553f', '#b52a37', '#fff0cf', '#5a2418'], drawing: [
    fill(0, 'M50 24H30A26 26 0 0 0 4 50A48 48 0 0 0 40 98A14 14 0 0 0 50 94Z'),
    fill(1, 'M50 24H70A26 26 0 0 1 96 50A48 48 0 0 1 60 98A14 14 0 0 1 50 94Z'),
    fill(2, 'M50 34A24 30 0 0 1 50 86A24 30 0 0 1 50 34Z'),
    fill(3, 'M47 48V68A11 11 0 0 1 47 48Z', 'M53 48V68A11 11 0 0 0 53 48Z'),
    fill(1, 'M47 24A20 20 0 0 0 38 6L43 2A24 24 0 0 1 53 24Z'), fill(2, 'M56 20A20 20 0 0 1 76 0H84A22 22 0 0 1 62 20Z'),
  ] },
  lemon: { name: 'Limone', parts: ['Buccia', 'Spicchi', 'Parte bianca', 'Foglia'], inks: ['#ffd22e', '#ffb400', '#fffbe0', '#3aa564'], drawing: [
    fill(3, 'M40 24A24 24 0 0 1 64 0H76A26 26 0 0 1 50 24Z'),
    fill(0, 'M2 48A8 8 0 0 1 9 42A46 40 0 0 1 81 40A8 8 0 0 1 94 48L88 60A46 40 0 0 1 10 62Z'),
    cut(circle(60, 66, 36)),
    fill(0, circle(60, 66, 33)), fill(2, circle(60, 66, 28)),
    fill(1, ...times(8, (i) => { const [x, y] = polar(60, 66, 3.6, i * 45 + 22.5); return sector(x, y, 20.5, i * 45 + 3, i * 45 + 42); })),
  ] },
  chilli: { name: 'Peperoncino', parts: ['Buccia', 'Lato in ombra', 'Calice e riflesso', 'Picciolo'], inks: ['#f0402f', '#b01e30', '#6cc262', '#2f8a4e'], drawing: [
    fill(0, 'M46 30H86A64 64 0 0 1 6 96A62 62 0 0 0 46 30Z'),
    fill(1, 'M66 30H86A64 64 0 0 1 6 96A72 72 0 0 0 66 30Z'),
    fill(2, 'M42 32A24 24 0 0 1 90 32A8 8 0 0 1 74 32A8 8 0 0 1 58 32A8 8 0 0 1 42 32Z'),
    stroke(3, 7, 'M66 10A14 14 0 0 1 80 -1'),
  ] },
  pizza: { name: 'Pizza', parts: ['Formaggio', 'Crosta', 'Basilico', 'Salame'], inks: ['#ffc94d', '#d9793a', '#3aa564', '#d83a34'], drawing: [
    fill(0, 'M10 22A92 92 0 0 1 90 22L50 100Z'),
    fill(1, 'M4 20A96 96 0 0 1 96 20A7 7 0 0 1 88 29A86 86 0 0 0 12 29A7 7 0 0 1 4 20Z'),
    { ...fill(3, circle(35, 40, 9.5), circle(66, 45, 9.5), circle(50, 72, 8.5)), inside: polygon([[10, 22], [90, 22], [50, 100]]) },
    fill(2, 'M46 58A14 14 0 0 1 46 40A14 14 0 0 1 46 58Z', 'M53 34H67A14 14 0 0 1 53 34Z'),
    fine(cutLine(2.2, 'M12.6 26.6A88 88 0 0 1 87.4 26.6')),
  ] },
  iceCream: { name: 'Gelato', parts: ['Pallina a sinistra', 'Pallina a destra', 'Cialda e pallina in alto', 'Righe e ciliegia'], inks: ['#ff8fa8', '#7ed6c3', '#ffd79a', '#c4512f'], drawing: [
    stroke(3, 2.4, 'M50 9A12 12 0 0 1 60 -2'), fill(3, circle(50, 11, 7)),
    fill(2, 'M31 34A19 19 0 0 1 69 34Z'),
    fill(0, 'M10 54A20 20 0 0 1 50 54Z'), fill(1, 'M50 54A20 20 0 0 1 90 54Z'), fill(0, 'M30 34H50V54H30Z'), fill(1, 'M50 34H70V54H50Z'),
    fill(2, polygon([[18, 58], [82, 58], [50, 104]])),
    { ...stroke(3, 2.4, 'M34 58L66 90', 'M50 58L74 82', 'M66 58L34 90', 'M50 58L26 82', 'M66 58L82 74', 'M34 58L18 74'), inside: polygon([[18, 58], [82, 58], [50, 104]]) },
  ] },
  cloud: { name: 'Nuvola', parts: ['Corpo', 'Cupola', 'Lato in luce', 'Gocce'], inks: ['#6fb1f2', '#3f7bd6', '#e2f1ff', '#35d0d8'], drawing: [
    fill(1, 'M26 42A24 24 0 0 1 74 42V66H26Z'), fill(2, 'M26 42A24 24 0 0 1 50 18V42Z'),
    fill(0, 'M22 30A18 18 0 0 0 22 66H78A15 15 0 0 0 78 36V36H50V42H40A18 18 0 0 0 22 30Z'),
    fill(2, 'M4 48A18 18 0 0 1 22 30V48Z'),
    fill(3, ...[24, 50, 76].map((x, i) => { const y = i === 1 ? 80 : 74; return `M${x} ${y}L${x + 5} ${y + 7}A7 7 0 1 1 ${x - 5} ${y + 7}Z`; })),
  ] },
  bolt: { name: 'Fulmine', parts: ['Punta alta', 'Punta bassa', 'Incrocio', 'Disco'], inks: ['#ffd23f', '#ff9f1c', '#fff3bf', '#3d4fd8'], drawing: [
    fill(3, circle(50, 50, 44)), cutLine(8, polygon([[62, 0], [18, 56], [46, 56], [38, 100], [82, 44], [54, 44]])),
    fill(0, polygon([[62, 0], [18, 56], [50, 56], [54, 44]])), fill(1, polygon([[38, 100], [82, 44], [50, 44], [46, 56]])),
    fill(2, polygon([[50, 44], [54, 44], [50, 56], [46, 56]])),
  ] },
  sun: { name: 'Sole', parts: ['Disco', 'Raggi', 'Quarto in luce', 'Quarto in ombra'], inks: ['#ffc62e', '#ff8b2b', '#fff0b0', '#e85d3a'], drawing: [
    fill(1, ...times(8, (i) => turn(polygon([[41, 20], [59, 20], [50, 0]]), i * 45))),
    fill(0, ...times(8, (i) => turn('M44 16A6 6 0 0 1 56 16Z', i * 45 + 22.5))),
    fill(0, circle(50, 50, 26)), fill(2, sector(50, 50, 26, 180, 270)), fill(3, sector(50, 50, 26, 0, 90)), fill(1, circle(50, 50, 10)),
  ] },
  moon: { name: 'Luna', parts: ['Falce', 'Lato in ombra', 'Stelle', 'Crateri'], inks: ['#ffe08a', '#e8a63a', '#fff6d6', '#c07a28'], drawing: [
    fill(1, circle(46, 50, 46)), { ...fill(0, circle(38, 50, 46)), inside: circle(46, 50, 46) },
    cut(circle(66, 40, 36)),
    fill(3, circle(20, 58, 6), circle(36, 78, 4.4), circle(16, 38, 3.4)),
    fill(2, 'M66 20A20 20 0 0 0 86 40A20 20 0 0 0 66 60A20 20 0 0 0 46 40A20 20 0 0 0 66 20Z', 'M90 10A9 9 0 0 0 99 19A9 9 0 0 0 90 28A9 9 0 0 0 81 19A9 9 0 0 0 90 10Z'),
  ] },
  star: { name: 'Stella', parts: ['Facce in luce', 'Facce in ombra', 'Centro', 'Bottone'], inks: ['#ffc83d', '#ef8a24', '#fff0bd', '#c9452c'], drawing: [
    ...times(2, (k) => fill(k, ...times(5, (i) => { const [a, b] = [polar(50, 53, 53, i * 72 - 90), polar(50, 53, 22, i * 72 - 90 + (k === 0 ? -36 : 36))]; return polygon([[50, 53], a, b]); }))),
    fill(2, regular(5, 22, 50, 53, 90)), fill(3, circle(50, 53, 9)),
  ] },
  flame: { name: 'Fuoco', parts: ['Lingua grande', 'Lingua piccola', 'Fiamma interna', 'Cuore'], inks: ['#ff7a2f', '#e23b35', '#ffcf4a', '#fff4cf'], drawing: [
    fill(1, 'M20 24A34 34 0 0 1 50 58V98A36 36 0 0 1 14 62A52 52 0 0 0 20 24Z'),
    fill(0, 'M46 0A44 44 0 0 1 84 44A22 22 0 0 0 86 30A50 50 0 0 1 50 98A36 36 0 0 1 28 62A46 46 0 0 0 46 0Z'),
    fill(2, 'M54 44A30 30 0 0 1 72 72A22 22 0 0 1 28 76A34 34 0 0 0 54 44Z'),
    fill(3, 'M50 70A14 14 0 0 1 50 98A14 14 0 0 1 50 70Z'),
  ] },
  planet: { name: 'Pianeta', parts: ['Globo', 'Fasce', 'Anello', 'Luna'], inks: ['#ff8f5a', '#d94f5c', '#ffe1a0', '#7fd0e8'], drawing: [
    fill(0, circle(50, 50, 32)),
    { ...fill(1, turn(rect(10, 50, 80, 9), -24), turn(rect(10, 66, 80, 20), -24)), inside: circle(50, 50, 32) },
    { ...fill(2, turn(rect(10, 28, 80, 5), -24)), inside: circle(50, 50, 32) },
    { ...cutLine(13, turn('M2 50A48 14 0 1 0 98 50A48 14 0 1 0 2 50Z', -24)), inside: turn('M-10 50H110V120H-10Z', -24) },
    { ...stroke(2, 6.5, turn('M2 50A48 14 0 1 0 98 50A48 14 0 1 0 2 50Z', -24)), inside: `${turn('M-10 50H110V120H-10Z', -24)}${turn('M-10 20H20.6V51H-10Z', -24)}${turn('M79.4 20H110V51H79.4Z', -24)}` },
    fill(3, circle(20, 14, 7)),
  ] },
};
