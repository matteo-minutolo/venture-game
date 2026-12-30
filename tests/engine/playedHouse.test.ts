/** The family of who is played, which is a great one only once it deserves it by the measure of the others: before, it has a name, ties and marriages all the same, and is in no list. */
import { describe, expect, it } from 'vitest';
import { blocOf } from '../../src/engine/blocs';
import { transferShares, holdersOf } from '../../src/engine/captable';
import { greatDayOf } from '../../src/engine/greatDays';
import { followHead, foundHouses, houseName, isGreat, isOfWeight, membersOf, stepHousesMonth } from '../../src/engine/houses';
import { endTie, joinByWedding, makeTie, tieBetween, weddingTieOf } from '../../src/engine/houseTies';
import { addMonths, isoFromDay } from '../../src/engine/calendar';
import { meet } from '../../src/engine/careers';
import { separationTerms, weddingTerms } from '../../src/engine/marriage';
import { applyCommand } from '../../src/engine/player';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { foldPlayerNews } from '../../src/engine/news';
import { bumpPrestige } from '../../src/engine/prestige';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { syncBoard } from '../../src/engine/board';
import { greatDayViews, houseView, housesView, overviewView, personView } from '../../src/engine/views';
import { partnersView } from '../../src/engine/views/family';
import { alertsOf, workToday } from '../../src/worker/alerts';
import { addHouses, smallWorld, withPlayer } from './helpers';

const scene = () => {
  const w = withPlayer('large', { world: smallWorld(5, 0.05) }), houses = addHouses(w);
  return { w, me: w.playerId!, mine: w.dynasty!.familyId, ...houses };
};
/** So much of a listed company that nobody else leads a family by, taken from who has it. */
function give(w: World, to: Id, part: number, but: readonly Id[]): Id {
  const c = w.companyIds.map((id) => w.companies[id]!).find((one) => one.listed && !but.includes(one.id))!;
  let missing = Math.ceil(part * c.sharesOutstanding);
  for (const { holderId, shares } of holdersOf(w, c.id)) {
    const n = Math.min(shares, missing);
    if (holderId !== to && n > 0) transferShares(w, c.id, holderId, to, n);
    if (holderId !== to) missing -= n;
  }
  syncBoard(w, c);
  return c.id;
}
/** The first of the next month so many times, and of that alone what is looked at then. */
function months(w: World, n: number, then: () => void = () => {}): void {
  for (let i = 0; i < n; i++) {
    w.day += 32;
    w.day -= new Date(w.day * 86_400_000).getUTCDate() - 1;
    stepHousesMonth(w);
    then();
  }
}
const told = (w: World, kind: string) => w.news.filter((n) => n.kind === kind && n.data.ours === 1);

it('the first page knows where theirs is, in a game with great families alone', () => {
  const { w, me, mine } = scene();
  expect(overviewView(w, me).houseId).toBe(mine);
  w.pack.params.houses.reach = 'player';
  expect(overviewView(w, me).houseId).toBeUndefined();
});

it('of a feud that is too fresh it is said from when peace may be offered', () => {
  const { w, me, mine, foe } = scene(), tie = tieBetween(w, mine, foe)!;
  expect(houseView(w, me, foe)!.may.peace).toMatchObject({ block: 'feudFresh', fromIso: isoFromDay(addMonths(tie.since, w.pack.params.houses.ties.restMonths)) });
  tie.since = addMonths(w.day, -60);
  expect(houseView(w, me, foe)!.may.peace!.fromIso).toBeUndefined();
});

