/** How well everybody is known by who is no entrepreneur: whom, and why; what it brings to companies that sell to the public, and to fame; and the profile of who is played, with who follows it. */
import { beforeAll, describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths, quarterStart, ymd } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { fameSalesM, fameStars } from '../../src/engine/fame';
import { growthParts } from '../../src/engine/financials';
import { livingCostM } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { executeIpo } from '../../src/engine/listed';
import { partnersFor, weddingTerms } from '../../src/engine/marriage';
import { addPlayer, applyCommand } from '../../src/engine/player';
import { beginPopularity, followersAt, popularityGoal, popularityOf, popularityStars, publicAttention, publicEvent, publicSalesM, stepPublicMonth, stepPublicYear } from '../../src/engine/publicLife';
import { attentionOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { passOn } from '../../src/engine/succession';
import { appointCeo } from '../../src/engine/team';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, Presence, World } from '../../src/engine/types';
import { upgradeLoaded } from '../../src/engine/upgrade';
import { newsView, publicLifeView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { addHouses, mkEarning, mkPerson, smallWorld, withPlayer, withoutPublicLife } from './helpers';
import { playOn } from './playOn';

const M = 1_000_000_00;
/** A small world with public life, as the pack will have it one day; or as a game begun before it will. */
const open = (reach: 'world' | 'player' = 'world', seed = 798) => {
  const w = withPlayer('large', { world: smallWorld(seed, 0.05) });
  w.day += 1;
  w.pack.params.publicLife.reach = reach;
  return { w, me: w.playerId!, rules: w.pack.params.publicLife };
};
const packOf = (reach: 'none' | 'world') => {
  const raw = structuredClone(rawFittizioIt) as unknown as { params: { publicLife: { reach: string } } };
  raw.params.publicLife.reach = reach;
  return loadDataPack(raw);
};
const sound = (w: World) => { expect(checkInvariants(w)).toEqual([]); expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w)); };
/** Somebody who leads a grown company that sells so much a year. */
const leader = (w: World, sectorId: string, yearly: number, ceoId = mkPerson(w).id): Company => mkEarning(w, Math.round(yearly / 12), { sectorId, ceoId, stage: 'mature' });
const show = (w: World, presence: Presence, popularity = w.persons[w.playerId!]!.repPublic) => {
  w.player!.publicLife.presence = presence;
  w.persons[w.playerId!]!.repPublic = popularity;
};
const months = (w: World, n: number) => { for (let i = 0; i < n; i++) stepPublicMonth(w); };
const years = (w: World, n: number) => { for (let i = 0; i < n; i++) { w.day += 365; stepPublicYear(w); } };

