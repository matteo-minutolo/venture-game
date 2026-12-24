/** Power, money, prizes and safety. */
import { blob, box, curve, cut, cutLine, fill, fine, place, polar, times, type Drawing } from '../../pen';
import { circle, gon, line, rect } from './kit';

export const VALORI: Record<string, Drawing> = {
  // To charge it again, a coffee is enough.
  'battery.negativo': [
    fill(0, rect(18, 9, 64, 90, 9), rect(36, 0, 28, 14, 4)),
    cut('M31 53H64V69C64 78 58 83 51 83H44C37 83 31 78 31 69Z', rect(28, 87, 40, 4, 2)), cutLine(4, 'M64 58H67A6 6 0 0 1 67 71H62'),
    cut(...[38, 47.5, 57].map((x) => blob(`${x},47! ${x - 4},41 ${x + 1},34 ${x},25! ${x + 5},33 ${x + 0.6},40`, 0.36))),
  ],
  // The spark is the gap between the plug and the wall.
  'plug.negativo': [
    fill(0, rect(29, 0, 9, 30, 4), rect(62, 0, 9, 30, 4), 'M14 24H86V46C86 66 72 78 56 79V101H44V79C28 78 14 66 14 46Z'),
    cut(gon(58, 26, 33, 55, 47, 55, 41, 77, 68, 45, 53, 45)),
  ],
  // The controls stand guard at the two sides of a castle.
  'gamepad.negativo': [
    fill(0, blob('24,20 36,21 42,26! 58,26! 64,21 76,20 88,27 95,46 100,68 97,81 88,85 79,79 70,68! 30,68! 21,79 12,85 3,81 0,68 5,46 12,27', 0.34)),
    cut('M37 32H41V36H44.4V32H48V36H52V32H55.6V36H59V32H63V44L60 47V62H40V47L37 44Z'), fill(1, 'M46 62V56A4 4 0 0 1 54 56V62Z'),
    cut(rect(12.5, 41.4, 18, 6.2, 1.6), rect(18.4, 35.5, 6.2, 18, 1.6)), cut(...([[78, 36.6], [78, 52.4], [70.2, 44.5], [85.8, 44.5]] as const).map(([x, y]) => circle(x, y, 3.3))),
  ],
  // Somebody has looked at the leaf from very close.
  'microscope.negativo': [
    fill(0, blob('90,2! 98,30 94,58 78,82 52,92 30,88 18,92 8,100! 3,94! 10,82 8,62 14,38 34,16 62,7', 0.34)),
    cut(place(box(-6.5, -22, 13, 30), 47, 38, 1, -30), place(box(-4, -29, 8, 5), 47, 38, 1, -30), place(box(-4, 10, 8, 6), 47, 38, 1, -30)),
    cutLine(6, 'M52 31C74 34 78 62 58 73'), cut(rect(30, 73, 46, 6.4, 3), rect(39, 59.6, 25, 4.4, 2)),
  ],
  // Behind the shield there is an injection.
  'syringe.negativo': [
    fill(0, blob('50,0! 64,9 80,13 94,13! 95,38 90,62 74,84 50,100! 26,84 10,62 5,38 6,13! 20,13 36,9', 0.32)),
    cut(...[box(-8, -20, 16, 36), box(-13, 16, 26, 4.4), box(-2.6, 20, 5.2, 12), box(-9, 31, 18, 4.6), gon(-3.6, -24, 3.6, -24, 3.6, -19, -3.6, -19), gon(-1.2, -43, 1.2, -41, 1.2, -23, -1.2, -23)].map((d) => place(d, 50, 48, 0.94, 45))),
    fill(1, place(box(-5, -3, 10, 15.6), 50, 48, 0.94, 45)), fine(cutLine(1.8, ...[0.6, 4.4, 8.2].map((y) => place(`M-5.6 ${y}L-1 ${y}`, 50, 48, 0.94, 45)))),
    cut(place(blob('0,-51! 3,-46.6 0,-44.6 -3,-46.6', 0.36), 50, 48, 0.94, 45)),
  ],
  // The idea is lit by whoever puts it on paper.
  'bulb.negativo': [
    fill(0, blob('50,0 68,4 82,18 86,36 80,53 70,64 66,76! 34,76! 30,64 20,53 14,36 18,18 32,4', 0.35)), fill(1, rect(35, 80, 30, 7, 3.5), rect(40, 91, 20, 7, 3.5)),
    cut(gon(50, 12, 61, 37, 61, 77, 39, 77, 39, 37)), fill(0, gon(46.6, 25, 53.4, 25, 58.6, 36.6, 54.4, 41, 50, 36.6, 45.6, 41, 41.4, 36.6)), line(0, 2.4, 'M46 46L46 77', 'M54 46L54 77'),
  ],
  // What the magnet attracts.
  'magnet.negativo': [
    fill(0, 'M3 80V48A47 47 0 0 1 97 48V80H54V70H46V80Z'), fill(1, box(3, 84, 43, 14), box(54, 84, 43, 14)),
    cut(blob('50,82! 45,73 29,61 24,46 28,33 38,29 46,33 50,41! 54,33 62,29 72,33 76,46 71,61 55,73', 0.35)),
  ],
  // Under lock and key, the savings.
  'vault.negativo': [
    fill(0, rect(2, 2, 96, 88, 9), rect(12, 88, 18, 11, 2), rect(70, 88, 18, 11, 2)), cutLine(3, rect(9.5, 9.5, 81, 73, 5)), cut(circle(50, 46, 31)),
    fill(1, blob('26,47! 30,46 34,39! 33,33! 40,35 48,33 58,33 67,38 71,46 70,54 66,60 66,67! 58,67! 57,62! 45,62! 44,67! 36,67! 36,60 31,56 26,55!', 0.34)), line(1, 2.4, curve('70,43 75,42 75,37 72,37')),
    cut(circle(38.4, 44, 1.8)), cutLine(2.4, 'M49 38.4H58'), fill(1, circle(53.6, 26, 4.4)),
    cut(rect(-1, 24, 7, 13, 2), rect(-1, 56, 7, 13, 2)),
  ],
  // The mark of approval has put out leaves.
  'shieldCheck.negativo': [
    fill(0, blob('50,0! 64,9 80,13 94,13! 95,38 90,62 74,84 50,100! 26,84 10,62 5,38 6,13! 20,13 36,9', 0.32)),
    cut(blob('43,72! 28,69 19,59 17,44! 32,46 41,55', 0.35), blob('43,72! 42,50 54,31 81,24! 82,46 67,65', 0.35)), cutLine(4.4, curve('43,68 43,78 46,90')),
    line(1, 2.2, curve('43,71! 55,53 70,37')), line(1, 2, curve('42,69! 34,60 26,53')),
  ],
  // The medal remembers how it was won.
  'medal.negativo': [
    fill(0, gon(16, 0, 40, 0, 50, 17, 60, 0, 84, 0, 62, 36, 38, 36)), cut(circle(50, 64, 38.4)),
    fill(1, circle(50, 64, 35)), cut(circle(59, 43.6, 5.2)), cutLine(7, 'M54.6 53L48.6 66'), cutLine(5, 'M55 53L45 50L37 57', 'M56 54L63 61L71 57', 'M48.4 66L59 72L56 84', 'M48 67L42 77L30 77'),
  ],
  // North is the peak; south is the lake that mirrors it.
  'compass.negativo': [
    fill(0, circle(50, 50, 49)), cut(circle(50, 50, 38.6)), ...times(4, (i) => { const [x, y] = polar(50, 50, 44, i * 90); return cut(circle(x, y, 2.4)); }),
    fill(1, gon(50, 12, 71, 47.8, 29, 47.8)), cutLine(2.6, 'M38 34L44.6 28.6L48 34.6L53 28L56.4 33L64 31'),
    fill(0, gon(29, 52.2, 71, 52.2, 50, 88)), cutLine(2.6, 'M28 58.6H55', 'M46 65H74', 'M34 71.4H53'),
  ],
  // The arch of the belfry has the shape of what it holds.
  'belltower.negativo': [
    fill(0, gon(50, 6, 78, 30, 22, 30), rect(24, 34, 52, 40), gon(20, 78, 80, 78, 80, 100, 20, 100), rect(20, 73, 60, 3)), line(0, 3, 'M50 8V-1'), line(0, 2.6, 'M46 2.4H54'),
    cut(blob('50,39 53,42 60,48 62,58 65,64 68,68! 32,68! 35,64 38,58 40,48 47,42', 0.34), circle(50, 70, 4.4)), cut('M43 101V92A7 7 0 0 1 57 92V101Z'), cut(circle(50, 21.6, 3.6)),
  ],
};
