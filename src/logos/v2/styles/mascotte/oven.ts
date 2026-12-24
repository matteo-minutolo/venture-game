/** Characters: what is cooked, and what it is cooked and eaten with. */
import { blob, box, curve, fill, fine, oval, place, polar, polygon, shade, stroke, times, type Drawing, type Part, type Point } from '../../pen';
import { ball, brows, cheeks, dots, fit, foot, lashes, lit, mitt, moustache, ooh, smile } from './faces';
import { ACCENT, eye, eyes, FUR, laugh, limb, LINE, put, shoe, shut, solid, sym, WHITE } from './kit';

/** Sniffs its own steam, and could not be happier. */
export const pot = (): Drawing => fit([
  ...foot(LINE, 28, 95, 7, 4), ...foot(LINE, 72, 95, 7, 4),
  stroke(LINE, 14, curve('16,54 0,50 -4,64 16,68'), curve('84,54 100,50 104,64 84,68')), stroke(ACCENT, 6.4, curve('16,54 0,50 -4,64 16,68'), curve('84,54 100,50 104,64 84,68')),
  ...solid(WHITE, blob('32,36 22,28 30,18 24,8 32,0! 42,8 38,18 44,30')), ...solid(WHITE, blob('46,36 42,24 50,14 44,2 54,-10! 62,4 56,16 60,32')),
  ...lit(FUR, blob('12,40! 88,40! 88,72 80,90 66,93 34,93 20,90 12,72', 0.3), blob('19,50 24,50 24,66 28,80 20,72')),
  ...lit(FUR, blob('6,36! 94,36! 95,45 94,47! 6,47! 5,45', 0.2), undefined, [3, 5], 0.12),
  // The lid, pushed aside.
  ...put([...lit(FUR, blob('-34,8! -28,-8 -12,-15 12,-15 28,-8 34,8!', 0.3), blob('-24,-1 -18,-8 -8,-10 -16,-2'), [5, 4], 0.12), ...ball(ACCENT, 0, -20, 6.4)], 78, 20, 0.92, 32),
  shut(36, 60, 7), shut(64, 60, 7), cheeks(50, 70, 25, 5), smile(50, 68, 10, 0.6, 3), ...solid(ACCENT, blob('53,73! 61,69! 63,76 59,80 54,79')),
]);

const hex = (x: number, y: number, r: number) => polygon(times(6, (i) => polar(x, y, r, i * 60 - 30)) as Point[]);
/** A cell that smiles amid its sisters, with honey running down. */
export const honey = (): Drawing => {
  const ring = times(6, (i) => polar(50, 48, 41, i * 60));
  const drip = blob('16,72! 34,66 50,72 66,66 84,72! 86,84 80,90 76,82 70,84 69,102 62,108 56,101 55,90 48,88 44,96 38,95 36,86 28,84 24,94 17,90', 0.34);
  return fit([
    ...ring.flatMap(([x, y]) => [...lit(FUR, hex(x, y, 20.4), undefined, [4, 3], -0.14), shade(-0.3, fill(ACCENT, hex(x, y, 11.4))), shade(0.1, fill(ACCENT, hex(x + 1.4, y + 2, 8.6)))]),
    ...lit(ACCENT, drip, undefined, [4, 3]), fine(shade(0.45, fill(ACCENT, blob('60,86 62,86 63,97 61,99 60,94'), blob('20,76 26,75 24,79 21,84')))),
    ...lit(FUR, hex(50, 48, 27), polygon([[31, 40], [50, 28.6], [56, 32], [36, 45], [34, 56], [31, 54]])),
    ...dots(50, 45, 10, 4.6), ...laugh(50, 53, 7), cheeks(50, 54, 17, 3.4),
  ]);
};

