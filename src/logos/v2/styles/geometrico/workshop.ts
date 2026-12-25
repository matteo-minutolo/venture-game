import { circle, flip, rect, sector, turn } from '../../../geometry';
import { cut, cutLine, fill, fine, polygon, stroke, times } from '../../pen';
import type { Subject } from './info';

const both = (d: string) => d + flip(d);
const slant = (...d: string[]) => turn(d.join(''), 45);
const FACE = 'M12 10A80 80 0 0 0 88 10V46A44 50 0 0 1 50 96A44 50 0 0 1 12 46Z';
const WINGS = both('M44 42L12 19A8 8 0 0 0 0 26V74A8 8 0 0 0 12 81L44 58Z');

/** Tools, clothes and emblems of merit. */
export const WORKSHOP: Record<string, Subject> = {
  columns: { name: 'Tempio', parts: ['Colonne e tetto in luce', 'Lati in ombra', 'Architrave e gradini', 'Disco del frontone'], inks: ['#fff0d2', '#dba66a', '#c4623f', '#2f7f86'], drawing: [
    fill(0, polygon([[50, 2], [50, 28], [4, 28]])), fill(1, polygon([[50, 2], [96, 28], [50, 28]])), fill(3, circle(50, 19, 6)), fill(2, rect(6, 32, 88, 8)),
    ...times(4, (i) => fill(0, rect(12 + i * 21.4, 44, 6, 36))), ...times(4, (i) => fill(1, rect(18 + i * 21.4, 44, 6, 36))),
    fill(2, rect(6, 84, 88, 6), rect(0, 92, 100, 6)),
  ] },
  padlock: { name: 'Lucchetto', parts: ['Corpo in luce', 'Corpo in ombra', 'Arco', 'Serratura'], inks: ['#ffc42e', '#f0862c', '#b9c8e2', '#2b3f73'], drawing: [
    fill(2, 'M22 46V30A28 28 0 0 1 78 30V46H66V30A16 16 0 0 0 34 30V46Z'),
    fill(0, rect(10, 44, 80, 54, 12)), { ...fill(1, 'M90 44V98H36A54 54 0 0 0 90 44Z'), inside: rect(10, 44, 80, 54, 12) }, cut('M8 44H92V46H8Z'),
    fill(3, circle(50, 66, 9), polygon([[47, 70], [53, 70], [56, 87], [44, 87]])),
  ] },
  trophy: { name: 'Coppa', parts: ['Coppa in luce', 'Coppa in ombra', 'Base', 'Stella'], inks: ['#ffd04a', '#f0962c', '#a94a3a', '#fff6d6'], drawing: [
    stroke(1, 7, 'M24 14H8V22A20 20 0 0 0 28 42', 'M76 14H92V22A20 20 0 0 1 72 42'),
    fill(0, 'M22 4H50V60A28 28 0 0 1 22 32Z'), fill(1, 'M50 4H78V32A28 28 0 0 1 50 60Z'), fill(0, 'M45 58H50V78H38A10 10 0 0 0 45 68Z'), fill(1, 'M50 58H55V68A10 10 0 0 0 62 78H50Z'),
    fill(2, 'M34 81H66V88H34Z', 'M26 90H74V98H26Z'), fill(3, polygon(times(10, (i) => { const [a, r] = [(i * Math.PI) / 5, i % 2 === 0 ? 14 : 6]; return [50 + r * Math.sin(a), 29 - r * Math.cos(a)] as const; }))),
  ] },
  dividers: { name: 'Compasso', parts: ['Gamba in luce', 'Gamba in ombra', 'Snodo e punta', 'Arco tracciato'], inks: ['#eef4ff', '#8fa9d6', '#ff7a4f', '#ffc845'], drawing: [
    { ...stroke(3, 5.5, 'M6 78A56 56 0 0 0 94 78') },
    fill(2, turn('M46.5 80H53.5L50 101Z', 24, 50, 18), turn('M46.5 80H53.5L50 101Z', -24, 50, 18)), cutLine(3, turn('M40 80H60', 24, 50, 18), turn('M40 80H60', -24, 50, 18)),
    fill(0, turn('M43 18H57L54 78H46Z', 24, 50, 18)), fill(1, turn('M43 18H57L54 78H46Z', -24, 50, 18)), cut(circle(50, 20, 15)), fill(2, circle(50, 20, 12), rect(46, 0, 8, 12, 3)), fill(0, circle(50, 20, 4.6)),
    fill(1, 'M34 50A52 52 0 0 0 66 50L68 56A56 56 0 0 1 32 56Z'),
  ] },
  jewel: { name: 'Anello', parts: ['Oro in luce', 'Oro in ombra', 'Pietra in luce', 'Pietra in ombra'], inks: ['#ffd04a', '#e88f2c', '#a5f0f0', '#2f9fdc'], drawing: [
    fill(0, sector(50, 66, 33, 90, 270, 22.5)), fill(1, sector(50, 66, 33, -90, 90, 22.5)), cut(polygon([[20, 14], [36, -4], [64, -4], [80, 14], [50, 50]])),
    fill(2, polygon([[36, 0], [50, 0], [43, 15], [25, 15]]), polygon([[43, 15], [57, 15], [50, 44]])), fill(3, polygon([[50, 0], [64, 0], [75, 15], [57, 15]]), polygon([[57, 15], [75, 15], [50, 44]])),
    fill(3, polygon([[50, 0], [57, 15], [43, 15]])), fill(2, polygon([[25, 15], [43, 15], [50, 44]])),
  ] },
  wheel: { name: 'Ruota', parts: ['Cerchio in luce', 'Cerchio in ombra', 'Raggi', 'Mozzo'], inks: ['#d98a4a', '#93492e', '#ffd9a0', '#ff6f4a'], drawing: [
    ...times(10, (i) => fill(2, turn('M47 16H53L54 40H46Z', i * 36))),
    fill(0, sector(50, 50, 49, 135, 315, 36)), fill(1, sector(50, 50, 49, -45, 135, 36)), fine(fill(2, ...times(10, (i) => turn(circle(50, 7.6, 2.2), i * 36)))),
    cut(circle(50, 50, 17)), fill(3, circle(50, 50, 14)), fill(1, sector(50, 50, 14, -45, 135)), fill(2, circle(50, 50, 5.4)),
  ] },
  screwdriver: { name: 'Cacciavite', parts: ['Manico in luce', 'Manico in ombra', 'Fasce', 'Lama'], inks: ['#ff6f52', '#b3264a', '#ffd04a', '#c9d8f0'], drawing: [
    fill(3, slant('M46.5 44H53.5V104H46.5Z', 'M46.5 100H53.5L58 108V116H42V108Z')), fill(2, slant('M42 36H58L55 47H45Z')),
    fill(0, slant('M50 -14A15 15 0 0 0 35 1V24A10 10 0 0 0 42 33H50Z')), fill(1, slant('M50 -14A15 15 0 0 1 65 1V24A10 10 0 0 1 58 33H50Z')), fill(2, slant('M35 1H65V7H35Z')), cut(slant(rect(41, 11, 3.4, 16, 1.7)), slant(rect(48.3, 11, 3.4, 16, 1.7)), slant(rect(55.6, 11, 3.4, 16, 1.7))),
  ] },
  tap: { name: 'Rubinetto', parts: ['Metallo in luce', 'Metallo in ombra', 'Manopola', 'Goccia'], inks: ['#e4edfa', '#8fa9d6', '#ff6b57', '#36c6f0'], drawing: [
    fill(2, rect(32, 2, 52, 11, 5.5)), fill(1, 'M53 13H63V24H53Z'), fill(0, 'M46 24H70V34H46Z'),
    fill(0, 'M88 36H42A32 32 0 0 0 10 68H32A10 10 0 0 1 42 58H88Z'), fill(1, 'M88 50H42A18 18 0 0 0 24 68H32A10 10 0 0 1 42 58H88Z'), fill(1, 'M91 28H99V66H91Z'), fill(2, 'M7 70H35V76H7Z'),
    fill(3, 'M21 78L27.4 85A8.6 8.6 0 1 1 14.6 85Z'),
  ] },
  broom: { name: 'Scopa', parts: ['Manico', 'Setole in luce', 'Setole in ombra', 'Legatura'], inks: ['#c4703f', '#ffd04a', '#e8952e', '#2f8f86'], drawing: [
    fill(0, turn(rect(46, -8, 8, 54, 4), 38, 58, 42)),
    fill(1, turn('M38 58H50V98H24A56 56 0 0 0 38 58Z', 38, 58, 42)), fill(2, turn('M50 58H62A56 56 0 0 0 76 98H50Z', 38, 58, 42)),
    cutLine(3, turn('M44 72L38 101', 38, 58, 42), turn('M50 72V101', 38, 58, 42), turn('M56 72L62 101', 38, 58, 42)), cutLine(2.6, turn('M34 57H66', 38, 58, 42)), fill(3, turn('M40 44A6 6 0 0 1 46 40H54A6 6 0 0 1 60 44L62 56H38Z', 38, 58, 42)),
  ] },
  spool: { name: 'Rocchetto', parts: ['Legno', 'Filo', 'Filo in ombra', 'Ago'], inks: ['#f0b878', '#ff5f7a', '#b3264f', '#dfe9f8'], drawing: [
    stroke(1, 4, 'M70 68A16 16 0 0 0 90 52V20'), fill(3, 'M86 8A4.6 4.6 0 0 1 95 8L92 74L90.5 82L89 74Z'), cut('M89.4 9A1.4 1.4 0 0 1 91.8 9L91.6 19H89.6Z'), stroke(1, 4, 'M90 14V22'),
    fill(0, 'M10 2H70A5 5 0 0 1 75 7V12A8 8 0 0 1 67 20H13A8 8 0 0 1 5 12V7A5 5 0 0 1 10 2Z', 'M13 80H67A8 8 0 0 1 75 88V93A5 5 0 0 1 70 98H10A5 5 0 0 1 5 93V88A8 8 0 0 1 13 80Z'),
    fill(1, 'M14 24H66V76H14Z'), { ...fill(2, 'M66 24V76H40A60 60 0 0 0 66 24Z'), inside: 'M14 24H66V76H14Z' }, { ...cutLine(2.6, ...times(6, (i) => `M12 ${36 + i * 9.4}L68 ${26 + i * 9.4}`)), inside: 'M10 24H70V76H10Z' },
  ] },
  tractor: { name: 'Trattore', parts: ['Carrozzeria', 'Cabina', 'Vetro e cerchioni', 'Ruote'], inks: ['#ff6f4a', '#b3303f', '#ffe1a0', '#3f5788'], drawing: [
    fill(3, rect(70, 18, 6, 24, 3)), fill(1, 'M12 8H56V15H52V48H16V15H12Z'), fill(2, 'M23 16H46V34H23Z'),
    fill(0, 'M50 40H82A14 14 0 0 1 96 54V72H20V48H50Z'), fine(cutLine(3, 'M70 49H86', 'M70 56H86')),
    ...[[30, 68, 30, 15], [82, 80, 18, 8]].flatMap(([x, y, r, q]) => [cut(circle(x!, y!, r! + 3.4)), fill(3, circle(x!, y!, r!)), fill(2, circle(x!, y!, q!)), fill(1, sector(x!, y!, q!, -45, 135))]),
  ] },
  hanger: { name: 'Gruccia', parts: ['Legno in luce', 'Legno in ombra', 'Gancio', 'Sciarpa'], inks: ['#f0b070', '#b5673c', '#c9d8f0', '#2fa897'], drawing: [
    stroke(2, 5.5, 'M50 34V28A11 11 0 1 0 39 17'), fill(0, 'M50 30L6 58A8 8 0 0 0 10 72H50V63H26L50 46Z'), fill(1, 'M50 30L94 58A8 8 0 0 1 90 72H50V63H74L50 46Z'),
    cutLine(5, 'M30 61H48V98H30Z'), fill(3, 'M30 61H48V98H30Z'), cut('M28 80H50V83.4H28Z', 'M28 87H50V90.4H28Z'),
  ] },
  bow: { name: 'Papillon', parts: ['Stoffa in luce', 'Stoffa in ombra', 'Nodo', 'Righe'], inks: ['#ff5f6b', '#b3264f', '#ffb54a', '#ffe9d0'], drawing: [
    fill(0, both('M44 50V42L12 19A8 8 0 0 0 0 26V50Z')), fill(1, both('M44 50V58L12 81A8 8 0 0 1 0 74V50Z')),
    { ...fill(3, sector(50, 50, 43, 90, 270, 36), sector(50, 50, 43, -90, 90, 36)), inside: WINGS }, cutLine(3, both('M36 45L22 39'), both('M36 55L22 61')),
    cut(rect(35, 32, 30, 36, 10)), fill(2, rect(38, 35, 24, 30, 7)), { ...fill(1, 'M50 30H70V70H50Z'), inside: rect(38, 35, 24, 30, 7) },
  ] },
  button: { name: 'Bottone', parts: ['Bordo in luce', 'Bordo in ombra', 'Fondo', 'Filo'], inks: ['#4fc9c0', '#1c7f92', '#c4f2e4', '#ff6b57'], drawing: [
    fill(0, sector(50, 50, 48, 135, 315)), fill(1, sector(50, 50, 48, -45, 135)), fill(2, circle(50, 50, 33)),
    cut(...[[38, 38], [62, 38], [38, 62], [62, 62]].map(([x, y]) => circle(x!, y!, 6.4))), stroke(3, 5, 'M38 38L62 62', 'M62 38L38 62'),
  ] },
  sneaker: { name: 'Scarpa da ginnastica', parts: ['Tomaia', 'Tallone e linguetta', 'Suola e punta', 'Battistrada e lacci'], inks: ['#4f8dff', '#2a3fa6', '#fff1d8', '#ff8a3d'], drawing: [
    fill(1, 'M30 22L46 12L54 32H30Z'), fill(0, 'M4 26A40 40 0 0 0 32 30L48 24A46 46 0 0 0 78 52A22 20 0 0 1 98 72H4Z'), fill(1, 'M4 26A40 40 0 0 0 16 30A26 26 0 0 1 30 56V72H4Z'),
    fill(2, 'M74 72A24 21 0 0 1 80 52A20 20 0 0 1 98 72Z'), fill(2, 'M2 75H98V78A8 8 0 0 1 90 86H10A8 8 0 0 1 2 78Z'), fill(3, 'M10 88H90A10 6 0 0 1 82 94H16A10 6 0 0 1 10 88Z'),
    stroke(3, 4.4, 'M46 38L56 30', 'M53 46L62 38', 'M61 53L69 45'), fine(fill(2, circle(18, 48, 3.4))),
  ] },
  mask: { name: 'Maschera', parts: ['Viso in luce', 'Viso in ombra', 'Naso e sopracciglia', 'Nastri'], inks: ['#fff0d6', '#e8b58a', '#e8453f', '#7a4bd0'], drawing: [
    fill(3, both('M12 26H4A10 10 0 0 0 0 40V92L6 84L12 92V44Z')), cutLine(5, FACE), fill(0, FACE), { ...fill(1, 'M50 0H100V100H50Z'), inside: FACE },
    cut(both('M20 40A12 12 0 0 1 42 40A16 16 0 0 0 20 40Z'), 'M26 58A46 46 0 0 0 74 58A25 25 0 0 1 26 58Z'), stroke(2, 4, 'M22 27A14 14 0 0 1 40 27', 'M60 27A14 14 0 0 1 78 27'), fill(2, 'M50 34V54H43Z'),
  ] },
};
