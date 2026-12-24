/** Where an element lies in the field, without turning a page into pixels. */
import { setText } from './faces';
import { drawingOf } from './library';
import type { Element } from './model';
import { flatten } from './pen';

export function boundsOf(e: Element): [number, number, number, number] {
  const s = e.size / 100;
  if (e.kind === 'text') {
    const w = setText(e.text, e.face, e.spacing ?? 0).width * s;
    return [e.x - w / 2, e.y - e.size / 2, w, e.size];
  }
  const a = ((e.turn ?? 0) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const part of drawingOf(e)) {
    if (part.cut === true) continue;
    const swell = ((part.line ?? 0) / 2) * s;
    for (const run of flatten(part.d, 6)) {
      for (const [px, py] of run) {
        const [dx, dy] = [(px - 50) * s * (e.mirror === true ? -1 : 1), (py - 50) * s * (e.stretch ?? 1)];
        const [x, y] = [e.x + dx * cos - dy * sin, e.y + dx * sin + dy * cos];
        [x0, y0, x1, y1] = [Math.min(x0, x - swell), Math.min(y0, y - swell), Math.max(x1, x + swell), Math.max(y1, y + swell)];
      }
    }
  }
  return x0 === Infinity ? [e.x, e.y, 0, 0] : [x0, y0, x1 - x0, y1 - y0];
}
