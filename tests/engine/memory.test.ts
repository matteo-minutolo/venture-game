/** Who the world remembers, who it lets go, and that nothing is lost with them. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { companiesOf, issueShares } from '../../src/engine/captable';
import { MAX_POSTS } from '../../src/engine/careers';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { leaveScene, prunePeople, reasonsToRemember, rememberThoseWhoDied } from '../../src/engine/memory';
import { createPerson, whoIs } from '../../src/engine/people';
import { onPlayerPurchase, sellPrivate } from '../../src/engine/playerBooks';
import { commit, openRound } from '../../src/engine/rounds';
import { addMonths } from '../../src/engine/calendar';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { advanceDays, buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import type { NewsKind } from '../../src/engine/types';
import { newsView, personView, rankingsView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkInvestor, mkPerson, mkWorld, smallWorld, withPlayer, setSkill, withoutGroups, withOneAbility } from './helpers';

const give = (w: World, id: Id, amount: number) => transfer(w, WORLD, id, amount, 'seed');

/** The first of January of somebody's last year, as the world lives it. */
function die(w: World, ...ids: Id[]): void {
  for (const id of ids) w.persons[id]!.deathDay = w.day;
  rememberThoseWhoDied(w, ids);
  for (const id of ids) buryDead(w, id);
  prunePeople(w);
}

/** A company with a CEO who holds none of it, and the player with a tenth of it if there is one. */
function company(w: World, overrides: Partial<Company> = {}): { c: Company; ceo: Id } {
  const ceo = createPerson(w).id;
  const c = mkCompany(w, { ceoId: ceo, ...overrides });
  const founder = createPerson(w).id;
  issueShares(w, c.id, founder, 900);
  return { c, ceo };
}

/** Whom the player has met, but for their parents, who are met from the first day. */
const metBesides = (w: World): Id[] => Object.keys(w.player!.met).map(Number).filter((id) => !(w.persons[w.playerId!]!.kin?.parents.includes(id) ?? false));

describe('an estate', () => {
  it('ends the line where there is next to nothing to leave, and the money stays in the world', () => {
    const w = mkWorld(3);
    const p = createPerson(w);
    give(w, p.id, 4_999_999_00);
    const people = Object.keys(w.persons).length;
    die(w, p.id);
    expect(Object.keys(w.persons)).toHaveLength(people - 1);
    expect([w.past, w.families, w.cash[p.id]]).toEqual([{}, {}, undefined]);
    expect(totalCash(w)).toBe(0);
    expect(checkInvariants(w)).toEqual([]);
  });

  it.each<[string, (w: World, id: Id) => void]>([
    ['one share', (w, id) => issueShares(w, mkCompany(w, { ceoId: createPerson(w).id }).id, id, 1)],
    ['the trade of an investor', (w, id) => void mkInvestor(w, id)],
    ['five millions', (w, id) => give(w, id, 5_000_000_00)],
  ])('always finds an heir for %s', (_, leave) => {
    const w = mkWorld(3);
    const dead = createPerson(w);
    leave(w, dead.id);
    const [held, cash] = [companiesOf(w, dead.id), balance(w, dead.id)];
    die(w, dead.id);
    const heirs = w.families[dead.familyId]!.memberIds;
    expect(heirs).toHaveLength(1);
    expect([companiesOf(w, heirs[0]!), balance(w, heirs[0]!)]).toEqual([held, cash]);
    expect(w.persons[dead.id]).toBeUndefined();
    expect(totalCash(w)).toBe(0);
  });
});

