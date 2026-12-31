/** Games saved before anybody played could die. And what a save may hold of what people leave. */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import rawEstate from '../../src/datapacks/fittizio-it/estate.json';
import rawEstateCards from '../../src/datapacks/fittizio-it/estateEvents.json';
import { applyCommand } from '../../src/engine/commands';
import { unpackColumns } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { ESTATE_CARDS_FOR_OLD_GAMES, ESTATES_FOR_OLD_GAMES, NOTES_OF_ESTATES, toEstates } from '../../src/engine/migrations/estate';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { HOUSES_FOR_OLD_GAMES } from '../../src/engine/migrations/houses';
import { deserialize, problemsInSave, SAVE_VERSION, SaveError, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import type { World } from '../../src/engine/types';
import { addLegacy, addPassing, NO_LEGACY, HOUSE_FIELDS, NO_OTHER_HOUSES, NO_PUBLIC, PUBLIC_NUMBERS, smallWorld, withPlayer } from './helpers';
import { fingerprintOf14, holdingMovesOf, playOn, unknownToAll } from './playOn';

const folder = new URL('../fixtures/', import.meta.url);
// Those from before the great families: the ones after have been played with all that one leaves already.
const names = readdirSync(folder).filter((name) => /^v\d+-/.test(name) && parseInt(name.slice(1), 10) < 16).sort();
const textOf = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

/** Made with `scripts/make-old-save.ts … holding` by the engine of version 14 as it was published (83a0a19). */
const V14 = 'v14-83a0a19.vgsave';

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
describe.each(names.filter((name) => !name.startsWith('v15-')))('%s', (name) => {
  it('opens with nothing left to anybody, plays on with all there may be and is saved', () => {
    const w = deserialize(textOf(name));
    expect(w.version).toBe(SAVE_VERSION);
    expect({ wills: w.wills, gifts: w.gifts, taxDue: w.taxDue, pacts: w.pacts, passing: w.passing }).toEqual(NO_LEGACY);
    // Only what the player and theirs leave goes by the new rules; and none of these is old.
    expect(w.pack.params.estate.reach).toBe('player');
    expect(w.dynasty).not.toHaveProperty('grace');
    if (w.persons[w.playerId!]!.wed === undefined) addLegacy(w);
    advanceDays(w, 40);
    expect(checkInvariants(w)).toEqual([]);
    // The cash of holdings is apart in memory, in whichever place it was put (`World.holdingCash`): what is written is the same.
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  }, 20_000);
});

it('gives old games the cards of the pack, as they are today', () => {
  expect(ESTATE_CARDS_FOR_OLD_GAMES).toEqual(rawEstateCards);
});

describe(V14, () => {
  const before = JSON.parse(textOf(V14));
  unpackColumns(before);

  it('keeps everything there was, and has only what is new besides', () => {
    const w = deserialize(textOf(V14));
    const { pack: { params: { bonds, ...params }, ...pack }, version, ...others } = before;
    expect(version).toBe(14);
    // The cash of holdings is taken out of the rest, and is always the last.
    expect(Object.keys(w)).toEqual([...Object.keys(before).filter((key) => key !== 'holdingCash'), 'wills', 'gifts', 'taxDue', 'pacts', 'passing', ...HOUSE_FIELDS, 'holdingCash']);
    expect({ ...unknownToAll(w), pack: null, version: null }).toEqual({ ...others, pack: null, version: null, player: { ...others.player, ...NO_PUBLIC }, ...NO_LEGACY, houses: w.houses, ...NO_OTHER_HOUSES });
    expect(w.pack).toEqual({
      ...pack, lifeEvents: [...pack.lifeEvents, ...ESTATE_CARDS_FOR_OLD_GAMES, ...PUBLIC_CARDS_FOR_OLD_GAMES], params: { ...params, bonds: { ...bonds, weights: { ...bonds.weights, ...NOTES_OF_ESTATES.weights }, years: { ...bonds.years, ...NOTES_OF_ESTATES.years } }, estate: ESTATES_FOR_OLD_GAMES, houses: HOUSES_FOR_OLD_GAMES, ...PUBLIC_NUMBERS },
    });
  });

  /** What the engine of version 14 makes of its own save, with a player who works, founds, studies, has a family and two holdings: with no reload and with one every 97 days. */
  // But for the dividends of what the player leads, one in each calendar year since the owner asked for it: with twelve months between two it was 60a25ad7….
  // And but for the fame of a listing: they had been an executive there for 55 days, and have 55 days' worth of it and not a year's. With all of it, it was ab6b3b27….
  const EXPECTED = '7562f7e6d4b903c39fac89d931194cf3f42d0fa6908620af3a28621aca66c8c6';

  it.each([null, 97])('goes on for 800 days as with its own engine, opened again every so many days: %s', (reloadEvery) => {
    const { w, answers } = playOn({ deserialize, serialize, advanceDays, applyCommand }, textOf(V14), 800, reloadEvery, undefined, holdingMovesOf);
    expect(checkInvariants(w)).toEqual([]);
    expect(fingerprintOf14(w)).toBe(EXPECTED);
    expect(answers).toMatchObject({ 'court ok': 52, 'handUp ok': 1, 'dissolveHolding ok': 1, 'askDividend ok': 2, 'castVote ok': 12 });
  }, 120_000);
});

it('gives old games the numbers of the pack as they were', () => {
  // While 4C is not published, the two go together: whoever changes estate.json changes the copy too.
  const { notes, ...rules } = rawEstate;
  expect(loadDataPack(rawFittizioIt).params.estate).toEqual(rules);
  expect(ESTATES_FOR_OLD_GAMES).toEqual({ ...rules, reach: 'player' });
  expect(NOTES_OF_ESTATES).toEqual(notes);
});

describe('somebody already old when nobody played could die', () => {
  const aged = (years: number, gameOver = false): any => {
    const raw = JSON.parse(textOf(V14));
    unpackColumns(raw);
    raw.persons[raw.playerId].birthDay = raw.day - Math.ceil(years * 365.2425);
    raw.player.gameOver = gameOver;
    return raw;
  };
  it('has years that are certain, from sixty on, however old, as long as the game is not over', () => {
    expect([59.9, 60, 160].map((years) => toEstates(aged(years)).dynasty.grace)).toEqual([undefined, {}, {}]);
    expect(toEstates(aged(160, true)).dynasty.grace).toBeUndefined();
    expect(toEstates({ ...aged(70), playerId: null, player: null, dynasty: null }).dynasty).toBeNull();
  });
  it('opens, goes on and is saved, and does not die', () => {
    const raw = aged(160);
    raw.player.wantsChild = undefined;
    const w = deserialize(JSON.stringify(raw));
    advanceDays(w, 400);
    expect(w.persons[w.playerId!]!.deathDay).toBeNull();
    expect(checkInvariants(w)).toEqual([]);
    // The cash of holdings is apart in memory, in whichever place it was put (`World.holdingCash`): what is written is the same.
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  }, 60_000);
});

describe('what a save may hold of what people leave', () => {
  const good = withPlayer('large', { world: smallWorld(792, 0.03) });
  const { son, daughter, companyId, pact } = addLegacy(good);
  const me = good.playerId!;
  good.dynasty!.grace = { until: good.day + 900, came: true };
  const waiting = withPlayer('large', { world: smallWorld(792, 0.03) });
  addPassing(waiting);
  const person = (w: World, id: number) => w.persons[id]! as any;

  it('is written and opened the same, key by key', () => {
    for (const w of [good, waiting]) {
      expect(problemsInSave(w)).toEqual([]);
      // The cash of holdings is apart in memory, in whichever place it was put (`World.holdingCash`): what is written is the same.
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    }
  });

  it('is played on for a year', () => {
    const w = structuredClone(good);
    advanceDays(w, 370);
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);

  const refused = (w: World, named: string) => {
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  };

  it.each<[string, (w: World) => void, string]>([
    ['no wills', (w) => delete (w as any).wills, 'wills'], ['gifts that are none', (w) => ((w as any).gifts = {}), 'gifts'], ['no taxes due', (w) => delete (w as any).taxDue, 'taxDue'],
    ['no pacts', (w) => ((w as any).pacts = []), 'pacts'], ['no word of who is to be succeeded', (w) => delete (w as any).passing, 'passing'],
    ['a will of nobody', (w) => (w.wills[424_242] = w.wills[me]!), 'will of 424242: dead or missing'],
    ['a will of tomorrow', (w) => (w.wills[me]!.day = w.day + 1), `wills.${me}`],
    ['a will whose parts do not come to the whole', (w) => (w.wills[me]!.cash = [[son, 999]]), 'parts that do not come to the whole'],
    ['a will with half a thousandth', (w) => (w.wills[me]!.cash = [[son, 999.5], [daughter, 0.5]]), `wills.${me}`],
    ['a will with less than nothing', (w) => (w.wills[me]!.cash = [[son, 1100], [daughter, -100]]), `wills.${me}`],
    ['a will that names somebody twice', (w) => (w.wills[me]!.rest = [[son, 500], [son, 500]]), 'somebody twice'],
    ['a will to oneself', (w) => (w.wills[me]!.rest = [[me, 1000]]), 'or themself'],
    ['a will without an end', (w) => (w.wills[me]!.rest = Array.from({ length: 21 }, (_, i) => [i + 1, i === 0 ? 980 : 1])), `wills.${me}`],
    ['a will of words', (w) => ((w.wills[me]!.shares as any)[companyId] = 'x'), `wills.${me}`],
    ['an heir that is a word', (w) => ((w.wills[me] as any).heirId = 'x'), `wills.${me}`],
    ['a gift of a century ago', (w) => (w.gifts[0]!.day = w.day - 36_500), 'gifts.0'],
    ['a gift to oneself', (w) => (w.gifts[0]!.to = me), 'gift 0: from'],
    ['gifts out of order', (w) => w.gifts.reverse(), 'before the one it follows'],
    ['shares given of no company', (w) => (w.gifts[1]!.shares = 5), 'gifts.1'],
    ['a gift worth less than nothing', (w) => (w.gifts[0]!.value = -1), 'gifts.0'],
    ['a tax owed by nobody', (w) => (w.taxDue[0]!.personId = 424_242), 'tax due of 424242'],
    ['a tax in no parts', (w) => (w.taxDue[0]!.parts = 0), 'taxDue.0'], ['a tax in too many', (w) => (w.taxDue[0]!.parts = 50), 'in 50 parts'],
    ['a tax of nothing', (w) => (w.taxDue[0]!.left = 0), '0 in 3 parts'], ['a tax due in a century', (w) => (w.taxDue[0]!.nextDay = w.day + 36_500), 'taxDue.0'],
    ['a pact of one', (w) => (w.pacts[pact]!.memberIds = [me]), 'of 1, led by'], ['a pact led by who is not in it', (w) => (w.pacts[pact]!.leadId = daughter), 'led by'],
    ['a pact of who has no shares', (w) => w.pacts[pact]!.memberIds.push(daughter), 'has no shares'], ['a pact on no company', (w) => (w.pacts[pact]!.companyId = 424_242), 'has no shares of company 424242'],
    ['two pacts of the same person', (w) => { const id = w.nextWorkId++; w.pacts[id] = { ...w.pacts[pact]!, id }; }, 'is in another'],
    ['a pact that is still to come', (w) => (w.nextWorkId = pact), 'or one still to come'],
    ['a pact for ever', (w) => (w.pacts[pact]!.until = w.day + 99_999), `pacts.${pact}`], ['a pact over before it began', (w) => (w.pacts[pact]!.until = w.pacts[pact]!.since), 'until'],
    ['what shares had cost below nothing', (w) => (person(w, son).basis[companyId] = -5), `persons.${son}.basis`],
    ['what shares had cost of who has none', (w) => (person(w, daughter).basis = { [companyId]: 5 }), 'and none'],
    ['what shares had cost, of the player', (w) => (person(w, me).basis = { [companyId]: 5 }), 'keeps what their shares had cost'],
    ['somebody who comes from themself', (w) => (person(w, son).kin.from = son), 'kin.from'],
    ['certain years without an end', (w) => (w.dynasty!.grace!.until = w.day + 36_500), 'dynasty.grace'], ['certain years that are a word', (w) => ((w.dynasty as any).grace = 'x'), 'dynasty.grace'],
    ['descendants found by half', (w) => ((w.dynasty as any).grace.came = 0.5), 'dynasty.grace'],
    ['a dynasty that has ended while it is played', (w) => (w.dynasty!.ended = w.day), 'the dynasty has ended'], ['one that ends tomorrow', (w) => (w.dynasty!.ended = w.day + 1), 'dynasty.ended'],
    ['somebody to be succeeded who is alive', (w) => (w.passing = { deadId: me, day: w.day, parts: [], playable: [son] }), 'a choice is waited for'],
  ])('refuses %s', (_, damage, named) => {
    const w = structuredClone(good);
    damage(w);
    refused(w, named);
  });

  it.each<[string, (w: World) => void, string]>([
    ['the choice of yesterday', (w) => (w.passing!.day = w.day - 1), 'a choice is waited for'], ['somebody else who has died', (w) => (w.passing!.deadId = son), 'a choice is waited for'],
    ['nobody to go on as', (w) => (w.passing!.playable = []), 'nobody to go on as'], ['somebody missing to go on as', (w) => (w.passing!.playable = [424_242]), 'nobody to go on as'],
    ['a part of half a share', (w) => (w.passing!.parts[0]!.shares = [[1, 0.5]]), 'passing'], ['a part of nobody', (w) => ((w.passing!.parts[0] as any).personId = null), 'passing'],
    ['a dead player and nothing to choose', (w) => (w.passing = null), 'is not a living person'], ['a choice in a game that is over', (w) => (w.player!.gameOver = true), 'a choice is waited for'],
  ])('refuses, on the day of a death, %s', (_, damage, named) => {
    const w = structuredClone(waiting);
    damage(w);
    refused(w, named);
  });

  it('spoils of the numbers of the pack are refused one at a time', () => {
    const { estate } = good.pack.params;
    const spoil: [string, (params: any) => void][] = [
      ['reach', (p) => (p.reach = 'nobody')], ['tax', (p) => (p.tax.exemptEach = -1)], ['tax', (p) => (p.tax.exemptEach = 0.5)], ['tax', (p) => (p.tax.rate = 0.95)], ['tax', (p) => (p.tax.rate = -0.05)],
      ['tax', (p) => (p.tax.brackets = [[0, 0.1]])], ['tax', (p) => (p.tax.years = 0)], ['tax', (p) => (p.tax.keepMonths = -1)], ['tax', (p) => (p.tax.sharesPart = 2)], ['split', (p) => (p.split.spouseY = -0.1)],
      ['gifts', (p) => (p.gifts.answerYears = 11)], ['gifts', (p) => (p.gifts.aYear = 0)], ['slighted', (p) => (p.slighted.most = 5)], ['slighted', (p) => (p.slighted.below = 1.5)], ['retirement', (p) => (p.retirement.fromAge = 12)],
      ['retirement', (p) => delete p.retirement.keepYears], ['pact', (p) => (p.pact.leaveBelow = 50)], ['pact', (p) => (p.pact.years = 0.5)], ['passage', (p) => (p.passage.famePart = 1.1)], ['passage', (p) => (p.passage.fameStars = 9)],
      ['passage', (p) => (p.passage.houseY = -1)], ['passage', (p) => (p.passage.contactsMost = 101)], ['grace', (p) => (p.grace.descendants = 4)], ['grace', (p) => (p.grace.ages = [50, 20])], ['grace', (p) => (p.grace.fromAge = '60')],
    ];
    for (const [where, damage] of spoil) {
      const w = { ...good, pack: { ...good.pack, params: { ...good.pack.params, estate: structuredClone(estate) } } } as World;
      damage(w.pack.params.estate);
      expect(problemsInSave(w).join('\n'), where).toContain(where);
    }
  });
});

it('a game saved with the rates of before (R271) opens with those of today, and with what was due already as it was', () => {
  const w = withPlayer('medium', { world: smallWorld(820, 0.02) }), { son: personId } = addLegacy(w);
  w.taxDue = [{ personId, fromId: w.playerId!, left: 123_456_78, parts: 4, nextDay: w.day + 50 }];
  const raw = JSON.parse(serialize(w)), { exemptEach, years, keepMonths, sharesPart } = raw.pack.params.estate.tax;
  raw.pack.params.estate.tax = { exemptEach, exemptMost: 300_000_000, brackets: [[0, 0.1], [1_000_000_000, 0.2], [10_000_000_000, 0.3]], years, keepMonths, sharesPart };
  const opened = deserialize(JSON.stringify(raw));
  expect(opened.pack.params.estate.tax).toEqual(rawEstate.tax);
  expect(opened.taxDue).toEqual(w.taxDue);
  expect(serialize(opened)).toBe(serialize(w));
  // One that waited for who commanded, or in ten parts, by rules that were only tried: it is paid as any other.
  raw.taxDue = [{ ...w.taxDue[0], parts: 10, held: { companyId: 1, until: w.day + 900 } }];
  expect(deserialize(JSON.stringify(raw)).taxDue).toEqual([{ ...w.taxDue[0], parts: 5 }]);
});
