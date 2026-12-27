/** Meeting somebody, courting, marrying and separating: what brings two people together and apart, and that no money is ever made of it. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { seenAffinity, tieWith } from '../../src/engine/bonds';
import { addMonths, quarterStart, yearsBetween } from '../../src/engine/calendar';
import { syncBoard } from '../../src/engine/board';
import { issueShares, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { beginWedding, endWedding, livingCosts } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { isInHand, spouseOf } from '../../src/engine/kin';
import { KIN_FROM, isKinId } from '../../src/engine/kinIds';
import { estimate, middle, publicNetWorth, publicStakes } from '../../src/engine/knowledge';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { closenessOf, partnersFor, separationTerms, warm, weddingTerms } from '../../src/engine/marriage';
import { applyCommand } from '../../src/engine/player';
import { playerEscrow } from '../../src/engine/playerBooks';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { MEETING_PLACES, WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { familyView, foundingView, newsView, partnersView } from '../../src/engine/views';
import { knownNetWorth } from '../../src/engine/views/player';
import { mkCompany as emptyCompany, mkHolding, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

const params = loadDataPack(rawFittizioIt).params;
const { marriage } = params;
const playing = (over: Parameters<typeof withPlayer>[1] = {}) => {
  const w = withPlayer('medium', { world: smallWorld(771, 0.03), ...over });
  return { w, me: w.playerId! };
};
const OK = { ok: true };
/** Those people, and those families, bear names from a file of the player's. */
const named = (w: World, personIds: Id[], familyIds: Id[]) =>
  void (w.identities = { packId: 'x', title: 'x', companies: {}, personIds, familyIds, drawnNames: {}, taken: { companies: [], people: [] } });
/** In a world with nobody else. */
const alone = (start: 'medium' | 'large' = 'large') => {
  const w = withPlayer(start, { world: mkWorld(5) });
  return { w, me: w.playerId! };
};
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(problemsInSave(w)).toEqual([]);
  expect(totalCash(w)).toBe(0);
  expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
};
/** A company with somebody to lead it. */
const mkCompany = (w: World, { name }: { name: string }): Company => emptyCompany(w, { name, ceoId: mkPerson(w).id });
/** Meets the first who is new to the world, in town. */
function meetNew(w: World): Id {
  const offer = partnersFor(w, 'town', null).find(({ id }) => id === null)!;
  expect(applyCommand(w, { c: 'meetSomebody', place: 'town', quarter: quarterStart(w.day), sex: null, index: offer.index, cost: offer.cost })).toEqual(OK);
  return w.player!.courtship!.withId;
}
/** They are ready to marry, and do. */
function wedNow(w: World, withId: Id = meetNew(w)): Id {
  Object.assign(w.player!, { courtship: { withId, since: addMonths(w.day, -20), warmth: 80, lately: [] } });
  expect(applyCommand(w, { c: 'marry', cost: weddingTerms(w)!.cost })).toEqual(OK);
  return withId;
}
const part = (w: World, shares: Id[] = []) => applyCommand(w, { c: 'separate', settlement: separationTerms(w, shares)!.settlement, shares });
const news = (w: World, kind: string) => w.news.filter((one) => one.kind === kind).map(({ data }) => data);
const wedOf = (w: World) => w.persons[w.playerId!]!.wed!;
/** All that everybody but the player has: money and shares, by who. */
const othersHave = (w: World) => JSON.stringify([
  Object.entries(w.cash).filter(([id]) => Number(id) !== w.playerId && Number(id) !== WORLD), w.companyIds.map((id) => Object.entries(w.companies[id]!.shares).filter(([holder]) => Number(holder) !== w.playerId)),
]);

