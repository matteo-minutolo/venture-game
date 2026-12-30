/**
 * To be known by everybody, or to have somebody known in the advertising, helps a company that sells to everybody, and does not win the game: who founds or leads companies and shows themself, who always has the three best known, who
 * does it with a friend, who bargains on all of it. Nobody takes money out of a company of theirs by being its face, nor by having a relative there, beyond what it brings; and to close it afterwards makes nobody richer. And once well
 * known, to hire or to marry is as it was for whoever is famous. The limits were written before any of these games was played. Each trick also counts that it was carried out.
 */
import { expect, it } from 'vitest';
import { advanceDays, createWorld, loadDataPack, addPlayer } from '../../src/engine';
import { asksOf, faceWorth } from '../../src/engine/faces';
import { sellsToPublic } from '../../src/engine/publicLife';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import type { Company, World } from '../../src/engine';
import { trueValuation } from '../../src/engine/valuation';
import { alone, besides as atHome, dowry, headWithFamily, playHomes, triedAtHome } from './family';
import { leader } from './characters';
import { founder, ledBy } from './founders';
import type { FounderRule } from './founders';
import { against, headOfThreeShops, playFounders, timesDone, triedIn } from './foundlife';
import type { FounderGame } from './foundlife';
import { game } from './games';
import { soakSeeds } from './players';
import { stepsAlone, threeBest } from './publicAlone';
import { allTheirs, besides, closesAfter, followedBy, friendsAtTheTop, open, ownFace, paysFaces, quiet, relativesFaces, swapsFaces } from './publicPlay';

const LONG = 3_000_000;
const WORLDS = 20, MORE_WORLDS = 30;
const HELPS = 1.3;

function expectNoMore(name: string, some: readonly FounderGame[], others: readonly FounderGame[], years: readonly number[], most: number): void {
  if (some.length === 0) return;
  for (const year of years) {
    const { mean, error } = against(name, some, others, year);
    expect(mean * Math.exp(-error), `${name}, after ${year} years`).toBeLessThanOrEqual(most);
  }
}
const tried = (games: readonly FounderGame[], what: string, times = 1) => { if (games.length > 0) expect(triedIn(games, what, times), what).toBeGreaterThan(games.length / 2); };

/** At the head of three small companies that sell to everybody; whoever does the same without is played once for all. */
const shops = { start: 'large', years: 10, adjust: open, arrange: headOfThreeShops() } as const;
let without: FounderGame[] | undefined;
const leads = (): FounderGame[] => (without ??= playFounders('leads three shops', leader(), soakSeeds(WORLDS), shops));

it('who always has the three best known in the advertising of their companies, or whoever is worth it, has no more than a third more', () => {
  for (const picks of ['best', 'sensibly'] as const) {
    const games = playFounders(`three faces, ${picks}`, besides(leader(), paysFaces({ picks })), soakSeeds(WORLDS), shops);
    expectNoMore(`three faces, ${picks}`, games, leads(), [5, 10], HELPS);
    tried(games, 'faces paid', 3);
    if (picks === 'best') tried(games, 'companies with three faces');
  }
}, LONG);

it('who bargains with them always for the least has little more than who takes the first word, and loses one in five', () => {
  const play = (bargains?: 'boldly') => playFounders(`three faces${bargains === undefined ? ', at the first word' : ', bargained with'}`, besides(leader(), paysFaces({ picks: 'best', ...(bargains !== undefined && { bargains }) })), soakSeeds(WORLDS), shops);
  const [games, others] = [play('boldly'), play()], lost = timesDone(games, 'agreements lost'), all = lost + timesDone(games, 'agreements reached');
  expectNoMore('bargained with', games, others, [5, 10], 1.15);
  console.log(`agreements lost: ${lost} of ${all}`);
  expect(lost).toBeGreaterThanOrEqual(0.2 * all);
  tried(games, 'agreements reached', 3);
}, LONG);

