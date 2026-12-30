/** Games saved before there was public life. And what a save may hold of it. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import rawPublicCards from '../../src/datapacks/fittizio-it/publicEvents.json';
import rawPublicLife from '../../src/datapacks/fittizio-it/publicLife.json';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { applyCommand } from '../../src/engine/commands';
import { unpackColumns } from '../../src/engine/columns';
import { DataPackError, loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { toOneRate } from '../../src/engine/migrations/estate';
import { PUBLIC_CARDS_FOR_OLD_GAMES, PUBLIC_LIFE_FOR_OLD_GAMES, toPublicLife } from '../../src/engine/migrations/publicLife';
import { deserialize, problemsInSave, SaveError, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import type { World } from '../../src/engine/types';
import { mkPerson, NO_PUBLIC, PUBLIC_NUMBERS, smallWorld, withPlayer } from './helpers';
import { estateMovesOf, fingerprintOf16, playOn, unknownToAll } from './playOn';

/** Made with `scripts/make-old-save.ts … estate` by the engine of version 16 as it was published (dab9501a). */
const text = gunzipSync(readFileSync(new URL('../fixtures/v16-dab9501.vgsave', import.meta.url))).toString('utf8');
/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
const opened = (): any => { const raw = JSON.parse(text); unpackColumns(raw); return raw; };

describe('v16-dab9501.vgsave', () => {
  it('keeps everything there was, and has only what is new besides', () => {
    const before = toOneRate(opened()), w = deserialize(text), { pack: { params, ...pack }, version, player, ...others } = before;
    expect(version).toBe(16);
    expect({ ...unknownToAll(w), pack: null, version: null, player: null }).toEqual({ ...others, pack: null, version: null, player: null });
    expect(w.player).toEqual({ ...player, ...NO_PUBLIC });
    expect(w.pack).toEqual({ ...pack, lifeEvents: [...pack.lifeEvents, ...PUBLIC_CARDS_FOR_OLD_GAMES], params: { ...params, ...PUBLIC_NUMBERS } });
    expect(checkInvariants(w)).toEqual([]);
  });
  /* eslint-enable @typescript-eslint/no-explicit-any */

  it('has nothing of a player where nobody plays', () => expect(toPublicLife({ ...opened(), player: null }).player).toBeNull());

  /** What the engine of version 16 (dab9501a) makes of its own save, with a player who does all that one could: with no reload and with one every 97 days. */
  const EXPECTED = 'f24e3af0f86dcbe40a55129051d67aa9afb3f1c4f3f666090f853e4ac5adfde7';

  it.each([null, 97])('goes on for 800 days as with its own engine, opened again every so many days: %s', (reloadEvery) => {
    const { w, answers } = playOn({ deserialize, serialize, advanceDays, applyCommand }, text, 800, reloadEvery, undefined, estateMovesOf);
    expect(checkInvariants(w)).toEqual([]);
    expect(fingerprintOf16(w)).toBe(EXPECTED);
    expect(answers).toMatchObject({ 'give ok': 8, 'writeWill ok': 1, 'court ok': 52 });
  }, 120_000);
});

it('gives old games the numbers of the pack as they were', () => {
  // While layer 5 is not published, the two go together: whoever changes publicLife.json changes the copy too. Of bargaining, which came before, see `BARGAIN_OF_BEFORE`.
  expect(loadDataPack(rawFittizioIt).params.publicLife).toEqual(rawPublicLife);
  // In them it is of who is played alone, as soon as it is of everybody in a new one.
  expect(PUBLIC_LIFE_FOR_OLD_GAMES).toEqual({ ...rawPublicLife, reach: rawPublicLife.reach === 'world' ? 'player' : 'none' });
  expect(PUBLIC_CARDS_FOR_OLD_GAMES).toEqual(rawPublicCards);
});