describe('meeting somebody', () => {
  it('a reload brings the same three people, and so does looking elsewhere first', () => {
    const { w } = playing();
    const first = partnersFor(w, 'town', 'f');
    expect(first).toHaveLength(marriage.offers);
    const again = deserialize(serialize(w));
    for (const place of MEETING_PLACES) for (const sex of ['m', 'f', null] as const) partnersFor(again, place, sex);
    expect(partnersFor(again, 'town', 'f')).toEqual(first);
    // And all of the quarter long; the next brings others.
    advanceDays(again, 25);
    expect(partnersFor(again, 'town', 'f').filter(({ id }) => id === null)).toEqual(first.filter(({ id }) => id === null));
    again.day = addMonths(again.day, 3);
    expect(partnersFor(again, 'town', 'f').map(({ firstName, lastName }) => firstName + lastName)).not.toEqual(first.map(({ firstName, lastName }) => firstName + lastName));
  });

  it('changes nothing until somebody is chosen: whoever is new is not in the world', () => {
    const { w } = playing();
    const before = JSON.stringify(w);
    for (const place of MEETING_PLACES) partnersView(w, w.playerId!, place, null);
    expect(JSON.stringify(w)).toBe(before);
  });

  it('is with whom the player asks for: women, men or either; grown, of about their age, two new and one of the world', () => {
    const { w, me } = playing();
    const seen = new Set<string>();
    for (let quarter = 0; quarter < 12; quarter++) {
      w.day = addMonths(quarterStart(w.day), 3);
      for (const place of MEETING_PLACES) {
        for (const sex of ['m', 'f'] as const) expect(partnersFor(w, place, sex).every((one) => one.sex === sex)).toBe(true);
        const offers = partnersFor(w, place, null);
        for (const { id, birthDay, sex, traits } of offers) {
          seen.add(sex);
          expect(yearsBetween(birthDay, w.day)).toBeGreaterThanOrEqual(18);
          expect(Math.abs(birthDay - w.persons[me]!.birthDay)).toBeLessThanOrEqual(marriage.yearsApart * 365.2425);
          if (id === null) expect(traits).toHaveLength(1);
        }
        expect(offers.filter(({ id }) => id !== null).length).toBeLessThanOrEqual(marriage.known);
        if (place === 'town') expect(offers.filter(({ id }) => id !== null)).toHaveLength(1);
      }
    }
    expect(seen).toEqual(new Set(['m', 'f']));
  });

  it('is nowhere with a relative of a real person, not even one the player knows already; somebody else takes their place', () => {
    const { w } = playing();
    const theirs = MEETING_PLACES.flatMap((place) => (['m', 'f'] as const).map((sex) => ({ place, sex })));
    const ofWorld = (world: World) => theirs.flatMap(({ place, sex }) => partnersFor(world, place, sex).flatMap(({ id }) => (id === null ? [] : [id])));
    for (const key in w.persons) if (Number(key) !== w.playerId) w.player!.met[Number(key)] = w.day;
    const shown = ofWorld(w);
    expect(shown.length).toBeGreaterThan(5);
    named(w, [], [...new Set(shown.map((id) => w.persons[id]!.familyId))].sort((a, b) => a - b));
    const real = new Set(w.identities!.familyIds);
    expect(ofWorld(w).filter((id) => real.has(w.persons[id]!.familyId))).toEqual([]);
    for (const { place, sex } of theirs) expect(partnersFor(w, place, sex)).toHaveLength(marriage.offers);
  });

  it('is never with a minor, a close relative, somebody married, a rival, a real person or a relative of one', () => {
    const { w, me } = playing();
    const only = (change: (id: Id) => void) => {
      const world = structuredClone(w);
      const free = partnersFor(world, 'town', 'm').find(({ id }) => id !== null)!.id!;
      for (const key in world.persons) if (Number(key) !== free && Number(key) !== me) world.persons[key]!.sex = 'f';
      expect(partnersFor(world, 'town', 'm').map(({ id }) => id)).toContain(free);
      return { world, free, change };
    };
    const changes: ((world: World, id: Id) => void)[] = [
      (world, id) => (world.persons[id]!.birthDay = world.day - 17 * 365),
      (world, id) => { world.persons[me]!.kin = { parents: [7_777], partners: [], children: [] }; world.persons[id]!.kin = { parents: [7_777], partners: [], children: [] }; },
      (world, id) => beginWedding(world, id, mkPerson(world, { sex: 'f' }).id),
      (world, id) => (world.persons[id]!.deathDay = world.day),
      (world, id) => (world.player!.parted = { [id]: world.day - 30 }),
      (world, id) => (world.bonds[id] = [{ to: me, since: world.day, tie: 'rival', tieSince: world.day, notes: [] }]),
      (world, id) => named(world, [id], []),
      // Nor who has only the surname of one: a relative of theirs, of the same family.
      (world, id) => named(world, [], [world.persons[id]!.familyId]),
    ];
    for (const change of changes) {
      const { world, free } = only(() => undefined);
      change(world, free);
      expect(partnersFor(world, 'town', 'm').map(({ id }) => id), String(change)).not.toContain(free);
      expect(applyCommand(world, { c: 'meetSomebody', place: 'town', quarter: quarterStart(world.day), sex: 'm', index: free, cost: marriage.places.town.cost[world.player!.lifestyle] })).toEqual({ ok: false, error: 'termsChanged' });
    }
  });

  it('takes them to court at once, for what was shown and no more; and one at a time', () => {
    const { w, me } = playing();
    const [offer] = partnersFor(w, 'charity', 'm');
    const ask = { c: 'meetSomebody', place: 'charity', quarter: quarterStart(w.day), sex: 'm', index: offer!.index, cost: offer!.cost } as const;
    expect(applyCommand(w, { ...ask, cost: offer!.cost - 1 })).toEqual({ ok: false, error: 'termsChanged' });
    expect(applyCommand(w, { ...ask, quarter: ask.quarter - 90 })).toEqual({ ok: false, error: 'termsChanged' });
    expect(applyCommand(w, { ...ask, index: 999_999_999 })).toEqual({ ok: false, error: 'termsChanged' });
    const cash = balance(w, me);
    const { nextId } = w;
    expect(applyCommand(w, ask)).toEqual(OK);
    expect(cash - balance(w, me)).toBe(offer!.cost);
    const { withId } = w.player!.courtship!;
    expect(isKinId(withId)).toBe(true);
    expect(w.nextId).toBe(nextId);
    expect(w.persons[withId]).toMatchObject({ firstName: offer!.firstName, lastName: offer!.lastName, sex: 'm', birthDay: offer!.birthDay, look: offer!.look });
    expect(familyView(w, me)!.courtship).toMatchObject({ closeness: 'distant', wedding: { answer: 'no', block: 'notYet' } });
    expect(applyCommand(w, ask)).toEqual({ ok: false, error: 'courtsAlready' });
    sound(w);
    // Who has been met once is the same person when they are met again.
    expect(applyCommand(w, { c: 'endCourtship' })).toEqual(OK);
    expect(partnersFor(w, 'charity', 'm').find(({ index }) => index === offer!.index)!.id).toBe(withId);
    expect(applyCommand(w, ask)).toEqual(OK);
    expect(w.player!.courtship!.withId).toBe(withId);
    transfer(w, me, WORLD, balance(w, me), 'seed');
    w.player!.courtship = null;
    expect(applyCommand(w, ask)).toEqual({ ok: false, error: 'insufficientCash' });
  });

  it('leaves the rest of the world as it was, for years: courted, married, and separated', () => {
    const run = (loves: boolean) => {
      const { w, me } = playing();
      if (loves) wedNow(w);
      advanceDays(w, 500);
      if (loves) expect(part(w)).toEqual(OK);
      advanceDays(w, 300);
      for (const key in w.persons) if (Number(key) >= KIN_FROM) { delete w.persons[key]; delete w.cash[Number(key)]; }
      return JSON.stringify([w.rng, w.nextId, w.companyIds.map((id) => w.companies[id]), Object.keys(w.persons), Object.entries(w.cash).filter(([id]) => Number(id) !== me && Number(id) !== WORLD)]);
    };
    expect(run(true) === run(false)).toBe(true);
  }, 60_000);
});

