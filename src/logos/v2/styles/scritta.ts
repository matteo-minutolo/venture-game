/** Things that stand in for a letter: as tall as a capital (the whole box), as heavy as the letters around them. */
import { circle, rect, regular } from '../../geometry';
import { blob, box, cut, cutLine, fill, fine, mirrored, place, polygon, stroke, times, type Drawing } from '../pen';
import type { LetterSubject } from './scritta/info';
import { RINGS } from './scritta/rings';
import { ROUND } from './scritta/round';
import { SLOPES } from './scritta/slopes';
import { STEMS } from './scritta/stems';
import { STRAIGHT } from './scritta/straight';

/** The catalogue, with the letters that each subject can replace. */
export const SCRITTA_1: Record<string, LetterSubject> = { ...ROUND, ...STRAIGHT, ...RINGS, ...STEMS, ...SLOPES };

export const SCRITTA: Record<string, Drawing> = {
  // A
  'mountain.scritta': [fill(0, polygon([[50, 0], [106, 100], [-6, 100]])), fill(1, polygon([[50, 0], [68, 32], [58, 42], [50, 34], [40, 44], [31.4, 33.6]])), cut(polygon([[50, 62], [73.2, 102], [26.8, 102]]))],
  // O
  'gear.scritta': [
    fill(0, times(10, (i) => place(polygon([[-11, -38], [-8, -53], [8, -53], [11, -38]]), 50, 50, 1, i * 36)).join(''), circle(50, 50, 42)),
    cut(circle(50, 50, 25)), fill(1, regular(6, 15.5)), cut(circle(50, 50, 6.5)),
  ],
  // V
  'bird.scritta': [fill(0, blob('-8,2! 18,4 38,24 50,58 62,24 82,4 108,2! 100,26 84,44 70,56 60,80 50,100! 40,80 30,56 16,44 0,26', 0.34)), cut(...[[-8, 20, 31, 27], [1, 38, 36, 41], [14, 55, 41, 55]].flatMap(([x, y, u, v]) => { const d = polygon([[x!, y! - 2.4], [u!, v!], [x!, y! + 2.6]]); return [d, mirrored(d)]; })),
    fill(1, blob('43,45 44,37 50,34 56,36 63,41! 56,44 55,52 50,58 45,53', 0.34))],
  // U
  'cup.scritta': [
    fill(0, 'M6 22H80V62C80 84 68 100 43 100C18 100 6 84 6 62Z'), stroke(0, 10, 'M80 36H88A13 13 0 0 1 88 68H78'),
    fill(1, box(6, 22, 74, 13)), fill(1, blob('32,14 27,6 34,-2 32,-12! 41,-4 39,4', 0.36), blob('52,14 47,6 54,-2 52,-12! 61,-4 59,4', 0.36)),
  ],
  // I
  'rocket.scritta': [
    fill(1, blob('38,86 44,82 56,82 62,86 58,104 50,118! 42,104', 0.34)),
    fill(0, blob('50,-10! 66,14 68,44 62,78! 38,78! 32,44 34,14', 0.34)), fill(0, polygon([[34, 48], [18, 70], [18, 90], [38, 76]]), polygon([[66, 48], [82, 70], [82, 90], [62, 76]])),
    cut(circle(50, 32, 9)), fill(1, circle(50, 32, 5.4)),
  ],
  // T
  'tree.scritta': [
    fill(1, circle(50, 24, 25), circle(24, 34, 20), circle(76, 34, 20), rect(10, 30, 80, 24, 12)), fill(0, blob('42,46! 58,46! 58,80 66,100! 34,100! 42,80')),
    fine(cutLine(4, 'M50 60L36 40', 'M50 54L62 36')),
  ],
  ...Object.fromEntries(Object.entries(SCRITTA_1).map(([id, s]) => [`${id}.scritta`, s.drawing])),
};