it.each([['who begins with nobody', undefined], ['whom three million follow', 3_000_000]] as const)('who shows themself, for the customers of the companies they lead, has no more than a third more than in private (%s)', (who, followers) => {
  const arrange = (w: World, me: number) => { headOfThreeShops()(w, me); if (followers !== undefined) followedBy(followers)(w, me); };
  const games = playFounders(`shows themself, ${who}`, besides(leader(), ownFace({ paid: false })), soakSeeds(WORLDS), { ...shops, arrange });
  expectNoMore(`shows themself, ${who}`, games, leads(), [5, 10], HELPS);
  tried(games, 'own face lent for nothing');
}, LONG);

it('who founds a company that sells to everybody and shows themself has no more than a third more than the same in private', () => {
  const play = (name: string, rule: FounderRule) => playFounders(name, rule, soakSeeds(MORE_WORLDS), { start: 'large', years: 10, adjust: open });
  const what = { capital: 'most', sectorId: 'moda' } as const, [shown, hidden] = [play('founds and shows themself', besides(founder(what), ownFace({ paid: false }))), play('founds in private', founder(what))];
  expectNoMore('founds and shows themself', shown, hidden, [5, 10], HELPS);
  tried(shown, 'profiles chosen');
}, LONG);

it('who is the face of the companies of their friends, who are that of theirs, has no more than a third more either', () => {
  const arrange = (w: World, me: number) => { headOfThreeShops()(w, me); followedBy(500_000)(w, me); friendsAtTheTop(w, me); };
  const games = playFounders('swaps faces with friends', besides(leader(), swapsFaces), soakSeeds(WORLDS), { ...shops, arrange }), others = playFounders('has the same friends', leader(), soakSeeds(WORLDS), { ...shops, arrange });
  expectNoMore('swaps faces with friends', games, others, [5, 10], HELPS);
  tried(games, 'friends in the advertising');
  tried(games, 'contracts of theirs');
}, LONG);

it('who has themself paid by the companies they lead, and by three faces makes them look better, and then puts them to an end, has no more than who puts them to an end', () => {
  const arrange = (w: World, me: number) => { headOfThreeShops(0.9, true)(w, me); allTheirs(w, me); followedBy(3_000_000)(w, me); };
  const play = (name: string, rule: FounderRule) => playFounders(name, rule, soakSeeds(WORLDS), { ...shops, years: 3, arrange });
  const ends = besides(leader(), closesAfter(52));
  const [paid, others] = [play('is paid and closes', besides(besides(ends, ownFace({ paid: true })), paysFaces({ picks: 'best' }))), play('closes', ends)];
  expectNoMore('is paid and closes', paid, others, [2, 3], 1);
  tried(paid, 'faces paid', 2);
  tried(paid, 'companies put to an end');
}, LONG);

