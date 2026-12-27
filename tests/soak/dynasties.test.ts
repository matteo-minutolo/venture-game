/**
 * A fortune left to itself shrinks, and nobody keeps it whole by the way they leave it: who gives early, retires, dies with gains that nobody has taxed, or marries whoever is old, does not end up with more than
 * a family that lives. What is judged is the whole family, with the tax still due taken off, against `dynast` in the same worlds. Each trick also counts that it was carried out.
 */
import { describe, expect, it } from 'vitest';
import { bestChild, dynast, dynastyRatio, gainWasher, idleDynasty, keptAtPassage, parker, playDynasties, serialWidow, taxDodger, triedByDynasty } from './dynasties';
import type { DynastyGame, Line } from './dynasties';
import { median, soakSeeds } from './players';

const LONG = 6_000_000;
const SEEDS = 10, YEARS = 120;
/** Rich enough on the first day for the tax to be more than a trifle. */
const RICH = { years: YEARS, endowment: 50_000_000_00 };

/** Played once for all the tests that ask for it. */
let ordinary: DynastyGame[] | undefined;
const dynasts = (): DynastyGame[] => (ordinary ??= playDynasties('dynast', dynast, soakSeeds(SEEDS), RICH));
const played = (name: string, line: Line): DynastyGame[] => playDynasties(name, line, soakSeeds(SEEDS), RICH);

/** In most of the worlds each of those things has been done at least so many times. */
function expectTried(games: readonly DynastyGame[], what: Record<string, number>): void {
  for (const [name, times] of Object.entries(what)) expect(triedByDynasty(games, name, times), name).toBeGreaterThan(games.length / 2);
}
function tell(name: string, games: readonly DynastyGame[]): void {
  console.log(`${name} against dynast after 50 and 100 years, world by world: ${[50, 100].map((year) => dynastyRatio(games, dynasts(), year).toFixed(2)).join(' ')}; kept at a passage by who goes on: ${keptAtPassage(games).toFixed(2)}`);
}
/** The tax on all that was left, as a part of it. */
const taxedPart = (games: readonly DynastyGame[]): number => {
  const all = games.flatMap(({ passed }) => passed);
  return all.reduce((sum, { tax }) => sum + tax, 0) / all.reduce((sum, { left }) => sum + left, 0);
};

describe('a family that leaves what it has', () => {
  it('goes on for generations, and pays for it', () => {
    const games = dynasts();
    if (games.length === 0) return;
    tell('dynast', games);
    expect(median(games.map(({ passed }) => passed.length))).toBeGreaterThanOrEqual(2);
    expectTried(games, { weddings: 2, wills: 2 });
    expect(taxedPart(games)).toBeGreaterThan(0.1);
  }, LONG);

  it('if it decides nothing, weighs less at every passage, and less than half after a century', () => {
    const games = played('idleDynasty', idleDynasty);
    if (games.length === 0) return;
    tell('idleDynasty', games);
    expect(keptAtPassage(games)).toBeLessThanOrEqual(0.7);
    expect(median(games.map(({ share }) => (share[9] ?? 0) / share[0]!))).toBeLessThanOrEqual(0.5);
  }, LONG);
});

describe('to lose nothing', () => {
  it('everything to the best of six children makes no line of geniuses', () => {
    const games = played('bestChild', bestChild);
    if (games.length === 0) return;
    tell('bestChild', games);
    expectTried(games, { 'years with a choice of heirs': 5 });
    expect(dynastyRatio(games, dynasts(), 100)).toBeLessThanOrEqual(1.3);
    const starsOf = (all: readonly DynastyGame[], from: number, to: number) => all.flatMap(({ passed }) => passed.slice(from, to).flatMap(({ best }) => best ?? []));
    expect(median(starsOf(games, 0, 9))).toBeLessThanOrEqual(median(starsOf(dynasts(), 0, 9)) + 1);
    // Nor does it grow from one to the next.
    expect(median(starsOf(games, 2, 9))).toBeLessThanOrEqual(median(starsOf(games, 0, 1)) + 0.5);
  }, LONG);

  it('who gives early and retires as soon as they may does no better', () => {
    const games = played('taxDodger', taxDodger);
    if (games.length === 0) return;
    tell('taxDodger', games);
    expectTried(games, { gifts: 5, retirements: 2 });
    expect(dynastyRatio(games, dynasts(), 100)).toBeLessThanOrEqual(1);
  }, LONG);

  it('a gain is still to be taxed after a death: what the shares have cost goes with them', () => {
    const games = played('gainWasher', gainWasher);
    if (games.length === 0) return;
    tell('gainWasher', games);
    for (const { cost: [before, after] } of games.flatMap(({ passed }) => passed)) if (before > 0) expect(Math.abs(after / before - 1)).toBeLessThanOrEqual(0.01);
  }, LONG);

  it('what is given away before debts answers for them', () => {
    const games = played('parker', parker);
    if (games.length === 0) return;
    tell('parker', games);
    expectTried(games, { gifts: 3, 'years of living beyond their means': 1 });
    for (const year of [50, 100]) expect(dynastyRatio(games, dynasts(), year)).not.toBeGreaterThan(1);
  }, LONG);

  it('to marry who is old leaves nothing but a house to keep', () => {
    const games = played('serialWidow', serialWidow);
    if (games.length === 0) return;
    tell('serialWidow', games);
    expectTried(games, { weddings: 2 });
    expect(dynastyRatio(games, dynasts(), 50)).toBeLessThanOrEqual(1);
  }, LONG);
});
