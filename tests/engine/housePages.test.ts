/** What the pages of the great families read of the world: that a tie which tips a vote is told with who and since when, also between two others; that nothing hidden is in any of it; and a tree for each. */
import { beforeEach, describe, expect, it } from 'vitest';
import { unmoved } from '../../src/engine/bonds';
import { isoFromDay } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { openMotion } from '../../src/engine/governance';
import { beginWedding } from '../../src/engine/household';
import { endTie, makeTie, tieBetween } from '../../src/engine/houseTies';
import { balance, transfer } from '../../src/engine/ledger';
import { voteOfAnyone } from '../../src/engine/meetings';
import { deserialize, serialize } from '../../src/engine/save';
import { leaveAllPosts } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Id, Motion, World } from '../../src/engine/types';
import { housesView, houseView, newsView, personView, treeView } from '../../src/engine/views';
import { motionView } from '../../src/engine/views/motions';
import { leanText } from '../../src/i18n/leanings';
import { alertsOf } from '../../src/worker/alerts';
import { addHouses, mkCompany, smallWorld, withPlayer } from './helpers';

let w: World, me: Id, heads: [Id, Id], ally: Id, foe: Id, kids: [[Id, Id], [Id, Id]];
beforeEach(() => {
  w = withPlayer('large', { world: smallWorld(5, 0.05) });
  me = w.playerId!;
  ({ heads, ally, foe, children: kids } = addHouses(w));
});

describe('a tie between two others', () => {
  /** A company led by the first, who asks for a round, with the second and the player among who has shares: with as much cash as makes the second say otherwise for what there is between them. */
  function doubtful(kind: 'alliance' | 'feud', seen = true): Motion | null {
    const [one, other] = heads;
    makeTie(w, ally, foe, kind, 'card', [one, other]);
    // Careful, and so readier than most to look for money in time: there is something to take away, too.
    setExtra(w.persons[other]!, 'traits', ['prudente']);
    // One company is as much as somebody can lead.
    leaveAllPosts(w, one, 'resigned');
    const c = mkCompany(w, { ceoId: one, stage: 'seed' });
    issueShares(w, c.id, one, 100);
    issueShares(w, c.id, other, 100);
    if (seen) issueShares(w, c.id, me, 100);
    Object.assign(c, { costsM: 100_000_00, revenueM: 0, history: [3, 2, 1].map((ago) => ({ day: w.day - 30 * ago, revenue: 0, profit: -100_000_00, cash: 0, valuation: 0 })) });
    const m = openMotion(w, c.id, 'capitalIncrease', one, { targetAmount: 1_000_000_00 })!;
    for (let cash = 50_000_00; cash < 6_000_000_00; cash += 10_000_00) {
      transfer(w, WORLD, c.id, cash - balance(w, c.id), 'seed');
      const vote = () => voteOfAnyone(w, m, other);
      if (vote() !== unmoved(vote)) return m;
    }
    return null;
  }

  it.each(['alliance', 'feud'] as const)('is told where it decided a vote the player hears of: %s', (kind) => {
    const m = doubtful(kind)!, [one, other] = heads;
    expect(m).not.toBeNull();
    const since = tieBetween(w, ally, foe)!.since;
    for (let i = 0; i < 12 && w.motions[m.id]?.votes[other] === undefined; i++) advanceDay(w);
    const way = kind === 'alliance' ? 'helped' : 'hurt';
    expect(m.leans).toEqual([{ who: other, way, why: 'house', towards: one }]);
    const [lean] = motionView(w, me, m).leans!;
    expect(lean).toMatchObject({ way, why: 'house', sinceIso: isoFromDay(since), towards: { id: one } });
    expect(leanText({ ...lean!, what: 'vote' })).toBe(kind === 'alliance' ? ` ha votato come chiedeva ${lean!.towards!.name}: le loro famiglie sono alleate dal ${isoFromDay(since).slice(0, 4)}.`
      : ` ha votato contro quello che chiedeva ${lean!.towards!.name}: le loro famiglie sono in lite dal ${isoFromDay(since).slice(0, 4)}.`);
    // It stays in the save, and in the news once the vote has ended.
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    for (let i = 0; i < 40 && w.motions[m.id]?.status === 'open'; i++) advanceDay(w);
    expect(newsView(w, me, 0, 50, true, ['motionResolved']).rows.find(({ companyId }) => companyId === m.companyId)?.marks).toEqual([expect.objectContaining({ what: 'vote', way, towards: { id: one, name: lean!.towards!.name } })]);
  }, 60_000);

  it('is not where the player has no part in it', () => {
    const m = doubtful('feud', false)!;
    for (let i = 0; i < 12 && m.votes[heads[1]] === undefined; i++) advanceDay(w);
    expect(m.votes[heads[1]]).toBeDefined();
    expect(m.leans).toBeUndefined();
  }, 60_000);
});

