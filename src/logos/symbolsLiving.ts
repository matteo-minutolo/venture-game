/** Animals, plants and food, and what is seen outdoors: drawn for this game, in a square of 100 by 100. */
import { around, circle, ellipse, flip, polar, poly, rect, ring, turn } from './geometry';
import { fill, line, soft, softLine } from './layers';
import type { Layer } from './layers';

/** Two of the same, one on each side of the middle. */
const both = (d: string) => d + flip(d);

function star(points: number, outer: number, inner: number, cx = 50, cy = 50): string {
  const step = 360 / points;
  return poly(...Array.from({ length: points }, (_, i) => (
    [...polar(cx, cy, outer, i * step - 90), ...polar(cx, cy, inner, (i + 0.5) * step - 90)]
  )).flat());
}

export const ANIMALS = {
  lion: [
    soft(star(14, 49, 40)), fill(both(circle(29, 28, 8))),
    fill('M27 42C27 27 37 21 50 21C63 21 73 27 73 42V56C73 73 62 83 50 83C38 83 27 73 27 56Z', both(circle(39, 46, 4.5)), 'M41 57H59L53 66V75H47V66Z'),
  ],
  cat: [
    fill('M11 6L35 24Q50 19 65 24L89 6V56C89 78 71 93 50 93C29 93 11 78 11 56Z', both(ellipse(32, 51, 6.5, 8.5)), 'M42 65H58L50 74Z'),
  ],
  dog: [
    fill('M31 12H69C76 26 78 46 74 62C70 82 62 93 50 93C38 93 30 82 26 62C22 46 24 26 31 12Z', both(circle(39, 42, 5)), ellipse(50, 66, 11, 8)),
    soft(both('M25 11C7 13 1 36 6 64C18 67 22 54 21 42Z')),
  ],
  fox: [
    fill('M5 6L34 28H66L95 6L91 48L50 74L9 48Z', both(circle(33, 45, 5))), soft(both('M10 56L47 80V95Z')), fill(circle(50, 90, 7)),
  ],
  bear: [
    fill(both(circle(19, 23, 14.5))), fill(circle(50, 55, 40), both(circle(35, 46, 5))), soft(ellipse(50, 70, 19, 15)), fill(ellipse(50, 63, 8, 5.5)),
  ],
  rabbit: [
    fill(both('M46 46C34 44 20 24 25 6C29 -3 42 4 46 18Z')), fill(ellipse(50, 70, 31, 26), both(circle(38, 65, 4.5)), 'M45 75H55L50 81Z'),
  ],
  monkey: [
    soft(both(circle(12, 48, 12))), fill(circle(50, 50, 40)), soft('M50 31C58 22 78 26 78 43C78 52 73 57 71 62C68 78 60 82 50 82C40 82 32 78 29 62C27 57 22 52 22 43C22 26 42 22 50 31Z'),
    fill(both(circle(38, 45, 5.5))), line('M40 67Q50 74 60 67', 5),
  ],
  deer: [
    line(both('M41 42C30 36 22 24 23 5M25 26L9 17M32 35L36 17'), 7), soft(both('M34 48C22 42 12 44 6 50C14 60 26 60 35 57Z')),
    fill('M35 46Q50 40 65 46L61 78Q58 95 50 95Q42 95 39 78Z', both(circle(43, 60, 3.5))),
  ],
  horse: [
    fill('M30 95C28 76 44 70 47 57C38 61 30 63 23 72L8 63C9 46 21 28 37 20L39 3L54 15C80 19 94 44 91 95Z', circle(42, 34, 4.5)),
    softLine('M61 27C75 37 81 58 80 84', 7),
  ],
  cow: [
    line(both('M31 24C18 23 12 15 14 5'), 8), soft(both('M27 32C16 27 6 30 2 38C10 48 20 48 28 44Z')),
    fill('M31 25H69L75 52C75 62 72 68 68 72H32C28 68 25 62 25 52Z', both(circle(38, 45, 4.5))), soft(ellipse(50, 79, 27, 16)),
    fill(both(ellipse(40, 78, 4, 5))),
  ],
  bull: [
    fill('M3 12C5 3 11 3 13 11C16 23 26 27 37 26H63C74 27 84 23 87 11C89 3 95 3 97 12C100 31 88 43 73 46L66 78Q62 94 50 94Q38 94 34 78L27 46C12 43 0 31 3 12Z',
      both(poly(34, 47, 45, 52, 43, 58, 36, 55)), ellipse(50, 79, 9, 5)),
  ],
  pig: [
    soft(both('M8 12L38 16L16 42Z')), fill(circle(50, 54, 39), both(circle(33, 45, 4.5))), soft(ellipse(50, 65, 19, 14)), fill(both(ellipse(43, 65, 3.5, 5.5))),
  ],
  sheep: [
    soft(circle(50, 24, 18)), soft(circle(28, 34, 18)), soft(circle(72, 34, 18)), soft(circle(20, 58, 18)), soft(circle(80, 58, 18)),
    soft(circle(34, 78, 17)), soft(circle(66, 78, 17)),
    fill('M32 46Q50 34 68 46V66C68 80 60 87 50 87C40 87 32 80 32 66Z', both(circle(42, 60, 4))), fill(both('M30 50L10 54Q14 66 30 62Z')),
  ],
  elephant: [
    soft(both('M27 18C10 8 0 24 2 44C4 62 14 72 27 66Z')),
    fill('M31 18Q50 6 69 18V50C69 60 62 62 62 72V84Q61 96 50 96Q39 96 38 84V72C38 62 31 60 31 50Z', both(circle(40, 40, 4.5))),
    line(both('M31 66Q24 72 26 82'), 6),
  ],
  paw: [
    fill('M50 47C66 47 82 66 79 80C76 94 62 88 50 88C38 88 24 94 21 80C18 66 34 47 50 47Z'),
    fill(both(turn(ellipse(35, 22, 10, 15), -8, 35, 22))), soft(both(turn(ellipse(13, 45, 9, 13), -20, 13, 45))),
  ],
  bird: [
    fill('M5 37L22 31C25 15 45 9 56 23C67 38 80 42 97 39C93 70 71 85 47 83C26 81 15 62 19 44Z', circle(35, 30, 4.5)),
    soft('M42 48C57 53 70 54 82 51C78 69 56 74 42 48Z'), line('M42 84V95M57 84V95', 5),
  ],
  swallow: [
    fill('M50 37C39 20 22 11 2 14C18 24 30 40 37 57L28 95L50 71L72 95L63 57C70 40 82 24 98 14C78 11 61 20 50 37Z'), fill(circle(50, 31, 11)),
  ],
  owl: [
    fill('M14 6Q34 18 50 18Q66 18 86 6V58C86 82 69 95 50 95C31 95 14 82 14 58Z', both(circle(33, 41, 14))), fill(both(circle(33, 41, 6.5))),
    soft('M50 47L58 57L50 69L42 57Z'), softLine('M38 80Q50 87 62 80', 6),
  ],
  rooster: [
    soft(circle(20, 15, 7), circle(31, 9, 7), circle(42, 15, 7)),
    fill('M18 33C16 20 34 14 40 25C46 36 47 44 58 46C68 47 73 36 73 8C94 18 101 48 86 68C76 81 56 84 44 78C28 70 24 52 23 43L6 39Z', circle(30, 30, 4)),
    soft('M22 46C28 52 26 62 20 62C14 62 13 54 22 46Z'), line('M50 82V95M64 80V95', 5),
  ],
  duck: [
    fill('M31 9C44 9 52 20 49 33C47 44 54 48 66 46C78 44 88 39 97 31C100 62 83 87 54 87C27 87 11 72 18 53C22 42 21 38 17 33L2 29L16 22C18 14 23 9 31 9Z', circle(31, 23, 4.5)),
    soft('M42 58C54 64 68 62 80 54C76 74 52 80 42 58Z'),
  ],
  penguin: [
    fill('M50 3C70 3 79 20 80 40L94 64L79 62C78 82 68 95 50 95C32 95 22 82 21 62L6 64L20 40C21 20 30 3 50 3Z', both(circle(40, 24, 4))),
    soft('M50 40C62 40 67 52 67 64C67 78 60 86 50 86C40 86 33 78 33 64C33 52 38 40 50 40Z'), soft(poly(43, 30, 57, 30, 50, 39)),
  ],
  bee: [
    soft(both(turn(ellipse(24, 40, 19, 11), 24, 24, 40))), line(both('M45 16C44 8 38 4 31 5'), 5), fill(circle(50, 23, 11)),
    fill('M34 38H66Q71 46 71 50H29Q29 46 34 38Z'), fill('M28 56H72Q72 63 70 68H30Q28 63 28 56Z'), fill('M33 74H67Q60 89 50 96Q40 89 33 74Z'),
  ],
  butterfly: [
    fill(both('M46 47C38 19 15 6 4 15C-3 34 16 56 46 54Z')), soft(both('M46 59C28 56 11 66 15 81C23 98 44 86 47 65Z')), line('M50 30V80', 6),
    line(both('M50 28C48 16 42 10 35 9'), 4),
  ],
  ladybird: [
    soft('M27 25A24 24 0 0 1 73 25Q50 14 27 25Z'), softLine(both('M42 12L34 3'), 5),
    fill('M47 25C20 26 9 44 9 60C9 80 28 95 47 96Z', circle(34, 44, 6), circle(24, 64, 6), circle(37, 78, 6)),
    fill(flip('M47 25C20 26 9 44 9 60C9 80 28 95 47 96Z') + flip(circle(34, 44, 6) + circle(24, 64, 6) + circle(37, 78, 6))),
  ],
  snail: [
    line('M13 36V62Q13 88 40 88H93', 12), softLine('M13 34L6 18M13 34L24 19', 5), fill(circle(62, 48, 32), circle(62, 48, 21)), softLine('M62 48A6 6 0 0 1 74 48A12 12 0 0 1 50 48', 6),
  ],
  turtle: [
    fill('M8 63A37 38 0 0 1 82 63Z', poly(45, 33, 57, 41, 57, 53, 45, 60, 33, 53, 33, 41)), soft('M80 58C80 44 98 40 98 55C98 66 90 70 78 70Z'),
    soft('M14 69H34L30 86H17Z', 'M56 69H76L73 86H60Z'),
  ],
  frog: [
    fill(both(ring(24, 28, 17, 8))), fill(both(circle(24, 28, 4))), fill('M8 48Q50 28 92 48C100 66 80 90 50 90C20 90 0 66 8 48Z'), softLine('M22 60Q50 82 78 60', 7),
  ],
  snake: [
    line('M12 84H68A15 15 0 0 0 68 54H34A15 15 0 0 1 34 24H60', 13), fill('M56 10H72Q90 12 90 24Q90 36 72 38H56Z', circle(70, 21, 4)), softLine('M90 25L97 21M90 25L97 30', 4),
  ],
  whale: [
    fill('M3 57C3 37 22 29 42 31C61 33 68 48 78 46C70 38 67 28 70 18C79 20 84 25 86 32C90 25 94 22 99 23C101 38 96 50 89 60C81 77 60 86 40 84C16 83 3 73 3 57Z', circle(24, 55, 4.5)),
    softLine('M33 22C33 11 25 7 18 12M33 22C33 11 41 7 48 12', 6),
  ],
  dolphin: [
    fill('M3 62C16 36 38 23 58 24C62 13 71 8 82 8C76 17 76 24 79 31C93 42 97 58 94 72L99 88L83 80L69 87L76 73C70 60 57 56 43 59C33 61 24 66 16 68Z', circle(33, 45, 3.5)),
    softLine('M10 91Q22 82 34 91Q46 100 58 91', 6),
  ],
  octopus: [
    fill('M20 45A30 38 0 0 1 80 45V58Q50 68 20 58Z', both(circle(39, 42, 5.5))), line(both('M27 60C28 76 22 84 7 79'), 10), softLine(both('M42 64C43 80 36 92 24 93'), 10),
  ],
  crab: [
    fill('M20 62C20 46 34 42 50 42C66 42 80 46 80 62C80 78 66 84 50 84C34 84 20 78 20 62Z', both(circle(40, 58, 4.5))),
    line(both('M24 50L15 38'), 7), fill(both('M12 38C-3 30 0 8 16 5L15 20L28 12C32 26 26 38 12 38Z')), softLine(both('M20 70L6 72M25 79L12 88'), 6),
  ],
  shell: [
    ...[-2, -1, 0, 1, 2].map((i) => {
      const d = turn('M50 80L39 17Q40 5 50 5Q60 5 61 17Z', i * 19, 50, 84);
      return i % 2 === 0 ? fill(d) : soft(d);
    }),
    fill('M35 86H65L59 97H41Z'),
  ],
} satisfies Record<string, Layer[]>;

