/**
 * Games saved before the player had a character: they go on exactly as they would have, in them traits will count for the
 * player alone, and nobody's abilities change. And what a save may hold of a character.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { applyCommand } from '../../src/engine/commands';
import { setExtra, unpackColumns } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { bornLook, lookOf } from '../../src/engine/looks';
import { prunePeople, rememberDeath } from '../../src/engine/memory';
import { CHARACTER_FOR_OLD_GAMES, TRAIT_CHOICES_FOR_OLD_GAMES } from '../../src/engine/migrations/character';
import { FAMILY_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/family';
import { ESTATE_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/estate';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { HOLDING_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/holding';
import { LIFE_EVENTS_FOR_OLD_GAMES, RELATIONS_FOR_OLD_GAMES } from '../../src/engine/migrations/relations';
import { addPlayer } from '../../src/engine/player';
import { deserialize, problemsInSave, SAVE_VERSION, SaveError, serialize } from '../../src/engine/save';
import { advanceDays, buryDead } from '../../src/engine/tick';
import type { Person, World } from '../../src/engine/types';
import { personView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { addCharacter, LOOK, mkPerson, NO_HOLDINGS, NO_LEGACY, HOUSE_FIELDS, NO_OTHER_HOUSES, NO_LIFE, PLAYER, smallWorld, withFamilies, withPlayer, withTraitChoices } from './helpers';
import { fingerprintOf10, founderMovesOf, playOn, withoutLives, unknownToAll } from './playOn';

const folder = new URL('../fixtures/', import.meta.url);
const names = readdirSync(folder).filter((name) => /^v([1-9]|10)-/.test(name)).sort();
const textOf = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

/**
 * Made with `scripts/make-old-save.ts … founder` by the engine of version 10 as it was published, 3590ae1: its player leads a company they have founded,
 * with a logo and shares kept for its executives, has founded another that somebody else leads, and has closed a third.
 */
const V10 = 'v10-3590ae1.vgsave';

