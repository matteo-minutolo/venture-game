/** What others can tell of the five abilities of a person, and what a post in a company lets one see from inside. */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { abilityOf, originOf } from '../../src/engine/abilities';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { openMotion } from '../../src/engine/governance';
import {
  abilityStars, abilityView, accessOf, averagePersonStars, estimate, eyesOn, potentialStars, stars, starsAbove,
} from '../../src/engine/knowledge';
import type { AbilityView, StarRange } from '../../src/engine/knowledge';
import { transfer } from '../../src/engine/ledger';
import { salaryFor } from '../../src/engine/pay';
import { addPlayer } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { addRole, holdsPost, removeRole } from '../../src/engine/roles';
import { deserialize } from '../../src/engine/save';
import { governanceView } from '../../src/engine/teamViews';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Company, Id, Person, World } from '../../src/engine/types';
import { companyView, decisionsView, personView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { mkBoard, mkCompany, mkFund, mkPerson, mkTeam, mkWorld, PLAYER, withPlayer } from './helpers';

const YEAR = 366;
const middle = ({ low, high }: StarRange) => (low + high) / 2;
const inStars = (value: number) => 1 + 4 * value;

/** Somebody with five abilities and five potentials of their own, spread over the whole scale. */
function mkVaried(w: World, i: number): Person {
  const now = ABILITIES.map((_, k) => 0.02 + (0.96 * ((i * 37 + k * 211) % 500)) / 499);
  const max = now.map((value, k) => value + (0.98 - value) * (((i * 53 + k * 97) % 101) / 100));
  return mkPerson(w, { abilities: [...now, ...max] });
}

/** A company led by the person and held by somebody else. */
function ledBy(w: World, ceoId: Id, over: Partial<Company> = {}): Company {
  const c = mkCompany(w, { ceoId, foundedDay: w.day - 10 * YEAR, ...over });
  issueShares(w, c.id, mkPerson(w).id, 980_000);
  return c;
}

/** Gives the holder 2% of the company, since that many years. */
function giveShares(w: World, c: Company, holderId: Id, years = 0): void {
  issueShares(w, c.id, holderId, 20_000);
  w.heldSince[`${holderId}:${c.id}`] = w.day - years * YEAR;
}

const seat = (w: World, c: Company, personId: Id) =>
  addRole(w, { personId, companyId: c.id, kind: 'director', area: null, sinceDay: w.day });

const fixtures = () => readdirSync(new URL('../fixtures/', import.meta.url)).filter((name) => /^v[1-7]-[0-9a-f]{7}\.vgsave$/.test(name));
const open = (name: string) =>
  deserialize(gunzipSync(readFileSync(new URL(`../fixtures/${name}`, import.meta.url))).toString('utf8'));

describe('the five abilities, as others see them', () => {
  it('holds the truth, at least a star wide', () => {
    const w = withPlayer('medium');
    const [holder, senior, insider] = [mkFund(w).id, mkFund(w).id, mkPerson(w).id];
    const rng = JSON.stringify(w.rng);
    for (let i = 0; i < 500; i++) {
      const { id } = mkVaried(w, i);
      const c = ledBy(w, id, { ceoSinceDay: w.day - 5 * YEAR });
      giveShares(w, c, holder);
      giveShares(w, c, senior, 5);
      seat(w, c, insider);
      for (const observer of [WORLD, w.playerId!, holder, senior, insider, id]) {
        for (const ability of ABILITIES) {
          const { now, max } = abilityOf(w, id, ability);
          for (const [value, { low, high }] of [
            [now, abilityStars(w, observer, id, ability)], [max, potentialStars(w, observer, id, ability)],
          ] as const) {
            expect([low * 2, high * 2].every(Number.isInteger)).toBe(true);
            expect(low).toBeGreaterThanOrEqual(1);
            expect(high).toBeLessThanOrEqual(5);
            expect(high - low).toBeGreaterThanOrEqual(1);
            expect(low).toBeLessThanOrEqual(inStars(value) + 1e-9);
            expect(high).toBeGreaterThanOrEqual(inStars(value) - 1e-9);
          }
        }
      }
    }
    expect(JSON.stringify(w.rng)).toBe(rng);
  }, 30_000);

  it('shows a potential never below the ability', () => {
    const w = withPlayer('medium');
    let further = 0;
    for (let i = 0; i < 500; i++) {
      const { id } = mkVaried(w, i);
      for (const observer of [WORLD, w.playerId!, id]) {
        for (const ability of ABILITIES) {
          const { at, upTo } = abilityView(w, observer, id, ability);
          expect([at * 2, upTo * 2].every(Number.isInteger)).toBe(true);
          expect(at).toBeGreaterThanOrEqual(1);
          expect(upTo).toBeGreaterThanOrEqual(at);
          expect(upTo).toBeLessThanOrEqual(5);
          if (upTo > at) further += 1;
        }
      }
    }
    expect(further).toBeGreaterThan(2_000);
  });

  it('draws each ability and each potential apart, and that of leading as before', () => {
    const w = mkWorld(1);
    // All alike in truth, and in the middle of the scale: what differs is the draw.
    const ids = Array.from({ length: 200 }, () => mkPerson(w, { skill: 0.5 }).id);
    const columns = [abilityStars, potentialStars].flatMap((see) =>
      ABILITIES.map((ability) => JSON.stringify(ids.map((id) => middle(see(w, WORLD, id, ability))))));
    expect(new Set(columns).size).toBe(10);
    // As the published engine drew the one opinion there was: at index 2, up to a star and a quarter either way of the truth.
    for (const id of ids) {
      const centre = 3 + 1.25 * (2 * hash01(w.seed, WORLD, id, 2, 0) - 1);
      const half = (x: number) => Math.min(5, Math.max(1, Math.round(x * 2) / 2));
      expect(abilityStars(w, WORLD, id, 'lead')).toEqual({ low: half(centre - 1.5), high: half(centre + 1.5) });
    }
  });

  it('the word tells how close one looks and nothing else', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const words = [0.05, 0.95].map((skill) => {
      const { id } = mkPerson(w, { skill });
      const said = [abilityView(w, player, id, 'product').sureness];
      const c = ledBy(w, id, { ceoSinceDay: w.day - 5 * YEAR });
      said.push(abilityView(w, player, id, 'product').sureness);
      giveShares(w, c, player);
      w.player!.insiderSince[c.id] = w.day;
      said.push(abilityView(w, player, id, 'product').sureness);
      w.player!.insiderSince[c.id] = w.day - 4 * YEAR;
      said.push(abilityView(w, player, id, 'product').sureness);
      w.player!.insiderSince[c.id] = w.day;
      seat(w, c, player);
      for (const ability of ABILITIES) said.push(abilityView(w, player, id, ability).sureness);
      return said;
    });
    expect(words[0]).toEqual(['uncertain', 'uncertain', 'good', 'well', ...ABILITIES.map(() => 'well')]);
    expect(words[1]).toEqual(words[0]);
  });

  it('five opinions of a person of an old game are one opinion', () => {
    const w = open('v7-9e248bf.vgsave');
    const player = w.playerId!;
    const ids = Object.keys(w.persons).map(Number).slice(0, 300);
    for (const observer of [player, WORLD]) {
      for (const id of [player, ...ids]) {
        const [first, ...others] = ABILITIES.map((ability) => abilityView(w, observer, id, ability));
        const { at, upTo, sureness } = first!;
        // Nor is the potential a second look at the same number, through a wider range.
        expect(upTo).toBe(at);
        for (const other of others) expect(other).toMatchObject({ at, upTo, sureness });
        for (const ability of ABILITIES) expect(potentialStars(w, observer, id, ability)).toEqual(abilityStars(w, observer, id, 'lead'));
      }
    }
  });

  it('the player knows what they can do exactly, and how far they can go only in a game begun before characters', () => {
    let off = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const w = withPlayer('medium', { world: mkWorld(seed) });
      const player = w.playerId!;
      // Who has made their own character was shown it when they chose.
      for (const ability of ABILITIES) {
        expect(abilityView(w, player, player, ability).upTo).toBe(Math.round(inStars(abilityOf(w, player, ability).max) * 2) / 2);
      }
      setExtra(w.persons[player]!, 'origin', undefined);
      for (const ability of ABILITIES) {
        const { now, max } = abilityOf(w, player, ability);
        const own = Math.round(inStars(now) * 2) / 2;
        expect(abilityStars(w, player, player, ability)).toEqual({ low: own, high: own });
        const view = abilityView(w, player, player, ability);
        expect(view).toMatchObject({ at: own, sureness: 'exact' });
        const potential = potentialStars(w, player, player, ability);
        expect(potential.high - potential.low).toBeGreaterThanOrEqual(1);
        if (view.upTo !== Math.round(inStars(max) * 2) / 2) off += 1;
        // Everybody else sees a range of both.
        expect(abilityView(w, WORLD, player, ability).sureness).toBe('uncertain');
      }
    }
    expect(off).toBeGreaterThan(50);
  });
});

