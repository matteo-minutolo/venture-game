/**
 * The great families in worlds of the size that is played, with nobody who plays: whether they come and go, how many ties they have, what part of all there is belongs to the richest, and how often a tie could have
 * counted in a vote. The bounds are those of the plan of 4D, written before these were played; each is judged on the middle of the worlds, for one alone says little.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addPlayer, advanceDay, checkInvariants, createWorld, loadDataPack, netWorth } from '../../src/engine';
import { ymd } from '../../src/engine/calendar';
import { houseOf, membersOf, playedHouse } from '../../src/engine/houses';
import { tieBetween } from '../../src/engine/houseTies';
import { HOUSE_NEWS } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { game } from './games';
import { weightOf } from './houseWeight';
import { DAYS_PER_YEAR, median, soakSeeds } from './players';

const LONG = 6_000_000;
const WORLDS = 10, YEARS = 200, READ = 100;
/** Three generations. */
const GENERATIONS = 90;

interface Decade { families: number; first: number; alliances: number; feuds: number; onePercent: number; theirs: number; weight: number; rose: number; fell: number }
interface GreatWorld {
  decades: Decade[];
  /** Of the first of them, which part of the wealth of all each had: on the first day, after sixty years, and after three generations; of who is no great family any more, zero. */
  parts: [first: number, sixty: number, generations: number][];
  /** Votes given by somebody, and those of them between two families with a tie: the most that ties can have tipped. */
  votes: number;
  tied: number;
}

const housesOf = (w: World): Id[] => Object.keys(w.houses).map(Number);

function live(seed: number): GreatWorld {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed });
  const seen: GreatWorld = { decades: [], parts: [], votes: 0, tied: 0 }, read = new Set<Id>();
  const worthOfAll = () => Object.values(w.persons).filter(({ deathDay }) => deathDay === null).map(({ id }) => Math.max(0, netWorth(w, id))).sort((a, b) => b - a);
  const partsOf = (ids: readonly Id[]) => {
    const all = worthOfAll().reduce((sum, one) => sum + one, 0);
    return ids.map((id) => (w.houses[id] === undefined ? 0 : membersOf(w, id).reduce((sum, one) => sum + Math.max(0, netWorth(w, one)), 0) / all));
  };
  const first = housesOf(w), known: number[][] = [partsOf(first)];
  let [before, rose, fell] = [new Set(first), 0, 0];
  for (let year = 1, day = 0; year <= YEARS; year++) {
    for (const last = Math.round(year * DAYS_PER_YEAR); day < last; day++) {
      advanceDay(w);
      if (day % 30 !== 0) continue;
      for (const id of w.motionIds) {
        const m = w.motions[id]!;
        if (m.status === 'open' || read.has(id)) continue;
        read.add(id);
        const { proposerId } = m, to = proposerId === null || w.persons[proposerId] === undefined ? null : houseOf(w, proposerId);
        for (const voter of Object.keys(m.votes).map(Number)) {
          seen.votes++;
          const from = to === null || w.persons[voter] === undefined ? null : houseOf(w, voter);
          if (from !== null && to !== null && from !== to && tieBetween(w, from, to) !== null) seen.tied++;
        }
      }
    }
    const now = new Set(housesOf(w));
    rose += [...now].filter((id) => !before.has(id)).length;
    fell += [...before].filter((id) => !now.has(id)).length;
    before = now;
    if (year === 60 || year === GENERATIONS) known.push(partsOf(first));
    if (year % 10 !== 0) continue;
    expect(checkInvariants(w), `year ${year}`).toEqual([]);
    const worth = worthOfAll(), all = worth.reduce((sum, one) => sum + one, 0);
    seen.decades.push({
      families: now.size, first: first.filter((id) => now.has(id)).length, rose, fell,
      alliances: w.houseTies.filter(({ kind }) => kind === 'alliance').length, feuds: w.houseTies.filter(({ kind }) => kind === 'feud').length,
      onePercent: worth.slice(0, Math.ceil(worth.length / 100)).reduce((sum, one) => sum + one, 0) / all,
      theirs: partsOf([...now]).reduce((sum, one) => sum + one, 0),
      weight: weightOf(w),
    });
    [rose, fell] = [0, 0];
  }
  seen.parts = first.map((_, i) => [known[0]![i]!, known[1]![i]!, known[2]![i]!]);
  return seen;
}