/** Out of the world, as at the next tidying. */
function gone(w: World, id: number): void {
  const { memberIds } = w.families[w.persons[id]!.familyId]!;
  if (memberIds.includes(id)) memberIds.splice(memberIds.indexOf(id), 1);
  delete w.persons[id];
}

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
it('has saves of every published version', () => {
  expect(new Set(names.map((name) => name.split('-')[0]))).toEqual(new Set(['v1', 'v2', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10']));
});

describe.each(names)('%s', (name) => {
  it('opens with no character, plays on and is saved', () => {
    const w = deserialize(textOf(name));
    expect(w.version).toBe(SAVE_VERSION);
    expect(checkInvariants(w)).toEqual([]);
    expect(w.bonds).toEqual({});
    expect(w.player!.knownTraits).toEqual({});
    expect(w.pack.params.traits.reach).toBe('player');
    for (const person of Object.values(w.persons)) {
      for (const field of ['look', 'traits', 'kin', 'origin', 'study', 'studied']) expect(person).not.toHaveProperty(field);
    }
    advanceDays(w, 40);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('has the same setbacks as a new game, words and all', () => {
    expect(deserialize(textOf(name)).pack.setbacks).toEqual(loadDataPack(rawFittizioIt).setbacks);
  });

  it('goes on with a character as any game, saved and opened again', () => {
    const w = deserialize(textOf(name));
    addCharacter(w);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });
});

describe(V10, () => {
  const before = JSON.parse(textOf(V10));
  unpackColumns(before);

  it('keeps everything there was, and has only what is new besides', () => {
    const w = deserialize(textOf(V10));
    const { pack: { params, ...pack }, version, player, ...others } = before;
    expect(version).toBe(10);
    expect(Object.keys(w)).toEqual([...Object.keys(before), 'bonds', 'dynasty', 'holdingIds', 'nextHoldingId', ...Object.keys(NO_LEGACY), ...HOUSE_FIELDS, 'holdingCash']);
    expect(JSON.parse(JSON.stringify({ ...unknownToAll(w), pack: null, version: null, player: null }, withoutLives))).toEqual({ ...others, pack: null, version: null, player: null, bonds: {}, dynasty: w.dynasty, ...NO_HOLDINGS, ...NO_LEGACY, houses: w.houses, ...NO_OTHER_HOUSES });
    expect(w.player).toEqual({ ...player, knownTraits: {}, ...NO_LIFE });
    const { catalogue: traits, ...numbers } = CHARACTER_FOR_OLD_GAMES;
    expect(w.pack).toEqual({ ...pack, params: withFamilies({ ...params, ...numbers, ...RELATIONS_FOR_OLD_GAMES }), setbacks: withTraitChoices(pack.setbacks), traits, lifeEvents: [...LIFE_EVENTS_FOR_OLD_GAMES, ...FAMILY_CARDS_FOR_OLD_GAMES, ...HOLDING_CARDS_FOR_OLD_GAMES, ...ESTATE_CARDS_FOR_OLD_GAMES, ...PUBLIC_CARDS_FOR_OLD_GAMES] });
    expect(Object.values(w.player!.founded!).map(({ id }) => w.companies[id]?.ceoId === w.playerId)).toEqual([true, false, false]);
  });

  /** What the engine of version 10 makes of its own save, with a player who works and founds: taken with 3590ae1, with no reload and with one every 97 days. */
  const EXPECTED = '2d6d8a901faf2da7bb752f0eaa50b1477c038d2ea958edc1bf6ab81414590d73';

  it.each([null, 97])('goes on for 800 days as with its own engine, opened again every so many days: %s', (reloadEvery) => {
    const { w, answers } = playOn({ deserialize, serialize, advanceDays, applyCommand }, textOf(V10), 800, reloadEvery, undefined, founderMovesOf);
    expect(checkInvariants(w)).toEqual([]);
    expect(fingerprintOf10(w)).toBe(EXPECTED);
    expect(answers).toMatchObject({ 'answerSetback ok': 2, 'answerJobOffer ok': 1, 'addOwnMoney ok': 9, 'setLogo ok': 2 });
  }, 120_000);
});

it('gives old games the numbers of the pack as they were, but for whom traits count', () => {
  // While 3B is not published, the two go together: whoever changes traits.json or creation.json changes the copy too.
  const { traits, params, setbacks } = loadDataPack(rawFittizioIt);
  expect(params.traits.reach).toBe('world');
  const choices = setbacks.map(({ id, options }) => [id, options.filter(({ trait }) => trait !== undefined)] as const).filter(([, some]) => some.length > 0);
  expect(TRAIT_CHOICES_FOR_OLD_GAMES).toEqual(Object.fromEntries(choices));
  expect(CHARACTER_FOR_OLD_GAMES).toEqual({ traits: { ...params.traits, reach: 'player' }, creation: params.creation, study: params.study, catalogue: traits });
});

it('a chosen face outlives who had it, and so do those they were kin to', () => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: 5, scale: 0.02 });
  addPlayer(w, PLAYER);
  const me = w.playerId!;
  const mother = mkPerson(w, { familyId: w.persons[me]!.familyId, look: bornLook(1, 2, 3), kin: { parents: [], partners: [], children: [me] } });
  setExtra(w.persons[me]!, 'look', LOOK);
  setExtra(w.persons[me]!, 'kin', { parents: [mother.id], partners: [], children: [] });
  mother.deathDay = w.day;
  buryDead(w, mother.id);
  rememberDeath(w, mother.id, null, ['kin']);
  const plain = mkPerson(w, { deathDay: w.day });
  expect(rememberDeath(w, plain.id, null, ['famous'])).not.toHaveProperty('look');
  gone(w, plain.id);
  delete w.past[plain.id];
  prunePeople(w);
  expect(w.persons[mother.id]).toBeUndefined();
  const again = deserialize(serialize(w));
  expect(lookOf(again, mother.id)).toBe(bornLook(1, 2, 3));
  expect(lookOf(again, me)).toBe(LOOK);
  expect(again.past[mother.id]!.childIds).toEqual([me]);
  expect(personView(again, me, mother.id)!.alive).toBe(false);
  expect(JSON.stringify(again)).toBe(JSON.stringify(w));
});

describe('what a save may hold of a character', () => {
  const good = smallWorld(717, 0.02);
  addPlayer(good, PLAYER);
  const { parent } = addCharacter(good);
  const me = (w: World) => w.persons[w.playerId!]! as Person & Record<string, any>;
  const bond = (w: World) => w.bonds[parent]![0]! as any;

  it('comes back the same, key by key', () => {
    expect(problemsInSave(good)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(good)))).toBe(JSON.stringify(good));
  });

  it('of a person without extras, and of the dead, writes the same row as before', () => {
    const w = structuredClone(good);
    const { id } = mkPerson(w, { deathDay: w.day });
    rememberDeath(w, id, null, ['famous']);
    gone(w, id);
    const raw = JSON.parse(serialize(w));
    const plain = Object.values(w.persons).find((person) => person.abilities === undefined && person.look === undefined && person.schooling === undefined)!;
    expect(raw.persons[plain.id]).toHaveLength(12);
    expect(raw.past[id]).toHaveLength(11);
  });

  it('of the dead, writes what few of them have in a record at the end of the row, and refuses what it does not know', () => {
    const w = structuredClone(good);
    const { id } = mkPerson(w, { deathDay: w.day, look: LOOK });
    rememberDeath(w, id, null, ['famous']);
    gone(w, id);
    const raw = JSON.parse(serialize(w));
    expect(raw.past[id]).toHaveLength(12);
    expect(raw.past[id].at(-1)).toEqual({ look: LOOK });
    expect(JSON.stringify(deserialize(JSON.stringify(raw)))).toBe(JSON.stringify(w));
    w.past[id]!.childIds = [w.playerId!];
    const longer = JSON.parse(serialize(w));
    expect(longer.past[id]).toHaveLength(15);
    expect(JSON.stringify(deserialize(JSON.stringify(longer)))).toBe(JSON.stringify(w));
    for (const extra of [{}, { look: LOOK, more: 1 }, [LOOK], 'x']) {
      raw.past[id][11] = extra;
      expect(() => deserialize(JSON.stringify(raw)), JSON.stringify(extra)).toThrow(SaveError);
    }
  });

  it('opens with a course that should have ended already, whoever forgot to close it; and nobody dead studies', () => {
    const w = structuredClone(good);
    Object.assign(me(w).study!, { from: w.day - 100, until: w.day - 10 });
    expect(problemsInSave(w)).toEqual([]);
    expect(() => deserialize(serialize(w))).not.toThrow();
    w.persons[parent]!.study = { ...me(w).study! };
    w.persons[parent]!.deathDay = w.day;
    buryDead(w, parent);
    expect(w.persons[parent]).not.toHaveProperty('study');
  });

  it.each<[string, (w: World) => void, string]>([
    ['traits that are a word', (w) => (me(w).traits = 'leale' as any), 'traits: not a list'],
    ['a trait there is not', (w) => (me(w).traits![0] = 'niente'), 'traits: no such trait'],
    ['a trait twice', (w) => (me(w).traits = ['leale', 'leale']), 'traits: one is there twice'],
    ['a trait and its opposite', (w) => (me(w).traits = ['prudente', 'temerario']), 'traits: opposites'],
    ['more traits than anybody has', (w) => (me(w).traits = ['prudente', 'leale', 'paziente', 'generoso', 'ambizioso', 'creativo', 'temprato']), 'traits: more than'],
    ['kin that are a list', (w) => (me(w).kin = [] as any), 'kin.parents'],
    ['no partners at all', (w) => delete (me(w).kin as any).partners, 'kin.partners'],
    ['half a child', (w) => (me(w).kin!.children = [0.5]), 'kin.children'],
    ['a parent of themself', (w) => (me(w).kin!.parents = [w.playerId!]), 'kin.parents'],
    ['three parents', (w) => (me(w).kin!.parents = [11, 12, 13]), 'kin.parents'],
    ['a family of no kind', (w) => (me(w).origin!.family = 'royal' as any), 'origin.family'],
    ['a trade there is not', (w) => (me(w).origin!.trade = 'magic' as any), 'origin.trade'],
    ['a place out of the map', (w) => (me(w).origin!.place = 999), 'origin.place'],
    ['points that are no number', (w) => (me(w).origin!.points = NaN), 'origin.points'],
    ['an origin that is a word', (w) => (me(w).origin = 'x' as any), 'origin'],
    ['a course there is not', (w) => (me(w).study!.courseId = 'magia'), 'study.courseId'],
    ['a course of nothing', (w) => (me(w).study!.ability = null), 'study: of neither'],
    ['a course of two things', (w) => (me(w).study!.sectorId = 'software'), 'study: of neither'],
    ['a course in a sector there is not', (w) => Object.assign(me(w).study!, { courseId: 'settore', ability: null, sectorId: 'magia' }), 'study.sectorId'],
    ['a course begun tomorrow', (w) => (me(w).study!.from = w.day + 1), 'study.from'],
    ['a course over before it began', (w) => (me(w).study!.until = w.day - 1), 'study.until'],
    ['a course that lasts for years', (w) => (me(w).study!.until = w.day + 2_000), 'study.until'],
    ['studies of a day to come', (w) => (me(w).studied![0]!.day = w.day + 1), 'studied.0.day'],
    ['studies that are no list', (w) => (me(w).studied = {} as any), 'studied: not a list'],
    ['more studies than there are', (w) => (me(w).studied = Array.from({ length: 500 }, () => me(w).studied![0]!)), 'studied: more than'],
    ['bonds that are a list', (w) => (w.bonds = [] as any), 'bonds'],
    ['a bond with nobody', (w) => (bond(w).to = 99_999), 'bond'],
    ['a bond of nobody', (w) => { w.bonds[99_999] = w.bonds[parent]!; delete w.bonds[parent]; }, 'bond'],
    ['two bonds with the same person', (w) => w.bonds[parent]!.push(structuredClone(bond(w))), 'bond'],
    ['a bond that begins tomorrow', (w) => (bond(w).since = w.day + 1), '.since'],
    ['a tie there is not', (w) => (bond(w).tie = 'enemy'), '.tie'],
    ['a tie of no day', (w) => delete bond(w).tieSince, '.tie'],
    ['no notes', (w) => delete bond(w).notes, '.notes'],
    ['notes without end', (w) => (bond(w).notes = Array.from({ length: 50 }, () => bond(w).notes[0])), '.notes'],
    ['a note of nothing', (w) => (bond(w).notes[0][0] = 'boh'), '.notes.0'],
    ['a note of tomorrow', (w) => (bond(w).notes[0][1] = w.day + 1), '.notes.0'],
    ['a note without weight', (w) => (bond(w).notes[0][2] = null), '.notes.0'],
    ['a note of too much', (w) => (bond(w).notes[0][2] = 1e9), '.notes.0'],
    ['a note about half a company', (w) => (bond(w).notes[0][3] = 0.5), '.notes.0'],
    ['known traits that are a list', (w) => (w.player!.knownTraits = [] as any), 'knownTraits: not a record'],
    ['no trait known', (w) => (w.player!.knownTraits[parent] = 0), 'knownTraits'],
    ['a trait and a half known', (w) => (w.player!.knownTraits[parent] = 1.5), 'knownTraits'],
    ['a trait known of nobody', (w) => (w.player!.knownTraits = { 99999: 1 }), 'knownTraits'],
  ])('refuses %s', (_, damage, named) => {
    const w = structuredClone(good);
    damage(w);
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  });

  it.each<[string, unknown]>([['a text', '<svg onload="alert(1)">'], ['nothing', null], ['a number', 7], ['too short', '1abc'], ['a gene too far', LOOK.slice(0, 6) + 'z'.repeat(LOOK.length - 6)]])(
    'drops a face that is %s, of the living and of the dead, and opens: the one they were born with shows', (_, look) => {
      const w = structuredClone(good);
      const dead = mkPerson(w, { look: look as string, deathDay: w.day });
      rememberDeath(w, dead.id, null, ['kin']).look = look as string;
      gone(w, dead.id);
      me(w).look = look as string;
      expect(problemsInSave(w)).toEqual([]);
      const again = deserialize(serialize(w));
      expect(again.persons[w.playerId!]).not.toHaveProperty('look');
      expect(again.past[dead.id]).not.toHaveProperty('look');
      const others: Partial<Person> = { ...me(good) };
      delete others.look;
      expect(again.persons[w.playerId!]).toEqual(others);
    },
  );
});
/* eslint-enable @typescript-eslint/no-explicit-any */

it('what few people have is written in the order in which it is read back, whenever it comes', () => {
  const w = withPlayer('medium');
  const person = mkPerson(w);
  const keys = () => Object.keys(person).filter((key) => ['raises', 'look', 'study', 'studied'].includes(key));
  setExtra(person, 'studied', []);
  setExtra(person, 'look', LOOK);
  setExtra(person, 'raises', { n: 1, day: w.day });
  setExtra(person, 'study', { courseId: 'breve', ability: 'lead', sectorId: null, from: 1, until: 2 });
  expect(keys()).toEqual(['raises', 'look', 'study', 'studied']);
  setExtra(person, 'study', undefined);
  setExtra(person, 'look', bornLook(1, 2, 3));
  expect(keys()).toEqual(['raises', 'look', 'studied']);
  expect(person.look).toBe(bornLook(1, 2, 3));
});