describe('what counts as average', () => {
  it('is one number, for how a company grows and for what others make of who leads it', () => {
    const w = mkWorld(712);
    // The middle of the scale only where abilities do not grow; of a business always.
    w.pack.params.abilities.centre = 0.5;
    expect(averagePersonStars(w)).toBe(3);
    const c = ledBy(w, mkPerson(w).id);
    const [business, leader] = [starsAbove(w, WORLD, c, 'quality'), starsAbove(w, WORLD, c, 'ceo')];
    const pay = salaryFor(w, c, c.ceoId, 'ceo');
    w.pack.params.abilities.centre = 0.45;
    expect(averagePersonStars(w)).toBeCloseTo(2.8, 12);
    expect(starsAbove(w, WORLD, c, 'quality')).toBe(business);
    expect(starsAbove(w, WORLD, c, 'ceo')).toBeCloseTo(leader + 0.2, 12);
    expect(salaryFor(w, c, c.ceoId, 'ceo')).toBeGreaterThan(pay);
  });
});

describe('the range that a view gives', () => {
  it('is the estimate of the ability of today, and its middle is what is shown', () => {
    const w = withPlayer('medium');
    for (let i = 0; i < 100; i++) {
      const { id } = mkVaried(w, i);
      const c = ledBy(w, id);
      if (i % 2 === 1) seat(w, c, w.playerId!);
      for (const observer of [WORLD, w.playerId!, id]) {
        for (const ability of ABILITIES) {
          const { range, at } = abilityView(w, observer, id, ability);
          expect(range).toEqual(abilityStars(w, observer, id, ability));
          expect(range.high - range.low).toBeGreaterThanOrEqual(1);
          expect(at).toBe(Math.round(middle(range) * 2) / 2);
        }
      }
    }
  });

  it('has equal ends only for what the player can do themself', () => {
    const w = withPlayer('medium');
    for (const { range, at } of personView(w, w.playerId!, w.playerId!)!.abilities) expect(range).toEqual({ low: at, high: at });
    for (const { range } of personView(w, WORLD, w.playerId!)!.abilities) expect(range.high - range.low).toBeGreaterThanOrEqual(1);
  });
});