describe('the doors to the others', () => {
  it('if neither of the two that are named opens on somebody to marry, the cheapest that does is there too', () => {
    const { w, me, mine, ally, foe } = scene();
    for (const id of [ally, foe]) endTie(w, tieBetween(w, mine, id)!, 'time');
    const begin = () => houseView(w, me, mine)!.begin!, namedIn = ({ nearest, grown }: ReturnType<typeof begin>) => [nearest, grown].flatMap((door) => (door === undefined ? [] : [door]));
    const named = namedIn(begin());
    // While one of the two does it is said there, and nothing more is needed.
    expect(named.some(({ hasFree }) => hasFree === true)).toBe(true);
    expect(begin().free).toBeUndefined();
    for (const { familyId } of named) for (const id of membersOf(w, familyId)) if (w.persons[id]!.wed === undefined) w.persons[id]!.birthDay = addMonths(w.day, -12 * 10);
    const now = begin();
    expect(namedIn(now).map(({ hasFree }) => hasFree)).not.toContain(true);
    expect(now.free).toMatchObject({ hasFree: true });
    expect(named.map(({ familyId }) => familyId)).not.toContain(now.free!.familyId);
    expect(now.free!.cost).toBeGreaterThanOrEqual(now.nearest!.cost);
    // Who is married looks for nobody.
    w.persons[me]!.wed = { to: w.houses[ally]!.headId, day: w.day };
    expect(begin().free).toBeUndefined();
  }, 60_000);
});

