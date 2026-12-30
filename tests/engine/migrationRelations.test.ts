/** Games saved before what the player does was kept in mind, and before life brought anything to choose. And what a save may hold of both. */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { applyCommand } from '../../src/engine/commands';
import { unpackColumns } from '../../src/engine/columns';
import { isOfGroup, isOfHouses } from '../../src/engine/lifeCatalogue';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { lifeGoesOn } from '../../src/engine/lifeEvents';
import { FAMILY_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/family';
import { ESTATE_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/estate';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { HOLDING_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/holding';
import { FRIENDS_BY_TIME } from '../../src/engine/migrations/search';
import { LIFE_EVENTS_FOR_OLD_GAMES, RELATIONS_FOR_OLD_GAMES } from '../../src/engine/migrations/relations';
import { deserialize, problemsInSave, SAVE_VERSION, SaveError, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { NOTE_KINDS } from '../../src/engine/types';
import type { World } from '../../src/engine/types';
import { addLife, NO_HOLDINGS, NO_LEGACY, HOUSE_FIELDS, NO_OTHER_HOUSES, NO_LIFE, smallWorld, withFamilies, withPlayer } from './helpers';
import { characterMovesOf, fingerprintOf11, playOn, unknownToAll } from './playOn';

const folder = new URL('../fixtures/', import.meta.url);
const names = readdirSync(folder).filter((name) => /^v([1-9]|1[0-2])-/.test(name)).sort();
const textOf = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

/**
 * Made with `scripts/make-old-save.ts … character` by the engine of version 11, as published (5f1c9a2): its player has made their own character, has
 * known two people of the family for years, follows a course after another, leads a company of theirs and has been changed by a failure.
 */
const V11 = 'v11-5f1c9a2.vgsave';

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
describe.each(names)('%s', (name) => {
  it('opens with nothing open in the life of its player, plays on and is saved', () => {
    const w = deserialize(textOf(name));
    expect(w.version).toBe(SAVE_VERSION);
    expect(w.player).toMatchObject(NO_LIFE);
    expect(w.settings).not.toHaveProperty('pauseOnLife');
    // As long as the player of a game begun before characters has none, neither relations nor life count (R160).
    expect(lifeGoesOn(w)).toBe(Number(/^v(\d+)/.exec(name)![1]) >= 11);
    w.persons[w.playerId!]!.traits ??= ['schivo', 'avido'];
    addLife(w);
    advanceDays(w, 30);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });
});

describe(V11, () => {
  const before = JSON.parse(textOf(V11));
  unpackColumns(before);

  it('keeps everything there was, and has only what is new besides', () => {
    const w = deserialize(textOf(V11));
    const { pack: { params, ...pack }, version, player, ...others } = before;
    expect(version).toBe(11);
    expect(Object.keys(w)).toEqual([...Object.keys(before), 'dynasty', 'holdingIds', 'nextHoldingId', ...Object.keys(NO_LEGACY), ...HOUSE_FIELDS, 'holdingCash']);
    expect({ ...unknownToAll(w), pack: null, version: null, player: null }).toEqual({ ...others, pack: null, version: null, player: null, dynasty: w.dynasty, ...NO_HOLDINGS, ...NO_LEGACY, houses: w.houses, ...NO_OTHER_HOUSES });
    // Their living parents are now among those they have met: people have an opinion of them from here on.
    const parents = w.persons[w.playerId!]!.kin!.parents.filter((id) => w.persons[id] !== undefined);
    expect(parents.length).toBeGreaterThan(0);
    expect(w.player).toEqual({ ...player, ...NO_LIFE, met: { ...player.met, ...Object.fromEntries(parents.map((id) => [id, w.day])) } });
    expect(w.pack).toEqual({ ...pack, params: withFamilies({ ...params, ...RELATIONS_FOR_OLD_GAMES }), lifeEvents: [...LIFE_EVENTS_FOR_OLD_GAMES, ...FAMILY_CARDS_FOR_OLD_GAMES, ...HOLDING_CARDS_FOR_OLD_GAMES, ...ESTATE_CARDS_FOR_OLD_GAMES, ...PUBLIC_CARDS_FOR_OLD_GAMES] });
    expect(Object.keys(w.bonds).length).toBeGreaterThan(0);
  });

  /** Life brings something to this player from now on, and it is theirs to feel (`lifeEvents.test.ts` holds the rest of the world still): with nothing of it, all is as it was. */
  const withQuietLife = (w: World) => {
    w.pack.params.lifeEvents.perYear = 0;
    for (const id of w.persons[w.playerId!]!.kin!.parents) delete w.player!.met[id];
  };

  /** What the engine of version 11 makes of its own save, with a player who works, founds and studies: taken with 5f1c9a2, with no reload and with one every 97 days. */
  const EXPECTED = 'f6060286e125727dff536c99ce57c9175c65384d00ef80d38fb2af5d3815ad8f';

  /** The save opened in a world where what the player does is kept in mind by nobody and moves nothing: all the rest is to be as it was. */
  const openedQuiet = (text: string): World => {
    const w = deserialize(text);
    const { weights, moves } = w.pack.params.bonds;
    for (const kind of NOTE_KINDS) weights[kind] = 0;
    Object.assign(moves, { vote: 0, resign: 0 });
    return w;
  };

  it.each([null, 97])('but for what others think of the player, goes on for 800 days as with its own engine, opened again every so many days: %s', (reloadEvery) => {
    const { w, answers } = playOn({ deserialize: openedQuiet, serialize, advanceDays, applyCommand }, textOf(V11), 800, reloadEvery, withQuietLife, characterMovesOf);
    expect(checkInvariants(w)).toEqual([]);
    expect(fingerprintOf11(w)).toBe(EXPECTED);
    expect(answers).toMatchObject({ 'leaveCourse ok': 1, 'startCourse ok': 1, 'answerJobOffer ok': 1, 'resign ok': 1 });
  }, 120_000);
});

it('gives old games the numbers and the cards of the pack as they were', () => {
  // While 3C is not published, the two go together: whoever changes relations.json or lifeEvents.json changes the copy too.
  const { lifeEvents, params } = loadDataPack(rawFittizioIt);
  // But for the kinds of notes that came with families: version 13 gives them (see migrationFamily.test.ts).
  // Nor how time together makes friends, which came later and is read from a copy of its own (`friendsByTime`).
  const { byTime, ...ties } = params.bonds.ties;
  expect(byTime).toEqual(FRIENDS_BY_TIME);
  expect(withFamilies(RELATIONS_FOR_OLD_GAMES)).toMatchObject({ bonds: { ...params.bonds, ties }, lifeEvents: params.lifeEvents });
  // Nor the cards of a family, of a group, of the great families, or of public life.
  expect(LIFE_EVENTS_FOR_OLD_GAMES).toEqual(lifeEvents.filter((def) => def.theme !== 'family' && !isOfGroup(def) && !isOfHouses(def) && def.theme !== 'public'));
});

describe('what a save may hold of a life', () => {
  const good = withPlayer('medium', { world: smallWorld(761, 0.02) });
  const { friend, card, loan } = addLife(good);
  const cardOf = (w: World) => w.player!.lifeCards[card]! as any;
  const loanOf = (w: World) => w.player!.lifeLoans[loan]! as any;
  const bond = (w: World) => w.bonds[friend]![0]! as any;

  it('is written and opened the same', () => {
    expect(problemsInSave(good)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(good)))).toBe(JSON.stringify(good));
  });

  it.each<[string, (w: World) => void, string]>([
    ['cards that are a list', (w) => (w.player!.lifeCards = [] as any), 'lifeCards: not a record'],
    ['a card under the id of another', (w) => (cardOf(w).id = 1), 'lifeCards'],
    ['a card there is not', (w) => (cardOf(w).defId = 'boh'), 'lifeCards'],
    ['a card about nobody that is a person', (w) => (cardOf(w).personId = 'x'), 'lifeCards'],
    ['a card about somebody that says of nobody', (w) => (cardOf(w).personId = null), 'lifeCards'],
    ['a loan to somebody that says to nobody', (w) => (loanOf(w).personId = null), 'lifeLoans'],
    ['a life that begins tomorrow', (w) => (w.player!.lifeSince = w.day + 1), 'lifeSince'],
    ['a card about who is not there', (w) => (cardOf(w).personId = 99_999), 'life card'],
    ['a card about a company that is not there', (w) => (cardOf(w).companyId = 99_999), 'life card'],
    ['a card of tomorrow', (w) => (cardOf(w).openedDay = w.day + 1), 'lifeCards'],
    ['a card that waits for years', (w) => (cardOf(w).deadlineDay = w.day + 500), 'lifeCards'],
    ['a card with no money to count from', (w) => (cardOf(w).cash = null), 'lifeCards'],
    ['two cards at once', (w) => (w.player!.lifeCards[7] = { ...w.player!.lifeCards[card]!, id: 7 }), 'life cards are open'],
    ['money lent by an option that lends none', (w) => (loanOf(w).option = 0), 'lifeLoans'],
    ['a loan of less than nothing', (w) => (loanOf(w).sum = -1), 'lifeLoans'],
    ['a loan of half a cent', (w) => (loanOf(w).sum = 0.5), 'lifeLoans'],
    ['a loan to who is not there', (w) => (loanOf(w).personId = 99_999), 'loan'],
    ['a loan without an end', (w) => (loanOf(w).endDay = w.day + 5_000), 'lifeLoans'],
    ['a last time of a card there is not', (w) => (w.player!.lifeLast = { boh: w.day }), 'lifeLast'],
    ['a last time to come', (w) => (w.player!.lifeLast.nuovaAmicizia = w.day + 1), 'lifeLast'],
    ['a last time about something that is no person', (w) => (w.player!.lifeLast = { 'nuovaAmicizia:x': w.day }), 'lifeLast'],
    ['a favour of tomorrow', (w) => (w.player!.favours[friend] = w.day + 1), 'favours'],
    ['a favour of nobody', (w) => (w.player!.favours = { 99999: w.day }), 'asked something'],
    ['time that is not a list', (w) => (w.player!.lifeBusy = {} as any), 'lifeBusy'],
    ['more time than anybody has', (w) => (w.player!.lifeBusy[0]!.points = 1e6), 'lifeBusy'],
    ['time taken for ever', (w) => (w.player!.lifeBusy[0]!.until = w.day + 1e6), 'lifeBusy'],
    ['time taken by a card there is not', (w) => (w.player!.lifeBusy[0]!.defId = 'boh'), 'lifeBusy'],
    ['a friend who teaches', (w) => (bond(w).teaches = 'finance'), 'teaches'],
    ['a mentor who teaches nothing there is', (w) => Object.assign(bond(w), { tie: 'mentor', teaches: 'magia' }), 'teaches'],
    ['a friend who is a friend besides', (w) => (bond(w).friendSince = w.day), 'friendSince'],
    ['a mentor who will be a friend tomorrow', (w) => Object.assign(bond(w), { tie: 'mentor', friendSince: w.day + 1 }), 'friendSince'],
    ['a note of a card that is no event', (w) => (bond(w).notes[0][4] = 'nuovaAmicizia'), '.notes.0'],
    ['a note of a card that is a number', (w) => (bond(w).notes[1][4] = 7), '.notes.1'],
  ])('refuses %s', (_, damage, named) => {
    const w = structuredClone(good);
    damage(w);
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  });
});
/* eslint-enable @typescript-eslint/no-explicit-any */
