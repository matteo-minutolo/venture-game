/** Grounds, frames, ribbons and rules: what a style puts around or beside its symbols. */
import { circle, rect, regular } from '../geometry';
import {
  at, blob, curve, cut, cutLine, fill, fine, handCut, mirrored, oval, place, polar, polygon, shade, stroke, times, type Drawing, type Point,
} from './pen';

const HEATER = 'M8 4H92V44C92 72 72 88 50 98C28 88 8 72 8 44Z';
const HEATER_IN = 'M13.5 9.5H86.5V44C86.5 68.5 69 83 50 92C31 83 13.5 68.5 13.5 44Z';
const FRENCH = 'M8 4H92V78C92 85 88 88 80 88H62C55 88 52 91 50 97C48 91 45 88 38 88H20C12 88 8 85 8 78Z';
const FRENCH_IN = 'M13 9H87V77C87 81 85 83 80 83H62C56 83 52.5 85 50 89C47.5 85 44 83 38 83H20C15 83 13 81 13 77Z';

const wave = (r: number, by: number, count: number, turn = 0) => polygon(times(count * 10, (i): Point =>
  polar(50, 50, r + by * Math.cos((i / 10) * 2 * Math.PI), turn + (i * 36) / count)));

const TICKET = (by: number) => {
  const [a, b, r] = [by, 100 - by, 9];
  return `M${a + r} ${a}H${b - r}A${r} ${r} 0 0 0 ${b} ${a + r}V${b - r}A${r} ${r} 0 0 0 ${b - r} ${b}H${a + r}A${r} ${r} 0 0 0 ${a} ${b - r}V${a + r}A${r} ${r} 0 0 0 ${a + r} ${a}Z`;
};

const burst = (r: number, inner: number) => polygon(times(28, (i): Point => polar(50, 50, i % 2 === 0 ? r : inner, -90 + (i * 360) / 28)));
const CLOUD = (by: number) => blob(times(16, (i) => {
  const [x, y] = polar(50, 50, (i % 2 === 0 ? 50 : 41) - by, -90 + (i * 360) / 16);
  return `${x.toFixed(2)},${y.toFixed(2)}${i % 2 === 0 ? '' : '!'}`;
}).join(' '), 0.5);
const STEPS = (by: number) => {
  const [a, b] = [by, 100 - by];
  return `M${a + 24} ${a}H${b - 24}V${a + 8}H${b - 16}V${a + 16}H${b - 8}V${a + 24}H${b}V${b - 24}H${b - 8}V${b - 16}H${b - 16}V${b - 8}H${b - 24}V${b}H${a + 24}V${b - 8}H${a + 16}V${b - 16}H${a + 8}V${b - 24}H${a}V${a + 24}H${a + 8}V${a + 16}H${a + 16}V${a + 8}H${a + 24}Z`;
};