describe('the family of who is played', () => {
  it('is no great one on the first day, whatever it has: on the page it is apart, with what it takes', () => {
    const { w, me, mine, ally, foe } = scene();
    expect([isGreat(w, mine), isGreat(w, ally)]).toEqual([false, true]);
    const { rows, total, mine: own } = housesView(w, me);
    expect(own).toMatchObject({ familyId: mine, isGreat: false, isMine: true });
    expect(rows.map(({ familyId }) => familyId)).not.toContain(mine);
    expect(total).toBe(Object.keys(w.houses).length - 1);
    const { rise: { votes, weight, richest, stars } } = w.pack.params.houses;
    expect(houseView(w, me, mine)!.rise).toEqual({ votes, weight, richest, stars, counts: false, known: expect.any(Boolean) as boolean, fame: expect.any(Number) as number, lost: false, nearest: expect.any(Object) as object });
    expect(houseView(w, me, ally)!.rise).toBeUndefined();
    // Ties, and what a wedding would make, are there as if it were.
    expect([tieBetween(w, mine, ally)!.kind, tieBetween(w, mine, foe)!.kind]).toEqual(['alliance', 'feud']);
  }, 60_000);

  it('becomes one the month in which it counts for more than anybody in an established company and is rich, or known: once it is told in large, and time stops; and falls as the others do', () => {
    const { w, me, mine, companyIds } = scene();
    w.pack.params.houses.rise.richest = 1;
    transfer(w, me, WORLD, balance(w, me), 'life');
    w.persons[me]!.repIndustry = 0.1;
    const id = give(w, me, 0.4, companyIds);
    months(w, 1);
    // It counts, and is neither rich nor known.
    expect(isGreat(w, mine)).toBe(false);
    expect(houseView(w, me, mine)!.rise).toMatchObject({ counts: true, known: false });
    w.persons[me]!.repIndustry = 0.55;
    // Where there is public life, and they show themself, more people know them for it.
    w.pack.params.publicLife.reach = 'world';
    w.player!.publicLife.presence = 'normal';
    w.persons[me]!.repPublic = 0;
    months(w, 1);
    expect(isGreat(w, mine)).toBe(true);
    expect(w.persons[me]!.repPublic).toBeCloseTo(w.pack.params.publicLife.known.happens.greatHouse, 4);
    expect(told(w, 'houseRose').map(({ data }) => [data.why, data.first])).toEqual([['name', 1]]);
    expect(greatDayOf(w.news.at(-1)!)).toBe('greatHouse');
    expect(workToday(w).great.days).toEqual([expect.objectContaining({ kind: 'greatHouse', house: { familyId: mine, name: w.families[mine]!.name }, why: 'name', relation: 'self' })]);
    expect(greatDayViews(w, me)[0]!.kind).toBe('greatHouse');
    // It stays in the life of who was played, and so in the book of the family, once the log is folded too.
    const later = structuredClone(w);
    later.day = addMonths(w.day, 12 * 50);
    foldPlayerNews(later);
    for (const world of [w, later]) expect(personView(world, me, me)!.life).toContainEqual(expect.objectContaining({ kind: 'greatHouse', name: w.families[mine]!.name }));
    const since = w.houses[mine]!.great!.since;
    expect(housesView(w, me).rows.find(({ isMine }) => isMine)).toMatchObject({ isGreat: true });
    expect(deserialize(serialize(w)).houses[mine]).toEqual(w.houses[mine]);
    // With nothing any more it is one still for as many years as the others.
    const c = w.companies[id]!;
    const buyer = w.companies[companyIds[0]]!.ceoId;
    transferShares(w, id, me, buyer, c.shares[me]!);
    syncBoard(w, c);
    Object.assign(w.houses[mine]!, { prestige: 0 });
    w.persons[me]!.repIndustry = 0.1;
    let years = 0;
    months(w, 12 * (w.pack.params.houses.fall.years + 2), () => { if (isGreat(w, mine)) years += 1 / 12; });
    expect(years).toBeGreaterThan(w.pack.params.houses.fall.years - 0.1);
    expect(w.houses[mine]).toMatchObject({ great: { since, until: expect.any(Number) as number } });
    expect(w.houses[mine]!.fadingSince).toBeUndefined();
    expect(told(w, 'houseFell')).toHaveLength(1);
    expect(houseView(w, me, mine)!.rise!.lost).toBe(true);
    expect(problemsInSave(w).filter((line) => line.startsWith('houses.'))).toEqual([]);
    // It may be one again: it is told, and time does not stop for it twice.
    transferShares(w, id, buyer, me, Math.ceil(0.4 * c.sharesOutstanding));
    w.persons[me]!.repIndustry = 0.55;
    months(w, 1);
    expect(isGreat(w, mine)).toBe(true);
    expect(told(w, 'houseRose').map(({ data }) => data.first)).toEqual([1, undefined]);
    expect(workToday(w).great.days).toEqual([]);
    expect(workToday(w).life.map(({ kind }) => kind)).toEqual(['houseRose']);
    expect(checkInvariants(w).filter((line) => line.includes('house'))).toEqual([]);
  }, 60_000);

  it('is held up by its part of a grown company alone: with that, however little it weighs, and however many are richer or better known; without it, it begins to fade at once, whatever its stars and its wealth (R288, R291)', () => {
    const { w, me, mine, companyIds } = scene(), { rise } = w.pack.params.houses;
    w.persons[me]!.repIndustry = 1;
    const id = give(w, me, 0.4, companyIds), c = w.companies[id]!;
    months(w, 1);
    expect(isGreat(w, mine)).toBe(true);
    w.persons[me]!.repIndustry = 0;
    Object.assign(rise, { richest: 1 });
    Object.assign(w.houses[mine]!, { prestige: 0 });
    c.marketShare = 0;
    months(w, 12);
    expect(w.houses[mine]).not.toHaveProperty('fadingSince');
    expect(houseView(w, me, mine)!.led).toEqual([expect.not.objectContaining({ isLight: true })]);
    // The best known there is, with the best name, and the richest: but no company of theirs has grown.
    const part = c.shares[me]!, buyer = w.companies[companyIds[0]]!.ceoId;
    w.persons[me]!.repIndustry = 1;
    Object.assign(rise, { richest: 1000 });
    Object.assign(w.houses[mine]!, { prestige: 1 });
    transfer(w, WORLD, me, 9e14, 'seed');
    transferShares(w, id, me, buyer, part);
    months(w, 12);
    expect(w.houses[mine]).toHaveProperty('fadingSince');
    expect(houseView(w, me, mine)!).toMatchObject({ isFading: true });
    transferShares(w, id, buyer, me, part);
    months(w, 12);
    expect(w.houses[mine]).not.toHaveProperty('fadingSince');
  }, 60_000);

  it('is not made great by a grown company that weighs nothing, though everybody knows them: nor is any other (R288)', () => {
    const { w, me, mine, companyIds } = scene(), { rise: { weight } } = w.pack.params.houses;
    w.persons[me]!.repIndustry = 1;
    const c = w.companies[give(w, me, 0.4, companyIds)]!;
    c.marketShare = weight * 0.99;
    months(w, 12);
    expect(isGreat(w, mine)).toBe(false);
    expect(houseView(w, me, mine)!.rise).toMatchObject({ weight, counts: false, known: true });
    expect(houseView(w, me, mine)!.led).toEqual([expect.objectContaining({ id: c.id, isLight: true })]);
    // Where it could be done today, and what it takes: a fifth, or as much as who has the most there.
    const { nearest } = houseView(w, me, mine)!.rise!, there = w.companies[nearest!.company.id]!, others = Object.entries(blocOf(w, there)).filter(([id]) => ![PUBLIC, me].includes(Number(id))).map(([, n]) => n / there.sharesOutstanding);
    expect(isOfWeight(w, there)).toBe(true);
    expect(nearest!.part).toBeCloseTo(Math.max(0.2, ...others));
    expect(nearest!.part).toBeLessThan(0.5);
    c.marketShare = weight;
    months(w, 1);
    expect(isGreat(w, mine)).toBe(true);
  }, 60_000);

  it('goes on being what it was with who comes after, and is never one in a game begun before the great families', () => {
    const { w, me, mine, companyIds } = scene();
    w.persons[me]!.repIndustry = 0.9;
    give(w, me, 0.4, companyIds);
    w.pack.params.houses.reach = 'player';
    months(w, 3);
    expect([isGreat(w, mine), houseView(w, me, mine)!.rise, houseView(w, me, mine)!.begin]).toEqual([false, undefined, undefined]);
    // Nor is anything said there of what no page shows.
    const before = w.news.length;
    bumpPrestige(w, mine, 0.9);
    expect(w.news.length).toBe(before);
    w.pack.params.houses.reach = 'world';
    bumpPrestige(w, mine, -0.9);
    expect(w.news.at(-1)!.kind).toBe('prestigeChanged');
    followHead(w, me);
    expect(w.houses[mine]).toBeDefined();
  }, 60_000);

  it('is refused in a save if it says what cannot be', () => {
    const { w, mine, ally } = scene();
    for (const great of [{ since: w.day + 1 }, { since: w.day - 5, until: w.day - 6 }, 7]) {
      const other = structuredClone(w);
      Object.assign(other.houses[mine]!, { great });
      expect(problemsInSave(other), JSON.stringify(great)).not.toEqual([]);
    }
    Object.assign(w.houses[ally]!, { great: { since: w.day - 5 } });
    expect(checkInvariants(w)).not.toEqual([]);
  }, 60_000);
});

