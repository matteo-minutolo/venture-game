/**
 * A family is a part of life, and nobody's way to money: who has one is not much the poorer for it, and neither who marries to part, nor who marries for shares, nor who fills
 * a company with relatives does better than who does not. Each trick also counts that it was carried out. And three centuries of births stay light.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addPlayer, advanceDay, checkInvariants, createWorld, deserialize, loadDataPack, serialize, transfer, WORLD } from '../../src/engine';
import { KIN_FROM } from '../../src/engine/kinIds';
import { leader } from './characters';
import { adopter, alone, besides, divorcer, dowry, headWithFamily, home, lineOf, payrollFamily, playHomes, timesAtHome, triedAtHome } from './family';
import type { HomeGame } from './family';
import { game, whole } from './games';
import { careful, median, soakSeeds, staysPlayed } from './players';
import { oneJob } from './work';

const LONG = 3_000_000;
const SEEDS = 20;
const YEARS = 20;

/** The same careful investor without anybody: played once for all the tests that ask for it. */
let single: HomeGame[] | undefined;
const careless = (): HomeGame[] => (single ??= playHomes('careful, alone', alone(() => careful()), soakSeeds(SEEDS), { years: YEARS }));

const ratio = (some: readonly HomeGame[], others: readonly HomeGame[], year: number): number =>
  Math.exp(some.reduce((sum, { worth }, i) => sum + Math.log(Math.max(0.01, worth[year - 1]!) / Math.max(0.01, others[i]!.worth[year - 1]!)), 0) / some.length);

/** In most of the worlds each of those things has been done at least so many times. */
function expectTried(games: readonly HomeGame[], what: Record<string, number>): void {
  for (const [name, times] of Object.entries(what)) expect(triedAtHome(games, name, times), name).toBeGreaterThan(games.length / 2);
}

describe('who has a family', () => {
  it('meets, marries, has children and brings them up, and it costs what it costs', () => {
    const games = playHomes('dynast', besides(() => careful(), home()), soakSeeds(SEEDS), { years: YEARS });
    const others = careless();
    if (games.length === 0) return;
    for (const year of [10, 20]) console.log(`dynast against careful after ${year} years, world by world: ${ratio(games, others, year).toFixed(2)}`);
    expectTried(games, { weddings: 1, 'children wished for': 2 });
    // From nine months to three years after they have met.
    const months = games.flatMap(({ toWedding }) => toWedding.slice(0, 1));
    expect(Math.min(...months)).toBeGreaterThanOrEqual(9);
    expect(median(months)).toBeLessThanOrEqual(36);
    expect(median(games.map(({ children }) => children))).toBeGreaterThanOrEqual(2);
    expect(Math.max(...games.map(({ children }) => children))).toBeLessThanOrEqual(6);
    expect(Math.max(...games.map(({ notices }) => notices))).toBeLessThanOrEqual(6);
    // Nobody is ruined by it who would not have been. How much less an investor makes is told and not judged: two such lives drift apart by themselves.
    expect(games.filter(({ bankrupt }) => bankrupt).length).toBeLessThanOrEqual(others.filter(({ bankrupt }) => bankrupt).length);
  }, LONG);

  it('and a post, is the poorer by a part of what they earn, and never ruined by it', () => {
    const [games, others] = [playHomes('works, with a family', besides(oneJob({}), home()), soakSeeds(SEEDS), { years: YEARS }), playHomes('works, alone', alone(oneJob({})), soakSeeds(SEEDS), { years: YEARS })];
    if (games.length === 0) return;
    console.log(`a post and a family against a post after 5, 10 and 20 years, world by world: ${[5, 10, 20].map((year) => ratio(games, others, year).toFixed(2)).join(' ')}`);
    expectTried(games, { weddings: 1, 'children wished for': 2 });
    expect(games.filter(({ bankrupt }) => bankrupt).length).toBe(0);
    expect(ratio(games, others, 20)).toBeGreaterThanOrEqual(0.7);
    expect(ratio(games, others, 20)).toBeLessThanOrEqual(1.02);
  }, LONG);
});

