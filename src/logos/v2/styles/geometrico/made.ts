import { circle, flip, rect, regular, sector, turn } from '../../../geometry';
import { cut, cutLine, fill, fine, polygon, stroke, times } from '../../pen';
import type { Subject } from './info';

const both = (d: string) => d + flip(d);
const slant = (...d: string[]) => turn(d.join(''), 45);
const LENS = 'M2 54A56 56 0 0 1 98 54A56 56 0 0 1 2 54Z';

/** Things people make, and three signs. */
export const MADE: Record<string, Subject> = {
  wrench: { name: 'Chiave inglese', parts: ['Metallo in luce', 'Metallo in ombra', 'Dado', 'Foro del dado'], inks: ['#ffb42e', '#e8742a', '#59c7d6', '#1b4a63'], drawing: [
    fill(0, slant('M40 30H50V112A10 10 0 0 1 40 102Z', sector(50, 12, 26, 90, 270))),
    fill(1, slant('M50 30H60V102A10 10 0 0 1 50 112Z', sector(50, 12, 26, -90, 90))),
    cut(slant('M37 -20H63V12L50 21L37 12Z'), slant(circle(50, 101, 4.4))),
    fill(2, slant(regular(6, 13, 50, 3))), fill(3, slant(circle(50, 3, 6))),
  ] },
  factory: { name: 'Fabbrica', parts: ['Capannone', 'Tetti e base', 'Finestre e fumo', 'Ciminiera'], inks: ['#ef7d57', '#a93f3c', '#ffe2a6', '#4f8fb8'], drawing: [
    fill(3, 'M8 24H24V60H8Z'), fill(1, 'M6 24H26V31H6Z'),
    fill(2, 'M16 18A9 9 0 0 1 25 9H34A9 9 0 0 1 25 18Z', 'M34 4A8 8 0 0 1 42 -4H50A8 8 0 0 1 42 4Z'),
    fill(0, 'M4 58H96V90H4Z'),
    fill(1, 'M30 58V36A22 22 0 0 1 52 58Z', 'M52 58V36A22 22 0 0 1 74 58Z', 'M74 58V36A22 22 0 0 1 96 58Z', 'M0 90H100V97H0Z'),
    fill(2, ...times(4, (i) => rect(12 + i * 21, 66, 13, 9))), fill(3, ...times(4, (i) => rect(12 + i * 21, 75, 13, 9))),
  ] },
  robot: { name: 'Robot', parts: ['Testa e busto', 'Orecchie e braccia', 'Schermo del viso', 'Occhi e pannello'], inks: ['#58c4dd', '#2b7fa8', '#eafaff', '#ff6b57'], drawing: [
    stroke(1, 4, 'M50 14V6'), fill(3, circle(50, 5, 5.5)),
    fill(1, both(sector(18, 34, 11, 90, 270)), both('M22 66A16 16 0 0 0 6 82V92H18V82H22Z')),
    fill(0, rect(18, 13, 64, 43, 10), 'M26 62H74V84A14 14 0 0 1 60 98H40A14 14 0 0 1 26 84Z'),
    fill(2, rect(26, 21, 48, 27, 6)), fill(3, both(circle(38, 32, 5.6))), fill(1, 'M42 40H58A8 6 0 0 1 42 40Z'),
    fill(2, rect(36, 68, 28, 20, 4)), fill(3, sector(50, 83, 10, 180, 270)), fill(1, sector(50, 83, 10, 270, 359.9)),
  ] },
  laptop: { name: 'Computer', parts: ['Cornice', 'Base', 'Sfondo dello schermo', 'Figure sullo schermo'], inks: ['#5b7cfa', '#34439c', '#e8edff', '#ffb547'], drawing: [
    fill(0, 'M22 14H78A8 8 0 0 1 86 22V72H14V22A8 8 0 0 1 22 14Z'), fill(2, rect(20, 20, 60, 46, 2)),
    fill(3, 'M20 66V43A23 23 0 0 1 43 66Z'), fill(0, 'M43 66V43H66V66A23 23 0 0 1 43 43Z'), fill(1, 'M43 43V20A23 23 0 0 1 66 43Z'), fill(3, circle(73, 27, 4)),
    fill(1, 'M2 76H98A12 12 0 0 1 86 88H14A12 12 0 0 1 2 76Z'), fill(2, 'M40 76H60A5 5 0 0 1 55 81H45A5 5 0 0 1 40 76Z'),
  ] },
  towers: { name: 'Grattacielo', parts: ['Torre alta', 'Torre a destra', 'Finestre', 'Torre a sinistra'], inks: ['#4f7df0', '#27b3a5', '#ffe39a', '#8d5be0'], drawing: [
    fill(3, 'M4 44A26 26 0 0 1 30 70V98H4Z'),
    fill(0, 'M34 26A30 30 0 0 1 64 0V98H34Z'), fill(1, 'M68 38A26 26 0 0 1 94 64V98H68Z'),
    fill(2, ...times(5, (i) => rect(41, 32 + i * 11, 6, 6) + rect(51, 32 + i * 11, 6, 6))),
    fill(2, ...times(2, (i) => rect(74, 66 + i * 11, 5, 6) + rect(83, 66 + i * 11, 5, 6)), ...times(2, (i) => rect(12, 66 + i * 11, 5, 6))),
    fill(2, 'M43 98V94A6 6 0 0 1 55 94V98Z'),
  ] },
  bridge: { name: 'Ponte', parts: ['Piloni', 'Strada', 'Cavi', 'Acqua'], inks: ['#ff6f52', '#c23f45', '#ffd38a', '#3f95d8'], drawing: [
    { ...stroke(2, 3.4, 'M28 22A24 34 0 0 1 0 58', 'M28 22A23 33 0 0 0 72 22', 'M72 22A24 34 0 0 0 100 58'), square: true },
    fine(stroke(2, 2, ...[[10, 52], [19, 42], [37, 47], [45.6, 54], [54.4, 54], [63, 47], [81, 42], [90, 52]].map(([x, y]) => `M${x} ${y}V64`))),
    fill(0, both('M22 14A6 6 0 0 1 34 14V80H22Z')), fill(1, 'M0 62H100V71H0Z'),
    fill(3, ...times(5, (i) => `M${i * 20} 82H${20 + i * 20}A10 10 0 0 1 ${i * 20} 82Z`)),
  ] },
  sailboat: { name: 'Barca a vela', parts: ['Vela grande', 'Fiocco', 'Scafo', 'Onde e riga'], inks: ['#fff1d6', '#ff7a4f', '#d6404a', '#3aa0dc'], drawing: [
    fill(0, 'M54 2A62 62 0 0 1 92 62H54Z'), fill(1, 'M48 12V62H10A50 50 0 0 0 48 12Z'), fill(1, 'M54 44H88.6A62 62 0 0 1 91.6 54H54Z'),
    fill(2, 'M6 67H96A23 23 0 0 1 73 88H28A24 24 0 0 1 6 67Z'),
    cutLine(4, 'M0 87A12.5 10 0 0 0 25 87A12.5 10 0 0 0 50 87A12.5 10 0 0 0 75 87A12.5 10 0 0 0 100 87V110H0Z'), cut('M0 87A12.5 10 0 0 0 25 87A12.5 10 0 0 0 50 87A12.5 10 0 0 0 75 87A12.5 10 0 0 0 100 87V110H0Z'),
    fill(3, 'M0 88A12.5 10 0 0 0 25 88A12.5 10 0 0 0 50 88A12.5 10 0 0 0 75 88A12.5 10 0 0 0 100 88V100H0Z'),
  ] },
  airplane: { name: 'Aereo', parts: ['Fusoliera in luce', 'Fusoliera in ombra', 'Ali', 'Coda e finestrino'], inks: ['#f4f8ff', '#a9bfe0', '#3f8cff', '#ff6b4a'], drawing: [
    fill(2, slant('M46 28L4 56A14 14 0 0 0 -2 68V72L46 62Z', 'M54 28L96 56A14 14 0 0 1 102 68V72L54 62Z')),
    fill(3, slant('M46 80A24 20 0 0 0 26 100L46 96Z', 'M54 80A24 20 0 0 1 74 100L54 96Z', 'M16 40H26V50H16Z', 'M74 40H84V50H74Z', 'M16 40A5 5 0 0 1 26 40Z', 'M74 40A5 5 0 0 1 84 40Z')),
    fill(0, slant('M50 -10A28 28 0 0 0 40 12V90A10 14 0 0 0 50 106Z')), fill(1, slant('M50 -10A28 28 0 0 1 60 12V90A10 14 0 0 1 50 106Z')),
    fill(3, slant('M43 14A7 10 0 0 1 57 14Z')),
  ] },
  truck: { name: 'Camion', parts: ['Cassone', 'Cabina', 'Vetro, mozzi e fascia', 'Ruote'], inks: ['#ffb42e', '#e4553c', '#fff1d0', '#40567a'], drawing: [
    fill(0, rect(0, 20, 60, 54, 4)), fill(2, 'M0 62A42 42 0 0 1 42 20H58A58 58 0 0 1 0 74Z'),
    fill(1, 'M64 36H78A22 22 0 0 1 100 58V74H64Z'), fill(2, 'M71 43H78A15 15 0 0 1 93 58H71Z'), fill(3, 'M0 74H100V79H0Z'),
    cut(circle(22, 78, 14.5), circle(80, 78, 14.5)), fill(3, circle(22, 78, 11.5), circle(80, 78, 11.5)), fill(2, circle(22, 78, 4.6), circle(80, 78, 4.6)),
  ] },
  heart: { name: 'Cuore', parts: ['Quadrato', 'Mezzo disco a sinistra', 'Mezzo disco a destra', 'Quarto al centro'], inks: ['#f0435a', '#ff8d6b', '#b3265a', '#ffd9b0'], drawing: [
    fill(0, polygon([[50, 28], [84, 62], [50, 96], [16, 62]])),
    { ...fill(1, sector(33, 45, 24.04, 135, 315)), swell: 0.2 }, { ...fill(2, sector(67, 45, 24.04, -135, 45)), swell: 0.2 },
    fill(3, sector(50, 28, 24.04, 45, 135)), fill(2, sector(50, 96, 24.04, 225, 315)),
  ] },
  gem: { name: 'Diamante', parts: ['Facce chiare', 'Facce medie', 'Riflessi', 'Facce scure'], inks: ['#5fd4f0', '#2f9fdc', '#e6fbff', '#1f64b4'], drawing: [
    fill(0, polygon([[22, 12], [50, 12], [36, 38]]), polygon([[36, 38], [64, 38], [50, 96]])),
    fill(2, polygon([[22, 12], [36, 38], [0, 38]]), polygon([[50, 12], [64, 38], [36, 38]])),
    fill(1, polygon([[50, 12], [78, 12], [64, 38]]), polygon([[0, 38], [36, 38], [50, 96]])),
    fill(3, polygon([[78, 12], [100, 38], [64, 38]]), polygon([[64, 38], [100, 38], [50, 96]])),
  ] },
  book: { name: 'Libro', parts: ['Pagina a sinistra', 'Pagina a destra', 'Copertina', 'Segnalibro e righe'], inks: ['#fff0d2', '#e9c58c', '#2f7f86', '#e2553a'], drawing: [
    fill(2, 'M0 26H100V90H58A8 8 0 0 1 42 90H0Z'),
    fill(0, 'M7 14H26A24 24 0 0 1 50 38V86A20 14 0 0 0 30 80H7Z'), fill(1, 'M93 14H74A24 24 0 0 0 50 38V86A20 14 0 0 1 70 80H93Z'),
    fill(3, 'M72 14H84V46L78 40L72 46Z'),
    fine(stroke(3, 3, 'M15 28H27', 'M15 40H36', 'M15 52H38', 'M15 64H38')), fine(stroke(2, 3, 'M62 52H85', 'M62 64H85')),
  ] },
  eye: { name: 'Occhio', parts: ['Iride in luce', 'Iride in ombra', 'Bianco', 'Ciglia e pupilla'], inks: ['#35c2a4', '#1c7f86', '#fff3dc', '#7a4bd0'], drawing: [
    fill(3, ...[-52, -26, 0, 26, 52].map((a) => turn(polygon([[44, 16], [56, 16], [50, -3]]), a, 50, 66))),
    fill(2, LENS), { ...fill(0, circle(50, 54, 24)), inside: LENS },
    { ...fill(1, sector(50, 54, 24, -45, 135)), inside: LENS }, fill(3, circle(50, 54, 12)), fill(2, sector(50, 54, 12, 180, 270)),
  ] },
};
