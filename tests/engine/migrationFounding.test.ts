/**
 * Games saved before the player could found companies: they may from the day they are opened, by the rules of a new
 * game, and as long as they do not everything goes on as it would have. And what a save may hold of who has founded.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { abilityOf } from '../../src/engine/abilities';
import { applyCommand } from '../../src/engine/commands';
import { unpackColumns } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import {
  founderRules, ideaCostsM, ideaQuality, leadersFor, leadPreview, minCapital, monthsOfMoney, nameProblem, sectorYears,
} from '../../src/engine/founding';
import { checkInvariants } from '../../src/engine/invariants';
import { endCompany } from '../../src/engine/lifecycle';
import { CHARACTER_FOR_OLD_GAMES } from '../../src/engine/migrations/character';
import { FAMILY_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/family';
import { ESTATE_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/estate';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { HOLDING_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/holding';
import { LIFE_EVENTS_FOR_OLD_GAMES, RELATIONS_FOR_OLD_GAMES } from '../../src/engine/migrations/relations';
import { FOUNDER_FOR_OLD_GAMES } from '../../src/engine/migrations/founding';
import { addPlayer } from '../../src/engine/player';
import { deserialize, problemsInSave, SAVE_VERSION, SaveError, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import type { FoundedCompany, World } from '../../src/engine/types';
import { addFounded, NO_HOLDINGS, NO_LEGACY, HOUSE_FIELDS, NO_OTHER_HOUSES, NO_LIFE, PLAYER, smallWorld, withFamilies, withTraitChoices } from './helpers';
import { fingerprintOf9, playOn, workMovesOf, withoutLives, unknownToAll } from './playOn';

const folder = new URL('../fixtures/', import.meta.url);
const names = readdirSync(folder).filter((name) => /^v[1-9]-/.test(name)).sort();
const textOf = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

/**
 * Made with `scripts/make-old-save.ts … work` by the published engine of version 9, 77d8abf: its player has worked for two
 * years in a company, works in another where something waits for their choice, and is offered a post elsewhere.
 */
const V9 = 'v9-77d8abf.vgsave';

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
it('has saves of every published version', () => {
  expect(new Set(names.map((name) => name[1]))).toEqual(new Set(['1', '2', '4', '5', '6', '7', '8', '9']));
});

describe.each(names)('%s', (name) => {
  it('opens with nothing founded, and its player may found by the rules of a new game', () => {
    const w = deserialize(textOf(name));
    expect(w.version).toBe(SAVE_VERSION);
    expect(checkInvariants(w)).toEqual([]);
    expect(w.player).not.toHaveProperty('founded');
    expect(w.player).not.toHaveProperty('earlyBuyers');
    expect(founderRules(w)).toEqual(FOUNDER_FOR_OLD_GAMES);
    const [me, before] = [w.playerId!, serialize(w)];
    const { range: [least, most] } = founderRules(w).quality;
    expect(nameProblem(w, 'Prova Nuova')).toBeNull();
    expect(leadPreview(w, me).attention).toBeGreaterThan(0);
    for (const { id } of w.pack.sectors) {
      expect(minCapital(w, id)).toBeGreaterThan(0);
      expect(ideaCostsM(w, id)).toBeGreaterThan(0);
      expect(monthsOfMoney(w, id, 10 * minCapital(w, id)).months).toBeGreaterThan(0);
      const quality = ideaQuality(w, me, id);
      expect(quality >= least && quality <= most).toBe(true);
    }
    // Asking changes nothing.
    expect(serialize(w)).toBe(before);
  });

  it('goes on with a founded company as any game, saved and opened again', () => {
    const w = deserialize(textOf(name));
    addFounded(w);
    expect(checkInvariants(w)).toEqual([]);
    const again = deserialize(serialize(w));
    expect(JSON.stringify(again)).toBe(JSON.stringify(w));
  });
});

it('in a game whose people have one ability for ever, that one counts for the idea', () => {
  const w = deserialize(textOf('v8-presidente.vgsave'));
  const me = w.playerId!;
  const { flat } = w.persons[me]!;
  expect(flat).toBeGreaterThan(0);
  expect([abilityOf(w, me, 'lead').now, abilityOf(w, me, 'product').now]).toEqual([flat, flat]);
});

it('somebody can be found to lead a company in an old game', () => {
  const w = deserialize(textOf(V9));
  expect(w.pack.sectors.flatMap(({ id }) => leadersFor(w, w.playerId!, id)).length).toBeGreaterThan(0);
});

