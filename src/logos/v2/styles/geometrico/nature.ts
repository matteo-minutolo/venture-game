import { circle, flip, rect, sector, turn } from '../../../geometry';
import { cut, cutLine, fill, fine, polygon, stroke, times } from '../../pen';
import type { Subject } from './info';

const both = (d: string) => d + flip(d);
const FROG = 'M50 24C24 24 6 40 6 56C6 74 26 84 50 84C74 84 94 74 94 56C94 40 76 24 50 24Z';
const WAVE = 'M0 92C2 46 28 14 60 14A30 30 0 0 1 90 44A9 9 0 0 1 73 47A15 15 0 0 0 46 50C44 72 66 86 100 86V92Z';
const DISC = circle(50, 50, 48);

/** Animals, plants, sky and sea. */
export const NATURE: Record<string, Subject> = {
  pine: { name: 'Pino', parts: ['Rami in luce', 'Rami in ombra', 'Tronco', 'Neve'], inks: ['#43b97f', '#1b7560', '#a9653a', '#eafff2'], drawing: [
    fill(2, 'M44 82H56V99H44Z'),
    ...[[46, 84, 40], [24, 60, 33], [0, 35, 26]].flatMap(([y, v, w]) => [cutLine(7, polygon([[50, y!], [50 + w!, v!], [50 - w!, v!]])), fill(0, polygon([[50, y!], [50, v!], [50 - w!, v!]])), fill(1, polygon([[50, y!], [50 + w!, v!], [50, v!]]))]),
    fill(3, polygon([[50, 0], [58.2, 11], [50, 16.5], [41.8, 11]])),
  ] },
  rabbit: { name: 'Coniglio', parts: ['Pelo', 'Coscia e orecchio dietro', 'Interno dell’orecchio e coda', 'Occhio e naso'], inks: ['#f1dfc6', '#b98d68', '#ff9d92', '#3a2320'], drawing: [
    fill(2, circle(91, 82, 9)), fill(1, turn('M44 38A34 34 0 0 1 44 -4A34 34 0 0 1 44 38Z', 38, 44, 38)),
    fill(0, 'M28 50H50A46 46 0 0 1 92 92V98H20V93A8 8 0 0 1 28 86Z'), cutLine(3.6, turn('M38 36A32 32 0 0 1 38 -6A32 32 0 0 1 38 36Z', 8, 38, 36)),
    fill(0, turn('M38 40A30 30 0 0 1 38 -4A30 30 0 0 1 38 40Z', 8, 38, 36), circle(31, 45, 18)), fill(2, turn('M38 30A30 30 0 0 1 38 4A30 30 0 0 1 38 30Z', 8, 38, 36)),
    fill(1, 'M46 98A24 24 0 0 1 92 88V98Z'), fill(3, circle(27, 42, 3.4), 'M12.6 45A7 7 0 0 1 18 40V48A5 5 0 0 1 12.6 45Z'),
  ] },
  sheep: { name: 'Pecora', parts: ['Lana', 'Lana in ombra', 'Muso e zampe', 'Occhio e corna'], inks: ['#fff3df', '#e3c39a', '#4a3550', '#ffb547'], drawing: [
    fill(2, rect(36, 74, 8, 24, 3), rect(48, 74, 8, 24, 3), rect(70, 74, 8, 24, 3), rect(82, 74, 8, 24, 3)),
    fill(0, circle(42, 38, 15), circle(60, 30, 16), circle(79, 38, 15), circle(86, 55, 13), circle(78, 68, 15), circle(60, 70, 16), circle(42, 67, 14), circle(34, 53, 13), rect(36, 34, 46, 40)),
    { ...fill(1, 'M100 40V90H26V72A46 46 0 0 0 74 40Z'), inside: circle(42, 38, 15) + circle(60, 30, 16) + circle(79, 38, 15) + circle(86, 55, 13) + circle(78, 68, 15) + circle(60, 70, 16) + circle(42, 67, 14) + circle(34, 53, 13) + rect(36, 34, 46, 40) },
    cut('M4 40H42V54A19 19 0 0 1 4 54Z'), fill(2, 'M9 42H37V54A14 18 0 0 1 9 54Z', 'M7 44A12 12 0 0 1 -5 34A14 14 0 0 1 9 42Z', 'M39 44A12 12 0 0 0 51 34A14 14 0 0 0 37 42Z'),
    fill(0, circle(23, 34, 9), circle(13, 38, 7), circle(33, 38, 7)), fill(3, circle(17, 52, 2.8), circle(29, 52, 2.8)), fine(stroke(3, 2.4, 'M20 64A4 4 0 0 0 26 64')),
  ] },
  ladybird: { name: 'Coccinella', parts: ['Elitra in luce', 'Elitra in ombra', 'Testa e macchie', 'Occhi'], inks: ['#ff5a4a', '#c42a3c', '#4a4572', '#fff1d6'], drawing: [
    stroke(2, 4, 'M40 14A12 12 0 0 0 30 3', 'M60 14A12 12 0 0 1 70 3'), stroke(2, 5.4, 'M14 44L4 36', 'M10 62H0', 'M16 78L6 88', 'M86 44L96 36', 'M90 62H100', 'M84 78L94 88'),
    fill(2, 'M28 32A22 22 0 0 1 72 32Z'), fill(3, circle(38, 23, 4), circle(62, 23, 4)), cut('M8 36H92V34H8Z'),
    cut(circle(50, 61, 41)), fill(0, 'M48 23A38 38 0 0 0 48 99Z'), fill(1, 'M52 23A38 38 0 0 1 52 99Z'),
    fill(2, both(circle(30, 46, 7.6)), both(circle(23, 67, 6)), both('M48 62A10 10 0 0 0 48 82Z')),
  ] },
  frog: { name: 'Rana', parts: ['Pelle', 'Pancia e labbra', 'Zampe', 'Occhi e bocca'], inks: ['#58c462', '#d9f2a0', '#1f8a5b', '#17332c'], drawing: [
    fill(2, both('M22 60A24 22 0 0 0 2 82A12 14 0 0 0 14 96H40V70Z')), cut('M22 66H78V98H22Z'), fill(0, 'M25 62H75V82A16 16 0 0 1 59 98H41A16 16 0 0 1 25 82Z'), fill(1, 'M34 72H66V82A16 16 0 0 1 34 82Z'),
    fill(2, both('M14 98A9 9 0 0 1 32 98Z')), cutLine(5, 'M4 44A46 30 0 0 0 96 44'),
    fill(0, circle(25, 20, 17)), fill(0, circle(75, 20, 17)), fill(0, 'M50 18C22 18 2 30 2 46A48 26 0 0 0 98 46C98 30 78 18 50 18Z'), fill(1, 'M10 48H90A40 21 0 0 1 10 48Z'), fill(2, 'M8 46H92V50H8Z'),
    fill(1, both(circle(25, 19, 11))), fill(3, both('M17 18H33A8 8 0 0 1 17 18Z')), fill(3, both(circle(45, 36, 1.8))),
  ] },
  comet: { name: 'Cometa', parts: ['Nucleo in luce', 'Coda larga', 'Coda stretta', 'Nucleo in ombra'], inks: ['#fff0b8', '#3d4fd8', '#5fc6f5', '#ff9f2e'], drawing: [
    fill(1, 'M8 58L42 92L98 36A60 60 0 0 1 72 40L86 4A60 60 0 0 1 48 18L58 0A80 80 0 0 0 8 58Z'),
    fill(2, 'M14 64L36 86L78 44A44 44 0 0 1 56 46L66 22A60 60 0 0 1 34 36A60 60 0 0 0 14 64Z'),
    cut(circle(26, 74, 25)), fill(0, sector(26, 74, 21, 135, 315)), fill(3, sector(26, 74, 21, -45, 135)), fill(3, circle(19, 68, 4)), fill(0, circle(34, 80, 3)),
    fill(0, 'M88 62A8 8 0 0 0 96 70A8 8 0 0 0 88 78A8 8 0 0 0 80 70A8 8 0 0 0 88 62Z', circle(16, 14, 3)),
  ] },
  bigWave: { name: 'Cavallone', parts: ['Onda', 'Onda in ombra', 'Schiuma', 'Sole'], inks: ['#2f8fe0', '#1b4aa8', '#eafaff', '#ffb547'], drawing: [
    fill(3, circle(80, 20, 13)), cutLine(9, WAVE), fill(0, WAVE), { ...fill(1, 'M12 92C14 56 32 30 56 28A40 40 0 0 0 34 54C32 76 52 90 80 92Z'), inside: WAVE },
    { ...stroke(2, 7, 'M0 92C2 46 28 14 60 14A30 30 0 0 1 90 44'), inside: WAVE }, fill(2, circle(82, 46, 9), circle(91, 40, 6), circle(70, 47, 6), circle(88, 58, 3.6), circle(76, 60, 2.8)),
    fill(2, 'M0 95H100V99H0Z'),
  ] },
  horizon: { name: 'Orizzonte', parts: ['Sole', 'Cielo vicino al sole', 'Cielo alto', 'Mare'], inks: ['#fff0b8', '#ffb042', '#f0554f', '#2f4fb8'], drawing: [
    { ...fill(2, 'M0 0H100V56H0Z'), inside: DISC }, fill(1, 'M18 56A32 32 0 0 1 82 56Z'), fill(0, 'M31 56A19 19 0 0 1 69 56Z'),
    { ...fill(3, 'M0 60H100V100H0Z'), inside: DISC }, fill(0, rect(31, 63, 38, 4, 2), rect(37, 71, 26, 4, 2)), fill(1, rect(42, 79, 16, 4, 2)), fill(1, rect(47, 87, 6, 4, 2)),
  ] },
  football: { name: 'Pallone', parts: ['Cuoio', 'Lato in ombra', 'Toppe'], inks: ['#f4f8ff', '#a9bfe0', '#26407c'], drawing: [
    fill(0, DISC), { ...fill(1, 'M84 0H100V100H0V84A84 84 0 0 0 84 0Z'), inside: DISC },
    fill(2, polygon(times(5, (i) => [50 + 16 * Math.sin((i * 72 * Math.PI) / 180), 50 - 16 * Math.cos((i * 72 * Math.PI) / 180)] as const))),
    { ...fill(2, ...times(5, (i) => turn(polygon([[50, 13], [62, 4], [60, -8], [40, -8], [38, 4]]), i * 72))), inside: DISC }, { ...stroke(2, 3.4, ...times(5, (i) => turn('M50 34V13M38 4L10 24.4', i * 72))), inside: DISC },
  ] },
  basketball: { name: 'Pallone da basket', parts: ['Spicchi in luce', 'Spicchi in ombra', 'Spicchio laterale'], inks: ['#ff9440', '#d9542e', '#ffc27a'], drawing: [
    { ...fill(0, DISC), inside: 'M0 0H48V100H0Z' }, { ...fill(1, DISC), inside: 'M52 0H100V100H52Z' },
    ...[{ ...fill(2, circle(-6, 50, 34)), inside: DISC }, { ...fill(0, circle(106, 50, 34)), inside: DISC }], cutLine(3.6, circle(-6, 50, 34), circle(106, 50, 34), 'M0 50H100'),
  ] },
  bubbles: { name: 'Bolla', parts: ['Bolle', 'Bolle in ombra', 'Riflessi', 'Bolla piccola'], inks: ['#5fd0f0', '#2f7fd6', '#f0fcff', '#c98bf2'], drawing: [
    fill(0, circle(38, 60, 37)), { ...fill(1, 'M64 0A70 70 0 0 1 0 86V100H100V0Z'), inside: circle(38, 60, 37) }, fill(2, sector(38, 60, 28, 182, 250, 20), circle(38 + 24 * Math.cos(4.7), 60 + 24 * Math.sin(4.7), 4)),
    cut(circle(78, 26, 25)), fill(3, circle(78, 26, 21)), fill(2, sector(78, 26, 15, 185, 262, 9.5)), fill(0, circle(88, 66, 9)), fill(2, sector(88, 66, 6, 180, 270, 3)), fill(3, circle(80, 88, 5.6)), fill(1, circle(32, 10, 5)),
  ] },
};