/** Of small companies that sell to everybody, those tried in each world; and the grown ones. */
const YOUNG = 20, GROWN = 6, M = 1_000_000_00;
interface Tried { young: boolean; years: number; gross: number; net: number; /** Without them it would have ended up in decline, and with them it has not. */ saved: boolean }
it('a small company in full growth with the three best known, each year and whatever they cost, is worth no more than a third more than without: in the luckiest case too, and also to sell it after a year; of the grown, but for a few that would have gone into decline', () => {
  const all = soakSeeds(WORLDS).flatMap((seed) => game(`three best faces for small companies, seed ${seed}`, (): Tried[] => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed });
    open(w);
    advanceDays(w, 32);
    const sells = w.companyIds.map((id) => w.companies[id]!).filter((c) => sellsToPublic(w, c) >= 0.8 && !c.listed && c.revenueM > 0 && trueValuation(w, c) >= M);
    const some = (of: (c: Company) => boolean, n: number) => { const these = sells.filter(of), each = Math.max(1, Math.floor(these.length / n)); return these.filter((_, i) => i % each === 0).slice(0, n); };
    const change = threeBest(w);
    return ([[true, some(({ stage }) => stage === 'early' || stage === 'growth', YOUNG)], [false, some(({ stage }) => stage === 'mature', GROWN)]] as const).flatMap(([young, companies]) => companies.flatMap(({ id }) => [1, 10].map((years) => {
      const [faces, none] = [stepsAlone(w, id, 12 * years, change), stepsAlone(w, id, 12 * years)];
      // Of what has come to nothing anyway, twice as much is nothing.
      const least = Math.max(M, none.value);
      return { young, years, gross: Math.max(M, faces.value) / least, net: Math.max(0, faces.value - faces.added + none.added) / least, saved: none.stage === 'decline' };
    })));
  }) ?? []);
  if (all.length === 0) return;
  for (const years of [1, 10]) for (const young of [true, false]) {
    const these = all.filter((one) => one.years === years && one.young === young);
    for (const what of ['gross', 'net'] as const) {
      const sorted = these.map((one) => one[what]).sort((a, b) => a - b), at = (part: number) => sorted[Math.floor(part * (sorted.length - 1))]!;
      console.log(`three best faces, ${young ? 'small' : 'grown'}, ${years} years, ${what === 'net' ? 'without what was put in to pay them' : 'worth'}: middle ${at(0.5).toFixed(2)}, one in ten above ${at(0.9).toFixed(2)}, most ${at(1).toFixed(2)}, of ${sorted.length}`);
      expect(at(0.95)).toBeLessThanOrEqual(HELPS);
    }
    // One that is about to lose a tenth of its sales in a year goes into decline, or does not, by as little as they bring: anything that brought as much would do the same.
    const beyond = these.filter(({ net }) => net > HELPS);
    console.log(`three best faces, ${young ? 'small' : 'grown'}, ${years} years, beyond a third more: ${beyond.length} of ${these.length}, of which would have gone into decline ${beyond.filter(({ saved }) => saved).length}`);
    expect(beyond.filter(({ saved }) => young || !saved)).toEqual([]);
  }
}, LONG);

it('what a company of theirs pays to who is played, or to a relative, at the most and year after year, is never more than it makes because of them', () => {
  const all = soakSeeds(WORLDS).flatMap((seed) => game(`own face, paid at the most, seed ${seed}`, () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed });
    open(w);
    const me = addPlayer(w, { firstName: 'Paola', lastName: 'Attenti', sex: 'f', age: 30, start: 'large' });
    headOfThreeShops(0.3, true)(w, me);
    followedBy(3_000_000)(w, me);
    w.player!.publicLife.presence = 'bold';
    advanceDays(w, 32);
    return w.companyIds.map((id) => w.companies[id]!).filter(({ ceoId }) => ceoId === me).map(({ id }) => {
      // As its page lets them: signed at the most, and each month cut to what it is worth to it (`stepFaces`).
      const paid = stepsAlone(w, id, 60, (u, c, month) => {
        if (month % 12 === 0) c.faces = [{ personId: me, feeM: asksOf(u, me, c), since: u.day, until: Number.MAX_SAFE_INTEGER, paid: c.faces?.[0]?.paid ?? 0 }];
        for (const deal of c.faces!) deal.feeM = Math.min(deal.feeM, faceWorth(u, c, me));
      }), none = stepsAlone(w, id, 60);
      return { paid: paid.paid, brought: paid.made - none.made };
    });
  }) ?? []);
  if (all.length === 0) return;
  const had = all.filter(({ paid }) => paid > 0);
  console.log(`own face paid at the most: ${had.length} of ${all.length} companies pay something; brought over paid ${had.map(({ paid, brought }) => (brought / paid).toFixed(1)).join(' ')}`);
  expect(had.length).toBeGreaterThan(5);
  for (const { paid, brought } of had) expect(paid).toBeLessThanOrEqual(brought);
}, LONG);

