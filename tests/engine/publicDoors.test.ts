/** The doors that being known by everybody opens a little: whoever is sought for a post comes from a little further, and a first meeting begins a little warmer. Never a better price, nor a yes that was not there to be had, nor a friend: the limits are those there were (R183). */
import { beforeEach, describe, expect, it } from 'vitest';
import { quarterStart } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { gesturesFor } from '../../src/engine/gestures';
import { transfer } from '../../src/engine/ledger';
import { closenessOf, partnersFor, weddingTerms } from '../../src/engine/marriage';
import { applyCommand } from '../../src/engine/player';
import { knownStars } from '../../src/engine/publicLife';
import { answerIfComing, answerOf, matterOf, placeIn } from '../../src/engine/sought';
import type { Answer } from '../../src/engine/sought';
import { appointCeo, standingFor } from '../../src/engine/team';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, Presence, World } from '../../src/engine/types';
import { mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
let w: World, me: Id, mine: Company;
const show = (popularity: number, presence: Presence = 'normal') => { w.player!.publicLife.presence = presence; w.persons[me]!.repPublic = popularity; };
beforeEach(() => {
  w = withPlayer('large', { world: smallWorld(796, 0.05) });
  w.day += 1;
  me = w.playerId!;
  w.pack.params.publicLife.reach = 'world';
  // Known among entrepreneurs as nobody is: all there is comes of being known by everybody.
  w.persons[me]!.repIndustry = 0;
  mine = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, revenueM: M, costsM: 0.8 * M, employees: 50, foundedDay: w.day - 3000 });
  issueShares(w, mine.id, me, 10_000);
  transfer(w, WORLD, mine.id, 60 * M, 'seed');
  appointCeo(w, mine, me, 'retired');
});

it('are open to who shows themself, by the stars that they have', () => {
  const stars = [0, 0.1, 0.5, 1].map((popularity) => { show(popularity); return knownStars(w); });
  expect(stars).toEqual([0, 0.5, 2.5, 5]);
  show(1, 'reserved');
  expect(knownStars(w)).toBe(0);
  show(1);
  w.pack.params.publicLife.reach = 'none';
  expect(knownStars(w)).toBe(0);
});

describe('whom one seeks for a post', () => {
  /** The same post, for whom they are too good by that much: 0..1. */
  const above = (id: Id, by: number): Answer => { const place = placeIn(w, mine, 'finance'); return answerOf(w, { ...place, reach: standingFor(w, id, 'finance') - by, leadReach: 9, comesAnyway: () => false }, id); };
  /** How much too good somebody may be and still come. */
  const furthest = (id: Id): number => { let by = 0; while (by < 1 && above(id, by + 0.001).comes) by += 0.001; return by; };

  it('comes from a little further: for each star a quarter of what one of fame does', () => {
    const { id } = mkPerson(w, { repIndustry: 0 }), { hiring } = w.pack.params.publicLife.doors, { fame } = w.pack.params.search!.reach;
    expect(hiring).toBeCloseTo(fame / 4);
    show(0);
    const none = furthest(id);
    show(0.4);
    expect(furthest(id) - none).toBeCloseTo(2 * hiring, 2);
    show(1);
    expect(furthest(id) - none).toBeCloseTo(5 * hiring, 2);
    show(1, 'reserved');
    expect(furthest(id)).toBeCloseTo(none, 5);
  });

  it('never from further than fame alone brings them, however known the player is', () => {
    const { id } = mkPerson(w, { repIndustry: 0 });
    w.persons[me]!.repIndustry = 1;
    show(0);
    const most = furthest(id);
    show(1);
    expect(furthest(id)).toBeCloseTo(most, 5);
  });

  it('asks as much as ever, and has the same in mind: it is to who asks that the door is open, and not a better price', () => {
    const ids = Array.from({ length: 12 }, () => mkPerson(w).id), told = () => ids.map((id) => { const { payM, sharesPermille } = above(id, 0); return { payM, sharesPermille }; });
    const matters = () => ids.map((id) => { const matter = matterOf(w, { kind: 'cLevel', companyId: mine.id, area: 'finance' }, id); return matter === null ? null : [matter.first, matter.others]; });
    show(0);
    const before = [told(), matters()];
    show(1);
    const after = [told(), matters()];
    expect(after[0]).toEqual(before[0]);
    // Of whom it could be asked before; there may be others now.
    before[1]!.forEach((matter, i) => { if (matter !== null) expect(after[1]![i]).toEqual(matter); });
  });

  it('says no as ever, who has a reason that is not how far they stand; and the short answer is the same as the long one', () => {
    const { id: old } = mkPerson(w, { birthDay: w.day - 80 * 366 }), own = mkPerson(w).id;
    const theirs = mkCompany(w, { stage: 'growth', ceoId: own, revenueM: M, costsM: 0.8 * M, employees: 50, foundedDay: w.day - 300 });
    issueShares(w, theirs.id, own, 10_000);
    show(1);
    expect([above(old, 0.01), above(own, 0.01)]).toMatchObject([{ comes: false, why: 'tooOld' }, { comes: false, why: 'ownCompany' }]);
    const place = placeIn(w, mine, 'finance');
    for (const id of w.talent.slice(0, 60)) {
      const answer = answerOf(w, place, id);
      expect(answerIfComing(w, place, id)).toEqual(answer.comes ? answer : null);
    }
  });
});

describe('whom one meets', () => {
  const met = (): number => {
    w.player!.courtship = null;
    const [offer] = partnersFor(w, 'charity', null);
    expect(applyCommand(w, { c: 'meetSomebody', place: 'charity', quarter: quarterStart(w.day), sex: null, index: offer!.index, cost: offer!.cost })).toEqual({ ok: true });
    return w.player!.courtship!.warmth;
  };

  it('begins a little warmer, by three points a star: distant still, and as far from a wedding in time as ever', () => {
    show(0);
    const none = met();
    w.player!.parted = {};
    show(0.4);
    expect(met() - none).toBe(6);
    show(1);
    const most = met(), { warmth } = w.pack.params.marriage;
    expect(most - none).toBe(15);
    expect(most).toBeLessThan(warmth.yes);
    expect(closenessOf(w, most)).not.toBe('inLove');
    w.player!.courtship!.warmth = 100;
    // They do not say yes before the months that it takes of anybody.
    expect(weddingTerms(w)).toMatchObject({ answer: 'soon' });
    show(1, 'reserved');
    expect(met()).toBe(none);
  });

  it('are the same people, for the same price', () => {
    show(0);
    const before = partnersFor(w, 'charity', null);
    show(1);
    expect(partnersFor(w, 'charity', null)).toEqual(before);
  });
});

it('no friend is made by it, nor a yes to anything that is asked of who one knows: that is still to be earned', () => {
  const ids = [...w.talent.slice(0, 20), mkPerson(w).id];
  ids.slice(0, 10).forEach((id) => (w.player!.met[id] = w.day - 900));
  show(0);
  const before = ids.map((id) => gesturesFor(w, id));
  expect(before.flat().length).toBeGreaterThan(20);
  show(1);
  expect(ids.map((id) => gesturesFor(w, id))).toEqual(before);
});
