/**
 * The world with the public life of the others in it, against the very same world without: it sells as much and grows as fast. And with every third person and company under a real name, for thirty years, of these nothing is ever told: neither
 * a criticism, nor a prize, nor a contract, nor a line of what they are like.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addPlayer, advanceDay, advanceDays, checkInvariants, createWorld, loadDataPack, personView } from '../../src/engine';
import type { Id, World } from '../../src/engine';
import { facesOf } from '../../src/engine/faces';
import { yearOfGrowth } from '../../src/engine/financials';
import { popularityStars, publicSalesM } from '../../src/engine/publicLife';
import { annualRevenue } from '../../src/engine/valuation';
import { leader } from './characters';
import { headOfThreeShops } from './foundlife';
import { game, whole } from './games';
import { median, soakSeeds, staysPlayed } from './players';
import { besides, followedBy, open, paysFaces } from './publicPlay';
import { shown, treatsBadly } from './talkPlay';

const LONG = 3_000_000;
const WORLDS = 20, YEARS = 30, EVERY = 10;
/** So much may the middle world part from itself, beyond what chance does. */
const STEADY = 0.05;

interface Seen { sales: number[]; companies: number[]; adds: number[]; told: Record<string, number> }
/** `told`: whether anything is told of the others; popularity and its customers are there in both. */
function live(seed: number, isTold: boolean): Seen {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed }), seen: Seen = { sales: [], companies: [], adds: [], told: {} };
  open(w);
  if (!isTold) w.pack.params.publicLife.news.aYear = 0;
  for (let year = 1; year <= YEARS; year++) {
    advanceDays(w, 365);
    for (const { day, kind, data } of w.news) if (day > w.day - 365 && (kind === 'publicTalk' || kind === 'publicPrize' || kind === 'faceSigned')) { const what = kind === 'publicTalk' ? `said: ${String(data.fact)}` : kind; seen.told[what] = (seen.told[what] ?? 0) + 1; }
    if (year % EVERY !== 0) continue;
    const all = w.companyIds.map((id) => w.companies[id]!).filter((c) => c.revenueM > 0), sales = all.reduce((sum, c) => sum + annualRevenue(c), 0);
    seen.sales.push(sales);
    seen.companies.push(all.length);
    // What those who lend their face add to what the world sells in a year: with them, and as if there were none.
    seen.adds.push(all.filter((c) => facesOf(c).length > 0).reduce((sum, c) => sum + (publicSalesM(w, c) - publicSalesM(w, { ...c, faces: [] })) * yearOfGrowth(w, c) * annualRevenue(c), 0) / sales);
  }
  expect(checkInvariants(w)).toEqual([]);
  return seen;
}

it('sells as much, and has as many companies, with contracts, prizes and criticism of the others as without', () => {
  const play = (isTold: boolean) => soakSeeds(WORLDS).flatMap((seed) => game(`world ${isTold ? 'told of' : 'with nothing told'}, seed ${seed}`, () => live(seed, isTold)) ?? []);
  const [told, others] = [play(true), play(false)];
  if (told.length === 0) return;
  for (const [i, year] of [10, 20, 30].entries()) {
    for (const what of ['sales', 'companies'] as const) {
      const logs = told.map((one, k) => Math.log(one[what][i]! / others[k]![what][i]!)), mean = logs.reduce((sum, x) => sum + x, 0) / logs.length;
      const error = Math.sqrt(logs.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (logs.length - 1) / logs.length);
      console.log(`${what} of the world after ${year} years, with and without: ${Math.exp(mean).toFixed(3)} times (give or take ${error.toFixed(3)}), middle ${Math.exp(median(logs)).toFixed(3)}`);
      expect(Math.abs(mean) - 2 * error, `${what}, year ${year}`).toBeLessThanOrEqual(STEADY);
    }
    const adds = told.map((one) => one.adds[i]!);
    console.log(`what faces add to the sales of the world in year ${year}: ${(100 * median(adds)).toFixed(3)}%, ${(100 * Math.max(...adds)).toFixed(3)}% at most`);
    expect(Math.max(...adds)).toBeLessThanOrEqual(0.002);
  }
  const all: Record<string, number> = {};
  for (const one of told) for (const [what, n] of Object.entries(one.told)) all[what] = (all[what] ?? 0) + n;
  console.log(`told in ${WORLDS} worlds: ${JSON.stringify(all)}`);
}, LONG);

