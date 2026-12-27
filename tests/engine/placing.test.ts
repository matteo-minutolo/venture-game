/** A grown relative at work where the player decides: which posts, on whose terms, and what comes of being there too early. */
import { describe, expect, it } from 'vitest';
import { abilityOf } from '../../src/engine/abilities';
import { opinionOf } from '../../src/engine/bonds';
import { addMonths, nextQuarterStart } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { beginWedding } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { salaryFor } from '../../src/engine/pay';
import { transfer } from '../../src/engine/ledger';
import { bringKin } from '../../src/engine/people';
import { placedLesson, placesFor, placingBlock } from '../../src/engine/placing';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { wishOf } from '../../src/engine/schooling';
import { appointCeo, candidatesFor, hireExec, isOpenToPosts, quitChanceM } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Command, Company, ErrorCode, Id, PostRef, World } from '../../src/engine/types';
import { placesView } from '../../src/engine/views';
import { dropMotions, mkBoard, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

const YEAR = 365.2425;
const M = 1_000_000_00;
const no = (error: ErrorCode) => ({ ok: false, error });
const OK = { ok: true };

interface Scene { w: World; c: Company; me: Id; son: Id; rest: Id[] }
/** A company that earns, with cash for years, led by the player; a son of twenty-four, good or bad at all; and people of three stars who look for a post. */
function scene({ good = 0.2, leads = true, part = 1, change = {} }: { good?: number; leads?: boolean; part?: number; change?: Partial<Company> } = {}): Scene {
  const w = withPlayer('large');
  const me = w.playerId!;
  const other = mkPerson(w, { skill: 0.5 }).id;
  const c = mkCompany(w, { stage: 'growth', ceoId: other, revenueM: M, costsM: 0.8 * M, employees: 50, foundedDay: w.day - 3000, ...change });
  if (part > 0) issueShares(w, c.id, me, Math.round(10_000 * part));
  if (part < 1) issueShares(w, c.id, other, Math.round(10_000 * (1 - part)));
  w.player!.insiderSince[c.id] = w.day;
  transfer(w, WORLD, c.id, 60 * M, 'seed');
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 24), revenue: M, profit: 0.2 * M, cash: 60 * M, valuation: 0 });
  const rest = Array.from({ length: 20 }, () => mkPerson(w, { skill: 0.5 }).id);
  w.talent.push(...rest);
  if (leads) appointCeo(w, c, me, 'retired');
  const spouse = bringKin(w, { firstName: 'Bruno', lastName: 'Costa', sex: 'm', birthDay: w.day - 16_000, familyId: null, traits: [] }).id;
  beginWedding(w, me, spouse, { ownWorth: 0, warmth: 90 });
  const son = bearChild(w, [me, spouse], w.day - Math.ceil(24 * YEAR));
  setExtra(w.persons[son]!, 'traits', []);
  setExtra(w.persons[son]!, 'abilities', Array(10).fill(0).map((_, i) => (i < 5 ? good : 0.6)));
  return { w, c, me, son, rest };
}
const post = (c: Company, area: PostRef['area'] = null): PostRef => ({ companyId: c.id, kind: area === null ? 'ceo' : 'cLevel', area });
const put = ({ w, c, son }: Pick<Scene, 'w' | 'c' | 'son'>, area: PostRef['area'] = null, more: Partial<Extract<Command, { c: 'putToWork' }>> = {}) =>
  applyCommand(w, { c: 'putToWork', personId: son, post: post(c, area), payM: salaryFor(w, c, son, area ?? 'ceo'), ...more });

