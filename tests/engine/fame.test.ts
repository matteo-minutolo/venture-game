import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import {
  bumpFame, fameOf, fameStars, initialFame, leadFame, onCompanyEvent, stepFameYear,
} from '../../src/engine/fame';
import { checkInvariants } from '../../src/engine/invariants';
import { nameTarget } from '../../src/engine/knowledge';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { executeIpo } from '../../src/engine/listed';
import { executeAcquisition } from '../../src/engine/mna';
import { createPerson } from '../../src/engine/people';
import { rand } from '../../src/engine/rng';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Board, Cents, Company, Id, MonthPoint, PastPost, StartId, World } from '../../src/engine/types';
import { trueValuation, trueValuePerShare } from '../../src/engine/valuation';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkFund, mkInvestor, mkPerson, mkWorld, withPlayer } from './helpers';

const famous = (w: World, fame: number): Id => mkPerson(w, { repIndustry: fame }).id;

function months(w: World, n: number, revenue: (i: number) => Cents, profit: Cents): MonthPoint[] {
  return Array.from({ length: n }, (_, i) => ({
    day: w.day - 30 * (n - i), revenue: revenue(i), profit, cash: 0, valuation: 0,
  }));
}

/** A company led for 400 days, with two flat years that made money. */
function healthy(w: World, ceoId: Id, overrides: Partial<Company> = {}): Company {
  return mkCompany(w, {
    ceoId, stage: 'early', foundedDay: w.day - 800, ceoSinceDay: w.day - 400,
    history: months(w, 24, () => 100_000_00, 10_000_00), ...overrides,
  });
}

function boardOf(chairId: Id, sinceDay: number): Board {
  return {
    size: 3, chairId, chairSinceDay: sinceDay, investorRights: [],
    seats: [{ personId: chairId, kind: 'independent', holderId: null, sinceDay }],
  };
}

/** The same world with nobody among the richest rewarded, so that sums are round ones. */
function noRichList(w: World): World {
  w.pack.params.fame.yearly.richList = 0;
  return w;
}

