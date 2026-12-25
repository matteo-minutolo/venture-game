import { circle, flip, rect, sector, turn } from '../../../geometry';
import { cut, cutLine, fill, fine, polygon, stroke, times, type Point } from '../../pen';
import type { Subject } from './info';

const hex = (r: number, i: number): Point => [50 + r * Math.cos((i * Math.PI) / 3 - Math.PI / 2), 50 + r * Math.sin((i * Math.PI) / 3 - Math.PI / 2)];
/** One of the three faces of a cube seen from its corner: 0 at the top, 1 at the bottom right, 2 at the bottom left. */
const face = (r: number, i: number) => polygon([[50, 50], hex(r, i * 2 - 1), hex(r, i * 2), hex(r, i * 2 + 1)]);
const STRAND = 'M27 1C27 19 73 17 73 34C73 51 27 49 27 66C27 83 73 81 73 99';

/** Computers, numbers and sound. */
export const SIGNS: Record<string, Subject> = {
  brackets: { name: 'Parentesi', parts: ['Bracci in luce', 'Bracci in ombra', 'Barra in luce', 'Barra in ombra'], inks: ['#46d3c4', '#1c8b94', '#ffc845', '#ff8b3d'], drawing: [
    fill(0, polygon([[0, 50], [32, 18], [32, 40], [22, 50]]), polygon([[78, 50], [68, 40], [68, 18], [100, 50]])),
    fill(1, polygon([[0, 50], [22, 50], [32, 60], [32, 82]]), polygon([[78, 50], [100, 50], [68, 82], [68, 60]])),
    fill(2, polygon([[51, 10], [66, 10], [55.5, 50], [40.5, 50]])), fill(3, polygon([[59.5, 50], [44.5, 50], [34, 90], [49, 90]])),
  ] },
  prompt: { name: 'Terminale', parts: ['Schermo', 'Barra in alto', 'Freccia', 'Cursore e bottoni'], inks: ['#2f3f96', '#6f8dff', '#7df0b4', '#ffb547'], drawing: [
    fill(0, 'M0 30H100V80A10 10 0 0 1 90 90H10A10 10 0 0 1 0 80Z'), fill(1, 'M10 10H90A10 10 0 0 1 100 20V28H0V20A10 10 0 0 1 10 10Z'),
    fill(3, circle(11, 19, 3.8), circle(22, 19, 3.8), circle(33, 19, 3.8)),
    fill(2, polygon([[14, 40], [28, 40], [47, 59], [28, 78], [14, 78], [33, 59]])), fill(3, rect(54, 68, 30, 10)),
  ] },
  // A square that comes apart towards one corner.
  pixels: { name: 'Pixel', parts: ['Quadretti scuri', 'Quadretti medi', 'Quadretti chiari', 'Quadretti accesi'], inks: ['#3d4fd8', '#6f8dff', '#ff6b7d', '#ffd23f'], drawing: [
    ...[[0, [0, 4], [1, 4], [2, 4], [0, 3], [1, 2]], [1, [0, 2], [1, 3], [3, 4], [2, 3]], [2, [0, 1], [2, 2], [4, 4], [3, 3]], [3, [1, 1]]].map(([c, ...at]) => fill(c as number, ...(at as [number, number][]).map(([x, y]) => rect(x * 19, 4 + y * 19, 17.4, 17.4)))),
    fill(3, rect(61, 40, 13, 13)), fill(1, rect(42, 19, 13, 13)), fill(2, rect(64, 14, 10, 10)), fill(3, rect(84, 1, 8, 8)), fill(1, rect(83, 34, 9, 9)), fine(fill(2, rect(47, 2, 7, 7), rect(93, 56, 6, 6))),
  ] },
  // A smaller cube is missing from the near corner, and its hollow is lit from the other side.
  cube: { name: 'Cubo', parts: ['Faccia in alto', 'Faccia a sinistra', 'Faccia a destra', 'Fondo dell’incavo'], inks: ['#a5c6ff', '#4f7df0', '#2b3fa6', '#ffb42e'], drawing: [
    fill(0, face(50, 0)), fill(2, face(50, 1)), fill(1, face(50, 2)),
    fill(3, polygon([[50, 50], hex(25, 2), hex(25, 3), hex(25, 4)])), fill(2, polygon([[50, 50], hex(25, 4), hex(25, 5), hex(25, 0)])), fill(1, polygon([[50, 50], hex(25, 0), hex(25, 1), hex(25, 2)])),
  ] },
  chip: { name: 'Chip', parts: ['Piedini', 'Scocca', 'Nucleo in luce', 'Nucleo in ombra'], inks: ['#ffc845', '#1f7f78', '#7df0c4', '#36b39c'], drawing: [
    fill(0, ...times(4, (k) => times(4, (i) => turn(rect(24.5 + i * 14, 1, 9, 20, 4.5), k * 90)).join(''))),
    cut(rect(12, 12, 76, 76, 9)), fill(1, rect(15, 15, 70, 70, 7)),
    fill(2, rect(30, 30, 40, 40)), fill(3, 'M30 30H70A40 40 0 0 1 30 70Z'), fill(0, 'M30 30H52A22 22 0 0 1 30 52Z'), fine(fill(2, circle(23, 23, 3))),
  ] },
  toggles: { name: 'Interruttore', parts: ['Acceso', 'Spento', 'Pomelli in luce', 'Pomelli in ombra'], inks: ['#36c98f', '#51658c', '#fff6df', '#f0c98a'], drawing: [
    fill(0, rect(2, 6, 96, 42, 21)), fill(1, rect(2, 53, 96, 42, 21)),
    fill(2, circle(77, 27, 15), circle(23, 74, 15)), fill(3, sector(77, 27, 15, -45, 135), sector(23, 74, 15, -45, 135)),
    fill(2, rect(24, 18, 6, 18, 3)), { ...stroke(2, 5.4, circle(73, 74, 6.6)) },
  ] },
  percent: { name: 'Percentuale', parts: ['Cerchi in luce', 'Cerchi in ombra', 'Sbarra in luce', 'Sbarra in ombra'], inks: ['#ff7a5c', '#c2314f', '#ffd98a', '#f0a53c'], drawing: [
    fill(2, polygon([[74, 4], [82, 4], [26, 96], [18, 96]])), fill(3, polygon([[82, 4], [90, 4], [34, 96], [26, 96]])),
    ...[[24, 27], [76, 73]].flatMap(([x, y]) => [cut(circle(x!, y!, 27)), fill(0, sector(x!, y!, 23, 135, 315, 9.5)), fill(1, sector(x!, y!, 23, -45, 135, 9.5))]),
  ] },
  trend: { name: 'Andamento', parts: ['Freccia', 'Colonna alta', 'Colonna media', 'Colonna bassa'], inks: ['#ffc42e', '#3158d4', '#5f8dff', '#a9c8ff'], drawing: [
    fill(3, rect(2, 74, 26, 24)), fill(2, rect(36, 58, 26, 40)), fill(1, rect(70, 40, 26, 58)),
    cutLine(18, 'M6 58L36 32L52 44L84 12'), stroke(0, 9, 'M6 58L36 32L52 44L82 14'), fill(0, polygon([[64, 2], [96, 2], [96, 34]])),
  ] },
  helix: { name: 'DNA', parts: ['Primo filamento', 'Secondo filamento', 'Pioli chiari', 'Pioli scuri'], inks: ['#ff6b7d', '#4f7df0', '#ffd98a', '#36c0b0'], drawing: [
    { ...stroke(2, 5, 'M32 6H50', 'M36 29H50', 'M29 37H50', 'M36 61H50', 'M29 69H50', 'M32 94H50'), square: true }, { ...stroke(3, 5, 'M50 6H68', 'M50 29H70', 'M50 37H70', 'M50 61H70', 'M50 69H70', 'M50 94H68'), square: true },
    stroke(1, 10.5, flip(STRAND)), stroke(0, 10.5, STRAND),
    { ...stroke(1, 10.5, flip(STRAND)), inside: rect(33, 41, 34, 18) },
  ] },
  molecule: { name: 'Molecola', parts: ['Atomo grande', 'Atomi piccoli', 'Lati in ombra', 'Legami'], inks: ['#ff7a5c', '#4fc3e0', '#26407c', '#ffe1a0'], drawing: [
    stroke(3, 7.5, 'M45 52L84 17', 'M45 52L11 20', 'M45 52L82 86', 'M45 52L15 89'),
    ...[[45, 52, 21, 0], [84, 17, 15, 1], [11, 20, 11, 1], [82, 86, 12, 1], [15, 89, 9, 1]].flatMap(([x, y, r, c]) => [cut(circle(x!, y!, r! + 3)), fill(c!, circle(x!, y!, r!)), { ...fill(2, sector(x!, y!, r!, -45, 135)) }]),
    fill(3, circle(38, 44, 4.6)),
  ] },
  cell: { name: 'Cellula', parts: ['Membrana', 'Interno', 'Nucleo', 'Organelli'], inks: ['#1f9d8f', '#b9f0d2', '#ff6f61', '#ffb42e'], drawing: [
    fill(0, circle(50, 50, 48)), fill(1, circle(50, 50, 39.5)), fill(2, circle(58, 44, 20)), { ...fill(0, circle(58, 44, 20)), inside: 'M58 24A20 20 0 0 1 58 64A28 28 0 0 0 58 24Z' }, fill(3, circle(53, 41, 6.6)),
    ...[[25, 48, -72], [46, 77, 12]].flatMap(([x, y, a]) => [fill(3, turn(rect(x! - 12, y! - 6.6, 24, 13.2, 6.6), a!, x!, y!)), fine(stroke(1, 2.4, turn(`M${x! - 5} ${y! - 4}V${y! + 4}M${x!} ${y! - 4}V${y! + 4}M${x! + 5} ${y! - 4}V${y! + 4}`, a!, x!, y!)))]),
    fill(2, circle(72, 73, 4.4), circle(34, 25, 4)), fine(fill(0, circle(26, 69, 2.8), circle(80, 62, 2.4))),
  ] },
  playBars: { name: 'Riproduzione', parts: ['Barre alte', 'Barra media', 'Barre basse', 'Punta'], inks: ['#7a4bd0', '#c04fd0', '#ff6b7d', '#ffb547'], drawing: [
    fill(0, rect(4, 2, 15, 96, 7.5), rect(23.5, 13.5, 15, 73, 7.5)), fill(1, rect(43, 25, 15, 50, 7.5)), fill(2, rect(62.5, 34.5, 15, 31, 7.5)), fill(3, circle(89.5, 50, 7.5)),
  ] },
  soundwave: { name: 'Onda sonora', parts: ['Sopra', 'Sotto', 'Centro'], inks: ['#4fd6e8', '#2f62d9', '#fff1d0'], drawing: [
    ...times(2, (k) => fill(k, ...[14, 32, 20, 48, 27, 38, 11].map((h, i) => { const x = 1 + i * 14.6; return k === 0 ? `M${x} 50V${50 - h}A5.2 5.2 0 0 1 ${x + 10.4} ${50 - h}V50Z` : `M${x} 50V${50 + h * 0.86}A5.2 5.2 0 0 0 ${x + 10.4} ${50 + h * 0.86}V50Z`; }))),
    fill(2, ...times(7, (i) => circle(6.2 + i * 14.6, 50, 5.2))),
  ] },
  aperture: { name: 'Diaframma', parts: ['Lamelle in luce', 'Lamelle in ombra', 'Anello', 'Lente'], inks: ['#ff9a4a', '#c9452c', '#2c3f63', '#8fe3f0'], drawing: [
    fill(2, circle(50, 50, 50)), fill(3, circle(50, 50, 26)),
    ...times(6, (i) => {
      const [a, b, c, d] = [hex(20, i - 1), hex(20, i), hex(20, i + 1), 5];
      const far = ([x0, y0]: Point, [x1, y1]: Point): Point => [x0 + (x1 - x0) * d, y0 + (y1 - y0) * d];
      return { ...fill(i % 2, polygon([b, far(a, b), hex(120, i + 1.6), far(b, c)])), inside: circle(50, 50, 42) };
    }),
    { ...stroke(2, 2.6, ...times(6, (i) => { const [a, b] = [hex(20, i), hex(20, i + 1)]; return `M${a[0]} ${a[1]}L${a[0] + (b[0] - a[0]) * 3} ${a[1] + (b[1] - a[1]) * 3}`; })), inside: circle(50, 50, 43) },
    fill(1, circle(50, 50, 8)),
  ] },
  exchange: { name: 'Scambio', parts: ['Freccia di andata', 'Punta di andata', 'Freccia di ritorno', 'Punta di ritorno'], inks: ['#ffc04a', '#ff7a3d', '#46c9b9', '#1c7f92'], drawing: [
    fill(0, 'M2 46A28 28 0 0 1 30 18H66V38H30A8 8 0 0 0 22 46Z'), fill(1, polygon([[66, 4], [98, 28], [66, 52]])),
    fill(2, 'M98 54A28 28 0 0 1 70 82H34V62H70A8 8 0 0 0 78 54Z'), fill(3, polygon([[34, 48], [2, 72], [34, 96]])),
  ] },
  antenna: { name: 'Antenna', parts: ['Parabola in luce', 'Parabola in ombra', 'Sostegno', 'Onde e ricevitore'], inks: ['#eef4ff', '#8fa9d6', '#3d5488', '#ff7a4f'], drawing: [
    fill(2, 'M34 66H50L62 98H22Z'), cut(sector(42, 50, 42, 44, 226)),
    fill(0, sector(42, 50, 38, 135, 225)), fill(1, sector(42, 50, 38, 45, 135)),
    stroke(2, 5, 'M42 50L60 32'), fill(3, circle(61, 31, 7)), fill(3, sector(61, 31, 19, -82, -8, 13), sector(61, 31, 31, -82, -8, 25)),
  ] },
  route: { name: 'Percorso', parts: ['Strada', 'Riga della strada', 'Segnaposto', 'Partenza'], inks: ['#3d5488', '#ffe1a0', '#ff5f52', '#36c0a0'], drawing: [
    stroke(0, 17, 'M16 86H70A15 15 0 0 0 70 56H32A15 15 0 0 1 32 26H50'), fine({ ...stroke(1, 2.8, 'M30 86H38', 'M46 86H54', 'M62 86H70', 'M66 56H58', 'M50 56H42', 'M34 26H42'), square: true }),
    cut(circle(16, 86, 14)), fill(3, circle(16, 86, 11)), fill(1, circle(16, 86, 4.6)),
    cutLine(7, 'M74 50L59.86 35.86A20 20 0 1 1 88.14 35.86Z'), fill(2, 'M74 50L59.86 35.86A20 20 0 1 1 88.14 35.86Z'), fill(1, circle(74, 21.7, 8)),
  ] },
  microphone: { name: 'Microfono', parts: ['Capsula in luce', 'Capsula in ombra', 'Fascia e griglia', 'Asta'], inks: ['#ff7a5c', '#c2314f', '#ffe1a0', '#3d5488'], drawing: [
    fill(0, 'M50 0A22 22 0 0 0 28 22V44A22 22 0 0 0 50 66Z'), fill(1, 'M50 0A22 22 0 0 1 72 22V44A22 22 0 0 1 50 66Z'), fill(2, 'M28 36H72V44H28Z'),
    ...times(3, (i) => fill(2, rect(36, 12 + i * 8, 28, 3.2, 1.6))),
    { ...stroke(3, 8, 'M17 38V42A33 33 0 0 0 83 42V38') }, fill(3, 'M46 72H54V88H46Z', 'M30 98A14 12 0 0 1 44 86H56A14 12 0 0 1 70 98Z'),
  ] },
};
