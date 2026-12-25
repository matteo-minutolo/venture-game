/** Moving, sizing and snapping elements of a logo, in the measures of its field. */
import { boundsOf, type Box } from '../../../../logos/v2/bounds';
import type { Element, LayeredLogo } from '../../../../logos/v2/model';

export const round = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/** Back within what a saved logo may hold. */
export function settle(e: Element, width: number): Element {
  const turn = round((((e.turn ?? 0) % 360) + 540) % 360 - 180);
  const next = { ...e, x: round(clamp(e.x, -40, width + 40)), y: round(clamp(e.y, -40, 140)), size: round(clamp(e.size, 2, 200)) };
  if (turn === 0) delete next.turn;
  else next.turn = turn;
  return next;
}

export interface Guide { axis: 'x' | 'y'; at: number }

/** Where an element ends up when it is brought near the middle or the edges of the field, or of another element. */
export function snap(logo: LayeredLogo, index: number, moved: Element, reach: number): { element: Element; guides: Guide[] } {
  const box = boundsOf(moved);
  const others = logo.elements.filter((e, i) => i !== index && e.hidden !== true).map(boundsOf);
  const lines = (axis: 0 | 1, full: number) => [full / 2, 0, full, ...others.flatMap((b: Box) => [b[axis] + b[axis + 2]! / 2, b[axis], b[axis] + b[axis + 2]!])];
  const nearest = (axis: 0 | 1, full: number): { by: number; at: number } | null => {
    const [start, long] = [box[axis], box[axis + 2]!];
    let best: { by: number; at: number } | null = null;
    // The middle first, so that at the same distance it wins over the edges.
    for (const own of [start + long / 2, start, start + long]) {
      for (const at of lines(axis, full)) {
        const by = at - own;
        if (Math.abs(by) <= reach && (best === null || Math.abs(by) < Math.abs(best.by) - 0.01)) best = { by, at };
      }
    }
    return best;
  };
  const [h, v] = [nearest(0, logo.width), nearest(1, 100)];
  return {
    element: { ...moved, x: moved.x + (h?.by ?? 0), y: moved.y + (v?.by ?? 0) },
    guides: [...(h === null ? [] : [{ axis: 'x' as const, at: h.at }]), ...(v === null ? [] : [{ axis: 'y' as const, at: v.at }])],
  };
}

/** Another width for the field, everything staying in the middle and within reach. */
export function widen(logo: LayeredLogo, width: number): LayeredLogo {
  const by = (width - logo.width) / 2;
  return { ...logo, width, elements: logo.elements.map((e) => settle({ ...e, x: e.x + by }, width)) };
}