describe(V9, () => {
  const before = JSON.parse(textOf(V9));
  unpackColumns(before);

  it('keeps everything there was: the post, the choice that waits, the offer and the post of before', () => {
    const w = deserialize(textOf(V9));
    const { pack: { params, ...pack }, version, player, ...others } = before;
    expect(version).toBe(9);
    expect(Object.keys(w)).toEqual([...Object.keys(before), 'bonds', 'dynasty', 'holdingIds', 'nextHoldingId', ...Object.keys(NO_LEGACY), ...HOUSE_FIELDS, 'holdingCash']);
    expect(JSON.parse(JSON.stringify({ ...unknownToAll(w), pack: null, version: null, player: null }, withoutLives))).toEqual({ ...others, pack: null, version: null, player: null, bonds: {}, dynasty: w.dynasty, ...NO_HOLDINGS, ...NO_LEGACY, houses: w.houses, ...NO_OTHER_HOUSES });
    expect(w.player).toEqual({ ...player, knownTraits: {}, ...NO_LIFE });
    const { catalogue: traits, ...character } = CHARACTER_FOR_OLD_GAMES;
    expect(w.pack).toEqual({ ...pack, params: withFamilies({ ...params, founder: FOUNDER_FOR_OLD_GAMES, ...character, ...RELATIONS_FOR_OLD_GAMES }), setbacks: withTraitChoices(pack.setbacks), traits, lifeEvents: [...LIFE_EVENTS_FOR_OLD_GAMES, ...FAMILY_CARDS_FOR_OLD_GAMES, ...HOLDING_CARDS_FOR_OLD_GAMES, ...ESTATE_CARDS_FOR_OLD_GAMES, ...PUBLIC_CARDS_FOR_OLD_GAMES] });
    const me = w.playerId!;
    const [job] = w.roles[me]!;
    expect(job).toMatchObject({ kind: 'cLevel' });
    expect(Object.values(w.setbacks).map(({ companyId }) => companyId)).toContain(job!.companyId);
    expect(Object.keys(w.player!.jobOffers)).toHaveLength(1);
    expect(w.careers[me]).toMatchObject([{ kind: 'cLevel' }]);
    // Those two years and what they are doing now have taught them a sector, which a founder counts.
    expect(Math.max(...w.pack.sectors.map(({ id }) => sectorYears(w, me, id)))).toBeGreaterThan(1.5);
  });

  /** What the published engine makes of its own save, with a player who also works: taken with 77d8abf, with no reload and with one every 97 days. */
  const EXPECTED = '892abbd50b1a9d3405f779ff7ad789603add20fa8db6a8177893e3a7465e6263';

  it.each([null, 97])('goes on for 800 days as with its own engine, opened again every so many days: %s', (reloadEvery) => {
    const { w, answers } = playOn({ deserialize, serialize, advanceDays, applyCommand }, textOf(V9), 800, reloadEvery, undefined, workMovesOf);
    expect(checkInvariants(w)).toEqual([]);
    expect(fingerprintOf9(w)).toBe(EXPECTED);
    expect(answers).toMatchObject({ 'answerSetback ok': 1, 'answerJobOffer ok': 2, 'resign ok': 2 });
  }, 120_000);
});

it('gives old games the numbers of the pack as they were', () => {
  // While the balance of C is not published, the two go together: whoever changes founder.json changes the copy too.
  expect(FOUNDER_FOR_OLD_GAMES).toEqual(loadDataPack(rawFittizioIt).params.founder);
});

