/** One line that never leaves the paper, always of the same thickness. */
import { curve, stroke, type Drawing } from '../pen';
import { ANIMALI } from './linea/animali';
import { COSE } from './linea/cose';
import { OGGETTI } from './linea/oggetti';
import { SEGNI } from './linea/segni';
import { VIVI } from './linea/vivi';

export { LINEA_1 } from './linea/info';

const W = 3;
const one = (points: string): Drawing => [stroke(0, W, curve(points))];

export const LINEA: Record<string, Drawing> = {
  'bird.linea': one('2,78 18,70 34,60 46,50 40,34 28,18 22,4! 40,12 54,26 62,42 70,34 78,30 86,33 98,36! 88,40 84,52 72,64 54,70 38,68 30,64 44,58 56,50 62,42'),
  'mountain.linea': one('1,74! 32,28! 45,46! 63,12! 99,74! 88,83 60,80 28,79 14,84 26,90 52,88 76,90'),
  'cup.linea': one('38,2 45,9 41,17 33,25 38,35 54,43 76,45! 77,62 68,80 50,86 32,82 20,66 18,45! 46,43 76,45! 88,46 95,55 90,66 73,70 66,84 80,92 98,92'),
  // The line ends as the eye.
  'lion.linea': one('36,99 31,90 35,82 27,79 24,72 31,67! 19,66 15,59 17,51 27,43 33,32 40,23 48,20 44,10 56,3 65,9 78,8 82,19 93,26 90,38 98,49 90,59 93,72 82,78 80,90 68,98 60,88 64,74 56,64 62,50 58,36 51,28 58,22 65,29 58,37 47,38 38,43'),
  'tree.linea': one('3,97 36,96 46,86 47,68 32,71 15,65 9,50 20,38 18,23 33,13 45,15 57,3 75,10 78,25 91,37 88,57 73,69 58,64 52,50 58,38 69,40 68,52 57,62 53,74 54,87 64,96 97,97'),
  'anchor.linea': one('78,60! 90,47! 97,63! 90,47! 85,68 70,82 50,87 30,82 15,68 10,47! 3,63! 10,47! 22,60! 24,44 34,36 50,35 68,35 75,30 68,25 60,22 63,11 50,3 37,11 40,22 50,27 50,87 56,95 68,91 79,97 90,92 98,95'),
  // Drawn small on top of something else, so with a line that is thick enough there.
  'crown.linea': [stroke(0, 7.5, curve('8,88! 4,30 28,56! 50,12! 72,56! 96,30 92,88! 8,88'))],
  ...ANIMALI,
  ...COSE,
  ...SEGNI,
  ...OGGETTI,
  ...VIVI,
};
