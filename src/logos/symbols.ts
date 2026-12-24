/** The catalogue of symbols, all drawn for this game, in a square of 100 by 100. */
import { around, circle, ellipse, flip, move, polar, poly, rect, regular, ring, sector, turn } from './geometry';

export interface Layer {
  d: string;
  /** Drawn in the second, quieter tone. */
  soft?: boolean;
  /** Drawn as a line this thick instead of being filled. */
  line?: number;
  /** Lines end square instead of round. */
  square?: boolean;
}

const fill = (...d: string[]): Layer => ({ d: d.join('') });
const soft = (...d: string[]): Layer => ({ d: d.join(''), soft: true });
const line = (d: string, width: number): Layer => ({ d, line: width });
const softLine = (d: string, width: number): Layer => ({ d, line: width, soft: true });
const square = (layer: Layer): Layer => ({ ...layer, square: true });

function gearPath(teeth: number, outer: number, root: number): string {
  const step = 360 / teeth;
  return poly(...Array.from({ length: teeth }, (_, i) => {
    const a = i * step - 90;
    return [
      ...polar(50, 50, root, a - step * 0.3), ...polar(50, 50, outer, a - step * 0.18),
      ...polar(50, 50, outer, a + step * 0.18), ...polar(50, 50, root, a + step * 0.3),
    ];
  }).flat());
}

function sawPath(teeth: number, outer: number, root: number): string {
  const step = 360 / teeth;
  return poly(...Array.from({ length: teeth }, (_, i) => (
    [...polar(50, 50, outer, i * step), ...polar(50, 50, root, i * step + step * 0.2)]
  )).flat());
}

const TECHNOLOGY = {
  brackets: [line('M32 22L8 50L32 78', 11), line('M68 22L92 50L68 78', 11), softLine('M57 16L43 84', 10)],
  prompt: [line('M14 20L44 50L14 80', 13), softLine('M54 80H88', 13)],
  network: [
    softLine('M50 50L18 24M50 50L84 28M50 50L26 84M50 50L78 80', 7),
    fill(circle(50, 50, 16)), fill(circle(18, 22, 11), circle(84, 28, 13), circle(26, 84, 13), circle(78, 80, 9)),
  ],
  pixels: [
    fill(rect(6, 42, 50, 50, 3)), soft(rect(62, 34, 28, 28, 2)), fill(rect(40, 20, 16, 16, 1)), soft(rect(64, 10, 10, 10)),
  ],
  cube: [
    soft(poly(50, 5, 89, 27, 50, 49, 11, 27)),
    fill(poly(7, 34, 46, 56, 46, 97, 7, 75)), fill(poly(93, 34, 93, 75, 54, 97, 54, 56)),
  ],
  orbit: [
    softLine(turn(ellipse(50, 50, 44, 17), -32), 7), fill(circle(50, 50, 20)), fill(circle(87, 27, 10)),
  ],
  chip: [
    square(softLine('M34 5V95M50 5V95M66 5V95M5 34H95M5 50H95M5 66H95', 7)),
    fill(rect(18, 18, 64, 64, 7), rect(30, 30, 40, 40, 3), rect(39, 39, 22, 22, 2)),
  ],
  toggles: [
    fill(rect(6, 14, 88, 33, 16.5), circle(77, 30.5, 10)), soft(rect(6, 53, 88, 33, 16.5), circle(23, 69.5, 10)),
  ],
} satisfies Record<string, Layer[]>;

const LINK = 'M18.1 62.1L38.1 42.1A14 14 0 0 1 57.9 61.9L37.9 81.9A14 14 0 0 1 18.1 62.1Z';

const FINANCE = {
  coins: [
    fill(rect(10, 74, 66, 17, 8.5), rect(20, 53, 66, 17, 8.5), rect(12, 32, 66, 17, 8.5)), soft(rect(24, 11, 66, 17, 8.5)),
  ],
  barsRising: [soft(rect(7, 66, 17, 27, 3), rect(30, 48, 17, 45, 3)), fill(rect(53, 28, 17, 65, 3), rect(76, 7, 17, 86, 3))],
  vault: [
    fill(rect(7, 7, 86, 86, 12), circle(50, 50, 31)), softLine('M34 34L66 66M66 34L34 66', 8), fill(circle(50, 50, 13)),
  ],
  columns: [
    fill(poly(50, 6, 94, 31, 6, 31)), soft(rect(15, 38, 14, 36), rect(43, 38, 14, 36), rect(71, 38, 14, 36)), fill(rect(6, 81, 88, 12)),
  ],
  balance: [
    line('M50 10V86M30 90H70M17 25H83', 8), softLine('M19 27L5 58M19 27L33 58M81 27L67 58M81 27L95 58', 4),
    fill('M1 59H37A18 18 0 0 1 1 59Z', 'M63 59H99A18 18 0 0 1 63 59Z'),
  ],
  percent: [fill(ring(25, 25, 19, 8), ring(75, 75, 19, 8)), softLine('M80 14L20 86', 11)],
  splitCoin: [fill('M47 5A39 39 0 0 0 47 83Z'), soft('M54 17A39 39 0 0 1 54 95Z')],
  trend: [softLine('M8 92H92', 8), line('M9 70L34 44L52 59L85 24', 11), line('M61 18H89V46', 11)],
  key: [fill(ring(28, 50, 24, 10), rect(50, 44, 45, 12, 2)), fill(rect(68, 54, 9, 14), rect(84, 54, 11, 20, 2))],
  chain: [line(LINK, 10), softLine(turn(LINK, 180), 10)],
} satisfies Record<string, Layer[]>;

