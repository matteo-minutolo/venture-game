import { describe, expect, it } from 'vitest';
import { chance, hash01, hashWithLast, pick, rand, randInt, randNormal, seedRng } from '../../src/engine/rng';
import type { World } from '../../src/engine/types';
import { mkWorld } from './helpers';

const draw = (w: World, n: number) => Array.from({ length: n }, () => rand(w));

describe('rng', () => {
  it('rng is reproducible and serialisable', () => {
    const a = mkWorld(42), b = mkWorld(42);
    const xs = draw(a, 100);
    const mid = JSON.parse(JSON.stringify(b)); // survives a save
    expect(draw(mid, 100)).toEqual(xs);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it('resumes from a save taken mid-sequence', () => {
    const w = mkWorld(42);
    draw(w, 37);
    const saved: World = JSON.parse(JSON.stringify(w));
    expect(draw(saved, 20)).toEqual(draw(w, 20));
  });

  it('keeps plain unsigned 32-bit state', () => {
    const w = mkWorld(-7);
    draw(w, 1000);
    for (const v of Object.values(w.rng)) {
      expect(Number.isInteger(v) && v >= 0 && v <= 0xffffffff).toBe(true);
    }
  });

  it('different seeds give different sequences', () => {
    expect(seedRng(1)).not.toEqual(seedRng(2));
    expect(draw(mkWorld(1), 10)).not.toEqual(draw(mkWorld(2), 10));
  });

  it('randInt covers both ends and nothing outside', () => {
    const w = mkWorld(3);
    const seen = new Set(Array.from({ length: 500 }, () => randInt(w, -2, 2)));
    expect([...seen].sort((x, y) => x - y)).toEqual([-2, -1, 0, 1, 2]);
    expect(randInt(w, 5, 5)).toBe(5);
    expect(() => randInt(w, 2, 1)).toThrow();
  });

  it('randNormal is deterministic with the requested mean and spread', () => {
    const a = mkWorld(4), b = mkWorld(4);
    const xs = Array.from({ length: 20_000 }, () => randNormal(a, 10, 2));
    expect(Array.from({ length: 20_000 }, () => randNormal(b, 10, 2))).toEqual(xs);
    const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length);
    expect(xs.every(Number.isFinite)).toBe(true);
    expect(mean).toBeCloseTo(10, 1);
    expect(sd).toBeCloseTo(2, 1);
  });

  it('chance respects 0 and 1', () => {
    const w = mkWorld(5);
    for (let i = 0; i < 100; i++) {
      expect(chance(w, 0)).toBe(false);
      expect(chance(w, 1)).toBe(true);
    }
  });

  it('pick returns every element and rejects an empty array', () => {
    const w = mkWorld(6);
    const seen = new Set(Array.from({ length: 200 }, () => pick(w, ['a', 'b', 'c'])));
    expect(seen.size).toBe(3);
    expect(() => pick(w, [])).toThrow();
  });

  it('hash01 is stateless, order-sensitive and in [0,1)', () => {
    expect(hash01(42, 10, 11, 0, 3)).toBe(hash01(42, 10, 11, 0, 3));
    expect(hash01(1, 2)).not.toBe(hash01(2, 1));
    expect(hash01(1)).not.toBe(hash01(1, 0));
    const xs = Array.from({ length: 10_000 }, (_, i) => hash01(42, i));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(xs.reduce((s, x) => s + x, 0) / xs.length).toBeCloseTo(0.5, 1);
    expect(new Set(xs).size).toBeGreaterThan(9_990);
  });

  it('hash01 treats -0 and 0 as the same number', () => {
    expect(hash01(-0)).toBe(hash01(0));
    expect(hash01(1, -0, 3)).toBe(hash01(1, 0, 3));
  });

  it('hashWithLast agrees with hash01', () => {
    const f = hashWithLast(42, 1234);
    for (const last of [0, 7, -3, 0.5, 2 ** 40]) expect(f(last)).toBe(hash01(42, 1234, last));
  });

  // Golden vectors: saved games depend on these exact outputs. A failure here
  // means the algorithm changed and old saves would replay differently.
  it('rand keeps its exact sequence for seed 42', () => {
    expect(draw(mkWorld(42), 5)).toEqual([
      0.23955312534235418, 0.5859209857881069, 0.09323416277766228,
      0.19866962218657136, 0.44710162095725536,
    ]);
  });

  it('hash01 keeps its exact output', () => {
    expect(hash01(1, 2, 3)).toBe(0.9972435589879751);
  });
});