describe('how well somebody is known', () => {
  it('comes of the largest company they lead or chair, more if it sells to the public; of being famous, among the richest, and of a great family; of nobody else', () => {
    const { w } = open(), goal = (id: Id) => popularityGoal(w).get(id) ?? 0;
    const [food, more, steel, chaired] = [leader(w, 'alimentare', 2_000 * M), leader(w, 'alimentare', 20_000 * M), leader(w, 'industria', 2_000 * M), leader(w, 'alimentare', 2_000 * M)];
    chaired.board = { size: 3, seats: [], chairId: mkPerson(w).id, investorRights: [] } as unknown as Company['board'];
    const [plain, known] = [mkPerson(w).id, mkPerson(w).id];
    w.persons[known]!.repIndustry = 1;
    expect(goal(plain)).toBe(0);
    expect(goal(more.ceoId)).toBeGreaterThan(goal(food.ceoId) + 0.1);
    expect(goal(food.ceoId)).toBeGreaterThan(goal(steel.ceoId) + 0.1);
    expect(goal(chaired.board!.chairId!)).toBeGreaterThan(0.1);
    expect(goal(chaired.board!.chairId!)).toBeLessThan(goal(chaired.ceoId));
    expect(goal(known)).toBeGreaterThan(0.1);
    // The second of two companies adds nothing.
    const before = goal(food.ceoId);
    leader(w, 'moda', 100 * M, food.ceoId);
    expect(goal(food.ceoId)).toBe(before);
    // Wealth, by the place it gives among all.
    transfer(w, WORLD, plain, 900_000 * M, 'seed');
    expect(goal(plain)).toBeGreaterThan(0.2);
    const { ally, heads: [head], children: [[pia, small]] } = addHouses(w);
    const named = goal(head);
    // Nobody under age is anything for the public, whatever their name.
    expect([goal(small), goal(pia) > 0.1]).toEqual([0, true]);
    w.houses[ally]!.prestige = 0;
    expect(named).toBeGreaterThan(goal(head));
    expect([...popularityGoal(w).values()].every((x) => x > 0 && x <= 1)).toBe(true);
  });

  it('of who has a real name, only of the post and the company', () => {
    const { w } = open(), c = leader(w, 'alimentare', 2_000 * M), other = leader(w, 'alimentare', 2_000 * M), goal = (id: Id) => popularityGoal(w).get(id) ?? 0;
    for (const id of [c.ceoId, other.ceoId]) { w.persons[id]!.repIndustry = 1; transfer(w, WORLD, id, 900_000 * M, 'seed'); }
    const rich = mkPerson(w).id;
    transfer(w, WORLD, rich, 900_000 * M, 'seed');
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [c.ceoId, rich], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
    expect(goal(c.ceoId)).toBeGreaterThan(0.1);
    expect(goal(c.ceoId)).toBeLessThan(goal(other.ceoId) - 0.1);
    expect(goal(rich)).toBe(0);
  });

  it('is there as a world begins, and goes a part of the way each year; who is nothing any more is forgotten, and leaves nothing behind in the save', () => {
    const { w, rules } = open(), c = leader(w, 'moda', 5_000 * M), id = c.ceoId;
    beginPopularity(w);
    const at = popularityOf(w, id);
    expect(at).toBeCloseTo(popularityGoal(w).get(id)!, 4);
    appointCeo(w, c, mkPerson(w).id, 'resigned');
    years(w, 1);
    expect(popularityOf(w, id)).toBeCloseTo(at * (1 - rules.pace.popularityY), 3);
    expect(popularityOf(w, c.ceoId)).toBeGreaterThan(0);
    // Nor is what it had brought them among entrepreneurs there any more.
    w.persons[id]!.repIndustry = 0.4;
    for (let i = 0; i < 30; i++) { years(w, 1); w.persons[id]!.repIndustry = 0.4; }
    expect(popularityOf(w, id)).toBe(0);
    expect(Object.values(w.persons).every(({ repPublic }) => String(repPublic).length <= 6)).toBe(true);
    // It is only years that have gone by here, and no days.
    expect(checkInvariants(w).filter((one) => one.includes('popularity'))).toEqual([]);
  });

  it('changes nothing of how a world is made: it is the same, but for how well everybody is known', () => {
    const made = (['none', 'world'] as const).map((reach) => {
      const w = createWorld(packOf(reach), { seed: 5, scale: 0.2 }), known = Object.values(w.persons).filter(({ repPublic }) => repPublic > 0).length;
      for (const person of Object.values(w.persons)) person.repPublic = 0;
      w.pack.params.publicLife.reach = 'none';
      return { known, bytes: serialize(w) };
    });
    expect([made[0]!.known, made[1]!.known > 20, made[0]!.bytes === made[1]!.bytes]).toEqual([0, true, true]);
  }, 120_000);

  describe('in a world as it is played', () => {
    let w: World;
    beforeAll(() => {
      w = createWorld(packOf('world'), { seed: 1, scale: 1 });
    }, 120_000);
    it('the best known are few on the first day', () => {
      const stars = Object.values(w.persons).map(({ repPublic }) => popularityStars(repPublic)), least = (n: number) => stars.filter((one) => one >= n).length;
      expect([least(5) <= 10, least(4) >= 5, least(4) <= 80, least(1) >= 100, least(1) <= 1_500], `${least(5)} ${least(4)} ${least(3)} ${least(1)}`).toEqual([true, true, true, true, true]);
    });
  });
});