const LEAF_UP = 'M48 60C20 62 6 44 6 20C34 18 50 34 48 60Z';
const PETAL = 'M50 47C28 34 30 5 50 5S72 34 50 47Z';

const LIFE = {
  helix: [
    softLine('M34 13H66M36 50H64M34 87H66', 7),
    softLine('M76 4C76 30 24 26 24 50S76 70 76 96', 10), line('M24 4C24 30 76 26 76 50S24 70 24 96', 11),
  ],
  molecule: [
    line(regular(6, 30, 42, 58), 10), line('M68 43L82 21', 8), fill(circle(83, 18, 13)), soft(circle(42, 58, 11)),
  ],
  flask: [
    soft('M31 62H69L82 86H18Z'), line('M40 9V37L13 82Q9 91 19 91H81Q91 91 87 82L60 37V9', 9), line('M33 8H67', 9),
  ],
  cell: [
    fill(ring(50, 50, 45, 36)), fill(circle(42, 57, 16)), soft(circle(66, 36, 8), circle(70, 60, 6), circle(42, 28, 5)),
  ],
  tube: [
    soft('M37 38L64 58L42 81A15 15 0 0 1 18 63Z'), line('M56 13L18 63A15 15 0 0 0 42 81L80 31', 9), line('M48 8L88 38', 9),
    fill(circle(80, 65, 9), circle(66, 86, 6)),
  ],
  sprout: [line('M50 94V52', 9), fill(LEAF_UP), soft('M53 46C52 20 68 7 94 7C96 36 80 49 53 46Z')],
  pulse: [line('M5 54H25L40 19L59 83L70 54H95', 11)],
  heart: [
    fill('M47 90C16 67 5 51 5 34C5 19 15 11 26 11C35 11 43 16 47 26Z'),
    soft(flip('M47 90C16 67 5 51 5 34C5 19 15 11 26 11C35 11 43 16 47 26Z')),
  ],
  petals: [fill(turn(PETAL, 45), turn(PETAL, 225)), soft(turn(PETAL, 135), turn(PETAL, 315))],
  stethoscope: [
    line('M22 9H12V34A21 21 0 0 0 54 34V9H44', 9), softLine('M33 56V68A22 22 0 0 0 77 68V56', 9), fill(ring(77, 43, 15, 6)),
  ],
  capsule: [
    fill(turn('M47 27H26A23 23 0 0 0 26 73H47Z', -45)), soft(turn('M53 27H74A23 23 0 0 1 74 73H53Z', -45)),
  ],
  tooth: [
    fill('M50 20C39 8 12 6 12 34C12 53 23 58 27 82C29 95 41 94 43 81C45 67 46 61 50 61S55 67 57 81C59 94 71 95 73 82C77 58 88 53 88 34C88 6 61 8 50 20Z'),
  ],
} satisfies Record<string, Layer[]>;

const BLADE = 'M45 36C42 22 45 10 52 1C57 12 58 24 55 36Z';
const WAVE = 'M7 30C18 17 34 17 50 30S82 43 93 30';

const ENERGY = {
  bolt: [fill(poly(62, 3, 16, 57, 45, 57, 36, 97, 84, 40, 54, 40))],
  sun: [
    fill(circle(50, 50, 21)),
    line(around(4, (a) => turn('M50 7V17', a)), 10), softLine(around(4, (a) => turn('M50 9V17', a + 45)), 10),
  ],
  turbine: [
    soft(poly(47, 46, 53, 46, 57, 97, 43, 97)), fill(turn(BLADE, 0, 50, 39), turn(BLADE, 120, 50, 39), turn(BLADE, 240, 50, 39)),
    fill(circle(50, 39, 5)),
  ],
  leaf: [fill('M11 83C2 38 36 8 91 9Z'), soft('M17 89C62 98 97 62 94 14Z')],
  flame: [
    fill(
      'M53 3C58 26 86 36 86 63C86 83 69 97 50 97S14 83 14 63C14 48 23 41 29 29C34 38 40 41 42 38C46 29 42 16 53 3Z',
      'M50 87C39 87 32 79 32 70C32 59 45 57 50 44C58 55 68 59 68 70C68 79 61 87 50 87Z',
    ),
  ],
  waves: [line(move(WAVE, 0, -5), 11), softLine(move(WAVE, 0, 20), 11), line(move(WAVE, 0, 45), 11)],
  drop: [
    fill('M50 3C66 28 84 45 84 64A34 34 0 0 1 16 64C16 45 34 28 50 3Z', 'M29 64A21 21 0 0 0 50 85V76A12 12 0 0 1 38 64Z'),
  ],
  solarPanel: [
    soft('M32 34A18 18 0 0 1 68 34Z'), softLine('M50 7V6M23 18L22 17M77 18L78 17', 8),
    fill(poly(26, 41, 47, 41, 47, 61, 19, 61), poly(53, 41, 74, 41, 81, 61, 53, 61), poly(17, 67, 47, 67, 47, 90, 9, 90),
      poly(53, 67, 83, 67, 91, 90, 53, 90)),
  ],
  pylon: [
    line('M50 7L28 93M50 7L72 93', 8), line('M20 32H80M12 54H88', 8), softLine('M39 56L66 80M61 56L34 80', 6),
  ],
} satisfies Record<string, Layer[]>;

