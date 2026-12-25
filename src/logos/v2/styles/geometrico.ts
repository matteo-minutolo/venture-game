/** Built on a grid out of circles, quarters and straight cuts, in flat colours that meet edge to edge. */
import { circle, rect, sector } from '../../geometry';
import { cut, cutLine, fill, oval, place, polygon, stroke, times, type Drawing } from '../pen';
import { ANIMALS } from './geometrico/animals';
import { GROWING } from './geometrico/growing';
import type { Subject } from './geometrico/info';
import { LAB } from './geometrico/lab';
import { MADE } from './geometrico/made';
import { NATURE } from './geometrico/nature';
import { PLACES } from './geometrico/places';
import { SIGNS } from './geometrico/signs';
import { WORKSHOP } from './geometrico/workshop';

/** The catalogue, with names of subjects and parts for the editor. */
export const GEOMETRICO_1: Record<string, Subject> = { ...ANIMALS, ...GROWING, ...MADE, ...SIGNS, ...LAB, ...NATURE, ...WORKSHOP, ...PLACES };

/** A square with two opposite corners rounded all the way: the module of the grain. */
const leaf = (x: number, y: number, s: number, way: 1 | -1) => (way === 1
  ? `M${x} ${y}H${x}A${s} ${s} 0 0 1 ${x + s} ${y + s}H${x + s}A${s} ${s} 0 0 1 ${x} ${y}Z`
  : `M${x + s} ${y}A${s} ${s} 0 0 0 ${x} ${y + s}A${s} ${s} 0 0 0 ${x + s} ${y}Z`);

const LINK = rect(9, 9, 55, 55, 14);
const OTHER = rect(36, 36, 55, 55, 14);
const CORNER = rect(48, 20, 32, 32);

export const GEOMETRICO: Record<string, Drawing> = {
  // Two rings of petals, a face of straight cuts: brow and nose are one single shape.
  'lion.geometrico': [
    fill(1, ...times(12, (i) => place(oval(0, -35, 10.5, 15), 50, 50, 1, i * 30 + 15))),
    fill(0, ...times(12, (i) => place(oval(0, -31, 9.6, 14), 50, 50, 1, i * 30))),
    fill(2, 'M27 35A23 23 0 0 1 73 35V52A23 23 0 0 1 50 80A23 23 0 0 1 27 52Z'),
    fill(3, 'M27 35A23 23 0 0 1 73 35L58 40L56 58H44L42 40Z', 'M41 58H59L50 67Z'),
    fill(3, 'M32 47H42A5 5 0 0 1 32 47Z', 'M58 47H68A5 5 0 0 1 58 47Z', 'M48.8 65H51.2V72H48.8Z'),
  ],
  // Quarters of a circle on a grid of three by three.
  'bird.geometrico': [
    fill(0, 'M34 34A33 33 0 0 0 67 67H34Z'),
    fill(1, 'M34 67H67A33 33 0 0 1 34 100Z'),
    fill(0, 'M34 34V67H1A33 33 0 0 1 34 34Z'),
    fill(2, 'M34 67V100A33 33 0 0 1 1 67Z'),
    fill(1, 'M67 67A33 33 0 0 0 34 34H67Z'),
    fill(0, 'M67 1A33 33 0 0 0 34 34H67Z'),
    fill(2, 'M67 1V34H100A33 33 0 0 0 67 1Z'),
    fill(3, circle(63, 21, 4)),
  ],
  'mountain.geometrico': [
    fill(3, circle(66, 27, 17)),
    fill(1, polygon([[62, 22], [100, 76], [24, 76]])),
    fill(0, polygon([[36, 34], [66, 76], [6, 76]])),
    fill(2, polygon([[36, 34], [47, 49.4], [36, 56], [25, 49.4]])),
    fill(0, 'M6 80H66L60 87H12Z'),
    fill(1, 'M69 80H94L88 87H63Z', 'M20 91H78L72 97H26Z'),
  ],
  // Two links, one over and one under the other where they cross.
  'mark.geometrico': [
    stroke(0, 11, LINK), cutLine(17, OTHER), stroke(1, 11, OTHER),
    { ...cutLine(17, LINK), inside: CORNER }, { ...stroke(0, 11, LINK), inside: rect(47, 19, 34, 34) },
  ],
  'wheat.geometrico': [
    ...times(3, (i) => fill(0, leaf(24, 24 + i * 25, 25, 1))),
    ...times(3, (i) => fill(1, leaf(51, 24 + i * 25, 25, -1))),
    fill(2, 'M50 0A17.7 17.7 0 0 1 50 25A17.7 17.7 0 0 1 50 0Z'),
  ],
  'drop.geometrico': [
    fill(0, 'M50 2L77.6 29.6A39 39 0 1 1 22.4 29.6Z'),
    fill(1, 'M50 57V96.2A39 39 0 0 1 11 57.2Z'), fill(2, 'M50 57H89A39 39 0 0 1 50 96.2Z'),
    fill(3, circle(50, 57, 17)),
    fill(0, 'M50 40A17 17 0 0 1 67 57H50Z'),
  ],
  'anchor.geometrico': [
    fill(0, 'M44 26H56V88H44Z', 'M28 34H72V45H28Z'),
    fill(1, circle(50, 14, 13)), cut(circle(50, 14, 5.5)),
    fill(1, 'M8 58A42 42 0 0 0 44 98V84A28 28 0 0 1 22 58Z'),
    fill(2, 'M92 58A42 42 0 0 1 56 98V84A28 28 0 0 0 78 58Z'),
  ],
  'crown.geometrico': [
    fill(0, 'M8 34A21 21 0 0 0 29 55A21 21 0 0 0 50 34A21 21 0 0 0 71 55A21 21 0 0 0 92 34V74H8Z'), fill(1, 'M8 79H92V90H8Z'),
    fill(1, circle(8, 24, 7), circle(50, 22, 9), circle(92, 24, 7)),
  ],
  'waves.geometrico': [
    ...times(2, (k) => fill(k, times(5, (i) => { const [x, y] = [i * 20, 40 + k * 14]; return `M${x} ${y}A10 10 0 0 0 ${x + 20} ${y}V${y + 14.3}H${x}Z`; }).join(''))),
  ],
  // Eight discs around a ring, the half in shadow in the second colour.
  'gear.geometrico': [
    fill(0, circle(50, 50, 38), ...times(8, (i) => place(polygon([[-10, -34], [-10, -49], [10, -49], [10, -34]]), 50, 50, 1, i * 45))),
    { ...fill(1, circle(50, 50, 38), ...times(8, (i) => place(polygon([[-10, -34], [-10, -49], [10, -49], [10, -34]]), 50, 50, 1, i * 45))), inside: polygon([[100, 0], [100, 100], [0, 100]]) },
    fill(2, circle(50, 50, 25)), fill(3, sector(50, 50, 25, -45, 135)), cut(circle(50, 50, 11)),
  ],
  'rocket.geometrico': [
    fill(0, 'M50 2A46 46 0 0 0 28 42V72H50Z'), fill(1, 'M50 2A46 46 0 0 1 72 42V72H50Z'),
    fill(2, 'M28 46V72H8A20 26 0 0 1 28 46Z', 'M72 46V72H92A20 26 0 0 0 72 46Z'), fill(3, circle(50, 40, 9)),
    fill(2, 'M36 76H50V98A14 14 0 0 1 36 84Z'), fill(3, 'M50 76H64V84A14 14 0 0 1 50 98Z'),
  ],
  ...Object.fromEntries(Object.entries(GEOMETRICO_1).map(([id, s]) => [`${id}.geometrico`, s.drawing])),
};