describe('what is said on the day itself', () => {
  const told = () => alertsOf(w).notices.flatMap((notice) => (notice.kind === 'lifeNews' ? notice.rows.map(({ kind }) => kind) : []));

  it('is what comes to be, or ends, between the family of the player and another; not what the player has just done, nor what is between two others', () => {
    const mine = w.dynasty!.familyId;
    w.houseTies = [];
    advanceDay(w);
    makeTie(w, mine, foe, 'feud', 'takeover');
    expect(told()).toEqual(['feudBegun']);
    endTie(w, tieBetween(w, mine, foe)!, 'peace');
    makeTie(w, mine, ally, 'alliance', 'asked');
    makeTie(w, ally, foe, 'feud', 'slight');
    makeTie(w, mine, foe, 'feud', 'card');
    expect(told()).toEqual(['feudBegun']);
    endTie(w, tieBetween(w, mine, ally)!, 'time');
    expect(told()).toEqual(['feudBegun', 'houseTieOver']);
  });
});

describe('the pages', () => {
  it('say on the card of somebody which great family they are of, but of that of the player and of who is of none', () => {
    expect(personView(w, me, heads[0])!.house).toMatchObject({ familyId: ally });
    expect([personView(w, me, me)!.house, personView(w, me, w.talent.find((id) => !heads.includes(id))!)!.house]).toEqual([undefined, undefined]);
  });

  it('say of a great family who has gone into another by a wedding, and will have no company of it', () => {
    const [daughter] = kids[0], of = () => houseView(w, me, ally)!.people.find(({ person }) => person.id === daughter)!;
    expect(of()).not.toHaveProperty('hasLeft');
    beginWedding(w, me, daughter);
    expect(of()).toMatchObject({ hasLeft: true });
    expect(houseView(w, me, w.dynasty!.familyId)!.people.some((one) => 'hasLeft' in one)).toBe(false);
  });

  it('have a tree for every one of them, from who leads it, with all who are of it', () => {
    for (const { familyId, head } of housesView(w, me).rows) {
      const ids = new Set(treeView(w, me, head.person.id, 4)!.nodes.map(({ id }) => id));
      expect(ids.has(head.person.id)).toBe(true);
      for (const { person, relation } of houseView(w, me, familyId)!.people) if (['spouse', 'child', 'parent'].includes(relation)) expect(ids.has(person.id), `${person.id} in the tree of ${familyId}`).toBe(true);
    }
  });

  it('tell nothing of a will, nor of who has written one, nor of what anybody could not tell', () => {
    const before = [ally, foe].map((id) => JSON.stringify(houseView(w, me, id))), list = JSON.stringify(housesView(w, me));
    w.wills[heads[0]] = { day: w.day, heirId: houseView(w, me, ally)!.people.find(({ isHead }) => !isHead)!.person.id, shares: {}, cash: [], rest: [] };
    // What is known of somebody by the player alone, or by nobody, changes nothing either.
    for (const id of heads) Object.assign(w.persons[id]!, { traits: ['avido'], gifts: [0.9, 0.9, 0.9, 0.9, 0.9] });
    expect([ally, foe].map((id) => JSON.stringify(houseView(w, me, id)))).toEqual(before);
    expect(JSON.stringify(housesView(w, me))).toBe(list);
    expect(JSON.stringify([housesView(w, me), houseView(w, me, ally)])).not.toMatch(/will|heirId|opinion|quality|trait/i);
  });
});