const GRAIN = 'M47 92C27 92 20 79 20 67C38 67 47 75 47 92Z';

const TABLE = {
  wheat: [
    line('M50 97V44', 6), fill('M50 3C62 14 62 26 50 38C38 26 38 14 50 3Z'),
    fill(GRAIN, move(GRAIN, 0, -25), flip(GRAIN), move(flip(GRAIN), 0, -25)),
  ],
  grapes: [
    fill(circle(22, 41, 12.5), circle(50, 41, 12.5), circle(78, 41, 12.5), circle(36, 63, 12.5), circle(64, 63, 12.5), circle(50, 85, 12.5)),
    soft('M50 24C44 8 60 0 80 5C78 20 66 28 50 24Z'),
  ],
  olive: [
    line('M8 16C40 12 70 26 92 52', 6), soft('M32 14C38 2 54 -1 68 6C62 18 46 22 32 14Z', 'M64 28C74 20 88 22 97 32C88 42 74 40 64 28Z'),
    fill(ellipse(32, 56, 16, 22)), fill(ellipse(66, 73, 16, 22)), line('M32 36L36 16M66 53L62 26', 5),
  ],
  loaf: [
    fill(
      'M12 46C1 24 20 11 50 11S99 24 88 46V79Q88 89 78 89H22Q12 89 12 79Z',
      poly(30, 30, 39, 26, 34, 52, 25, 56), poly(50, 28, 59, 24, 54, 50, 45, 54), poly(70, 30, 79, 26, 74, 52, 65, 56),
    ),
  ],
  cheese: [
    soft('M5 51L66 12Q93 22 95 51Z'), fill(`M5 58H95V89H5Z${circle(28, 74, 8)}${circle(52, 68, 5)}${circle(74, 76, 7)}`),
  ],
  fish: [
    fill(`M4 50C20 19 54 16 74 43L96 22V78L74 57C54 84 20 81 4 50Z${circle(25, 45, 5.5)}`), softLine('M44 34Q53 50 44 66', 6),
  ],
  citrus: [
    fill(sector(50, 27, 47, 0, 180, 39)),
    ...[30, 90, 150].map((a, i) => {
      const [x, y] = polar(50, 28, 5, a);
      const wedge = sector(x, y, 28, a - 27, a + 27);
      return i === 1 ? fill(wedge) : soft(wedge);
    }),
  ],
  cherries: [
    line('M27 58C32 34 44 20 62 9C60 28 64 40 72 52', 6), fill(circle(26, 75, 20)), fill(circle(73, 70, 20)),
    soft('M62 9C74 -1 90 4 97 17C85 27 69 23 62 9Z'),
  ],
  bottle: [
    fill('M23 4H41V29C41 38 52 42 52 55V96H12V55C12 42 23 38 23 29Z'),
    soft('M60 42H94C94 62 88 70 81 72V87H91V96H63V87H73V72C66 70 60 62 60 42Z'),
  ],
  pot: [
    fill('M13 41H87V73A16 16 0 0 1 71 89H29A16 16 0 0 1 13 73Z'), line('M5 52H13M87 52H95', 9), soft('M17 34A33 21 0 0 1 83 34Z'), fill(circle(50, 9, 6.5)),
  ],
  iceCream: [soft(poly(29, 54, 71, 54, 50, 98)), fill('M22 37A28 28 0 0 1 78 37A6.5 6.5 0 0 1 78 50H22A6.5 6.5 0 0 1 22 37Z')],
  honey: [fill(regular(6, 24, 27, 31), regular(6, 24, 50, 71)), soft(regular(6, 24, 73, 31))],
  carrot: [
    softLine(turn('M50 26V3M43 27L29 9M57 27L71 9', 38), 9),
    fill(turn('M50 98C36 82 27 56 32 40Q50 27 68 40C73 56 64 82 50 98Z', 38)),
  ],
  cup: [
    fill('M10 40H74V66A24 24 0 0 1 50 90H34A24 24 0 0 1 10 66Z'), line('M75 48H80A11 11 0 0 1 80 70H74', 8),
    softLine('M30 28C24 20 36 16 30 8M54 28C48 20 60 16 54 8', 7),
  ],
} satisfies Record<string, Layer[]>;

