/** Seeded randomness: sfc32, with its state stored in `world.rng`. */
import type { Rng, World } from './types';

const TWO_32 = 0x1_0000_0000;

/** 32-bit finaliser (MurmurHash3 fmix32): spreads every input bit over the output. */
function mix32(x: number): number {
  let h = x >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Advances the state in place and returns an unsigned 32-bit integer. */
function next32(s: Rng): number {
  const out = (s.a + s.b + s.d) >>> 0;
  s.d = (s.d + 1) >>> 0;
  s.a = (s.b ^ (s.b >>> 9)) >>> 0;
  s.b = (s.c + (s.c << 3)) >>> 0;
  s.c = (((s.c << 21) | (s.c >>> 11)) + out) >>> 0;
  return out;
}

export function seedRng(seed: number): Rng {
  const word = (i: number) => mix32((seed >>> 0) + Math.imul(i, 0x9e3779b9));
  const s: Rng = { a: word(1), b: word(2), c: word(3), d: word(4) };
  // Discard the first outputs, which are still close to the seed.
  for (let i = 0; i < 12; i++) next32(s);
  return s;
}

/** Uniform in [0,1). */
export function rand(w: World): number {
  return next32(w.rng) / TWO_32;
}

/** Uniform integer between lo and hi, both included. */
export function randInt(w: World, lo: number, hi: number): number {
  if (lo > hi) throw new RangeError(`randInt: empty range ${lo}..${hi}`);
  return lo + Math.floor(rand(w) * (hi - lo + 1));
}

/** Up to `n` different items of the list, each as likely as any other; one draw for each. */
export function drawDistinct<T>(w: World, items: readonly T[], n: number): T[] {
  // The places swapped so far of a shuffle that is never carried out in full.
  const moved = new Map<number, number>();
  const drawn: T[] = [];
  for (let i = 0; i < Math.min(n, items.length); i++) {
    const j = randInt(w, i, items.length - 1);
    drawn.push(items[moved.get(j) ?? j]!);
    moved.set(j, moved.get(i) ?? i);
  }
  return drawn;
}

/** Normal distribution (Box-Muller). Always consumes two draws. */
export function randNormal(w: World, mean: number, sd: number): number {
  const u = 1 - rand(w); // (0,1], so the logarithm is finite
  const v = rand(w);
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** True with probability p. */
export function chance(w: World, p: number): boolean {
  return rand(w) < p;
}

export function pick<T>(w: World, xs: readonly T[]): T {
  if (xs.length === 0) throw new RangeError('pick: empty array');
  return xs[randInt(w, 0, xs.length - 1)] as T;
}

/** Only a workspace for `hash01`, which overwrites it before reading it. */
const scratch = new DataView(new ArrayBuffer(8));

function absorb(h: number, part: number): number {
  // Explicit byte order, so the result is the same on every machine.
  scratch.setFloat64(0, part + 0, true); // turns -0 into 0
  return mix32(mix32(h ^ scratch.getUint32(0, true)) ^ scratch.getUint32(4, true));
}

/** Stateless hash of a list of numbers to [0,1). Never touches `world.rng`. */
export function hash01(...parts: number[]): number {
  let h = mix32(parts.length);
  for (let i = 0; i < parts.length; i++) h = absorb(h, parts[i]!);
  return h / TWO_32;
}

/** Same as `hash01(...first, last)` for many values of `last`, faster. */
export function hashWithLast(...first: number[]): (last: number) => number {
  const h = first.reduce(absorb, mix32(first.length + 1));
  return (last) => absorb(h, last) / TWO_32;
}
