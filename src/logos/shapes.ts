/** The background shapes, in a square of 100 by 100. */
import { around, circle, polar, poly, rect, regular, ring, sector, turn } from './geometry';
import type { ShapeId } from './types';

export interface Shape {
  /** Filled with the ground colour. Null where there is no shape at all. */
  d: string | null;
  /** Nothing inside: symbol and letters are seen straight on the game, not on the ground colour. */
  open?: boolean;
  /** Part of the shape in a second tone. */
  tone?: string;
  /** A thin line inside the edge, left out at small sizes. */
  trim?: string;
  /** Where symbol and letters go: left, top, width, height. */
  box: readonly [number, number, number, number];
  /** Wide enough at the foot for a band with the letters. */
  band?: boolean;
}

function scallops(count: number, r: number): string {
  const bump = 2 * r * Math.sin(Math.PI / count) * 0.56;
  const at = (i: number) => polar(50, 50, r, (i * 360) / count).map((x) => x.toFixed(2)).join(' ');
  return `M${at(0)}${around(count, (_, i) => `A${bump.toFixed(2)} ${bump.toFixed(2)} 0 0 1 ${at(i + 1)}`)}Z`;
}

const SHIELD = 'M50 1C61 9 77 13 94 13V47C94 74 76 91 50 99C24 91 6 74 6 47V13C23 13 39 9 50 1Z';

export const SHAPES: Record<ShapeId, Shape> = {
  circle: { d: circle(50, 50, 48), box: [18, 18, 64, 64], band: true },
  badge: { d: circle(50, 50, 48), trim: circle(50, 50, 42), box: [23, 23, 54, 54] },
  splitCircle: { d: circle(50, 50, 48), tone: sector(50, 50, 48, -45, 135), box: [18, 18, 64, 64] },
  square: { d: rect(4, 4, 92, 92), box: [17, 17, 66, 66], band: true },
  rounded: { d: rect(3, 3, 94, 94, 21), box: [17, 17, 66, 66], band: true },
  squircle: { d: 'M50 2C88 2 98 12 98 50S88 98 50 98S2 88 2 50S12 2 50 2Z', box: [18, 18, 64, 64], band: true },
  splitSquare: { d: rect(4, 4, 92, 92, 6), tone: 'M96 10V90A6 6 0 0 1 90 96H10A6 6 0 0 1 5.8 94.2L94.2 5.8A6 6 0 0 1 96 10Z', box: [17, 17, 66, 66] },
  corner: { d: 'M4 4H50A46 46 0 0 1 96 50V96H4Z', box: [15, 21, 62, 62], band: true },
  leaf: { d: 'M4 4H52A44 44 0 0 1 96 48V96H48A44 44 0 0 1 4 52Z', box: [20, 20, 60, 60] },
  shield: { d: SHIELD, box: [22, 20, 56, 54] },
  crest: {
    d: 'M6 4H94V49C94 76 75 90 50 98C25 90 6 76 6 49Z', trim: 'M12 10H88V49C88 72 72 84 50 91.5C28 84 12 72 12 49Z',
    box: [24, 19, 52, 50],
  },
  hexagon: { d: regular(6, 50), box: [21, 22, 58, 56] },
  octagon: { d: regular(8, 51, 50, 50, -67.5), box: [18, 18, 64, 64], band: true },
  diamond: { d: turn(rect(16.5, 16.5, 67, 67, 9), 45), box: [26, 26, 48, 48] },
  arch: { d: 'M8 98V44A42 42 0 0 1 92 44V98Z', box: [21, 23, 58, 60], band: true },
  seal: { d: scallops(14, 44), box: [22, 22, 56, 56] },
  plaque: {
    d: 'M19 4H81A15 15 0 0 0 96 19V81A15 15 0 0 0 81 96H19A15 15 0 0 0 4 81V19A15 15 0 0 0 19 4Z',
    trim: 'M24 10H76A19 19 0 0 0 90 24V76A19 19 0 0 0 76 90H24A19 19 0 0 0 10 76V24A19 19 0 0 0 24 10Z',
    box: [21, 21, 58, 58],
  },
  pennant: { d: poly(8, 3, 92, 3, 92, 98, 50, 83, 8, 98), box: [21, 13, 58, 58] },
  ring: { d: ring(50, 50, 48, 41), open: true, box: [23, 23, 54, 54] },
  frame: { d: rect(3, 3, 94, 94, 12) + rect(10, 10, 80, 80, 6), open: true, box: [20, 20, 60, 60] },
  none: { d: null, open: true, box: [6, 6, 88, 88] },
};
