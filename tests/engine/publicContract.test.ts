/** What the rules of public life and of bargaining, the views and the screens have agreed on, whoever builds each of them (plan of layer 5, Task 1). */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { beginTalks, talksOf } from '../../src/engine/bargain';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { facedBy, facesOf, signFace } from '../../src/engine/faces';
import { checkInvariants } from '../../src/engine/invariants';
import { loadLifeCards } from '../../src/engine/lifeCatalogue';
import type { LifeCardDef } from '../../src/engine/lifeCatalogue';
import { stepLifeDay } from '../../src/engine/lifeEvents';
import { endCompany } from '../../src/engine/lifecycle';
import { applyCommand } from '../../src/engine/player';
import { followersAt, popularityStars, publicByCard, tellPublic } from '../../src/engine/publicLife';
import { deserialize, serialize } from '../../src/engine/save';
import { passOn } from '../../src/engine/succession';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { BARGAIN_BLOCKS, PUBLIC_BLOCKS, PUBLIC_NEWS } from '../../src/engine/types';
import type { Command, World } from '../../src/engine/types';
import { bargainView, newsView, popularView, publicLifeView, soughtView, talksView } from '../../src/engine/views';
import { bargainBlocks } from '../../src/i18n/bargain';
import { it as words } from '../../src/i18n/it';
import { publicBlocks, publicPlain, publicTags } from '../../src/i18n/publicLife';
import { mkCompany, mkPerson, NO_PUBLIC, smallWorld, withPlayer, withoutPublicLife } from './helpers';

const world = (seed = 797) => withPlayer('large', { world: smallWorld(seed, 0.05) });
/** The same with public life, as its last task will leave the pack. */
const open = () => { const w = world(); w.pack.params.publicLife.reach = 'world'; return w; };
const sound = (w: World) => { expect(checkInvariants(w)).toEqual([]); expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w)); };

describe('while there is none', () => {
  it('nothing in a new game has anything of it: private, followed by nobody, with nothing on the table', () => {
    const w = withoutPublicLife(world()), me = w.playerId!;
    expect(w.player).toMatchObject(NO_PUBLIC);
    advanceDays(w, 400);
    expect(w.player).toMatchObject(NO_PUBLIC);
    expect(Object.values(w.persons).every(({ repPublic }) => repPublic === 0)).toBe(true);
    expect(w.news.some(({ kind }) => (PUBLIC_NEWS as readonly string[]).includes(kind))).toBe(false);
    expect(publicLifeView(w, me)).toMatchObject({ isOpen: false, popularity: 0, followers: 0, deals: [] });
    expect(popularView(w, me)).toEqual({ total: 0, rows: [], mine: null });
  });

  it('every command is refused with a reason in words, and changes nothing', () => {
    const w = withoutPublicLife(world()), me = w.playerId!, companyId = w.companyIds[0]!, before = serialize(w);
    const post = { kind: 'face' as const, companyId };
    const asks: [Command, string][] = [
      [{ c: 'setProfile', presence: 'bold', care: 'self' }, 'noPublicLife'], [{ c: 'signFace', companyId, personId: me, feeM: 5 }, 'noPublicLife'], [{ c: 'keepFace', companyId, personId: me, renews: true }, 'noPublicLife'], [{ c: 'leaveFace', companyId, personId: me }, 'noPublicLife'],
      [{ c: 'nameTerms', post, personId: me, payM: 5, sharesPermille: 0 }, 'noTalks'], [{ c: 'leaveTalks', post, personId: me }, 'noTalks'],
    ];
    for (const [cmd, error] of asks) {
      expect(applyCommand(w, cmd), cmd.c).toEqual({ ok: false, error });
      expect(words.errors[error as keyof typeof words.errors]).toMatch(/\.$/);
    }
    expect(serialize(w)).toBe(before);
    expect(soughtView(w, me, { post, among: 'market', name: '', sort: 'ability', onlyComing: false, offset: 0, limit: 10 })).toMatchObject({ total: 0, rows: [] });
  });

  it('there are words for each refusal and each entry of the log', () => {
    expect(Object.keys(publicBlocks).sort()).toEqual([...PUBLIC_BLOCKS].sort());
    expect(Object.keys(bargainBlocks).sort()).toEqual([...BARGAIN_BLOCKS].sort());
    for (const list of [publicTags, publicPlain]) expect(Object.keys(list).sort()).toEqual([...PUBLIC_NEWS].sort());
  });

  it('what is paid to who lends their face is read by who is close to the company alone', () => {
    const w = open(), c = w.companies[w.companyIds.find((id) => !w.companies[id]!.listed && (w.companies[id]!.shares[w.playerId!] ?? 0) === 0)!]!;
    tellPublic(w, 'faceSigned', { name: 'Lia Neri', feeM: 77_000 }, { companyId: c.id, isOurs: false });
    expect(newsView(w, w.playerId!, 0, 5, false).rows.find(({ kind }) => kind === 'faceSigned')!.data).toEqual({ name: 'Lia Neri' });
  });
});