describe('courting', () => {
  /** Months until they would say yes, doing that each month. */
  function monthsWith(seed: number, gestures: ('evening' | 'trip' | 'present' | 'relatives')[], mine: string): number {
    const w = withPlayer('medium', { world: mkWorld(seed) });
    w.persons[w.playerId!]!.traits = [mine];
    transfer(w, WORLD, w.playerId!, 1_000_000_00, 'seed');
    meetNew(w);
    for (let month = 0; month < 60; month++) {
      if (w.player!.courtship === null) return Infinity;
      if (weddingTerms(w)!.answer === 'yes') return month;
      for (const gesture of gestures) expect(applyCommand(w, { c: 'court', gesture, cost: marriage.gestures[gesture].cost[w.player!.lifestyle] })).toEqual(OK);
      do advanceDay(w); while (!/-01$/.test(new Date(w.day * 86_400_000).toISOString().slice(0, 10)));
    }
    return Infinity;
  }

  it('takes from nine months to three years, for who does something each month; and comes to nothing for who does nothing', () => {
    // For who is easy to like, for most, and for who is not.
    for (const [seed, mine] of [[1, 'carismatico'], [2, 'metodico'], [3, 'schivo']] as const) {
      for (const gestures of [['evening'], ['evening', 'relatives'], ['trip', 'evening']] as const) {
        const months = monthsWith(seed, [...gestures], mine);
        expect(months, gestures.join()).toBeGreaterThanOrEqual(9);
        expect(months, gestures.join()).toBeLessThanOrEqual(36);
      }
      expect(monthsWith(seed, [], mine)).toBe(Infinity);
    }
  }, 30_000);

  it('money weighs nothing: with a hundred times as much they are as close', () => {
    const [poor, rich] = [1, 100].map((times) => {
      const { w, me } = alone('medium');
      const id = meetNew(w);
      transfer(w, WORLD, me, balance(w, me) * (times - 1), 'seed');
      expect(applyCommand(w, { c: 'court', gesture: 'present', cost: marriage.gestures.present.cost[w.player!.lifestyle] })).toEqual(OK);
      advanceDays(w, 40);
      return [id, w.player!.courtship!.warmth, weddingTerms(w)];
    });
    expect(rich).toEqual(poor);
  });

  it('two things a month and no more, for what was shown; an evening takes some attention, a present none', () => {
    const { w, me } = playing();
    expect(applyCommand(w, { c: 'court', gesture: 'evening', cost: 0 })).toEqual({ ok: false, error: 'courtsNobody' });
    meetNew(w);
    const cost = (gesture: 'evening' | 'present') => marriage.gestures[gesture].cost[w.player!.lifestyle];
    expect(applyCommand(w, { c: 'court', gesture: 'evening', cost: 1 })).toEqual({ ok: false, error: 'termsChanged' });
    const cash = balance(w, me);
    expect(applyCommand(w, { c: 'court', gesture: 'evening', cost: cost('evening') })).toEqual(OK);
    expect(applyCommand(w, { c: 'court', gesture: 'present', cost: cost('present') })).toEqual(OK);
    expect(cash - balance(w, me)).toBe(cost('evening') + cost('present'));
    expect(w.player!.lifeBusy).toEqual([expect.objectContaining({ points: marriage.gestures.evening.attention, personId: w.player!.courtship!.withId })]);
    expect(applyCommand(w, { c: 'court', gesture: 'present', cost: cost('present') })).toEqual({ ok: false, error: 'enoughThisMonth' });
    expect(familyView(w, me)!.courtship!.gestures.every(({ block }) => block === 'enoughThisMonth')).toBe(true);
    sound(w);
    advanceDays(w, 31);
    expect(applyCommand(w, { c: 'court', gesture: 'present', cost: cost('present') })).toEqual(OK);
  });

  it('what they are like moves it only as far as the player knows them (R178)', () => {
    const { w } = alone();
    const id = meetNew(w);
    w.persons[w.playerId!]!.traits = ['leale', 'paziente'];
    w.persons[id]!.traits = ['spregiudicato', 'leale', 'paziente'];
    w.player!.knownTraits = {};
    expect(seenAffinity(w, id)).toBe(0);
    w.player!.knownTraits[id] = 1;
    expect(seenAffinity(w, id)).toBeLessThan(0);
    w.player!.knownTraits[id] = 3;
    expect(seenAffinity(w, id)).toBeGreaterThan(0);
  });

  it('the other may ask, once they would say yes: told once, it stands for a year, and can be accepted', () => {
    const { w } = alone();
    const withId = meetNew(w);
    Object.assign(w.player!.courtship!, { since: addMonths(w.day, -12), warmth: 100 });
    const keepWarm = () => { w.player!.courtship!.warmth = 95; };
    while (w.player!.courtship!.proposed === undefined) { advanceDay(w); keepWarm(); }
    expect(news(w, 'proposalReceived')).toHaveLength(1);
    expect(familyView(w, w.playerId!)!.asks).toMatchObject([{ kind: 'proposal', person: { id: withId } }]);
    sound(w);
    const late = structuredClone(w);
    // Though it has cooled: they have asked.
    w.player!.courtship!.warmth = 50;
    expect(weddingTerms(w)).toMatchObject({ answer: 'yes', block: null });
    expect(applyCommand(w, { c: 'marry', cost: weddingTerms(w)!.cost })).toEqual(OK);
    expect(spouseOf(w, w.playerId!)).toBe(withId);
    expect(news(w, 'courtshipEnded')).toEqual([]);
    const { day } = late;
    while (late.day <= addMonths(day, marriage.cold.months) + 31 && late.player!.courtship!.proposed === day) { advanceDay(late); if (late.day < addMonths(day, marriage.cold.months)) late.player!.courtship!.warmth = 95; }
    expect(late.player!.courtship!.warmth).toBeLessThan(85);
    sound(late);
  });

  it('ends by itself if nothing is done for it', () => {
    const { w } = alone();
    meetNew(w);
    advanceDays(w, 400);
    expect(w.player!.courtship).toBeNull();
    expect(news(w, 'courtshipEnded')).toMatchObject([{ why: 'them' }]);
  });
});

