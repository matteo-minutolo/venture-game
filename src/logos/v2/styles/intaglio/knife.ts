/** The knife and the gouge that cut every block. */
import { hash01 } from '../../../../engine/rng';
import { blob, cut, fill, handCut, place, type Part } from '../../pen';

export const ink = (seed: number, ...d: string[]) => fill(0, handCut(d.join(''), seed));
export const second = (seed: number, ...d: string[]) => fill(1, handCut(d.join(''), seed, 0.9, 7));
/** One stroke of the gouge: thin where it goes in, wide where it comes out. */
export const gouge = (x: number, y: number, long: number, turn: number, wide = 1.5) => place(`M0 0L${long * 0.7} ${-wide / 2}L${long} ${-wide * 0.2}L${long * 0.96} ${wide * 0.3}L${long * 0.6} ${wide / 2}Z`, x, y, 1, turn);
export const gouges = (...list: [number, number, number, number, number?][]): Part => cut(...list.map((g) => gouge(...g)));
export const leaf = (x: number, y: number, long: number, turn: number, wide = 0.3) => place(blob(`0,0! ${long * 0.4},${-long * wide} ${long},0! ${long * 0.4},${long * wide}`), x, y, 1, turn);
/** Marks left around the figure where the background was not cut away to the end. */
export const chatter = (seed: number, list: [number, number, number][]): Part => fill(0, ...list.map(([x, y, turn], i) => gouge(x, y, 6 + hash01(seed, i) * 4, turn, 1)));
