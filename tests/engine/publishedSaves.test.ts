/**
 * Saves made by the versions that were published, with their own engines: whatever
 * changes, they must open and go on. `v1` is of commit eaf46b6, `v2` of 7c29552:
 * both hold a player with eleven companies and one share for sale. `v4` is of 5237c85,
 * the last of layer 1, `v5` of f7bf1d2, the last before companies had a team, and `v6` of
 * f0413f1, the first with teams and boards.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { controllerOf, seatsOf } from '../../src/engine/board';
import { loadDataPack } from '../../src/engine/datapack';
import { fameSalesM } from '../../src/engine/fame';
import { isBoardVoting } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { isHouseKinId } from '../../src/engine/kinIds';
import { applyCommand } from '../../src/engine/player';
import { deserialize, SAVE_VERSION, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import type { World } from '../../src/engine/types';
import { facesView, identitiesView, personView, portfolioView, rankingsView, rulesView } from '../../src/engine/views';
import { careerView } from '../../src/engine/views/career';
import { createWorld } from '../../src/engine/worldgen';
import { unknownToAll } from './playOn';

const textOf = (name: string) =>
  gunzipSync(readFileSync(new URL(`../fixtures/${name}.vgsave`, import.meta.url))).toString('utf8');

/** Whether everything in `old` is still there with the same value in `now`, which may have more. */
function keeps(old: unknown, now: unknown): boolean {
  if (typeof old !== 'object' || old === null) return Object.is(old, now);
  if (typeof now !== 'object' || now === null) return false;
  return Object.entries(old).every(([key, value]) => keeps(value, (now as Record<string, unknown>)[key]));
}

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
/**
 * Takes from the save of before whoever the game lets go on opening it, having checked that
 * it may: the dead, unless they mattered, and people with no part in anything. Of the dead
 * who are still named their name and dates stay.
 */
function withoutTheForgotten(raw: any, w: World): any {
  // The one ability of each has another name, and counts for all five.
  for (const [id, { skill, ...p }] of Object.entries<any>(raw.persons)) raw.persons[id] = { ...p, flat: skill };
  for (const point of raw.player.careerHistory ?? []) {
    point.abilities = Array(5).fill(point.skill);
    delete point.skill;
  }
  for (const [id, p] of Object.entries<any>(raw.persons)) {
    if (w.persons[Number(id)] !== undefined) continue;
    expect([raw.holdings[id], raw.investorProfiles[id], raw.talent?.includes(p.id) ?? false, p.isPlayer]).toEqual([undefined, undefined, false, false]);
    const past = w.past[Number(id)];
    if (past === undefined) expect(raw.news.some((n: any) => n.personId === p.id)).toBe(false);
    else expect(p).toMatchObject({ firstName: past.firstName, lastName: past.lastName, birthDay: past.birthDay, deathDay: past.deathDay });
    if (p.deathDay !== null) expect(raw.cash[id] ?? 0).toBe(0);
    else raw.cash[0] += raw.cash[id] ?? 0;
    raw.families[p.familyId].memberIds = raw.families[p.familyId].memberIds.filter((other: number) => other !== p.id);
    delete raw.cash[id];
    delete raw.persons[id];
  }
  for (const [id, family] of Object.entries<any>(raw.families)) {
    if (w.families[Number(id)] !== undefined) continue;
    expect(family.memberIds).toEqual([]);
    delete raw.families[id];
  }
  return raw;
}

/** The posts of a save of before, as they are kept now: by person, each with no area. */
const postsOf = (roles: any[]) => roles
  .map((r) => ({ ...r, area: null }))
  .sort((a, b) => a.personId - b.personId || a.companyId - b.companyId);

