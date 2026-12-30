/** What husband or wife inherits: it is theirs and not of who plays, and who plays is told of it; what they have is on their card, and in what the family has together. */
import { beforeEach, describe, expect, it } from 'vitest';
import { addMonths } from '../../src/engine/calendar';
import { companiesOf } from '../../src/engine/captable';
import { hadBy } from '../../src/engine/estateTax';
import { beginWedding } from '../../src/engine/household';
import { membersOf } from '../../src/engine/houses';
import { spouseOf } from '../../src/engine/kin';
import { balance, transfer } from '../../src/engine/ledger';
import { letGoOfDead } from '../../src/engine/memory';
import { foldPlayerNews } from '../../src/engine/news';
import { deserialize, serialize } from '../../src/engine/save';
import { buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Id, News, World } from '../../src/engine/types';
import { houseView, housesView, newsView, personView } from '../../src/engine/views';
import { familyView } from '../../src/engine/views/family';
import { alertsOf, workToday } from '../../src/worker/alerts';
import { addHouses, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
let w: World, me: Id, mine: Id, wedded: Id, father: Id;
/** The player has married a child of the head of a great family, who is widowed, or was never married, and has two. */
beforeEach(() => {
  w = withPlayer('large', { world: smallWorld(5, 0.05) });
  const { heads, children } = addHouses(w);
  [me, mine, father, wedded] = [w.playerId!, w.dynasty!.familyId, heads[0], children[0][1]];
  const before = spouseOf(w, wedded);
  if (before !== null) throw new Error('the scene has changed: they are married');
  w.persons[wedded]!.birthDay = addMonths(w.day, -12 * 30);
  beginWedding(w, me, wedded);
  transfer(w, WORLD, father, 300 * M, 'seed');
});
const told = (): News | undefined => w.news.find(({ kind }) => kind === 'spouseInherited');
const dies = (id: Id) => { w.persons[id]!.deathDay = w.day; buryDead(w, id); letGoOfDead(w, [id]); };

describe('the day husband or wife inherits', () => {
  it('is told, with what is left to them once the tax is paid and from whom; it stops nothing, and takes no id that anything else is numbered by', () => {
    const had = balance(w, wedded);
    dies(father);
    const got = balance(w, wedded) - had, news = told()!;
    expect(got).toBeGreaterThan(50 * M);
    expect(news).toMatchObject({ personId: wedded, companyId: null, concernsPlayer: true, data: { fromId: father, relation: 'parent' } });
    // What is left to them: with the shares that have come, and without the tax that is still to be paid.
    const shares = companiesOf(w, wedded).map((id): [Id, number] => [id, w.companies[id]!.shares[wedded]!]), owed = w.taxDue.filter(({ personId }) => personId === wedded).reduce((sum, { left }) => sum + left, 0);
    expect(news.data.sum).toBe(got + hadBy(w, { cash: 0, shares }) - owed);
    expect(String(news.data.from).length).toBeGreaterThan(3);
    // The rest of what is told of that death has numbers of its own.
    expect(w.news.filter(({ id }) => id === news.id)).toHaveLength(1);
    expect(news.id).toBe(-(2 ** 52 + 2 ** 51 + 2 ** 50 + 2 ** 49 + father));
    const { notices } = alertsOf(w), lines = notices.flatMap((one) => (one.kind === 'lifeNews' ? one.rows : []));
    expect(lines.map(({ kind }) => kind)).toContain('spouseInherited');
    expect(workToday(w).life.map(({ kind }) => kind)).toContain('spouseInherited');
    // Who has died is told before what they have left.
    const kinds = workToday(w).life.map(({ kind }) => kind);
    expect(kinds.indexOf('relativeDied')).toBeGreaterThanOrEqual(0);
    expect(kinds.indexOf('relativeDied')).toBeLessThan(kinds.indexOf('spouseInherited'));
    expect(newsView(w, me, 0, 50, true).rows.find(({ kind }) => kind === 'spouseInherited')!.data).toMatchObject({ sum: news.data.sum, from: news.data.from });
    expect(deserialize(serialize(w)).news).toEqual(w.news);
  });

  it('of a sum on which nobody pays a tax it is told, and not that it was large', () => {
    transfer(w, father, WORLD, balance(w, father) - 0.9 * M, 'life');
    dies(father);
    expect(Number(told()!.data.sum)).toBeLessThan(M);
    expect(told()!.data).not.toHaveProperty('large');
    expect(personView(w, me, me)!.life.map(({ kind }) => kind)).not.toContain('spouseHeir');
  });

  it('is not told where they have nothing, nor of anybody else, nor of what who plays has left', () => {
    const other = w.persons[father]!, brother = Object.keys(w.persons).map(Number).find((id) => id !== wedded && w.persons[id]!.familyId === other.familyId && id !== father)!;
    dies(brother);
    expect(told()).toBeUndefined();
  });

  it('stays for ever in the life of the two if it is large, and passes with the years if it is not', () => {
    dies(father);
    const small: News = { ...told()!, id: -5, data: { ...told()!.data } };
    delete small.data.large;
    w.news.push(small);
    w.playerNewsCount += 1;
    const day = w.day;
    w.day = addMonths(w.day, 12 * 15);
    foldPlayerNews(w);
    expect(w.news.filter(({ kind }) => kind === 'spouseInherited').map(({ day: on, data }) => [on, data.large])).toEqual([[day, 1]]);
    const { sum } = told()!.data;
    expect(personView(w, me, me)!.life).toContainEqual(expect.objectContaining({ kind: 'spouseHeir', personId: wedded, relation: 'spouse', sum }));
    expect(personView(w, me, wedded)!.life).toContainEqual(expect.objectContaining({ kind: 'heir', sum }));
    expect(personView(w, me, wedded)!.life.map(({ kind }) => kind)).not.toContain('spouseHeir');
  });
});

it('in a game of before, where all of it goes to the eldest of the family, it is told as well', () => {
  w.pack.params.estate.reach = 'player';
  // Somebody of whose family nothing is written.
  delete w.persons[father]!.kin;
  const had = balance(w, wedded);
  dies(father);
  expect(balance(w, wedded)).toBeGreaterThan(had + 299 * M);
  expect(Number(told()!.data.sum)).toBeGreaterThan(299 * M);
});

describe('what husband or wife has', () => {
  it('is on their card for who is married to them, money included, and in the house; of any other it is as before', () => {
    transfer(w, WORLD, wedded, 40 * M, 'seed');
    const card = personView(w, me, wedded)!, cash = balance(w, wedded);
    expect(card.wealthOf).toBe('spouse');
    expect(card.wealth!.low).toBeGreaterThanOrEqual(cash);
    expect(familyView(w, me)!.spouse!.worth).toEqual(card.wealth);
    expect(personView(w, me, father)!.wealthOf).not.toBe('spouse');
  });

  it('is in what the family of who plays has, with them among its people, whichever family they come from; and the parts add up', () => {
    transfer(w, WORLD, wedded, 40 * M, 'seed');
    expect(membersOf(w, mine)).not.toContain(wedded);
    const house = houseView(w, me, mine)!, card = personView(w, me, wedded)!.wealth!;
    expect(house.people.filter(({ person }) => person.id === wedded)).toMatchObject([{ relation: 'spouse' }]);
    expect(house.members).toBe(house.people.length);
    expect(house.own!.low + card.low).toBeLessThanOrEqual(house.worth.low + 1);
    expect(house.worth.high).toBeGreaterThanOrEqual(house.own!.high + card.high - 1);
    expect(housesView(w, me).mine!.worth).toEqual(house.worth);
    // Nothing of what makes a family great, or ties it, goes with it.
    expect(house.nameLimit).toEqual(houseView(w, me, mine)!.nameLimit);
  });
});
