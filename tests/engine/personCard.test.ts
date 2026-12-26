/** The card of a person and the faces of many: put together from what everybody can see, and nothing kept for it. */
import { describe, expect, it } from 'vitest';
import { dayFromIso } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { postOf } from '../../src/engine/careers';
import { dropTombstone } from '../../src/engine/lifecycle';
import { transfer } from '../../src/engine/ledger';
import { lookOf } from '../../src/engine/looks';
import { rememberDeath } from '../../src/engine/memory';
import { addNews } from '../../src/engine/news';
import { commit, openRound } from '../../src/engine/rounds';
import { addRole } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { recordStory } from '../../src/engine/story';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, PastPost, Person, World } from '../../src/engine/types';
import { characterView, companyView, facesView, personView, rankingsView } from '../../src/engine/views';
import { MAX_FACES, MAX_LIFE } from '../../src/engine/views/person';
import { mkCompany, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

const cardOf = (w: World, id: Id, obs: Id = WORLD) => personView(w, obs, id)!;
/** The life in short: year, what, and of which company. */
const told = (w: World, id: Id, obs: Id = WORLD) =>
  cardOf(w, id, obs).life.map(({ year, kind, name, n }) => [year, kind, name ?? n].filter((x) => x !== undefined).join(' '));
const post = (c: Company, kind: PastPost['kind'], from: string, to: string): PastPost =>
  ({ ...postOf({ personId: 0, companyId: c.id, kind, area: kind === 'cLevel' ? 'finance' : null, sinceDay: dayFromIso(from) }, c, dayFromIso(to)), major: true });
/** Marked as bearing the names of real people, whoever they are. */
const asReal = (w: World, persons: Person[]) => {
  w.identities = { packId: 'prova', title: 'Prova', companies: {}, personIds: persons.map(({ id }) => id), familyIds: persons.map(({ familyId }) => familyId), drawnNames: {}, taken: { companies: [], people: [] } };
};
/** Kills somebody as the game does, for the record that is left of them. */
function bury(w: World, person: Person, day: string, posts: PastPost[] = []): void {
  person.deathDay = dayFromIso(day);
  rememberDeath(w, person.id, null, ['famous'], posts);
  delete w.persons[person.id];
  const family = w.families[person.familyId]!;
  family.memberIds = family.memberIds.filter((id) => id !== person.id);
}

describe('the faces', () => {
  it('are told with what they need to be drawn, of the living and of the dead, and of nobody else', () => {
    const w = mkWorld(4);
    const [one, other] = [mkPerson(w), mkPerson(w, { sex: 'm' })];
    bury(w, other, '2026-05-01');
    expect(facesView(w, [one.id, 9_999, other.id])).toEqual([
      [one.id, lookOf(w, one.id), 'f', one.birthDay, null], [other.id, lookOf(w, other.id), 'm', other.birthDay, dayFromIso('2026-05-01')],
    ]);
  });

  it('are never invented for who has the name of a real person', () => {
    const w = mkWorld(4);
    const [real, relative] = [mkPerson(w, { familyId: 5 }), mkPerson(w, { familyId: 5 })];
    asReal(w, [real]);
    expect(facesView(w, [real.id, relative.id]).map(([id, look]) => [id, look === null])).toEqual([[real.id, true], [relative.id, false]]);
  });

  it(`are at most ${MAX_FACES} at a time`, () => {
    const w = mkWorld(4);
    const ids = Array.from({ length: MAX_FACES + 5 }, () => mkPerson(w).id);
    expect(facesView(w, ids).map(([id]) => id)).toEqual(ids.slice(0, MAX_FACES));
  });
});

describe('the family on a card', () => {
  it('is of those with the same family, the living first, and of the dead who are remembered', () => {
    const w = mkWorld(4);
    const [me, zoe, adele, old] = ['Rita', 'Zoe', 'Adele', 'Ugo'].map((firstName) => mkPerson(w, { firstName, lastName: 'Sala', familyId: 5 })) as [Person, Person, Person, Person];
    mkPerson(w, { lastName: 'Sala', familyId: 6 });
    bury(w, old, '2026-05-01');
    expect(cardOf(w, me.id).family).toEqual({
      id: 5, name: 'Sala',
      relatives: [
        { id: adele.id, name: 'Adele Sala', tie: 'relative' }, { id: zoe.id, name: 'Zoe Sala', tie: 'relative' }, { id: old.id, name: 'Ugo Sala', tie: 'relative', isDead: true },
      ],
    });
    // The dead have theirs too.
    expect(cardOf(w, old.id).family.relatives.map(({ id }) => id)).toEqual([adele.id, me.id, zoe.id]);
  });

  it('is none for who has the name of a real person, and nobody has them for a relative', () => {
    const w = mkWorld(4);
    const [real, one, two] = ['Real', 'Uno', 'Due'].map((firstName) => mkPerson(w, { firstName, lastName: 'Sala', familyId: 5 })) as [Person, Person, Person];
    asReal(w, [real]);
    expect(cardOf(w, real.id).family).toEqual({ id: 5, name: 'Sala', relatives: [] });
    expect(cardOf(w, one.id).family.relatives.map(({ id }) => id)).toEqual([two.id]);
  });

  it('keeps its name when the family has nobody left alive', () => {
    const w = mkWorld(4);
    const old = mkPerson(w, { lastName: 'Sala', familyId: 5 });
    bury(w, old, '2026-05-01');
    delete w.families[5];
    expect(cardOf(w, old.id).family).toEqual({ id: 5, name: 'Sala', relatives: [] });
  });
});

describe('what a person owns and is worth', () => {
  const w = withPlayer('large', { world: smallWorld(5, 0.05) });
  advanceDays(w, 120);
  const player = w.playerId!;

  it('is on the page of the companies and in the league table, and never sharper on the card', () => {
    const pages = new Map(Object.keys(w.companies).map((id) => [Number(id), companyView(w, player, Number(id))!.holders]));
    let parts = 0;
    for (const id of Object.keys(w.persons).map(Number)) {
      const { owns } = cardOf(w, id, player);
      expect(owns.map(({ companyId, stake }) => [companyId, stake]).sort()).toEqual([...pages]
        .flatMap(([companyId, holders]) => holders.filter(({ holderId }) => holderId === id).map(({ stake }) => [companyId, stake])).sort());
      expect(owns.map(({ stake }) => stake as number)).toEqual(owns.map(({ stake }) => stake as number).sort((a, b) => b - a));
      parts += owns.length;
    }
    expect(parts).toBeGreaterThan(50);
    const { rows } = rankingsView(w, player, 'persons', 10_000);
    for (const { id, value, isPlayer } of rows) if (!isPlayer) expect(cardOf(w, id, player).wealth).toEqual(value);
  });

  it('is told to the player of themself as they know it, and to the others as to anybody', () => {
    expect(cardOf(w, player, player).wealth).toEqual(characterView(w, player)!.netWorth);
    expect(cardOf(w, player).wealth).toEqual(rankingsView(w, WORLD, 'persons', 10_000).rows.find(({ id }) => id === player)!.value);
  });

  it('is nothing for the dead, who have left it', () => {
    const small = mkWorld(4);
    const dead = mkPerson(small);
    bury(small, dead, '2026-05-01');
    expect(cardOf(small, dead.id)).toMatchObject({ owns: [], wealth: null });
  });

  it('does not fall when they put money in a round that is still open: nobody is told that they have', () => {
    const [before, after] = [false, true].map((isIn) => {
      const small = mkWorld(4);
      const [angel, founder] = [mkPerson(small), mkPerson(small)];
      transfer(small, WORLD, angel.id, 900_000_00, 'seed');
      const c = mkCompany(small, { ceoId: founder.id });
      issueShares(small, c.id, founder.id, 100_000);
      const round = openRound(small, c.id, 500_000_00);
      if (isIn) expect(commit(small, round.id, angel.id, 400_000_00)).toBe('ok');
      return [cardOf(small, angel.id), rankingsView(small, WORLD, 'persons', 10)];
    });
    expect(after).toEqual(before);
  });
});

describe('the life of a person', () => {
  it('tells the posts they came to and left, and once each', () => {
    const w = mkWorld(4);
    const person = mkPerson(w, { birthDay: dayFromIso('1960-03-01') });
    const [alfa, beta] = ['Alfa', 'Beta'].map((name) => mkCompany(w, { name })) as [Company, Company];
    w.careers[person.id] = [
      post(alfa, 'cLevel', '1990-02-01', '1999-05-01'), post(alfa, 'ceo', '1999-05-01', '2010-06-01'), post(beta, 'director', '2005-01-10', '2012-01-10'),
      // Who chaired the board since they sat there came to it once.
      post(alfa, 'director', '2010-06-01', '2020-01-01'), post(alfa, 'chair', '2010-06-01', '2019-01-01'),
    ];
    addRole(w, { personId: person.id, companyId: beta.id, kind: 'chair', area: null, sinceDay: dayFromIso('2021-04-01') });
    expect(told(w, person.id)).toEqual([
      '1960 born', '1990 exec Alfa', '1999 ceo Alfa', '2005 director Beta', '2010 chair Alfa', '2012 left Beta', '2020 left Alfa', '2021 chair Beta',
    ]);
  });

  it('tells which company they brought to the market, and which failed under them', () => {
    const w = mkWorld(4);
    const person = mkPerson(w);
    const [alfa, beta] = ['Alfa', 'Beta'].map((name) => mkCompany(w, { name })) as [Company, Company];
    addRole(w, { personId: person.id, companyId: alfa.id, kind: 'ceo', area: null, sinceDay: dayFromIso('2015-01-01') });
    const today = w.day;
    for (const iso of ['2010-01-01', '2020-01-01']) {
      w.day = dayFromIso(iso);
      recordStory(w, alfa.id, 'ipo');
    }
    w.day = today;
    w.careers[person.id] = [post(beta, 'ceo', '2001-01-01', '2004-01-01')];
    delete w.companies[beta.id];
    w.tombstones[beta.id] = { id: beta.id, name: 'Beta', sectorId: beta.sectorId, foundedDay: 0, endedDay: dayFromIso('2004-01-01'), fate: 'bankrupt' };
    expect(told(w, person.id)).toEqual(['1985 born', '2001 ceo Beta', '2004 bankrupt Beta', '2015 ceo Alfa', '2020 listed Alfa']);
    // Ten years later nothing is left of it but the name: it has no page to go to.
    dropTombstone(w, beta.id);
    expect(cardOf(w, person.id).life.filter(({ name }) => name === 'Beta')).toEqual([
      { year: 2001, kind: 'ceo', companyId: null, name: 'Beta' }, { year: 2004, kind: 'left', companyId: null, name: 'Beta' },
    ]);
  });

  it('tells of who led a small company what its page tells', () => {
    const w = mkWorld(4);
    const [first, second] = [mkPerson(w), mkPerson(w)];
    const c = mkCompany(w, { name: 'Alfa', ceoId: second.id });
    for (const [iso, { id }] of [['2028-01-01', first], ['2031-01-01', second]] as const) {
      w.day = dayFromIso(iso);
      recordStory(w, c.id, 'ceo', { ref: id });
    }
    expect(told(w, first.id)).toEqual(['1985 born', '2028 ceo Alfa', '2031 left Alfa']);
  });

  it('ends with the dead, who have left nothing', () => {
    const w = mkWorld(4);
    const old = mkPerson(w, { birthDay: dayFromIso('1950-03-01') });
    const alfa = mkCompany(w, { name: 'Alfa' });
    bury(w, old, '2026-05-01', [post(alfa, 'ceo', '1990-02-01', '2026-05-01')]);
    expect(told(w, old.id)).toEqual(['1950 born', '1990 ceo Alfa', '2026 died 76']);
  });

  it('says who founded a company as long as its page says it, and of the others what they bought and sold is told to nobody', () => {
    const w = withPlayer('large');
    const founder = mkPerson(w);
    const c = mkCompany(w, { name: 'Alfa', ceoId: founder.id, foundedDay: w.day });
    issueShares(w, c.id, founder.id, 1_000);
    expect(companyView(w, WORLD, c.id)!.founders).toEqual([{ id: founder.id, name: cardOf(w, founder.id).name }]);
    expect(told(w, founder.id)).toContain('2027 founded Alfa');
    w.day += 400;
    const heir = mkPerson(w);
    transferShares(w, c.id, founder.id, heir.id, 1_000);
    expect(companyView(w, WORLD, c.id)!.founders).toEqual([]);
    for (const { id } of [founder, heir]) expect(cardOf(w, id).life.map(({ kind }) => kind)).not.toEqual(expect.arrayContaining([expect.stringMatching(/founded|bought|sold/)]));
  });

  it('tells the player, and nobody else, what they bought and sold and how their fame grew', () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    const [alfa, beta, gamma] = ['Alfa', 'Beta', 'Gamma'].map((name) => mkCompany(w, { name })) as [Company, Company, Company];
    for (const c of [alfa, beta, gamma]) issueShares(w, c.id, mkPerson(w).id, 1_000);
    const on = (iso: string, c: Company, data: Record<string, number | string>, kind: 'playerTrade' | 'playerAllotment' = 'playerTrade') => {
      w.day = dayFromIso(iso);
      addNews(w, { kind, companyId: c.id, personId: player, data });
    };
    on('2028-01-05', alfa, { side: 'buy', shares: 10, pricePerShare: 1 });
    on('2029-01-05', alfa, { side: 'buy', shares: 10, pricePerShare: 1 });
    on('2029-02-05', gamma, { shares: 0, paid: 0 }, 'playerAllotment');
    on('2029-03-05', beta, { shares: 5, paid: 5 }, 'playerAllotment');
    on('2030-01-05', alfa, { side: 'sell', shares: 10, pricePerShare: 1 });
    on('2031-01-05', alfa, { side: 'sell', shares: 10, pricePerShare: 1 });
    on('2031-01-06', beta, { side: 'sell', shares: 1, pricePerShare: 1 });
    issueShares(w, beta.id, player, 4);
    w.player!.careerHistory = ([['2027-01-01', 0.1], ['2028-01-01', 0.3], ['2029-01-01', 0.32], ['2030-01-01', 0.2], ['2031-01-01', 0.6]] as const)
      .map(([iso, fame]) => ({ day: dayFromIso(iso), personId: player, fame, abilities: [] }));
    const mine = told(w, player, player);
    // Of Beta they still have some; a request that got nothing is no purchase; fame that goes down and up again is told once.
    expect(mine.filter((line) => /bought|sold/.test(line))).toEqual(['2028 bought Alfa', '2029 bought Beta', '2031 sold Alfa']);
    expect(mine.filter((line) => /fame/.test(line)).length).toBeGreaterThan(0);
    expect(new Set(mine.filter((line) => /fame/.test(line)).map((line) => line.split(' ')[2])).size).toBe(mine.filter((line) => /fame/.test(line)).length);
    expect(told(w, player).join()).not.toMatch(/bought|sold|fame/);
  });

  it(`is at most ${MAX_LIFE} facts, the most important ones, in their order`, () => {
    const w = withPlayer('large');
    const player = w.playerId!;
    const led = mkCompany(w, { name: 'Guidata' });
    w.careers[player] = [post(led, 'ceo', '2027-01-01', '2027-02-01')];
    for (let i = 0; i < 60; i++) {
      const c = mkCompany(w, { name: `Alfa ${i}` });
      w.day += 40;
      addNews(w, { kind: 'playerTrade', companyId: c.id, personId: player, data: { side: 'buy', shares: 1, pricePerShare: 1 } });
    }
    const { life } = cardOf(w, player, player);
    expect(life).toHaveLength(MAX_LIFE);
    expect(life.slice(0, 3).map(({ kind }) => kind)).toEqual(['born', 'ceo', 'left']);
    expect(life.at(-1)!.name).toBe('Alfa 59');
    expect(life.map(({ year }) => year)).toEqual(life.map(({ year }) => year).sort((a, b) => a - b));
  });

  it('is only a birth for somebody of whom nothing is known, and nothing for nobody', () => {
    const w = mkWorld(4);
    expect(cardOf(w, mkPerson(w).id).life).toEqual([{ year: 1985, kind: 'born', companyId: null, name: null }]);
    expect(personView(w, WORLD, 9_999)).toBeNull();
  });
});

it('leaves the world and its save as they were, whoever is looked at', () => {
  const w = withPlayer('large', { world: smallWorld(5, 0.05) });
  advanceDays(w, 400);
  const before = serialize(w);
  const ids = [...Object.keys(w.persons), ...Object.keys(w.past)].map(Number);
  const cards = ids.map((id) => personView(w, w.playerId!, id));
  facesView(w, ids);
  expect(serialize(w)).toEqual(before);
  const again = deserialize(before);
  expect(ids.map((id) => personView(again, again.playerId!, id))).toEqual(cards);
}, 60_000);