const NEEDLE = `M50 1C57 1 58 8 58 15L52 99H48L42 15C42 8 43 1 50 1Z${rect(47.5, 7, 5, 15, 2.5)}`;
const GEM_SIDE = poly(24, 12, 44, 12, 30, 36, 3, 36);
const GEM_LOW = poly(5, 42, 30, 42, 44, 86);
const BOW = 'M39 50L10 24Q5 20 5 28V72Q5 80 10 76Z';

const STYLE = {
  needle: [softLine('M84 18C62 0 18 8 22 34S66 48 64 70S28 96 10 82', 6), fill(turn(NEEDLE, 45))],
  hanger: [line('M39 21A11 11 0 1 1 52 32Q50 34 50 42L91 69Q99 79 87 79H13Q1 79 9 69L50 42', 9)],
  gem: [
    fill(GEM_SIDE, flip(GEM_SIDE)), soft(poly(49, 12, 51, 12, 65, 36, 35, 36)),
    soft(GEM_LOW, flip(GEM_LOW)), fill(poly(36, 42, 64, 42, 50, 94)),
  ],
  button: [
    softLine(circle(50, 50, 41), 8),
    fill(circle(50, 50, 31), circle(40, 40, 5.5), circle(60, 40, 5.5), circle(40, 60, 5.5), circle(60, 60, 5.5)),
  ],
  crown: [
    fill('M8 33L30 52L50 20L70 52L92 33L84 73H16Z'), soft(rect(16, 80, 68, 11, 2)),
    fill(circle(8, 24, 7), circle(50, 11, 8), circle(92, 24, 7)),
  ],
  scissors: [
    fill(ring(23, 78, 18, 8), ring(77, 78, 18, 8)), softLine('M67 64L31 8', 10), line('M33 64L69 8', 10),
  ],
  dress: [
    fill('M31 4H39Q50 24 61 4H69L67 24Q66 32 62 42H38Q34 32 33 24Z'), soft(rect(36, 46, 28, 7)), fill('M36 57H64Q70 80 90 95H10Q30 80 36 57Z'),
  ],
  bow: [fill(BOW, flip(BOW)), soft(rect(43, 36, 14, 28, 5))],
  heel: [fill('M7 16C20 22 26 40 40 53C54 66 74 64 89 71Q98 76 95 86H62C46 86 36 74 26 62V93H16V54C11 42 7 30 7 16Z')],
  handbag: [
    line('M30 40V31A20 20 0 0 1 70 31V40', 8), soft('M13 40H87L89 58Q50 78 11 58Z'),
    fill('M10 66Q50 87 90 66L93 92H7Z'), fill(circle(50, 62, 6)),
  ],
  spool: [
    fill(rect(13, 5, 74, 15, 4), rect(13, 80, 74, 15, 4)),
    soft(poly(24, 33, 76, 25, 76, 36, 24, 44), poly(24, 49, 76, 41, 76, 52, 24, 60), poly(24, 65, 76, 57, 76, 68, 24, 76)),
  ],
} satisfies Record<string, Layer[]>;

const MOTOR = {
  wheel: [
    fill(ring(50, 50, 47, 36)), softLine(around(5, (a) => turn('M50 41V20', a)), 10), fill(ring(50, 50, 14, 5)),
  ],
  piston: [
    fill(rect(15, 5, 70, 10, 3), rect(15, 19, 70, 8)), fill(rect(15, 31, 70, 24, 3), circle(50, 43, 6)),
    soft(poly(42, 59, 58, 59, 62, 72, 38, 72)), fill(ring(50, 81, 16, 7)),
  ],
  steeringWheel: [
    fill(ring(50, 50, 47, 36)), soft('M15 42Q50 30 85 42V52Q64 54 60 84H40Q36 54 15 52Z'),
  ],
  car: [
    fill(
      'M3 69V59Q3 50 14 48L25 46L39 28Q43 23 50 23H66Q75 23 79 30L87 46Q97 48 97 58V69H91A16.5 16.5 0 0 0 58 69H42A16.5 16.5 0 0 0 9 69Z',
      'M37 46L47 32H56V46Z', 'M62 46V32H66Q70 32 72 36L77 46Z',
    ),
    fill(circle(25.5, 71, 11), circle(74.5, 71, 11)),
  ],
  road: [
    fill(poly(37, 7, 63, 7, 97, 93, 3, 93), poly(48, 13, 52, 13, 53, 29, 47, 29), poly(46.5, 39, 53.5, 39, 55, 61, 45, 61),
      poly(44, 71, 56, 71, 58, 93, 42, 93)),
  ],
  gauge: [
    fill(sector(50, 57, 46, 160, 262, 33)), soft(sector(50, 57, 46, 268, 380, 33)), line('M50 57L67 37', 9), fill(circle(50, 57, 11)),
  ],
  flag: [
    line('M12 7V94', 9),
    fill(...[0, 1, 2, 3].flatMap((i) => [0, 1, 2].filter((j) => (i + j) % 2 === 0).map((j) => rect(21 + i * 19, 7 + j * 19, 19, 19)))),
    soft(...[0, 1, 2, 3].flatMap((i) => [0, 1, 2].filter((j) => (i + j) % 2 === 1).map((j) => rect(21 + i * 19, 7 + j * 19, 19, 19)))),
  ],
} satisfies Record<string, Layer[]>;