describe('what it brings', () => {
  const lift = (w: World, c: Company) => growthParts(w, c).fame - fameSalesM(w, w.persons[c.ceoId]!.repIndustry) + fameSalesM(w, w.pack.params.fame.centre);

  it('customers, to who sells to the public: more than somebody nobody knows would, and hardly anything elsewhere', () => {
    const { w } = open(), [food, steel] = ['alimentare', 'industria'].map((sector) => leader(w, sector, 50 * M)) as [Company, Company];
    const at = (c: Company, popularity: number) => { w.persons[c.ceoId]!.repPublic = popularity; return lift(w, c); };
    expect(at(food, 0.8) - at(food, 0)).toBeGreaterThan(0.004);
    expect(at(food, 0)).toBeLessThan(0);
    expect(at(steel, 0.8) - at(steel, 0)).toBeLessThan((at(food, 0.8) - at(food, 0)) / 10);
    // The chair counts too, as with fame.
    food.board = { size: 3, seats: [], chairId: mkPerson(w).id, investorRights: [] } as unknown as Company['board'];
    const alone = at(food, 0);
    w.persons[food.board!.chairId!]!.repPublic = 0.8;
    expect(at(food, 0)).toBeGreaterThan(alone);
  });

  it('nothing for being the head of a large company: only for being better known than it makes them', () => {
    const { w } = open(), c = leader(w, 'moda', 2_000 * M), other = leader(w, 'moda', 20_000 * M);
    for (const one of [c, other]) w.persons[one.ceoId]!.repPublic = popularityGoal(w).get(one.ceoId)!;
    for (const one of [c, other]) expect(publicSalesM(w, one)).toBeLessThanOrEqual(0);
    w.persons[c.ceoId]!.repPublic += 0.2;
    expect(publicSalesM(w, c)).toBeGreaterThan(0);
  });

  it('never more than fame does at its most, the two of them together', () => {
    const { w } = open(), c = leader(w, 'media', 50 * M), most = fameSalesM(w, 1);
    for (const fame of [0, 0.5, 0.9, 1]) {
      Object.assign(w.persons[c.ceoId]!, { repIndustry: fame, repPublic: 1 });
      expect(fameSalesM(w, fame) + publicSalesM(w, c)).toBeLessThanOrEqual(most + 1e-12);
    }
    Object.assign(w.persons[c.ceoId]!, { repIndustry: 1, repPublic: 1 });
    expect(publicSalesM(w, c)).toBeLessThanOrEqual(1e-12);
  });

  it('some fame among entrepreneurs, slowly: never the fifth star, and none is lost by it', () => {
    const { w, rules } = open(), c = leader(w, 'moda', 100_000 * M), person = w.persons[c.ceoId]!;
    Object.assign(person, { repPublic: 1, repIndustry: 0.25 });
    years(w, 1);
    expect(person.repIndustry - 0.25).toBeCloseTo(rules.fame.upY * (rules.fame.upTo - 0.25), 3);
    for (let i = 0; i < 200; i++) { person.repPublic = 1; stepPublicYear(w); }
    expect(fameStars(person.repIndustry)).toBe(4);
    Object.assign(person, { repPublic: 0.2, repIndustry: 0.9 });
    years(w, 1);
    expect(person.repIndustry).toBe(0.9);
  });
});