export const SHAPES: Record<string, Drawing> = {
  disco: [fill(0, circle(50, 50, 50))],
  smerlo: [fill(0, wave(47.5, 2.5, 28))],
  quadrato: [fill(0, rect(0, 0, 100, 100))],
  morbido: [fill(0, rect(0, 0, 100, 100, 24))],
  esagono: [fill(0, regular(6, 50))],
  // Colours: field, border.
  scudo: [fill(1, HEATER), fill(0, HEATER_IN)],
  scudoFrancese: [fill(1, FRENCH), fill(0, FRENCH_IN)],
  // An arched window. Colours: field, border.
  finestra: [fill(1, 'M8 98V48A42 46 0 0 1 92 48V98Z'), fill(0, 'M12 94V48A38 42 0 0 1 88 48V94Z'), fine(stroke(1, 0.9, 'M14.5 91.5V48A35.5 39.5 0 0 1 85.5 48V91.5Z'))],
  // A label with hollow corners. Colours: paper, line.
  etichetta: [fill(0, TICKET(0)), stroke(1, 1.6, TICKET(4)), fine(stroke(1, 0.6, TICKET(6.6)))],
  // Colours: outer disc, ring where the name goes, inner disc.
  rondella: [fill(0, wave(48.4, 1.6, 36)), fill(1, circle(50, 50, 45.4)), stroke(0, 0.9, circle(50, 50, 43.4)), fill(0, circle(50, 50, 29.6)), fill(2, circle(50, 50, 28))],
  // A cogwheel with the name on its rim. Same colours.
  corona: [fill(0, times(16, (i) => place(polygon([[-5.6, -44], [-4, -50], [4, -50], [5.6, -44]]), 50, 50, 1, i * 22.5)).join(''), circle(50, 50, 45)), fill(1, circle(50, 50, 42.4)), fill(0, circle(50, 50, 28.6)), fill(2, circle(50, 50, 27))],
  // Two thin rings, the inner one with four marks.
  anelli: [stroke(0, 2.2, circle(50, 50, 48.6)), fine(stroke(0, 0.9, circle(50, 50, 44.6)))],
  moneta: [fill(0, circle(50, 50, 50)), stroke(1, 1.5, circle(50, 50, 46)), fine(stroke(1, 0.6, circle(50, 50, 43.6)))],
  // A lozenge of two lines.
  rombo: [{ ...stroke(0, 1.8, 'M50 1.5L98.5 50L50 98.5L1.5 50Z'), square: true }, fine({ ...stroke(0, 0.8, 'M50 8L92 50L50 92L8 50Z'), square: true })],
  // Eight sides, cut like a stone.
  ottagono: [{ ...stroke(0, 2, 'M30 1.5H70L98.5 30V70L70 98.5H30L1.5 70V30Z'), square: true }, fine({ ...stroke(0, 0.8, 'M32 6.5H68L93.5 32V68L68 93.5H32L6.5 68V32Z'), square: true })],
  // Standing on a corner. Colours: field, border.
  losanga: [fill(1, 'M50 -4L104 50L50 104L-4 50Z'), fill(0, 'M50 1.5L98.5 50L50 98.5L1.5 50Z'), stroke(1, 1.1, 'M50 6L94 50L50 94L6 50Z')],
  // Four discs and what they enclose.
  quadrifoglio: [fill(0, circle(28, 28, 28), circle(72, 28, 28), circle(28, 72, 28), circle(72, 72, 28), rect(28, 28, 44, 44))],
  quarto: [fill(0, 'M0 0H50A50 50 0 0 1 100 50V100H50A50 50 0 0 1 0 50Z')],
  portale: [fill(0, 'M4 100V46A46 46 0 0 1 96 46V100Z')],
  // One line, which stops before it closes.
  cerchioAperto: [stroke(0, 2.4, `M${at(...polar(50, 50, 48, 118))}A48 48 0 1 1 ${at(...polar(50, 50, 48, 62))}`)],
  riquadroAperto: [stroke(0, 2.4, 'M34 98H8A6 6 0 0 1 2 92V8A6 6 0 0 1 8 2H92A6 6 0 0 1 98 8V92A6 6 0 0 1 92 98H66')],
  // Colours: inside, edge.
  scoppio: [fill(1, burst(50, 37)), fill(0, burst(43.5, 32))],
  fumetto: [fill(1, CLOUD(0)), fill(0, CLOUD(4))],
  distintivo: [fill(1, 'M50 0L62 10H94V50C94 76 74 91 50 100C26 91 6 76 6 50V10H38Z'), fill(0, 'M50 8L59.6 16H88V50C88 72 70 85.5 50 93.4C30 85.5 12 72 12 50V16H40.4Z')],
  // Colours: from, to.
  velo: [{ ...fill(0, circle(50, 50, 50)), fade: { to: 1, from: [15, 10], at: [85, 92] } }],
  ciottolo: [{ ...fill(0, blob('50,2 78,8 97,34 94,66 74,92 44,98 14,84 2,54 10,22', 0.36)), fade: { to: 1, from: [20, 4], at: [80, 98] } }],
  piastrella: [{ ...fill(0, rect(0, 0, 100, 100, 26)), fade: { to: 1, from: [10, 0], at: [90, 100] } }],
  triangolo: [fill(0, 'M50 3L102 94H-2Z')],
  goccia: [fill(0, blob('50,0! 64,20 80,42 84,62 76,84 60,96 50,98 40,96 24,84 16,62 20,42 36,20', 0.34))],
  barra: [fill(0, rect(0, 28, 100, 44))],
  pillola: [fill(0, rect(0, 28, 100, 44, 22))],
  tondoTagliato: [fill(0, handCut(circle(50, 50, 49), 11, 1, 13))],
  quadroTagliato: [fill(0, handCut('M2 3L98 1L97 98L3 97Z', 12, 1.2, 16))],
  stendardo: [fill(0, handCut('M6 2L94 4L92 97L50 80L8 98Z', 13, 1, 18))],
  // Seen from a corner: one colour, three lights.
  base: [shade(0.08, fill(0, 'M50 26L98 53L50 80L2 53Z')), shade(-0.14, fill(0, 'M2 53L50 80V92L2 65Z')), shade(-0.34, fill(0, 'M98 53L50 80V92L98 65Z'))],
  cubo: [shade(0.08, fill(0, 'M50 0L93.3 25L50 50L6.7 25Z')), shade(-0.14, fill(0, 'M6.7 25L50 50V100L6.7 75Z')), shade(-0.34, fill(0, 'M93.3 25L50 50V100L93.3 75Z'))],
  scatola: [shade(-0.14, fill(0, 'M50 0L93.3 25V75L50 100L6.7 75V25Z')), shade(-0.42, fill(0, 'M50 50L93.3 25V75L50 100Z')), shade(-0.28, fill(0, 'M6.7 25L50 50V100L6.7 75Z'))],
  // Colours: metal, inside.
  arcoDeco: [fill(0, 'M2 100V50A48 48 0 0 1 98 50V100Z'), fill(1, 'M6 96V50A44 44 0 0 1 94 50V96Z'), fine(stroke(0, 1.2, 'M10 92V50A40 40 0 0 1 90 50V92Z'))],
  scalini: [fill(0, STEPS(0)), fill(1, STEPS(3)), fine({ ...stroke(0, 1.2, STEPS(6.5)), square: true })],
  // Field, border, chief: the band across the top.
  scudoCapo: [fill(1, HEATER), fill(0, HEATER_IN), { ...fill(2, 'M0 0H100V32H0Z'), inside: HEATER_IN }, stroke(1, 3, 'M13 32H87')],
  // Two fields side by side.
  scudoPartito: [fill(1, FRENCH), fill(0, FRENCH_IN), { ...fill(2, 'M50 0H100V100H50Z'), inside: FRENCH_IN }, stroke(1, 2.4, 'M50 8V90')],
  scudoOvale: [fill(1, oval(50, 50, 41, 50)), fill(0, oval(50, 50, 36, 45)), fine(stroke(1, 1, oval(50, 50, 33.4, 42.4)))],
};