const WRENCH = `M37 2V23H63V2C80 9 85 24 80 36C77 43 69 48 62 50V87A12 12 0 0 1 38 87V50C31 48 23 43 20 36C15 24 20 9 37 2Z${circle(50, 86, 4.5)}`;

const WORKSHOP = {
  gear: [fill(gearPath(9, 48, 36), circle(50, 50, 16)), soft(circle(50, 50, 8))],
  nut: [fill(regular(6, 48), circle(50, 50, 25)), softLine(circle(50, 50, 16), 6)],
  wrench: [fill(turn(WRENCH, 42))],
  factory: [
    fill('M5 92V52L29 34V52L53 34V52H66L69 8H84L87 52H95V92Z', rect(17, 65, 15, 13), rect(42, 65, 15, 13), rect(67, 65, 15, 13)),
  ],
  anvil: [fill('M4 25H25V17H96V32C79 34 67 42 65 54C65 65 73 69 82 73V88H22V73C33 69 41 63 39 51C22 51 6 43 4 25Z')],
  robotArm: [
    fill(rect(8, 81, 46, 13, 3)), softLine('M31 78L35 42L68 24', 12), fill(circle(35, 42, 12)), fill(circle(68, 24, 10)),
    line('M74 28L84 42M84 42L73 54M84 42L95 54', 7),
  ],
  dividers: [
    softLine('M24 63Q50 76 76 63', 8), line('M47 20L20 94M53 20L80 94', 9), fill(ring(50, 15, 12, 4.5)),
  ],
  saw: [fill(sawPath(12, 48, 36), circle(50, 50, 21)), soft(ring(50, 50, 14, 6))],
} satisfies Record<string, Layer[]>;

const CLAP = (x: number) => turn(poly(x, 16, x + 19, 16, x + 13, 32, x - 6, 32), -11, 6, 34);

const MEDIA = {
  playBars: [fill(rect(9, 5, 16, 90, 7), rect(32, 19, 16, 62, 7)), fill(rect(55, 33, 16, 34, 7)), soft(rect(78, 42, 15, 16, 7))],
  film: [
    fill(
      rect(4, 14, 92, 72, 7), rect(24, 32, 52, 36, 3),
      ...[12, 30, 47, 64, 80].flatMap((x) => [rect(x, 20, 8, 7), rect(x, 73, 8, 7)]),
    ),
    soft(poly(43, 39, 62, 50, 43, 61)),
  ],
  microphone: [fill(rect(33, 4, 34, 52, 17)), softLine('M18 42V45A32 32 0 0 0 82 45V42', 8), line('M50 81V92M31 94H69', 8)],
  soundwave: [
    soft(rect(5, 36, 12, 28, 6), rect(83, 40, 12, 20, 6)), fill(rect(24, 20, 13, 60, 6), rect(44, 5, 13, 90, 6), rect(64, 26, 12, 48, 6)),
  ],
  notes: [
    fill(ellipse(22, 80, 17, 13)), fill(ellipse(73, 71, 17, 13)), square(line('M35 80V22M86 71V13', 8)), soft(poly(31, 20, 90, 6, 90, 24, 31, 38)),
  ],
  megaphone: [
    fill('M10 34H36V64H10Q4 64 4 58V40Q4 34 10 34Z'), fill(poly(41, 33, 78, 9, 78, 89, 41, 65)),
    soft(poly(16, 69, 33, 69, 39, 92, 23, 92)), softLine('M88 36Q96 49 88 62', 7),
  ],
  book: [fill('M46 23C34 12 18 11 4 15V83C18 79 34 80 46 90Z'), soft(flip('M46 23C34 12 18 11 4 15V83C18 79 34 80 46 90Z'))],
  aperture: Array.from({ length: 6 }, (_, i) => {
    const a = i * 60;
    const at = (r: number, angle: number) => polar(50, 50, r, angle).map((x) => x.toFixed(2)).join(' ');
    const d = `M${at(46, a)}A46 46 0 0 1 ${at(46, a + 54)}L${at(20, a + 92)}L${at(21, a + 40)}Z`;
    return i % 2 === 0 ? fill(d) : soft(d);
  }),
  speech: [
    fill('M13 8H63Q73 8 73 18V43Q73 53 63 53H36L18 68V53H13Q3 53 3 43V18Q3 8 13 8Z'),
    soft('M81 32H87Q97 32 97 42V69Q97 79 87 79H84V94L66 79H46Q36 79 36 69L45 61H64Q81 61 81 44Z'),
  ],
  antenna: [
    line('M50 46L31 94M50 46L69 94', 8), softLine('M40 74H60', 7), fill(circle(50, 34, 11)),
    line('M29 15A29 29 0 0 0 29 53M71 15A29 29 0 0 1 71 53', 8), softLine('M14 4A47 47 0 0 0 14 64M86 4A47 47 0 0 1 86 64', 7),
  ],
  clapper: [fill(rect(5, 39, 90, 54, 5)), fill(CLAP(12), CLAP(58)), soft(CLAP(35), CLAP(81))],
} satisfies Record<string, Layer[]>;

