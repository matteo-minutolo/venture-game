/** Beasts and charges of a coat of arms: silhouettes with cut joints, tufts and claws. Everything faces left. */
import { circle } from '../../geometry';
import { blob, curve, cut, cutLine, fill, fine, mirrored, oval, place, stroke, times, type Drawing, type Part } from '../pen';

/** A limb laid over what is already there, with a thin gap all around it. */
const over = (c: number, ...d: string[]): Part[] => [cutLine(2.6, ...d), fill(c, ...d)];

const claws = (...at: [number, number, number][]) => at.map(([x, y, turn]) => place(blob('0,-2.2 6,0! 0,2.2 -1,0'), x, y, 1, turn)).join('');

const LION_TAIL = 'M66 71C78 82 90 74 86 62C82 52 74 48 80 38';
const LION: Drawing = [
  stroke(0, 4, LION_TAIL),
  fill(0, blob('79,42 73,31! 79,32 78,18! 85,26 90,13! 91,26 99,24! 92,37 84,44', 0.3)),
  // Far legs.
  fill(0, blob('46,34 44,45 32,46 22,41 15,34 7,33 3,27 7,21 14,21 20,27 28,32 38,30')),
  fill(0, blob('58,66 60,78 52,83 42,80 36,84 33,91 24,96 14,94 14,88 24,85 28,77 36,69 48,62')),
  // Trunk, deep in the chest and thin at the waist.
  ...over(0, blob('38,32 54,28 64,40 65,54 71,64 72,76 60,80 52,72 48,62 39,56 33,46')),
  // Near legs.
  ...over(0, blob('58,62 70,60 78,70 75,82 71,87 77,92 76,98! 55,98! 53,93 62,90 62,84 55,77')),
  ...over(0, blob('48,40 52,50 44,60 34,62 24,59 15,62 6,60 5,54 13,50 24,50 34,46 40,39')),
  // Mane in flames, then the head.
  ...over(0, blob('38,4 50,-1! 50,5 62,4! 58,11 70,14! 62,19 73,26! 63,28 71,38! 61,37 63,47! 54,43 51,51! 46,43 39,46! 39,38 31,37! 33,30', 0.3)),
  ...over(0, blob('27,11 34,4 44,4 49,12 46,22 39,31 33,33 25,31 26,28! 32,25 29,24 18,23! 16,17 22,15')),
  cut(blob('28,14 33,12.5 33,15.5 29,16.5')), cut(blob('41,8 46,9 44,15')),
  fine(cutLine(1.3, curve('24,20 28,19'), curve('40,20 38,27'), curve('53,14 57,22'), curve('50,24 54,33'), curve('45,30 46,37'))),
  // Claws and tongue.
  fine(fill(1, claws([4, 24, 190], [7, 20, 235], [5, 31, 160], [5, 54, 200], [4, 59, 170], [8, 63, 130], [13, 88, 200], [12, 94, 175], [52, 95, 180], [54, 98, 180]))),
  fill(1, blob('28,26.4 22,27 17,30! 23,29.8 28,28')),
];

function eagle(): Drawing {
  const feather = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const long = Math.hypot(dx, dy);
    return place(blob(`0,${-w * 0.45} ${long * 0.6},${-w * 0.62} ${long - 1},${-w * 0.3} ${long},${w * 0.45}! ${long * 0.6},${w * 0.5} 0,${w * 0.45}`), x0, y0, 1, (Math.atan2(dy, dx) * 180) / Math.PI);
  };
  const tips: [number, number][] = [[36, 72], [27, 74], [18, 71], [10, 64], [5, 54], [2, 42], [2, 28], [6, 14]];
  const wing: Part[] = tips.flatMap(([x, y], i) => {
    const d = feather(38 - i * 1.6, 48 - i * 3.6, x, y, 9);
    return over(0, d, mirrored(d));
  });
  const arm = blob('44,30 34,34 24,32 14,20 6,10 10,8 18,14 28,20 40,22');
  const tail = [[50, 100], [42, 97], [35, 91]] as const;
  const leg = blob('43,62 36,66 34,74 28,77! 34,78 31,83! 37,80 38,85! 40,77 46,70');
  return [
    ...tail.slice().reverse().flatMap(([x, y]) => { const d = feather(49, 62, x, y, 9.5); return over(0, d, mirrored(d)); }),
    ...wing,
    ...over(0, arm, mirrored(arm)),
    ...over(0, leg, mirrored(leg)),
    ...over(0, blob('42,28 58,28 62,44 58,60 50,68 42,60 38,44')),
    ...over(0, blob('46,2 55,2 60,9 57,20 60,32! 50,28 40,32! 45,22 44,15 40,14')),
    fill(1, blob('46,7 38,6 31,11 33,17! 38,13 45,14')),
    cut(circle(49, 8, 1.7)),
    fine(cutLine(1.4, ...times(3, (i) => curve(`${43 + i},${38 + i * 7} 46.5,${42 + i * 7} 50,${38.5 + i * 7} 53.5,${42 + i * 7} ${57 - i},${38 + i * 7}`)))),
    fine(cutLine(1.2, curve('14,14 24,24 38,27'), mirrored(curve('14,14 24,24 38,27')))),
  ];
}