describe('what a post lets one see', () => {
  const YEAR_OF_ACCOUNTS = (w: World) => Array.from({ length: 24 }, (_, i) => ({
    day: w.day - (24 - i) * 30, revenue: 1_000_00 * (i + 1), profit: 10_00 * (i + 1), cash: 0, valuation: 5_000_00,
  }));

  it('a director without shares reads the accounts, and no longer the day after leaving', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    w.day += 45;
    const c = ledBy(w, mkPerson(w).id, { stage: 'early', history: YEAR_OF_ACCOUNTS(w), revenueM: 24_000_00 });
    transfer(w, WORLD, c.id, 777_00, 'seed');
    const seen = () => {
      const { access, cash, row, history, employeesExact } = companyView(w, player, c.id);
      return { access, cash: cash!.exact, revenue: row!.revenueY.exact, months: history?.length ?? null, employeesExact };
    };
    const outside = { access: 'outsider', cash: false, revenue: false, months: null, employeesExact: false };
    expect(seen()).toEqual(outside);

    mkBoard(w, c, [player, mkPerson(w).id, mkPerson(w).id]);
    expect(holdsPost(w, player, c.id)).toBe(true);
    // Up to last month, not to the last quarter.
    expect(seen()).toEqual({ access: 'insider', cash: true, revenue: true, months: 24, employeesExact: true });
    expect(estimate(w, player, c, 'cash').low).toBe(777_00);
    // What it is worth stays an estimate, as for a holder.
    expect(estimate(w, player, c, 'valuation').exact).toBe(false);

    c.board = null;
    removeRole(w, player, c.id, 'director');
    w.day += 1;
    expect(seen()).toEqual(outside);
  });

  it('reads the accounts of a listed company up to today, like a holder', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    w.day += 80;
    const c = ledBy(w, mkPerson(w).id, { stage: 'mature', listed: true, price: 1_00, history: YEAR_OF_ACCOUNTS(w) });
    expect(accessOf(w, player, c)).toBe('listed');
    const published = estimate(w, player, c, 'revenueY').low;
    seat(w, c, player);
    expect(accessOf(w, player, c)).toBe('insider');
    expect(estimate(w, player, c, 'revenueY').low).toBeGreaterThan(published);
    expect(companyView(w, player, c.id).history!).toHaveLength(24);
  });

  it('is shown the votes of the shareholders, and not those of a board they do not sit on', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const c = ledBy(w, mkPerson(w).id, { stage: 'mature' });
    mkBoard(w, c, [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id]);
    openMotion(w, c.id, 'dividend', null, { total: 1_000_00 });
    openMotion(w, c.id, 'liquidation', null, {});
    const kinds = () => companyView(w, player, c.id).openMotions.map(({ kind }) => kind);
    expect(kinds()).toEqual([]);
    addRole(w, { personId: player, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
    expect(kinds()).toEqual(['liquidation']);
  });

  it('reads the items of a board in the order in which they are carried out', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const c = ledBy(w, mkPerson(w).id, { stage: 'mature' });
    mkBoard(w, c, [player, mkPerson(w).id, mkPerson(w).id], player);
    const [dividend, course, pay] = [
      openMotion(w, c.id, 'dividend', null, { total: 1_000_00 }, { atNextMeeting: true }),
      openMotion(w, c.id, 'course', null, { course: 0 }, { atNextMeeting: true }),
      openMotion(w, c.id, 'ceoPay', null, { payM: 1_000_00 }, { atNextMeeting: true }),
    ];
    const ids = () => [companyView(w, player, c.id).openMotions, decisionsView(w, player).board].map((all) => all.map(({ id }) => id));
    [dividend.order, course.order, pay.order] = [3, 1, 2];
    expect(ids()).toEqual([[course.id, pay.id, dividend.id], [course.id, pay.id, dividend.id]]);
    [dividend.order, course.order, pay.order] = [1, 2, 2];
    expect(ids()).toEqual([[dividend.id, course.id, pay.id], [dividend.id, course.id, pay.id]]);
  });

  it('sees the stars of the company and of who works there closely at once, with draws of its own', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    let [closer, moved] = [0, 0];
    for (let i = 0; i < 100; i++) {
      const c = ledBy(w, mkVaried(w, i).id, { quality: (i + 0.5) / 100 });
      const [exec] = mkTeam(w, c, (i + 0.5) / 100);
      const look = () => [
        stars(w, player, c, 'quality'), stars(w, player, c, 'ceo'), abilityStars(w, player, exec!.id, 'finance'),
      ];
      giveShares(w, c, player, 5);
      w.player!.insiderSince[c.id] = w.day - 5 * YEAR;
      const asHolder = look();
      seat(w, c, player);
      const inside = look();
      const width = ({ low, high }: StarRange) => high - low;
      for (const range of inside) expect(width(range)).toBeLessThanOrEqual(1.5);
      expect(stars(w, player, c, 'quality').low).toBeLessThanOrEqual(inStars(c.quality));
      if (inside.every((range) => width(range) <= 1.5)) closer += 1;
      if (JSON.stringify(inside) !== JSON.stringify(asHolder)) moved += 1;
    }
    expect(closer).toBe(100);
    // The draw is not that of a holder of many years.
    expect(moved).toBeGreaterThan(50);
  });

  it('is only the player in a game begun before posts let one see', () => {
    const w = withPlayer('medium');
    const c = ledBy(w, mkPerson(w).id);
    const { id } = mkPerson(w);
    seat(w, c, id);
    seat(w, c, w.playerId!);
    expect([accessOf(w, id, c), accessOf(w, w.playerId!, c)]).toEqual(['insider', 'insider']);
    w.pack.params.knowledge.postsSeeWithin = 'player';
    expect([accessOf(w, id, c), accessOf(w, w.playerId!, c)]).toEqual(['outsider', 'insider']);
    expect(abilityView(w, id, c.ceoId, 'lead').sureness).toBe('uncertain');
  });

  it('somebody run by the game sees themself the same with a post and without', () => {
    const w = mkWorld(1);
    for (let i = 0; i < 50; i++) {
      const { id } = mkVaried(w, i);
      const before = ABILITIES.map((ability) => abilityView(w, id, id, ability));
      ledBy(w, id);
      expect(ABILITIES.map((ability) => abilityView(w, id, id, ability))).toEqual(before);
      expect(before[0]!.sureness).toBe('well');
    }
  });

  it('looking twice, elsewhere or through a view sharpens nothing', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    for (let i = 0; i < 60; i++) {
      const { id } = mkVaried(w, i);
      // They lead one company and run the finance of another, which the player only sees from outside.
      const [led, served] = [ledBy(w, id), ledBy(w, mkPerson(w).id)];
      served.execs.finance = { personId: id, sinceDay: w.day, salaryM: 0 };
      addRole(w, { personId: id, companyId: served.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
      if (i % 3 === 1) giveShares(w, led, player);
      if (i % 3 === 2) seat(w, led, player);
      expect(eyesOn(w, player, served)).toBe(WORLD);

      const views: AbilityView[] = ABILITIES.map((ability) => abilityView(w, player, id, ability));
      const [lead, finance] = views;
      expect(personView(w, player, id)!.abilities).toEqual(views);
      expect(governanceView(w, player, led).ceo!.ability).toEqual(lead);
      expect(governanceView(w, player, served).execs.finance!.ability).toEqual(finance);
      w.day += 200;
      expect(personView(w, player, id)!.abilities).toEqual(views);
      w.day -= 200;
    }
  });
});

