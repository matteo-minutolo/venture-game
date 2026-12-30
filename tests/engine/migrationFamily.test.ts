/** Games saved before the player could have a family of their own. And what a save may hold of one. */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { applyCommand } from '../../src/engine/commands';
import { unpackColumns } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { endWedding, familyGoesOn } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { KIN_FROM } from '../../src/engine/kinIds';
import rawFamilyCards from '../../src/datapacks/fittizio-it/familyEvents.json';
import { FAMILIES_FOR_OLD_GAMES, FAMILY_CARDS_FOR_OLD_GAMES, NOTES_OF_FAMILIES } from '../../src/engine/migrations/family';
import { ESTATE_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/estate';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { HOLDING_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/holding';
import { bringKin } from '../../src/engine/people';
import { deserialize, problemsInSave, SAVE_VERSION, SaveError, serialize } from '../../src/engine/save';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import type { World } from '../../src/engine/types';
import { addFamily, NO_HOLDINGS, NO_LEGACY, HOUSE_FIELDS, NO_OTHER_HOUSES, NO_PUBLIC, smallWorld, withFamilies, withPlayer } from './helpers';
import { characterMovesOf, fingerprintOf12, playOn, unknownToAll } from './playOn';

const folder = new URL('../fixtures/', import.meta.url);
const names = readdirSync(folder).filter((name) => /^v([1-9]|1[0-2])-/.test(name)).sort();
const textOf = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

/** Made with `scripts/make-old-save.ts … character` by the engine of version 12 as it was published (6465d7e). */
const V12 = 'v12-6465d7e.vgsave';

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
describe.each(names)('%s', (name) => {
  it('opens with a dynasty of one, plays on with a family and is saved', () => {
    const w = deserialize(textOf(name));
    expect(w.version).toBe(SAVE_VERSION);
    const me = w.persons[w.playerId!]!;
    expect(w.dynasty).toEqual({ familyId: me.familyId, founderId: me.id, nextKinId: KIN_FROM, heads: [{ personId: me.id, from: w.startDay, to: null, why: 'founded' }] });
    expect(w.player!.courtship).toBeNull();
    expect(w.pack.params.dynasty.reach).toBe('player');
    // As for relations and life: in a game begun before characters nothing of it counts until the player has chosen one (R160).
    expect(familyGoesOn(w)).toBe(Number(/^v(\d+)/.exec(name)![1]) >= 11);
    addFamily(w);
    advanceDays(w, 40);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  }, 20_000);
});

describe(V12, () => {
  const before = JSON.parse(textOf(V12));
  unpackColumns(before);

  it('keeps everything there was, and has only what is new besides', () => {
    const w = deserialize(textOf(V12));
    const { pack: { params, ...pack }, version, player, ...others } = before;
    expect(version).toBe(12);
    expect(Object.keys(w)).toEqual([...Object.keys(before), 'dynasty', 'holdingIds', 'nextHoldingId', ...Object.keys(NO_LEGACY), ...HOUSE_FIELDS, 'holdingCash']);
    expect({ ...unknownToAll(w), pack: null, version: null, player: null }).toEqual({ ...others, pack: null, version: null, player: null, dynasty: w.dynasty, ...NO_HOLDINGS, ...NO_LEGACY, houses: w.houses, ...NO_OTHER_HOUSES });
    expect(w.player).toEqual({ ...player, courtship: null, ...NO_PUBLIC });
    expect(w.pack).toEqual({ ...pack, params: withFamilies(params), lifeEvents: [...pack.lifeEvents, ...FAMILY_CARDS_FOR_OLD_GAMES, ...HOLDING_CARDS_FOR_OLD_GAMES, ...ESTATE_CARDS_FOR_OLD_GAMES, ...PUBLIC_CARDS_FOR_OLD_GAMES] });
  });

  /** What the engine of version 12 as it was published (6465d7e) makes of its own save, with a player who works, founds and studies and to whom life brings what it does: with no reload and with one every 97 days. */
  const EXPECTED = '8262f88d73f92ab8c9554069d8536e8bef6bf5ba39846a4c9a23a85a2c487682';

  it.each([null, 97])('goes on for 800 days as with its own engine, opened again every so many days: %s', (reloadEvery) => {
    const { w, answers } = playOn({ deserialize, serialize, advanceDays, applyCommand }, textOf(V12), 800, reloadEvery, undefined, characterMovesOf);
    expect(checkInvariants(w)).toEqual([]);
    expect(fingerprintOf12(w)).toBe(EXPECTED);
    expect(answers).toMatchObject({ 'leaveCourse ok': 1, 'startCourse ok': 1, 'answerJobOffer ok': 1 });
  }, 120_000);
});

it('gives old games the numbers of the pack as they were, but for whom they are', () => {
  // While 4A is not published, the two go together: whoever changes family.json changes the copy too.
  const { params: { dynasty, marriage, children, upbringing, placing, health, bonds } } = loadDataPack(rawFittizioIt);
  expect(dynasty.reach).toBe('world');
  expect(FAMILY_CARDS_FOR_OLD_GAMES).toEqual(rawFamilyCards);
  expect(FAMILIES_FOR_OLD_GAMES).toEqual({ dynasty: { ...dynasty, reach: 'player' }, marriage, children, upbringing, placing, health });
  expect(bonds.weights).toMatchObject(NOTES_OF_FAMILIES.weights);
  expect(bonds.years).toMatchObject(NOTES_OF_FAMILIES.years);
});

describe('ids of the family', () => {
  it('follow those of the world, and are read in order after a reload', () => {
    const w = withPlayer('medium', { world: smallWorld(762, 0.02) });
    const nextId = w.nextId;
    const { spouse, former, son, daughter } = addFamily(w);
    expect([former, spouse, son, daughter].every((id) => id >= KIN_FROM)).toBe(true);
    expect(w.nextId).toBe(nextId);
    const again = deserialize(serialize(w));
    for (const world of [w, again]) {
      const keys = Object.keys(world.persons).map(Number);
      expect(keys).toEqual([...keys].sort((a, b) => a - b));
    }
    expect(again.dynasty!.nextKinId).toBe(w.dynasty!.nextKinId);
  });

  it('leave the draws of the world as they were: with a family and without, nobody else has another day', () => {
    const [plain, wed] = [false, true].map((hasFamily) => {
      const w = withPlayer('medium', { world: smallWorld(763, 0.03) });
      if (hasFamily) for (const id of Object.values(addFamily(w))) expect(w.persons[id]).toBeDefined();
      for (let i = 0; i < 800; i++) advanceDay(w);
      return w;
    }) as [World, World];
    expect(wed.rng).toEqual(plain.rng);
    expect(wed.nextId).toBe(plain.nextId);
    expect(JSON.stringify(wed.companies)).toBe(JSON.stringify(plain.companies));
    const ofTheWorld = (w: World) => Object.fromEntries(Object.entries(w.persons).filter(([id]) => Number(id) < KIN_FROM && Number(id) !== w.playerId));
    expect(ofTheWorld(wed)).toEqual(ofTheWorld(plain));
  }, 60_000);
});

describe('what a save may hold of a family', () => {
  const good = withPlayer('medium', { world: smallWorld(764, 0.02) });
  const { spouse, former, daughter, son } = addFamily(good);
  const me = (w: World) => w.persons[w.playerId!]! as any;
  const of = (w: World, id: number) => w.persons[id]! as any;
  const player = (w: World) => w.player! as any;
  /** Courts somebody, and is married to nobody. */
  const courting = structuredClone(good);
  endWedding(courting, courting.playerId!, 'parted');
  delete courting.player!.wantsChild;
  const loved = bringKin(courting, { firstName: 'Elio', lastName: 'Neri', sex: 'm', birthDay: courting.day - 14_000, familyId: null }).id;
  courting.player!.courtship = { withId: loved, since: courting.day - 90, warmth: 44, lately: [courting.day - 1], proposed: courting.day };

  it('is written and opened the same, key by key', () => {
    for (const w of [good, courting]) {
      expect(problemsInSave(w)).toEqual([]);
      expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    }
  });

  it('of a person without a family writes the same row as before', () => {
    const raw = JSON.parse(serialize(good));
    const plain = Object.values(good.persons).find((p) => p.abilities === undefined && p.look === undefined && p.schooling === undefined && p.id < KIN_FROM)!;
    expect(raw.persons[plain.id]).toHaveLength(12);
  });

  it.each<[string, (w: World) => void, string]>([
    ['no dynasty where there is a player', (w) => (w.dynasty = null), 'no dynasty'],
    ['a dynasty of a family there is not', (w) => (w.dynasty!.familyId = 99_999), 'dynasty is of family'],
    ['a founder who was never head', (w) => (w.dynasty!.founderId = spouse), 'not founded by its first head'],
    ['nobody at the head', (w) => (w.dynasty!.heads = []), 'dynasty.heads'],
    ['somebody else at the head', (w) => (w.dynasty!.heads[0]!.personId = spouse), 'head of the dynasty'],
    ['a head since tomorrow', (w) => (w.dynasty!.heads[0]!.from = w.day + 1), 'dynasty.heads.0'],
    ['a head who is so no more', (w) => (w.dynasty!.heads[0]!.to = w.day), 'head of the dynasty'],
    ['a head for no reason there is', (w) => (w.dynasty!.heads[0]!.why = 'boh' as any), 'dynasty.heads.0.why'],
    ['a next id that is not of the family', (w) => (w.dynasty!.nextKinId = 12), 'dynasty.nextKinId'],
    ['a next id of the family that is taken', (w) => (w.dynasty!.nextKinId = daughter), 'the next id of the family'],
    ['a next id of the world within the family', (w) => (w.nextId = 11), 'the next id is'],
    ['somebody with an id between the two ranges', (w) => {
      const id = KIN_FROM - 1;
      w.persons[id] = { ...of(w, daughter), id };
      delete (w.persons[id] as any).upbringing;
      w.families[of(w, daughter).familyId]!.memberIds.push(id);
      w.families[of(w, daughter).familyId]!.memberIds.sort((a, b) => a - b);
    }, 'the next id is'],
    ['gifts that are four', (w) => of(w, daughter).gifts.pop(), 'gifts'],
    ['a gift of more than anybody has', (w) => (of(w, daughter).gifts[0] = 2.1), 'gifts'],
    ['a marriage to who is not there', (w) => (me(w).wed.to = 99_999), 'is married to'],
    ['a marriage to themself', (w) => (me(w).wed.to = w.playerId), 'wed.to'],
    ['a marriage of one', (w) => delete of(w, spouse).wed, 'who is not to them'],
    ['a marriage of tomorrow', (w) => (me(w).wed.day = w.day + 1), 'wed.day'],
    ['a marriage of two days', (w) => (of(w, spouse).wed.day -= 1), 'who is not to them'],
    ['a marriage that never was', (w) => (me(w).kin.partners = [former]), 'not among their partners'],
    ['a marriage of who is eight', (w) => { me(w).wed.to = daughter; of(w, daughter).wed = { to: w.playerId, day: me(w).wed.day }; }, 'not of age'],
    ['a marriage with a child of theirs', (w) => { me(w).wed.to = son; of(w, son).wed = { to: w.playerId, day: me(w).wed.day }; }, 'close relatives'],
    ['a warmth of more than all', (w) => (me(w).wed.warmth = 101), 'wed.warmth'],
    ['a warmth that somebody else keeps', (w) => (of(w, spouse).wed.warmth = 5), 'only the player'],
    ['half a cent of worth', (w) => (me(w).wed.ownWorth = 0.5), 'wed.ownWorth'],
    ['evenings that are no days', (w) => (me(w).wed.lately = ['x']), 'wed.lately'],
    ['a cold that comes tomorrow', (w) => (me(w).wed.coldSince = w.day + 1), 'wed.coldSince'],
    ['former partners who never were', (w) => (me(w).kin.former = [daughter]), 'kin.former'],
    ['a school there is not', (w) => (of(w, daughter).upbringing.school = 'boh'), 'upbringing.school'],
    ['a school from a day that is no day', (w) => (of(w, daughter).upbringing.since = null), 'upbringing.since'],
    ['a name that is half chosen', (w) => (of(w, daughter).upbringing.named = 1), 'upbringing.named'],
    ['a master who is not there', (w) => (of(w, daughter).upbringing.mentorId = 99_999), 'is taught by'],
    ['a master who is a word', (w) => (of(w, daughter).upbringing.mentorId = 'x'), 'upbringing.mentorId'],
    ['years of two schools', (w) => (of(w, daughter).upbringing.years = [1, 1]), 'upbringing.years'],
    ['a hundred years of school', (w) => (of(w, daughter).upbringing.years = [100, 0, 0]), 'upbringing.years'],
    ['a choice of tomorrow', (w) => (of(w, daughter).upbringing.asks = w.day + 1), 'upbringing.asks'],
    ['studies of nothing', (w) => (of(w, son).upbringing.studies.field = 'magia'), 'upbringing.studies'],
    ['studies without an end', (w) => (of(w, son).upbringing.studies.until = w.day + 1e6), 'upbringing.studies.until'],
    ['a school for who is grown and studies nothing', (w) => delete of(w, son).upbringing.studies, 'at an age that is not for it'],
    ['an illness there is not', (w) => (me(w).ills[0].id = 'boh'), 'ills.0.id'],
    ['no illness, and said', (w) => (me(w).ills = []), 'ills'],
    ['an illness of tomorrow', (w) => (me(w).ills[0].since = w.day + 1), 'ills.0.since'],
    ['an illness that ends before it begins', (w) => (of(w, spouse).ills[0].until = 1), 'ills.0.until'],
    ['an illness decided in a hundred years', (w) => (of(w, spouse).ills[0].until = w.day + 36_500), 'ills.0.until'],
    ['months of care that are none', (w) => (of(w, spouse).ills[0].cared = [1]), 'ills.0.cared'],
    ['care of what nobody pays for', (w) => (me(w).ills[0].care = 1), 'ills.0.care'],
    ['a care that is half chosen', (w) => (of(w, spouse).ills[0].chosen = 1), 'ills.0.chosen'],
    ['a care there is not', (w) => (of(w, spouse).ills[0].care = 3), 'ills.0.care'],
    ['three times the same illness', (w) => (me(w).ills = [me(w).ills[0], me(w).ills[0], me(w).ills[0]]), 'more of ailment'],
    ['a post too early for ever', (w) => (of(w, son).placed = { companyId: w.companyIds[0], until: w.day + 1e5 }), 'placed'],
    ['a child wanted since tomorrow', (w) => (player(w).wantsChild = w.day + 1), 'player.wantsChild'],
    ['separations that are a list', (w) => (player(w).parted = []), 'player.parted'],
    ['a separation of tomorrow', (w) => (player(w).parted[former] = w.day + 1), 'player.parted'],
    ['more tiredness in a row than in all', (w) => (player(w).strain = { inARow: 3, inAll: 2 }), 'player.strain'],
    ['a courtship that is not said', (w) => delete player(w).courtship, 'courtship'],
    ['somebody courted by who is married', (w) => (player(w).courtship = { withId: w.companies[w.companyIds[0]!]!.ceoId, since: w.day, warmth: 5, lately: [] }), 'courts somebody'],
  ])('refuses %s', (_, damage, named) => {
    const w = structuredClone(good);
    damage(w);
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  });

  it.each<[string, (w: World) => void, string]>([
    ['somebody courted who is not there', (w) => (player(w).courtship.withId = 99_999), 'the player courts'],
    ['somebody courted who is eight', (w) => (player(w).courtship.withId = daughter), 'the player courts'],
    ['a courtship of tomorrow', (w) => (player(w).courtship.since = w.day + 1), 'courtship.since'],
    ['a courtship colder than nothing', (w) => (player(w).courtship.warmth = -1), 'courtship.warmth'],
    ['a courtship with evenings to come', (w) => (player(w).courtship.lately = [w.day + 1]), 'courtship.lately'],
    ['a proposal of tomorrow', (w) => (player(w).courtship.proposed = w.day + 1), 'courtship.proposed'],
    ['a child wanted with nobody', (w) => (player(w).wantsChild = w.day), 'married to nobody'],
    ['a courtship once the game is over', (w) => (player(w).gameOver = true), 'is courting'],
  ])('refuses %s', (_, damage, named) => {
    const w = structuredClone(courting);
    damage(w);
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  });
});
/* eslint-enable @typescript-eslint/no-explicit-any */