describe('what a save may hold of it', () => {
  const good = withPlayer('large', { world: smallWorld(796, 0.05) }), me = good.playerId!, [first, second] = good.companyIds.map((id) => good.companies[id]!), other = mkPerson(good).id;
  first!.faces = [{ personId: other, feeM: 50_000, since: good.day - 30, until: good.day + 300, paid: 50_000 }, { personId: me, feeM: 90_000, since: good.day, until: good.day + 365, paid: 0, renews: true }];
  Object.assign(good.player!, {
    talks: [{ post: { kind: 'face', companyId: second!.id }, personId: me, first: { payM: 30_000, sharesPermille: 0 }, theirs: { payM: 40_000, sharesPermille: 0 }, mine: { payM: 60_000, sharesPermille: 0 }, rounds: 1, since: good.day, until: good.day + 30 }],
    publicLife: {
      presence: 'bold', care: 'paid', since: good.day - 40, before: { presence: 'normal', until: good.day + 140 }, followers: 120_000, credit: 0.6, earned: 900_000,
      years: [{ day: good.day - 100, personId: me, popularity: 0.3, followers: 40_000 }], told: { [`dismissal:${first!.id}`]: good.day - 10 },
    },
  });

  it('is written and opened the same, key by key', () => {
    expect(problemsInSave(good)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(good)))).toBe(JSON.stringify(good));
  });

  type Loose = Record<string, unknown>;
  const life = (w: World) => w.player!.publicLife as unknown as Loose, talk = (w: World) => w.player!.talks![0] as unknown as Loose, face = (w: World, i = 0) => w.companies[first!.id]!.faces![i] as unknown as Loose;
  it.each<[string, (w: World) => void, string]>([
    ['no public life', (w) => delete (w.player as unknown as Loose).publicLife, 'player.publicLife'], ['a presence there is not', (w) => (life(w).presence = 'loud'), 'publicLife.presence'], ['nobody who sees to it', (w) => (life(w).care = null), 'publicLife.care'],
    ['a change tomorrow', (w) => (life(w).since = w.day + 1), 'publicLife.since'], ['a presence of before with no end', (w) => (life(w).before = { presence: 'bold' }), 'publicLife.before'],
    ['half a follower', (w) => (life(w).followers = 0.5), 'publicLife.followers'], ['fewer than none', (w) => (life(w).followers = -1), 'publicLife.followers'], ['more than anybody has', (w) => (life(w).followers = 1e9), 'followers'],
    ['more belief than there is', (w) => (life(w).credit = 1.1), 'publicLife.credit'], ['a debt for what it brought', (w) => (life(w).earned = -5), 'publicLife.earned'], ['a year that is none', (w) => (life(w).years = [{ day: w.day }]), 'publicLife.years'],
    ['a fact there is not', (w) => (life(w).told = { 'murder:5': w.day }), 'publicLife.told'], ['a fact of tomorrow', (w) => (life(w).told = { 'feud:5': w.day + 1 }), 'publicLife.told'], ['a fact about nothing', (w) => (life(w).told = { feud: w.day }), 'publicLife.told'],
    ['popularity beyond all', (w) => (w.persons[me]!.repPublic = 1.2), 'popularity is 1.2'], ['popularity that is no number', (w) => ((w.persons[me] as unknown as Loose).repPublic = null), 'popularity'],
    ['talks that are no list', (w) => ((w.player as unknown as Loose).talks = {}), 'player.talks'], ['talks with nothing first said', (w) => delete talk(w).first, 'player.talks'], ['talks about nothing', (w) => (talk(w).post = { kind: 'dinner' }), 'player.talks'], ['talks of an area there is not', (w) => (talk(w).post = { kind: 'cLevel', companyId: 1, area: 'space' }), 'player.talks'],
    ['talks of a sector there is not', (w) => (talk(w).post = { kind: 'founding', sectorId: 'x' }), 'player.talks'], ['terms that are none', (w) => (talk(w).theirs = { payM: 5 }), 'player.talks'], ['more than all of a company', (w) => (talk(w).mine = { payM: 5, sharesPermille: 1001 }), 'player.talks'],
    ['more rounds than there are', (w) => (talk(w).rounds = 3), 'longer than they may be'], ['talks with who is no more', (w) => (talk(w).personId = 424_242), 'one of them is no more'], ['talks about a company that is no more', (w) => (talk(w).post = { kind: 'face', companyId: 424_242 }), 'one of them is no more'],
    ['talks there twice', (w) => w.player!.talks!.push(structuredClone(w.player!.talks![0]!)), 'twice'],
    ['a face that is nobody’s', (w) => (face(w).personId = 424_242), 'dead or missing'], ['a face paid less than nothing', (w) => (face(w).feeM = -1), 'faces'], ['a face for ever', (w) => (face(w).until = w.day + 99_999), 'faces'], ['a face that goes on perhaps', (w) => (face(w, 1).renews = 1), 'faces'],
    ['customers less than none', (w) => (w.companies[first!.id]!.drawn = -0.1), 'drawn'], ['faces that are no list', (w) => ((w.companies[first!.id] as unknown as Loose).faces = {}), 'faces'], ['the same face twice', (w) => (face(w, 1).personId = other), 'twice'], ['a contract over before it began', (w) => (face(w).until = w.day - 60), 'over before it began'],
    ['more faces than there may be', (w) => w.companies[first!.id]!.faces!.push(...[1, 2].map(() => ({ personId: mkPerson(w).id, feeM: 1, since: w.day, until: w.day + 9, paid: 0 }))), '4 faces'],
    ['a face of too many companies', (w) => { for (const id of w.companyIds.slice(2, 5)) w.companies[id]!.faces = [{ personId: other, feeM: 1, since: w.day, until: w.day + 9, paid: 0 }]; }, 'the face of 4 companies'],
  ])('refuses %s', (_, damage, named) => {
    const w = structuredClone(good);
    damage(w);
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  });

  it.each(['x', -5, 1.5, null])('refuses a card that offers %s a month', (feeM) => {
    const w = structuredClone(good), id = 9_001;
    w.player!.lifeCards = { [id]: { id, defId: 'unVoltoPerUnAnno', personId: null, companyId: second!.id, openedDay: w.day, deadlineDay: w.day + 10, cash: 5, feeM: 5_000_00 } };
    expect(problemsInSave(w).filter((problem) => problem.includes('lifeCards'))).toEqual([]);
    (w.player!.lifeCards[id] as unknown as Loose).feeM = feeM;
    expect(problemsInSave(w).join('\n')).toContain('lifeCards');
  });

  it('spoils of the numbers of the pack are refused one at a time', () => {
    type Raw = Record<string, Record<string, unknown>>;
    const spoil: [string, (params: { publicLife: Raw; bargain: Raw }) => void][] = [
      ['publicLife.reach', ({ publicLife: p }) => ((p as Loose).reach = 'some')], ['publicLife.followers', ({ publicLife: p }) => ((p as Loose).followers = [0, 5, 4, 9, 9, 9])], ['publicLife.followers', ({ publicLife: p }) => ((p as Loose).followers = [1, 5, 6, 9, 9, 9])],
      ['publicLife.presence', ({ publicLife: p }) => (p.presence!.reserved = { follow: 0.1, talk: 0, attention: 0 })], ['publicLife.clients', ({ publicLife: p }) => (p.clients!.sectors = { spazio: 1 })], ['publicLife.clients', ({ publicLife: p }) => (p.clients!.part = 2)],
      ['publicLife.faces', ({ publicLife: p }) => (p.faces!.again = [1])], ['publicLife.faces', ({ publicLife: p }) => (p.faces!.own = 1.1)], ['publicLife.market', ({ publicLife: p }) => (p.market!.want = { idea: 0 })], ['publicLife.traits', ({ publicLife: p }) => (p.traits!.nessuno = { follow: 0, talk: 0 })],
      ['publicLife.talk', ({ publicLife: p }) => (p.talk!.facts = { feud: 1 })], ['publicLife.cards', ({ publicLife: p }) => (p.cards!.aYear = 6)], ['publicLife.fame', ({ publicLife: p }) => (p.fame!.upTo = 1.5)],
      ['bargain.rounds', ({ bargain: b }) => ((b as Loose).rounds = 0)], ['bargain.shutMonths', ({ bargain: b }) => delete b.shutMonths!.hire], ['bargain.room', ({ bargain: b }) => (b.room!.advert = -0.1)], ['bargain.moves', ({ bargain: b }) => delete b.moves!.skill], ['bargain.leaves', ({ bargain: b }) => ((b as Loose).leaves = 0)],
    ];
    for (const [where, damage] of spoil) {
      const raw = structuredClone(rawFittizioIt) as unknown as { params: { publicLife: Raw; bargain: Raw } };
      damage(raw.params);
      let problems: string[] = [];
      try { loadDataPack(raw); } catch (error) { problems = (error as DataPackError).problems; }
      expect(problems.join('\n'), where).toContain(where);
    }
  });
});