describe.each([
  ['v1-eaf46b6', 1, 11], ['v2-7c29552', 2, 11], ['v4-5237c85', 4, 14], ['v5-f7bf1d2', 5, 1],
])('a save of %s', (name, version, held) => {
  const text = textOf(name);

  it('opens with all that was in it', () => {
    const raw = JSON.parse(text);
    expect(raw.version).toBe(version);
    const w = deserialize(text);
    expect(w.version).toBe(SAVE_VERSION);
    delete raw.version;
    if (version < 4) {
      // Of listed companies it held their hidden worth, not their prices: the chart starts again.
      for (const c of Object.values<any>(raw.companies)) {
        if (c.listed) for (const p of c.history) p.valuation = 0;
      }
    }
    // Posts are kept by person now: the same ones, each with no area. And every company with a
    // shareholder who is not a founder has a board, filled on opening: its seats are posts too.
    const sits = (role: { kind: string }) => role.kind === 'director' || role.kind === 'chair';
    expect(Object.values(w.roles).flat().filter((role) => !sits(role))).toEqual(postsOf(raw.roles));
    expect(Object.values(w.roles).flat().filter(sits).length).toBeGreaterThan(0);
    delete raw.roles;
    // Fame was 0 for everybody and nothing read it: the living have one now.
    for (const p of Object.values<any>(raw.persons)) {
      expect(p.repIndustry).toBe(0);
      if (p.deathDay === null) delete p.repIndustry;
    }
    // Opening it brings people open to a post, about one for every two companies, for the
    // companies to hire from: new people, who are nobody's relatives and hold nothing. Making
    // them draws from the generator and takes ids. The boards take their directors among them,
    // and a new person when none of the few a board looks at has the time: those come after.
    const newcomers = Object.keys(w.persons).map(Number).filter((id) => raw.persons[id] === undefined);
    const pool = Math.ceil(w.pack.params.team.talentPerCompany * w.companyIds.length);
    expect(newcomers.slice(0, pool)).toEqual(w.talent);
    expect(newcomers.length - pool).toBeLessThan(pool / 2);
    for (const id of newcomers) {
      expect(id).toBeGreaterThanOrEqual(raw.nextId);
      expect([w.cash[id], w.holdings[id]]).toEqual([undefined, undefined]);
      expect((w.roles[id] ?? []).filter((role) => !sits(role))).toEqual([]);
    }
    for (const id of newcomers.slice(pool)) expect(w.roles[id]).toBeDefined();
    // Where the player has a fifth of a company or more, a seat on its board is theirs from the
    // opening, and they are told: news of today, after all those there were.
    const seats = w.news.slice(raw.news.length);
    for (const entry of seats) {
      expect(entry).toMatchObject({ kind: 'seatChanged', day: w.day, concernsPlayer: true, data: { change: 'gained' } });
      expect(w.companies[entry.companyId!]!.board!.seats.some((seat) => seat.personId === w.playerId)).toBe(true);
    }
    expect(seats).toHaveLength(Object.values(w.companies).filter((c) => c.shares[w.playerId!]! * 5 >= c.sharesOutstanding).length);
    expect(w.playerNewsCount).toBe(raw.playerNewsCount + seats.length);
    delete raw.playerNewsCount;
    delete raw.rng;
    delete raw.nextId;
    expect(Object.keys(w.persons).length).toBeLessThan(Object.keys(raw.persons).length);
    expect(keeps(withoutTheForgotten(raw, w), unknownToAll(w))).toBe(true);
    expect(portfolioView(w, w.playerId!)).toHaveLength(held);
    expect(w.settings.pauseThreshold).toBe(0.01);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  });

  // Later games have a price of the name: how they go on is in migrationTeam.test.ts.
  if (version > 2) return;

  it('goes on with the economy it began with, where names cost nothing', () => {
    const w = deserialize(text);
    const { params } = structuredClone(w.pack);
    advanceDays(w, 400);
    expect(checkInvariants(w)).toEqual([]);
    expect(w.pack.params).toEqual(params);
    expect(w.companyIds.every((id) => w.companies[id]!.nameFactor === 1)).toBe(true);
    const { listings } = w.player!;
    for (const id of Object.keys(listings).map(Number)) {
      expect(applyCommand(w, { c: 'cancelListing', listingId: id })).toEqual({ ok: true });
    }
  }, 30_000);
});