const BUILDING = {
  house: [fill('M50 6L97 47H84V92H61V63H39V92H16V47H3Z')],
  towers: [
    soft(rect(5, 42, 25, 52)), soft(rect(74, 26, 21, 68)),
    fill(rect(36, 5, 32, 89), ...[17, 33, 49, 65].flatMap((y) => [rect(43, y, 6, 8), rect(55, y, 6, 8)])),
  ],
  bricks: [
    fill(rect(5, 9, 43, 18, 2), rect(5, 32, 18, 18, 2), rect(76, 32, 19, 18, 2), rect(53, 55, 42, 18, 2), rect(5, 78, 18, 18, 2),
      rect(28, 78, 43, 18, 2)),
    soft(rect(53, 9, 42, 18, 2), rect(28, 32, 43, 18, 2), rect(5, 55, 43, 18, 2), rect(76, 78, 19, 18, 2)),
  ],
  arches: [
    square(line('M12 94V46A38 38 0 0 1 88 46V94', 12)), square(softLine('M31 94V48A19 19 0 0 1 69 48V94', 12)), fill(rect(45, 58, 10, 36)),
  ],
  crane: [
    line('M34 90V9M8 25H93', 8), softLine('M35 9L80 24M33 9L13 24', 5), line('M78 28V48', 5), soft(rect(65, 50, 26, 20, 2)), fill(rect(15, 86, 38, 9, 2)),
  ],
  keyhole: [fill(circle(50, 50, 46), 'M50 21A16 16 0 0 1 59 50L65 78H35L41 50A16 16 0 0 1 50 21Z')],
  bridge: [
    softLine('M4 62Q22 56 28 22Q50 82 72 22Q78 56 96 62', 6), line('M28 15V88M72 15V88', 9), line('M5 71H95', 9),
  ],
  stairs: [fill('M5 93V71H27V49H49V27H71V7H95V93Z')],
  roof: [
    line('M7 47L50 12L93 47', 11), fill(rect(27, 50, 21, 19), rect(52, 73, 21, 19)), soft(rect(52, 50, 21, 19), rect(27, 73, 21, 19)),
  ],
} satisfies Record<string, Layer[]>;

const TRADE = {
  basket: [
    softLine('M25 40L42 9M75 40L58 9', 8),
    fill('M4 38H96L86 91H14Z', rect(26, 52, 8, 27, 4), rect(46, 52, 8, 27, 4), rect(66, 52, 8, 27, 4)),
  ],
  cart: [line('M5 13H17L30 63H79L91 28H22', 9), softLine('M38 45H76', 8), fill(circle(38, 84, 9), circle(72, 84, 9))],
  tag: [fill('M7 15Q7 7 15 7H48Q52 7 55 10L92 47Q97 52 92 57L57 92Q52 97 47 92L10 55Q7 52 7 48Z', circle(28, 28, 8.5))],
  parcel: [soft(poly(18, 7, 46, 7, 46, 26, 6, 26), poly(54, 7, 82, 7, 94, 26, 54, 26)), fill(`M6 32H94V93H6Z${rect(41, 32, 18, 24)}`)],
  storefront: [
    fill('M5 8H26V37A10.5 10.5 0 0 1 5 37Z', 'M51 8H72V37A10.5 10.5 0 0 1 51 37Z'),
    soft('M28 8H49V37A10.5 10.5 0 0 1 28 37Z', 'M74 8H95V37A10.5 10.5 0 0 1 74 37Z'),
    fill(rect(11, 55, 78, 38), rect(21, 63, 27, 18), rect(58, 63, 20, 30)),
  ],
  barcode: [
    fill(rect(5, 12, 10, 76), rect(28, 12, 14, 76), rect(56, 12, 9, 76), rect(81, 12, 14, 76)),
    soft(rect(19, 12, 5, 76), rect(47, 12, 5, 76), rect(70, 12, 6, 76)),
  ],
  exchange: [line('M9 32H84M64 11L85 32L64 53', 11), softLine('M91 68H16M36 47L15 68L36 89', 11)],
} satisfies Record<string, Layer[]>;

