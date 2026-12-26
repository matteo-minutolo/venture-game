/** Pieces of a drawing, and how to write their outlines: 0.1 of a unit is all that is ever seen. */
import type { Point } from './light';

/** A colour, or colours that fade along a line or around a point. */
export type Paint = string | {
  stops: readonly (readonly [at: number, colour: string, opacity?: number])[];
  line?: readonly [x1: number, y1: number, x2: number, y2: number];
  round?: readonly [cx: number, cy: number, rx: number, ry: number];
};
export interface Shape { d: string; fill?: Paint; stroke?: string; width?: number; opacity?: number }
/** Shapes cut by an outline, or turned around a point. */
export interface Group { shapes: Drawing; clip?: string; /** Left for right, around the middle of the page. */ mirror?: true; /** Drawn by `coarsely`. */ coarse?: true; /** Melts its shapes into one another, by so much. */ blur?: number; fade?: number; turn?: readonly [degrees: number, x: number, y: number]; /** Made smaller, and moved. */ fit?: readonly [by: number, x: number, y: number] }
/** A small picture stretched over a place: only for what is soft, such as the light on the skin. */
export interface Picture { image: string; x: number; y: number; width: number; height: number }
export type Drawing = readonly (Shape | Group | Picture)[];

/** Outlines are written in whole numbers, this many to a unit of the drawing: short, and fine enough for the eyes. */
export const GRAIN = 20;
/** In a list a face is so small that a fifth of that is enough, and shorter still to write. */
export const COARSE = 5;
let grain = GRAIN;
/** Draws with the coarse grain. What comes out must stand in a group marked `coarse`. */
export function coarsely<T>(draw: () => T): T {
  grain = GRAIN / COARSE;
  try { return draw(); } finally { grain = GRAIN; }
}

const signed = (x: number) => (x < 0 ? `${x}` : ` ${x}`);

/** Writes an outline from step to step: each number is the way from the point before. */
class Pen {
  d = '';
  private x = 0;
  private y = 0;
  private last = '';
  /** Up to three points, each as the way from where the pen was: the numbers of one step. */
  private put(command: string, ax: number, ay: number, bx?: number, by?: number, cx?: number, cy?: number): this {
    const { x, y } = this;
    let nx = Math.round(ax * grain), ny = Math.round(ay * grain);
    let numbers = signed(nx - x) + signed(ny - y);
    if (bx !== undefined) {
      [nx, ny] = [Math.round(bx * grain), Math.round(by! * grain)];
      numbers += signed(nx - x) + signed(ny - y);
    }
    if (cx !== undefined) {
      [nx, ny] = [Math.round(cx * grain), Math.round(cy! * grain)];
      numbers += signed(nx - x) + signed(ny - y);
    }
    this.x = nx;
    this.y = ny;
    this.d += command === this.last ? numbers : command + (numbers.startsWith(' ') ? numbers.slice(1) : numbers);
    this.last = command;
    return this;
  }
  constructor(start: Point) {
    this.put('M', start[0], start[1]);
  }
  to(p: Point): this { return this.put('l', p[0], p[1]); }
  bend(c: Point, p: Point): this { return this.put('q', c[0], c[1], p[0], p[1]); }
  curve(points: readonly Point[]): this {
    for (let i = 0; i + 1 < points.length; i++) {
      const p1 = points[i]!, p2 = points[i + 1]!, p0 = points[i - 1] ?? p1, p3 = points[i + 2] ?? p2;
      this.put('c', p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    return this;
  }
  close(): string { return `${this.d}z`; }
}
const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const from = (p: Point) => new Pen(p);

/** A closed outline that rounds every corner. */
export function blob(points: readonly Point[]): string {
  if (points.length < 3) return '';
  const pen = from(middle(points.at(-1)!, points[0]!));
  points.forEach((p, i) => pen.bend(p, middle(p, points[(i + 1) % points.length]!)));
  return pen.close();
}

/** A line through its points, open. */
export function line(points: readonly Point[]): string {
  if (points.length < 2) return '';
  const pen = from(points[0]!);
  if (points.length === 2) return pen.to(points[1]!).d;
  if (points.length > 3) return pen.curve(points).d;
  const [a, b, c] = points as [Point, Point, Point];
  return pen.bend([2 * b[0] - (a[0] + c[0]) / 2, 2 * b[1] - (a[1] + c[1]) / 2], c).d;
}

/** The same, rounding its corners: shorter to write, for what is seen small. */
export function loose(points: readonly Point[]): string {
  const pen = from(points[0]!);
  if (points.length === 2) return pen.to(points[1]!).d;
  for (let i = 1; i < points.length - 1; i++) pen.bend(points[i]!, i === points.length - 2 ? points[i + 1]! : middle(points[i]!, points[i + 1]!));
  return pen.d;
}

export const closed = (points: readonly Point[]): string => (points.length < 3 ? '' : from(points[0]!).curve([...points, points[0]!]).close());
export function polygon(points: readonly Point[]): string {
  if (points.length < 3) return '';
  const pen = from(points[0]!);
  for (const p of points.slice(1)) pen.to(p);
  return pen.close();
}
/** Curved along each of the lines, with a corner where one ends and the next begins. */
export function cornered(...lines: readonly (readonly Point[])[]): string {
  const pen = from(lines[0]![0]!);
  lines.forEach((points, i) => {
    if (i > 0) pen.to(points[0]!);
    pen.curve(points);
  });
  return pen.close();
}
export const disc = (cx: number, cy: number, r: number, ry = r): string => {
  const [a, b, x, y] = [r, ry, cx - r, cy].map((v) => Math.round(v * grain));
  return `M${x} ${y}a${a} ${b} 0 1 0 ${2 * a!} 0a${a} ${b} 0 1 0 ${-2 * a!} 0z`;
};
export const box = (x0: number, y0: number, x1: number, y1: number): string => polygon([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

/** A stroke that thins out, as wide at each point as the list says. */
export function brush(points: readonly Point[], widths: (t: number) => number): string {
  const n = points.length;
  if (n < 2) return '';
  const one: Point[] = [], other: Point[] = [];
  for (let i = 0; i < n; i++) {
    const p = points[i]!, a = points[i - 1] ?? p, b = points[i + 1] ?? p;
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const w = widths(i / (n - 1)) / 2 / (Math.sqrt(dx * dx + dy * dy) || 1);
    one.push([p[0] - dy * w, p[1] + dx * w]);
    other.push([p[0] + dy * w, p[1] - dx * w]);
  }
  const pen = from(one[0]!);
  const along = (side: readonly Point[]) => {
    for (let i = 1; i < n - 1; i++) pen.bend(side[i]!, i === n - 2 ? side[i + 1]! : middle(side[i]!, side[i + 1]!));
    if (n === 2) pen.to(side[1]!);
  };
  along(one);
  other.reverse();
  pen.to(other[0]!);
  along(other);
  return pen.close();
}