describe('who is remembered', () => {
  it('is the CEO of a listed company, with the posts, the dates and what everybody could tell of their wealth', () => {
    const w = withPlayer('medium');
    const { c, ceo } = company(w, { listed: true, price: 10_00, stage: 'mature' });
    issueShares(w, c.id, ceo, 100);
    give(w, ceo, 1_234_567_89);
    w.day += 400;
    setSkill(w.persons[ceo]!, 0.4321);
    die(w, ceo);
    const past = w.past[ceo]!;
    expect(past).toMatchObject({
      id: ceo, deathDay: w.day, why: ['leader', 'owner'], parentIds: [], spouseIds: [], childIds: [],
      posts: [{ companyId: c.id, companyName: c.name, kind: 'ceo', area: null, from: w.day - 400, to: w.day, major: true }],
    });
    expect(whoIs(w, ceo)).toBe(past);
    // Two figures, like the league tables: not the cash to the cent, and nothing of their skill.
    expect(past.wealth!.low).toBe(Number(past.wealth!.low.toPrecision(2)));
    expect(JSON.stringify(past)).not.toContain('4321');
    const view = personView(w, w.playerId!, ceo)!;
    expect(view).toMatchObject({ alive: false, abilities: [], roles: [], attention: 0, wealthAtDeath: { ...past.wealth, exact: false } });
    expect(view.pastRoles).toMatchObject([{ companyId: c.id, companyName: c.name, kind: 'ceo' }]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is whoever led an established company once, however long ago, but not a small one', () => {
    const w = mkWorld(4);
    const large = company(w, { stage: 'mature' });
    const small = company(w, { stage: 'early' });
    appointCeo(w, large.c, createPerson(w).id, 'resigned');
    appointCeo(w, small.c, createPerson(w).id, 'resigned');
    expect(w.careers[small.ceo]).toBeUndefined();
    // The company they led ends, and is forgotten in time; its name is not.
    endCompany(w, large.c.id, 'bankrupt');
    w.stories = {};
    w.news = [];
    die(w, large.ceo, small.ceo);
    expect(w.past[large.ceo]).toMatchObject({ why: ['leader'], posts: [{ companyName: large.c.name }] });
    expect(whoIs(w, small.ceo)).toBeNull();
  });

  it('is whoever has had to do with the player, and no stranger', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    const held = company(w);
    const other = company(w);
    issueShares(w, held.c.id, player, 100);
    onPlayerPurchase(w, player, held.c.id, 5_000_00);
    // The one who led it that day, the one who comes after, and the one who buys.
    const next = createPerson(w).id;
    appointCeo(w, held.c, next, 'resigned');
    const buyer = createPerson(w).id;
    give(w, buyer, 1_000_00);
    sellPrivate(w, held.c.id, buyer, 10, 1_00);
    expect(metBesides(w)).toEqual([held.ceo, next, buyer]);
    const gone = [held.ceo, next, buyer, other.ceo];
    w.stories = {};
    w.news = [];
    w.playerNewsCount = 0;
    die(w, ...gone);
    expect(gone.map((id) => w.past[id]?.why)).toEqual([['met'], ['met'], ['met'], undefined]);
    // Their posts in a company of the player's are told, small as it is.
    expect(w.past[held.ceo]!.posts).toMatchObject([{ companyId: held.c.id, major: false }]);
    // Whoever came after them is met in turn.
    expect(metBesides(w)).toEqual([held.c.ceoId]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is every relative of the player, the famous, and the richest of the year', () => {
    const w = withPlayer('medium');
    const aunt = createPerson(w, { familyId: w.persons[w.playerId!]!.familyId }).id;
    const star = mkPerson(w, { repIndustry: 0.5 }).id;
    const poor = Array.from({ length: 20 }, () => createPerson(w).id);
    const [rich, richest] = [createPerson(w).id, createPerson(w).id];
    give(w, rich, 9_000_000_00);
    give(w, richest, 12_345_678_90);
    die(w, aunt, star, ...poor, rich, richest);
    expect(Object.values(w.past).map(({ id, why }) => [id, why])).toEqual([[aunt, ['kin']], [star, ['famous']], [richest, ['rich']]]);
    expect(w.past[richest]!.wealth).toEqual({ low: 12_000_000_00, high: 12_000_000_00 });
    // Their families stay, for somebody to look them up one day.
    expect(Object.values(w.past).every((p) => w.families[p.familyId] !== undefined)).toBe(true);
  });

  it('has a wealth only if everybody could read it: among the hundred richest', () => {
    const w = mkWorld(4);
    const many = Array.from({ length: 120 }, (_, i) => {
      const { id } = createPerson(w);
      give(w, id, (i + 1) * 10_000_000_00);
      return id;
    });
    const table = rankingsView(w, WORLD, 'persons', 100).rows;
    const [below, inside] = [many[10]!, many[60]!];
    for (const id of [below, inside]) w.persons[id]!.repIndustry = 0.8;
    expect(table.map((r) => r.id)).not.toContain(below);
    die(w, below, inside);
    expect(w.past[below]!.wealth).toBeNull();
    const { low, high } = table.find((r) => r.id === inside)!.value;
    expect(w.past[inside]!.wealth).toEqual({ low, high });
  });

  it('is told for a few posts at most, the most important first', () => {
    const w = mkWorld(4);
    const { c, ceo } = company(w, { stage: 'mature' });
    w.careers[ceo] = Array.from({ length: MAX_POSTS }, (_, i) => (
      { companyId: 1000 + i, companyName: `C${i}`, kind: 'director' as const, area: null, from: 0, to: i, major: true }));
    expect(reasonsToRemember(w, ceo)).toEqual(['leader']);
    die(w, ceo);
    expect(w.past[ceo]!.posts).toHaveLength(MAX_POSTS);
    expect(w.past[ceo]!.posts[0]).toMatchObject({ kind: 'ceo', companyId: c.id });
    expect(w.past[ceo]!.posts.at(-1)).toMatchObject({ companyId: 1001 });
  });
});

describe('whoever is named by something the player can read', () => {
  it('is kept while it lasts: a story, the log, a vote', () => {
    const w = withPlayer('medium');
    const { c } = company(w);
    const [told, inNews, voter, successor, nobody] = Array.from({ length: 5 }, () => createPerson(w).id);
    w.stories[c.id] = [{ day: w.day, kind: 'ceo', ref: told!, label: null }];
    w.news.push({ id: 1, day: w.day, kind: 'ceoChanged', companyId: c.id, personId: inNews!, data: { name: 'X', how: 'retired' }, concernsPlayer: false });
    w.motions[9000] = {
      id: 9000, companyId: c.id, kind: 'seekSale', proposerId: null, body: 'assembly', openedDay: w.day, votingFromDay: w.day, deadlineDay: w.day,
      deferredOnce: false, backers: [], order: 0, threshold: 'simple', votes: { [voter!]: 'yes' }, payload: { successorId: successor! }, status: 'rejected', reported: true,
    };
    w.motionIds.push(9000);
    die(w, told!, inNews!, voter!, successor!, nobody!);
    expect([told, inNews, voter, successor].map((id) => w.past[id!]?.why)).toEqual([[], [], [], []]);
    expect(whoIs(w, nobody!)).toBeNull();
    // The entry leads to them still; nobody wrote down what they had.
    expect(newsView(w, WORLD, 0, 1, false).rows[0]).toMatchObject({ personId: inNews });
    expect(personView(w, WORLD, inNews!)).toMatchObject({ alive: false, wealthAtDeath: null });

    w.news = [];
    w.stories[c.id] = [];
    delete w.motions[9000];
    w.motionIds = [];
    prunePeople(w);
    expect(w.past).toEqual({});
  });
});

describe('the living with no part in anything', () => {
  /** Far more idle people than a few companies need. */
  function crowded() {
    const w = withPlayer('medium');
    const { c, ceo } = company(w);
    const idle = Array.from({ length: 50 }, () => createPerson(w).id);
    return { w, c, ceo, idle };
  }

  it('leave the scene when they are too many, the oldest there first, and their savings with them', () => {
    const { w, c, ceo, idle } = crowded();
    for (const id of idle) give(w, id, 1_000_00);
    prunePeople(w);
    expect(idle.filter((id) => w.persons[id] !== undefined)).toEqual(idle.slice(-2));
    expect(w.persons[ceo]).toBeDefined();
    expect(w.persons[Number(Object.keys(c.shares)[0])]).toBeDefined();
    expect(w.persons[w.playerId!]).toBeDefined();
    expect(totalCash(w)).toBe(0);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('stay if they have money in a round, are known, rich, open to a post or of the family of the player', () => {
    const { w, c, idle } = crowded();
    const [committed, met, rich, open, famous, former] = idle;
    const kin = createPerson(w, { familyId: w.persons[w.playerId!]!.familyId }).id;
    const round = openRound(w, c.id, 500_000_00);
    give(w, committed!, 1_000_000_00);
    expect(commit(w, round.id, committed!, 20_000_00)).toBe('ok');
    transfer(w, committed!, WORLD, balance(w, committed!), 'living');
    w.player!.met[met!] = w.day;
    give(w, rich!, 5_000_000_00);
    w.talent = [open!];
    w.persons[famous!]!.repIndustry = 0.6;
    w.careers[former!] = [{ companyId: 1, companyName: 'X', kind: 'ceo', area: null, from: 0, to: 1, major: true }];
    prunePeople(w);
    for (const id of [committed, met, rich, open, famous, former, kin]) expect(w.persons[id!], `person ${id}`).toBeDefined();
    expect(w.persons[idle[6]!]).toBeUndefined();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('are never dropped by mistake: whoever has a part refuses to go', () => {
    const { w, c, ceo } = crowded();
    for (const id of [w.playerId!, ceo, Number(Object.keys(c.shares)[0])]) expect(() => leaveScene(w, id)).toThrow(/has a part/);
  });
});

describe('a world that lives on', () => {
  it('is the same twice, keeps no dead among the living and loses nobody it names', () => {
    const play = () => {
      const w = smallWorld(702, 0.05);
      for (let year = 0; year < 12; year++) {
        advanceDays(w, 365);
        expect(checkInvariants(w)).toEqual([]);
        expect(Object.values(w.persons).filter((p) => p.deathDay !== null)).toEqual([]);
        for (const story of Object.values(w.stories)) {
          for (const { kind, ref } of story) if (kind === 'ceo') expect(whoIs(w, ref!)).not.toBeNull();
        }
        for (const n of w.news) if (n.personId !== null) expect(whoIs(w, n.personId)).not.toBeNull();
      }
      return serialize(w);
    };
    const text = play();
    expect(play()).toBe(text);
    expect(serialize(deserialize(text))).toBe(text);
  }, 60_000);

  /** What the version before saved: nobody met, no career, no company held that is not told by the log. */
  function asBefore(w: World): string {
    const raw = withOneAbility(JSON.parse(serialize(w)));
    raw.version = 6;
    for (const field of ['past', 'careers', 'scale']) delete raw[field];
    for (const field of ['met', 'everHeld', 'received', 'longWorth']) delete raw.player[field];
    for (const t of Object.values<{ major?: true }>(raw.tombstones)) delete t.major;
    return JSON.stringify(raw);
  }

  it('opened from a save of before, the living the player has had to do with are met: from the log, the stories and the bids taken', () => {
    const w = withPlayer('medium');
    const sold = company(w, { foundedDay: w.day - 9_000, ceoSinceDay: w.day + 350 });
    const [exec, before, during, taken, refused] = Array.from({ length: 5 }, () => createPerson(w).id);
    const start = w.day;
    const log = (day: number, kind: NewsKind, personId: Id | null, data: Record<string, number | string>, concernsPlayer = true) => {
      w.news.push({ id: 10_000 + w.news.length, day, kind, companyId: sold.c.id, personId, data, concernsPlayer });
      if (concernsPlayer) w.playerNewsCount += 1;
    };
    // Bought long ago, sold since: three CEOs, one of whom had gone before the player came.
    log(start + 100, 'playerTrade', null, { side: 'buy', shares: 10, pricePerShare: 5_00 });
    log(start + 200, 'execHired', exec!, { name: 'X', area: 'finance' });
    log(start + 300, 'bidReceived', null, { bidId: 1, buyerId: refused!, shares: 10, pricePerShare: 7_00 });
    log(start + 400, 'bidReceived', null, { bidId: 2, buyerId: taken!, shares: 10, pricePerShare: 9_00 });
    log(start + 405, 'playerTrade', null, { side: 'sell', shares: 10, pricePerShare: 9_00 });
    w.stories[sold.c.id] = [
      { day: start - 2_000, kind: 'ceo', ref: before!, label: null }, { day: start - 10, kind: 'ceo', ref: during!, label: null },
      { day: start + 350, kind: 'ceo', ref: sold.ceo, label: null },
    ];
    w.day = start + 500;
    // Above the ids given by hand to the news.
    w.nextId = 20_000;
    const opened = deserialize(asBefore(w));
    // And their parents, whom this player has and one of that time had not.
    for (const id of opened.persons[opened.playerId!]!.kin!.parents) delete opened.player!.met[id];
    expect(opened.player!.met).toEqual({ [exec!]: start + 200, [taken!]: start + 405, [during!]: start + 100, [sold.ceo]: start + 350 });
    die(opened, exec!, during!);
    expect([opened.past[exec!]!.why, opened.past[during!]!.why]).toEqual([['met'], ['met']]);
    // What they did in a company of the player's is told, small as it is.
    expect(opened.past[during!]!.posts).toMatchObject([{ companyId: sold.c.id, kind: 'ceo', from: start - 10, to: start + 350 }]);
  });

  it('opened from a save of before, whoever once led a company that is large has it in their career, but for the post they hold', () => {
    const w = withPlayer('medium');
    const { c, ceo } = company(w, { stage: 'mature', foundedDay: w.day - 9_000 });
    const former = createPerson(w).id;
    w.stories[c.id] = [
      { day: w.day - 5_000, kind: 'ceo', ref: former, label: null }, { day: w.day - 700, kind: 'ceo', ref: ceo, label: null },
    ];
    const opened = deserialize(asBefore(w));
    expect(opened.careers).toEqual({
      [former]: [{ companyId: c.id, companyName: c.name, kind: 'ceo', area: null, from: w.day - 5_000, to: w.day - 700, major: true }],
    });
    expect(personView(opened, WORLD, former)!.pastRoles).toHaveLength(1);
    die(opened, former);
    expect(opened.past[former]!.why).toEqual(['leader']);
  });

  it('opened from a save of before, an ended company that may have been large is kept, and one that cannot have been is not', () => {
    const w = withPlayer('medium');
    const { stageGates } = w.pack.params.model;
    const lived = (months: number) => {
      const { c } = company(w, { foundedDay: addMonths(w.day, -120 * 3 - months) });
      const endedDay = addMonths(w.day, -120 * 3);
      endCompany(w, c.id, 'bankrupt');
      w.tombstones[c.id]!.endedDay = endedDay;
      return c.id;
    };
    const [tooYoung, perhaps] = [lived(stageGates.growth.minAgeMonths - 2), lived(stageGates.growth.minAgeMonths)];
    w.news = [];
    w.playerNewsCount = 0;
    const opened = deserialize(asBefore(w));
    expect(opened.tombstones[tooYoung]).toBeUndefined();
    expect(opened.tombstones[perhaps]).toMatchObject({ major: true });
  });

  it('opens a grown game of the version before with no dead among the living, and lighter', () => {
    // As worlds were then: nobody had come into it for a family.
    const w = createWorld(withoutGroups(loadDataPack(rawFittizioIt)), { seed: 703, scale: 0.05 });
    const { ceoId, id } = w.companies[w.companyIds.find((c) => w.companies[c]!.stage === 'mature')!]!;
    // A family of long ago, whose last member led a large company and is in its story.
    const old = mkPerson(w, { firstName: 'Elsa', lastName: 'Antica', deathDay: w.day - 900, birthDay: w.day - 30_000, repIndustry: 0.3 });
    const crowd = Array.from({ length: 3_000 }, () => mkPerson(w, { deathDay: w.day - 400, repIndustry: 0.2 }).id);
    w.stories[id] = [
      { day: w.day - 4000, kind: 'ceo', ref: old.id, label: null }, { day: w.day - 900, kind: 'ceo', ref: ceoId, label: null },
    ];
    const raw = withOneAbility(JSON.parse(serialize(w)));
    raw.version = 6;
    for (const field of ['past', 'careers', 'scale']) delete raw[field];
    const text = JSON.stringify(raw);
    const opened = deserialize(text);
    expect(checkInvariants(opened)).toEqual([]);
    expect(Object.values(opened.persons).filter((p) => p.deathDay !== null)).toEqual([]);
    expect(crowd.filter((p) => whoIs(opened, p) !== null)).toEqual([]);
    expect(opened.past[old.id]).toMatchObject({
      firstName: 'Elsa', birthDay: old.birthDay, deathDay: old.deathDay, wealth: null, why: ['leader'],
      posts: [{ companyId: id, kind: 'ceo', from: w.day - 4000, to: w.day - 900 }],
    });
    expect(serialize(opened).length).toBeLessThan(0.8 * text.length);
  });
});