describe('what a save may hold of who has founded', () => {
  const good = smallWorld(717, 0.02);
  addPlayer(good, PLAYER);
  const { id } = addFounded(good);
  const kept = (w: World) => w.player!.founded![id]! as FoundedCompany & Record<string, any>;

  it('comes back the same, key by key', () => {
    expect(problemsInSave(good)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(good)))).toBe(JSON.stringify(good));
  });

  it.each<[string, (w: World) => void, string]>([
    ['companies that are a list', (w) => (w.player!.founded = [] as any), 'player.founded: not a record'],
    ['nothing in place of the companies', (w) => (w.player!.founded = null as any), 'player.founded: not a record'],
    ['a company under another id', (w) => (kept(w).id += 1), 'not an entry with that id'],
    ['a founding on no day', (w) => delete (kept(w) as any).day, '.day'],
    ['a founding still to come', (w) => (kept(w).day = w.day + 1), '.day'],
    ['a founding half way through a day', (w) => (kept(w).day -= 0.5), '.day'],
    ['a sector there is not', (w) => (kept(w).sectorId = 'magia'), 'sectorId: no such sector'],
    ['half a share kept', (w) => (kept(w).pool = 0.5), '.pool'],
    ['fewer than no shares kept', (w) => (kept(w).pool = -1), '.pool'],
    ['somebody at its head who is nobody', (w) => delete (kept(w).lead as any).personId, 'lead.personId'],
    ['a head who is a word', (w) => (kept(w).lead = 'lei' as any), 'lead'],
    ['a head paid less than nothing', (w) => (kept(w).lead!.payM = -1), 'lead.payM'],
    ['a head paid more than anybody asks', (w) => (kept(w).lead!.payM = 1e15), 'lead.payM'],
    ['a share and a half promised', (w) => (kept(w).lead!.sharesDue = 1.5), 'lead.sharesDue'],
    ['no money paid in', (w) => delete (kept(w) as any).paidIn, '.paidIn'],
    ['less than nothing paid in', (w) => (kept(w).paidIn = -1), '.paidIn'],
    ['half a cent of the player\'s', (w) => (kept(w).own = 0.5), '.own'],
    ['nothing known of what was taken', (w) => (kept(w).taken = NaN), '.taken'],
    ['work that gave money back', (w) => (kept(w).worked = -1), '.worked'],
    ['a company grown by half', (w) => (kept(w).grown = 0.5 as any), '.grown'],
    ['buyers of no year', (w) => delete (w.player!.earlyBuyers as any).year, 'earlyBuyers.year'],
    ['buyers of a year to come', (w) => (w.player!.earlyBuyers!.year += 1), 'earlyBuyers.year'],
    ['buyers that are a number', (w) => (w.player!.earlyBuyers!.ids = 3 as any), 'earlyBuyers.ids'],
    ['a buyer who is a word', (w) => (w.player!.earlyBuyers!.ids = ['lui' as any]), 'earlyBuyers.ids'],
    ['a company nobody remembers', (w) => { const { [id]: c } = w.player!.founded!; w.player!.founded = { 99999: { ...c!, id: 99999 } }; }, 'neither there nor remembered'],
    ['more shares kept than the player has', (w) => (kept(w).pool = 9_501), 'shares are kept or promised'],
    ['more spent than was paid in', (w) => (kept(w).worked = kept(w).paidIn + 1), 'more than was paid in'],
  ])('refuses %s', (_, damage, named) => {
    const w = structuredClone(good);
    damage(w);
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  });

  it('mends, on opening, more of the player\'s than was paid in: a fault of ours left it so in games already saved; the engine must not make another', () => {
    const w = structuredClone(good);
    kept(w).own = kept(w).paidIn + 1;
    expect(problemsInSave(w).join('\n')).toContain('more than was paid in');
    expect(kept(deserialize(serialize(w))).own).toBe(kept(w).paidIn);
  });

  it.each<[string, unknown]>([
    ['a text', '<svg onload="alert(1)">'], ['nothing', null], ['too few entries', [2, 'linea', 100]], ['a number that is not', [2, 'linea', NaN, 'ff0000', []]],
    ['more than fits', [2, 'linea', 100, 'x'.repeat(2_000), []]], ['lists without end', [2, 'linea', 100, 'ff0000', [[[[1]]]]]],
  ])('drops a logo that is %s, and opens: the automatic one shows', (_, logo) => {
    const w = structuredClone(good);
    kept(w).logo = logo as never;
    expect(problemsInSave(w)).toEqual([]);
    const { logo: gone, ...others } = kept(good);
    expect(gone).toBeDefined();
    expect(deserialize(serialize(w)).player!.founded![id]).toEqual(others);
  });

  it('keeps an ended company with its logo, and nothing that was to be given of it', () => {
    const w = structuredClone(good);
    endCompany(w, id, 'liquidated');
    expect(problemsInSave(w)).toEqual([]);
    kept(w).pool = 1;
    expect(checkInvariants(w).join('\n')).toContain('shares are kept or promised');
    delete kept(w).pool;
    expect(deserialize(serialize(w)).player!.founded![id]!.logo).toEqual(kept(good).logo);
  });
});
/* eslint-enable @typescript-eslint/no-explicit-any */