const LOBE = 'M50 46C36 38 30 26 34 16C38 6 47 8 50 16C53 8 62 6 66 16C70 26 64 38 50 46Z';
const SEED = (x: number, y: number) => ellipse(x, y, 2.5, 4);

export const PLANTS = {
  tree: [fill(circle(50, 34, 30)), fill(circle(28, 50, 21)), fill(circle(72, 50, 21)), soft('M45 72H55L59 96H41Z')],
  pine: [fill(poly(50, 3, 74, 34, 26, 34)), fill(poly(38, 38, 62, 38, 84, 60, 16, 60)), fill(poly(30, 64, 70, 64, 92, 84, 8, 84)), soft(rect(43, 86, 14, 11))],
  tulip: [
    fill('M24 8L38 22L50 5L62 22L76 8C82 36 72 54 50 54C28 54 18 36 24 8Z'), line('M50 56V95', 7), soft('M46 92C22 92 12 78 10 60C32 60 46 72 46 92Z', 'M54 92C78 92 88 78 90 60C68 60 54 72 54 92Z'),
  ],
  rose: [
    ...[0, 1, 2, 3, 4].map((i) => fill(circle(...polar(50, 34, 17, i * 72 - 90), 17))),
    softLine('M50 36A5 5 0 0 1 60 36A11 11 0 0 1 38 36A16 16 0 0 1 62 23', 6), line('M50 68V96', 7), soft('M54 90C58 72 74 66 92 70C88 86 72 94 54 90Z'),
  ],
  lotus: [
    fill('M50 12C66 32 66 62 50 84C34 62 34 32 50 12Z'), soft(both('M34 30C24 32 18 36 18 36C18 60 28 76 44 84C32 66 30 48 34 30Z')), fill(both('M12 50C6 51 2 54 2 54C8 76 24 88 42 88C24 80 14 66 12 50Z')),
  ],
  shamrock: [
    fill(turn(LOBE, 0, 50, 48), turn(LOBE, 180, 50, 48)), soft(turn(LOBE, 90, 50, 48), turn(LOBE, 270, 50, 48)), line('M56 56C66 68 70 80 68 95', 6),
  ],
  mushroom: [
    fill('M4 52C4 24 24 7 50 7C76 7 96 24 96 52Q96 58 90 58H10Q4 58 4 52Z', circle(32, 34, 7), circle(60, 25, 7), circle(75, 44, 5)), soft('M36 63H64C62 76 66 84 69 95H31C34 84 38 76 36 63Z'),
  ],
  cactus: [
    line('M50 14V74', 21), line('M50 56H34Q22 56 22 44V34', 12), line('M50 46H66Q78 46 78 34V24', 12), soft('M24 80H76L70 97H30Z'),
  ],
  acorn: [
    soft('M8 40C10 20 28 14 50 14C72 14 90 20 92 40Q92 46 86 46H14Q8 46 8 40Z'), line('M50 14V4', 7), fill('M17 52H83C82 74 68 88 50 97C32 88 18 74 17 52Z'),
  ],
  laurel: [
    softLine(both('M46 91A41 41 0 0 1 22 20'), 4),
    fill(both([106, 134, 162, 190, 218].map((a) => {
      const [x, y] = polar(50, 50, 41, a);
      return turn(ellipse(x, y, 6, 12.5), a + 25, x, y);
    }).join(''))),
    fill(star(5, 19, 8.5, 50, 50)),
  ],
  apple: [
    fill('M50 30C40 22 10 20 10 54C10 78 28 95 40 95C45 95 47 92 50 92C53 92 55 95 60 95C72 95 90 78 90 54C90 20 60 22 50 30Z'), soft('M52 22C50 8 62 1 76 3C76 16 66 24 52 22Z'),
  ],
  lemon: [
    fill(turn('M3 50Q11 44 15 36C22 20 36 16 50 16C64 16 78 20 85 36Q89 44 97 50Q89 56 85 64C78 80 64 84 50 84C36 84 22 80 15 64Q11 56 3 50Z', -35)), softLine(turn('M30 34Q40 26 54 27', -35), 7),
  ],
  strawberry: [
    fill('M10 38C10 26 28 24 50 24C72 24 90 26 90 38C90 64 68 88 50 97C32 88 10 64 10 38Z', SEED(34, 48), SEED(66, 48), SEED(50, 56), SEED(38, 68), SEED(62, 68), SEED(50, 80)),
    soft('M50 20C38 6 24 8 16 16C26 20 30 24 34 30L50 24L66 30C70 24 74 20 84 16C76 8 62 6 50 20Z'),
  ],
  pineapple: [
    soft('M50 32C36 30 26 20 24 8C34 10 40 14 44 20C44 12 46 6 50 1C54 6 56 12 56 20C60 14 66 10 76 8C74 20 64 30 50 32Z'),
    fill('M50 37C70 37 78 52 78 66C78 84 68 97 50 97C32 97 22 84 22 66C22 52 30 37 50 37Z',
      ...[[50, 48], [37, 60], [63, 60], [50, 72], [37, 84], [63, 84]].map(([x, y]) => poly(x!, y! - 5.5, x! + 5.5, y!, x!, y! + 5.5, x! - 5.5, y!))),
  ],
  chilli: [
    soft('M58 24C60 12 68 4 80 3L84 12C76 14 72 18 72 24Z'), fill('M50 34C48 26 80 22 84 32C92 58 66 92 12 95C36 82 52 60 50 34Z'),
  ],
  tomato: [
    fill('M50 26C74 18 95 32 95 56C95 80 76 95 50 95C24 95 5 80 5 56C5 32 26 18 50 26Z'), soft(star(5, 25, 9, 50, 28)), line('M50 26V7', 7),
  ],
  coffeeBean: [
    fill(turn('M46 4C22 6 12 28 12 50C12 72 22 94 46 96C34 80 58 66 48 50C38 34 34 20 46 4Z', 35)), soft(turn('M55 4C79 7 88 28 88 50C88 72 78 93 55 96C44 82 68 66 58 50C48 34 45 20 55 4Z', 35)),
  ],
  croissant: [
    fill('M36 28L50 21L64 28L59 60H41Z'), soft('M31 30L37 61L22 68L10 48Z', 'M69 30L63 61L78 68L90 48Z'), fill('M7 53L18 71L16 88C4 82 0 66 7 53Z', 'M93 53L82 71L84 88C96 82 100 66 93 53Z'),
  ],
  pizza: [
    fill(`M12 26L50 97L88 26Q50 10 12 26Z${circle(38, 38, 7)}${circle(62, 42, 7)}${circle(49, 66, 6)}`), softLine('M9 17Q50 -1 91 17', 11),
  ],
  burger: [
    fill('M8 42C8 22 26 11 50 11C74 11 92 22 92 42Z'), softLine('M8 53Q18 61 28 53Q38 45 48 53Q58 61 68 53Q80 45 92 53', 8), fill(rect(8, 63, 84, 9, 4.5)), fill('M8 77H92Q92 92 78 92H22Q8 92 8 77Z'),
  ],
  cupcake: [
    fill(circle(50, 11, 7)), fill('M14 54C4 42 14 32 24 34C24 22 38 18 50 18C62 18 76 22 76 34C86 32 96 42 86 54Z'), soft('M18 60H32L35 95H26Z', 'M37 60H63L60 95H40Z', 'M68 60H82L74 95H65Z'),
  ],
  beer: [
    soft('M14 32C4 24 12 12 22 15C24 4 40 2 45 10C54 4 68 8 68 18C78 20 78 32 68 32Z'), fill(`M16 38H68V95H16Z${rect(27, 50, 7, 33, 3.5)}${rect(49, 50, 7, 33, 3.5)}`), line('M71 48H80Q89 48 89 57V70Q89 79 80 79H71', 8),
  ],
  egg: [soft('M50 4C70 4 84 34 84 58C84 82 70 96 50 96C30 96 16 82 16 58C16 34 30 4 50 4Z'), fill(circle(50, 62, 20))],
  noodles: [
    softLine('M28 48V12M42 48V12M56 48V12', 6), line('M16 20L94 8M16 33L94 27', 6), fill('M4 50H96C96 70 84 82 72 86V94H28V86C16 82 4 70 4 50Z'),
  ],
} satisfies Record<string, Layer[]>;

