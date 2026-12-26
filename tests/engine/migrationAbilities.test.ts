/**
 * Games saved before people had five abilities: everybody keeps the one they had, for every
 * post and for ever, and the companies go on exactly as with the engine they were saved by.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { abilityOf, originOf } from '../../src/engine/abilities';
import { syncBoard } from '../../src/engine/board';
import { holdersOf, transferShares } from '../../src/engine/captable';
import { setExtra, unpackColumns } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { totalCash } from '../../src/engine/ledger';
import { ABILITIES_FOR_OLD_GAMES, BOARD_FOR_OLD_GAMES, KNOWLEDGE_FOR_OLD_GAMES } from '../../src/engine/migrations/abilities';
import { addPlayer, applyCommand } from '../../src/engine/player';
import { onPlayerPurchase } from '../../src/engine/playerBooks';
import { deserialize, problemsInSave, SaveError, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { ABILITIES } from '../../src/engine/types';
import type { World } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { PLAYER } from './helpers';

const folder = new URL('../fixtures/', import.meta.url);
const names = readdirSync(folder).filter((name) => /^v[1-7]-/.test(name)).sort();
const textOf = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

/**
 * Made by the published engine of version 7, 9e248bf, with `scripts/make-old-save.ts`; so is the value below.
 */
const V7 = 'v7-9e248bf.vgsave';
/** What the engine that saved it makes of it after 200 days: of every company the accounts and what the market thinks. */
const V7_200_DAYS_ON = '3bc357abc4587c82b0b516a5b9daa1098babea8732a553831ea8498d7c8c3f66';

function economyOf(w: World): string {
  const companies = w.companyIds.map((id) => {
    const { revenueM, costsM, price, nameFactor, marketView, maturity } = w.companies[id]!;
    return [id, revenueM, costsM, price, nameFactor, marketView, maturity];
  });
  return createHash('sha256')
    .update(JSON.stringify({ companies, rng: w.rng, cash: totalCash(w), day: w.day }))
    .digest('hex');
}

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
/** The save read as it was written, its rows opened, before any migration. */
function asWritten(name: string): any {
  const raw = JSON.parse(textOf(name));
  unpackColumns(raw);
  return raw;
}

it('has saves of every published version, one with people in rows among them', () => {
  expect(new Set(names.map((name) => name[1]))).toEqual(new Set(['1', '2', '4', '5', '6', '7']));
  const { version, persons } = JSON.parse(textOf(V7));
  expect(version).toBe(7);
  for (const row of Object.values<any>(persons)) expect(row).toHaveLength(13);
});

describe.each(names)('%s', (name) => {
  it('leaves everybody the one ability they had, for every post, with no more to come', () => {
    const before = asWritten(name);
    const w = deserialize(textOf(name));
    expect(checkInvariants(w)).toEqual([]);
    let kept = 0;
    for (const p of Object.values(w.persons)) {
      const { skill } = before.persons[p.id] ?? { skill: p.flat };
      if (before.persons[p.id] !== undefined) kept += 1;
      expect(typeof skill).toBe('number');
      expect(p.flat, `person ${p.id}`).toBe(skill);
      for (const key of ['skill', 'abilities', 'schooling', 'raises']) expect(p).not.toHaveProperty(key);
      for (const ability of ABILITIES) expect(abilityOf(w, p.id, ability)).toEqual({ now: skill, max: skill });
      expect(originOf(w, p.id)).toBeNull();
    }
    expect(kept).toBeGreaterThan(20);
    const { knowledge, team, abilities } = w.pack.params;
    expect(abilities).toEqual(ABILITIES_FOR_OLD_GAMES);
    expect(knowledge).toMatchObject(KNOWLEDGE_FOR_OLD_GAMES);
    expect(team.board).toMatchObject(BOARD_FOR_OLD_GAMES);
    // Written out, not read from the step: what the published engine did without these numbers.
    // There 0.5 was the neutral ability of every formula, nobody grew, and a post showed nobody more.
    expect(abilities).toMatchObject({ grows: false, centre: 0.5 });
    expect(knowledge).toMatchObject({ postsSeeWithin: 'player', postStarsHalfWidth: 0.5, potentialExtraHalfWidth: 0.5 });
    expect(team.board.betterCeoStars).toBe(1);
    for (const point of w.player!.careerHistory) expect(point.abilities).toEqual(ABILITIES.map(() => w.persons[point.personId]!.flat));
  });

  it('has had each Chair since they sat down, or since it was opened if it had no boards', () => {
    const w = deserialize(textOf(name));
    const before = asWritten(name);
    let chairs = 0;
    for (const { id, board } of Object.values(w.companies)) {
      if (board === null) continue;
      expect(board.chairId === null, `company ${id}`).toBe(board.chairSinceDay === null);
      if (board.chairId === null) continue;
      chairs += 1;
      const had = before.companies[id].board;
      const since = had?.chairId === board.chairId ? had.seats.find((seat: any) => seat.personId === had.chairId).sinceDay : w.day;
      expect(board.chairSinceDay, `company ${id}`).toBe(since);
    }
    expect(chairs).toBeGreaterThan(5);
  });

  it('is the same once saved again', () => {
    const once = serialize(deserialize(textOf(name)));
    expect(serialize(deserialize(once))).toBe(once);
    expect(JSON.stringify(deserialize(once))).toBe(JSON.stringify(deserialize(textOf(name))));
  });

  it('whoever is born later has one ability too, and nobody\'s ever moves', () => {
    const w = deserialize(textOf(name));
    const before = new Map(Object.values(w.persons).map((p) => [p.id, p.flat]));
    advanceDays(w, 500);
    expect(problemsInSave(w)).toEqual([]);
    const newcomers = Object.values(w.persons).filter((p) => !before.has(p.id));
    expect(newcomers.length).toBeGreaterThan(0);
    for (const p of Object.values(w.persons)) {
      expect(p.abilities).toBeUndefined();
      expect(p.flat).toBe(before.get(p.id) ?? p.flat);
      expect(p.flat).toBeGreaterThanOrEqual(0.02);
    }
    expect(w.player!.careerHistory.at(-1)!.abilities).toHaveLength(ABILITIES.length);
  }, 60_000);
});