const littleBee = (x: number, y: number, s: number, turn: number, mirror = false): Part[] => {
  const b = oval(0, 0, 9, 7);
  return put([...solid(WHITE, blob('0,-5 -7,-14 -2,-19 4,-13')), ...solid(WHITE, blob('3,-5 5,-16 11,-17 10,-8')), ...solid(ACCENT, b), { ...stroke(LINE, 3.4, 'M-2 -9L-2 9', 'M-7.4 -9L-7.4 9'), inside: b }, fill(LINE, oval(5, -1.6, 1.5))], x, y, s, turn, mirror);
};
/** The door of the hive is a mouth, and it is singing. */
export const beehive = (): Drawing => {
  const rolls = [[16, 16], [29, 27], [43, 35], [57, 40], [71, 41], [85, 37]] as const;
  return fit([
    ...lit(LINE, box(6, 92, 88, 7)).map((p) => (p.line === undefined ? { ...p, shade: 0.24 } : p)),
    ...solid(FUR, oval(50, 7, 6, 5)), ...[...rolls].reverse().flatMap(([y, w]) => lit(FUR, blob(`${50 - w},${y} ${50 - w + 4},${y - 8} 50,${y - 9.6} ${50 + w - 4},${y - 8} ${50 + w},${y} ${50 + w - 4},${y + 7.4} 50,${y + 9} ${50 - w + 4},${y + 7.4}`), undefined, [8, 3])),
    fine(shade(-0.24, stroke(FUR, 2, ...rolls.slice(1).flatMap(([y, w]) => [-0.72, 0.62, 0.8].map((k) => `M${50 + w * k - 2} ${y - 3}L${50 + w * k + 2} ${y + 3}`))))),
    ...eye(37, 43, 8), ...eye(63, 43, 8, -0.4), brows(50, 27, 13, 5.4, -0.6),
    ...solid(LINE, blob('34,92! 34,72 41,62 50,60 59,62 66,72 66,92!', 0.34)), { ...fill(ACCENT, oval(50, 92, 13, 12)), inside: blob('34,92! 34,72 41,62 50,60 59,62 66,72 66,92!', 0.34) },
    ...littleBee(-2, 26, 1, -10), ...littleBee(103, 48, 0.86, 12, true),
  ]);
};

/** A dandy straight from the baker's. */
export const croissant = (): Drawing => {
  const body = blob('0,88! -4,70 4,50 20,36 40,29 60,29 80,36 96,50 104,70 100,88! 88,84 78,74 66,69 50,68 34,69 22,74 12,84', 0.36);
  return fit([
    ...limb(LINE, '40,66 39,80 37,94', 5.4), ...limb(LINE, '60,66 61,80 64,94', 5.4), ...put(shoe(0, 0, true), 37, 97, 0.96), ...put(shoe(0, 0), 64, 97, 0.96),
    ...lit(FUR, body, blob('8,60 14,50 24,42 32,40 22,50 14,64'), [4, 9]),
    { ...shade(-0.3, stroke(FUR, 3.4, curve('27,30 27,50 32,72'), curve('73,30 73,50 68,72'), curve('8,44 16,58 18,82'), curve('92,44 84,58 82,82'))), inside: body },
    { ...stroke(LINE, 1.8, curve('28.6,30 28.6,50 33.6,72'), curve('71.4,30 71.4,50 66.4,72'), curve('9.4,44 17.4,58 19.4,82'), curve('90.6,44 82.6,58 80.6,82')), inside: body },
    ...lit(ACCENT, blob('26,28 24,14 42,3 64,4 80,16 74,28 60,30 42,33'), blob('32,20 42,10 54,9 42,16 36,24')), stroke(LINE, 4.6, curve('56,4 57,-2 61,-5')),
    ...eyes(50, 42, 5.8, 9), ...moustache(50, 56.6, 19, LINE), 
  ]);
};

