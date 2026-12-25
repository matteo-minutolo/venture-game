/** Where two letters laid over one another cross, and which of the two passes over at each crossing. */
import { setText, type PlacedGlyph } from './faces';
import { flatten, within, type Point } from './pen';

/** Side of the squares the letters are compared on. */
const CELL = 2.8;

type Ink = (x: number, y: number) => boolean;
const inks = new Map<string, Ink>();
const INKS_MAX = 300;

/**
 * Whether a point, from the left edge and the top of the letter, is on its ink. Letters are laid over one another in many
 * ways before the best is found, and in the middle of a list: each is worked out once, by the rows of the plane.
 */
function inkOf(g: PlacedGlyph): Ink {
  const key = `${g.line ?? ''}/${g.d}`;
  let ink = inks.get(key);
  if (ink === undefined) {
    if (inks.size >= INKS_MAX) inks.clear();
    inks.set(key, ink = g.line === undefined ? filled(g.d) : drawn(g.d, g.line / 2));
  }
  return ink;
}

function filled(d: string): Ink {
  // Each outline by itself, and always the same list: `within` keeps what it has worked out by it.
  const runs = flatten(d, 8).map((run) => [run]);
  return (x, y) => runs.some((run) => within(run, x, y));
}

function drawn(d: string, reach: number): Ink {
  const rows = new Map<number, [Point, Point][]>();
  for (const run of flatten(d, 8)) {
    for (let i = 1; i < run.length; i++) {
      const side: [Point, Point] = [run[i - 1]!, run[i]!];
      const [top, bottom] = [Math.min(side[0][1], side[1][1]) - reach, Math.max(side[0][1], side[1][1]) + reach];
      for (let y = Math.floor(top); y <= bottom; y++) {
        const row = rows.get(y);
        if (row === undefined) rows.set(y, [side]);
        else row.push(side);
      }
    }
  }
  return (x, y) => rows.get(Math.floor(y))?.some(([a, b]) => toSegment(x, y, a, b) <= reach) ?? false;
}

function toSegment(x: number, y: number, [ax, ay]: Point, [bx, by]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  const long = dx * dx + dy * dy;
  const t = long === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

export interface Crossing {
  /** Left, top, right, bottom. */
  box: [number, number, number, number];
  cells: number;
}

/** The separate places where the ink of one letter lies on that of the other, `shift` to the right and `drop` below, in the measures of the first. */
function crossingsOf(a: PlacedGlyph, b: PlacedGlyph, shift: number, drop: number): Crossing[] {
  const [inA, inB] = [inkOf(a), inkOf(b)];
  const [left, right] = [Math.max(0, shift), Math.min(a.width, shift + b.width)];
  const [cols, rows] = [Math.max(0, Math.ceil((right - left) / CELL)), Math.ceil(104 / CELL)];
  const both = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [x, y] = [left + (c + 0.5) * CELL, (r + 0.5) * CELL];
      if (inA(x, y) && inB(x - shift, y - drop)) both[r * cols + c] = 1;
    }
  }
  const found: Crossing[] = [];
  for (let start = 0; start < both.length; start++) {
    if (both[start] !== 1) continue;
    const box: Crossing['box'] = [Infinity, Infinity, -Infinity, -Infinity];
    let cells = 0;
    const open = [start];
    both[start] = 2;
    while (open.length > 0) {
      const at = open.pop()!;
      const [r, c] = [Math.floor(at / cols), at % cols];
      cells++;
      box[0] = Math.min(box[0], left + c * CELL);
      box[1] = Math.min(box[1], r * CELL);
      box[2] = Math.max(box[2], left + (c + 1) * CELL);
      box[3] = Math.max(box[3], (r + 1) * CELL);
      for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const [nr, nc] = [r + dr, c + dc];
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || both[nr * cols + nc] !== 1) continue;
        both[nr * cols + nc] = 2;
        open.push(nr * cols + nc);
      }
    }
    found.push({ box, cells });
  }
  // Around the middle of the overlap, so that going round they pass over and under in turn.
  const [mx, my] = [(left + right) / 2, 50 + drop / 2];
  const angle = ({ box }: Crossing) => Math.atan2((box[1] + box[3]) / 2 - my, (box[0] + box[2]) / 2 - mx);
  return found.sort((p, q) => angle(p) - angle(q));
}

const kept = new Map<string, Crossing[][]>();
const KEPT_MAX = 200;

/** For each letter after the first, the places where the letter before it comes back on top. */
export function underpasses(text: string, face: string, spacing: number, drop: number): Crossing[][] {
  const key = `${face}/${spacing}/${drop}/${text}`;
  let found = kept.get(key);
  if (found === undefined) {
    const { glyphs } = setText(text, face, spacing);
    found = glyphs.slice(1).map((g, i) => crossingsOf(glyphs[i]!, g, g.x - glyphs[i]!.x, i % 2 === 0 ? drop : -drop).filter((_, k) => k % 2 === 1));
    if (kept.size >= KEPT_MAX) kept.clear();
    kept.set(key, found);
  }
  return found;
}

const laces = new Map<string, { spacing: number; drop: number }>();
/** Every pair of capitals, in every face of the monograms. */
const LACES_MAX = 3000;

/**
 * How far apart, and how much one below the other, the letters of a monogram cross best: in at least two places, each about as small as two strokes
 * that meet, instead of one stem lying along the other.
 */
export function laceOf(text: string, face: string): { spacing: number; drop: number } {
  const key = `${face}/${text}`;
  let found = laces.get(key);
  if (found === undefined) {
    if (laces.size >= LACES_MAX) laces.clear();
    found = bestLace(text, face);
    laces.set(key, found);
  }
  return found;
}

function bestLace(text: string, face: string): { spacing: number; drop: number } {
  const { glyphs } = setText(text, face, 0);
  if (glyphs.length < 2) return { spacing: 0, drop: 0 };
  const narrow = Math.min(...glyphs.map((g) => g.width));
  // Two letters made of straight strokes lie along one another when side by side: one is set lower.
  const drop = glyphs.some((g) => 'CGOQScgoqs'.includes(g.letter)) ? 0 : 38;
  let best = { spacing: 0, score: Infinity };
  for (let share = 0.3; share <= 0.86; share += 0.07) {
    let score = 0;
    const spacing = -Math.round(narrow * share + (glyphs[1]!.x - glyphs[0]!.width));
    for (let i = 1; i < glyphs.length; i++) {
      const found = crossingsOf(glyphs[i - 1]!, glyphs[i]!, glyphs[i]!.x - glyphs[i - 1]!.x + spacing, i % 2 === 1 ? drop : -drop);
      const longest = Math.max(0, ...found.map(({ box }) => Math.max(box[2] - box[0], box[3] - box[1])));
      const slivers = found.filter((c) => c.cells < 6).length;
      score += (found.length - slivers < 2 ? 60 : 0) + Math.max(0, longest - 26) * 1.6 + slivers * 9 + Math.max(0, found.length - 4) * 6 + Math.abs(share - 0.5) * 30;
    }
    if (score < best.score) best = { spacing, score };
  }
  return { spacing: Math.max(-100, best.spacing), drop };
}