describe('popularity', () => {
  it('goes from no star, where fame goes from one; and each star has many times the followers of the one before', () => {
    expect([0, 0.04, 0.2, 0.5, 1, 2].map(popularityStars)).toEqual([0, 0, 1, 2.5, 5, 5]);
    const { publicLife } = loadDataPack(rawFittizioIt).params;
    expect([0, 0.2, 0.4, 0.6, 0.8, 1].map((x) => followersAt(publicLife, x))).toEqual([0, 5_000, 50_000, 500_000, 3_000_000, 15_000_000]);
    const all = Array.from({ length: 101 }, (_, i) => followersAt(publicLife, i / 100));
    expect(all.every((n, i) => Number.isInteger(n) && (i === 0 || n >= all[i - 1]!))).toBe(true);
  });

  it('nobody under age has any say in it', () => {
    const w = open(), child = bearChild(w, [w.playerId!], w.day - 12 * 366);
    passOn(w, child, 'inherited');
    expect(applyCommand(w, { c: 'setProfile', presence: 'bold', care: 'self' })).toEqual({ ok: false, error: 'notOfAge' });
  });
});

describe('the one contract', () => {
  it('is on the company, whichever side the player is on; one a person, and no more than there may be of either', () => {
    const w = open(), me = w.playerId!, [a, b, c, d] = w.companyIds;
    signFace(w, a!, me, 80_000);
    signFace(w, a!, me, 90_000);
    expect(facesOf(w.companies[a!]!)).toEqual([{ personId: me, feeM: 80_000, since: w.day, until: expect.any(Number), paid: 0 }]);
    for (const id of [b, c, d]) signFace(w, id!, me, 1);
    expect(facedBy(w, me).map(({ id }) => id)).toEqual([a, b, c]);
    expect(publicLifeView(w, me)!.deals.map(({ companyId, feeM }) => [companyId, feeM])).toEqual([[a, 80_000], [b, 1], [c, 1]]);
    for (let i = 0; i < 4; i++) signFace(w, d!, mkPerson(w).id, 1);
    expect(facesOf(w.companies[d!]!)).toHaveLength(3);
    sound(w);
  });

  it('ends with who dies, and with the company; and so does what is on the table', () => {
    const w = open(), me = w.playerId!, lia = mkPerson(w).id, [a, b] = w.companyIds;
    signFace(w, a!, lia, 1);
    signFace(w, b!, me, 1);
    beginTalks(w, a!, lia, { payM: 5, sharesPermille: 0 });
    beginTalks(w, w.companyIds[2]!, lia, { payM: 5, sharesPermille: 0 });
    beginTalks(w, a!, me, { payM: 5, sharesPermille: 0 });
    beginTalks(w, b!, me, { payM: 5, sharesPermille: 0 });
    w.persons[lia]!.deathDay = w.day;
    buryDead(w, lia);
    expect(facesOf(w.companies[a!]!)).toEqual([]);
    expect(w.player!.talks!.map(({ personId }) => personId)).toEqual([me, me]);
    endCompany(w, b!, 'liquidated');
    expect([facedBy(w, me), w.player!.talks!.map(({ post }) => post)]).toEqual([[], [{ kind: 'face', companyId: a }]]);
  });

  it('of who has retired goes on, and pays them; what they were for everybody goes on by a third', () => {
    const w = open(), me = w.playerId!, heir = bearChild(w, [me], w.day - 30 * 366), [a] = w.companyIds;
    setExtra(w.persons[heir]!, 'upbringing', undefined);
    signFace(w, a!, me, 1);
    beginTalks(w, w.companyIds[1]!, me, { payM: 5, sharesPermille: 0 });
    Object.assign(w.player!.publicLife, { presence: 'bold', followers: 300_000, credit: 0.2, earned: 7, told: { 'feud:5': w.day } });
    passOn(w, heir, 'retired');
    expect(facesOf(w.companies[a!]!).map(({ personId }) => personId)).toEqual([me]);
    expect(w.player!.talks).toBeUndefined();
    expect(w.player).toMatchObject({ publicLife: { presence: 'reserved', followers: 99_000, credit: 0.7, earned: 7, told: {} } });
    sound(w);
  });
});

