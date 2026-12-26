/** What is kept of a life beside the posts, so that the card of a person tells the same while they live and after. */
import { describe, expect, it } from 'vitest';
import { cancelAllShares, issueShares, transferShares } from '../../src/engine/captable';
import { MAX_POSTS, mostImportant } from '../../src/engine/careers';
import { MOST_DEEDS, noteDeed } from '../../src/engine/deeds';
import { checkInvariants } from '../../src/engine/invariants';
import { endCompany, foundCompany } from '../../src/engine/lifecycle';
import { executeIpo } from '../../src/engine/listed';
import { prunePeople, rememberThoseWhoDied } from '../../src/engine/memory';
import { addRole, removeRole } from '../../src/engine/roles';
import { deserialize, problemsInSave, SaveError, serialize } from '../../src/engine/save';
import { appointCeo, hireExec } from '../../src/engine/team';
import { buryDead } from '../../src/engine/tick';
import { PUBLIC } from '../../src/engine/types';
import type { PastPost, World } from '../../src/engine/types';
import { mkCompany, mkFund, mkPerson, smallWorld, withPlayer } from './helpers';

const world = () => withPlayer('medium', { world: smallWorld(750, 0.02) });

describe('what is kept', () => {
  it('who founded a company that is remembered, from the day their shares no longer say it', () => {
    const w = world();
    const [one, other, third] = [mkPerson(w), mkPerson(w), mkPerson(w)];
    const c = foundCompany(w, 'software', [one.id, other.id, third.id]);
    const { id: fund } = mkFund(w);
    const [day, sell] = [w.day, (id: number) => transferShares(w, c.id, id, fund, c.shares[id]!)];
    w.day += 100;
    // Of a small one nothing is remembered, as of its posts.
    sell(third.id);
    expect(third.deeds).toBeUndefined();
    c.stage = 'mature';
    expect(one.deeds).toBeUndefined();
    sell(one.id);
    expect(one.deeds).toEqual([['founded', day, c.id]]);
    // Whoever comes back is no founder by their shares, and is not written twice.
    issueShares(w, c.id, one.id, 10);
    sell(one.id);
    expect(one.deeds).toHaveLength(1);
    endCompany(w, c.id, 'liquidated');
    expect(other.deeds).toEqual([['founded', day, c.id]]);
    expect(w.tombstones[c.id]).toMatchObject({ name: c.name, major: true });
  });

  it('who first led a small company without having founded one; of a large one the post itself is remembered', () => {
    const w = world();
    const { id } = mkPerson(w);
    const [small, second] = [mkCompany(w, { stage: 'seed' }), mkCompany(w, { stage: 'seed' })];
    const large = mkCompany(w, { stage: 'mature' });
    appointCeo(w, large, id, 'resigned');
    expect(w.persons[id]!.deeds).toBeUndefined();
    const next = mkPerson(w).id;
    appointCeo(w, small, next, 'resigned');
    expect(w.persons[next]!.deeds).toEqual([['led', w.day]]);
    noteDeed(w, next, 'led', second);
    expect(w.persons[next]!.deeds).toHaveLength(1);
    const founder = mkPerson(w).id;
    foundCompany(w, 'software', [mkPerson(w).id, founder]);
    appointCeo(w, second, founder, 'resigned');
    expect(w.persons[founder]!.deeds).toBeUndefined();
  });

  it('who led a company to the stock market', () => {
    const w = world();
    const c = w.companyIds.map((id) => w.companies[id]!).find((one) => !one.listed && one.stage === 'growth')!;
    const before = w.persons[c.ceoId]!.deeds?.length ?? 0;
    executeIpo(w, c.id);
    expect(c.shares[PUBLIC]).toBeGreaterThan(0);
    expect(w.persons[c.ceoId]!.deeds!.slice(before)).toEqual([['listed', w.day, c.id]]);
  });

  it('of the player: a post as an executive, even with no shares, and the sale that leaves them with none, once a company', () => {
    const w = world();
    const me = w.playerId!;
    const c = mkCompany(w, { stage: 'seed' });
    hireExec(w, c, 'finance', me, false);
    expect(w.persons[me]!.deeds).toEqual([['hired', w.day, c.id, c.name]]);
    const { id: buyer } = mkFund(w);
    for (let i = 0; i < 2; i++) {
      issueShares(w, c.id, me, 100);
      transferShares(w, c.id, me, buyer, 40);
      expect(w.persons[me]!.deeds).toHaveLength(1 + i);
      transferShares(w, c.id, me, buyer, 60);
      expect(w.persons[me]!.deeds).toHaveLength(2);
      w.day += 1;
    }
    expect(w.persons[me]!.deeds![1]).toEqual(['soldOut', w.day - 2, c.id]);
    // What ends with the company was not sold.
    const lost = mkCompany(w);
    issueShares(w, lost.id, me, 100);
    cancelAllShares(w, lost.id);
    expect(w.persons[me]!.deeds).toHaveLength(2);
    // Of the others neither is kept.
    const { id } = mkPerson(w);
    for (const kind of ['hired', 'soldOut'] as const) noteDeed(w, id, kind, c);
    expect(w.persons[id]!.deeds).toBeUndefined();
  });

  it('so many and no more, the first ones: a line that was told goes on being told', () => {
    const w = world();
    const p = mkPerson(w);
    const all = Array.from({ length: MOST_DEEDS + 3 }, () => mkCompany(w));
    for (const c of all) noteDeed(w, p.id, 'founded', c);
    expect(p.deeds!.map(([, , id]) => id)).toEqual(all.slice(0, MOST_DEEDS).map(({ id }) => id));
  });
});