/** Of every third of them that is the name, as if a pack of real names had been loaded. */
function nameThirds(w: World): void {
  const third = (ids: readonly Id[]) => ids.filter((id) => id % 3 === 0 && id !== w.playerId);
  w.identities = {
    packId: 'x', title: 'x', companies: Object.fromEntries(third(w.companyIds).map((id) => [id, { name: w.companies[id]!.name }])), personIds: third(Object.keys(w.persons).map(Number)), familyIds: [], drawnNames: {}, taken: { companies: [], people: [] },
  } as unknown as World['identities'];
}
it.each(soakSeeds(3))('of who, or what, has a real name nothing is told in thirty years, nor what they are like (seed %i)', (seed) => whole(() => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed });
  open(w);
  const me = addPlayer(w, { firstName: 'Paola', lastName: 'Attenti', sex: 'f', age: 30, start: 'large' });
  headOfThreeShops()(w, me);
  followedBy(3_000_000)(w, me);
  nameThirds(w);
  const { personIds, companies } = w.identities!, real = new Set(personIds), life = shown(besides(besides(leader(), paysFaces({ picks: 'best' })), treatsBadly({ every: 26 })))({ done: () => {}, of: () => {} })(seed, 0);
  const about = { mine: 0, others: 0, faces: 0, looked: 0 };
  for (let day = 0; day < 30 * 365 && !w.player!.gameOver; day++) {
    advanceDay(w);
    staysPlayed(w, me);
    if (day % 7 === 0) life(w, me, day / 7);
    for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
      const { kind, personId, companyId, data } = w.news[i]!;
      if (kind === 'faceSigned' && companyId !== null && w.companies[companyId]?.ceoId === me && personId !== null && real.has(personId)) about.faces += 1;
      if (kind !== 'publicTalk' && kind !== 'publicPrize' && !(kind === 'faceSigned' && w.companies[companyId!]?.ceoId !== me && personId !== me)) continue;
      expect(personId !== null && real.has(personId), `${kind} of ${personId}`).toBe(false);
      expect(companyId !== null && companies[companyId] !== undefined, `${kind} in ${companyId}`).toBe(false);
      if (kind === 'publicTalk' && data.who === undefined) {
        about.mine += 1;
        const fact = Object.values(w.player!.lifeCards).find((card) => card.fact !== undefined)?.fact;
        if (fact !== undefined) expect(real.has(fact.aboutId) || companies[fact.aboutId] !== undefined, `${fact.kind} of ${fact.name}`).toBe(false);
      } else about.others += 1;
    }
    if (day % 365 !== 0) continue;
    // Whom they know, and the best known of all: of none of them is it said what they are like.
    const known = personIds.filter((id) => w.persons[id]?.deathDay === null && (w.player!.met[id] !== undefined || popularityStars(w.persons[id]!.repPublic) >= 2));
    for (const id of known) {
      const view = personView(w, me, id);
      if (view === null) continue;
      about.looked += 1;
      expect(view.traits, `traits of ${id}`).toEqual([]);
      expect(view.moreTraits ?? false).toBe(false);
      expect((view.opinion?.reasons ?? []).filter(({ kind }) => kind === 'character')).toEqual([]);
    }
  }
  console.log(`seed ${seed}, real names: said of the player ${about.mine} times, told of the others ${about.others}, real faces signed ${about.faces}, cards of real people looked at ${about.looked}`);
  expect(checkInvariants(w)).toEqual([]);
  expect(about.others).toBeGreaterThan(20);
  expect(about.looked).toBeGreaterThan(100);
})(), LONG);