const TRANSPORT = {
  truck: [
    fill(rect(3, 20, 56, 45, 4)), soft('M64 34H80Q83 34 85 37L96 51Q97 53 97 55V65H64Z'), fill(circle(25, 77, 11), circle(77, 77, 11)),
  ],
  ship: [
    soft(rect(24, 36, 16, 16), rect(64, 36, 16, 16), rect(44, 16, 16, 16)), fill(rect(44, 36, 16, 16)), fill('M4 58H96L84 88H20Z'),
  ],
  containers: [
    soft(`${rect(27, 11, 46, 37, 2)}${rect(37, 19, 6, 21)}${rect(47, 19, 6, 21)}${rect(57, 19, 6, 21)}`),
    ...[3, 52].map((x) => fill(rect(x, 53, 45, 37, 2), rect(x + 10, 61, 6, 21), rect(x + 20, 61, 6, 21), rect(x + 30, 61, 6, 21))),
  ],
  paperPlane: [fill(poly(4, 47, 97, 5, 39, 61)), soft(poly(45, 65, 97, 9, 70, 93)), fill(poly(39, 67, 53, 77, 39, 93))],
  route: [
    softLine('M32 82H66A16 16 0 0 0 66 50H34A16 16 0 0 1 34 18H60', 9), fill(ring(20, 82, 14, 6)), fill(circle(78, 18, 15)),
  ],
  anchor: [
    fill(ring(50, 16, 13, 5.5)), softLine('M32 42H68', 9), line('M50 30V88', 9), line('M12 60C14 80 30 90 50 90S86 80 88 60', 9),
    fill(poly(12, 48, 25, 68, 2, 70), poly(88, 48, 98, 70, 75, 68)),
  ],
  train: [
    fill('M27 5H73Q88 5 88 22V63Q88 77 74 77H26Q12 77 12 63V22Q12 5 27 5Z', rect(24, 20, 52, 25, 4), circle(30, 61, 6), circle(70, 61, 6)),
    softLine('M30 84L20 96M70 84L80 96', 8),
  ],
  globe: [line(circle(50, 50, 42), 9), softLine(ellipse(50, 50, 18, 42), 7), softLine('M10 36H90M10 64H90', 7)],
  compass: [
    line(circle(50, 50, 42), 9), fill(turn(poly(50, 20, 61, 50, 39, 50), 35)), soft(turn(poly(39, 50, 61, 50, 50, 80), 35)),
  ],
} satisfies Record<string, Layer[]>;

const TRAVEL = {
  mountains: [
    soft(poly(63, 88, 48, 58, 66, 30, 99, 88)), fill(poly(35, 8, 48, 36, 40, 31, 34, 39, 28, 31, 22, 36)),
    fill(poly(19, 43, 28, 39, 34, 47, 40, 39, 51, 43, 70, 88, 0, 88)),
  ],
  palm: [
    soft('M16 97Q50 76 84 97Z'), line('M49 88C46 70 48 56 55 40', 8),
    fill('M56 40C44 17 20 17 5 36C24 31 40 33 56 40Z', 'M54 40C30 42 20 56 22 74C32 58 42 50 54 40Z', 'M54 40C50 18 62 4 82 6C68 16 60 26 54 40Z',
      'M54 40C68 22 90 26 96 48C82 38 70 38 54 40Z', 'M54 40C72 42 80 54 78 72C70 58 64 50 54 40Z'),
  ],
  suitcase: [
    softLine('M35 28V18Q35 10 43 10H57Q65 10 65 18V28', 8),
    fill(rect(5, 28, 90, 62, 9), rect(23, 28, 6, 62), rect(71, 28, 6, 62)),
  ],
  cutlery: [
    line('M12 8V28A15 15 0 0 0 42 28V8M27 8V32', 7), line('M27 46V90', 11), soft('M62 4C82 8 90 34 88 60H75V90A6.5 6.5 0 0 1 62 90Z'),
  ],
  bed: [line('M8 19V84M8 70H92M92 84V62', 9), soft(rect(18, 43, 21, 18, 6)), fill('M44 38H78Q92 38 92 52V61H44Z')],
  umbrella: [
    fill(turn(sector(50, 50, 46, 180, 238), 14, 50, 50), turn(sector(50, 50, 46, 302, 360), 14, 50, 50)),
    soft(turn(sector(50, 50, 46, 242, 298), 14, 50, 50)), line('M49 55L38 93', 7), softLine('M16 94H78', 7),
  ],
  bell: [fill('M10 69A40 40 0 0 1 90 69Z'), soft(rect(4, 76, 92, 13, 6)), fill(circle(50, 18, 8))],
  tent: [fill(poly(48, 14, 48, 50, 29, 90, 3, 90)), soft(poly(52, 14, 97, 90, 71, 90, 52, 50)), fill(poly(50, 62, 63, 90, 37, 90))],
  sailboat: [
    fill('M47 4V64H8C28 50 43 30 47 4Z'), soft('M54 18C58 40 72 54 92 64H54Z'), fill('M6 72H94L80 93H22Z'),
  ],
  pin: [fill('M50 3A36 36 0 0 1 86 39C86 61 61 78 50 97C39 78 14 61 14 39A36 36 0 0 1 50 3Z', circle(50, 39, 14))],
} satisfies Record<string, Layer[]>;