/** A ribbon bent like a smile: the band in front, its two tails folded behind. */
function ribbon(): Drawing {
  const y = (x: number, base: number) => base + 7 * (1 - ((x - 50) / 50) ** 2);
  const edge = (x0: number, x1: number, base: number) => times(17, (i): Point => { const x = x0 + ((x1 - x0) * i) / 16; return [x, y(x, base)]; });
  const band = polygon([...edge(12, 88, 38), ...edge(88, 12, 56)]);
  const tail = `M1 ${46}L17 ${47.5}V${66}L1 ${62.5}L6.5 55Z`;
  const fold = 'M12 58.7L17 66V59.8Z';
  return [
    shade(-0.22, fill(0, tail, mirrored(tail))), shade(-0.5, fill(0, fold, mirrored(fold))),
    fill(0, band), fine(stroke(1, 0.7, `M${edge(13.5, 86.5, 39.8).map((p) => at(...p)).join('L')}`, `M${edge(13.5, 86.5, 54.2).map((p) => at(...p)).join('L')}`)),
  ];
}

export const star = (x: number, y: number, r: number, points = 5, inner = 0.42) => polygon(times(points * 2, (i): Point => polar(x, y, i % 2 === 0 ? r : r * inner, -90 + (i * 180) / points)));

const CROWN_HALF = blob('50,72! 50,72 14,72! 4,36! 13,42 22,40 27,30! 34,42 42,40 50,20!', 0.3);