describe('the profile of who is played', () => {
  it('is changed twice a year at most; who sees to it may change any day; and the one of before is kept for a while', () => {
    const { w, me } = open(), set = (presence: Presence, care: 'self' | 'paid' = 'self') => applyCommand(w, { c: 'setProfile', presence, care });
    expect(set('reserved')).toEqual({ ok: false, error: 'alreadySo' });
    expect(set('loud' as Presence)).toEqual({ ok: false, error: 'notAllowed' });
    expect(set('bold')).toEqual({ ok: true });
    expect(w.player!.publicLife).toMatchObject({ presence: 'bold', since: w.day, before: { presence: 'reserved', until: addMonths(w.day, 6) } });
    expect(set('normal')).toEqual({ ok: false, error: 'presenceFresh' });
    expect(set('bold', 'paid')).toEqual({ ok: true });
    expect(publicLifeView(w, me)!.changesIso).not.toBeNull();
    sound(w);
    w.day = addMonths(w.day, 6);
    expect(publicLifeView(w, me)!.changesIso).toBeNull();
    expect(set('reserved')).toEqual({ ok: true });
  });

  it('takes attention, or money and a quarter of it', () => {
    const { w, me, rules } = open(), before = attentionOf(w, me), cost = livingCostM(w);
    show(w, 'bold', 0.6);
    expect(attentionOf(w, me) - before).toBe(rules.presence.bold.attention);
    expect(livingCostM(w)).toBe(cost);
    w.player!.publicLife.care = 'paid';
    expect(attentionOf(w, me) - before).toBe(Math.round(rules.care.attention * rules.presence.bold.attention));
    expect(livingCostM(w) - cost).toBe(rules.care.costM[3]);
    expect(publicLifeView(w, me)!.choices.find(({ presence }) => presence === 'bold')).toMatchObject({ attention: rules.presence.bold.attention, attentionPaid: publicAttention(w, me), costM: rules.care.costM[3] });
    show(w, 'reserved');
    expect([attentionOf(w, me), livingCostM(w), publicAttention(w, mkPerson(w).id)]).toEqual([before, cost, 0]);
    const spent = w.cash[me]!;
    show(w, 'normal');
    const day = ymd(w.day).d;
    advanceDays(w, 32 - day);
    expect(spent - w.cash[me]!).toBeGreaterThanOrEqual(rules.care.costM[3]);
  });

  it('gathers who follows it, month by month, up to what somebody so popular has; more by character; and loses them slowly', () => {
    const { w, rules } = open();
    w.persons[w.playerId!]!.traits = [];
    show(w, 'bold', 0.6);
    const { publicLife } = w.player!, all = followersAt(rules, 0.6);
    months(w, 12);
    expect(publicLife.followers / all).toBeCloseTo(rules.pace.growY, 2);
    months(w, 400);
    expect(publicLife.followers).toBe(all);
    // Half of them for who shows themself less, and more for who is a charmer.
    show(w, 'normal');
    months(w, 12);
    expect((all - publicLife.followers) / (all / 2)).toBeCloseTo(rules.pace.fadeY, 2);
    w.persons[w.playerId!]!.traits = ['carismatico'];
    months(w, 2_000);
    expect(publicLife.followers).toBe(Math.round(0.5 * 1.3 * all));
    show(w, 'reserved');
    months(w, 2_000);
    expect(publicLife.followers).toBe(0);
  });

  it('makes them a little more known than what they do, and so does what happens to them: each time less, and it is forgotten', () => {
    const { w, me, rules } = open();
    w.persons[me]!.traits = [];
    const goal = () => popularityGoal(w).get(me) ?? 0, alone = goal();
    show(w, 'bold');
    // The less, the better known they are already: all of it for who begins from nothing.
    expect(goal()).toBeCloseTo(1 - (1 - alone) * (1 - rules.known.shown.bold * (1 - alone)), 6);
    expect([alone > 0, goal() - alone < rules.known.shown.bold * (1 - alone)]).toEqual([true, true]);
    show(w, 'bold', 0.2);
    publicEvent(w, 'listing');
    const once = popularityOf(w, me) - 0.2;
    publicEvent(w, 'listing');
    expect([once > 0, popularityOf(w, me) - 0.2 - once < once]).toEqual([true, true]);
    years(w, 40);
    expect(popularityOf(w, me)).toBeCloseTo(goal(), 2);
    // Of who is private nothing is said.
    show(w, 'reserved', 0.2);
    publicEvent(w, 'wedding');
    expect(popularityOf(w, me)).toBe(0.2);
  });

  it('what happens to them is a company of theirs that is listed, and their wedding; and nothing of it to who is private', () => {
    for (const presence of ['normal', 'reserved'] as const) {
      const { w, me, rules } = open(), c = leader(w, 'moda', 50 * M, me);
      issueShares(w, c.id, me, 1_000);
      transfer(w, WORLD, c.id, 10 * M, 'seed');
      show(w, presence, 0.2);
      executeIpo(w, c.id);
      const listed = popularityOf(w, me);
      expect(listed).toBeCloseTo(presence === 'normal' ? 0.2 + 0.8 * rules.known.happens.listing : 0.2, 4);
      const offer = partnersFor(w, 'town', null).find(({ id }) => id === null)!;
      expect(applyCommand(w, { c: 'meetSomebody', place: 'town', quarter: quarterStart(w.day), sex: null, index: offer.index, cost: offer.cost })).toEqual({ ok: true });
      Object.assign(w.player!.courtship!, { since: addMonths(w.day, -20), warmth: 95 });
      expect(applyCommand(w, { c: 'marry', cost: weddingTerms(w)!.cost })).toEqual({ ok: true });
      expect(popularityOf(w, me) > listed).toBe(presence === 'normal');
    }
  });

  it('a listing makes them as much better known as they have had the time to bring the company there', () => {
    const after = (days: number) => {
      const { w, me } = open(), c = leader(w, 'moda', 50 * M, me);
      Object.assign(c, { foundedDay: w.day - 2_000, ceoSinceDay: w.day - days });
      issueShares(w, c.id, me, 1_000);
      transfer(w, WORLD, c.id, 10 * M, 'seed');
      show(w, 'normal', 0.2);
      executeIpo(w, c.id);
      return popularityOf(w, me) - 0.2;
    };
    const whole = after(365);
    expect(whole).toBeGreaterThan(0.01);
    expect([after(0), after(73)]).toEqual([expect.closeTo(0, 8), expect.closeTo(0.2 * whole, 8)]);
  });

  it('they begin as known as what they come from makes them; and in a game begun before, everybody does on the day it is opened', () => {
    const w = createWorld(packOf('world'), { seed: 5, scale: 0.05 });
    const { start } = w.pack.params.houses.prestige;
    for (const from of Object.keys(start) as (keyof typeof start)[]) start[from] = 0.8;
    const me = addPlayer(w, { firstName: 'Ada', lastName: 'Prova', sex: 'f', age: 30, start: 'medium' });
    expect(popularityOf(w, me)).toBeCloseTo(popularityGoal(w).get(me)!, 4);
    expect(popularityOf(w, me)).toBeGreaterThan(0.3);
    const old = withoutPublicLife(open('player').w, 'player');
    expect(Object.values(old.persons).some(({ repPublic }) => repPublic > 0)).toBe(false);
    upgradeLoaded(old, 17);
    expect(Object.values(old.persons).some(({ repPublic }) => repPublic > 0)).toBe(false);
    upgradeLoaded(old, 16);
    expect(Object.values(old.persons).filter(({ repPublic }) => repPublic > 0).length).toBeGreaterThan(5);
  });

  it('is told when it makes a star more or less, and has a point for each year; how much they are believed goes back to what it was', () => {
    const { w, me, rules } = open();
    show(w, 'bold', 0.7);
    w.player!.publicLife.credit = 0.2;
    const c = leader(w, 'moda', 100_000 * M, me);
    w.persons[me]!.repIndustry = 1;
    stepPublicYear(w);
    expect(newsView(w, me, 0, 1, true, ['popularityChanged']).rows[0]!.data).toMatchObject({ way: 'up' });
    expect(w.player!.publicLife.years).toEqual([{ day: w.day, personId: me, popularity: popularityOf(w, me), followers: w.player!.publicLife.followers }]);
    expect(w.player!.publicLife.credit).toBeCloseTo(0.2 + rules.credit.backY * (rules.credit.start - 0.2), 6);
    expect(c.ceoId).toBe(me);
    sound(w);
  });

  it('a third of who follows them goes to the heir, who begins private; nothing to who is under age', () => {
    for (const isGrown of [true, false]) {
      const { w, me } = open(), heir = bearChild(w, [me], w.day - (isGrown ? 30 : 12) * 366);
      if (isGrown) setExtra(w.persons[heir]!, 'upbringing', undefined);
      show(w, 'bold', 0.8);
      w.player!.publicLife.followers = 300_000;
      passOn(w, heir, 'chosen');
      expect(w.player!.publicLife).toMatchObject({ presence: 'reserved', followers: isGrown ? 99_000 : 0 });
    }
  });
});