describe('what is on the table', () => {
  it('of a face begins with what the other says, before the player has said anything; once a company, and a day after its last it is not there any more', () => {
    const w = open(), me = w.playerId!, [a, b] = w.companyIds, first = { payM: 4_000_00, sharesPermille: 0 }, post = { kind: 'face' as const, companyId: a! }, { days } = w.pack.params.bargain!;
    beginTalks(w, a!, me, first);
    beginTalks(w, a!, me, { payM: 1, sharesPermille: 0 });
    beginTalks(w, b!, me, first);
    expect(w.player!.talks).toHaveLength(2);
    expect(talksOf(w, post, me)).toEqual({ post, personId: me, first, theirs: first, rounds: 0, since: w.day, until: w.day + days });
    expect(talksView(w, me)[0]).toMatchObject({ post, companyName: w.companies[a!]!.name, theirs: first, mine: null, roundsLeft: 2 });
    // Of who stays private nobody wants anything any more.
    expect(bargainView(w, me, post, me)).toMatchObject({ theirs: first, block: 'noTalks' });
    sound(w);
    for (let i = 0; i <= days; i++) advanceDay(w);
    expect(w.player!.talks).toBeUndefined();
  });

  it('is nobody’s once the company is led by somebody else', () => {
    const w = open(), c = mkCompany(w, { ceoId: w.playerId!, stage: 'mature' }), lia = mkPerson(w).id;
    beginTalks(w, c.id, lia, { payM: 5, sharesPermille: 0 });
    applyCommand(w, { c: 'setLifestyle', level: 1 });
    expect(w.player!.talks).toHaveLength(1);
    c.ceoId = lia;
    applyCommand(w, { c: 'setLifestyle', level: 2 });
    expect(w.player!.talks).toBeUndefined();
  });

  it('left there, a company hears no more of it for longer than who was to be hired', () => {
    const w = open(), me = w.playerId!, [a] = w.companyIds, post = { kind: 'face' as const, companyId: a! };
    beginTalks(w, a!, me, { payM: 5, sharesPermille: 0 });
    expect(applyCommand(w, { c: 'leaveTalks', post, personId: me })).toEqual({ ok: true });
    const { until, how } = w.player!.talks![0]!;
    expect(how).toBe('over');
    expect(until).toBeGreaterThan(w.day + 5 * 28);
    sound(w);
  });
});