describe('a save of v6-f0413f1, whose boards did not follow the majority of the shares', () => {
  const text = textOf('v6-f0413f1');
  /** Whoever has more than half of the shares, on boards that are not voting: seats against size. */
  const controlled = (w: World) => w.companyIds.map((id) => w.companies[id]!)
    .filter((c) => c.board !== null && !isBoardVoting(w, c))
    .flatMap((c) => {
      const holder = controllerOf(c.shares, c.sharesOutstanding);
      return holder === null ? [] : [2 * seatsOf(c, holder) > c.board!.size];
    });

  it('opens with all that was in it, and its boards follow the rule from that day', () => {
    const raw = JSON.parse(text);
    expect(raw.version).toBe(6);
    expect(controlled(raw as World)).toContain(false);
    const w = deserialize(text);
    expect(w.version).toBe(SAVE_VERSION);
    expect(controlled(w).length).toBeGreaterThan(5);
    expect(controlled(w)).not.toContain(false);
    expect(checkInvariants(w)).toEqual([]);
    // Who sits where, who is new to the world to sit there, and what the player is told of it: nothing else has moved.
    for (const key of ['version', 'roles', 'rng', 'nextId', 'playerNewsCount']) delete raw[key];
    for (const c of Object.values<any>(raw.companies)) delete c.board;
    // What fame brings is a table by stars now: the one that says what its numbers said, by month and against
    // somebody of average fame, within a third of a per cent.
    const { fameGrowth, fameGrowthUpTo } = raw.pack.params.team.effects;
    expect([fameGrowth, fameGrowthUpTo]).toEqual([0.05, 0.6]);
    for (let fame = 0; fame <= 1; fame += 0.05) {
      const before = fameGrowth * (Math.min(fame, fameGrowthUpTo) - 0.3);
      expect(Math.abs(fameSalesM(w, fame) - fameSalesM(w, 0.3) - before), `fame ${fame}`).toBeLessThan(0.0035);
    }
    expect(w.pack.params.fame.gainAtTop).toBe(1);
    delete raw.pack.params.team.effects.fameGrowth;
    delete raw.pack.params.team.effects.fameGrowthUpTo;
    // Whoever left a seat has withdrawn their vote.
    for (const m of Object.values<any>(raw.motions)) if (m.body === 'board' && m.status === 'open') delete m.votes;
    expect(Object.keys(w.persons).length).toBeLessThan(Object.keys(raw.persons).length);
    expect(keeps(withoutTheForgotten(raw, w), unknownToAll(w))).toBe(true);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  });

  it('goes on for a year with its own numbers', () => {
    const w = deserialize(text);
    const { params } = structuredClone(w.pack);
    advanceDays(w, 400);
    expect(checkInvariants(w)).toEqual([]);
    expect(w.pack.params).toEqual(params);
    expect(controlled(w)).not.toContain(false);
  }, 60_000);
});
/* eslint-enable @typescript-eslint/no-explicit-any */

it('a game of the first version with teams says that fame does not get harder near the top, and a new one that it does', () => {
  expect(rulesView(deserialize(textOf('v6-f0413f1'))).fameGetsHarder).toBe(false);
  expect(rulesView(createWorld(loadDataPack(rawFittizioIt), { seed: 1, scale: 0.02 })).fameGetsHarder).toBe(true);
});

/**
 * Not of a published version: made on 24 December 2026 by the first engine with names from a file (all made up).
 * Until version 7 is published it may be made again, with `scripts/make-old-save.ts`.
 */
describe('a save with names from a file', () => {
  const text = textOf('v7-nomi');

  it('opens with them, goes on, and is the same once saved again', () => {
    const { identities } = JSON.parse(text) as World;
    const w = deserialize(text);
    expect(w.identities).toEqual(identities);
    const [id] = Object.keys(identities!.companies).map(Number);
    expect(w.companies[id!]!.name).toMatch(/^Zorblax \d+$/);
    expect(identitiesView(w)).toMatchObject({ packId: 'mondo-di-prova' });
    advanceDays(w, 60);
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  });
});

/** Every save there is, of a version published or about to be: with faces nothing more is kept, and nothing is moved by looking. */
it.each(readdirSync(new URL('../fixtures/', import.meta.url)).map((file) => file.replace('.vgsave', '')))('the game of %s shows the faces and the lives of its people, and is saved as it was', (name) => {
  const w = deserialize(textOf(name));
  const before = serialize(w);
  const me = w.playerId!;
  const ids = [...new Set([...rankingsView(w, me, 'persons', 100).rows.map((row) => row.id), me, ...Object.keys(w.past).map(Number).slice(0, 20)])];
  const faces = facesView(w, ids);
  expect(faces.map(([id]) => id)).toEqual(ids);
  for (const id of ids) {
    const card = personView(w, me, id)!;
    // Of who has the name of a real person nothing is told of before the game began.
    if (card.toldFrom === null) expect(card.life[0], `${name} ${id}`).toMatchObject({ kind: 'born' });
    else expect(card.life.filter(({ year }) => year < card.toldFrom!), `${name} ${id}`).toEqual([]);
    const look = faces.find(([other]) => other === id)![1];
    // Whoever has the name of a real person has no invented face.
    expect(look === null).toBe(card.realName === 'whole');
    expect(card.toldFrom === null).toBe(look !== null);
  }
  careerView(w, me);
  expect(serialize(w)).toBe(before);
  // Of the pack there is what a card does: to sign a contract for one's face.
  expect(before.replaceAll('"k":"face"', '')).not.toMatch(/"(face|life)"/);
  // Only a player who has chosen a character has a face of their own, and their parents, who they married and their children one that goes with it.
  const { kin } = w.persons[me]!;
  // So have those born to the great families of the world.
  const chosen = Object.values({ ...w.past, ...w.persons }).filter(({ id, look }) => look !== undefined && !isHouseKinId(id)).map(({ id }) => id);
  expect(chosen).toEqual(kin === undefined ? [] : [me, ...kin.parents, ...kin.partners, ...kin.children].sort((a, b) => a - b));
});
