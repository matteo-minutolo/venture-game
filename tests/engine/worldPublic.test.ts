/** The public life of the others: contracts, prizes and criticism among the best known of those the world has made up, for things that have happened, so many a year; and what a face of the player's costs who has them (plan of layer 5, Task 10). */
import { describe, expect, it } from 'vitest';
import { addMonths, isMonthStart, ymd } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { facedBy, facesOf, faceWorth, signFace, stepFaces } from '../../src/engine/faces';
import { fameOf } from '../../src/engine/fame';
import { mayTrade } from '../../src/engine/inside';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { makeTie } from '../../src/engine/houseTies';
import { addNews } from '../../src/engine/news';
import { popularityOf, popularityStars } from '../../src/engine/publicLife';
import { deserialize, serialize } from '../../src/engine/save';
import { bestKnown, factsOfOthers, stepWorldPublicMonth } from '../../src/engine/worldPublic';
import { advanceDays } from '../../src/engine/tick';
import { OTHER_FACTS, PUBLIC_NEWS, WORLD } from '../../src/engine/types';
import type { Company, Id, News, World } from '../../src/engine/types';
import { newsView } from '../../src/engine/views';
import { addFamily, addHouses, mkEarning, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
/** Nobody known but who is made so here. */
function open(seed = 795): { w: World; me: Id } {
  const w = withPlayer('large', { world: smallWorld(seed, 0.05) }), rules = w.pack.params.publicLife;
  w.day = addMonths(w.day - ymd(w.day).d + 1, 12 - (ymd(w.day).m - 1));
  rules.reach = 'world';
  for (const one of Object.values(w.persons)) one.repPublic = 0;
  for (const kind of OTHER_FACTS) rules.others.facts[kind] = 1;
  // Whose year it is, is tried at the end.
  rules.others.every = { said: 1, prize: 1 };
  return { w, me: w.playerId! };
}
const star = (w: World, stars = 5): Id => { const { id } = mkPerson(w); w.persons[id]!.repPublic = stars / 5; return id; };
/** A large listed company they lead, for years. */
function led(w: World, ceoId: Id, change: Partial<Company> = {}, yearly = 400 * M): Company {
  const c = mkEarning(w, Math.round(yearly / 12), { sectorId: 'moda', ceoId, stage: 'mature', listed: true, ceoSinceDay: w.day - 3000, ...change });
  transfer(w, WORLD, c.id, Math.round(yearly / 3), 'seed');
  issueShares(w, c.id, mkPerson(w).id, 1_000);
  c.price = 100_00;
  for (const role of w.roles?.[ceoId] ?? []) if (role.companyId === c.id) role.sinceDay = w.day - 3000;
  return c;
}
const names = (personIds: Id[], familyIds: Id[] = [], companies: Id[] = []): World['identities'] =>
  ({ packId: 'x', title: 'x', companies: Object.fromEntries(companies.map((id) => [id, {}])), personIds, familyIds, drawnNames: {}, taken: { companies: [], people: [] } }) as unknown as World['identities'];
const about = (w: World) => w.news.filter(({ kind, concernsPlayer }) => (PUBLIC_NEWS as readonly string[]).includes(kind) && !concernsPlayer);
const setback = (w: World, c: Company, result: 'good' | 'bad' = 'bad') => addNews(w, { kind: 'setbackSettled', companyId: c.id, personId: null, data: { def: 'scioperoInVista', option: 0, result, by: 'ceo' } }, false);
const since = (w: World) => addMonths(w.day, -2);
const kinds = (w: World) => factsOfOthers(w, since(w)).map(({ kind }) => kind);

describe('of whom something is told', () => {
  it('the best known, the best first, and so many: nobody who is hardly known, under age, dead, nor the player or theirs', () => {
    const { w, me } = open(), [first, second] = [star(w, 5), star(w, 4)], little = star(w, 1.5);
    w.persons[me]!.repPublic = 1;
    const { son, daughter } = addFamily(w), dead = star(w);
    for (const id of [son, daughter]) w.persons[id]!.repPublic = 1;
    expect(bestKnown(w)).toContain(dead);
    w.persons[dead]!.deathDay = w.day;
    expect(bestKnown(w)).toEqual([first, second]);
    expect(popularityStars(popularityOf(w, little))).toBeLessThan(2);
    for (let i = 0; i < 30; i++) star(w, 3);
    expect(bestKnown(w)).toHaveLength(20);
  });

  it('nobody with a real name, nor with the surname of one', () => {
    const { w } = open(), [real, cousin, other] = [star(w), star(w), star(w)];
    [real, cousin, other].forEach((id, i) => (w.persons[id]!.familyId = i < 2 ? 5 : 6));
    w.identities = names([real], [w.persons[real]!.familyId]);
    expect(bestKnown(w)).toEqual([other]);
  });
});

describe('what may be said of them', () => {
  it('a company they led that has gone broke, a feud of their family, a setback that went badly in a listed company, sales that have begun to fall: each once, for it has just happened', () => {
    const { w } = open(), who = star(w), c = led(w, who), gone = led(w, who, { sectorId: 'media' });
    expect(kinds(w)).toEqual([]);
    setback(w, c, 'good');
    expect(kinds(w)).toEqual([]);
    setback(w, c);
    expect(factsOfOthers(w, since(w))).toEqual([{ kind: 'badChoice', day: w.day, whoId: who, companyId: c.id, name: c.name, def: 'scioperoInVista' }]);
    endCompany(w, gone.id, 'bankrupt');
    expect(kinds(w)).toContain('bankruptcy');
    w.day = addMonths(w.day, 3);
    expect(kinds(w)).toEqual([]);
    // A tenth less than the year before, from the last month alone.
    c.history = Array.from({ length: 30 }, (_, i) => ({ day: addMonths(w.day, i - 30), revenue: i < 21 ? 100 * M : 88 * M, profit: M, cash: 0, valuation: 0 }));
    expect(kinds(w)).toEqual([]);
    c.history.push(...Array.from({ length: 2 }, (_, i) => ({ day: addMonths(w.day, i - 1), revenue: 88 * M, profit: M, cash: 0, valuation: 0 })));
    expect(factsOfOthers(w, since(w))).toMatchObject([{ kind: 'fallingSales', whoId: who, companyId: c.id }]);
    c.history.push(...Array.from({ length: 2 }, (_, i) => ({ day: addMonths(w.day, i), revenue: 88 * M, profit: M, cash: 0, valuation: 0 })));
    expect(kinds(w)).toEqual([]);
    const { ally, foe, heads: [head] } = addHouses(w);
    w.persons[head]!.repPublic = 1;
    w.houseTies = [];
    makeTie(w, ally, foe, 'feud', 'slight');
    expect(factsOfOthers(w, since(w))).toMatchObject([{ kind: 'feud', whoId: head, companyId: null }]);
    // With the family of the player it is told to them, and not of the others.
    w.news = [];
    w.houseTies = [];
    makeTie(w, ally, w.dynasty!.familyId, 'feud', 'slight');
    expect(kinds(w)).toEqual([]);
  }, 60_000);

  it('nothing that not everybody may know, nor of a company of the player’s; and nothing with a real name beside it', () => {
    const { w, me } = open(), who = star(w), c = led(w, who);
    setback(w, c);
    const without = (change: (copy: World) => void) => { const copy = structuredClone(w); change(copy); return kinds(copy); };
    expect(without(() => {})).toEqual(['badChoice']);
    expect(without((copy) => (copy.companies[c.id]!.listed = false))).toEqual([]);
    expect(without((copy) => (copy.identities = names([], [], [c.id])))).toEqual([]);
    expect(without((copy) => (copy.identities = names([who])))).toEqual([]);
    expect(without((copy) => issueShares(copy, c.id, me, 100_000))).toEqual([]);
    // One that is no more has a real name for as long as it is remembered.
    const gone = led(w, who, { sectorId: 'media' });
    w.news = [];
    endCompany(w, gone.id, 'bankrupt');
    expect(without(() => {})).toEqual(['bankruptcy']);
    expect(without((copy) => (copy.identities = names([], [], [gone.id])))).toEqual([]);
    const { ally, foe, heads: [head] } = addHouses(w);
    w.persons[head]!.repPublic = 1;
    w.news = [];
    w.houseTies = [];
    makeTie(w, ally, foe, 'feud', 'slight');
    expect(without(() => {})).toEqual(['feud']);
    expect(without((copy) => (copy.identities = names([], [foe])))).toEqual([]);
  }, 60_000);
});

describe('what comes of it', () => {
  it('they are a little less known, and thought a little less of; it is told once, with what it was', () => {
    const { w, me } = open(), who = star(w), c = led(w, who), [known, fame] = [popularityOf(w, who), fameOf(w, who)];
    setback(w, c);
    stepWorldPublicMonth(w);
    const [entry] = about(w);
    expect(about(w)).toHaveLength(1);
    expect(entry).toMatchObject({ kind: 'publicTalk', personId: who, companyId: c.id, data: { fact: 'badChoice', def: 'scioperoInVista', name: c.name, who: `${w.persons[who]!.firstName} ${w.persons[who]!.lastName}` } });
    expect(popularityOf(w, who)).toBeCloseTo(known * 0.95);
    expect(fameOf(w, who)).toBeLessThan(fame);
    // Of a company of others nothing else changes: whoever reads it knows no more than the market.
    expect(c.effects ?? []).toEqual([]);
    expect(newsView(w, me, 0, 5, false, ['publicTalk']).rows[0]!.data).toMatchObject({ who: entry!.data.who });
    // Not again two months later.
    w.day = addMonths(w.day, 2);
    stepWorldPublicMonth(w);
    expect(about(w).filter(({ kind }) => kind === 'publicTalk')).toHaveLength(1);
  });

  it('a face of a company of the player’s: it loses customers for some months, and they are told; they may not trade its shares until its accounts are out, and may end the contract today', () => {
    const { w, me } = open(), who = star(w), c = led(w, who), mine = led(w, me, { sectorId: 'alimentare' }), other = led(w, mkPerson(w).id, { sectorId: 'turismo' });
    issueShares(w, mine.id, me, 100_000);
    signFace(w, mine.id, who, 100_00);
    signFace(w, other.id, who, 900_000_00);
    expect(mayTrade(w, me, mine)).toEqual({ ok: true });
    setback(w, c);
    stepWorldPublicMonth(w);
    const { scandalMonths } = w.pack.params.publicLife.faces, [effect] = mine.effects!;
    expect(effect!.growthM).toBeLessThan(0);
    expect(effect!.growthM).toBeGreaterThanOrEqual(-0.01);
    expect(effect!.until).toBe(addMonths(effect!.from, scandalMonths));
    const told = w.news.filter(({ kind, concernsPlayer }) => kind === 'publicTalk' && concernsPlayer);
    expect(about(w).filter(({ kind }) => kind === 'publicTalk')).toEqual([]);
    expect(told).toMatchObject([{ personId: who, companyId: mine.id, data: { fact: 'badChoice', company: c.name, face: 1 } }]);
    expect(mayTrade(w, me, mine)).toMatchObject({ ok: false, why: 'talk' });
    // Another pays them more than they are worth to it: it ends there, and of that nothing is said.
    expect(facedBy(w, who)).toEqual([mine]);
    expect(w.news.some(({ kind }) => kind === 'faceOver')).toBe(false);
  });

  it('nothing of a face, made up as they are, of a company of the player’s that has a real name: it would be told as what it does to that company', () => {
    const { w, me } = open(), who = star(w), c = led(w, who), mine = led(w, me, { sectorId: 'alimentare' });
    issueShares(w, mine.id, me, 100_000);
    signFace(w, mine.id, who, 100_00);
    w.identities = names([], [], [mine.id]);
    expect(bestKnown(w)).not.toContain(who);
    setback(w, c);
    stepWorldPublicMonth(w);
    expect(w.news.filter(({ kind }) => kind === 'publicTalk')).toEqual([]);
    expect(mine.effects ?? []).toEqual([]);
    // Once they are in its advertising no more, they are spoken of as anybody.
    mine.faces = [];
    expect(bestKnown(w)).toContain(who);
  });

  it('a contract between two others: for nearly what they are worth to it, and as long as both want it; that it is over is no news', () => {
    const { w } = open(), who = star(w), c = led(w, mkPerson(w).id), rules = w.pack.params.publicLife;
    rules.others.contracts = 1;
    for (let i = 0; i < 12 && facedBy(w, who).length === 0; i++) { w.day = addMonths(w.day, 1); stepWorldPublicMonth(w); }
    const [by] = facedBy(w, who), deal = facesOf(by!)[0]!;
    expect(by!.ceoId).not.toBe(who);
    expect([deal.renews, about(w).map(({ kind, companyId, personId }) => [kind, companyId, personId])]).toEqual([true, [['faceSigned', by!.id, who]]]);
    const free = structuredClone(w);
    free.companies[by!.id]!.faces = [];
    const worth = faceWorth(free, free.companies[by!.id]!, who);
    expect(deal.feeM).toBeLessThanOrEqual(worth);
    expect(deal.feeM).toBeGreaterThanOrEqual(0.79 * worth);
    expect(checkInvariants(w)).toEqual([]);
    // Nobody is asked twice, and nobody has two.
    for (let i = 0; i < 6; i++) { w.day = addMonths(w.day, 1); stepWorldPublicMonth(w); }
    expect(facedBy(w, who)).toHaveLength(1);
    w.persons[who]!.repPublic = 0;
    w.day = deal.until;
    stepFaces(w);
    expect(facedBy(w, who)).toEqual([]);
    expect(w.news.some(({ kind }) => kind === 'faceOver')).toBe(false);
    expect(c.id).toBeGreaterThan(0);
  });

  it('no contract with a company that they lead, that has a real name, or is led by somebody who has one', () => {
    const { w } = open(), who = star(w), c = led(w, mkPerson(w).id), rules = w.pack.params.publicLife;
    rules.others.contracts = 1;
    for (const id of w.companyIds) if (id !== c.id) w.companies[id]!.stage = 'idea';
    const signed = (change: (copy: World) => void): boolean => {
      const copy = structuredClone(w);
      change(copy);
      for (let i = 0; i < 12; i++) { copy.day = addMonths(copy.day, 1); stepWorldPublicMonth(copy); }
      return facedBy(copy, who).length > 0;
    };
    expect(signed(() => {})).toBe(true);
    expect(signed((copy) => (copy.companies[c.id]!.ceoId = who))).toBe(false);
    expect(signed((copy) => (copy.identities = names([], [], [c.id])))).toBe(false);
    expect(signed((copy) => (copy.identities = names([c.ceoId])))).toBe(false);
  });

  it('a prize again only in one of so many years, however well it goes', () => {
    const { w } = open(), who = star(w), c = led(w, who), { others } = w.pack.params.publicLife;
    Object.assign(others, { contracts: 0, every: { said: 1, prize: 4 } });
    for (let i = 0; i < 8 * 12; i++) {
      w.day = addMonths(w.day, 1);
      c.history = Array.from({ length: 24 }, (_, k) => ({ day: addMonths(w.day, k - 24), revenue: k < 12 ? 30 * M : 36 * M, profit: 3 * M, cash: 0, valuation: 0 }));
      stepWorldPublicMonth(w);
    }
    expect(about(w).filter(({ kind }) => kind === 'publicPrize')).toHaveLength(2);
  });

  it('a prize, once a year, to who leads a company that has grown', () => {
    const { w } = open(), who = star(w, 4), c = led(w, who), known = popularityOf(w, who);
    w.pack.params.publicLife.others.contracts = 0;
    c.history = Array.from({ length: 24 }, (_, i) => ({ day: addMonths(w.day, i - 24), revenue: i < 12 ? 30 * M : 36 * M, profit: 3 * M, cash: 0, valuation: 0 }));
    for (let i = 0; i < 12; i++) { w.day = addMonths(w.day, 1); stepWorldPublicMonth(w); }
    expect(about(w).filter(({ kind }) => kind === 'publicPrize')).toMatchObject([{ personId: who, companyId: c.id }]);
    expect(popularityOf(w, who)).toBeCloseTo(known + 0.02 * (1 - known));
  });

  it('nothing in a game begun before, nor where there is no public life', () => {
    for (const reach of ['none', 'player'] as const) {
      const { w } = open(), c = led(w, star(w));
      w.pack.params.publicLife.reach = reach;
      setback(w, c);
      const before = JSON.stringify(w);
      stepWorldPublicMonth(w);
      expect(JSON.stringify(w)).toBe(before);
    }
  });
});

it('in ten years of a world a third of which has a real name: six entries a year at most, never two in a month, each of who and of what is made up', () => {
  const w = withPlayer('large', { world: smallWorld(6, 0.3) }), told: News[] = [], seen = new Set<Id>();
  w.pack.params.publicLife.reach = 'world';
  const third = (ids: readonly Id[]) => ids.filter((id) => id % 3 === 0 && id !== w.playerId);
  const real = third(Object.keys(w.persons).map(Number));
  w.identities = { ...names(real, [], third(w.companyIds)), companies: Object.fromEntries(third(w.companyIds).map((id) => [id, { city: null, logo: null }])), drawnNames: Object.fromEntries(third(w.companyIds).map((id) => [id, w.companies[id]!.name])) } as World['identities'];
  for (let i = 0; i < 120; i++) {
    advanceDays(w, 31);
    for (const entry of about(w)) if (!seen.has(entry.id)) { seen.add(entry.id); told.push(entry); }
  }
  expect(told.length).toBeGreaterThan(12);
  expect(new Set(told.map(({ kind }) => kind)).size).toBeGreaterThanOrEqual(3);
  // Not of the same few people: a prize once in four years, and what may be said of anybody once in two.
  const { every } = w.pack.params.publicLife.others;
  for (const one of told) for (const other of told) {
    if (one === other || one.kind !== other.kind || one.personId !== other.personId) continue;
    const apart = Math.abs(ymd(one.day).y - ymd(other.day).y);
    if (one.kind === 'publicPrize') expect(apart).toBeGreaterThanOrEqual(every.prize);
    if (one.kind === 'publicTalk' && ![one, other].some(({ data }) => data.fact === 'feud' || data.fact === 'bankruptcy')) expect(apart % every.said).toBe(0);
  }
  for (const { day, personId, companyId, kind } of told) {
    expect(isMonthStart(day)).toBe(true);
    expect(told.filter((one) => one.day >= day && one.day < addMonths(day, 12)).length).toBeLessThanOrEqual(6);
    expect(told.filter((one) => one.day === day)).toHaveLength(1);
    expect(kind).not.toBe('faceOver');
    expect(personId! % 3 !== 0 && (companyId === null || companyId % 3 !== 0)).toBe(true);
  }
  expect(checkInvariants(w)).toEqual([]);
  // The names came to this world after it was made: what matters is that it opens again as it was saved.
  const saved = serialize(deserialize(serialize(w)));
  expect(serialize(deserialize(saved)) === saved).toBe(true);
}, 300_000);
