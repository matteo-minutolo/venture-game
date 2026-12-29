/**
 * A fortune left to itself shrinks, and nobody keeps it whole by the way they leave it: who gives early, retires, dies with gains that nobody has taxed, or marries whoever is old, does not end up with more than
 * a family that lives. What is judged is the whole family, with the tax still due taken off, against `dynast` in the same worlds. Each trick also counts that it was carried out.
 */
import { describe, expect, it } from 'vitest';
import rawEstate from '../../src/datapacks/fittizio-it/estate.json';
import type { World } from '../../src/engine/types';
import type { Rule } from './board';
import { bestChild, dynast, dynastyRatio, gainWasher, idleDynasty, keptAtPassage, longLife, parker, playDynasties, relay, serialWidow, taxDodger, thenKeeps, toAll, toOne, triedByDynasty, withoutChildren } from './dynasties';
import type { DynastyGame, Line } from './dynasties';
import { alone } from './family';
import { founderInvestor } from './founders';
import { CAREFUL, careful, median, soakSeeds, STRATEGIES } from './players';

const LONG = 6_000_000;
const SEEDS = 10, YEARS = 100;
/** Rich enough on the first day for the tax to be more than a trifle. */
const RICH = { years: YEARS, endowment: 50_000_000_00, adjust: amongOrdinaryPeople };
/**
 * What is measured here is what it costs to die and what is left by it, with all that the family has together. Since there are great families one child in three marries into one, and those they have married were counted with
 * the rest: a family that did nothing had a hundred times the start after a century, and who was played no more than before. What such a wedding brings is measured in houseTricks.test.ts; here nobody has one.
 */
function amongOrdinaryPeople(w: World): void {
  w.pack.params.houses.ways.ours = 0;
}

/** Played once for all the tests that ask for it. */
let ordinary: DynastyGame[] | undefined;
const dynasts = (): DynastyGame[] => (ordinary ??= playDynasties('dynast', dynast, soakSeeds(SEEDS), RICH));
const played = (name: string, line: Line): DynastyGame[] => playDynasties(name, line, soakSeeds(SEEDS), RICH);

/** One long life that goes on buying and never sells, as nobody does who is left something: played once too. */
let keeping: DynastyGame[] | undefined;
const keepers = (): DynastyGame[] => (keeping ??= playDynasties('invests and never sells, one long life', longLife(() => careful({ ...CAREFUL, keeps: true })), soakSeeds(SEEDS), RICH));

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
    // So rich a family pays nearly all of the one rate there is (R271): what each may have untaxed is little beside it.
    expect(taxedPart(games)).toBeGreaterThan(0.8 * rawEstate.tax.rate);
  }, LONG);

  it('if it decides nothing, weighs less at every passage, and after a century less than it would if nobody had died', () => {
    // What of it is for having died, and what for having such shares: the same hands, without a death. All that a test needs is asked for before it may end, or no machine would be given it.
    const games = played('idleDynasty', idleDynasty), long = played('idle, one long life', longLife(STRATEGIES.index));
    if (games.length === 0) return;
    tell('idleDynasty', games);
    const at = (all: readonly DynastyGame[], year: number) => median(all.map(({ share }) => (share[year / 10 - 1] ?? 0) / share[0]!)).toFixed(2);
    for (const year of [30, 50, 70, 100]) console.log(`idle, after ${year} years, against what they had after ten: the family ${at(games, year)}, one long life ${at(long, year)}`);
    expect(keptAtPassage(games)).toBeLessThanOrEqual(0.7);
    // Not against what they had at the beginning (R264): shares of the largest companies outgrow the wealth of all, whoever has them. World by world.
    const kept = games.flatMap(({ seed, share }) => {
      const other = long.find((one) => one.seed === seed)?.share[9];
      return other === undefined ? [] : [(share[9] ?? 0) / other];
    });
    console.log(`idle, after a century against who never dies, world by world: ${kept.map((one) => one.toFixed(2)).join(' ')}`);
    // With so light a tax it does not lose weight in the world any more, and it is as it was chosen (R271, R272): what is held is what it comes to, 0.58 in the first ten worlds.
    expect(median(kept)).toBeLessThanOrEqual(0.6);
  }, LONG);
});

