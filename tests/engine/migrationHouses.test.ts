/** Games saved before there were great families. And what a save may hold of them. */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import rawHouseCards from '../../src/datapacks/fittizio-it/houseEvents.json';
import rawHouses from '../../src/datapacks/fittizio-it/houses.json';
import { applyCommand } from '../../src/engine/commands';
import { unpackColumns } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { GREAT_FROM } from '../../src/engine/kinIds';
import { isOfHouses, loadLifeCards } from '../../src/engine/lifeCatalogue';
import { subjectsOf } from '../../src/engine/lifeFits';
import { toOneRate } from '../../src/engine/migrations/estate';
import { HOUSES_FOR_OLD_GAMES, toHouses } from '../../src/engine/migrations/houses';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { deserialize, problemsInSave, SAVE_VERSION, SaveError, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { HOUSE_NEWS } from '../../src/engine/types';
import type { World } from '../../src/engine/types';
import { housesView } from '../../src/engine/views/houses';
import { addHouses, HOUSE_FIELDS, NO_OTHER_HOUSES, NO_PUBLIC, PUBLIC_NUMBERS, smallWorld, withPlayer } from './helpers';
import { estateMovesOf, fingerprintOf15, playOn, unknownToAll } from './playOn';

const folder = new URL('../fixtures/', import.meta.url);
const names = readdirSync(folder).filter((name) => /^v\d+-/.test(name) && parseInt(name.slice(1), 10) < 16).sort();
const textOf = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

/** Made with `scripts/make-old-save.ts … estate` by the engine of version 15 as it was published (9d68d9a). */
const V15 = 'v15-9d68d9a.vgsave';

describe.each(names)('%s', (name) => {
  it('opens with the family of who is played for the only great one, plays on with others and is saved', () => {
    const w = deserialize(textOf(name)), mine = w.dynasty!.familyId;
    expect(w.version).toBe(SAVE_VERSION);
    expect({ houseTies: w.houseTies, houseNews: w.houseNews, nextHouseKinId: w.nextHouseKinId }).toEqual(NO_OTHER_HOUSES);
    expect(Object.entries(w.houses)).toEqual([[String(mine), { headId: w.playerId, since: w.dynasty!.heads[0]!.from, prestige: expect.any(Number) as number }]]);
    expect(w.pack.params.houses.reach).toBe('player');
    // The world leaves all it has to one heir, as it did.
    expect(w.pack.params.estate.reach).toBe('player');
    addHouses(w);
    advanceDays(w, 40);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  }, 20_000);

  it('says nothing of great families that are not there: no page of others, no card about them, no news', () => {
    const w = deserialize(textOf(name)), from = w.day;
    expect(w.pack.lifeEvents.filter(isOfHouses)).toEqual([]);
    // Nor would any come if it were in the pack.
    for (const def of loadLifeCards(rawHouseCards)) expect(subjectsOf(w, def), def.id).toEqual([]);
    advanceDays(w, 40);
    expect(housesView(w, w.playerId!)).toMatchObject({ areThereOthers: false, rows: [], mine: { isMine: true, isGreat: false } });
    expect(w.news.filter(({ day, kind, data }) => day > from && (HOUSE_NEWS as readonly string[]).includes(kind) && (data.withId !== undefined || data.houseId !== w.dynasty!.familyId))).toEqual([]);
  }, 20_000);
});

describe(V15, () => {
  /* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
  const opened = (): any => {
    const raw = JSON.parse(textOf(V15));
    unpackColumns(raw);
    return raw;
  };

  it('keeps everything there was, and has only what is new besides', () => {
    const before = toOneRate(opened()), w = deserialize(textOf(V15));
    const { pack: { params, ...pack }, version, ...others } = before;
    expect(version).toBe(15);
    expect(Object.keys(w)).toEqual([...Object.keys(before).filter((key) => key !== 'holdingCash'), ...HOUSE_FIELDS, 'holdingCash']);
    expect({ ...unknownToAll(w), pack: null, version: null }).toEqual({ ...others, pack: null, version: null, player: { ...others.player, ...NO_PUBLIC }, houses: w.houses, ...NO_OTHER_HOUSES });
    expect(w.pack).toEqual({ ...pack, lifeEvents: [...pack.lifeEvents, ...PUBLIC_CARDS_FOR_OLD_GAMES], params: { ...params, houses: HOUSES_FOR_OLD_GAMES, ...PUBLIC_NUMBERS } });
  });

  it('has as much of a name as who began the dynasty came from; with nobody played, or a dynasty that has ended, there is none', () => {
    const prestigeFrom = (family?: string) => {
      const raw = opened();
      if (family === undefined) delete raw.persons[raw.dynasty.founderId].origin;
      else raw.persons[raw.dynasty.founderId].origin.family = family;
      return toHouses(raw).houses[raw.dynasty.familyId].prestige;
    };
    expect([undefined, 'unknown', 'comfortable', 'business', 'famous'].map(prestigeFrom)).toEqual([0, 0, 0.05, 0.15, 0.5]);
    expect(toHouses({ ...opened(), dynasty: null, playerId: null }).houses).toEqual({});
    const over = opened();
    over.dynasty.ended = over.day;
    expect(toHouses(over).houses).toEqual({});
  });
  /* eslint-enable @typescript-eslint/no-explicit-any */

  /** What the engine of version 15 (9d68d9a) makes of its own save, with a player who does all that one could: with no reload and with one every 97 days. */
  // But for the dividends of what the player leads, one in each calendar year since the owner asked for it, as in searchSaves.test.ts, where it is the same: with twelve months between two it was 4f54e743….
  const EXPECTED = '9b332897da9b46f8c1eb656f5e2e1b4efe495d791a26d4cffa10add442d838c7';

  it.each([null, 97])('goes on for 800 days as with its own engine, opened again every so many days: %s', (reloadEvery) => {
    const { w, answers } = playOn({ deserialize, serialize, advanceDays, applyCommand }, textOf(V15), 800, reloadEvery, undefined, estateMovesOf);
    expect(checkInvariants(w)).toEqual([]);
    expect(fingerprintOf15(w)).toBe(EXPECTED);
    expect(answers).toMatchObject({ 'give ok': 8, 'writeWill ok': 1, 'court ok': 52 });
  }, 120_000);
});

it('gives old games the numbers of the pack as they were, but for whom they are', () => {
  // While 4D is not published, the two go together: whoever changes houses.json changes the copy too.
  expect(loadDataPack(rawFittizioIt).params.houses).toEqual(rawHouses);
  expect(HOUSES_FOR_OLD_GAMES).toEqual({ ...rawHouses, reach: 'player' });
});

describe('what a save may hold of the great families', () => {
  const good = withPlayer('large', { world: smallWorld(796, 0.05) });
  const { ally, foe, heads: [head] } = addHouses(good), mine = good.dynasty!.familyId;
  good.houses[ally]!.fadingSince = good.day - 100;

  it('is written and opened the same, key by key', () => {
    expect(problemsInSave(good)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(good)))).toBe(JSON.stringify(good));
  });

  const house = (w: World, id: number) => w.houses[id] as unknown as Record<string, unknown>;
  const tie = (w: World, i: number) => w.houseTies[i] as unknown as Record<string, unknown>;
  it.each<[string, (w: World) => void, string]>([
    ['no great families', (w) => delete (w as Partial<World>).houses, 'houses'], ['ties that are no list', (w) => ((w as unknown as Record<string, unknown>).houseTies = {}), 'houseTies'],
    ['no next id', (w) => delete (w as Partial<World>).nextHouseKinId, 'nextHouseKinId'], ['a next id that is taken', (w) => (w.nextHouseKinId = GREAT_FROM), 'the next id of the great families'],
    ['a next id of the other families', (w) => (w.nextHouseKinId = 3_000_000_009), 'nextHouseKinId'], ['a next id beyond the last', (w) => (w.nextHouseKinId = 2 ** 33), 'nextHouseKinId'],
    ['one led by nobody', (w) => (w.houses[ally]!.headId = 424_242), `house ${ally}: led by 424242, dead or missing`], ['one led by a word', (w) => (house(w, ally).headId = 'x'), `houses.${ally}`],
    ['one led by somebody of another', (w) => (w.houses[ally]!.headId = w.houses[foe]!.headId), 'who is not of it'], ['one led by who has died', (w) => (w.persons[head]!.deathDay = w.day), 'dead or missing'],
    ['one since tomorrow', (w) => (w.houses[ally]!.since = w.day + 1), `houses.${ally}`], ['one that fades since tomorrow', (w) => (w.houses[ally]!.fadingSince = w.day + 1), `houses.${ally}`],
    ['prestige beyond all', (w) => (w.houses[ally]!.prestige = 1.1), `houses.${ally}`], ['prestige below nothing', (w) => (w.houses[ally]!.prestige = -0.1), `houses.${ally}`],
    ['prestige that is no number', (w) => (house(w, ally).prestige = null), `houses.${ally}`], ['one of no family', (w) => (w.houses[424_242] = { ...w.houses[ally]! }), 'house 424242: of a family that is not there'],
    ['no great family for who is played', (w) => { w.houseTies = []; delete w.houses[mine]; }, 'for as long as the dynasty goes on'], ['that of who is played led by another', (w) => (w.houses[mine]!.headId = head), 'who is not of it'],
    ['that of who is played fading', (w) => (w.houses[mine]!.fadingSince = w.day), 'fading and not great'], ['one great besides, and not that of who is played', (w) => (w.houses[ally]!.great = { since: w.day }), 'great besides'],
    ['a tie with oneself', (w) => (w.houseTies[0]!.b = w.houseTies[0]!.a), 'not two of them'], ['a tie with who is none', (w) => (w.houseTies[1]!.b = 2 ** 31), 'not two of them'],
    ['a tie there twice', (w) => w.houseTies.push({ ...w.houseTies[1]! }), 'there twice'], ['ties out of order', (w) => w.houseTies.reverse(), 'out of order'],
    ['a tie over before it began', (w) => (w.houseTies[0]!.until = w.houseTies[0]!.since), 'until'], ['a tie for ever', (w) => (w.houseTies[0]!.until = w.day + 99_999), 'houseTies.0'],
    ['a tie since tomorrow', (w) => (w.houseTies[0]!.since = w.day + 1), 'houseTies.0'], ['a tie of a kind there is not', (w) => (tie(w, 0).kind = 'truce'), 'houseTies.0'],
    ['a feud for a wedding', (w) => { const one = w.houseTies.find(({ kind }) => kind === 'feud')!; one.why = 'wedding'; }, 'not a tie between two of them'], ['a tie of nobody', (w) => (tie(w, 0).personIds = ['x']), 'houseTies.0'],
    ['a feud over no market', (w) => { const one = w.houseTies.find(({ kind }) => kind === 'feud')!; one.why = 'market'; }, 'not a tie between two of them'],
    ['a market that is none', (w) => (tie(w, 0).market = { sectorId: 3, companyId: 1, lostId: 2, isFirst: true }), 'houseTies.0'], ['a feud that is worn', (w) => { const one = w.houseTies.find(({ kind }) => kind === 'feud')!; one.worn = 5; }, 'not a tie between two of them'],
    ['half a tie', (w) => (tie(w, 0).a = 0.5), 'houseTies.0'],
  ])('refuses %s', (_, damage, named) => {
    const w = structuredClone(good);
    damage(w);
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  });

  it('spoils of the numbers of the pack are refused one at a time', () => {
    const { houses } = good.pack.params;
    type Raw = Record<string, unknown> & { [K in 'rise' | 'fall' | 'ways' | 'ties' | 'market' | 'prestige' | 'news']: Record<string, unknown> };
    const spoil: [string, (params: Raw) => void][] = [
      ['reach', (p) => (p.reach = 'nobody')], ['perScale', (p) => (p.perScale = -1)], ['most', (p) => (p.most = 4.5)], ['rise', (p) => (p.rise.richest = 0)], ['rise', (p) => (p.rise.stars = 6)], ['fall', (p) => (p.fall.years = 0)], ['fall', (p) => (p.fall.richest = 100)],
      ['members', (p) => (p.members = 1)], ['rememberedYears', (p) => delete p.rememberedYears], ['ways', (p) => (p.ways.among = 1.1)], ['ways', (p) => (p.ways.wills = '1')], ['ties', (p) => (p.ties.lean = -0.1)],
      ['ties', (p) => (p.ties.ownMind = 101)], ['ties', (p) => (p.ties.feudYears = 0)], ['ties', (p) => (p.ties.most = 0)], ['ties', (p) => delete p.ties.mostOurs], ['ties', (p) => (p.ties.peacePart = 2)], ['prestige', (p) => (p.prestige.start = { unknown: 0 })],
      ['ways', (p) => delete p.ways.ours], ['market', (p) => (p.market.weight = 2)], ['market', (p) => (p.market.years = 0)], ['market', (p) => (p.market.chance = -1)], ['market', (p) => delete p.market.wear],
      ['prestige', (p) => (p.prestige.fadeY = 2)], ['prestige', (p) => (p.prestige.childStars = 0)], ['prestige', (p) => (p.prestige.mostLed = 0)], ['news', (p) => (p.news.aYear = 53)], ['news', (p) => delete p.news.first],
    ];
    for (const [where, damage] of spoil) {
      const w = { ...good, pack: { ...good.pack, params: { ...good.pack.params, houses: structuredClone(houses) } } } as World;
      damage(w.pack.params.houses as unknown as Raw);
      expect(problemsInSave(w).join('\n'), where).toContain(where);
    }
  });
});