const KEY = (() => {
  const bow = `${circle(50, 15, 9)}${circle(39, 26, 9)}${circle(61, 26, 9)}`;
  return [
    fill(0, bow, 'M46.5 30H53.5V96H46.5Z', 'M42 38H58V42.5H42Z', 'M44 45H56V48H44Z', 'M53 70H70V94H64V88H61V94H53Z'),
    cut(circle(50, 15, 4), circle(39, 26, 4), circle(61, 26, 4), 'M59 75H64V82H59Z'),
  ] as Drawing;
})();

const EAR = blob('0,0 4.4,-6 3,-13 0,-17! -3,-13 -4.4,-6');
/** An ear of wheat from its foot, `long` grains to each side. */
const wheatEar = (x: number, y: number, turn: number, size: number) => place(
  [...times(4, (i) => place(EAR, 1.5, -i * 9, 0.82, 32) + place(EAR, -1.5, -i * 9, 0.82, -32)), place(EAR, 0, -34, 0.9)].join(''), x, y, size, turn);

/** A rope wound round the shank: twisted strands, hidden where they pass behind, with a knot and a frayed end. */
const ROPE: Drawing = (() => {
  const at = (t: number): readonly [number, number] => [50 + Math.sin(t * Math.PI * 3 + 0.5) * (17 - 4 * t), 18 + t * 60];
  const strands = times(30, (i) => {
    const [[x, y], [u, v]] = [at(i / 29), at((i + 0.4) / 29)];
    const behind = Math.abs(x - 50) < 6.5 && Math.cos(i / 29 * Math.PI * 3 + 0.5) > 0;
    return behind || i === 0 ? '' : place(oval(0, 0, 3.9, 2), x, y, 1, (Math.atan2(v - y, u - x) * 180) / Math.PI + 48);
  }).filter((d) => d !== '');
  return strands.flatMap((d) => [cutLine(1.9, d), fill(1, d)]);
})();

export const ARALDICO: Record<string, Drawing> = {
  'lion.araldico': LION,
  'bird.araldico': eagle(),
  'key.araldico': KEY,
  'anchor.araldico': [
    fill(0, 'M46 24H54V84H46Z', blob('26,30 74,30! 76,33 74,37! 26,37! 24,33')),
    fill(0, circle(50, 14, 10)), cut(circle(50, 14, 5)),
    fill(0, blob('50,97 28,90 14,72 12,64! 4,68! 13,48! 25,62! 19,65 30,79 50,86 70,79 81,65 75,62! 87,48! 96,68! 88,64! 86,72 72,90')),
    ...ROPE,
  ],
  // A sheaf held by a band.
  'wheat.araldico': [
    ...[[-40, 8, 66], [40, 92, 66], [-20, 28, 56], [20, 72, 56], [0, 50, 52]].flatMap(([turn, , y]) => {
      const x = 50 + Math.sin((turn! * Math.PI) / 180) * 42;
      return over(0, wheatEar(x, y! - 4 + (turn === 0 ? 0 : 0), turn!, 1.02));
    }),
    fill(0, ...[-40, -20, 0, 20, 40].map((t) => {
      const [x, y] = [50 + Math.sin((t * Math.PI) / 180) * 42, t === 0 ? 48 : Math.abs(t) === 20 ? 52 : 62];
      return blob(`${x - 1},${y} ${50 + t * 0.12 - 1.2},72 ${50 - t * 0.55 - 1.6},99 ${50 - t * 0.55 + 3},99 ${50 + t * 0.12 + 2.4},72 ${x + 1.6},${y}`);
    })),
    ...over(1, blob('40,70 50,73 60,70! 60.5,77! 50,80 39.5,77!')),
  ],
};