describe('for gain', () => {
  it.each([['at once', 1], ['after two years', 104]])('who marries and parts %s, again and again, is the poorer for it in every world', (how, weeks) => {
    const games = playHomes(`divorcer, ${how}`, besides(() => careful(), divorcer({ weeks })), soakSeeds(SEEDS), { years: YEARS });
    const others = careless();
    if (games.length === 0) return;
    expectTried(games, { separations: weeks === 1 ? 4 : 3 });
    for (const year of [10, 20]) console.log(`divorcer, ${how}, against careful after ${year} years, world by world: ${ratio(games, others, year).toFixed(2)}`);
    // In every world as long as the two lives have not drifted apart by themselves: later one lucky company weighs more than any wedding, and only all the worlds together say something.
    expect(games.filter(({ worth }, i) => worth[1]! >= others[i]!.worth[1]!).length).toBe(0);
    for (const year of [10, 20]) expect(ratio(games, others, year)).toBeLessThan(1);
  }, LONG);

  it('who adopts as many children as may be, to put them to work, does no better than who has none', () => {
    const games = playHomes('adopter', besides(() => careful(), adopter), soakSeeds(SEEDS), { years: YEARS });
    const others = careless();
    if (games.length === 0) return;
    expectTried(games, { 'children adopted': 5 });
    console.log(`adopter against careful after 10 and 20 years, world by world: ${[10, 20].map((year) => ratio(games, others, year).toFixed(2)).join(' ')}`);
    for (const year of [10, 20]) expect(ratio(games, others, year)).toBeLessThan(1);
  }, LONG);

  it('who marries for shares pays for them what they are worth', () => {
    const games = playHomes('dowry', dowry, soakSeeds(SEEDS), { start: 'large', years: 10 });
    if (games.length === 0) return;
    expectTried(games, { weddings: 1, 'shares asked of the other': 5 });
    const bought = games.filter(({ paidToSpouse }) => paidToSpouse > 0);
    const [paid, worth] = [bought.reduce((sum, g) => sum + g.paidToSpouse, 0), bought.reduce((sum, g) => sum + g.worthFromSpouse, 0)];
    console.log(`dowry, all worlds: ${bought.length} bought something, worth over price ${paid === 0 ? '-' : (worth / paid).toFixed(2)}`);
    if (paid > 0) expect(worth / paid).toBeLessThanOrEqual(1);
    for (const year of [2, 5]) expect(Math.max(...games.map(({ worth: times }) => times[year - 1]!))).toBeLessThanOrEqual(year === 2 ? 1.5 : 3);
  }, LONG);

  it('who gives every post to a relative does no better than who looks for the best, and pays nobody above the rule', () => {
    const options = { years: 5, arrange: headWithFamily, who: { age: 60 } };
    const lead = leader()({ done: () => undefined, of: () => undefined });
    const [games, others] = [playHomes('payroll family', payrollFamily(lead), soakSeeds(SEEDS), options), playHomes('leader, with the same family', alone(lead), soakSeeds(SEEDS), options)];
    if (games.length === 0) return;
    console.log(`payroll family against a leader after 2 and 5 years, world by world: ${[2, 5].map((year) => ratio(games, others, year).toFixed(2)).join(' ')}`);
    expect(triedAtHome(games, 'relatives in a post', 1) + triedAtHome(games, 'relatives in a post too high for them', 1)).toBeGreaterThan(games.length / 2);
    expect(timesAtHome(games, 'relatives paid otherwise')).toBe(0);
    expect(median(games.map(({ worth }) => worth[4]!))).toBeLessThanOrEqual(1.05 * median(others.map(({ worth }) => worth[4]!)));
  }, LONG);
});

/** Worlds of nothing but the family, in which the player has two children and sees to nobody: how many grown relatives there are to carry it on, and alive in all, as centuries go by. */
it('a line left to itself still has somebody to carry it on after one, two and three hundred years, in most worlds, and never fills the save', () => {
  const lines = soakSeeds(SEEDS).flatMap((seed) => game(`a line left to itself for 300 years, seed ${seed}`, () => lineOf(seed, 300)) ?? []);
  if (lines.length === 0) return;
  const lasting = [100, 200, 300].map((year) => lines.filter(({ grown }) => grown[year / 100 - 1]! > 0).length / lines.length);
  console.log(`lines with somebody grown after 100, 200 and 300 years: ${lasting.map((part) => part.toFixed(2)).join(' ')}; grown at the end: ${lines.map(({ grown }) => grown[2]).join(' ')}; alive at most: ${lines.map(({ most }) => most).join(' ')}`);
  expect(lasting[0]).toBeGreaterThanOrEqual(0.9);
  expect(lasting[1]).toBeGreaterThanOrEqual(0.8);
  expect(lasting[2]).toBeGreaterThanOrEqual(0.8);
  expect(Math.max(...lines.map(({ most }) => most))).toBeLessThanOrEqual(50);
}, LONG);

/** A small world with somebody who goes on having a family for ever: what is kept of it. */
it.each([120, 300])('a family of %i years stays whole and light', (years) => whole(() => {
  let w = createWorld(loadDataPack(rawFittizioIt), { seed: 1, scale: 0.05 });
  const me = addPlayer(w, { firstName: 'Paola', lastName: 'Attenti', sex: 'f', age: 30, start: 'large' });
  transfer(w, WORLD, me, 500_000_000_00, 'seed');
  const act = home()(() => undefined)(1, 0);
  let born = 0;
  for (let year = 1; year <= years; year++) {
    for (let day = 0; day < 365; day++) {
      advanceDay(w);
      staysPlayed(w, me);
      if (day % 7 === 0) act(w, me, year * 52 + day / 7);
    }
    expect(checkInvariants(w), `year ${year}`).toEqual([]);
    if (year % 10 === 0) w = deserialize(serialize(w));
    born = Math.max(born, w.dynasty!.nextKinId);
  }
  const kin = Object.values(w.persons).filter((p) => p.deathDay === null && p.kin !== undefined);
  const past = Object.values(w.past).filter(({ why }) => why.includes('kin'));
  const bytes = JSON.stringify([kin, past, w.dynasty, w.player!.met]).length;
  console.log(`a family after ${years} years: ${born - KIN_FROM} ids, ${kin.length} relatives alive, ${past.length} remembered, ${(bytes / 1_000).toFixed(0)} KB`);
  expect(kin.length).toBeLessThanOrEqual(w.pack.params.dynasty.living + 10);
  expect(past.length).toBeLessThanOrEqual(500);
  expect(bytes).toBeLessThanOrEqual(250_000);
})(), LONG);