describe('the great families of a world', () => {
  it('come and go, are allied and at feud now and then, and hold less of all there is as the centuries pass', () => {
    const worlds = soakSeeds(WORLDS).flatMap((seed) => game(`great families, ${YEARS} years, seed ${seed}`, () => live(seed)) ?? []);
    if (worlds.length === 0) return;
    const at = (what: keyof Decade, year: number) => worlds.map(({ decades }) => decades[year / 10 - 1]![what]);
    const mean = (all: readonly number[]) => all.reduce((sum, one) => sum + one, 0) / all.length;
    const over = (what: keyof Decade) => worlds.map(({ decades }) => mean(decades.map((one) => one[what])));
    for (const what of ['families', 'first', 'alliances', 'feuds', 'rose', 'fell'] as const) console.log(`${what}, world by world, every ten years: ${worlds.map(({ decades }) => decades.map((one) => one[what]).join(',')).join(' ')}`);
    for (const what of ['onePercent', 'theirs'] as const) console.log(`${what === 'theirs' ? 'part of all there is that is of the great families' : 'part of the richest one in a hundred'}, after 10, 50, 100, 150, 200 years: ${[10, 50, 100, 150, 200].map((year) => `${(100 * median(at(what, year))).toFixed(1)}% (${at(what, year).map((x) => (100 * x).toFixed(0)).join(' ')})`).join('; ')}`);
    const shrunk = (after: 1 | 2) => worlds.map(({ parts }) => parts.filter((one) => one[after] <= one[0] / 2).length / parts.length);
    const fallen = worlds.map(({ decades }) => decades.slice(0, 4).reduce((sum, { fell }) => sum + fell, 0));
    console.log(`fallen in forty years, world by world: ${fallen.join(' ')}, in the middle ${median(fallen)}; of the first, left after 100 and 200 years, on average ${[100, 200].map((year) => mean(at('first', year)).toFixed(1)).join(' and ')}`);
    console.log(`of the first, gone or with half the part they had: after 60 years ${shrunk(1).map((x) => x.toFixed(2)).join(' ')}; after ${GENERATIONS} ${shrunk(2).map((x) => x.toFixed(2)).join(' ')}`);
    console.log(`votes between families with a tie: ${worlds.map(({ votes, tied }) => `${tied} of ${votes}`).join(', ')}`);
    console.log(`alliances ${over('alliances').map((x) => x.toFixed(1)).join(' ')}; feuds ${over('feuds').map((x) => x.toFixed(1)).join(' ')}, on average over the years, world by world`);
    console.log(`their part of the save, at its most, world by world: ${worlds.map(({ decades }) => `${(100 * Math.max(...decades.map(({ weight }) => weight))).toFixed(2)}%`).join(' ')}`);
    // The limit is that of Task 24; it was asked of a world of a third of this size, where the same families weigh more (R287).
    expect(Math.max(...worlds.flatMap(({ decades }) => decades.map(({ weight }) => weight)))).toBeLessThan(0.008);
    expect(median(shrunk(1))).toBeGreaterThanOrEqual(0.5);
    expect(median(shrunk(2))).toBeGreaterThan(0.5);
    expect(median(over('alliances'))).toBeGreaterThanOrEqual(2);
    expect(median(over('alliances'))).toBeLessThanOrEqual(6);
    expect(median(over('feuds'))).toBeGreaterThanOrEqual(1);
    expect(median(over('feuds'))).toBeLessThanOrEqual(4);
    expect(Math.max(...worlds.map(({ votes, tied }) => tied / votes))).toBeLessThan(1 / 20);
    // "Steady after": in the second century the richest do not come to have more and more.
    expect(median(at('onePercent', 200)) - median(at('onePercent', 100))).toBeLessThanOrEqual(0.03);
  }, LONG);

  it('are told in a few lines a year to who plays, for a century', () => {
    const worlds = soakSeeds(WORLDS / 2).flatMap((seed) => game(`news of the great families, ${READ} years, seed ${seed}`, () => {
      const w = createWorld(loadDataPack(rawFittizioIt), { seed }), byYear = new Map<number, number>(), withRises = new Map<number, number>(), kinds: Record<string, number> = {};
      addPlayer(w, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 25, start: 'large' });
      let ours = 0;
      for (let day = 0; day < READ * DAYS_PER_YEAR; day++) {
        advanceDay(w);
        const mine = playedHouse(w);
        for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
          const { kind, concernsPlayer, data } = w.news[i]!;
          if (!(HOUSE_NEWS as readonly string[]).includes(kind)) continue;
          if (concernsPlayer || data.houseId === mine || data.withId === mine) { ours++; continue; }
          kinds[kind] = (kinds[kind] ?? 0) + 1;
          withRises.set(ymd(w.day).y, (withRises.get(ymd(w.day).y) ?? 0) + 1);
          // Who rises and who falls is always told, and is not of the six a year (R288).
          if (kind === 'houseRose' || kind === 'houseFell') continue;
          byYear.set(ymd(w.day).y, (byYear.get(ymd(w.day).y) ?? 0) + 1);
        }
      }
      return { fullest: Math.max(0, ...withRises.values()), most: Math.max(0, ...byYear.values()), all: [...byYear.values()].reduce((sum, one) => sum + one, 0), ours, kinds };
    }) ?? []);
    if (worlds.length === 0) return;
    console.log(`lines about others in ${READ} years beside who rises and who falls, the fullest year, the fullest with those too, about theirs: ${worlds.map(({ all, most, fullest, ours }) => `${all}/${most}/${fullest}/${ours}`).join(' ')}; of what: ${worlds.map(({ kinds }) => JSON.stringify(kinds)).join(' ')}`);
    expect(Math.max(...worlds.map(({ most }) => most))).toBeLessThanOrEqual(6);
    expect(Math.min(...worlds.map(({ all }) => all))).toBeGreaterThan(READ / 4);
  }, LONG);
});