const MILL = 'M52 40L58 6L72 9L61 41Z';
const SPIKE = 'M50 50V8M50 24L38 13M50 24L62 13';

export const LANDSCAPE = {
  hills: [fill(circle(68, 27, 15)), soft('M34 62C48 44 68 40 98 52V90H50Z'), fill('M2 58C22 44 44 52 60 70C70 80 82 86 98 90H2Z')],
  volcano: [
    fill('M36 40H64L98 94H2Z', 'M40 40L44 60L50 52L55 68L60 40Z'), soft(circle(38, 22, 11)), soft(circle(54, 14, 12)), soft(circle(66, 27, 9)),
  ],
  lighthouse: [
    fill('M40 14L50 5L60 14V26H40Z', 'M38 31H62L64 47H36Z', 'M33 67H67L70 92H30Z'), soft('M35.5 51H64.5L66.5 63H33.5Z'), soft('M35 14L8 7V29L35 22Z', 'M65 14L92 7V29L65 22Z'),
    line('M18 95H82', 7),
  ],
  castle: [
    fill('M4 24H13V33H22V24H31V44H40V35H46V44H54V35H60V44H69V24H78V33H87V24H96V94H60V76A10 10 0 0 0 40 76V94H4Z', rect(14, 48, 7, 14), rect(79, 48, 7, 14)), soft('M53 30V4L76 11L57 18V30Z'),
  ],
  belltower: [
    fill(poly(50, 2, 66, 24, 34, 24)), fill('M34 29H66V56H34Z', 'M42 56V44A8 8 0 0 1 58 44V56Z'), soft(rect(34, 60, 32, 34)), fill(rect(26, 90, 48, 7)),
  ],
  windmill: [
    soft('M38 48H62L70 95H30Z'), fill(turn(MILL, 0, 50, 41), turn(MILL, 90, 50, 41), turn(MILL, 180, 50, 41), turn(MILL, 270, 50, 41)), fill(circle(50, 41, 7)),
  ],
  cloud: [
    fill('M26 84C10 84 2 74 2 62C2 50 11 41 23 41C25 23 39 13 54 13C70 13 82 24 84 39C93 41 98 50 98 61C98 75 88 84 74 84Z'), softLine('M30 62A24 20 0 0 1 56 36', 7),
  ],
  rain: [
    fill('M27 60C13 60 5 52 5 42C5 32 12 25 22 24C25 11 37 4 50 4C64 4 75 13 77 26C88 27 95 34 95 43C95 53 87 60 76 60Z'), softLine('M30 72L24 90M52 72L46 94M74 72L68 90', 8),
  ],
  snowflake: [line(around(3, (_, i) => turn(SPIKE, i * 120)), 7), softLine(around(3, (_, i) => turn(SPIKE, i * 120 + 60)), 7)],
  moon: [fill('M58 6C32 4 8 24 8 52C8 78 29 96 53 96C70 96 84 87 91 73C62 80 38 54 58 6Z'), soft(star(5, 15, 6.5, 74, 30))],
  star: [fill(poly(...[0, 1, 2, 3, 4].flatMap((i) => [50, 53, ...polar(50, 53, 50, i * 72 - 90), ...polar(50, 53, 21, i * 72 - 54)]))),
    soft(poly(...[0, 1, 2, 3, 4].flatMap((i) => [50, 53, ...polar(50, 53, 50, i * 72 - 90), ...polar(50, 53, 21, i * 72 - 126)])))],
  comet: [fill(star(5, 27, 12, 68, 66)), softLine('M40 58L10 28M52 44L26 10M40 78L8 58', 9)],
  bigWave: [
    fill('M3 90C5 46 30 14 62 14C84 14 97 30 95 46C88 36 74 34 66 42C54 54 62 76 97 90Z'), soft(circle(84, 58, 5), circle(76, 68, 4)),
  ],
  planet: [soft(circle(50, 50, 28)), line('M23 62C8 72 4 80 8 83C16 90 50 70 70 50C88 32 98 18 92 14C88 11 78 16 68 25', 8)],
  river: [
    fill('M2 26L22 6L38 24L54 10L98 46H2Z'), soft('M40 52H54C40 64 80 68 74 94H34C48 72 22 66 40 52Z'), fill('M2 52H30C16 66 36 74 22 94H2Z', 'M66 52H98V94H84C88 74 58 64 66 52Z'),
  ],
  footprint: [fill('M30 6C46 6 48 26 44 40C42 48 24 50 20 42C12 28 16 6 30 6Z', 'M23 54L43 52C44 64 24 66 23 54Z'), soft('M70 32C84 32 88 54 80 68C76 76 58 74 56 66C52 52 54 32 70 32Z', 'M57 78L77 80C76 92 56 90 57 78Z')],
  beehive: [fill(rect(32, 6, 36, 14, 7)), soft(rect(20, 24, 60, 15, 7.5)), fill(rect(11, 43, 78, 15, 7.5)), soft(rect(11, 62, 78, 15, 7.5)), fill(rect(18, 81, 64, 15, 7.5), circle(50, 88.5, 5))],
} satisfies Record<string, Layer[]>;