/** All mouth, and what is in the mouth is lunch. */
export const burger = (): Drawing => {
  const bun = sym('50,-2 72,1 90,14 97,32 96,44! 74,49 50,50', 0.34);
  return fit([
    ...lit(FUR, sym('50,80 96,80! 95,92 84,99 50,100', 0.3), undefined, [6, 5]),
    stroke(LINE, 6.8, blob('6,70 10,64 90,64 94,70 92,78 50,81 8,78')), shade(0.2, fill(LINE, blob('6,70 10,64 90,64 94,70 92,78 50,81 8,78'))), fine(shade(0.36, fill(LINE, oval(18, 71, 3, 1.6), oval(30, 74, 2.4, 1.3), oval(76, 72, 3, 1.6), oval(86, 74, 2, 1.2)))),
    ...lit(WHITE, blob('8,62! 92,62! 80,67! 72,76! 62,67! 34,67! 24,74! 16,67!', 0.12), undefined, [0, 3], -0.05),
    // The mouth between the two halves.
    fill(LINE, blob('4,42! 96,42! 97,58 92,62 8,62 3,58', 0.3)),
    ...lit(ACCENT, blob('0,58 6,53 14,58 22,53 30,58 38,54 46,58 54,54 62,58 70,54 78,58 86,53 94,53 100,58 95,65 86,63 78,66 68,64 63,70 61,80 55,87 47,87 41,80 38,70 32,64 22,66 14,63 5,65'), undefined, [3, 4]), stroke(LINE, 1.8, curve('51,66 50,72 51,79')),
    ...lit(FUR, bun, blob('12,32 18,17 32,7 42,6 28,16 20,34'), [8, 6]),
    fill(WHITE, polygon([[24, 48], [35, 49], [30, 57]]), polygon([[65, 49], [76, 48], [70, 57]])), stroke(LINE, 1.7, polygon([[24, 48], [35, 49], [30, 57]]), polygon([[65, 49], [76, 48], [70, 57]])),
    fine(fill(WHITE, ...([[30, 12, -40], [46, 6, 10], [62, 8, 40], [76, 16, 60], [54, 14, -20]] as const).map(([x, y, t]) => place(oval(0, 0, 3, 1.7), x, y, 1, t)))),
    ...eyes(50, 29, 8, 12), brows(50, 14.6, 13, 5, -1),
  ]);
};

/** A ballerina in a pleated skirt; the icing is her hair. */
export const cupcake = (): Drawing => {
  const cream = blob('8,48 10,36 22,32 22,20 36,16 38,4 50,-6! 60,4 64,16 78,20 78,32 90,36 92,48 82,55 74,50 66,57 58,50 50,56 42,50 34,57 26,50 18,55');
  return fit([
    ...limb(LINE, '43,90 42,100 40,108', 4.6), ...limb(LINE, '57,90 64,99 60,107', 4.6), ...lit(FUR, blob('32,113! 34,107 41,106 45,113!')), ...lit(FUR, blob('55,112! 57,105 64,106 71,112!')),
    ...limb(FUR, '22,74 4,76 -4,62', 5.4), ...limb(FUR, '78,74 96,76 104,62', 5.4), ...mitt(FUR, -5, 55, 0.7, -14, true), ...mitt(FUR, 105, 55, 0.7, 14),
    ...lit(ACCENT, blob('14,46! 86,46! 76,92! 50,95 24,92!', 0.2), undefined, [8, 3]), { ...shade(-0.18, stroke(ACCENT, 2.4, 'M26 44L33 96', 'M38 44L42 96', 'M62 44L58 96', 'M74 44L67 96')), inside: blob('14,46! 86,46! 76,92! 50,95 24,92!', 0.2) },
    ...lit(FUR, cream, blob('16,44 18,38 28,37 24,44'), [7, 5]), fine(shade(-0.24, stroke(FUR, 2.6, curve('24,34 40,40 62,38 74,32'), curve('38,18 48,23 60,20')))),
    fine(fill(WHITE, ...([[32, 28, 30], [56, 12, -40], [66, 28, 60], [46, 32, -10], [80, 42, 20], [18, 43, -30]] as const).map(([x, y, t]) => place(blob('-3,-1.2 3,-1.2 3,1.2 -3,1.2'), x, y, 1, t)))),
    ...ball(ACCENT, 50, -8, 7.4), stroke(LINE, 2.6, curve('51,-15 54,-22 60,-24')),
    ...dots(50, 68, 12, 4.4), lashes(38, 68, 4.4, -1), lashes(62, 68, 4.4, 1), smile(50, 74, 6, 0.6), cheeks(50, 76, 20, 4, FUR),
  ]);
};

