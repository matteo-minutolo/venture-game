import { circle, flip, rect, sector, turn } from '../../../geometry';
import { cut, cutLine, fill, fine, polygon, stroke, times } from '../../pen';
import type { Subject } from './info';

const both = (d: string) => d + flip(d);
const slant = (...d: string[]) => turn(d.join(''), 45);
const lean = (d: string) => turn(d, 16, 76, 24);
const PIECE = 'M56 4H96V44H83A7.5 7.5 0 1 0 69 44H56V31A7.5 7.5 0 1 1 56 17Z';
const BODY = 'M50 34A17 17 0 0 0 33 51A15 15 0 0 1 29 62A25 25 0 1 0 71 62A15 15 0 0 1 67 51A17 17 0 0 0 50 34Z';

/** Trade, travel, home, paper and people. */
export const PLACES: Record<string, Subject> = {
  containers: { name: 'Container', parts: ['Container in alto', 'Container a sinistra', 'Container a destra', 'Gancio e cavi'], inks: ['#ff7a4f', '#2fa897', '#4f7df0', '#ffc845'], drawing: [
    stroke(3, 4, 'M22 34L50 14L78 34'), stroke(3, 5, 'M50 14V9A6 6 0 1 0 44 3'),
    fill(0, 'M14 34H86V62H14Z'), fill(1, 'M0 66H48V98H0Z'), fill(2, 'M52 66H100V98H52Z'),
    cut(...times(7, (i) => rect(22 + i * 8.7, 39, 3.6, 18, 1.8)), ...times(4, (i) => rect(7.5 + i * 9.8, 72, 3.6, 20, 1.8) + rect(59.5 + i * 9.8, 72, 3.6, 20, 1.8))),
  ] },
  scooter: { name: 'Scooter', parts: ['Carrozzeria', 'Fiancata', 'Sella e ruote', 'Faro e cerchi'], inks: ['#3fcab8', '#1c7f86', '#46598c', '#ffe1a0'], drawing: [
    stroke(2, 5, 'M66 14H78'), fill(3, 'M80 10A9 9 0 0 1 80 28Z'), fill(0, 'M70 16H80L92 62A22 22 0 0 0 72 68L70 74H40V64H62Z'),
    fill(0, 'M8 46H46A20 20 0 0 1 46 74H4A34 34 0 0 1 8 46Z'), fill(1, 'M46 74A28 28 0 0 0 18 50A34 34 0 0 0 4 74Z'), fill(2, 'M6 34H40A8 8 0 0 1 48 42H12A8 8 0 0 1 6 34Z'),
    ...[[22, 80], [84, 80]].flatMap(([x, y]) => [cut(circle(x!, y!, 18.5)), fill(2, circle(x!, y!, 15.5)), fill(3, circle(x!, y!, 7))]), fill(1, 'M74 62A20 20 0 0 1 95 62L93 56A26 26 0 0 0 73 56Z'),
  ] },
  parcel: { name: 'Pacco', parts: ['Cartone in luce', 'Cartone in ombra', 'Nastro', 'Etichetta'], inks: ['#e8a860', '#b3703a', '#ff6b57', '#fff1d8'], drawing: [
    fill(1, polygon([[18, 8], [82, 8], [98, 32], [2, 32]])), fill(2, polygon([[43, 8], [57, 8], [60, 32], [40, 32]])),
    fill(0, 'M2 36H98V88A8 8 0 0 1 90 96H10A8 8 0 0 1 2 88Z'), { ...fill(1, 'M98 36V96H38A60 60 0 0 0 98 36Z'), inside: 'M2 36H98V88A8 8 0 0 1 90 96H10A8 8 0 0 1 2 88Z' },
    fill(2, 'M40 36H60V60L55 55L50 60L45 55L40 60Z'), fill(3, rect(12, 68, 30, 18, 2)), fine(stroke(1, 2.6, 'M17 74H36', 'M17 80H29')), fill(3, 'M76 66L86 78H80V88H72V78H66Z'),
  ] },
  storefront: { name: 'Negozio', parts: ['Tenda e porta', 'Righe della tenda', 'Vetrina', 'Muro'], inks: ['#ff6b57', '#fff1d8', '#7fd6e8', '#2f5f8f'], drawing: [
    fill(3, 'M8 44H92V98H8Z'), fill(2, rect(16, 56, 40, 28)), fill(1, 'M16 84V70A14 14 0 0 1 30 84Z', 'M30 56H44L30 70Z'), fill(0, 'M64 98V66A10 10 0 0 1 84 66V98Z'), fill(1, circle(79, 78, 2.6)), cut('M4 42H96V50H4Z'),
    ...times(6, (i) => { const [x, t] = [i * (100 / 6), 12 + i * (76 / 6)]; const w = 100 / 6; return fill(i % 2, `M${t} 8H${t + 76 / 6}L${x + w} 38A${w / 2} ${w / 2} 0 0 1 ${x} 38Z`); }),
  ] },
  suitcase: { name: 'Valigia', parts: ['Scocca', 'Scocca in ombra', 'Fasce', 'Maniglia e ruote'], inks: ['#ff8a4a', '#d14a3c', '#ffe1a0', '#5a73a6'], drawing: [
    fill(3, 'M34 24V8A8 8 0 0 1 42 0H58A8 8 0 0 1 66 8V24H59V7H41V24Z', rect(24, 90, 12, 9, 3), rect(64, 90, 12, 9, 3)),
    fill(0, rect(14, 22, 72, 66, 11)), { ...fill(1, 'M86 22V88H28A64 64 0 0 0 86 22Z'), inside: rect(14, 22, 72, 66, 11) }, cutLine(2.6, 'M28 20V88', 'M72 20V88'), fill(2, 'M14 40H86V48H14Z', rect(42, 37, 16, 14, 3)), fill(2, circle(50, 68, 9)), fill(1, 'M50 59A9 9 0 0 1 50 77Z'),
  ] },
  bell: { name: 'Campanello', parts: ['Cupola in luce', 'Cupola in ombra', 'Base', 'Bottone e suono'], inks: ['#ffd04a', '#f0912c', '#3f5f9f', '#ff6b57'], drawing: [
    fill(3, 'M41 26A9 9 0 0 1 59 26V28H41Z'), fill(1, 'M46 28H54V36H46Z'), fill(0, 'M6 76A44 42 0 0 1 50 34V76Z'), fill(1, 'M50 34A44 42 0 0 1 94 76H50Z'),
    fill(2, 'M0 80H100A12 12 0 0 1 88 92H12A12 12 0 0 1 0 80Z'), cutLine(5, 'M18 70A32 30 0 0 1 34 46'),
    stroke(3, 5, 'M50 10V2', 'M27 16L22 8', 'M73 16L78 8'),
  ] },
  umbrella: { name: 'Ombrellone', parts: ['Spicchi colorati', 'Spicchi chiari', 'Palo e pallone', 'Sabbia'], inks: ['#ff6b57', '#fff1d8', '#2f9fb8', '#ffc862'], drawing: [
    fill(3, 'M2 98A48 20 0 0 1 98 98Z'), stroke(2, 5, 'M50 14L62 84'), cutLine(5, turn('M2 50A48 48 0 0 1 98 50Z', -10, 50, 50)),
    fill(0, turn('M2 50A48 48 0 0 1 98 50Z', -10, 50, 50)), fill(1, turn('M18 50A32 48 0 0 1 50 2A32 48 0 0 1 82 50Z', -10, 50, 50)), fill(0, turn('M36 50A14 48 0 0 1 50 2A14 48 0 0 1 64 50Z', -10, 50, 50)), fill(2, turn(circle(50, 1, 4), -10, 50, 50)),
    cut(circle(24, 80, 14)), fill(1, circle(24, 80, 11)), fill(2, sector(24, 80, 11, -30, 60), sector(24, 80, 11, 150, 240)),
  ] },
  roof: { name: 'Tetto', parts: ['Tegole in luce', 'Tegole in ombra', 'Comignolo', 'Muro e finestra'], inks: ['#ff7a4f', '#c23f45', '#8a4a5e', '#ffe1a0'], drawing: [
    fill(2, 'M70 12H84V46L70 32Z'), fill(2, rect(67, 7, 20, 7)), fill(3, 'M16 62L50 32L84 62V92H16Z'),
    cutLine(5, 'M4 60L50 16L96 60'), ...times(5, (i) => { const [x, y] = [50 - i * 9, 14 + i * 9.6]; return fill(0, `M${x} ${y - 5}V${y + 14}A8 8 0 0 1 ${x - 16} ${y + 14}V${y + 12}Z`); }), ...times(5, (i) => { const [x, y] = [50 + i * 9, 14 + i * 9.6]; return fill(1, `M${x} ${y - 5}V${y + 14}A8 8 0 0 0 ${x + 16} ${y + 14}V${y + 12}Z`); }),
    fill(2, 'M38 92V70A12 12 0 0 1 62 70V92Z'), cut('M48.6 56H51.4V94H48.6Z', 'M36 74H64V76.8H36Z'),
  ] },
  lamp: { name: 'Lampada', parts: ['Paralume', 'Lampadina e luce', 'Bracci', 'Snodi e base'], inks: ['#ff7a4f', '#ffe08a', '#c9d8f0', '#2f8f9f'], drawing: [
    fill(1, sector(73, 47, 12, -8, 172)), stroke(1, 5.5, 'M55.4 64.6L47 73', 'M75 71.6L76.4 84', 'M92 62.6L101 70'), stroke(2, 6, 'M24 86L14 46L48 18'), cut(circle(14, 46, 9), circle(24, 88, 9)), fill(3, circle(14, 46, 7), 'M4 98A20 14 0 0 1 44 98Z'),
    cut(circle(52, 16, 10)), cutLine(4, turn('M62 4H78V12A28 28 0 0 1 96 38H44A28 28 0 0 1 62 12Z', -8, 70, 30)), fill(0, turn('M62 4H78V12A28 28 0 0 1 96 38H44A28 28 0 0 1 62 12Z', -8, 70, 30)), fill(3, circle(52, 16, 7)),
  ] },
  puzzle: { name: 'Puzzle', parts: ['Pezzo in alto', 'Pezzo in basso', 'Pezzo a destra', 'Pezzo che manca'], inks: ['#8d6bf0', '#5a3fb8', '#b9a3ff', '#ffb42e'], drawing: [
    fill(2, 'M46 56H59A7.5 7.5 0 1 1 73 56H86V98H46Z'), cut(circle(48.5, 77, 11)), fill(1, 'M4 56H44V70A7.5 7.5 0 1 1 44 84V98H4Z'), cut(circle(24, 58.5, 11)),
    fill(0, 'M4 14H44V28A7.5 7.5 0 1 0 44 42V54H31A7.5 7.5 0 1 1 17 54H4Z'), cutLine(6, lean(PIECE)), fill(3, lean(PIECE)),
  ] },
  palette: { name: 'Tavolozza', parts: ['Legno', 'Colore chiaro', 'Colore caldo', 'Colore freddo'], inks: ['#e8b078', '#ffe08a', '#ff5f6b', '#2f8fd6'], drawing: [
    fill(0, 'M50 8A48 42 0 0 0 2 50A48 42 0 0 0 50 92A12 12 0 0 0 58 71A12 12 0 0 1 68 58H86A12 12 0 0 0 98 46A48 40 0 0 0 50 8Z'), cut(circle(34, 72, 8.5)),
    fill(1, circle(20, 50, 8.5)), fill(2, circle(30, 29, 9)), fill(3, circle(53, 22, 9)), fill(1, circle(75, 34, 8.5)), fill(3, sector(20, 50, 8.5, -45, 135)), fill(2, sector(75, 34, 8.5, -45, 135)),
    ...[cutLine(5, 'M60 98L92 66')], stroke(3, 6, 'M62 96L80 78'), fill(1, polygon([[76, 77], [81, 82], [86, 77], [81, 72]])), fill(2, 'M82 71L87 76A16 16 0 0 0 100 58A16 16 0 0 0 82 71Z'),
  ] },
  envelope: { name: 'Busta', parts: ['Interno', 'Lembi in luce', 'Lembo in ombra', 'Lettera e righe'], inks: ['#b3264f', '#ff7a6b', '#e84a5c', '#fff1d8'], drawing: [
    fill(0, 'M2 44L50 6L98 44V92H2Z'), fill(3, 'M16 20H84V80H16Z'), fine(stroke(0, 3.4, 'M26 31H60', 'M26 40H74')), fill(0, 'M50 61L41 52A6.4 6.4 0 0 1 50 47A6.4 6.4 0 0 1 59 52Z'),
    fill(1, 'M2 44L48 72L2 96Z', 'M98 44L52 72L98 96Z'), cutLine(3, 'M4 98L50 66L96 98'), fill(2, 'M6 98L46 71A8 8 0 0 1 54 71L94 98Z'),
  ] },
  pin: { name: 'Segnaposto', parts: ['Segnaposto in luce', 'Segnaposto in ombra', 'Mappa in luce', 'Mappa in ombra'], inks: ['#9b6bf0', '#5f35b0', '#ffe1a0', '#f0a45c'], drawing: [
    fill(2, polygon([[2, 62], [32, 54], [32, 90], [2, 98]]), polygon([[68, 62], [98, 54], [98, 90], [68, 98]])), fill(3, polygon([[32, 54], [68, 62], [68, 98], [32, 90]])),
    cutLine(9, 'M50 78L27 48A29 29 0 1 1 73 48Z'), fill(0, 'M50 78L27 48A29 29 0 0 1 50 1Z'), fill(1, 'M50 78L73 48A29 29 0 0 0 50 1Z'), cut(circle(50, 30, 13)), fill(2, circle(50, 30, 9.5)),
  ] },
  paperPlane: { name: 'Aereo di carta', parts: ['Ala in luce', 'Ala in ombra', 'Piega', 'Scia'], inks: ['#fff1d8', '#f0b878', '#d9643f', '#36b8b0'], drawing: [
    fill(0, polygon([[100, 4], [2, 40], [30, 54]])), fill(2, polygon([[100, 4], [30, 54], [36, 86]])), fill(1, polygon([[100, 4], [44, 60], [78, 82]])), fill(1, polygon([[44, 60], [36, 86], [54, 66.5]])),
    stroke(3, 5, 'M22 66L12 76', 'M24 84L14 94', 'M56 86L48 94'),
  ] },
  clapper: { name: 'Ciak', parts: ['Lavagna', 'Righe chiare', 'Asta', 'Dischi'], inks: ['#3f4f9f', '#fff1d8', '#ff6b57', '#ffc845'], drawing: [
    fill(0, 'M4 42H96V88A8 8 0 0 1 88 96H12A8 8 0 0 1 4 88Z'), fill(2, 'M4 42H96V56H4Z'), fill(1, ...times(4, (i) => polygon([[10 + i * 24, 42], [22 + i * 24, 42], [14 + i * 24, 56], [2 + i * 24 + (i === 0 ? 2 : 0), 56]]))),
    ...[fill(2, turn('M4 23H96V37H4Z', -14, 6, 36)), fill(1, turn(times(4, (i) => polygon([[2 + i * 24 + (i === 0 ? 2 : 0), 23], [14 + i * 24, 23], [22 + i * 24, 37], [10 + i * 24, 37]])).join(''), -14, 6, 36))],
    fill(3, sector(50, 90, 26, 180, 270)), fill(2, sector(50, 90, 26, 270, 359.9)), fill(1, sector(50, 90, 12, 180, 359.9)),
  ] },
  guitar: { name: 'Chitarra', parts: ['Cassa in luce', 'Cassa in ombra', 'Manico e buca', 'Corde e paletta'], inks: ['#ffa84a', '#d9643a', '#5a2f3a', '#ffe9c4'], drawing: [
    fill(0, slant(BODY)), { ...fill(1, slant('M50 20H90V120H50Z')), inside: slant(BODY) }, cutLine(2.6, slant('M44 40V0H56V40')), fill(2, slant('M45 0H55V54H45Z'), slant(circle(50, 58, 9)), slant(rect(39, 80, 22, 6))),
    fill(3, slant('M43 -17H57L55 1H45Z')), fill(1, slant(both(circle(40, -12, 2.6) + circle(41, -4, 2.6)))), fine(stroke(3, 1.4, slant('M48 0V82'), slant('M52 0V82'))),
  ] },
  footprint: { name: 'Orma di scarpa', parts: ['Suola sinistra', 'Suola destra', 'Tacchi'], inks: ['#ff8a4a', '#ffc04a', '#d1483f'], drawing: [
    ...[[25, 66, -8, 0], [73, 34, 10, 1]].flatMap(([x, y, a, c]) => {
      const p = (d: string) => turn(d, a!, x!, y!); const s = c === 0 ? 1 : -1;
      const sole = `M${x! - 3 * s} ${y! - 33}A20 26 0 0 ${c === 0 ? 1 : 0} ${x! + 15 * s} ${y! - 8}A40 40 0 0 ${c === 0 ? 1 : 0} ${x! + 10 * s} ${y! + 8}H${x! - 12 * s}A44 44 0 0 ${c === 0 ? 1 : 0} ${x! - 18 * s} ${y! - 14}A20 20 0 0 ${c === 0 ? 1 : 0} ${x! - 3 * s} ${y! - 33}Z`;
      return [fill(c!, p(sole)), fill(2, p(`M${x! - 12 * s} ${y! + 12}H${x! + 10 * s}V${y! + 20}A11 12 0 0 ${c === 0 ? 1 : 0} ${x! - 12 * s} ${y! + 20}Z`)),
        { ...cutLine(3, p(times(4, (i) => `M${x! - 22} ${y! - 18 + i * 7}L${x!} ${y! - 23 + i * 7}L${x! + 22} ${y! - 18 + i * 7}`).join(''))), inside: p(`M${x! - 14} ${y! - 30}H${x! + 14}V${y! + 6}H${x! - 14}Z`) }];
    }),
  ] },
  people: { name: 'Gruppo di persone', parts: ['Persona al centro', 'Persona a sinistra', 'Persona a destra', 'Visi'], inks: ['#ff7a4f', '#2fa897', '#7a5be0', '#ffe1c0'], drawing: [
    ...[[21, 40, 13, 1], [79, 40, 13, 2]].flatMap(([x, y, r, c]) => [fill(3, circle(x!, y!, r!)), fill(c!, sector(x!, y!, r!, 180, 359.9)), fill(c!, `M${x! - 21} 98V79A21 21 0 0 1 ${x! + 21} 79V98Z`)]),
    cutLine(8, circle(50, 27, 18), 'M22 98V78A28 28 0 0 1 78 78V98Z'), cut('M22 98V78A28 28 0 0 1 78 78V98Z'), fill(3, circle(50, 27, 18)), fill(0, sector(50, 27, 18, 180, 359.9), 'M50 27A18 18 0 0 0 68 27Z', 'M22 98V78A28 28 0 0 1 78 78V98Z'), fill(3, sector(50, 50.5, 12, 0, 180)),
  ] },
  openHand: { name: 'Mano', parts: ['Palmo', 'Dita', 'Pollice e polso', 'Cerchi nel palmo'], inks: ['#ff9a5c', '#ffc48a', '#d9553f', '#fff1d8'], drawing: [
    fill(1, rect(20, 14, 14, 44, 7), rect(37, 3, 14, 52, 7), rect(54, 6, 14, 50, 7), rect(71, 20, 14, 40, 7)),
    fill(2, 'M30 62V84L24 81L4.4 67.4A8 8 0 0 1 15.6 56Z'), cut('M19 48H88V52H19Z'), fill(0, 'M20 52H85V66A30 30 0 0 1 55 96H50A30 30 0 0 1 20 66Z'),
    { ...fill(2, circle(85, 96, 38)), inside: 'M20 52H85V66A30 30 0 0 1 55 96H50A30 30 0 0 1 20 66Z' }, fill(3, sector(20, 52, 26, 0, 90)), fill(2, sector(20, 52, 15, 0, 90)),
  ] },
  handshake: { name: 'Stretta di mano', parts: ['Mano sinistra', 'Mano destra', 'Manica sinistra', 'Manica destra'], inks: ['#ffb27a', '#b5623f', '#2f8fd6', '#ffc845'], drawing: [
    fill(1, 'M78 28L88 60L78 62L36 48L44 30A20 20 0 0 1 58 24Z'), stroke(1, 11, 'M44 34L34 48'),
    cutLine(5, 'M22 28L46 30L78 62'), fill(0, 'M22 28H44L72 56L48 80L12 60Z'), ...times(4, (i) => cutLine(16, `M44 50L${76 - i * 9} ${59 + i * 8}`)),
    ...times(4, (i) => stroke(0, 10, `M${50 - i * 6} ${42 + i * 7}L${76 - i * 9.4} ${60 + i * 8}`)), fill(0, circle(41, 47, 9)), fill(2, polygon([[0, 22], [18, 20], [10, 66], [0, 62]])), fill(3, polygon([[100, 20], [83, 22], [92, 64], [100, 60]])),
  ] },
};