describe('a wedding', () => {
  it('moves no money and no share but for its cost; each keeps what they have, and nothing of theirs is the player\'s', () => {
    const { w, me } = playing();
    // The richest there is who is free: the first of all may be of a great family, and married.
    const worth = (id: Id) => publicNetWorth(w, id, (companyId) => estimate(w, WORLD, w.companies[companyId]!, 'valuation')).rank;
    const richest = Object.keys(w.persons).map(Number).filter((id) => id !== me && w.persons[id]!.deathDay === null && w.persons[id]!.wed === undefined).sort((a, b) => worth(b) - worth(a))[0]!;
    const cost = marriage.wedding[w.player!.lifestyle];
    transfer(w, WORLD, me, cost, 'seed');
    const [cash, others, mine] = [balance(w, me), othersHave(w), w.holdings[me]];
    wedNow(w, richest);
    expect(cash - balance(w, me)).toBe(cost);
    expect(othersHave(w)).toBe(others);
    expect(w.holdings[me]).toEqual(mine);
    expect(news(w, 'married')).toMatchObject([{ by: 'player' }]);
    sound(w);
    advanceDays(w, 60);
    sound(w);
    // And parting from them brings nothing either.
    const before = balance(w, me);
    expect(part(w)).toEqual(OK);
    expect(balance(w, me)).toBeLessThanOrEqual(before);
    expect(w.holdings[me]).toEqual(mine);
    sound(w);
  });

  it('is refused in words: to who courts nobody or is not ready, for another price, without the money, to a relative, too soon after a separation', () => {
    const { w, me } = alone();
    const cost = marriage.wedding[w.player!.lifestyle];
    expect(applyCommand(w, { c: 'marry', cost })).toEqual({ ok: false, error: 'courtsNobody' });
    const withId = meetNew(w);
    expect(applyCommand(w, { c: 'marry', cost })).toEqual({ ok: false, error: 'notYet' });
    warm(w, 100);
    // They are in love, but it has been a week.
    expect(weddingTerms(w)).toMatchObject({ answer: 'soon', block: 'notYet' });
    w.player!.courtship!.since = addMonths(w.day, -marriage.warmth.leastMonths);
    expect(applyCommand(w, { c: 'marry', cost: cost - 1 })).toEqual({ ok: false, error: 'termsChanged' });
    const no = (change: (other: World) => void) => {
      const other = structuredClone(w);
      change(other);
      return applyCommand(other, { c: 'marry', cost });
    };
    expect(no((other) => transfer(other, me, WORLD, balance(other, me), 'seed'))).toEqual({ ok: false, error: 'insufficientCash' });
    expect(no((other) => (other.player!.parted = { [withId]: other.day - 5 }))).toEqual({ ok: false, error: 'partedLately' });
    expect(no((other) => { for (const id of [me, withId]) other.persons[id]!.kin = { parents: [7_777], partners: [], children: [] }; })).toEqual({ ok: false, error: 'closeKin' });
    expect(applyCommand(w, { c: 'marry', cost })).toEqual(OK);
    expect(applyCommand(w, { c: 'meetSomebody', place: 'town', quarter: quarterStart(w.day), sex: null, index: 0, cost: 0 })).toEqual({ ok: false, error: 'alreadyWed' });
  });

  it('a relative of who they marry thinks better of the player for a while', () => {
    const { w, me } = alone();
    const loved = mkPerson(w, { birthDay: w.persons[me]!.birthDay, familyId: mkPerson(w).familyId });
    const mother = mkPerson(w, { birthDay: w.day - 70 * 365 });
    loved.kin = { parents: [mother.id], partners: [], children: [] };
    mother.kin = { parents: [], partners: [], children: [loved.id] };
    w.player!.met[loved.id] = w.day;
    wedNow(w, loved.id);
    expect(w.bonds[mother.id]?.[0]?.notes).toEqual([['marriedIn', w.day, 20, null]]);
  });

  it('who has no post of their own lives on the money of the player', () => {
    const { w, me } = playing();
    const spouse = wedNow(w);
    const own = params.lifestyles[w.player!.lifestyle];
    expect(livingCosts(w)).toMatchObject({ own, spouse: own * marriage.spouseLiving });
    const c = w.companies[w.companyIds[0]!]!;
    w.roles[spouse] = [{ personId: spouse, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day }];
    expect(livingCosts(w).spouse).toBe(0);
    expect(me).toBe(w.playerId);
  });
});