const VANE = 'M48 48V5Q82 5 82 27Z';

const ABSTRACT = {
  fold: [fill(poly(8, 8, 50, 8, 92, 48, 50, 48)), soft(poly(8, 92, 50, 92, 92, 52, 50, 52))],
  tangram: [
    fill(poly(6, 11, 45, 50, 6, 89), poly(94, 11, 94, 89, 55, 50)), soft(poly(11, 6, 89, 6, 50, 45), poly(50, 55, 89, 94, 11, 94)),
  ],
  arcs: [
    fill(sector(50, 50, 47, -80, 18, 32), sector(50, 50, 47, 160, 258, 32)), soft(sector(50, 50, 47, 40, 138, 32)), fill(circle(50, 50, 17)),
  ],
  clover: [fill(circle(28, 28, 21), circle(72, 72, 21)), soft(circle(72, 28, 21), circle(28, 72, 21)), fill(rect(43, 43, 14, 14, 3))],
  zigzag: [line('M7 47L28 21L50 47L72 21L93 47', 13), softLine('M7 79L28 53L50 79L72 53L93 79', 13)],
  halves: [fill(sector(48, 50, 45, 90, 270, 29)), soft(sector(53, 50, 43, -90, 90)), fill(sector(48, 50, 20, 90, 270))],
  beams: [line('M14 41L41 14M86 59L59 86', 14), softLine('M59 14L86 41M41 86L14 59', 14), fill(circle(50, 50, 12))],
  pillars: [line('M20 38V84M80 38V84', 19), softLine('M50 16V62', 19)],
  quarters: [
    fill('M7 47V7A40 40 0 0 1 47 47Z', 'M93 93H53A40 40 0 0 1 93 53Z'), soft('M53 7H93A40 40 0 0 1 53 47Z', 'M7 93V53H47A40 40 0 0 1 7 93Z'),
  ],
  pinwheel: [fill(turn(VANE, 0), turn(VANE, 180)), soft(turn(VANE, 90), turn(VANE, 270))],
  rosette: [
    fill(around(4, (a) => turn(ellipse(50, 23, 11, 19), a))), soft(around(4, (a) => turn(ellipse(50, 23, 11, 19), a + 45))),
  ],
  horizon: [
    fill('M7 49A43 43 0 0 1 93 49Z'), fill(rect(7, 56, 86, 10, 2)), soft(rect(19, 72, 62, 9, 2), rect(32, 87, 36, 8, 2)),
  ],
  spiral: [line(move('M50 50A10.5 10.5 0 0 1 71 50A21.5 21.5 0 0 1 28 50A32.5 32.5 0 0 1 93 50A43.5 43.5 0 0 1 50 93.5', -10, -8), 11)],
  halftone: [
    fill(...[0, 1, 2].flatMap((i) => [0, 1, 2].filter((j) => i + j >= 2).map((j) => circle(16 + i * 34, 16 + j * 34, 3.5 + (i + j) * 3.2)))),
    soft(...[0, 1].flatMap((i) => [0, 1].filter((j) => i + j < 2).map((j) => circle(16 + i * 34, 16 + j * 34, 6 + (i + j) * 2.5)))),
  ],
} satisfies Record<string, Layer[]>;

/** In the order the editor shows them. */
export const SYMBOL_GROUPS = {
  technology: TECHNOLOGY,
  finance: FINANCE,
  life: LIFE,
  energy: ENERGY,
  table: TABLE,
  style: STYLE,
  motor: MOTOR,
  workshop: WORKSHOP,
  media: MEDIA,
  building: BUILDING,
  trade: TRADE,
  transport: TRANSPORT,
  travel: TRAVEL,
  abstract: ABSTRACT,
};

type Groups = typeof SYMBOL_GROUPS;
export type SymbolGroupId = keyof Groups;
export type SymbolId = { [G in SymbolGroupId]: keyof Groups[G] }[SymbolGroupId];

export const SYMBOLS = Object.assign({}, ...Object.values(SYMBOL_GROUPS)) as Record<SymbolId, readonly Layer[]>;
export const SYMBOL_IDS = Object.keys(SYMBOLS) as SymbolId[];

export function isSymbolId(id: unknown): id is SymbolId {
  return typeof id === 'string' && Object.hasOwn(SYMBOLS, id);
}