describe('who stays private', () => {
  /** All of a game but what others are known for, and how that was year by year. */
  const played = (reach: 'none' | 'player', presence: Presence | null) => {
    const start = withPlayer('large', { world: smallWorld(799, 0.1) });
    withoutPublicLife(start, reach);
    if (presence !== null) start.player!.publicLife.presence = presence;
    const { w } = playOn({ deserialize, serialize, advanceDays, applyCommand }, serialize(start), 1_200, 97);
    const known = Object.values(w.persons).filter(({ repPublic }) => repPublic > 0).length;
    for (const person of Object.values(w.persons)) person.repPublic = 0;
    Object.assign(w.player!.publicLife, { years: [], presence: 'reserved' });
    w.pack.params.publicLife.reach = 'none';
    return { bytes: serialize(w), known };
  };

  it('in a game begun before plays the very same one, though the others have a popularity; and it is no more the same for who shows themself', () => {
    const none = played('none', null), reserved = played('player', 'reserved'), bold = played('player', 'bold');
    expect(none.known).toBe(0);
    expect(reserved.known).toBeGreaterThan(5);
    expect(reserved.bytes === none.bytes).toBe(true);
    expect(bold.bytes === none.bytes).toBe(false);
  }, 240_000);

  it('brings nothing to a company of theirs, and loses nothing; and of the others nothing moves in a game begun before', () => {
    const { w, me } = open(), mine = leader(w, 'moda', 50 * M, me);
    show(w, 'reserved', 0.9);
    expect(publicSalesM(w, mine)).toBe(0);
    show(w, 'normal', 0);
    expect(publicSalesM(w, mine)).toBe(0);
    show(w, 'normal', 0.9);
    const shown = publicSalesM(w, mine);
    expect(shown).toBeGreaterThan(0);
    const old = open('player'), theirs = leader(old.w, 'moda', 50 * M), ours = leader(old.w, 'moda', 50 * M, old.me);
    old.w.persons[theirs.ceoId]!.repPublic = 0.9;
    show(old.w, 'normal', 0.9);
    expect([publicSalesM(old.w, theirs), publicSalesM(old.w, ours)]).toEqual([0, shown]);
    const fame = old.w.persons[theirs.ceoId]!.repIndustry;
    years(old.w, 1);
    expect(old.w.persons[theirs.ceoId]!.repIndustry).toBe(fame);
  });
});