describe('fame', () => {
  it('shows fame in half stars', () => {
    expect(fameStars(0)).toBe(1);
    expect(fameStars(0.3)).toBe(2);
    expect(fameStars(0.55)).toBe(3);
    expect(fameStars(1)).toBe(5);
  });

  it('starts everybody between the two ends, without touching the generator', () => {
    const w = mkWorld(1);
    const before = { ...w.rng };
    const [lo, hi] = w.pack.params.fame.initial;
    expect([lo, hi]).toEqual([0.10, 0.35]);
    const drawn = new Set<number>();
    for (let id = 1; id <= 200; id++) {
      const fame = initialFame(w, id);
      expect(fame).toBeGreaterThanOrEqual(lo);
      expect(fame).toBeLessThanOrEqual(hi);
      drawn.add(fame);
    }
    expect(drawn.size).toBeGreaterThan(190);
    expect(w.rng).toEqual(before);

    const p = createPerson(w);
    expect(p.repIndustry).toBe(initialFame(w, p.id));
  });

  it('creating a person draws what it drew before fame, and in a new game not their abilities', () => {
    // Sex, first name, last name, birthday (two draws); in an old game their one ability too (two draws).
    for (const [grows, draws] of [[true, 5], [false, 7]] as const) {
      const [w, twin] = [mkWorld(5), mkWorld(5)];
      w.pack.params.abilities.grows = grows;
      createPerson(w);
      for (let i = 0; i < draws; i++) rand(twin);
      expect(w.rng).toEqual(twin.rng);
    }
  });

  it('starts the player where their family is, and nobody has heard of one that nobody knows', () => {
    const of = (start: StartId) => {
      const w = withPlayer(start);
      return fameStars(fameOf(w, w.playerId));
    };
    expect([of('modest'), of('medium'), of('large')]).toEqual([1, 1.5, 3]);
  });

  it('knows nobody at the centre', () => {
    const w = mkWorld(1);
    const { centre } = w.pack.params.fame;
    expect(fameOf(w, null)).toBe(centre);
    expect(fameOf(w, undefined)).toBe(centre);
    expect(fameOf(w, 9999)).toBe(centre);
    expect(fameOf(w, famous(w, 0.8))).toBe(0.8);
  });

  it('a listing makes the CEO famous, and the Chair half as much', () => {
    const w = mkWorld(1);
    const [ceo, chair, exec] = [famous(w, 0.3), famous(w, 0.3), famous(w, 0.3)];
    const c = mkCompany(w, { ceoId: ceo, board: boardOf(chair, w.day) });
    c.execs.finance = { personId: exec, sinceDay: w.day, salaryM: 0 };
    onCompanyEvent(w, c, 'ipo');
    expect(fameOf(w, ceo)).toBeCloseTo(0.4, 10);
    expect(fameOf(w, chair)).toBeCloseTo(0.35, 10);
    expect(fameOf(w, exec)).toBeCloseTo(0.325, 10);
  });

  it('counts once, for the highest post, whoever holds two', () => {
    const w = mkWorld(1);
    const ceo = famous(w, 0.3);
    const c = mkCompany(w, { ceoId: ceo, board: boardOf(ceo, w.day) });
    onCompanyEvent(w, c, 'ipo');
    expect(fameOf(w, ceo)).toBeCloseTo(0.4, 10);
  });

  describe('of a company that somebody buys, what those at its top have made of it', () => {
    /** Led for a year of the two that it is old: it was worth that many times what it is worth today when they came. */
    function sold(then: number, since: { ceo?: number; chair?: number } = {}, reach: 'world' | 'player' = 'world'): { w: World; ceo: number; chair: number } {
      const w = withPlayer('large');
      w.pack.params.holding.reach = reach;
      w.pack.params.publicLife.reach = reach;
      // A game that has begun: before that nobody's time is looked at.
      w.startDay -= 1;
      w.persons[w.playerId!]!.repIndustry = 0.3;
      // In an old game the player leads it, and somebody else is in the chair.
      const [ceo, chair] = [reach === 'world' ? famous(w, 0.3) : w.playerId!, famous(w, 0.3)];
      const c = healthy(w, ceo, { ceoSinceDay: w.day - (since.ceo ?? 365), board: boardOf(chair, w.day - (since.chair ?? 365)) });
      const now = trueValuation(w, c);
      // Dear for its first year, until they came, and then what it is today.
      c.history = c.history.map((point) => ({ ...point, valuation: Math.round(point.day <= w.day - 365 ? then * now : now) }));
      onCompanyEvent(w, c, 'soldWell');
      return { w, ceo: fameOf(w, ceo) - 0.3, chair: fameOf(w, chair) - 0.3 };
    }

    it('is all of it theirs if it is worth as much as when they came, or more', () => {
      for (const then of [0.2, 1]) {
        const { w, ceo, chair } = sold(then);
        expect(ceo).toBeCloseTo(w.pack.params.fame.events.soldWell, 10);
        expect(chair).toBeCloseTo(w.pack.params.fame.chairShare * w.pack.params.fame.events.soldWell, 10);
      }
    });

    it('is nothing if they have emptied it, down to half or less', () => {
      for (const then of [2, 10]) {
        const { ceo, chair } = sold(then);
        expect([ceo, chair]).toEqual([expect.closeTo(0, 10), expect.closeTo(0, 10)]);
      }
    });

    it('is a part of it in between, with no jump', () => {
      const { w, ceo } = sold(1 / 0.75);
      expect(ceo).toBeCloseTo(0.5 * w.pack.params.fame.events.soldWell, 6);
    });

    it('is reckoned for each from the day they came: nobody answers for what was lost before', () => {
      const { w, ceo, chair } = sold(10, { ceo: 200 });
      expect(ceo).toBeCloseTo((200 / 365) * w.pack.params.fame.events.soldWell, 10);
      expect(chair).toBeCloseTo(0, 10);
    });

    it('in a game begun before is looked at for the player alone: the others go on as they did', () => {
      const { w, ceo, chair } = sold(10, {}, 'player');
      expect(ceo).toBeCloseTo(0, 10);
      expect(chair).toBeCloseTo(w.pack.params.fame.chairShare * w.pack.params.fame.events.soldWell, 10);
    });

    it('is as before for who has led it since it was founded', () => {
      const { w, ceo } = sold(10, { ceo: 800 });
      expect(ceo).toBeCloseTo(w.pack.params.fame.events.soldWell, 10);
    });
  });

  describe('the merit of a sale or of a listing grows with the time they have been there', () => {
    /** Five years old, and worth what it has always been: what each has of it, as a part of all there is for who leads it. */
    function merit(event: 'soldWell' | 'ipo', who: { ceoFor: number; chairFor?: number; left?: Partial<PastPost>[]; age?: number }, reach: 'world' | 'player' = 'world') {
      const w = withPlayer('large');
      w.pack.params.publicLife.reach = reach;
      // A game that has begun: before that nobody's time is looked at.
      w.startDay -= 1;
      const [ceo, chair] = [famous(w, 0.3), famous(w, 0.3)];
      const c = healthy(w, ceo, { foundedDay: w.day - (who.age ?? 1_800), ceoSinceDay: w.day - who.ceoFor, ...(who.chairFor !== undefined && { board: boardOf(chair, w.day - who.chairFor) }) });
      const now = trueValuation(w, c);
      c.history = c.history.map((point) => ({ ...point, valuation: now }));
      if (who.left !== undefined) w.careers[ceo] = who.left.map((post) => ({ companyId: c.id, companyName: c.name, kind: 'ceo', area: null, from: 0, to: 0, major: true, ...post }));
      const all = w.pack.params.fame.events[event];
      onCompanyEvent(w, c, event);
      return { ceo: (fameOf(w, ceo) - 0.3) / all, chair: (fameOf(w, chair) - 0.3) / all, w, c };
    }
    const DAY = 3_000;

    it.each(['soldWell', 'ipo'] as const)('nothing for who comes on that very day, all after a year, and in proportion in between: %s', (event) => {
      expect([0, 73, 365, 1_000].map((ceoFor) => merit(event, { ceoFor }).ceo)).toEqual([0, 0.2, 1, 1].map((part) => expect.closeTo(part, 10)));
      // Whoever has chaired it since long has theirs, whoever leads it.
      const { ceo, chair } = merit(event, { ceoFor: 0, chairFor: 700 });
      expect([ceo, chair]).toEqual([expect.closeTo(0, 10), expect.closeTo(0.5, 10)]);
    });

    it('all of it for who has led it since it was founded, however young it is', () => {
      expect(merit('soldWell', { ceoFor: 90, age: 90 }).ceo).toBeCloseTo(1, 10);
      expect(merit('soldWell', { ceoFor: 45, age: 90 }).ceo).toBeCloseTo(0.5, 10);
    });

    it('counts the days of before too, each once, and those in a higher post for a lower one', () => {
      const at = (w: World) => w.day, today = at(withPlayer('large'));
      const left = (from: number, to: number, kind: PastPost['kind'] = 'ceo') => ({ kind, from: today - from, to: today - to });
      // They had led it for years, and have come back today.
      expect(merit('soldWell', { ceoFor: 0, left: [left(1_500, 300)] }).ceo).toBeCloseTo(1, 10);
      expect(merit('soldWell', { ceoFor: 73, left: [left(373, 300), left(373, 300)] }).ceo).toBeCloseTo(0.4, 10);
      // Until yesterday in the chair for years: no less than what was theirs there.
      expect(merit('soldWell', { ceoFor: 0, left: [left(1_500, 0, 'chair')] }).ceo).toBeCloseTo(0.5, 10);
      expect(merit('soldWell', { ceoFor: 292, left: [left(1_500, 292, 'chair')] }).ceo).toBeCloseTo(0.8, 10);
      // A seat on the board, or a post elsewhere, is not at its top.
      expect(merit('soldWell', { ceoFor: 0, left: [left(1_500, 0, 'director')] }).ceo).toBeCloseTo(0, 10);
      expect(merit('soldWell', { ceoFor: 0, left: [{ ...left(1_500, 0), companyId: DAY }] }).ceo).toBeCloseTo(0, 10);
    });

    it('to leave an emptied company and come back does not make them forget what it was worth', () => {
      const w = withPlayer('large'), ceo = famous(w, 0.3), c = healthy(w, ceo, { foundedDay: w.day - 1_800, ceoSinceDay: w.day }), now = trueValuation(w, c);
      w.startDay -= 1;
      c.history = c.history.map((point) => ({ ...point, valuation: Math.round((point.day <= w.day - 365 ? 10 : 1) * now) }));
      w.careers[ceo] = [{ companyId: c.id, companyName: c.name, kind: 'ceo', area: null, from: w.day - 600, to: w.day - 1, major: true }];
      onCompanyEvent(w, c, 'soldWell');
      expect(fameOf(w, ceo)).toBeCloseTo(0.3, 10);
    });

    it('a failure is answered for in full by whoever is there', () => {
      const w = withPlayer('large'), ceo = famous(w, 0.3), c = healthy(w, ceo, { ceoSinceDay: w.day });
      onCompanyEvent(w, c, 'bankrupt');
      expect(fameOf(w, ceo)).toBeCloseTo(0.3 + w.pack.params.fame.events.bankrupt, 10);
    });

    it('in a game begun before holds for the player alone', () => {
      expect(merit('ipo', { ceoFor: 0 }, 'player').ceo).toBeCloseTo(1, 10);
      const w = withPlayer('large');
      w.pack.params.publicLife.reach = 'player';
      w.persons[w.playerId!]!.repIndustry = 0.3;
      onCompanyEvent(w, healthy(w, w.playerId!, { ceoSinceDay: w.day }), 'ipo');
      expect(fameOf(w, w.playerId)).toBeCloseTo(0.3, 10);
    });
  });

  it('a listing, really carried out, is such an event', () => {
    const w = mkWorld(1);
    const ceo = famous(w, 0.3);
    const c = mkCompany(w, {
      ceoId: ceo, stage: 'growth', history: months(w, 12, () => 1_000_000_00, 0),
    });
    issueShares(w, c.id, ceo, 1_000_000);
    executeIpo(w, c.id);
    expect(fameOf(w, ceo)).toBeCloseTo(0.3 + w.pack.params.fame.events.ipo, 10);
  });

  it('a bankruptcy costs fame', () => {
    const w = mkWorld(1);
    const ceo = famous(w, 0.3);
    const c = mkCompany(w, { ceoId: ceo });
    endCompany(w, c.id, 'bankrupt');
    expect(fameOf(w, ceo)).toBeCloseTo(0.3 - 0.15, 10);
  });

  it('a liquidation costs less, and being bought nothing by itself', () => {
    const w = mkWorld(1);
    const [closing, bought] = [famous(w, 0.3), famous(w, 0.3)];
    endCompany(w, mkCompany(w, { ceoId: closing }).id, 'liquidated');
    endCompany(w, mkCompany(w, { ceoId: bought }).id, 'acquired');
    expect(fameOf(w, closing)).toBeCloseTo(0.3 - 0.08, 10);
    expect(fameOf(w, bought)).toBe(0.3);
  });

  it.each([
    ['at what it is worth', 0, 0.06],
    ['above it', 50, 0.06],
    ['below it', -1, 0],
  ])('a company sold %s changes the fame of its CEO by %d + %d', (_how, above, gain) => {
    const w = mkWorld(1);
    const ceo = famous(w, 0.3);
    const target = mkCompany(w, { ceoId: ceo, stage: 'early', revenueM: 1_000, costsM: 700 });
    issueShares(w, target.id, mkPerson(w).id, 1_000_000);
    transfer(w, WORLD, target.id, 1_000_000_00, 'seed');
    const pe = mkFund(w, { kind: 'pe' }).id;
    mkInvestor(w, pe);
    transfer(w, WORLD, pe, 100_000_000_00, 'seed');
    const worth = trueValuePerShare(w, target);
    expect(worth).toBeGreaterThan(1);

    expect(executeAcquisition(w, target.id, pe, worth + above)).toBe(true);
    expect(fameOf(w, ceo)).toBeCloseTo(0.3 + gain, 10);
  });

  it('never leaves 0..1, and leaves the dead alone', () => {
    const w = mkWorld(1);
    const p = famous(w, 0.3);
    bumpFame(w, p, 5);
    expect(fameOf(w, p)).toBe(1);
    bumpFame(w, p, -5);
    expect(fameOf(w, p)).toBe(0);

    const dead = mkPerson(w, { repIndustry: 0.4, deathDay: w.day }).id;
    bumpFame(w, dead, 0.2);
    expect(fameOf(w, dead)).toBe(0.4);
    expect(() => bumpFame(w, 9999, 0.2)).not.toThrow();
  });

  it('gains shrink towards the top and losses do not: five stars take a long run of successes', () => {
    const w = mkWorld(1);
    const { gainsShrinkAbove: knee, gainAtTop, events } = w.pack.params.fame;
    const after = (fame: number, change: number) => {
      const p = famous(w, fame);
      bumpFame(w, p, change);
      return fameOf(w, p) - fame;
    };
    expect(after(knee - 0.2, 0.1)).toBeCloseTo(0.1, 12);
    const steps = [0.76, 0.82, 0.88, 0.94].map((fame) => after(fame, 0.01));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeLessThan(steps[i - 1]!);
    expect(after(0.999, 0.0001) / 0.0001).toBeCloseTo(gainAtTop, 2);
    expect(after(0.95, -0.1)).toBeCloseTo(-0.1, 12);
    // All at once or in small steps, it is the same.
    const [once, often] = [famous(w, 0.5), famous(w, 0.5)];
    bumpFame(w, once, 0.4);
    for (let i = 0; i < 40; i++) bumpFame(w, often, 0.01);
    expect(fameOf(w, often)).toBeCloseTo(fameOf(w, once), 10);
    // From four stars, listing one company after another: it takes several to be shown with five, and one alone never does.
    const star = famous(w, 0.75);
    let listings = 0;
    while (fameStars(fameOf(w, star)) < 5) {
      bumpFame(w, star, events.ipo);
      listings += 1;
    }
    expect(listings).toBeGreaterThanOrEqual(3);
    // In a game begun before, gains do not shrink.
    w.pack.params.fame.gainAtTop = 1;
    expect(after(0.9, 0.05)).toBeCloseTo(0.05, 12);
  });

  it('drifts slowly to the centre', () => {
    const w = noRichList(mkWorld(1));
    const [high, low] = [famous(w, 0.9), famous(w, 0.1)];
    const dead = mkPerson(w, { repIndustry: 0.9, deathDay: w.day }).id;
    stepFameYear(w);
    expect(fameOf(w, high)).toBeCloseTo(0.9 - 0.03 * 0.6, 10);
    expect(fameOf(w, low)).toBeCloseTo(0.1 + 0.03 * 0.2, 10);
    expect(fameOf(w, dead)).toBe(0.9);
  });

  it('rewards a year at the head of a healthy company', () => {
    const w = noRichList(mkWorld(1));
    const { driftY, centre, yearly } = w.pack.params.fame;
    const drifted = (fame: number) => fame + driftY * (centre - fame);
    const [well, troubled, fresh, losing] = [famous(w, 0.3), famous(w, 0.3), famous(w, 0.3), famous(w, 0.3)];
    healthy(w, well);
    healthy(w, troubled, { distressMonths: 1 });
    healthy(w, fresh, { ceoSinceDay: w.day - 364 });
    healthy(w, losing, { history: months(w, 24, () => 100_000_00, -1) });
    stepFameYear(w);
    expect(yearly.healthyCeo).toBe(0.02);
    expect(fameOf(w, well)).toBeCloseTo(drifted(0.3 + 0.02), 10);
    expect(fameOf(w, troubled)).toBeCloseTo(drifted(0.3), 10);
    expect(fameOf(w, fresh)).toBeCloseTo(drifted(0.3), 10);
    expect(fameOf(w, losing)).toBeCloseTo(drifted(0.3), 10);
  });

  it('counts a year of growth as health, and a doubling as more', () => {
    const w = noRichList(mkWorld(1));
    const { driftY, centre, yearly } = w.pack.params.fame;
    const drifted = (fame: number) => fame + driftY * (centre - fame);
    const [growing, doubling, fresh] = [famous(w, 0.3), famous(w, 0.3), famous(w, 0.3)];
    // Losing money, but selling more than the year before.
    healthy(w, growing, { history: months(w, 24, (i) => (i < 12 ? 100_000_00 : 150_000_00), -1) });
    const twice = months(w, 24, (i) => (i < 12 ? 100_000_00 : 200_000_00), -1);
    healthy(w, doubling, { history: twice });
    healthy(w, fresh, { history: twice, ceoSinceDay: w.day - 30 });
    stepFameYear(w);
    expect(fameOf(w, growing)).toBeCloseTo(drifted(0.3 + yearly.healthyCeo), 10);
    expect(fameOf(w, doubling)).toBeCloseTo(drifted(0.3 + yearly.healthyCeo + yearly.doubled), 10);
    expect(fameOf(w, fresh)).toBeCloseTo(drifted(0.3), 10);
  });

  it('rewards the richest', () => {
    const w = mkWorld(1);
    const { fame } = w.pack.params;
    Object.assign(fame, { richListPerCompany: 1e-9, driftY: 0 });
    const [rich, poor] = [famous(w, 0.3), famous(w, 0.3)];
    transfer(w, WORLD, rich, 1_000_00, 'seed');
    stepFameYear(w);
    expect(fameOf(w, rich)).toBeCloseTo(0.3 + fame.yearly.richList, 10);
    expect(fameOf(w, poor)).toBe(0.3);
  });

  it('counts the Chair in the fame a company is led with', () => {
    const w = mkWorld(1);
    const [ceo, chair] = [famous(w, 0.2), famous(w, 0.8)];
    const c = mkCompany(w, { ceoId: ceo });
    expect(leadFame(w, c)).toBe(0.2);
    c.board = boardOf(chair, w.day);
    expect(leadFame(w, c)).toBeCloseTo(0.7 * 0.2 + 0.3 * 0.8, 10);
    c.board.chairId = null;
    expect(leadFame(w, c)).toBe(0.2);
  });

  it('moves no price', () => {
    const w = mkWorld(1);
    w.pack.params.model.reputation = loadDataPack(rawFittizioIt).params.model.reputation;
    const ceo = famous(w, 0.3);
    const c = healthy(w, ceo, { revenueM: 100_000_00 });
    const before = { value: trueValuation(w, c), target: nameTarget(w, c), ...beliefs(c) };
    expect(before.value).toBeGreaterThan(0);

    bumpFame(w, ceo, 0.5);
    expect({ value: trueValuation(w, c), target: nameTarget(w, c), ...beliefs(c) }).toEqual(before);
    onCompanyEvent(w, c, 'ipo');
    expect({ value: trueValuation(w, c), target: nameTarget(w, c), ...beliefs(c) }).toEqual(before);
    stepFameYear(w);
    expect({ value: trueValuation(w, c), target: nameTarget(w, c), ...beliefs(c) }).toEqual(before);
  });

  it('writes the player\'s career once a year', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    stepFameYear(w);
    expect(w.player!.careerHistory).toEqual([{ day: w.day, personId: player, fame: fameOf(w, player), abilities: w.persons[player]!.abilities!.slice(0, 5) }]);

    for (let year = 1; year <= 120; year++) {
      w.day += 365;
      stepFameYear(w);
    }
    // For ever: whoever comes after them reads of them.
    expect(w.player!.careerHistory).toHaveLength(121);
    expect(w.player!.careerHistory.at(-1)).toEqual({ day: w.day, personId: player, fame: fameOf(w, player), abilities: w.persons[player]!.abilities!.slice(0, 5) });
  });

  it('takes the year\'s step each 1 January, and draws nothing for it', () => {
    const [w, twin] = [withPlayer('medium'), withPlayer('medium')];
    // The same life with a fame that never moves: what moves it draws nothing.
    Object.assign(twin.pack.params.fame, { driftY: 0, yearly: { healthyCeo: 0, doubled: 0, richList: 0 } });
    advanceDays(w, 365);
    advanceDays(twin, 365);
    expect(w.day).toBe(dayFromIso('2028-01-01'));
    expect(w.player!.careerHistory.map((p) => p.day)).toEqual([w.day]);
    expect(fameOf(w, w.playerId)).not.toBe(fameOf(twin, twin.playerId));
    expect(w.rng).toEqual(twin.rng);
  });

  it('gives a new world leaders known for what they lead', () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 7, scale: 0.05 });
    expect(checkInvariants(w)).toEqual([]);
    const [, most] = w.pack.params.fame.initial;
    const leaders = new Set(Object.values(w.companies).map((c) => c.ceoId));
    expect([...leaders].some((id) => fameOf(w, id) > most)).toBe(true);
  });

  it('is checked: a fame out of 0..1 is reported', () => {
    const w = mkWorld(1);
    const p = mkPerson(w);
    expect(checkInvariants(w)).toEqual([]);
    for (const wrong of [-0.01, 1.01, Number.NaN]) {
      p.repIndustry = wrong;
      expect(checkInvariants(w)).toEqual([`person ${p.id}: fame is ${wrong}`]);
    }
  });
});

const beliefs = ({ nameFactor, marketView, maturity, price }: Company) =>
  ({ nameFactor, marketView, maturity, price });