describe('a marriage', () => {
  /** On the first of the next month. */
  const month = (w: World) => { do advanceDay(w); while (new Date(w.day * 86_400_000).getUTCDate() !== 1); };

  it('holds by itself for who does not work too much, for thirty years', () => {
    const { w, me } = alone();
    transfer(w, WORLD, me, 10_000_000_00, 'seed');
    w.player!.courtship = null;
    wedNow(w);
    for (let i = 0; i < 360; i++) month(w);
    expect(wedOf(w).coldSince).toBeUndefined();
    expect(['close', 'distant']).toContain(closenessOf(w, wedOf(w).warmth!));
  }, 60_000);

  it('wears out in some two years for who always does too much: they say it first, and leave a year later', () => {
    const { w, me } = alone();
    const spouse = wedNow(w);
    const start = w.day;
    const tooMuch = () => (w.player!.lifeBusy = [{ points: 100, until: w.day + 90, defId: null, personId: null }, { points: 20, until: w.day + 90, defId: null, personId: null }]);
    while (wedOf(w).coldSince === undefined) { tooMuch(); month(w); }
    const warned = w.day;
    expect((warned - start) / 365).toBeGreaterThan(1);
    expect((warned - start) / 365).toBeLessThan(2.5);
    expect(news(w, 'marriageCold')).toHaveLength(1);
    expect(familyView(w, me)!.asks).toMatchObject([{ kind: 'cold', person: { id: spouse } }]);
    // Whoever does something for it in time is not left.
    const mended = structuredClone(w);
    for (let i = 0; i < 6; i++) {
      for (const gesture of ['evening', 'relatives'] as const) applyCommand(mended, { c: 'court', gesture, cost: marriage.gestures[gesture].cost[mended.player!.lifestyle] });
      month(mended);
    }
    expect(mended.persons[me]!.wed!.coldSince).toBeUndefined();
    while (spouseOf(w, me) !== null) { tooMuch(); month(w); }
    expect(addMonths(warned, 12)).toBe(w.day);
    expect(news(w, 'parted')).toMatchObject([{ by: 'them' }]);
    expect(newsView(w, me, 0, 5, true, ['parted']).rows).toHaveLength(1);
    w.player!.lifeBusy = [];
    sound(w);
  }, 30_000);

  it('whatever they hold against the player, nobody is the rival of who they are married to', () => {
    const { w, me } = alone();
    const spouse = wedNow(w);
    w.bonds[spouse] = [{ to: me, since: w.day, notes: [['brokeWord', w.day, -90, null]] }];
    advanceDays(w, 40);
    expect(tieWith(w, spouse)).toBeNull();
  });
});