describe('what a wedding does between two families', () => {
  it('is said by the same terms by which it is done, and so is what parting does', () => {
    const { w, me, mine, ally, foe, children: [[son], [daughter]] } = scene();
    const { allianceYears, feudYears } = w.pack.params.houses.ties;
    expect(weddingTieOf(w, son)).toMatchObject({ familyId: ally, tie: 'alliance', isFull: false, allianceYears, feudYears });
    expect(weddingTieOf(w, daughter)).toMatchObject({ familyId: foe, tie: 'feud', isFull: false });
    expect(weddingTieOf(w, w.talent[0]!)).toBeNull();
    // Whoever has married into one brings none.
    expect(weddingTieOf(w, w.persons[w.houses[ally]!.headId]!.wed!.to)).toBeNull();
    const peace = houseView(w, me, foe)!.may.peace!.cost;
    expect(weddingTieOf(w, daughter)!.peace).toBe(peace);
    endTie(w, tieBetween(w, mine, foe)!, 'peace');
    w.pack.params.houses.ties.mostOurs = 1;
    expect(weddingTieOf(w, daughter)).toMatchObject({ tie: null, isFull: true });
    w.pack.params.houses.ties.mostOurs = 4;
    expect(weddingTieOf(w, daughter)).toMatchObject({ tie: null, isFull: false });
    joinByWedding(w, me, daughter);
    expect(tieBetween(w, mine, foe)!.kind).toBe('alliance');
  }, 60_000);

  it('is on the card of the day, and in no notice besides; and of a separation that the player chose nothing is told again', () => {
    const { w, me, ally, mine, children: [[son]] } = scene();
    w.houseTies = [];
    w.day += 1;
    meet(w, son);
    w.player!.courtship = { withId: son, since: addMonths(w.day, -40), warmth: 95, lately: [] };
    expect(applyCommand(w, { c: 'marry', cost: weddingTerms(w)!.cost })).toEqual({ ok: true });
    expect(tieBetween(w, mine, ally)!.kind).toBe('alliance');
    expect(greatDayViews(w, me)[0]).toMatchObject({ kind: 'myWedding', house: { familyId: ally }, allianceYears: w.pack.params.houses.ties.allianceYears });
    expect(workToday(w).life.map(({ kind }) => kind)).toEqual([]);
    const { settlement, cash, shares } = separationTerms(w)!;
    w.day += 40;
    expect(applyCommand(w, { c: 'separate', settlement, cash, shares: shares.map(({ companyId }) => companyId) })).toEqual({ ok: true });
    expect(tieBetween(w, mine, ally)!.kind).toBe('feud');
    expect(workToday(w).life.map(({ kind }) => kind)).not.toContain('feudBegun');
  }, 60_000);

  it('is said of who is met, where they are of one', () => {
    const { w, me } = scene(), { offers } = partnersView(w, me, 'friends', null);
    for (const { id, house } of offers) expect(house ?? null, String(id)).toEqual(id === null || weddingTieOf(w, id) === null ? null : expect.objectContaining(weddingTieOf(w, id)!));
  }, 60_000);
});