describe('the studies of a person', () => {
  it('are told of anybody, with nothing of what they have a gift for', () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 7, scale: 0.02 });
    const player = addPlayer(w, PLAYER);
    for (const id of [player, ...Object.keys(w.persons).slice(0, 200).map(Number)]) {
      const { level, field } = originOf(w, id)!;
      expect(personView(w, player, id)!.schooling).toEqual({ level, field });
      expect(personView(w, WORLD, id)!.schooling).toEqual({ level, field });
      expect(JSON.stringify(personView(w, player, id))).not.toContain('inclination');
    }
  }, 30_000);

  it('says nothing of the studies of a real person, of the dead, or in an old game', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const [real, kin, dead] = [mkPerson(w), mkPerson(w, { familyId: 77 }), mkPerson(w, { deathDay: w.day - 10 })];
    w.identities = {
      packId: 'real', title: 'Real', companies: {}, personIds: [real.id], familyIds: [77], drawnNames: {}, taken: { companies: [], people: [] },
    };
    expect(personView(w, player, real.id)!.schooling).toBeNull();
    // Only the surname is real: the game has made them up.
    expect(personView(w, player, kin.id)!.schooling).not.toBeNull();
    expect(personView(w, player, dead.id)).toMatchObject({ alive: false, schooling: null, abilities: [] });
    for (const name of fixtures()) {
      const old = open(name);
      for (const id of Object.keys(old.persons).slice(0, 50).map(Number)) {
        expect(personView(old, old.playerId!, id)!.schooling, name).toBeNull();
      }
    }
  }, 30_000);
});