describe('a separation', () => {
  /** Married to somebody new, with a company of which the player has a part. */
  const wed = () => {
    const { w, me } = alone();
    const c = mkCompany(w, { name: 'Alfa' });
    issueShares(w, c.id, mkPerson(w).id, 600_000);
    issueShares(w, c.id, me, 400_000);
    w.player!.everHeld[c.id] = w.day;
    w.player!.costBasis[c.id] = 100_000_00;
    w.player!.costDay[c.id] = w.day - 900;
    transfer(w, WORLD, c.id, 1_000_000_00, 'seed');
    const spouse = wedNow(w);
    return { w, me, spouse, c };
  };
  const passed = ({ w, spouse, c }: { w: World; spouse: Id; c: Company }) => [balance(w, spouse), c.shares[spouse] ?? 0];

  it('gives a quarter of what the player has grown by, to the cent; and nothing if they have not', () => {
    const s = wed();
    expect(separationTerms(s.w)).toMatchObject({ grown: 0, settlement: 0, cash: 0, shares: [] });
    transfer(s.w, WORLD, s.me, 400_000_03, 'seed');
    expect(separationTerms(s.w)).toEqual({ grown: 400_000_03, settlement: 100_000_00, cash: 100_000_00, shares: [] });
    const cash = balance(s.w, s.me);
    expect(part(s.w)).toEqual(OK);
    expect(cash - balance(s.w, s.me)).toBe(100_000_00);
    expect(passed(s)).toEqual([100_000_00, 0]);
    expect(s.w.player!.parted).toEqual({ [s.spouse]: s.w.day });
    expect(news(s.w, 'parted')).toMatchObject([{ by: 'player', paid: 100_000_00, shares: 0 }]);
    // They have been left, and keep it in mind.
    expect(s.w.bonds[s.spouse]![0]!.notes.map(([kind]) => kind)).toContain('left');
    sound(s.w);
    const poorer = wed();
    transfer(poorer.w, poorer.me, WORLD, 50_000_00, 'seed');
    expect(separationTerms(poorer.w)).toMatchObject({ grown: 0, settlement: 0 });
  });

  it('in shares where there is no cash, the ones the player names first: each at what the player can tell, with what they had cost', () => {
    const { w, me, spouse, c } = wed();
    const other = mkCompany(w, { name: 'Beta' });
    issueShares(w, other.id, mkPerson(w).id, 500_000);
    issueShares(w, other.id, me, 500_000);
    w.player!.everHeld[other.id] = w.day;
    transfer(w, WORLD, other.id, 40_000_000_00, 'seed');
    transfer(w, me, WORLD, balance(w, me), 'seed');
    const terms = separationTerms(w)!;
    expect(terms.settlement).toBeGreaterThan(0);
    expect(terms.settlement).toBeLessThanOrEqual(Math.floor(terms.grown / 4));
    expect(terms.cash).toBe(0);
    // As near to a quarter as whole shares come.
    expect(Math.floor(terms.grown / 4) - terms.settlement).toBeLessThan(1 + Math.max(...terms.shares.map(({ value, shares }) => value / shares)));
    // What the player decides least for goes first, unless they say otherwise.
    expect(terms.shares[0]!.companyId).toBe(c.id);
    expect(separationTerms(w, [other.id])!.shares[0]!.companyId).toBe(other.id);
    const { shares } = terms.shares[0]!;
    const [basis, tax, loss] = [w.player!.costBasis[c.id]!, w.player!.taxPaidTotal, w.player!.lossCarry];
    expect(part(w)).toEqual(OK);
    expect(c.shares[spouse]).toBe(shares);
    expect(w.player!.costBasis[c.id] ?? 0).toBe(basis - Math.floor((basis * shares) / 400_000));
    // It is no sale: neither a tax nor a loss to deduct.
    expect([w.player!.taxPaidTotal, w.player!.lossCarry]).toEqual([tax, loss]);
    sound(w);
  });

  it('never more than half of what the player has, and nothing of who has less than nothing', () => {
    const { w, me } = wed();
    w.persons[me]!.wed!.ownWorth = -100_000_000_00;
    const { settlement, grown } = separationTerms(w)!;
    expect(grown).toBeGreaterThan(100_000_000_00);
    expect(settlement).toBeLessThan(balance(w, me) + 1_000_000_00);
    transfer(w, me, WORLD, 90_000_000_00, 'seed');
    expect(separationTerms(w)).toMatchObject({ settlement: 0, cash: 0, shares: [] });
    expect(part(w)).toEqual(OK);
    sound(w);
  });

  it('what the other has, buys, sells or grows by does not enter, one way or the other (R199)', () => {
    const { w, me, spouse, c } = wed();
    transfer(w, WORLD, me, 8_000_000_00, 'seed');
    const terms = separationTerms(w)!;
    expect(terms.settlement).toBe(2_000_000_00);
    const other = mkCompany(w, { name: 'Beta' });
    const holder = mkPerson(w).id;
    issueShares(w, other.id, holder, 1_000_000);
    transfer(w, WORLD, other.id, 500_000_000_00, 'seed');
    expect(separationTerms(w)).toEqual(terms);
    // They buy half of it, and it doubles.
    transferShares(w, other.id, holder, spouse, 500_000);
    transfer(w, WORLD, other.id, 500_000_000_00, 'seed');
    transfer(w, WORLD, spouse, 70_000_000_00, 'seed');
    expect(separationTerms(w)).toEqual(terms);
    expect(c.shares[me]).toBe(400_000);
  });

  it('of the richest in love, who leaves with nothing of theirs to the player and nothing of the player\'s if they have not grown', () => {
    const { w, me } = alone();
    const c = mkCompany(w, { name: 'Alfa' });
    const rich = mkPerson(w, { birthDay: w.persons[me]!.birthDay }).id;
    issueShares(w, c.id, rich, 1_000_000);
    transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
    wedNow(w, rich);
    transfer(w, WORLD, c.id, 90_000_000_00, 'seed');
    expect(separationTerms(w)).toMatchObject({ grown: 0, settlement: 0 });
    const cash = balance(w, me);
    expect(part(w)).toEqual(OK);
    expect(balance(w, me)).toBe(cash);
    expect(w.holdings[me]).toBeUndefined();
  });

  it('is refused if by now it is much more than was shown, or to who is married to nobody', () => {
    const { w, me } = wed();
    transfer(w, WORLD, me, 400_000_00, 'seed');
    const { settlement } = separationTerms(w)!;
    expect(applyCommand(w, { c: 'separate', settlement: Math.floor(settlement / 2), shares: [] })).toEqual({ ok: false, error: 'termsChanged' });
    // Nor if what was to go in shares goes in cash.
    expect(applyCommand(w, { c: 'separate', settlement, cash: 0, shares: [] })).toEqual({ ok: false, error: 'termsChanged' });
    expect(applyCommand(w, { c: 'separate', settlement: Math.floor(settlement / 1.02), cash: Math.floor(settlement / 1.02), shares: [] })).toEqual(OK);
    expect(applyCommand(w, { c: 'separate', settlement, shares: [] })).toEqual({ ok: false, error: 'notWed' });
  });

  it('to marry, separate and marry again never pays, whatever happens in between: two hundred times', () => {
    const { w, me } = alone();
    const c = mkCompany(w, { name: 'Alfa' });
    issueShares(w, c.id, mkPerson(w).id, 500_000);
    issueShares(w, c.id, me, 500_000);
    w.player!.everHeld[c.id] = w.day;
    transfer(w, WORLD, c.id, 2_000_000_00, 'seed');
    transfer(w, WORLD, me, 900_000_000_00, 'seed');
    let given = 0;
    for (let i = 0; i < 200; i++) {
      const before = [balance(w, me), c.shares[me] ?? 0] as const;
      const spouse = wedNow(w, bring(w));
      // Sometimes they grow, sometimes they lose, and the other too.
      const moved = Math.round(Math.sin(i * 7) * 3_000_000_00);
      transfer(w, moved > 0 ? WORLD : me, moved > 0 ? me : WORLD, Math.abs(moved), 'seed');
      if (i % 3 === 0) transfer(w, WORLD, spouse, 9_000_000_00, 'seed');
      // Now and then nearly all of it is promised to somebody that day, and called off once they are parted.
      const isHidden = i % 4 === 0;
      const amount = Math.floor(balance(w, me) * 0.98);
      if (isHidden) expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: Object.keys(c.shares).map(Number).find((id) => id !== me)!, shares: 100, pricePerShare: Math.floor(amount / 100) })).toEqual(OK);
      const theirs = balance(w, spouse);
      expect(part(w, i % 2 === 0 ? [c.id] : [])).toEqual(OK);
      for (const id in w.player!.offers) expect(applyCommand(w, { c: 'cancelOffer', offerId: Number(id) })).toEqual(OK);
      // Exactly what is due, whatever they have done with it.
      const due = Math.floor(Math.max(0, moved) / 4);
      expect(balance(w, me)).toBe(before[0] + moved - marriage.wedding[w.player!.lifestyle] - due);
      expect(c.shares[me] ?? 0).toBe(before[1]);
      expect(balance(w, spouse) - theirs).toBe(due);
      given += due;
    }
    expect(given).toBeGreaterThan(0);
    expect(totalCash(w)).toBe(0);
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);
});

