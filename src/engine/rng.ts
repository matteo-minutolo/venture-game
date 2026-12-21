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

/** Stateless hash of a list of numbers to [0,1). Never touches `world.rng`. */
export function hash01(...parts: number[]): number {
  const view = new DataView(new ArrayBuffer(8));
  let h = mix32(parts.length);
  for (const part of parts) {
    // Explicit byte order, so the result is the same on every machine.
    view.setFloat64(0, part + 0, true); // turns -0 into 0
    h = mix32(h ^ view.getUint32(0, true));
    h = mix32(h ^ view.getUint32(4, true));
  }
  return h / TWO_32;
}