describe('who may be put to work, and where', () => {
  it('a grown relative who studies no more and has no post; never a stranger, a minor or who was one once', () => {
    const s = scene();
    const { w, me, son } = s;
    expect(placingBlock(w, son)).toBeNull();
    const stranger = mkPerson(w).id;
    const little = bearChild(w, [me], w.day - 3_000);
    expect([placingBlock(w, stranger), placingBlock(w, little)]).toEqual(['notYours', 'underAge']);
    expect(applyCommand(w, { c: 'putToWork', personId: little, post: post(s.c), payM: 0 })).toEqual(no('underAge'));
    expect(applyCommand(w, { c: 'putToWork', personId: me, post: post(s.c), payM: 0 })).toEqual(no('notYours'));
    setExtra(w.persons[son]!, 'upbringing', { school: 'state', since: w.day - 4_000, mentorId: null, years: [12, 0, 0], studies: { level: 'top', field: 'lead', until: w.day + 400 } });
    expect([placingBlock(w, son), placesFor(w, son), put(s, 'finance')]).toEqual(['stillStudies', [], no('stillStudies')]);
    expect(placesView(w, me, son)).toMatchObject({ block: 'stillStudies', offers: [] });
  });

  it('who leads a company names its executives, for the posts that are free', () => {
    const s = scene();
    const { w, c, me, son, rest } = s;
    hireExec(w, c, 'finance', rest[0]!, false);
    expect(placesFor(w, son).map((offer) => offer.post)).toEqual([post(c), post(c, 'operations'), post(c, 'commercial'), post(c, 'product')]);
    expect(placesView(w, me, son)!.offers[0]).toMatchObject({ companyName: c.name, isVoted: false });
    expect(put(s, 'finance')).toEqual(no('notAllowed'));
    expect(put(s, 'product')).toEqual(OK);
    expect(c.execs.product).toMatchObject({ personId: son, chosen: true });
    // One post at a time; and they may rise from there.
    expect(placesFor(w, son).map((offer) => offer.post)).toEqual([post(c)]);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('not where the player neither leads nor has more than half', () => {
    for (const s of [scene({ leads: false, part: 0.4 }), scene({ leads: false, part: 0 })]) {
      expect(placesFor(s.w, s.son)).toEqual([]);
      expect(put(s)).toEqual(no('notAllowed'));
    }
  });

  it('who has more than half names who leads: at once if it is they who leave, by a vote if somebody else does', () => {
    const mine = scene();
    expect(put(mine)).toEqual(OK);
    expect(mine.c.ceoId).toBe(mine.son);
    expect(mine.w.news.some(({ kind, data }) => kind === 'postLost' && data.how === 'resigned')).toBe(true);
    const s = scene({ leads: false, part: 0.6, good: 0.5 });
    const { w, c, son } = s;
    const former = c.ceoId;
    expect(placesFor(w, son)).toMatchObject([{ post: post(c), payM: salaryFor(w, c, son, 'ceo'), isEarly: false, isVoted: true }]);
    expect(put(s)).toEqual(OK);
    expect(c.ceoId).toBe(former);
    const motion = w.motions[w.motionIds.at(-1)!]!;
    expect(motion).toMatchObject({ kind: 'replaceCeo', payload: { successorId: son } });
    expect(put(s)).toEqual(no('notAllowed'));
    applyCommand(w, { c: 'castVote', motionId: motion.id, vote: 'yes' });
    for (let i = 0; i < 40 && c.ceoId === former; i++) advanceDay(w);
    expect(c.ceoId).toBe(son);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('who leads and leaves the lead to them asks the board where there is one, at its next meeting, as for anybody (R197); and goes by choice', () => {
    const s = scene({ part: 0.7, good: 0.5 });
    const { w, c, me, son } = s;
    mkBoard(w, c, [me, mkPerson(w).id, mkPerson(w).id]);
    // Who has just come to lead it is not to be changed yet, whoever would come after.
    expect(placesFor(w, son).some(({ post: { kind } }) => kind === 'ceo')).toBe(false);
    for (const role of w.roles[me]!) role.sinceDay = w.day - 1_000;
    c.ceoSinceDay = w.day - 1_000;
    expect(placesFor(w, son)).toContainEqual(expect.objectContaining({ post: post(c), payM: salaryFor(w, c, son, 'ceo'), isEarly: false, isVoted: true }));
    expect(put(s)).toEqual(OK);
    expect(c.ceoId).toBe(me);
    const motion = w.motions[w.motionIds.at(-1)!]!;
    expect(motion).toMatchObject({ kind: 'replaceCeo', body: 'board', proposerId: me, payload: { successorId: son } });
    expect(motion.votingFromDay).toBe(nextQuarterStart(w.day));
    for (let i = 0; i < 130 && c.ceoId === me; i++) {
      if (w.motions[motion.id] !== undefined && w.day >= motion.votingFromDay) {
        for (const { personId } of c.board!.seats) motion.votes[personId] ??= 'yes';
      }
      advanceDay(w);
    }
    expect(c.ceoId).toBe(son);
    expect(w.news.filter(({ kind, personId }) => kind === 'postLost' && personId === me).map(({ data }) => data.how)).toEqual(['resigned']);
  });

  it('who is too good for the company does not come, and that is what is said (R197)', () => {
    const s = scene({ change: { stage: 'idea' } });
    const { w, c, me, son } = s;
    w.persons[son]!.abilities = Array(10).fill(0.98) as number[];
    w.persons[son]!.repIndustry = 1;
    const { offers, tooGoodFor } = placesView(w, me, son)!;
    expect(offers.some(({ post: { area } }) => area === 'finance')).toBe(false);
    expect(tooGoodFor).toContainEqual({ post: { companyId: c.id, kind: 'cLevel', area: 'finance' }, companyName: c.name });
    expect(put(s, 'finance')).toEqual(no('tooGood'));
  });

  it('who sits on the board asks it, as for anybody', () => {
    const s = scene({ leads: false, part: 0.3 });
    const { w, c, me, son } = s;
    mkBoard(w, c, [me, mkPerson(w).id, mkPerson(w).id]);
    expect(placesFor(w, son).map(({ isVoted }) => isVoted)).toEqual([true]);
    expect(put(s)).toEqual(OK);
    expect(w.motions[w.motionIds.at(-1)!]).toMatchObject({ body: 'board', payload: { successorId: son } });
    dropMotions(w);
  });

  it('they come on the terms of anybody: the same pay as a stranger with the same stars, no further than a stranger would', () => {
    const s = scene({ good: 0.5 });
    const { w, c, son } = s;
    const twin = mkPerson(w, { skill: 0.5, traits: [], repIndustry: w.persons[son]!.repIndustry }).id;
    w.persons[twin]!.abilities = [...w.persons[son]!.abilities!];
    // What everybody makes of each is drawn by who they are: the rule is one.
    for (const { post: { area }, payM } of placesFor(w, son)) expect(payM).toBe(salaryFor(w, c, son, area ?? 'ceo'));
    expect(put(s, 'product', { payM: salaryFor(w, c, son, 'product') + 100 })).toEqual(no('termsChanged'));
    const { payM } = placesFor(w, son).find((offer) => offer.post.area === 'product')!;
    expect(put(s, 'product')).toEqual(OK);
    expect(c.execs.product!.salaryM).toBe(payM);
    // And who is too good for it does not come to every post.
    const [plain, best] = [0.3, 0.98].map((good) => {
      const small = scene({ change: { stage: 'idea' } });
      small.w.persons[small.son]!.abilities = Array(10).fill(good) as number[];
      return placesFor(small.w, small.son).length;
    });
    expect(plain).toBe(5);
    expect(best).toBeLessThan(5);
  });

  it('who wished for another life thinks the worse of the player for it, and it is told before', () => {
    let seen = 0;
    for (let seed = 1; seed < 12; seed++) {
      const s = scene();
      s.w.seed = seed;
      const { inBusiness } = wishOf(s.w, s.son);
      expect(placesFor(s.w, s.son)[0]!.isUnwanted).toBe(inBusiness ? undefined : true);
      put(s, 'product');
      const kinds = s.w.bonds[s.son]?.[0]?.notes.map(([kind]) => kind) ?? [];
      expect(kinds.includes('wishDenied')).toBe(!inBusiness);
      if (!inBusiness) seen += 1;
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('too high, too early', () => {
  it('is told before, by what the player can see: more than a star below who would have come', () => {
    expect(placesFor(...(({ w, son }) => [w, son] as const)(scene({ good: 0.1 }))).every(({ isEarly }) => isEarly)).toBe(true);
    expect(placesFor(...(({ w, son }) => [w, son] as const)(scene({ good: 0.5 }))).some(({ isEarly }) => isEarly)).toBe(false);
  });

  it('they learn half as fast again for two years, there and nowhere else', () => {
    const s = scene({ good: 0.1 });
    const { w, c, son } = s;
    put(s, 'product');
    expect(w.persons[son]!.placed).toEqual({ companyId: c.id, until: addMonths(w.day, 24) });
    expect(placedLesson(w, son)).toBe(1.5);
    w.day = addMonths(w.day, 24);
    expect(placedLesson(w, son)).toBe(1);
    // Two years in a life: sent away and put back, or put somewhere else, they have what is left of them.
    const again = scene({ good: 0.1 });
    put(again, 'product');
    const { until } = again.w.persons[again.son]!.placed!;
    again.w.day = addMonths(again.w.day, 12);
    applyCommand(again.w, { c: 'dismissExec', companyId: again.c.id, area: 'product' });
    expect(put(again, 'commercial')).toEqual(OK);
    expect(again.w.persons[again.son]!.placed).toEqual({ companyId: again.c.id, until });
    const able = scene({ good: 0.5 });
    put(able, 'product');
    expect(able.w.persons[able.son]!.placed).toBeUndefined();
  });

  it('those who work there take it ill, and leave more easily; nobody does for who is good enough', () => {
    for (const isEarly of [true, false]) {
      const s = scene({ good: isEarly ? 0.1 : 0.5 });
      const { w, c, me, son, rest } = s;
      hireExec(w, c, 'finance', rest[0]!, false);
      const [thinks, goes] = [opinionOf(w, rest[0]!, me), quitChanceM(w, c, rest[0]!, 0.14)];
      expect(put(s)).toEqual(OK);
      const kinds = w.bonds[rest[0]!]!.flatMap(({ notes }) => notes.map(([kind]) => kind));
      expect(kinds.includes('passedOver')).toBe(isEarly);
      expect(kinds.filter((kind) => kind === 'passedOver')).toHaveLength(isEarly ? 1 : 0);
      // Out of a hundred in a year, seven more: enough to be felt in the first two.
      expect(quitChanceM(w, c, rest[0]!, 0.14) / goes).toBeGreaterThan(isEarly ? 1.4 : 0);
      if (!isEarly) expect(quitChanceM(w, c, rest[0]!, 0.14) / goes).toBeLessThan(1.1);
      if (isEarly) {
        expect(opinionOf(w, rest[0]!, me)).toBeLessThan(thinks);
        // Nor the relative themself, nor for ever.
        const theirs = quitChanceM(w, c, son, 0.14);
        w.day = addMonths(w.day, 24);
        expect(quitChanceM(w, c, rest[0]!, 0.14) / goes).toBeLessThan(1.1);
        expect(theirs).toBeCloseTo(quitChanceM(w, c, son, 0.14), 5);
      }
    }
  });

  it('a son at the head too early learns more and costs more', () => {
    let [learnt, cost] = [0, 0];
    const n = 50;
    for (let seed = 0; seed < n; seed++) {
      const [early, found] = [true, false].map((isSon) => {
        const s = scene({ good: 0.12 });
        const { w, c, me, son } = s;
        w.seed = 900 + seed;
        w.pack.params.team.ceoQuitYearly = 0;
        const [best] = candidatesFor(w, c, 'ceo', me);
        const who = isSon ? son : best!;
        w.persons[best!]!.abilities = [0.55, 0.5, 0.5, 0.5, 0.5, 0.6, 0.6, 0.6, 0.6, 0.6];
        if (isSon) put(s);
        else appointCeo(w, c, who, 'resigned');
        const before = abilityOf(w, who, 'lead').now;
        for (let day = 0; day < 731; day++) advanceDay(w);
        const sales = c.history.slice(-12).reduce((sum, { revenue }) => sum + revenue, 0);
        return { gained: abilityOf(w, who, 'lead').now - before, sales };
      });
      if (early!.gained > found!.gained) learnt += 1;
      if (early!.sales < found!.sales) cost += 1;
    }
    expect(learnt).toBeGreaterThanOrEqual(40);
    expect(cost).toBeGreaterThanOrEqual(40);
  }, 300_000);

  it('nobody of the family is ever looked for by a company of others', () => {
    const w = withPlayer('large', { world: smallWorld(780, 0.02) });
    const me = w.playerId!;
    const son = bearChild(w, [me], w.day - Math.ceil(24 * YEAR));
    for (let day = 0; day < 800; day++) advanceDay(w);
    expect(w.talent).not.toContain(son);
    expect([w.roles[son], isOpenToPosts(w, son)]).toEqual([undefined, true]);
  }, 120_000);

  it('no hidden talent in what is offered: two sons who look the same have the same terms', () => {
    const terms = [0.21, 0.24].map((good) => {
      const { w, me, son } = scene({ good });
      // Of one there is much more to come than of the other.
      w.persons[son]!.abilities = w.persons[son]!.abilities!.map((_, i) => (i < 5 ? 0.22 : good > 0.22 ? 0.9 : 0.4));
      return JSON.stringify(placesView(w, me, son));
    });
    expect(terms[0]).toBe(terms[1]);
  });
});
