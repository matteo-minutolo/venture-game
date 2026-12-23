/**
 * Games saved before companies had a team: real saves of every published version open
 * with boards, executives, a course and fame to come, and with the accounts they began with.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { totalCash } from '../../src/engine/ledger';
import { FAME_FOR_OLD_GAMES, TEAM_FOR_OLD_GAMES } from '../../src/engine/migrations/team';
import { deserialize, migrations, SAVE_VERSION } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { TEAM_VERSION } from '../../src/engine/upgrade';

const folder = new URL('../fixtures/', import.meta.url);
const fixtures = readdirSync(folder).filter((name) => name.endsWith('.vgsave')).sort();
const read = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
/** The save as every migration before this one leaves it. */
function beforeTeams(name: string): any {
  let raw = JSON.parse(read(name));
  for (let v = raw.version; v < TEAM_VERSION - 1; v++) raw = migrations[v]!(raw);
  return raw;
}

it('has a real save of every published version', () => {
  expect(fixtures.map((name) => JSON.parse(read(name)).version)).toEqual([1, 2, 4, 5]);
  expect(SAVE_VERSION).toBe(TEAM_VERSION);
});

describe.each(fixtures)('%s', (name) => {
  it(`opens a real save of ${name}`, () => {
    const w = deserialize(read(name));
    expect(w.version).toBe(SAVE_VERSION);
    expect(checkInvariants(w)).toEqual([]);
    const { team, fame, ...before } = w.pack.params;
    expect(team).toEqual(TEAM_FOR_OLD_GAMES);
    expect(fame).toEqual(FAME_FOR_OLD_GAMES);
    // Model, knowledge and every other number it had: none has moved.
    expect(before).toEqual(beforeTeams(name).pack.params);
  });

  it('keeps the player\'s money and shares', () => {
    const raw = JSON.parse(read(name));
    const w = deserialize(read(name));
    const player = w.playerId!;
    expect(player).toBe(raw.playerId);
    expect(w.cash[player]).toBe(raw.cash[player]);
    const held = (companies: Record<string, any>) => Object.values(companies)
      .flatMap((c) => (c.shares[player] === undefined ? [] : [[c.id, c.shares[player]]]));
    expect(held(raw.companies).length).toBeGreaterThan(0);
    expect(held(w.companies)).toEqual(held(raw.companies));
  });

  it('moves no price on the day it is opened', () => {
    const before = beforeTeams(name);
    const w = deserialize(read(name));
    const beliefs = (companies: Record<string, any>) => Object.values(companies)
      .map((c) => [c.id, c.nameFactor, c.marketView, c.maturity, c.price]);
    expect(beliefs(w.companies)).toEqual(beliefs(before.companies));
    expect(Object.values(w.companies).map((c) => c.history)).toEqual(Object.values<any>(before.companies).map((c) => c.history));
    expect(w.markets).toEqual(before.markets);
    if (JSON.parse(read(name)).version <= 2) {
      // Games where the name of a company and the opinion of the stock market cost nothing.
      for (const c of Object.values(w.companies)) {
        expect([c.nameFactor, c.marketView]).toEqual([1, 1]);
        expect([0, 1]).toContain(c.maturity);
      }
    }
  });

  it('gives everybody a fame and every company a course', () => {
    const w = deserialize(read(name));
    const living = Object.values(w.persons).filter((p) => p.deathDay === null);
    for (const p of living) {
      expect(p.repIndustry).toBeGreaterThanOrEqual(0);
      expect(p.repIndustry).toBeLessThanOrEqual(1);
    }
    expect(new Set(living.map((p) => p.repIndustry)).size).toBeGreaterThan(living.length / 2);
    expect(w.persons[w.playerId!]!.repIndustry).toBe(FAME_FOR_OLD_GAMES.initial[0]);
    // Whoever leads a company with a past is better known than a newcomer can be.
    const [, most] = FAME_FOR_OLD_GAMES.initial;
    expect(Object.values(w.companies).some((c) => w.persons[c.ceoId]!.repIndustry > most)).toBe(true);
    const leaders = new Set(Object.values(w.companies).map((c) => c.ceoId));
    for (const p of living) if (!leaders.has(p.id)) expect(p.repIndustry).toBeLessThanOrEqual(most);
    for (const c of Object.values(w.companies)) {
      expect(c.course).toBe('balance');
      expect(c.ceoSinceDay).toBeLessThanOrEqual(w.day);
      expect(c.ceoSinceDay).toBeGreaterThanOrEqual(c.foundedDay);
      expect([c.ceoPayM, c.board]).toEqual([0, null]);
      expect(c.execs).toEqual({ finance: null, operations: null, commercial: null, product: null });
    }
    expect(w.talent).toEqual([]);
    expect(w.player!.careerHistory).toEqual([]);
  });

  it('keeps every post there was, by person', () => {
    const raw = JSON.parse(read(name));
    const w = deserialize(read(name));
    const order = (a: any, b: any) => a.personId - b.personId || a.companyId - b.companyId;
    const before = raw.roles.map((r: any) => ({ ...r, area: null })).sort(order);
    expect(Object.values(w.roles).flat()).toEqual(before);
    for (const m of Object.values(w.motions)) {
      expect(m).toMatchObject({ body: 'assembly', votingFromDay: m.openedDay, deferredOnce: false, backers: [], order: 0 });
    }
    for (const r of Object.values(w.rounds)) expect(r).toMatchObject({ seatOffered: false, seatRequests: [] });
  });

  it('opens the same way twice', () => {
    expect(JSON.stringify(deserialize(read(name)))).toBe(JSON.stringify(deserialize(read(name))));
  });

  it('goes on for two years', () => {
    const w = deserialize(read(name));
    const params = structuredClone(w.pack.params);
    for (let month = 0; month < 24; month++) {
      advanceDays(w, 30);
      expect(checkInvariants(w), `month ${month}`).toEqual([]);
    }
    expect(totalCash(w)).toBe(0);
    expect(w.pack.params).toEqual(params);
  }, 120_000);
});
/* eslint-enable @typescript-eslint/no-explicit-any */

