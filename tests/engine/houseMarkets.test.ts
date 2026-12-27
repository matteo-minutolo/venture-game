/** Two great families who fight for a market (R260): when one takes the first place from the other, or much of what it sold, by what the accounts say; and what comes of it between them. */
import { describe, expect, it } from 'vitest';
import { addMonths } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { beginWedding } from '../../src/engine/household';
import { fightsLost } from '../../src/engine/houseMarkets';
import { makeTie, stepTiesMonth, tieBetween, tieTerms } from '../../src/engine/houseTies';
import { checkInvariants } from '../../src/engine/invariants';
import { endCompany } from '../../src/engine/lifecycle';
import { problemsInSave } from '../../src/engine/save';
import { passOn } from '../../src/engine/succession';
import type { Company, Id, World } from '../../src/engine/types';
import { houseView, newsView } from '../../src/engine/views';
import { houseNewsText } from '../../src/i18n/houseNews';
import { addHouses, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00, SECTOR = 'moda';
/** The families that are laid, with nothing between them; and a market with nobody in it. */
const scene = () => {
  const w = withPlayer('large', { world: smallWorld(794, 0.05) }), me = w.playerId!;
  w.day += 1;
  const laid = addHouses(w), mine = w.dynasty!.familyId;
  w.houseTies = [];
  for (const id of Object.keys(w.houses).map(Number)) if (![mine, laid.ally, laid.foe].includes(id)) delete w.houses[id];
  for (const id of w.companyIds) if (w.companies[id]!.sectorId === SECTOR) w.companies[id]!.sectorId = 'media';
  w.pack.params.houses.market.chance = 1;
  for (const id of laid.heads) setExtra(w.persons[id]!, 'traits', []);
  w.persons[me]!.traits = [];
  return { w, me, mine, ...laid };
};
/** A grown company of theirs that has sold so much each month, from so many years ago to today, in straight lines. */
const sells = (w: World, ownerId: Id, name: string, points: readonly number[]): Company => {
  const c = mkCompany(w, { name, sectorId: SECTOR, stage: 'mature', ceoId: mkPerson(w).id, foundedDay: w.day - 9_000 }), years = points.length - 1;
  issueShares(w, c.id, ownerId, 1_000);
  c.history = Array.from({ length: 12 * years }, (_, i) => {
    const at = Math.floor(i / 12), part = (i % 12) / 12;
    return { day: addMonths(w.day, i - 12 * years), revenue: Math.round(M * (points[at]! + (points[at + 1]! - points[at]!) * part)), profit: 0, cash: 0, valuation: 0 };
  }, 60_000);
  c.revenueM = c.history.at(-1)!.revenue;
  c.marketShare = points.at(-1)! / 1_000;
  return c;
};
/** A year of theirs. */
const aYear = (w: World, each: (month: number) => void = () => {}) => {
  const from = w.day - 1;
  for (let month = 1; month <= 12; month++) {
    w.day = addMonths(from, month);
    stepTiesMonth(w);
    each(month);
  }
};

describe('a market is taken', () => {
  it('when the first place goes from the one to the other, in the year in which it does', () => {
    const { w, ally, foe, heads: [one, other] } = scene();
    const old = sells(w, one, 'Vecchia', [100, 100, 100, 100, 100, 100]), young = sells(w, other, 'Giovane', [10, 20, 40, 60, 90, 130]);
    expect(fightsLost(w, ally)).toEqual([{ withId: foe, sectorId: SECTOR, companyId: young.id, lostId: old.id, isFirst: true }]);
    // Who has won has lost nothing.
    expect(fightsLost(w, foe)).toEqual([]);
    // A year later it is an old story: who was behind has been first for all of it.
    for (const c of [old, young]) c.history = [...c.history.slice(12), ...c.history.slice(-12)];
    expect(fightsLost(w, ally)).toEqual([]);
  }, 60_000);

  it('when much of what it sold is the other’s within a few years, though neither is the first; and not for a little, nor to who has only waited for it to fall', () => {
    const fight = (theirs: number[], others: number[]) => {
      const { w, ally, foe, heads: [one, other] } = scene();
      sells(w, mkPerson(w).id, 'Prima', [900, 900, 900, 900, 900, 900]);
      const old = sells(w, one, 'Vecchia', theirs), young = sells(w, other, 'Giovane', others);
      return { found: fightsLost(w, ally), expected: [{ withId: foe, sectorId: SECTOR, companyId: young.id, lostId: old.id, isFirst: false }] };
    };
    const much = fight([200, 200, 200, 190, 170, 110], [50, 50, 60, 100, 150, 240]);
    expect(much.found).toEqual(much.expected);
    // Of two years that are the same but for how much goes from the one to the other, in the last of them: a third of it, and a twentieth.
    const third = fight([200, 200, 200, 200, 200, 60], [210, 210, 210, 210, 210, 350]);
    expect(third.found).toEqual(third.expected);
    expect(fight([200, 200, 200, 200, 200, 180], [210, 210, 210, 210, 210, 230]).found).toEqual([]);
    expect(fight([200, 200, 200, 190, 170, 110], [150, 150, 150, 150, 150, 152]).found).toEqual([]);
    // Nor from who is still behind.
    expect(fight([200, 200, 200, 190, 170, 110], [10, 10, 20, 40, 60, 90]).found).toEqual([]);
  }, 60_000);

  it('one of each other family, and of two markets lost to the same that in which it was the first, whichever is found before', () => {
    for (const isFirstBefore of [true, false]) {
      const { w, ally, foe, heads: [one, other] } = scene(), SECOND = 'alimentare';
      for (const id of w.companyIds) if (w.companies[id]!.sectorId === SECOND) w.companies[id]!.sectorId = 'media';
      const first = () => [sells(w, one, 'Vecchia', [100, 100, 100, 100, 100, 100]), sells(w, other, 'Giovane', [10, 20, 40, 60, 90, 130])] as const;
      const part = () => {
        const all = [sells(w, mkPerson(w).id, 'Prima', [900, 900, 900, 900, 900, 900]), sells(w, one, 'Calata', [200, 200, 200, 190, 170, 110]), sells(w, other, 'Cresciuta', [50, 50, 60, 100, 150, 240])];
        for (const c of all) c.sectorId = SECOND;
      };
      if (!isFirstBefore) part();
      const [old, young] = first();
      if (isFirstBefore) part();
      expect(fightsLost(w, ally), String(isFirstBefore)).toEqual([{ withId: foe, sectorId: SECTOR, companyId: young.id, lostId: old.id, isFirst: true }]);
      // Without that one it is the other.
      old.sectorId = 'media';
      expect(fightsLost(w, ally)).toMatchObject([{ withId: foe, sectorId: SECOND, isFirst: false }]);
    }
  }, 60_000);

  it('never where one of the two companies has a real name: nothing is made up about it, neither a feud nor a word (R268)', () => {
    for (const which of ['neither', 'loser', 'taker', 'both'] as const) for (const before of [null, 'alliance'] as const) {
      const { w, me, ally, foe, heads: [one, other] } = scene();
      const old = sells(w, one, 'Vecchia', [100, 100, 100, 100, 100, 100]), young = sells(w, other, 'Giovane', [10, 20, 40, 60, 90, 130]);
      const real = which === 'neither' ? [] : which === 'loser' ? [old] : which === 'taker' ? [young] : [old, young];
      w.identities = { packId: 'x', title: 'x', companies: Object.fromEntries(real.map(({ id }) => [id, {} as never])), personIds: [], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
      if (before !== null) makeTie(w, ally, foe, before, 'card', [one, other]);
      expect(fightsLost(w, ally), which).toHaveLength(which === 'neither' ? 1 : 0);
      aYear(w);
      const tie = tieBetween(w, ally, foe);
      expect([tie?.kind, tie?.market !== undefined], which).toEqual(which === 'neither' ? [before ?? 'feud', true] : [before ?? undefined, false]);
      expect(newsView(w, me, 0, 9, false, ['feudBegun', 'allianceWorn']).rows.filter(({ data }) => data.taker !== undefined), which).toHaveLength(which === 'neither' ? 1 : 0);
    }
  }, 120_000);

  it('only between companies of weight, that have grown, in the same market, and in which each family counts the most', () => {
    const lost = (change: (one: { w: World; old: Company; young: Company }) => void) => {
      const { w, ally, heads: [one, other] } = scene();
      const old = sells(w, one, 'Vecchia', [100, 100, 100, 100, 100, 100]), young = sells(w, other, 'Giovane', [10, 20, 40, 60, 90, 130]);
      change({ w, old, young });
      return fightsLost(w, ally).length;
    };
    expect(lost(() => {})).toBe(1);
    expect(lost(({ young }) => { young.marketShare = 0.001; })).toBe(0);
    expect(lost(({ young }) => { young.stage = 'growth'; })).toBe(0);
    expect(lost(({ young }) => { young.sectorId = 'media'; })).toBe(0);
    expect(lost(({ w, young }) => issueShares(w, young.id, mkPerson(w).id, 5_000))).toBe(0);
    expect(lost(({ w, old }) => issueShares(w, old.id, mkPerson(w).id, 5_000))).toBe(0);
    // Of what it has lost it was of weight, though it is no more.
    const { w, ally, heads: [one, other] } = scene();
    w.pack.params.houses.market.weight = 0.04;
    sells(w, mkPerson(w).id, 'Prima', [900, 900, 900, 900, 900, 900]);
    sells(w, one, 'Vecchia', [100, 100, 100, 95, 70, 20]);
    sells(w, other, 'Giovane', [20, 20, 30, 50, 80, 130]);
    expect(fightsLost(w, ally)).toHaveLength(1);
    // Together they count for more than anybody, though none of them does alone.
    expect(lost(({ w, old }) => {
      const head = Number(Object.keys(old.shares)[0]), [, spouse] = [head, w.persons[head]!.wed!.to];
      issueShares(w, old.id, spouse, 1_000);
      issueShares(w, old.id, mkPerson(w).id, 1_500);
    })).toBe(1);
  }, 60_000);
});

describe('what comes of it', () => {
  const fought = (before: 'alliance' | 'feud' | null = null) => {
    const s = scene(), { w, ally, foe, heads: [one, other] } = s;
    const old = sells(w, one, 'Vecchia', [100, 100, 100, 100, 100, 100]), young = sells(w, other, 'Giovane', [10, 20, 40, 60, 90, 130]);
    if (before !== null) makeTie(w, ally, foe, before, 'card', [one, other]);
    return { ...s, old, young, tie: () => tieBetween(w, ally, foe) };
  };

  it('a feud, that says which market and which companies, in the news and on the page; and ends as any other', () => {
    const { w, me, ally, foe, heads: [one, other], old, young, tie } = fought();
    aYear(w);
    expect(tie()).toMatchObject({ kind: 'feud', why: 'market', personIds: [one, other], market: { sectorId: SECTOR, companyId: young.id, lostId: old.id, isFirst: true } });
    const [told] = newsView(w, me, 0, 1, false, ['feudBegun']).rows;
    expect(houseNewsText({ kind: 'feudBegun', about: null, data: told!.data })).toMatch(/^I .+ e i .+ sono in lite per il mercato «Moda e lusso»: Giovane ha tolto il primo posto a Vecchia\.$/);
    expect(houseView(w, me, ally)!.ties[0]).toMatchObject({ familyId: foe, why: 'market', market: { sectorId: SECTOR, taker: 'Giovane', loser: 'Vecchia', isFirst: true } });
    expect([checkInvariants(w), problemsInSave(w).filter((one) => one.includes('houseTies'))]).toEqual([[], []]);
    // A company that is no more has still its name, as long as somebody remembers it.
    endCompany(w, old.id, 'liquidated');
    expect(houseView(w, me, ally)!.ties[0]!.market!.loser).toBe('Vecchia');
    delete w.tombstones[old.id];
    expect(houseView(w, me, ally)!.ties[0]!.market!.loser).toBeNull();
    const { until, since } = tie()!;
    expect(until - since).toBeLessThanOrEqual(15 * 366);
  }, 60_000);

  it('not each time: by the characters of the two heads, and the same whenever it is asked', () => {
    const { w: first, ally, foe, heads: [one, other] } = fought();
    const many = (traits: [string[], string[]]) => Array.from({ length: 60 }, (_, seed) => {
      const w = structuredClone(first);
      w.seed = seed;
      w.pack.params.houses.market.chance = 0.4;
      setExtra(w.persons[one]!, 'traits', traits[0]);
      setExtra(w.persons[other]!, 'traits', traits[1]);
      // In the one month of the year in which it is asked, twice.
      const again = seed % 10 === 0 ? structuredClone(w) : null;
      aYear(w);
      if (again !== null) aYear(again);
      if (again !== null) expect(again.houseTies).toEqual(w.houseTies);
      return tieBetween(w, ally, foe) !== null;
    }).filter(Boolean).length;
    const [plain, cold, warm] = [many([[], []]), many([['schietto', 'avido'], ['schietto']]), many([['diplomatico', 'generoso'], ['diplomatico']])];
    expect([plain > 12, plain < 36, cold > plain + 8, warm < plain - 5]).toEqual([true, true, true, true]);
  }, 180_000);

  it('wears an alliance and does not jump to a feud; a few of them end it, even with a marriage that goes on, and only then the next is a feud', () => {
    const { w, me, ally, foe, heads, children: [[a], [b]], old, young, tie } = fought('alliance');
    beginWedding(w, a, b);
    const before = tie()!.until, { wear } = w.pack.params.houses.market, { allianceYears } = w.pack.params.houses.ties;
    aYear(w);
    expect(tie()).toMatchObject({ kind: 'alliance', why: 'card', worn: wear, market: { companyId: young.id, lostId: old.id } });
    expect(tie()!.until).toBeLessThan(before);
    // Nor is it made new by the marriage, in a year in which nothing happens.
    for (const [c, level] of [[old, 100], [young, 130]] as const) for (const point of c.history) point.revenue = level * M;
    aYear(w);
    expect(tie()!.until).toBeLessThanOrEqual(addMonths(w.day, 12 * (allianceYears - wear)));
    const [worn] = newsView(w, me, 0, 1, false, ['allianceWorn']).rows;
    expect(houseNewsText({ kind: 'allianceWorn', about: null, data: worn!.data })).toMatch(/^L’alleanza fra i .+ e i .+ si è incrinata per il mercato «Moda e lusso»: Giovane ha tolto il primo posto a Vecchia\.$/);
    // A new wedding makes it as it was.
    const mended = structuredClone(w);
    makeTie(mended, ally, foe, 'alliance', 'wedding');
    expect(tieBetween(mended, ally, foe)).not.toHaveProperty('worn');
    expect(tieBetween(mended, ally, foe)!.until).toBe(addMonths(w.day, 12 * allianceYears));
    let times = 1;
    while (tie() !== null && times < 10) {
      // Again, a year at a time: the accounts are as on the first day.
      for (const [c, points] of [[old, [100, 100, 100, 100, 100, 100]], [young, [10, 20, 40, 60, 90, 130]]] as const) c.history = sells(w, heads[0], 'x', points).history;
      for (const id of [...w.companyIds]) if (w.companies[id]!.name === 'x') w.companies[id]!.sectorId = 'media';
      aYear(w);
      times += 1;
    }
    expect(times).toBe(Math.ceil(allianceYears / wear));
    expect(newsView(w, me, 0, 1, false, ['allianceWorn']).rows[0]!.data).toMatchObject({ over: 1 });
  }, 60_000);

  it('ends an alliance that had few years left, and says so', () => {
    const { w, me, tie } = fought('alliance');
    w.houseTies[0]!.until = addMonths(w.day, 12 * w.pack.params.houses.market.wear);
    aYear(w);
    expect(tie()).toBeNull();
    const [told] = newsView(w, me, 0, 1, false, ['allianceWorn']).rows;
    expect(houseNewsText({ kind: 'allianceWorn', about: null, data: told!.data })).toMatch(/ è finita per il mercato /);
  }, 60_000);

  it('feeds a feud that there is already', () => {
    const { w, tie } = fought('feud');
    w.houseTies[0]!.since -= 1_000;
    aYear(w);
    expect(tie()).toMatchObject({ kind: 'feud', why: 'market' });
    expect(w.day - tie()!.since).toBeLessThan(366);
  }, 60_000);

  it('holds for the family of who is played, whether they have lost it or taken it', () => {
    for (const isLost of [true, false]) {
      const { w, me, mine, foe, heads: [, other] } = scene();
      const [loser, taker] = isLost ? [me, other] : [other, me];
      sells(w, loser, 'Vecchia', [100, 100, 100, 100, 100, 100]);
      sells(w, taker, 'Giovane', [10, 20, 40, 60, 90, 130]);
      aYear(w);
      expect(tieBetween(w, mine, foe), String(isLost)).toMatchObject({ kind: 'feud', why: 'market', personIds: [loser, taker] });
      expect(tieTerms(w, me, foe).peace).not.toBeNull();
      expect(newsView(w, me, 0, 1, true, ['feudBegun']).rows[0]!.data).toMatchObject({ why: 'market', first: 1 });
    }
  }, 60_000);

  it('is of the family that is played, and not of that they were born to, when who is played has the surname of another (R268)', () => {
    const { w, me, mine, ally, foe, children: [[pia]], heads: [, other] } = scene();
    beginWedding(w, me, pia);
    passOn(w, pia, 'chosen');
    sells(w, pia, 'Vecchia', [100, 100, 100, 100, 100, 100]);
    sells(w, other, 'Giovane', [10, 20, 40, 60, 90, 130]);
    expect([mine, ally].map((id) => fightsLost(w, id).length)).toEqual([1, 0]);
    w.houseTies = [];
    aYear(w);
    expect([tieBetween(w, mine, foe), tieBetween(w, ally, foe)]).toMatchObject([{ kind: 'feud', why: 'market', personIds: [pia, other] }, null]);
  }, 60_000);

  it('nothing in a game begun before them, nor for one that is no great family', () => {
    const { w, foe, tie } = fought();
    w.pack.params.houses.reach = 'player';
    aYear(w);
    expect(tie()).toBeNull();
    w.pack.params.houses.reach = 'world';
    delete w.houses[foe];
    aYear(w);
    expect(w.houseTies).toEqual([]);
  }, 60_000);
});
