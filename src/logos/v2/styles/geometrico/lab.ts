import { circle, flip, rect, sector, turn } from '../../../geometry';
import { cut, cutLine, fill, fine, polygon, stroke, times } from '../../pen';
import type { Subject } from './info';

const both = (d: string) => d + flip(d);
const slant = (...d: string[]) => turn(d.join(''), 45);
const HORSESHOE = (r: number, hole: number) => `M${50 - r} 98V${r + 4}A${r} ${r} 0 0 1 50 4V${4 + r - hole}A${hole} ${hole} 0 0 0 ${50 - hole} ${r + 4}V98Z`;
const BULB = 'M50 2A34 34 0 0 1 66 66V74H34V66A34 34 0 0 1 50 2Z';

/** Medicine, energy and instruments. */
export const LAB: Record<string, Subject> = {
  tube: { name: 'Provetta', parts: ['Vetro', 'Liquido in luce', 'Liquido in ombra', 'Bordo e bolle'], inks: ['#d8f1ff', '#36d1a6', '#148a83', '#ffb547'], drawing: [
    fill(0, turn('M34 14H66V86A16 16 0 0 1 34 86Z', 30)), { ...fill(1, 'M-10 50H110V120H-10Z'), inside: turn('M39 14H61V86A11 11 0 0 1 39 86Z', 30) },
    fill(2, turn('M50 50L61 43.65V86A11 11 0 0 1 50 97Z', 30)), cut(turn('M39 14H61V41L39 53.7Z', 30)), cutLine(3, turn('M28 14H72', 30)), fill(3, turn(rect(28, 0, 44, 12, 5), 30)),
    fill(3, circle(42, 62, 4), circle(33, 75, 3)), fill(1, circle(80, 60, 7), circle(91, 74, 4.4)),
  ] },
  stethoscope: { name: 'Stetoscopio', parts: ['Archetto', 'Tubo', 'Testina', 'Membrana e olive'], inks: ['#9fb4d8', '#2f7fd6', '#eef4ff', '#ff6b57'], drawing: [
    stroke(1, 9, 'M36 50V70A22 22 0 0 0 80 70V56'), stroke(0, 7, 'M22 6H14V28A22 22 0 0 0 58 28V6H50'), fill(3, circle(23, 6, 5.6), circle(49, 6, 5.6)), fill(1, 'M26 46H46V54A10 10 0 0 1 26 54Z'),
    cut(circle(80, 44, 21)), fill(2, circle(80, 44, 18)), fill(0, sector(80, 44, 18, -45, 135)), fill(3, circle(80, 44, 9.5)),
  ] },
  capsule: { name: 'Capsula', parts: ['Guscio colorato', 'Lato in ombra', 'Guscio chiaro', 'Granelli'], inks: ['#ff5f6b', '#b3264f', '#ffeed6', '#ffb42e'], drawing: [
    fill(0, slant('M28 50V18A22 22 0 0 1 50 -4V50Z')), fill(1, slant('M50 -4A22 22 0 0 1 72 18V50H50Z')),
    fill(2, slant('M28 54H72V82A22 22 0 0 1 28 82Z')),
    fill(3, ...[[39, 64], [52, 62], [62, 70], [44, 77], [57, 83], [46, 92], [35, 80]].map(([x, y]) => slant(circle(x!, y!, 4.6)))), fill(0, slant(circle(50, 71, 4)), slant(circle(56, 94, 4))),
    fill(2, slant(rect(35, 12, 6, 26, 3))),
  ] },
  turbine: { name: 'Pala eolica', parts: ['Pale in luce', 'Pale in ombra', 'Palo e mozzo', 'Colline'], inks: ['#f4f8ff', '#9db8de', '#4f7df0', '#36b37e'], drawing: [
    fill(3, 'M6 98A26 22 0 0 1 58 98Z', 'M50 98A24 16 0 0 1 96 98Z'), cut('M43 98L46.5 40H53.5L57 98Z'), fill(2, 'M46 98L48 42H52L54 98Z'),
    cut(circle(50, 40, 11)), ...[0, 120, 240].flatMap((a) => [cutLine(4, turn('M50 32A9 9 0 0 1 42 22L50 -2Z', a, 50, 40)), fill(0, turn('M50 32A12 12 0 0 1 41 20L50 -2Z', a, 50, 40)), fill(1, turn('M50 32A10 10 0 0 0 55 24L50 -2Z', a, 50, 40))]),
    fill(2, circle(50, 40, 5.6)),
  ] },
  solarPanel: { name: 'Pannello solare', parts: ['Celle in luce', 'Celle in ombra', 'Sole', 'Sostegno'], inks: ['#4f8dff', '#2546b8', '#ffc42e', '#9db0cc'], drawing: [
    fill(2, 'M29 34A21 21 0 0 1 71 34Z', ...times(5, (i) => turn('M46.5 8L50 -2L53.5 8Z', -64 + i * 32, 50, 34))),
    fill(3, 'M45 80H55V92H70V98H30V92H45Z'),
    fill(0, polygon([[22, 38], [78, 38], [98, 82], [2, 82]])),
    { ...fill(1, ...times(3, (r) => times(4, (c) => ((r + c) % 2 === 0 ? '' : ((): string => { const y = [38, 50.5, 65, 82]; const x = (k: number, v: number) => 50 + (k - 2) * (14 + ((v - 38) / 44) * 10); return polygon([[x(c, y[r]!), y[r]!], [x(c + 1, y[r]!), y[r]!], [x(c + 1, y[r + 1]!), y[r + 1]!], [x(c, y[r + 1]!), y[r + 1]!]]); })())).join(''))) },
    cutLine(2.6, 'M0 50.5H100', 'M0 65H100', 'M36 38L26 82', 'M50 38V79', 'M64 38L74 82'),
  ] },
  robotArm: { name: 'Braccio robotico', parts: ['Braccio', 'Snodi', 'Perni e cubo', 'Base e pinza'], inks: ['#ff8a3d', '#c9452c', '#ffe1a0', '#4a628f'], drawing: [
    fill(3, 'M4 98V92A10 10 0 0 1 14 82H42A10 10 0 0 1 52 92V98Z', 'M18 62H38V82H18Z'),
    stroke(0, 15, 'M28 60L40 22'), stroke(0, 12, 'M40 22L76 34'), cut(circle(28, 60, 15), circle(40, 22, 14)), fill(1, circle(28, 60, 12.5), circle(40, 22, 11.5), circle(76, 34, 8.5)), fill(2, circle(28, 60, 5), circle(40, 22, 4.6)),
    fill(3, 'M72 40H80V47H72Z', 'M60 62A16 16 0 0 1 92 62V74H85V62A9 9 0 0 0 67 62V74H60Z'), fill(2, rect(69, 66, 14, 14)), fill(1, 'M69 80L83 66V80Z'),
  ] },
  battery: { name: 'Batteria', parts: ['Involucro', 'Carica alta', 'Carica bassa', 'Fulmine e polo'], inks: ['#33508a', '#8fe36a', '#2fa866', '#ffd23f'], drawing: [
    fill(3, 'M38 0H62A4 4 0 0 1 66 4V10H34V4A4 4 0 0 1 38 0Z'), fill(0, rect(20, 12, 60, 88, 12)),
    fill(1, 'M28 32A8 8 0 0 1 36 24H64A8 8 0 0 1 72 32V54H28Z'), fill(2, 'M28 54H72V80A8 8 0 0 1 64 88H36A8 8 0 0 1 28 80Z'),
    cutLine(5, polygon([[56, 28], [34, 60], [48, 60], [44, 84], [66, 51], [52, 51]])), fill(3, polygon([[56, 28], [34, 60], [48, 60], [44, 84], [66, 51], [52, 51]])),
  ] },
  plug: { name: 'Spina elettrica', parts: ['Corpo in luce', 'Corpo in ombra', 'Spinotti', 'Cavo'], inks: ['#ffc42e', '#f0862c', '#dfe8f5', '#3b9c8f'], drawing: [
    stroke(3, 8, 'M50 80V82A12 12 0 0 0 62 94H82A12 12 0 0 0 94 82V60'),
    fill(2, 'M29 6A5 5 0 0 1 39 6V28H29Z', 'M61 6A5 5 0 0 1 71 6V28H61Z'),
    cut('M16 24H84V44A34 34 0 0 1 58 78V84H42V78A34 34 0 0 1 16 44Z'),
    fill(0, 'M14 26H50V76A33 33 0 0 1 20 44V38H14Z'), fill(1, 'M50 26H86V38H80V44A33 33 0 0 1 50 76Z'), fill(3, 'M42 78H58V84A8 8 0 0 1 42 84Z'),
  ] },
  microscope: { name: 'Microscopio', parts: ['Tubo', 'Oculare e obiettivo', 'Braccio', 'Base e tavolino'], inks: ['#eef4ff', '#ff7a4f', '#4f7df0', '#2b3f86'], drawing: [
    fill(2, 'M58 20A38 38 0 0 1 62 94H48V82H56A26 26 0 0 0 54 34Z'), fill(3, 'M14 88H90A8 8 0 0 1 98 96V98H6V96A8 8 0 0 1 14 88Z', rect(12, 68, 56, 7, 3)),
    ...[cutLine(5, turn(rect(33, 6, 20, 44), 24, 43, 30)), fill(0, turn(rect(33, 6, 20, 36), 24, 43, 30)), fill(1, turn('M35 -6H51V4H35Z', 24, 43, 30), turn('M36 44H50V50A4 4 0 0 1 46 54H40A4 4 0 0 1 36 50Z', 24, 43, 30))],
    fill(2, turn(rect(33, 12, 20, 6), 24, 43, 30)), fill(1, circle(66, 58, 8)), fill(0, circle(66, 58, 3)),
  ] },
  syringe: { name: 'Siringa', parts: ['Vetro e ago', 'Liquido in luce', 'Liquido in ombra', 'Stantuffo'], inks: ['#dcecff', '#36d1a6', '#148a83', '#4f7df0'], drawing: [
    fill(0, slant('M48.6 88H51.4V115L48.6 110Z')), fill(3, slant(rect(36, -14, 28, 8, 4)), slant(rect(46, -8, 8, 26)), slant(rect(31, 9, 38, 7, 3.5)), slant('M43 82H57V84A6 6 0 0 1 51 91H49A6 6 0 0 1 43 84Z')),
    fill(0, slant('M36 19H64V74A6 6 0 0 1 58 80H42A6 6 0 0 1 36 74Z')), fill(3, slant(rect(41, 36, 18, 7))),
    fill(1, slant('M41 45H50V75H41Z')), fill(2, slant('M50 45H59V75H50Z')), cut(slant('M41 24H46V36H41Z'), slant('M54 24H59V36H54Z')),
    fine(stroke(2, 2.4, slant('M61.6 47V48M61.6 55V56M61.6 63V64'))),
  ] },
  bulb: { name: 'Lampadina', parts: ['Vetro in luce', 'Vetro in ombra', 'Filamento', 'Attacco'], inks: ['#ffd84a', '#ff9f2e', '#fff8dc', '#5a73a6'], drawing: [
    fill(0, BULB), { ...fill(1, 'M50 0H90V80H50Z'), inside: BULB },
    stroke(2, 4.6, 'M44 72V54L36 40A7 7 0 0 1 50 40A7 7 0 0 1 64 40L56 54V72'), fill(2, 'M24 36A26 26 0 0 1 44 11V17A20 20 0 0 0 30 36Z'),
    fill(3, 'M34 78H66V84H34Z', 'M36 87H64V91A8 8 0 0 1 56 99H44A8 8 0 0 1 36 91Z'),
  ] },
  magnet: { name: 'Magnete', parts: ['Ramo in luce', 'Ramo in ombra', 'Punte', 'Scintille'], inks: ['#ff5f52', '#b3263f', '#eaf1fb', '#ffd23f'], drawing: [
    ...[fill(0, slant(HORSESHOE(36, 15).replaceAll('98', '58'))), fill(1, slant(flip(HORSESHOE(36, 15).replaceAll('98', '58')))), fill(2, slant(both('M14 61H35V77H14Z')))],
    fill(3, slant(both('M20 82H29L24.5 92Z')), slant('M45.5 68H54.5L50 82Z')),
  ] },
  headphones: { name: 'Cuffia', parts: ['Archetto', 'Padiglione in luce', 'Padiglione in ombra', 'Cuscinetti'], inks: ['#8d5be0', '#ff8a5c', '#d8433f', '#ffe1a0'], drawing: [
    fill(0, 'M4 58V50A46 46 0 0 1 96 50V58H85V50A35 35 0 0 0 15 50V58Z'),
    fill(3, both('M30 54A7 7 0 0 0 23 61V88A7 7 0 0 0 30 95Z')), cut(both(rect(1, 48, 23, 54, 11))), fill(1, both('M20 53V75H2V66A13 13 0 0 1 15 53Z')), fill(2, both('M20 75V97H15A13 13 0 0 1 2 84V75Z')),
  ] },
  gamepad: { name: 'Joystick', parts: ['Base', 'Leva', 'Pomello', 'Bottone e luce'], inks: ['#5b6fe0', '#c9d6f2', '#ff5f6b', '#ffc42e'], drawing: [
    fill(1, 'M44 30H54V66H44Z'), fill(2, circle(49, 21, 20)), fill(3, 'M35 21A14 14 0 0 1 49 7V12A9 9 0 0 0 40 21Z'),
    fill(1, 'M28 66A21 12 0 0 1 70 66Z'), fill(3, 'M74 62A7 7 0 0 1 88 62V66H74Z'), fill(0, 'M14 68H86A12 12 0 0 1 98 80V98H2V80A12 12 0 0 1 14 68Z'), cut(rect(2, 85, 96, 3)), fill(1, ...times(3, (i) => circle(18 + i * 10, 77, 2.6))),
  ] },
};