it('a game of version 7 goes on for 200 days to the same accounts as with its own engine', () => {
  const w = deserialize(textOf(V7));
  advanceDays(w, 200);
  expect(economyOf(w)).toBe(V7_200_DAYS_ON);
}, 60_000);

describe('refused, before a save and in one', () => {
  const world = () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 714, scale: 0.02 });
    addPlayer(w, PLAYER);
    return w;
  };
  const good = world();
  const [ceo] = Object.values(good.companies).map((c) => c.ceoId);
  const idle = Object.values(good.persons).find((p) => p.abilities === undefined)!.id;
  it.each<[string, (w: World) => void, string]>([
    ['nine numbers', (w) => w.persons[ceo!]!.abilities!.pop(), 'abilities'],
    ['a number that is not one', (w) => (w.persons[ceo!]!.abilities![3] = NaN), 'abilities'],
    ['one beyond the most', (w) => (w.persons[ceo!]!.abilities![7] = 1.2), 'abilities'],
    ['a present above its potential', (w) => (w.persons[ceo!]!.abilities![2] = w.persons[ceo!]!.abilities![7]! + 0.0001), 'more than they may become'],
    ['both one ability and five', (w) => (w.persons[ceo!]!.flat = 0.5), 'both'],
    ['one ability for ever, for somebody idle, in a game where they grow', (w) => (w.persons[idle]!.flat = 0.5), 'one ability for ever'],
    ['an ability finer than they are written', (w) => (w.persons[ceo!]!.abilities![0] = 0.12345), 'finer'],
    ['raises of somebody whose abilities are not written', (w) => (w.persons[idle]!.raises = { n: 1, day: w.day }), 'raised 1 times'],
    ['a raise on a day still to come', (w) => (w.persons[ceo!]!.raises = { n: 1, day: w.day + 1 }), 'raised 1 times'],
    ['a player without studies', (w) => delete w.persons[w.playerId!]!.schooling, 'studies are not written'],
    ['one ability that is not a part of 1', (w) => (w.persons[idle]!.flat = -0.1), 'flat'],
    ['a post and no abilities', (w) => delete w.persons[ceo!]!.abilities, 'not written'],
    ['a player with no abilities', (w) => delete w.persons[w.playerId!]!.abilities, 'not written'],
    ['an unknown level', (w) => (w.persons[w.playerId!]!.schooling!.level = 'laurea' as any), 'schooling.level'],
    ['an unknown field', (w) => (w.persons[w.playerId!]!.schooling!.field = 'cucina' as any), 'schooling.field'],
    ['a schooling that is not one', (w) => (w.persons[idle]!.schooling = 3 as any), 'schooling'],
    ['more raises than a life has', (w) => (w.persons[ceo!]!.raises = { n: 4, day: w.day }), 'raises.n'],
    ['a raise on no day', (w) => (w.persons[ceo!]!.raises = { n: 1, day: NaN }), 'raises.day'],
    ['a year of four abilities', (w) => w.player!.careerHistory.push({ day: w.day, personId: w.playerId!, fame: 0.1, abilities: [0, 0, 0, 0] }), 'careerHistory.0.abilities'],
    ['nobody\'s ability in a game where they do not grow', (w) => (w.pack.params.abilities.grows = false), 'no ability'],
  ])('%s', (_, damage, named) => {
    const w = structuredClone(good);
    expect(problemsInSave(w)).toEqual([]);
    damage(w);
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
    expect(() => deserialize(JSON.stringify(w))).toThrow(SaveError);
  });

  it.each<[string, (row: any[]) => void]>([
    ['a value too many', (row) => row.push(1)],
    ['something nobody knows beside the abilities', (row) => row.push({ talento: 1 })],
    ['abilities twice', (row) => row.push({ abilities: good.persons[ceo!]!.abilities })],
    ['nothing after the abilities', (row) => row.push({})],
    ['nothing where the abilities were', (row) => (row[12] = {})],
    ['an ability too few', (row) => (row[12] = row[12].slice(3))],
    ['part of one too many', (row) => (row[12] += '0')],
    ['a figure there is not', (row) => (row[12] = `${row[12].slice(0, 5)}.${row[12].slice(6)}`)],
    ['an ability beyond the most', (row) => (row[12] = `${row[12].slice(0, 27)}7pt`)],
    ['a present above its potential', (row) => (row[12] = `7ps${row[12].slice(3, 15)}000${row[12].slice(18)}`)],
    ['no record there', (row) => (row[12] = [0.5])],
    ['two values too few', (row) => row.splice(11)],
  ])('a row with %s', (_, damage) => {
    const raw = JSON.parse(serialize(good));
    damage(raw.persons[ceo!]);
    expect(() => deserialize(JSON.stringify(raw))).toThrow(SaveError);
  });

  it('an old game somebody of which had no ability', () => {
    const raw = JSON.parse(textOf(V7));
    (Object.values(raw.persons)[5] as any[])[9] = null;
    expect(() => deserialize(JSON.stringify(raw))).toThrow(SaveError);
    const plain = asWritten(V7);
    delete (Object.values(plain.persons)[5] as any).skill;
    expect(() => deserialize(JSON.stringify(plain))).toThrow(SaveError);
  });
});

