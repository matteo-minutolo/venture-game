/** The card of a person and the faces of many: put together from what everybody can see, and nothing kept for it. */
import { describe, expect, it } from 'vitest';
import { dayFromIso } from '../../src/engine/calendar';
import { setTie } from '../../src/engine/bonds';
import { resignChair, setChair } from '../../src/engine/board';
import { issueShares, transferShares } from '../../src/engine/captable';
import { postOf } from '../../src/engine/careers';
import { dropTombstone, endCompany } from '../../src/engine/lifecycle';
import { transfer } from '../../src/engine/ledger';
import { lookOf } from '../../src/engine/looks';
import { rememberDeath, TABLE_LENGTH } from '../../src/engine/memory';
import { addNews, foldPlayerNews } from '../../src/engine/news';
import { applyCommand } from '../../src/engine/player';
import { commit, openRound } from '../../src/engine/rounds';
import { addRole } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { recordStory } from '../../src/engine/story';
import { hireExec } from '../../src/engine/team';
import { gainTrait } from '../../src/engine/traits';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, NewsKind, PastPost, Person, World } from '../../src/engine/types';
import { characterView, companyView, facesView, personView, rankingsView } from '../../src/engine/views';
import { MAX_FACES } from '../../src/engine/views/person';
import { mkBoard, mkCompany, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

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
        { id: adele.id, name: 'Adele Sala', sex: 'f', tie: 'relative' }, { id: zoe.id, name: 'Zoe Sala', sex: 'f', tie: 'relative' }, { id: old.id, name: 'Ugo Sala', sex: 'f', tie: 'relative', isDead: true },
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
  });

  it('is what the league table says for who is in it, and of the others only what their shares are worth', () => {
    const shown = new Map(rankingsView(w, player, 'persons', TABLE_LENGTH).rows.map((row) => [row.id, row.value]));
    let [some, none] = [0, 0];
    for (const id of Object.keys(w.persons).map(Number)) {
      if (id === player) continue;
      const { wealth, wealthOf, owns } = cardOf(w, id, player);
      if (shown.has(id)) expect([wealth, wealthOf]).toEqual([shown.get(id), 'all']);
      else if (owns.length === 0) expect(wealth).toBeNull();
      else {
        expect(wealthOf).toBe('shares');
        const [low, high] = (['low', 'high'] as const).map((end) => owns.reduce((sum, { companyId, stake }) => sum + (stake as number) * companyView(w, WORLD, companyId)!.row!.valuation[end], 0));
        expect(wealth!.low / low!).toBeCloseTo(1, 0);
        expect(wealth!.high / high!).toBeCloseTo(1, 0);
      }
      if (!shown.has(id)) [some, none] = [some + Number(wealth !== null), none + Number(wealth === null)];
    }
    expect(Math.min(shown.size, some, none)).toBeGreaterThan(10);
  });

  it('gives away neither the cash of who is not in the league table nor what they are paid', () => {
    const [plain, other] = [false, true].map((isRicher) => {
      const two = withPlayer('large', { world: smallWorld(5, 0.05) });
      advanceDays(two, 30);
      const shown = new Set(rankingsView(two, two.playerId!, 'persons', TABLE_LENGTH).rows.map(({ id }) => id));
      const hidden = Object.keys(two.persons).map(Number).filter((id) => id !== two.playerId && !shown.has(id));
      // So little that nobody of them comes into the table.
      if (isRicher) for (const id of hidden) transfer(two, WORLD, id, 100_00, 'seed');
      // What a private company pays is for its shareholders.
      if (isRicher) for (const { listed, execs } of Object.values(two.companies)) if (!listed) for (const exec of Object.values(execs)) if (exec !== null) exec.salaryM *= 2;
      return hidden.map((id) => cardOf(two, id, two.playerId!));
    });
    expect(plain!.length).toBeGreaterThan(200);
    expect(other).toEqual(plain);
  }, 30_000);

  it('is told to the player of themself as they know it, and to the others as to anybody', () => {
    expect(cardOf(w, player, player).wealth).toEqual(characterView(w, player)!.netWorth);
    expect(cardOf(w, player).wealth).toEqual(rankingsView(w, WORLD, 'persons', TABLE_LENGTH).rows.find(({ id }) => id === player)!.value);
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
  /** What the log writes of the player on that day. */
  const on = (w: World, iso: string, kind: NewsKind, c: Company, data: Record<string, number | string> = {}, personId: Id | null = null) => {
    w.day = dayFromIso(iso);
    addNews(w, { kind, companyId: c.id, personId, data }, true);
  };

  it('tells how they came to lead a company, or to its executives, and left it; their seats are among the posts', () => {
    const w = mkWorld(4);
    const person = mkPerson(w, { birthDay: dayFromIso('1960-03-01') });
    const [alfa, beta] = ['Alfa', 'Beta'].map((name) => mkCompany(w, { name, stage: 'mature' })) as [Company, Company];
    w.careers[person.id] = [
      post(alfa, 'cLevel', '1990-02-01', '1999-05-01'), post(alfa, 'ceo', '1999-05-01', '2010-06-01'), post(beta, 'director', '2005-01-10', '2012-01-10'),
      // The day of the election is not written down: it would be told as the day they took their seat.
      post(alfa, 'director', '2010-06-01', '2020-01-01'), post(alfa, 'chair', '2010-06-01', '2019-01-01'),
    ];
    addRole(w, { personId: person.id, companyId: beta.id, kind: 'cLevel', area: 'finance', sinceDay: dayFromIso('2021-04-01') });
    expect(told(w, person.id)).toEqual(['1960 born', '1990 exec Alfa', '1999 ceo Alfa', '2010 left Alfa', '2021 exec Beta']);
  });

  it('leaves out what would be told no more once it is over: whatever happens in a small company, of which nothing is noted', () => {
    const w = mkWorld(4);
    const person = mkPerson(w);
    const small = mkCompany(w, { name: 'Alfa', ceoId: person.id, foundedDay: w.day });
    issueShares(w, small.id, person.id, 1_000);
    recordStory(w, small.id, 'ceo', { ref: person.id });
    recordStory(w, small.id, 'ipo');
    expect(companyView(w, WORLD, small.id)!.founders).toHaveLength(1);
    expect(told(w, person.id)).toEqual(['1985 born']);
    small.stage = 'mature';
    expect(told(w, person.id)).toEqual(['1985 born', '2027 founded Alfa', '2027 ceo Alfa']);
  });

  it('tells who founded a company, as long as they live and after, whoever has its shares and whatever becomes of it', () => {
    const w = mkWorld(4);
    const [one, other] = [mkPerson(w), mkPerson(w)];
    const c = mkCompany(w, { name: 'Alfa', stage: 'mature', foundedDay: w.day });
    for (const { id } of [one, other]) issueShares(w, c.id, id, 1_000);
    const all = ['1985 born', '2027 founded Alfa'];
    for (const { id } of [one, other]) expect(told(w, id)).toEqual(all);
    w.day += 800;
    transferShares(w, c.id, one.id, other.id, 1_000);
    expect(told(w, one.id)).toEqual(all);
    endCompany(w, c.id, 'liquidated');
    for (const { id } of [one, other]) expect(told(w, id)).toEqual(all);
    other.deathDay = w.day;
    rememberDeath(w, other.id, null, ['famous']);
    delete w.persons[other.id];
    expect(told(w, other.id)).toEqual([...all, '2029 died 44']);
  });

  it('tells who led a company to the market, and that somebody led one for the first time, though not which', () => {
    const w = mkWorld(4);
    const person = mkPerson(w);
    const c = mkCompany(w, { name: 'Alfa', stage: 'mature' });
    person.deeds = [['led', dayFromIso('2010-04-01')], ['listed', dayFromIso('2015-04-01'), c.id]];
    expect(told(w, person.id)).toEqual(['1985 born', '2010 led', '2015 listed Alfa']);
    expect(cardOf(w, person.id).life[1]).toEqual({ year: 2010, kind: 'led', companyId: null, name: null });
    // Nobody is told of the others what is kept of the player alone.
    person.deeds = [['hired', dayFromIso('2010-04-01'), c.id, 'Alfa'], ['soldOut', dayFromIso('2015-04-01'), c.id]];
    expect(told(w, person.id)).toEqual(['1985 born']);
  });

  it('tells since when somebody chairs a board, the year they were elected, and again if they are elected again', () => {
    const w = mkWorld(4);
    const [person, member] = [mkPerson(w), mkPerson(w)];
    const c = mkCompany(w, { name: 'Alfa', stage: 'mature' });
    mkBoard(w, c, [person.id, member.id], person.id);
    c.board!.chairSinceDay = dayFromIso('2027-01-01');
    const all = ['1985 born', '2027 chair Alfa'];
    expect(told(w, person.id)).toEqual(all);
    w.day = dayFromIso('2030-02-01');
    expect(setChair(w, c, member.id)).toBe(true);
    expect(told(w, person.id)).toEqual(all);
    w.day = dayFromIso('2033-02-01');
    expect(setChair(w, c, person.id)).toBe(true);
    expect(told(w, person.id)).toEqual([...all, '2033 chair Alfa']);
    w.day = dayFromIso('2035-02-01');
    expect(resignChair(w, c, person.id)).toBe(true);
    expect(told(w, person.id)).toEqual([...all, '2033 chair Alfa']);
    // Of a small company nothing is told, as of the posts there.
    const small = mkCompany(w, { name: 'Beta', stage: 'seed' });
    mkBoard(w, small, [member.id], member.id);
    expect(told(w, member.id).join()).not.toContain('Beta');
  });

  it('tells which company failed under them, as long as anything is told of it', () => {
    const w = mkWorld(4);
    const person = mkPerson(w);
    const beta = mkCompany(w, { name: 'Beta' });
    w.careers[person.id] = [post(beta, 'ceo', '2001-01-01', '2004-01-01')];
    delete w.companies[beta.id];
    w.tombstones[beta.id] = { id: beta.id, name: 'Beta', sectorId: beta.sectorId, foundedDay: 0, endedDay: dayFromIso('2004-01-01'), fate: 'bankrupt' };
    expect(told(w, person.id)).toEqual(['1985 born', '2001 ceo Beta', '2004 bankrupt Beta']);
    dropTombstone(w, beta.id);
    expect(cardOf(w, person.id).life.at(-1)).toEqual({ year: 2004, kind: 'left', companyId: null, name: 'Beta', post: 'ceo' });
  });

  it('says since when somebody chaired a board, once it is over, only where it was written down: the post has the day of their seat', () => {
    const w = mkWorld(4);
    const person = mkPerson(w);
    w.careers[person.id] = [post(mkCompany(w, { name: 'Alfa' }), 'chair', '2025-01-01', '2034-01-01')];
    expect(cardOf(w, person.id).pastRoles).toMatchObject([{ kind: 'chair', fromIso: null, toIso: '2034-01-01' }]);
    w.careers[person.id]![0]!.chairSince = dayFromIso('2030-01-01');
    expect(cardOf(w, person.id).pastRoles).toMatchObject([{ kind: 'chair', fromIso: '2030-01-01', toIso: '2034-01-01' }]);
  });

  it('ends with the dead, who have left nothing', () => {
    const w = mkWorld(4);
    const old = mkPerson(w, { birthDay: dayFromIso('1950-03-01') });
    bury(w, old, '2026-05-01', [post(mkCompany(w, { name: 'Alfa' }), 'ceo', '1990-02-01', '2026-05-01')]);
    expect(told(w, old.id)).toEqual(['1950 born', '1990 ceo Alfa', '2026 died 76']);
  });

  it('never loses nor moves a line, of anybody, while they live and after', { timeout: 120_000 }, () => {
    const w = smallWorld(11, 0.05);
    let before = new Map<Id, string[]>();
    let [lines, deaths] = [0, 0];
    for (let year = 0; year < 18; year++) {
      advanceDays(w, 365);
      const now = new Map([...Object.keys(w.persons), ...Object.keys(w.past)].map((id) => [Number(id), told(w, Number(id))]));
      for (const [id, life] of now) {
        const had = before.get(id) ?? [];
        expect(life.filter((line) => had.includes(line)), `person ${id}, year ${year}`).toEqual(had);
        lines += life.length;
        deaths += Number(had.length > 0 && w.past[id] !== undefined && !had.some((line) => line.includes('died')));
      }
      before = now;
    }
    expect(lines).toBeGreaterThan(8_000);
    expect([...before.values()].filter((life) => life.length > 1).length).toBeGreaterThan(50);
    expect(deaths).toBeGreaterThan(10);
  });

  describe('of the player', () => {
    const start = () => {
      const w = withPlayer('large');
      const [alfa, beta, gamma] = ['Alfa', 'Beta', 'Gamma'].map((name) => mkCompany(w, { name })) as [Company, Company, Company];
      for (const c of [alfa, beta, gamma]) {
        issueShares(w, c.id, mkPerson(w).id, 1_000);
        w.player!.everHeld[c.id] = w.day;
      }
      return { w, player: w.playerId!, alfa, beta, gamma };
    };
    const mine = (w: World) => told(w, w.playerId!, w.playerId!);

    it('tells them, and nobody else, the first purchase and the first sale of each company, and how their fame grew', () => {
      const { w, player, alfa, beta, gamma } = start();
      on(w, '2028-01-05', 'playerTrade', alfa, { side: 'buy', shares: 10, pricePerShare: 1 });
      on(w, '2029-01-05', 'playerTrade', alfa, { side: 'buy', shares: 10, pricePerShare: 1 });
      on(w, '2029-02-05', 'playerAllotment', gamma, { shares: 0, paid: 0 });
      on(w, '2029-03-05', 'playerAllotment', beta, { shares: 5, paid: 5 });
      on(w, '2030-01-05', 'playerTrade', alfa, { side: 'sell', shares: 10, pricePerShare: 1 });
      on(w, '2031-01-05', 'playerTrade', alfa, { side: 'sell', shares: 10, pricePerShare: 1 });
      on(w, '2031-01-06', 'playerForcedSale', beta, { shares: 1, amount: 1 });
      w.player!.careerHistory = ([['2027-01-01', 0.1], ['2028-01-01', 0.3], ['2029-01-01', 0.32], ['2030-01-01', 0.2], ['2031-01-01', 0.6]] as const)
        .map(([iso, fame]) => ({ day: dayFromIso(iso), personId: player, fame, abilities: [] }));
      const all = mine(w);
      expect(all.filter((line) => /bought|sold/.test(line))).toEqual(['2028 bought Alfa', '2029 bought Beta', '2030 sold Alfa', '2031 sold Beta']);
      const fame = all.filter((line) => /fame/.test(line)).map((line) => line.split(' ')[2]);
      expect(fame.length).toBeGreaterThan(0);
      expect(new Set(fame).size).toBe(fame.length);
      expect(told(w, player).join()).not.toMatch(/bought|sold|fame/);
      // Ten years later the log keeps one entry a year, and the company may be gone.
      w.day = dayFromIso('2043-01-01');
      endCompany(w, alfa.id, 'bankrupt');
      foldPlayerNews(w);
      expect(w.news.some(({ kind }) => kind === 'playerYear')).toBe(true);
      expect(mine(w)).toEqual(all);
    });

    it('says of a company they founded and sold that it changes hands, not that they sell it again', () => {
      const { w, alfa, beta } = start();
      w.player!.founded = { [alfa.id]: { id: alfa.id, day: w.day, sectorId: alfa.sectorId, paidIn: 1, own: 1, taken: 0, worked: 0 } };
      on(w, '2027-06-01', 'playerTrade', alfa, { side: 'buy', shares: 10, pricePerShare: 1 });
      on(w, '2027-09-01', 'playerTrade', alfa, { side: 'sell', shares: 10, pricePerShare: 1 });
      const before = ['2027 foundedLed Alfa', '2027 sold Alfa'];
      expect(mine(w).slice(1)).toEqual(before);
      w.day = dayFromIso('2029-03-01');
      endCompany(w, alfa.id, 'acquired', beta.id);
      expect(mine(w).slice(1)).toEqual([...before, '2029 takenOver Alfa']);
    });

    it('tells whether they led what they founded, the courses they have finished, and what life has made of them', () => {
      const { w, player, alfa, beta } = start();
      const one = { day: w.day, sectorId: alfa.sectorId, paidIn: 1, own: 1, taken: 0, worked: 0 };
      w.player!.founded = { [alfa.id]: { ...one, id: alfa.id }, [beta.id]: { ...one, id: beta.id, lead: { personId: beta.ceoId, payM: 1 } } };
      const me = w.persons[player]!;
      me.studied = [{ courseId: 'serale', ability: 'finance', sectorId: null, day: dayFromIso('2028-02-01') }];
      w.day = dayFromIso('2029-02-01');
      expect(gainTrait(w, player, 'temprato', 'failure')).toBe(true);
      const life = personView(w, player, player)!.life.slice(1);
      expect(life.map(({ year, kind, name }) => [year, kind, name])).toEqual([[2027, 'founded', 'Beta'], [2027, 'foundedLed', 'Alfa'], [2028, 'studied', null], [2029, 'trait', null]]);
      expect(life[2]!.course).toEqual({ courseId: 'serale', ability: 'finance', sectorId: null });
      expect(life[3]!.trait).toBe('temprato');
    });

    it('tells a rivalry from its beginning to the peace, and not that it was over because somebody died', () => {
      const { w, player } = start();
      const [ada, ugo] = [mkPerson(w), mkPerson(w)];
      for (const { id } of [ada, ugo]) expect(setTie(w, id, 'rival', 'card')).toBe(true);
      w.day = dayFromIso('2030-02-01');
      expect(setTie(w, ada.id, 'friend', 'card')).toBe(true);
      expect(setTie(w, ugo.id, null, 'died')).toBe(true);
      const life = personView(w, player, player)!.life.slice(1);
      expect(life.map(({ year, kind, personId }) => [year, kind, personId])).toEqual([[2027, 'rival', ada.id], [2027, 'rival', ugo.id], [2030, 'peace', ada.id], [2030, 'friend', ada.id]]);
    });

    it('tells what they closed, what failed, and what came to the market with them', () => {
      const { w, alfa, beta, gamma } = start();
      on(w, '2028-01-01', 'ipo', beta);
      on(w, '2029-01-01', 'liquidated', alfa, { name: 'Alfa' });
      on(w, '2030-01-01', 'bankrupt', gamma, { name: 'Gamma' });
      expect(mine(w).slice(1)).toEqual(['2028 listed Beta', '2029 closed Alfa', '2030 bankrupt Gamma']);
    });

    it('tells their posts as the log does, and so the year they were elected to chair stays the same when they leave', () => {
      const { w, player, alfa, beta } = start();
      on(w, '2028-02-01', 'seatChanged', alfa, { change: 'gained', seats: 1, from: 0 });
      on(w, '2028-03-01', 'seatChanged', alfa, { change: 'gained', seats: 2, from: 1 });
      on(w, '2030-02-01', 'chairElected', alfa, { name: 'Io' }, player);
      on(w, '2031-02-01', 'ceoChanged', beta, { name: 'Io', how: 'retired' }, player);
      const before = ['2028 director Alfa', '2030 chair Alfa', '2031 ceo Beta'];
      expect(mine(w).slice(1)).toEqual(before);
      on(w, '2033-02-01', 'postLost', beta, { kind: 'ceo', how: 'resigned' }, player);
      // Of who resigns a seat both entries tell.
      on(w, '2034-02-01', 'postLost', alfa, { kind: 'director', how: 'resigned' }, player);
      on(w, '2034-02-01', 'seatChanged', alfa, { change: 'lost', seats: 0, from: 1 });
      w.careers[player] = [{ ...post(alfa, 'chair', '2028-02-01', '2034-02-01') }];
      expect(mine(w).slice(1)).toEqual([...before, '2033 left Beta', '2034 leftSeat Alfa']);
      w.day = dayFromIso('2050-01-01');
      foldPlayerNews(w);
      expect(mine(w).slice(1)).toEqual([...before, '2033 left Beta', '2034 leftSeat Alfa']);
    });

    it('tells when they became an executive also where they held no shares, of which the log says nothing, and as long as it is known', () => {
      const { w, player, alfa, beta, gamma } = start();
      const lost = (iso: string, c: Company, data: Record<string, string> = {}) =>
        on(w, iso, 'postLost', c, { kind: 'cLevel', area: 'finance', how: 'resigned', ...data }, player);
      w.day = dayFromIso('2029-05-01');
      hireExec(w, alfa, 'finance', player, false);
      expect(w.news.some(({ kind }) => kind === 'execHired')).toBe(false);
      expect(mine(w).slice(1)).toEqual(['2029 exec Alfa']);
      w.day = dayFromIso('2031-05-01');
      expect(applyCommand(w, { c: 'resign', post: { companyId: alfa.id, kind: 'cLevel', area: 'finance' } })).toEqual({ ok: true });
      const all = ['2029 exec Alfa', '2031 left Alfa'];
      expect(mine(w).slice(1)).toEqual(all);
      // Where nobody wrote down that they came, as in games of before, it is not told that they left, nor what became of it.
      lost('2033-02-01', beta);
      lost('2034-02-01', gamma, { how: 'laidOff', why: 'bankrupt' });
      // Nor of a second time there of which only the end is known.
      lost('2035-02-01', alfa);
      expect(mine(w).slice(1)).toEqual(all);
      w.day = dayFromIso('2050-01-01');
      foldPlayerNews(w);
      expect(mine(w).slice(1)).toEqual(all);
    });

    it('tells a post in a small company they never held too, and its name when nothing else keeps it', () => {
      const { w, player, alfa } = start();
      delete w.player!.everHeld[alfa.id];
      hireExec(w, alfa, 'finance', player, false);
      const from = '2027 exec Alfa';
      expect(mine(w).slice(1)).toEqual([from]);
      w.day = dayFromIso('2029-02-01');
      expect(applyCommand(w, { c: 'resign', post: { companyId: alfa.id, kind: 'cLevel', area: 'finance' } })).toEqual({ ok: true });
      const all = [from, '2029 left Alfa'];
      expect(mine(w).slice(1)).toEqual(all);
      endCompany(w, alfa.id, 'liquidated');
      dropTombstone(w, alfa.id);
      w.careers = {};
      expect(mine(w).slice(1)).toEqual(all);
    });

    it('tells the first time they were left without shares of a company, in place of the first sale if it was that year', () => {
      const { w, player, alfa, beta, gamma } = start();
      const { id: other } = mkPerson(w);
      const sell = (iso: string, c: Company, shares: number) => {
        on(w, iso, 'playerTrade', c, { side: 'sell', shares, pricePerShare: 1 });
        transferShares(w, c.id, player, other, shares);
      };
      for (const c of [alfa, beta, gamma]) issueShares(w, c.id, player, 10);
      sell('2028-02-01', alfa, 10);
      sell('2029-02-01', beta, 4);
      sell('2031-02-01', beta, 6);
      sell('2032-02-01', gamma, 4);
      const all = ['2028 soldOut Alfa', '2029 sold Beta', '2031 soldOut Beta', '2032 sold Gamma'];
      expect(mine(w).slice(1)).toEqual(all);
      expect(told(w, player).join()).not.toMatch(/sold/i);
      w.day = dayFromIso('2050-01-01');
      foldPlayerNews(w);
      expect(mine(w).slice(1)).toEqual(all);
    });

    it('tells a sale before the end of that company in the same year', () => {
      const { w, alfa } = start();
      on(w, '2028-01-05', 'playerTrade', alfa, { side: 'buy', shares: 10, pricePerShare: 1 });
      on(w, '2029-03-01', 'playerTrade', alfa, { side: 'sell', shares: 5, pricePerShare: 1 });
      on(w, '2029-06-01', 'bankrupt', alfa, { name: 'Alfa' });
      const all = ['2028 bought Alfa', '2029 sold Alfa', '2029 bankrupt Alfa'];
      expect(mine(w).slice(1)).toEqual(all);
      w.day = dayFromIso('2045-01-01');
      foldPlayerNews(w);
      expect(mine(w).slice(1)).toEqual(all);
    });

    it('is told whole, however long', () => {
      const w = withPlayer('large');
      for (let i = 0; i < 60; i++) {
        const c = mkCompany(w, { name: `Alfa ${i}` });
        w.day += 40;
        addNews(w, { kind: 'playerTrade', companyId: c.id, personId: null, data: { side: 'buy', shares: 1, pricePerShare: 1 } }, true);
      }
      expect(cardOf(w, w.playerId!, w.playerId!).life).toHaveLength(61);
    });
  });

  it('is only a birth for somebody of whom nothing is known, and nothing for nobody', () => {
    const w = mkWorld(4);
    expect(cardOf(w, mkPerson(w).id).life).toEqual([{ year: 1985, kind: 'born', companyId: null, name: null }]);
    expect(personView(w, WORLD, 9_999)).toBeNull();
  });
});