describe('money that has left the player and may come back', () => {
  const GROWN = 8_000_000_00, DUE = GROWN / 4;
  /** In a whole world, with eight million more than on the day of the wedding. */
  const scene = () => {
    const w = withPlayer('large', { world: smallWorld(772, 0.04) });
    const me = w.playerId!;
    advanceDays(w, 40);
    const spouse = wedNow(w);
    transfer(w, WORLD, me, GROWN, 'seed');
    return { w, me, spouse };
  };
  type Scene = ReturnType<typeof scene>;
  /** Shares of any private company, from who has most of them, for so much of what the player has. */
  const bidFor = ({ w, me }: Scene, part: number) => {
    const stop = Math.ceil(balance(w, me) * (1 - part)) + 1_000_00;
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      if (c.listed || c.sharesOutstanding === 0) continue;
      const [sellerId, held] = Object.entries(c.shares).map(([holder, n]) => [Number(holder), n] as const).filter(([holder]) => w.persons[holder] !== undefined && holder !== me).sort((a, b) => b[1] - a[1])[0] ?? [];
      if (sellerId === undefined) continue;
      const shares = Math.max(1, Math.floor(held! / 20));
      const pricePerShare = Math.floor(Math.min(balance(w, me) - stop + 1_000_00, 3_000_000_00) / shares);
      if (pricePerShare > 0) applyCommand(w, { c: 'offerBuyPrivate', companyId: id, sellerId, shares, pricePerShare });
      if (balance(w, me) <= stop) return;
    }
  };
  const roundsOf = (w: World) => w.roundIds.filter((id) => w.rounds[id]!.status === 'open');
  const undoAll = ({ w }: Scene) => {
    for (const id in w.player!.offers) expect(applyCommand(w, { c: 'cancelOffer', offerId: Number(id) })).toEqual(OK);
    for (const id of roundsOf(w)) applyCommand(w, { c: 'cancelSubscription', roundId: id });
  };
  /** What the other has had, in money and shares at what the player can tell. */
  const had = ({ w, spouse }: Scene) => balance(w, spouse) + Math.round(middle(publicStakes(w, spouse, (id) => estimate(w, w.playerId!, w.companies[id]!, 'valuation'))));

  it('offered for shares: it counts, and is taken back first, with a line for each', () => {
    const s = scene();
    const before = balance(s.w, s.me);
    bidFor(s, 1);
    const [cash, offers] = [balance(s.w, s.me), Object.keys(s.w.player!.offers).length];
    expect(offers).toBeGreaterThan(2);
    expect(cash).toBeLessThan(DUE / 2);
    expect(separationTerms(s.w)).toMatchObject({ settlement: DUE, cash: DUE, shares: [] });
    expect(separationTerms(s.w)!.released).toBeGreaterThan(DUE - cash);
    expect(part(s.w)).toEqual(OK);
    expect(had(s)).toBe(DUE);
    const withdrawn = news(s.w, 'pendingCancelled');
    expect(withdrawn.length).toBe(offers - Object.keys(s.w.player!.offers).length);
    expect(withdrawn[0]).toMatchObject({ what: 'offer', reason: 'separation' });
    sound(s.w);
    // Whatever they call off afterwards, they are left with three quarters of it.
    const all = balance(s.w, s.me) + playerEscrow(s.w);
    undoAll(s);
    expect(balance(s.w, s.me)).toBe(all);
    expect(all + DUE).toBe(before);
    sound(s.w);
  });

  it('offered by a holding of theirs: it is not theirs to take back, and nobody ends below zero for it (R240)', () => {
    const { w, me } = scene();
    // Five million in hand, five hundred in the holding, and an offer of its money.
    const h = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], cash: 500_000_000_00 });
    syncBoard(w, h);
    transfer(w, me, WORLD, balance(w, me) - 5_000_000_00, 'living');
    const c = emptyCompany(w, { ceoId: mkPerson(w).id, stage: 'growth' }), seller = mkPerson(w).id;
    issueShares(w, c.id, seller, 1_000);
    const before = knownNetWorth(w, me);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 100, pricePerShare: 617_000_00, via: h.id })).toEqual(OK);
    // All of it is still theirs, for all of the holding is.
    expect([playerEscrow(w), knownNetWorth(w, me)]).toEqual([61_700_000_00, before]);
    w.persons[me]!.wed!.ownWorth = 0;
    const terms = separationTerms(w)!;
    expect(terms.released).toBeUndefined();
    expect(terms.cash).toBeLessThanOrEqual(5_000_000_00);
    expect(terms.shares.map(({ companyId }) => companyId)).toContain(h.id);
    expect(part(w)).toEqual(OK);
    expect(balance(w, me)).toBeGreaterThanOrEqual(0);
    expect([Object.keys(w.player!.offers).length, balance(w, h.id)]).toEqual([1, 500_000_000_00 - 61_700_000_00]);
    sound(w);
  });

  it('no more of it is taken back than is needed', () => {
    const s = scene();
    bidFor(s, 0.5);
    const offers = Object.keys(s.w.player!.offers).length;
    expect(separationTerms(s.w)!.released).toBeUndefined();
    expect(part(s.w)).toEqual(OK);
    expect(Object.keys(s.w.player!.offers)).toHaveLength(offers);
    expect(had(s)).toBe(DUE);
  });

  it('promised to a round: the same', () => {
    const s = scene();
    for (let i = 0; i < 700 && roundsOf(s.w).length === 0; i++) { advanceDay(s.w); s.w.persons[s.me]!.wed!.warmth = 60; }
    const [roundId] = roundsOf(s.w);
    const round = s.w.rounds[roundId!]!;
    round.targetAmount = Math.max(round.targetAmount, 20 * GROWN);
    const cash = balance(s.w, s.me);
    s.w.persons[s.me]!.wed!.ownWorth = cash - GROWN;
    expect(applyCommand(s.w, { c: 'subscribeRound', roundId: roundId!, amount: cash })).toEqual(OK);
    expect(separationTerms(s.w)).toMatchObject({ grown: GROWN, settlement: DUE, cash: DUE, released: cash });
    expect(part(s.w)).toEqual(OK);
    expect(round.commitments[s.me]).toBeUndefined();
    expect(news(s.w, 'pendingCancelled').at(-1)).toMatchObject({ what: 'subscription', reason: 'separation' });
    expect(balance(s.w, s.me)).toBe(cash - DUE);
    sound(s.w);
  }, 60_000);

  it('lent: it counts too, and comes back to somebody who has already given its part', () => {
    const s = scene();
    const friend = bring(s.w);
    const card = { id: 1, defId: 'prestitoAmico', personId: friend, companyId: null, openedDay: s.w.day, deadlineDay: s.w.day + 14, cash: balance(s.w, s.me), theirM: 900_000_00 };
    s.w.player!.lifeCards = { 1: card };
    s.w.player!.lifeLast = { prestitoAmico: s.w.day };
    const option = s.w.pack.lifeEvents.find(({ id }) => id === 'prestitoAmico')!.options.findIndex(({ always }) => always.some(({ k }) => k === 'loan'));
    expect(applyCommand(s.w, { c: 'answerLife', cardId: 1, option })).toEqual(OK);
    expect(Object.values(s.w.player!.lifeLoans)[0]!.sum).toBeGreaterThan(100_000_00);
    expect(separationTerms(s.w)).toMatchObject({ grown: GROWN, settlement: DUE });
    expect(part(s.w)).toEqual(OK);
    expect(had(s)).toBe(DUE);
    sound(s.w);
  });

  it('put in a company of their own, closed the day after: it counts for what it is worth, and no less than what is in its till', () => {
    const s = scene();
    const { id: sectorId } = foundingView(s.w, s.me)!.sectors[0]!;
    const capital = balance(s.w, s.me) - 200_000_00;
    expect(applyCommand(s.w, { c: 'foundCompany', sectorId, name: 'Bottega', capital, lead: null, poolPermille: 0, logo: null })).toMatchObject(OK);
    const before = separationTerms(s.w)!;
    // But for what it takes to found one.
    expect(before.grown).toBeGreaterThan(0.9 * GROWN);
    // The same if it is put in later.
    const later = scene();
    const founded = applyCommand(later.w, { c: 'foundCompany', sectorId, name: 'Bottega', capital: 200_000_00, lead: null, poolPermille: 0, logo: null });
    const companyId = (founded as { companyId: Id }).companyId;
    advanceDays(later.w, 3);
    expect(applyCommand(later.w, { c: 'addOwnMoney', companyId, amount: balance(later.w, later.me) - 50_000_00 })).toMatchObject(OK);
    expect(separationTerms(later.w)!.grown).toBeGreaterThan(0.9 * GROWN);
    expect(part(later.w)).toEqual(OK);
    expect(had(later)).toBeGreaterThan(0.85 * DUE);
    sound(later.w);
    expect(part(s.w)).toEqual(OK);
    expect(had(s)).toBeGreaterThan(0.9 * DUE);
    sound(s.w);
  });

  it('shares put up for sale go all the same, and are for sale no more', () => {
    const s = scene();
    const c = s.w.companyIds.map((id) => s.w.companies[id]!).find((one) => !one.listed && one.board !== null)!;
    const [holder, held] = Object.entries(c.shares).map(([id, n]) => [Number(id), n] as const).sort((a, b) => b[1] - a[1])[0]!;
    transferShares(s.w, c.id, holder, s.me, Math.floor(held / 2));
    s.w.player!.everHeld[c.id] = s.w.day;
    transfer(s.w, s.me, WORLD, balance(s.w, s.me), 'seed');
    s.w.persons[s.me]!.wed!.ownWorth = 0;
    const mine = c.shares[s.me]!;
    expect(applyCommand(s.w, { c: 'listForSale', companyId: c.id, shares: mine, pricePerShare: 1_000_00 })).toEqual(OK);
    const terms = separationTerms(s.w)!;
    expect(terms.shares).toHaveLength(1);
    expect(part(s.w)).toEqual(OK);
    expect(c.shares[s.spouse]).toBe(terms.shares[0]!.shares);
    expect(Object.values(s.w.player!.listings)).toEqual([]);
  });

  it('when it is the other who leaves it is the same', () => {
    const s = scene();
    Object.assign(s.w.persons[s.me]!.wed!, { warmth: 0, coldSince: addMonths(s.w.day, -13) });
    let owed = 0;
    // They leave on the first of a month: tomorrow, when nobody has answered yet.
    while (new Date((s.w.day + 1) * 86_400_000).getUTCDate() !== 1) {
      advanceDay(s.w);
    }
    bidFor(s, 1);
    while (spouseOf(s.w, s.me) !== null) {
      owed = separationTerms(s.w)!.settlement;
      advanceDay(s.w);
    }
    expect(owed).toBeGreaterThan(DUE / 4);
    expect(had(s)).toBeGreaterThan(0.97 * owed);
    expect(news(s.w, 'parted')).toMatchObject([{ by: 'them' }]);
  });

  it('who the player has married, and their family in the world, are no strangers in a deal, for ever', () => {
    const { w, me } = playing();
    const [family] = Object.values(w.families).filter(({ memberIds }) => memberIds.length > 1 && !memberIds.includes(me));
    const [loved, relative] = family!.memberIds.filter((id) => w.persons[id]?.deathDay === null) as [Id, Id];
    expect([isInHand(w, loved), isInHand(w, relative)]).toEqual([false, false]);
    beginWedding(w, me, loved, { ownWorth: 0, warmth: 50 });
    expect([isInHand(w, loved), isInHand(w, relative)]).toEqual([true, true]);
    endWedding(w, me, 'parted');
    expect([isInHand(w, loved), isInHand(w, relative)]).toEqual([true, true]);
  });
});

/** Somebody of the age of the player, whom they have just met. */
const bring = (w: World): Id => {
  const { id } = mkPerson(w, { birthDay: w.persons[w.playerId!]!.birthDay });
  w.player!.met[id] = w.day;
  return id;
};