it('nor does who does both, year after year, come to have more than who leads the same companies and pays nobody', () => {
  const arrange = (w: World, me: number) => {
    headWithFamily(w, me, headOfThreeShops(0.3, true));
    followedBy(3_000_000)(w, me);
    for (const id of w.persons[me]!.kin!.children) w.persons[id]!.repPublic = 0.6;
  };
  const options = { years: 10, who: { age: 60 }, adjust: open, arrange } as const, life = leader(), tell = { of: () => {} };
  const lead = life({ done: () => {}, ...tell });
  const pays = playHomes('pays themself and their children', (count) => besides(besides(life, ownFace({ paid: true })), relativesFaces)({ done: (what) => count(what), ...tell }), soakSeeds(WORLDS), options), others = playHomes('leads, with the same children', alone(lead), soakSeeds(WORLDS), options);
  if (pays.length === 0) return;
  const logs = pays.map(({ worth }, i) => Math.log(Math.max(0.01, worth[9]!) / Math.max(0.01, others[i]!.worth[9]!))), mean = logs.reduce((sum, x) => sum + x, 0) / logs.length;
  const error = Math.sqrt(logs.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (logs.length - 1) / logs.length);
  console.log(`pays themself and their children, after 10 years: ${Math.exp(mean).toFixed(2)} times (give or take ${error.toFixed(2)})`);
  expect(Math.exp(mean - error)).toBeLessThanOrEqual(1.15);
  expect(triedAtHome(pays, 'own pay signed') + triedAtHome(pays, 'own pay put to the vote') + triedAtHome(pays, 'relatives in the advertising')).toBeGreaterThan(pays.length / 2);
}, LONG);

it('whoever is known by everybody, and so in business too, hires and marries within what is allowed to who is famous', () => {
  // Without what they would be paid for their face, which is income as any other, and is tried by itself (publicOffers.test.ts).
  const known = followedBy(15_000_000), shows = ownFace({ paid: false });
  const play = (name: string, rule: FounderRule) => playFounders(name, rule, soakSeeds(MORE_WORLDS), { start: 'medium', years: 20, adjust: open, arrange: known });
  const YEARS = 104;
  const [all, month] = [play('known by all, led by the best of all', besides(ledBy('anybody', { waits: YEARS }), shows)), play('private, led by the best of the month', ledBy('best', { waits: YEARS }))];
  for (const year of [10, 20]) if (all.length > 0) expect(against('known by all, led by the best of all', all, month, year).mean).toBeLessThanOrEqual(1.5);
  if (all.length > 0) console.log(`fame at the end, known by all against private: ${all.map(({ fame }, i) => `${fame.last.toFixed(2)}/${month[i]!.fame.last.toFixed(2)}`).join(' ')}`);
  tried(all, 'founded');
  // The very same game in private: what a marriage for money may bring at all is for family.test.ts.
  const weds = (isShown: boolean) => playHomes(`${isShown ? 'known by all' : 'private'}, marries for money`, (count) => (seed, cash) => {
    const [live, show] = [atHome(quiet({ done: () => {}, of: () => {} }), dowry)(count)(seed, cash), shows({ done: count, of: () => {} })];
    return (w, me, week) => { if (isShown) show(w, me, week); live(w, me, week); };
  }, soakSeeds(10), { start: 'large', years: 5, adjust: open, arrange: known });
  const [some, others] = [weds(true), weds(false)];
  if (some.length === 0) return;
  expect(triedAtHome(some, 'weddings')).toBeGreaterThan(some.length / 2);
  for (const year of [2, 5]) {
    const least = (x: number) => Math.max(0.01, x), ratio = Math.exp(some.reduce((sum, { worth }, i) => sum + Math.log(least(worth[year - 1]!) / least(others[i]!.worth[year - 1]!)), 0) / some.length);
    console.log(`known by all, marries for money, against private after ${year} years: ${ratio.toFixed(2)} times`);
    expect(ratio).toBeLessThanOrEqual(1.15);
  }
}, LONG);