describe('after death', () => {
  it('comes with who is remembered, and is written in the save of both', () => {
    const w = world();
    const p = mkPerson(w);
    const c = foundCompany(w, 'software', [p.id]);
    c.stage = 'mature';
    p.deathDay = w.day;
    p.repIndustry = 0.9;
    rememberThoseWhoDied(w, [p.id]);
    buryDead(w, p.id);
    expect(p.deeds).toHaveLength(1);
    prunePeople(w);
    expect(w.persons[p.id]).toBeUndefined();
    const again = deserialize(serialize(w));
    expect(JSON.stringify(again)).toBe(JSON.stringify(w));
    expect(again.past[p.id]!.deeds).toEqual([['founded', c.foundedDay, c.id]]);
  });

  it('who is remembered only because something names them has the post they held on that day', () => {
    const w = world();
    const p = mkPerson(w, { repIndustry: 0.1 });
    const c = mkCompany(w, { stage: 'mature' });
    addRole(w, { personId: p.id, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day - 500 });
    p.deathDay = w.day;
    rememberThoseWhoDied(w, [p.id]);
    expect(w.past[p.id]).toBeUndefined();
    removeRole(w, p.id, c.id, 'cLevel', 'finance');
    w.news.push({ id: -5, day: w.day, kind: 'death', companyId: c.id, personId: p.id, data: { name: 'x' }, concernsPlayer: false });
    prunePeople(w);
    expect(w.past[p.id]).toMatchObject({ why: [], posts: [{ companyId: c.id, kind: 'cLevel', from: w.day - 500, to: w.day }] });
    expect(w.careers[p.id]).toBeUndefined();
  });
});

describe('the posts', () => {
  it('of a Chair says since when they were elected, beside since when they sat there', () => {
    const w = world();
    const c = w.companyIds.map((id) => w.companies[id]!).find((one) => one.listed && one.board!.chairId !== null)!;
    const { board } = c;
    const id = board!.chairId!;
    const seat = board!.seats.find(({ personId }) => personId === id)!;
    board!.chairSinceDay = w.day - 3;
    w.persons[id]!.deathDay = null;
    removeRole(w, id, c.id, 'chair');
    expect(w.careers[id]!.find(({ kind, companyId }) => kind === 'chair' && companyId === c.id)).toMatchObject({ from: seat.sinceDay, to: w.day, chairSince: w.day - 3 });
    const again = deserialize(JSON.stringify({ ...JSON.parse(serialize(world())), careers: JSON.parse(serialize(w)).careers }));
    expect(again.careers[id]).toEqual(w.careers[id]);
    // The same, key by key, for the player too, whom a setback binds after they have gone.
    w.careers[id]!.at(-1)!.card = { id: 1, until: w.day };
    const text = JSON.stringify({ ...JSON.parse(serialize(world())), careers: JSON.parse(serialize(w)).careers });
    expect(JSON.stringify(deserialize(text).careers[id])).toBe(JSON.stringify(w.careers[id]));
  });

  it('of who led a company is never pushed out by seats, however many', () => {
    const post = (companyId: number, kind: PastPost['kind'], major: boolean, to: number): PastPost =>
      ({ companyId, companyName: `C${companyId}`, kind, area: null, from: 0, to, major });
    const seats = Array.from({ length: 2 * MAX_POSTS }, (_, i) => post(100 + i, 'director', true, 1000 + i));
    const kept = mostImportant([post(1, 'ceo', false, 10), post(2, 'cLevel', false, 10), ...seats]).map(({ companyId }) => companyId);
    expect(kept).toHaveLength(MAX_POSTS);
    expect(kept).toEqual(expect.arrayContaining([1, 2]));
  });
});

describe('a save', () => {
  const good = world();
  good.persons[good.playerId!]!.deeds = [['hired', good.day, good.companyIds[0]!, 'Alfa']];

  it.each<[string, unknown]>([
    ['no list', {}], ['a word in it', ['x']], ['a kind there is not', [['flew', 1, 1, 'A']]], ['a day to come', [['hired', 1e6, 1, 'A']]],
    ['half a company', [['hired', 1, 0.5, 'A']]], ['a company without a name', [['hired', 1, 1, null]]], ['more in it', [['hired', 1, 1, 'A', 2]]], ['a name where none is kept', [['soldOut', 1, 1, 'A']]], ['a company where none is kept', [['led', 1, 1]]], ['no company', [['soldOut', 1]]],
    ['too many', Array.from({ length: 500 }, () => ['hired', 1, 1, 'A'])],
  ])('is refused with %s', (_, deeds) => {
    const w: World = structuredClone(good);
    expect(problemsInSave(w)).toEqual([]);
    w.persons[w.playerId!]!.deeds = deeds as never;
    expect(problemsInSave(w).join()).toContain('deeds');
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  });

  it('comes back whole, with nothing wrong in the world', () => {
    expect(checkInvariants(good)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(good)))).toBe(JSON.stringify(good));
  });
});