describe('who has the name of a real person', () => {
  it('has no past before the game began: neither birth, nor posts, nor since when', () => {
    const w = mkWorld(4);
    const [real, other] = [mkPerson(w), mkPerson(w)];
    const [alfa, beta] = ['Alfa', 'Beta'].map((name) => mkCompany(w, { name, stage: 'mature' })) as [Company, Company];
    for (const { id } of [real, other]) {
      w.careers[id] = [post(alfa, 'cLevel', '2010-01-01', '2020-01-01'), post(alfa, 'ceo', '2020-01-01', '2028-01-01')];
      addRole(w, { personId: id, companyId: beta.id, kind: 'director', area: null, sinceDay: dayFromIso('2015-01-01') });
      addRole(w, { personId: id, companyId: beta.id, kind: 'ceo', area: null, sinceDay: dayFromIso('2028-01-01') });
    }
    asReal(w, [real]);
    w.day = dayFromIso('2029-01-01');
    expect(cardOf(w, real.id)).toMatchObject({
      bornIso: null, toldFrom: 2027,
      roles: [{ kind: 'director', sinceIso: null }, { kind: 'ceo', sinceIso: '2028-01-01' }],
      pastRoles: [{ kind: 'ceo', fromIso: null, toIso: '2028-01-01' }],
    });
    expect(told(w, real.id)).toEqual(['2028 ceo Beta', '2028 left Alfa']);
    expect(cardOf(w, other.id)).toMatchObject({ bornIso: '1985-01-01', toldFrom: null });
    expect(cardOf(w, other.id).pastRoles).toHaveLength(2);
    beta.ceoId = real.id;
    beta.ceoSinceDay = dayFromIso('2015-01-01');
    expect(companyView(w, WORLD, beta.id)!.governance!.ceo).toMatchObject({ sinceIso: null });
    beta.board = { size: 1, seats: [{ personId: real.id, kind: 'independent', holderId: null, sinceDay: dayFromIso('2015-01-01') }], chairId: null, chairSinceDay: null, investorRights: [] } as unknown as Company['board'];
    expect(companyView(w, WORLD, beta.id)!.governance!.board!.seats).toMatchObject([{ sinceIso: null }]);
    bury(w, real, '2029-02-01');
    expect(cardOf(w, real.id).bornIso).toBeNull();
    expect(told(w, real.id).at(-1)).toBe('2029 died 44');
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
