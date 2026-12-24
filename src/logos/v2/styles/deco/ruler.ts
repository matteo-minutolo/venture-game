/** Lines, rays and halves that every drawing of this style is ruled with. */
import { at, mirrored, polar, polygon, stroke, type Part, type Point } from '../../pen';

export const line = (width: number, ...d: string[]): Part => ({ ...stroke(0, width, ...d), square: true });
export const ray = (cx: number, cy: number, r0: number, r1: number, a: number) => `M${at(...polar(cx, cy, r0, a))}L${at(...polar(cx, cy, r1, a))}`;
export const wedge = (cx: number, cy: number, r0: number, r1: number, a: number, w: number) => polygon([polar(cx, cy, r0, a - w / 2), polar(cx, cy, r1, a - w / 2), polar(cx, cy, r1, a + w / 2), polar(cx, cy, r0, a + w / 2)] as Point[]);

export const half = (d: string) => d + mirrored(d);