/** Has only just hatched, and is not sure about it. */
export const egg = (): Drawing => {
  const claw = (x: number, m: boolean) => put([...lit(ACCENT, blob('-10,8! -7,2 -2,0 -2,-8! 3,-8! 3,0 8,1 12,8! 5,6 1,9 -4,6', 0.3), undefined, [2, 2])], x, 98, 1, 0, m);
  return fit([
    ...claw(36, true), ...claw(64, false),
    fill(LINE, blob('16,46 24,38 76,34 84,46 84,64 16,64')), 
    ...startledPair(50, 50, 10.4, 12),
    ...lit(FUR, blob('13,56! 23,66! 33,57! 43,68! 53,58! 63,68! 74,57! 87,60! 88,74 78,89 62,96 50,97 38,96 22,89 12,74', 0.3), blob('20,72 24,72 27,82 34,89 24,84')),
    ...put([...lit(FUR, blob('-36,8! -26,0! -16,10! -5,1! 5,11! 15,2! 25,11! 37,4! 34,-14 22,-32 4,-42 -12,-38 -28,-20', 0.3), blob('-24,-8 -18,-22 -8,-31 -2,-32 -12,-20 -16,-7'))], 52, 34, 1, 9),
    ...mitt(ACCENT, 24, 62, 0.78, -6, true), ...mitt(ACCENT, 77, 62, 0.78, 6),
    fine(shade(-0.22, stroke(FUR, 2, 'M30 82L34 86L33 90', 'M66 84L70 80'))),
  ]);
};
function startledPair(x: number, y: number, r: number, gap: number): Part[] {
  return [fill(WHITE, oval(x - gap, y, r), oval(x + gap, y, r)), fill(LINE, oval(x - gap + 2, y + 1, r * 0.46), oval(x + gap + 2, y + 1, r * 0.46)), fill(WHITE, oval(x - gap + 3.4, y - 1.2, 1.6), oval(x + gap + 3.4, y - 1.2, 1.6))];
}

/** Sucks up its own hair. */
export const noodles = (): Drawing => {
  const bowl = blob('4,44! 96,44! 94,64 82,82 66,91 34,91 18,82 6,64', 0.32);
  const wave = (x: number, w: number) => blob(`${x - w},46! ${x - w - 1},28 ${x},20 ${x + w + 1},28 ${x + w},46!`);
  return fit([
    ...lit(ACCENT, blob('32,88! 68,88! 71,99! 29,99!', 0.1), undefined, [5, 2]),
    ...solid(LINE, 'M64 34L92 -20L97 -18L72 36Z').map((p) => (p.line === undefined ? { ...p, shade: 0.4 } : p)), ...solid(LINE, 'M76 36L108 -14L113 -10L84 38Z').map((p) => (p.line === undefined ? { ...p, shade: 0.4 } : p)),
    ...[18, 34, 50, 66, 82].flatMap((x, i) => lit(FUR, wave(x, 9), undefined, [3, 2], i % 2 === 0 ? 0 : -0.06)), fine(shade(-0.26, stroke(FUR, 2, ...[18, 34, 50, 66, 82].map((x) => curve(`${x - 4},44 ${x - 3},30 ${x},26 ${x + 3},30 ${x + 4},44`))))),
    ...solid(WHITE, oval(31, 30, 14, 12)), { ...shade(0.05, fill(FUR, oval(33, 31, 7, 6))) },
    ...lit(ACCENT, bowl, blob('11,54 16,54 20,68 28,78 16,70')), ...lit(ACCENT, blob('1,41! 99,41! 98,49 97,51! 3,51! 2,49', 0.2), undefined, [2, 5], 0.14),
    ...eyes(46, 62, 6.6, 11),
    ...ooh(46, 77, 5.4, 5.4, FUR), stroke(LINE, 9, curve('46,77 58,80 66,72 74,74 78,86 88,88 92,78')), stroke(FUR, 4.4, curve('46,77 58,80 66,72 74,74 78,86 88,88 92,78')), cheeks(46, 73, 21, 4, WHITE),
  ]);
};