it('the neutral defaults have the shape of the pack of today', () => {
  const raw = structuredClone(rawFittizioIt);
  Object.assign(raw.params, { team: TEAM_FOR_OLD_GAMES, fame: FAME_FOR_OLD_GAMES });
  expect(() => loadDataPack(raw)).not.toThrow();

  const still = { idea: 0, seed: 0, early: 0, growth: 0, mature: 0, decline: 0 };
  const plain = { growthM: 0, costs: 1, noise: 1 };
  const neutral = {
    execSalaryM: still,
    ceoPayM: still,
    salaryPerStar: 0,
    grantProbability: 0,
    vacantEffect: 1,
    effects: {
      commercialGrowth: 0, fameGrowth: 0, operationsCosts: 0, financeOverhead: 0, financeRoundPrice: 0,
      productDriftM: 0, fameConviction: 0, chairFameWeight: 0.3,
    },
    course: { growth: plain, balance: plain, profit: plain },
  };
  expect(TEAM_FOR_OLD_GAMES).toMatchObject(neutral);
  // Who sits where is as in a game of today. This half holds until the pack changes
  // after release: then it is deleted, not the literals.
  const { team, fame } = loadDataPack(rawFittizioIt).params;
  expect({ ...TEAM_FOR_OLD_GAMES, ...neutral, effects: team.effects })
    .toEqual({ ...team, ...neutral, effects: team.effects });
  expect(TEAM_FOR_OLD_GAMES.effects.chairFameWeight).toBe(team.effects.chairFameWeight);
  expect(FAME_FOR_OLD_GAMES).toEqual(fame);
});

it('does not share its numbers between the games it opens', () => {
  const [a, b] = [deserialize(read(fixtures[0]!)), deserialize(read(fixtures[0]!))];
  a.pack.params.team.attentionLimit = 1;
  a.pack.params.fame.initial[0] = 1;
  expect(b.pack.params.team.attentionLimit).toBe(100);
  expect(TEAM_FOR_OLD_GAMES.attentionLimit).toBe(100);
  expect(FAME_FOR_OLD_GAMES.initial[0]).toBe(0.1);
});