/** Whoever is played always has the same hands: what changes is only that they die. */
describe('three generations against one long life', () => {
  const lives: Record<string, Rule> = { invests: () => careful(), founds: founderInvestor({ done: () => undefined, of: () => undefined }) };
  it.each(Object.keys(lives))('who %s ends with less for dying, whoever has it', (name) => {
    const begins = { years: YEARS, endowment: name === 'founds' ? 5_000_000_00 : 50_000_000_00, adjust: amongOrdinaryPeople };
    const [long, one] = ([['one long life', longLife], ['all to one', toOne]] as const).map(([how, line]) => playDynasties(`${name}, ${how}`, line(lives[name]!), soakSeeds(SEEDS), begins)) as [DynastyGame[], DynastyGame[]];
    // Who invests and leaves it to all alike is `dynast`.
    const many = name === 'invests' ? dynasts() : playDynasties(`${name}, to all alike`, toAll(lives[name]!), soakSeeds(SEEDS), begins);
    // A new head at sixty, each time that there is one: with new luck to found with, and a name.
    const sooner = playDynasties(`${name}, a new head as soon as may be`, relay(alone(lives[name]!)), soakSeeds(SEEDS), begins);
    // What relatives are left they keep: so does this one, and never dies.
    const kept = name === 'invests' ? keepers() : playDynasties(`${name}, then keeps, one long life`, longLife(thenKeeps(lives[name]!)), soakSeeds(SEEDS), begins);
    if (long.length === 0) return;
    const against = (some: readonly DynastyGame[], what: 'net' | 'mine', year: number): string => {
      const all = some.flatMap((g) => {
        const at = year / 10 - 1, other = long.find(({ seed }) => seed === g.seed)?.net[at];
        return other === undefined || other <= 0 || g[what][at] === undefined ? [] : [g[what][at] / other];
      });
      return all.length === 0 ? '-' : `${median(all).toFixed(2)} (${Math.min(...all).toFixed(2)}-${Math.max(...all).toFixed(2)}, ${all.length})`;
    };
    for (const year of [40, 70, 100]) {
      console.log(`${name}, after ${year} years, against one long life, median (least-most, worlds): all to one, who is played ${against(one, 'mine', year)}, the family ${against(one, 'net', year)}; to all alike, who is played ${against(many, 'mine', year)}, the family ${against(many, 'net', year)}`);
    }
    expectTried(sooner, { retirements: 2 });
    for (const year of [50, 100]) console.log(`${name}, a new head as soon as may be, after ${year} years, the family against all to one: ${dynastyRatio(sooner, one, year).toFixed(2)}, against one life that keeps what it has: ${dynastyRatio(sooner, kept, year).toFixed(2)}`);
    // Relatives keep what they have been left, and each new founder has new luck: together they may come to more than one alone (R272), but it is not theirs who is played.
    const mine = median(sooner.flatMap(({ seed, mine: had }) => { const other = kept.find((one) => one.seed === seed)?.mine[9]; return other === undefined || had[9] === undefined ? [] : [had[9] / other]; }));
    console.log(`${name}, a new head as soon as may be, after 100 years, who is played against one life that keeps what it has: ${mine.toFixed(2)}`);
    expect(mine).toBeLessThan(1);
    if (name === 'invests') expect(dynastyRatio(sooner, kept, 100)).toBeLessThanOrEqual(1.1);
    expect(Number.parseFloat(against(one, 'mine', 100))).toBeLessThan(1);
    expect(Number.parseFloat(against(many, 'mine', 100))).toBeLessThan(1);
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
    // In a century there are two passages in most worlds, and seldom a third.
    expect(median(starsOf(games, 1, 9))).toBeLessThanOrEqual(median(starsOf(games, 0, 1)) + 0.5);
  }, LONG);

  it('who gives early and retires as soon as they may does no better', () => {
    const games = played('taxDodger', taxDodger), kept = keepers();
    if (games.length === 0) return;
    tell('taxDodger', games);
    console.log(`taxDodger against one long life that keeps what it has, after 50 and 100 years: ${[50, 100].map((year) => dynastyRatio(games, kept, year).toFixed(2)).join(' ')}`);
    expectTried(games, { gifts: 5, retirements: 2 });
    expect(dynastyRatio(games, kept, 100)).toBeLessThanOrEqual(1);
    // And pays no less of what it leaves.
    expect(taxedPart(games)).toBeGreaterThanOrEqual(0.8 * taxedPart(dynasts()));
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
    // Where all of them have lost the game by then there is nothing to compare.
    for (const one of [50, 100].map((year) => dynastyRatio(games, dynasts(), year))) if (Number.isFinite(one)) expect(one).toBeLessThanOrEqual(1);
  }, LONG);

  it('to marry who is old leaves nothing but a house to keep', () => {
    // Against the same life with one wedding, and no children either: who has children gives them work in their own companies, which costs a fourth of what there is by the fortieth year (R272).
    const games = played('serialWidow', serialWidow), once = played('marries once, without children', withoutChildren);
    if (games.length === 0) return;
    tell('serialWidow', games);
    expectTried(games, { weddings: 2 });
    // By then several of those they married have died, and nobody who was played: what comes after goes by the luck of whoever goes on, and is only told.
    const against = dynastyRatio(games, once, 40);
    console.log(`serialWidow against who marries once and has no children either, after 40 and 50 years: ${against.toFixed(2)} ${dynastyRatio(games, once, 50).toFixed(2)}`);
    expect(against).toBeLessThanOrEqual(1.1);
  }, LONG);
});