describe('the way to a family', () => {
  it('is a part of a company in which they have one: those anybody may buy, for what it costs; and once one has it, since when and until when', () => {
    const { w, me, mine, foe, companyIds } = scene(), { partnersPart, partnersYears } = w.pack.params.houses.ties;
    expect(houseView(w, me, foe)!.way).toBeUndefined();
    endTie(w, tieBetween(w, mine, foe)!, 'peace');
    const { way, past } = houseView(w, me, foe)!, c = w.companies[companyIds[1]]!;
    expect(way).toMatchObject({ part: partnersPart, years: partnersYears, partner: null });
    expect(way!.companies).toContainEqual({ id: c.id, name: c.name, cost: Math.round(partnersPart * c.sharesOutstanding * c.price!), isListed: true });
    expect(past).toMatchObject({ kind: 'feud', how: 'peace' });
    const head = w.houses[foe]!.headId;
    transferShares(w, c.id, head, me, Math.ceil(partnersPart * c.sharesOutstanding));
    expect(houseView(w, me, foe)!.way).toMatchObject({ companies: [], partner: { id: c.id, name: c.name } });
    // And from that day their people are among those one may meet.
    makeTie(w, mine, foe, 'alliance', 'asked');
    expect(houseView(w, me, foe)!.past).toBeUndefined();
  }, 60_000);
});

describe('two families of one surname', () => {
  it('are not both great on the first day; later one is told from the other by who leads it, and that of who is played by its surname alone', () => {
    const { w, mine, ally, foe } = scene();
    expect([houseName(w, ally), houseName(w, foe)]).toEqual([w.families[ally]!.name, w.families[foe]!.name]);
    w.families[foe]!.name = w.families[ally]!.name;
    w.families[mine]!.name = w.families[ally]!.name;
    const names = [ally, foe].map((id) => `${w.families[id]!.name} di ${w.persons[w.houses[id]!.headId]!.firstName}`);
    expect([ally, foe, mine].map((id) => houseName(w, id))).toEqual([...names, w.families[mine]!.name]);
    const first = smallWorld(9, 0.2);
    first.houses = {};
    // All of one surname: only one of them can be a great family from the first day.
    for (const key in first.families) first.families[key]!.name = 'Salvadori';
    foundHouses(first);
    expect(Object.keys(first.houses)).toHaveLength(1);
    expect(alertsOf(first).notices).toEqual([]);
  }, 60_000);
});
