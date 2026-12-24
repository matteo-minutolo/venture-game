/** Things of the house, of play and of people: drawn for this game, in a square of 100 by 100. */
import { circle, ellipse, flip, poly, rect, ring, turn } from './geometry';
import { fill, line, soft, softLine } from './layers';
import type { Layer } from './layers';

const both = (d: string) => d + flip(d);

export const HOME = {
  bulb: [
    fill('M50 3C71 3 85 18 85 37C85 52 74 58 69 71H31C26 58 15 52 15 37C15 18 29 3 50 3Z', 'M46 71V48L35 38L40 32L50 41L60 32L65 38L54 48V71Z'), soft(rect(32, 76, 36, 8, 4), rect(38, 88, 24, 8, 4)),
  ],
  clock: [fill(ring(50, 50, 47, 36)), line('M50 28V50', 9), softLine('M50 50L66 60', 9)],
  hourglass: [
    fill(rect(15, 4, 70, 11, 4), rect(15, 85, 70, 11, 4)), line('M25 19C25 40 46 42 46 50C46 58 25 60 25 81M75 19C75 40 54 42 54 50C54 58 75 60 75 81', 7), soft('M36 30H64Q58 42 50 45Q42 42 36 30Z', 'M33 81Q36 68 50 64Q64 68 67 81Z'),
  ],
  armchair: [
    fill('M20 42V26Q20 10 36 10H64Q80 10 80 26V42Q70 44 70 56H30Q30 44 20 42Z'), soft(rect(31, 61, 38, 14, 3)), fill('M3 58Q3 47 14 47Q25 47 25 58V80H75V58Q75 47 86 47Q97 47 97 58V84Q97 89 92 89H8Q3 89 3 84Z'),
  ],
  lamp: [soft('M30 6H70L90 50H10Z'), line('M50 54V88', 8), fill(rect(26, 86, 48, 10, 5)), line('M72 56V68', 5)],
  tap: [
    fill('M4 34H18V38H60Q86 38 86 64H68Q68 56 58 56H18V60H4Z'), fill(rect(32, 22, 14, 14)), soft(rect(18, 8, 42, 12, 6)), soft('M77 70C84 80 87 84 87 89A10 9 0 0 1 67 89C67 84 70 80 77 70Z'),
  ],
  paintRoller: [fill(rect(6, 8, 72, 28, 6)), softLine('M80 22H91V48H50V58', 7), fill(rect(42, 60, 16, 36, 6))],
  brush: [fill(turn('M41 4Q50 -2 59 4L57 52H43Z', 45)), soft(turn(rect(42, 55, 16, 9), 45)), fill(turn('M41 67H59C64 80 56 92 50 100C44 92 36 80 41 67Z', 45))],
  hammer: [fill('M18 10H62C78 10 88 18 93 32C82 26 74 27 66 32H58V36H42V32H18Z'), soft(rect(42, 40, 16, 56, 6))],
  screwdriver: [fill(turn(rect(38, 2, 24, 40, 8), 45)), soft(turn('M46 46H54V80L57 84V94H43V84L46 80Z', 45))],
  padlock: [line('M28 44V30A22 22 0 0 1 72 30V44', 11), fill(rect(13, 44, 74, 51, 8), circle(50, 64, 8), rect(47, 70, 6, 13))],
  shieldCheck: [fill('M50 2C62 10 76 14 91 14V46C91 73 74 90 50 98C26 90 9 73 9 46V14C24 14 38 10 50 2Z', 'M44 71L24 51L32 43L44 55L68 31L76 39Z')],
  candle: [soft('M50 2C62 16 62 24 58 30Q50 36 42 30C38 24 38 16 50 2Z'), fill(rect(34, 42, 32, 44, 4)), line('M50 34V40', 5), fill(rect(18, 86, 64, 10, 5))],
  broom: [line('M50 4V46', 9), fill('M30 48H70L74 60H26Z'), soft('M25 65H42L38 96H14Z', 'M46 65H54L58 96H42Z', 'M58 65H75L86 96H62Z')],
  bubbles: [fill(ring(38, 60, 34, 25)), soft(ring(76, 28, 21, 13)), fill(ring(82, 74, 13, 6.5)), softLine('M24 58A14 14 0 0 1 36 46', 6), fill(circle(40, 13, 7))],
  perfume: [fill(rect(38, 4, 24, 14, 3)), soft(rect(42, 21, 16, 10)), fill('M28 35H72Q88 35 88 51V82Q88 96 74 96H26Q12 96 12 82V51Q12 35 28 35Z', poly(50, 48, 64, 65, 50, 82, 36, 65))],
  comb: [fill('M6 20H94V44H88V80H80V44H74V80H66V44H60V80H52V44H46V80H38V44H32V80H24V44H18V80H6Z')],
  glasses: [fill(ring(25, 56, 23, 14), ring(75, 56, 23, 14)), line('M46 52Q50 47 54 52', 7), softLine('M4 50L14 24M96 50L86 24', 7)],
  jewel: [line(circle(50, 66, 27), 9), fill(poly(34, 5, 66, 5, 76, 17, 24, 17)), soft(poly(27, 21, 73, 21, 50, 41))],
  hat: [fill('M22 62C22 34 26 14 38 14Q50 22 62 14C74 14 78 34 78 62Z'), soft(rect(20, 54, 60, 10)), fill('M2 70Q50 60 98 70Q96 84 50 84Q4 84 2 70Z')],
  tshirt: [fill('M32 8Q50 26 68 8L97 24L86 48L74 43V93H26V43L14 48L3 24Z')],
  sneaker: [fill('M5 28Q16 38 28 28L36 24L58 48Q66 54 82 56Q96 58 96 72H4Z'), soft(rect(4, 77, 92, 12, 6)), softLine('M40 48L50 38M50 57L59 47', 5)],
  rainUmbrella: [fill('M4 50A46 44 0 0 1 96 50Q88 42 80 50Q72 42 65 50Q58 42 50 50Q42 42 35 50Q28 42 20 50Q12 42 4 50Z'), softLine('M50 52V82A10 10 0 0 0 70 82', 8)],
} satisfies Record<string, Layer[]>;