describe('the cards', () => {
  const card = (more: Partial<LifeCardDef> = {}): LifeCardDef => ({
    id: 'provaPubblica', theme: 'public', who: [], age: [18, 120], needs: ['known'], weight: 1, prudent: 0,
    options: [{ base: 1, always: [], good: [], bad: [] }, { base: 1, always: [{ k: 'followers', part: 0.1 }, { k: 'credit', delta: 0.1 }], good: [], bad: [] }], ...more,
  });
  const problems = (def: LifeCardDef): string => { try { loadLifeCards([def]); return ''; } catch (error) { return String((error as Error).message); } };

  it('of public life say so, ask that the player is known, and have a contract only where one is offered', () => {
    expect(problems(card())).toBe('');
    expect(problems(card({ theme: 'leisure' }))).toContain('public life');
    expect(problems(card({ needs: [] }))).toContain('known by nobody');
    const signs = card().options.map((option, i) => (i === 1 ? { ...option, always: [{ k: 'face' as const, how: 'signs' as const }] } : option));
    expect(problems(card({ options: signs }))).toContain('contract');
    expect(problems(card({ options: signs, needs: ['known', 'offerWaits'] }))).toBe('');
  });

  /** On how many days of three years one comes to somebody that popular who shows themself so. */
  function came(def: LifeCardDef, change: (w: World) => void): number[] {
    const w = open(), days: number[] = [];
    Object.assign(w.pack, { lifeEvents: [def] });
    w.pack.params.lifeEvents = { ...w.pack.params.lifeEvents, restDays: 0, firstDays: 0, perYear: 12 };
    w.persons[w.playerId!]!.repPublic = 0.5;
    w.player!.publicLife.presence = 'normal';
    change(w);
    for (let day = 0; day < 3 * 365; day++) {
      w.day += 1;
      stepLifeDay(w);
      for (const key in w.player!.lifeCards) {
        days.push(w.day - w.startDay);
        applyCommand(w, { c: 'answerLife', cardId: Number(key), option: 1 });
      }
    }
    return days;
  }

  it('come only to who shows themself and is known, so many a year; and again sooner than the others, if they say so', () => {
    expect(came(card(), (w) => { w.player!.publicLife.presence = 'reserved'; })).toEqual([]);
    expect(came(card(), (w) => { w.persons[w.playerId!]!.repPublic = 0; })).toEqual([]);
    expect(came(card(), (w) => { w.pack.params.publicLife.reach = 'none'; })).toEqual([]);
    expect(came(card(), () => {})).toHaveLength(1);
    const again = came(card({ everyMonths: 9 }), () => {});
    expect(again.length).toBeGreaterThanOrEqual(2);
    expect(again.every((day, i) => i === 0 || day - again[i - 1]! >= 270)).toBe(true);
  });

  it('do what they say to the profile, and no further than there is; an offer is signed as it was, or begins to be talked about', () => {
    const w = open(), me = w.playerId!, { publicLife } = w.player!, [a, b] = w.companyIds;
    publicLife.followers = 1_000;
    w.persons[me]!.repPublic = 0.04;
    publicByCard(w, { k: 'followers', part: 0.1 }, null, undefined);
    publicByCard(w, { k: 'credit', delta: 0.9 }, null, undefined);
    publicByCard(w, { k: 'popularity', delta: -0.05 }, null, undefined);
    expect([publicLife.followers, publicLife.credit, w.persons[me]!.repPublic]).toEqual([1_100, 1, 0]);
    publicByCard(w, { k: 'face', how: 'signs' }, a!, 60_000);
    publicByCard(w, { k: 'face', how: 'talks' }, b!, 70_000);
    expect(facesOf(w.companies[a!]!)).toMatchObject([{ personId: me, feeM: 60_000 }]);
    expect(w.player!.talks).toMatchObject([{ post: { kind: 'face', companyId: b }, personId: me, first: { payM: 70_000, sharesPermille: 0 }, theirs: { payM: 70_000, sharesPermille: 0 }, rounds: 0 }]);
    sound(w);
  });
});
