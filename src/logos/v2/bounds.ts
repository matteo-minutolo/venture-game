/** Where an element lies in the field, without turning a page into pixels. */
import { boxOf, drawingOf } from './library';
import type { Element } from './model';
import { flatten, type Point } from './pen';
import { textParts } from './letters';

export type Box = [x: number, y: number, width: number, height: number];

/** The outermost points of a figure in its own measures, with how much ink goes beyond them. */
interface Edge { points: Point[]; beyond: number }

/** Only the corners of the tightest fence around the points: whatever way a figure is turned, these reach furthest. */
function fence(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (list: Point[]) => {
    const kept: Point[] = [];
    for (const p of list) {
      while (kept.length > 1) {
        const [a, b] = [kept.at(-2)!, kept.at(-1)!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        kept.pop();
      }
      kept.push(p);
    }
    return kept;
  };
  return [...side(sorted), ...side(sorted.reverse())];
}

const drawings = new Map<string, Edge[]>();

function edgesOf(e: Element): Edge[] {
  if (e.kind === 'text') {
    // Letters seldom change while something is moved, and there are few of them.
    const beyond = new Map<number, Point[]>();
    for (const { part, turn, x, y, width, marked } of textParts(e)) {
      const a = (turn * Math.PI) / 180;
      const at = (px: number, py: number): Point => [x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a)];
      const list = beyond.get(0) ?? [];
      const foot = part.line !== undefined && /[gjpqy]/.test(e.text) ? 128 : 100;
      const top = marked && !(part.line !== undefined && e.text === e.text.toLocaleLowerCase('it')) ? -38 : 0;
      list.push(at(0, top), at(width, top), at(0, foot), at(width, foot));
      beyond.set(0, list);
    }
    return [...beyond].map(([by, points]) => ({ points, beyond: by }));
  }
  const key = `${e.kind}/${e.id}`;
  if (e.kind === 'symbol' && drawingOf(e).length === 0) {
    const [x, y, w, h] = boxOf(e.id);
    return [{ points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], beyond: 0 }];
  }
  let edges = drawings.get(key);
  if (edges === undefined) {
    const byLine = new Map<number, Point[]>();
    for (const part of drawingOf(e)) {
      if (part.cut === true) continue;
      // What is cut along an edge reaches no further than that edge.
      const by = (part.line ?? 0) / 2;
      byLine.set(by, [...(byLine.get(by) ?? []), ...flatten(part.inside ?? part.d, 6).flat()]);
    }
    edges = [...byLine].map(([beyond, points]) => ({ points: fence(points), beyond }));
    drawings.set(key, edges);
  }
  return edges;
}

export function boundsOf(e: Element): Box {
  const s = e.size / 100;
  const a = ((e.turn ?? 0) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const flip = e.mirror === true ? -1 : 1;
  const [middle, stretch] = e.kind === 'text' ? [0, 1] : [50, e.stretch ?? 1];
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { points, beyond } of edgesOf(e)) {
    for (const [px, py] of points) {
      const [dx, dy] = [(px - middle) * s * flip, (py - middle) * s * stretch];
      const [x, y] = [e.x + dx * cos - dy * sin, e.y + dx * sin + dy * cos];
      [x0, y0, x1, y1] = [Math.min(x0, x - beyond * s), Math.min(y0, y - beyond * s), Math.max(x1, x + beyond * s), Math.max(y1, y + beyond * s)];
    }
  }
  return x0 === Infinity ? [e.x, e.y, 0, 0] : [x0, y0, x1 - x0, y1 - y0];
}