const HEX = 'M50 36L63 45.5L58 61H42L37 45.5Z';

export const PLAY = {
  gamepad: [
    fill('M26 26H74C90 26 98 50 97 70C96 86 82 88 74 76L68 68H32L26 76C18 88 4 86 3 70C2 50 10 26 26 26Z', 'M27 36H35V43H42V51H35V58H27V51H20V43H27Z', circle(66, 52, 5.5), circle(77, 42, 5.5)),
  ],
  headphones: [line('M12 62V50A38 38 0 0 1 88 50V62', 9), fill(rect(6, 54, 22, 38, 8), rect(72, 54, 22, 38, 8))],
  guitar: [
    fill('M44 44C52 44 56 52 64 54C78 57 80 74 70 84C58 97 40 98 30 88C20 78 22 62 34 56C40 53 38 44 44 44Z', circle(50, 72, 8.5)), softLine('M56 58L84 18', 8), fill(turn(rect(78, 2, 14, 22, 3), 35, 85, 13)),
  ],
  piano: [
    fill(rect(5, 12, 90, 78, 5), rect(12, 48, 16, 35), rect(32, 48, 16, 35), rect(52, 48, 16, 35), rect(72, 48, 16, 35)), fill(rect(23, 48, 12, 21), rect(43, 48, 12, 21), rect(63, 48, 12, 21)), softLine('M16 30H84', 6),
  ],
  football: [
    fill(circle(50, 50, 46), HEX, ...[0, 1, 2, 3, 4].map((i) => turn('M39 7Q50 3 61 7L58 17L50 22L42 17Z', i * 72))), softLine([0, 1, 2, 3, 4].map((i) => turn('M50 36V24', i * 72)).join(''), 5),
  ],
  basketball: [fill(circle(50, 50, 46)), softLine('M50 5V95M5 50H95M18 18C36 36 36 64 18 82M82 18C64 36 64 64 82 82', 5)],
  dumbbell: [softLine('M30 50H70', 11), fill(rect(19, 20, 14, 60, 5), rect(67, 20, 14, 60, 5)), fill(rect(5, 32, 11, 36, 4), rect(84, 32, 11, 36, 4))],
  trophy: [
    fill('M24 6H76V34C76 52 64 62 50 62C36 62 24 52 24 34Z'), softLine(both('M22 16H8C6 34 14 44 27 45'), 7), fill(rect(45, 62, 10, 16), rect(28, 80, 44, 14, 3)),
  ],
  medal: [soft('M18 3H38L52 34H36Z', 'M82 3H62L54 21L62 34Z'), fill(ring(50, 66, 30, 20)), fill(circle(50, 66, 13))],
  bicycle: [line(circle(22, 66, 18), 7), line(circle(78, 66, 18), 7), line('M22 66L38 38H66L50 66H22M50 66L36 32M66 38L78 66M66 38L62 24H72', 6), softLine('M28 31H42', 7)],
  scooter: [
    fill('M52 32H78Q90 34 88 44L84 56Q74 56 70 74H36Q30 74 28 68L20 26H10V18H26Q29 18 30 22L38 60H46Z'), fill(circle(22, 82, 13), circle(22, 82, 5)), fill(circle(80, 80, 14), circle(80, 80, 5.5)),
  ],
  bus: [
    fill('M14 10H82Q94 10 95 26L97 50V76H4V20Q4 10 14 10Z', rect(12, 22, 20, 22, 2), rect(37, 22, 20, 22, 2), 'M62 22H84L87 44H62Z'), fill(ring(26, 80, 13, 5)), fill(ring(74, 80, 13, 5)),
  ],
  rocket: [
    fill('M50 2C68 16 74 36 72 60L64 72H36L28 60C26 36 32 16 50 2Z', circle(50, 36, 9)), soft('M24 48L10 66V84L30 72Z', 'M76 48L90 66V84L70 72Z'), fill('M40 77H60L50 98Z'),
  ],
  airplane: [
    fill(turn('M50 2C56 2 59 10 59 20V38L96 60V71L59 60V80L71 89V97L50 91L29 97V89L41 80V60L4 71V60L41 38V20C41 10 44 2 50 2Z', 45)),
  ],
  balloon: [fill('M50 3C72 3 86 19 86 38C86 58 70 72 50 78C30 72 14 58 14 38C14 19 28 3 50 3Z', 'M50 14C40 14 28 22 27 36L34 37C35 28 42 21 50 21Z'), soft(poly(42, 84, 50, 76, 58, 84)), softLine('M50 86Q42 90 50 97', 5)],
  gift: [
    fill(`M8 32H92V48H8Z${rect(42, 32, 16, 16)}`), fill(`M14 53H86V96H14Z${rect(42, 53, 16, 43)}`), softLine('M50 29C40 30 22 24 26 13C32 2 48 14 50 29C52 14 68 2 74 13C78 24 60 30 50 29', 8),
  ],
  puzzle: [
    fill('M8 30H34C28 18 34 6 46 6C58 6 64 18 58 30H78V50C90 44 98 52 98 62C98 72 90 80 78 74V94H56C62 82 56 74 46 74C36 74 30 82 36 94H8Z'),
  ],
  dice: [fill(turn(rect(12, 12, 76, 76, 14) + circle(32, 32, 7.5) + circle(68, 32, 7.5) + circle(50, 50, 7.5) + circle(32, 68, 7.5) + circle(68, 68, 7.5), 12))],
  palette: [fill('M50 6C78 6 97 24 97 48C97 66 84 70 72 68C60 66 56 74 60 82C63 90 56 95 46 94C22 92 4 74 4 50C4 24 24 6 50 6Z', circle(28, 38, 7.5), circle(50, 25, 7.5), circle(73, 35, 7.5), circle(24, 62, 7.5))],
  pencil: [fill(turn('M37 20H63V72L50 98L37 72Z', 40)), soft(turn('M37 4H63V15H37Z', 40))],
  camera: [fill('M30 24L37 11H63L70 24H88Q97 24 97 33V80Q97 89 88 89H12Q3 89 3 80V33Q3 24 12 24Z', circle(50, 55, 23)), soft(ring(50, 55, 17, 8))],
  mask: [fill('M8 12Q50 30 92 12C96 56 78 92 50 97C22 92 4 56 8 12Z', both('M20 38Q32 28 43 40Q32 48 20 38Z'), 'M26 60Q50 72 74 60Q66 84 50 84Q34 84 26 60Z')],
  magnet: [fill('M8 42A42 42 0 0 1 92 42V66H68V42A18 18 0 0 0 32 42V66H8Z'), soft(rect(8, 72, 24, 20), rect(68, 72, 24, 20))],
  plug: [softLine('M36 4V26M64 4V26', 10), fill('M18 30H82V46C82 62 72 72 56 74H44C28 72 18 62 18 46Z'), line('M50 74V96', 10)],
  battery: [fill(rect(3, 24, 82, 52, 9), rect(12, 33, 64, 34, 3)), fill(rect(89, 39, 8, 22, 3)), soft(rect(17, 38, 14, 24), rect(36, 38, 14, 24), rect(55, 38, 14, 24))],
  phone: [fill(rect(24, 3, 52, 94, 10), rect(31, 15, 38, 62, 2)), soft(rect(37, 25, 26, 8, 3), rect(37, 39, 18, 8, 3)), soft(circle(50, 87, 4))],
  laptop: [fill(`${rect(13, 14, 74, 54, 6)}${rect(22, 23, 56, 36, 2)}`), soft('M3 74H97L92 87H8Z')],
  envelope: [fill('M5 27L50 58L95 27V80H5Z'), soft('M9 18H91L50 47Z')],
  tractor: [
    fill('M14 14H50L56 42H88Q94 42 94 50V68H80A18 18 0 0 0 58 60A30 30 0 0 0 20 38Z', 'M24 22H43L47 42Q38 34 26 34Z'), fill(ring(30, 66, 26, 12)), fill(ring(80, 80, 14, 6)), softLine('M76 38V18', 7),
  ],
} satisfies Record<string, Layer[]>;