it('writes whatever a person has, and reads it back in the same order', () => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: 715, scale: 0.02 });
  const id = addPlayer(w, PLAYER);
  setExtra(w.persons[id]!, 'raises', { n: 1, day: w.day });
  // The most and the least there can be, for who has nothing else to say.
  const idle = Object.values(w.persons).find((p) => p.abilities === undefined && p.deeds === undefined)!;
  idle.abilities = [0, 0.0001, 0.29, 0.57, 0.9999, 1, 1, 1, 1, 1];
  const { traits, kin, origin } = w.persons[id]!;
  const { persons } = JSON.parse(serialize(w));
  expect(persons[idle.id].slice(12)).toEqual(['00000128k4ec7pr7ps7ps7ps7ps7ps']);
  expect(persons[id].slice(13)).toEqual([{ schooling: w.persons[id]!.schooling, raises: { n: 1, day: w.day }, traits, kin, origin }]);
  expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  expect(JSON.stringify(deserialize(JSON.stringify(w)))).toBe(JSON.stringify(w));
});

it('writes every ability there can be, and gets it back', () => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: 715, scale: 0.02 });
  const [p] = Object.values(w.persons);
  const persons = Object.fromEntries(Array.from({ length: 2001 }, (_, id) => {
    const five = Array.from({ length: 5 }, (_, i) => Math.min(10_000, 5 * id + i) / 10_000);
    return [id, { ...p!, id, abilities: [...five, ...five] }];
  }));
  const raw = JSON.parse(serialize({ ...w, persons }));
  for (const row of Object.values<any>(raw.persons)) expect(row[12]).toHaveLength(30);
  unpackColumns(raw);
  expect(JSON.stringify(raw.persons)).toBe(JSON.stringify(Object.fromEntries(
    Object.entries(persons).map(([id, person]) => [id, { ...person, schooling: undefined, flat: undefined }]),
  )));
});
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Whom 9e248bf puts at the head of each company when the player, given six tenths of it, has its CEO
 * removed: by a script that did the same with that engine. 197 and the two 253 had gone another way.
 */
const NEW_CEOS: [string, Record<number, number>][] = [
  ['v6-f0413f1.vgsave', { 123: 1580, 197: 1614, 253: 1233 }],
  [V7, { 97: 824, 253: 1036 }],
];

it.each(NEW_CEOS)('%s: a company whose board the player has come to control takes the CEO it would have taken', (name, expected) => {
  const saved = deserialize(textOf(name));
  for (const [key, ceoId] of Object.entries(expected)) {
    const w = structuredClone(saved);
    const c = w.companies[Number(key)]!;
    const player = w.playerId!;
    const former = c.ceoId;
    let missing = Math.ceil(c.sharesOutstanding * 0.6) - (c.shares[player] ?? 0);
    for (const { holderId, shares } of holdersOf(w, c.id)) {
      if (holderId === player || missing <= 0) continue;
      transferShares(w, c.id, holderId, player, Math.min(missing, shares));
      missing -= shares;
    }
    syncBoard(w, c);
    onPlayerPurchase(w, player, c.id, 100_000_00);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo' })).toEqual({ ok: true });
    for (let day = 0; day < 200 && c.ceoId === former; day++) {
      for (const motionId of [...c.pendingMotionIds]) applyCommand(w, { c: 'castVote', motionId, vote: 'yes' });
      advanceDays(w, 1);
    }
    expect(c.ceoId, `company ${key}`).toBe(ceoId);
  }
}, 120_000);