/** Leaves along a bent stem, for one side of a wreath. */
function branch(leaves: number, long: number, wide: number): string {
  const leaf = `M0 0C${wide} ${-long * 0.3} ${wide} ${-long * 0.75} 0 ${-long}C${-wide} ${-long * 0.75} ${-wide} ${-long * 0.3} 0 0Z`;
  return times(leaves, (i) => {
    const deg = 108 + (i * 128) / (leaves - 1);
    const [x, y] = polar(50, 50, 42, deg);
    const size = 1 - 0.3 * (i / (leaves - 1));
    return place(leaf, x, y, size, deg + 90 + 90 - 62) + place(leaf, x, y, size, deg + 90 + 90 - 118 + 0);
  }).join('');
}

export const ORNAMENTS: Record<string, Drawing> = {
  filetto: [stroke(0, 3, 'M1.5 50H98.5')],
  cartiglio: ribbon(),
  // A straight band with its ends folded behind. Colours: band, thread.
  fascia: [
    shade(-0.22, fill(0, 'M0 46H16V66H0L6 56Z', 'M100 46H84V66H100L94 56Z')), shade(-0.5, fill(0, 'M9 60L16 66V60Z', 'M91 60L84 66V60Z')),
    fill(0, 'M9 38H91V60H9Z'), fine(stroke(1, 0.8, 'M10 40.2H90', 'M10 57.8H90')),
  ],
  // Gold, jewels, lining.
  corona: [
    fill(2, 'M16 66C24 50 76 50 84 66Z'),
    fill(0, CROWN_HALF, mirrored(CROWN_HALF)),
    fill(0, circle(4, 33, 4), circle(27, 26, 4), circle(50, 15, 5), circle(73, 26, 4), circle(96, 33, 4)),
    cutLine(2, 'M10 74H90'), fill(0, rect(12, 76, 76, 11, 2)),
    fine(fill(1, circle(50, 81.5, 3.4), polygon([[30, 81.5], [34, 78], [38, 81.5], [34, 85]]), polygon([[62, 81.5], [66, 78], [70, 81.5], [66, 85]]), circle(20, 81.5, 2), circle(80, 81.5, 2))),
  ],
  alloro: [
    fill(0, branch(8, 17, 5), mirrored(branch(8, 17, 5))),
    stroke(0, 1.6, `M${at(...polar(50, 50, 42, 92))}A42 42 0 0 1 ${at(...polar(50, 50, 42, 232))}`, `M${at(...polar(50, 50, 42, 88))}A42 42 0 0 0 ${at(...polar(50, 50, 42, -52))}`),
  ],
  stelle: [fill(0, ...[18, 50, 82].map((x) => star(x, 50, 13)))],
  onde: [stroke(0, 5, curve('0,42 12.5,36 25,42 37.5,48 50,42 62.5,36 75,42 87.5,48 100,42'), curve('12,58 25,52 37.5,58 50,64 62.5,58 75,52 88,58'))],
  puntini: [fill(0, ...times(5, (i) => circle(10 + i * 20, 50, i === 2 ? 7 : 4.5)))],
  svolazzo: [stroke(0, 3, curve('2,58 22,42 42,44 50,54 44,62 38,54 50,44 72,42 98,58'))],
  baffo: [fill(0, blob('0,60! 30,44 64,40 100,46! 70,48 40,54 14,66! 18,60 10,59', 0.36))],
  pennellata: [fill(0, handCut('M0 44L30 40L70 43L100 38L96 56L60 58L28 62L3 58Z', 21, 1.2, 9))],
  raggi: [fill(0, ...times(9, (i) => { const a = -180 + i * 22.5; return polygon([polar(50, 76, 30, a - 2.4), polar(50, 76, i % 2 === 0 ? 50 : 42, a - 2.4), polar(50, 76, i % 2 === 0 ? 50 : 42, a + 2.4), polar(50, 76, 30, a + 2.4)]); }))],
  filettoDeco: [fill(0, 'M0 48.6H40V51.4H0Z', 'M60 48.6H100V51.4H60Z', 'M50 40L60 50L50 60L40 50Z'), cut('M50 45L55 50L50 55L45 50Z')],
  mattonella: [shade(0.08, fill(0, 'M50 30L85 50L50 70L15 50Z')), shade(-0.14, fill(0, 'M15 50L50 70V78L15 58Z')), shade(-0.34, fill(0, 'M85 50L50 70V78L85 58Z'))],
  sfumatura: [{ ...fill(0, rect(0, 45, 100, 10, 5)), fade: { to: 1, from: [0, 50], at: [100, 50] } }],
};