const PERSON = (x: number, y: number, k: number) => (
  circle(x, y, 12 * k) + `M${x - 21 * k} ${y + 50 * k}V${y + 34 * k}A${21 * k} ${19 * k} 0 0 1 ${x + 21 * k} ${y + 34 * k}V${y + 50 * k}Z`
);

export const PEOPLE = {
  person: [fill(circle(50, 25, 21)), soft('M10 95V84A40 34 0 0 1 90 84V95Z')],
  people: [soft(PERSON(20, 28, 0.85), PERSON(80, 28, 0.85)), fill(PERSON(50, 30, 1.25))],
  handshake: [
    fill('M2 26L18 20L46 30L34 44Q40 54 50 46L58 41L84 66Q82 76 74 72L78 78Q74 86 66 80L67 86Q60 92 54 84L20 62L2 64Z'), soft('M98 26L80 20L54 28L44 40L60 34L90 62L98 60Z'),
  ],
  hands: [
    fill(both('M8 30Q17 28 19 38L22 56L31 50Q42 54 46 66V97H28V84L10 68Q6 64 6 56Z')), soft('M50 42C34 32 30 24 30 16C30 8 36 4 41 4C46 4 49 7 50 11C51 7 54 4 59 4C64 4 70 8 70 16C70 24 66 32 50 42Z'),
  ],
  openHand: [
    line('M31 54V22M45 48V11M59 48V13M73 54V25', 11), fill('M25 50H79V70C79 86 68 97 53 97C40 97 34 91 28 82L10 58Q8 48 18 50L25 58Z'),
  ],
  gradCap: [fill(poly(50, 14, 99, 36, 50, 58, 1, 36)), soft('M22 52L50 65L78 52V74Q50 92 22 74Z'), line('M90 42V72', 6), fill(circle(90, 76, 6))],
  chefHat: [fill('M24 60C4 58 2 30 24 28C28 4 72 4 76 28C98 30 96 58 76 60L74 72H26Z'), soft(rect(25, 78, 50, 16, 3))],
  syringe: [
    fill(turn(`M34 26H66V70H34Z${rect(42, 34, 16, 8)}`, 45)), softLine(turn('M50 72V97', 45), 6), line(turn('M50 24V8M36 6H64', 45), 8), softLine(turn('M28 24H72', 45), 7),
  ],
  plaster: [
    fill(turn(rect(2, 31, 96, 38, 19) + rect(35, 31, 4, 38) + rect(61, 31, 4, 38), -40)), soft(turn([[45, 44], [55, 44], [45, 56], [55, 56]].map(([x, y]) => circle(x!, y!, 3.5)).join(''), -40)),
  ],
  microscope: [
    fill(turn(rect(34, 2, 20, 46, 4), -28, 44, 25)), fill(turn(rect(38, 52, 12, 10, 2), -28, 44, 25)), line('M56 26A32 32 0 0 1 62 84', 9), fill(rect(12, 84, 76, 11, 5)), softLine('M22 72H52', 8),
  ],
  stroller: [
    fill('M8 40H50V6A42 42 0 0 1 92 48C92 62 80 70 66 70H34C20 70 8 62 8 48Z'), softLine('M8 40L2 28', 7), fill(ring(30, 85, 11, 4), ring(70, 85, 11, 4)), soft('M8 34A42 34 0 0 1 44 6V34Z'),
  ],
  smile: [fill(circle(50, 50, 46), both(ellipse(35, 38, 5.5, 8)), 'M22 56H78C76 74 64 82 50 82C36 82 24 74 22 56Z')],
} satisfies Record<string, Layer[]>;
