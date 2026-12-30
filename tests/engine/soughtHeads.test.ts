/** The head of a great company comes to lead that of the player, for they are friends or for the player is famous: who may, on what conditions, and what is said of it (R280). */
import { beforeEach, describe, expect, it } from 'vitest';
import { syncBoard } from '../../src/engine/board';
import { note, opinionOf, seenOpinion, setTie, tieWith } from '../../src/engine/bonds';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { addMonths } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { placeToFound, minCapital } from '../../src/engine/founding';
import { traitsSeen } from '../../src/engine/traits';
import { stepTies } from '../../src/engine/gestures';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { overlayIdentities } from '../../src/engine/overlay';
import type { IdentityRole } from '../../src/engine/overlay';
import { salaryFor } from '../../src/engine/pay';
import { applyCommand } from '../../src/engine/player';
import { rolesOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { answerOf, isSomebody, placeIn } from '../../src/engine/sought';
import type { Answer, Place } from '../../src/engine/sought';
import { appointCeo, candidatesFor, findCandidates, hireExec, standingFor } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Command, Company, ExecArea, Id, Motion, TraitId, World } from '../../src/engine/types';
import { gestureViews } from '../../src/engine/views/life';
import { candidatesView } from '../../src/engine/views/career';
import { companyView, newsView, retirementView, soughtView } from '../../src/engine/views';
import type { SoughtQuery } from '../../src/engine/viewTypes';
import { mkBoard, mkCompany, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00, YEAR = 365.2425;
const no = (error: string) => ({ ok: false, error });
let w: World, me: Id, giant: Company, head: Id;

/** A company that earns, with money for years, all of `ownerId` or of who has nothing to do with its work. */
function working(change: Partial<Company> = {}, ownerId = mkPerson(w, { birthDay: w.day - 27_000 }).id): Company {
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, revenueM: M, costsM: 0.8 * M, employees: 50, foundedDay: w.day - 30 * 365, ceoSinceDay: w.day - 900, ...change });
  issueShares(w, c.id, ownerId, 10_000);
  transfer(w, WORLD, c.id, 60 * M, 'seed');
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 24), revenue: M, profit: 0.2 * M, cash: 60 * M, valuation: 0 });
  c.ceoPayM = salaryFor(w, c, c.ceoId, 'ceo');
  return c;
}
/** A great company on the market, thirty years old, whose head leads as well as most. */
beforeEach(() => {
  w = withPlayer('large');
  me = w.playerId!;
  w.persons[me]!.repIndustry = 0.5;
  giant = working({ stage: 'mature', listed: true, price: 1_000 });
  head = giant.ceoId;
});
function likes(id: Id, value: number, isFriend = false): void {
  w.player!.met[id] = w.day - 1_000;
  note(w, id, me, 'event', undefined, { weight: value, cardId: 'nuovaAmicizia' });
  const bond = w.bonds[id]!.find(({ to }) => to === me)!;
  bond.notes = bond.notes.map(([kind, , ...rest]) => [kind, w.day - 40, ...rest] as (typeof bond.notes)[number]);
  if (isFriend) setTie(w, id, 'friend', 'card');
}
const sector = () => w.pack.sectors[0]!.id;
const toFound = (id: Id): Answer => answerOf(w, placeToFound(w, me, sector())!, id);
const why = (answer: Answer) => (answer.comes ? 'comes' : answer.why);
const stars = (n: number) => { w.persons[me]!.repIndustry = (n - 1) / 4; };
/** So much of it goes to its head: of old, unless said. */
const ownsPart = (c: Company, id: Id, part: number) => {
  transferShares(w, c.id, Number(Object.keys(c.shares)[0]), id, Math.round(10_000 * part));
  w.heldSince[`${id}:${c.id}`] = w.day - 400;
};

describe('a company that is theirs', () => {
  it('is that of who has more than half of the votes, or founded it less than ten years ago: they never leave it', () => {
    likes(head, 90, true);
    expect(why(toFound(head))).toBe('comes');
    ownsPart(giant, head, 0.5);
    expect(why(toFound(head))).toBe('comes');
    ownsPart(giant, head, 0.01);
    expect(toFound(head)).toMatchObject({ comes: false, why: 'ownCompany', unless: {} });
    const young = working({ foundedDay: w.day - 9 * 365, ceoSinceDay: w.day - 9 * 365 }), old = working({ foundedDay: w.day - 11 * 366, ceoSinceDay: w.day - 11 * 366 });
    for (const c of [young, old]) {
      ownsPart(c, c.ceoId, 0.1);
      w.heldSince[`${c.ceoId}:${c.id}`] = c.foundedDay;
      likes(c.ceoId, 90, true);
    }
    expect([why(toFound(young.ceoId)), why(toFound(old.ceoId))]).toEqual(['ownCompany', 'comes']);
  });

  it('who has a large part of it leaves the post and keeps the shares, and asks for more', () => {
    likes(head, 90, true);
    const { payM } = toFound(head);
    ownsPart(giant, head, 0.4);
    const { payM: more, sharesPermille } = toFound(head);
    expect(more).toBeGreaterThan(1.1 * payM);
    const result = applyCommand(w, { c: 'foundCompany', sectorId: sector(), name: 'Prova', capital: 4 * minCapital(w, sector()), lead: { personId: head, payM: more, sharesPermille }, poolPermille: 0, logo: null });
    expect(result).toMatchObject({ ok: true });
    expect([giant.ceoId === head, giant.shares[head]]).toEqual([false, 4_000]);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('who has the name of somebody real', () => {
  /** A world with a file of names made up here: the head of its largest company, with those roles in it. */
  function named(...kinds: IdentityRole[]): { id: Id; c: Company } {
    w = smallWorld(5, 0.1);
    const [first, second] = [0, 1].map((n) => ({ id: `z${n}`, name: `Zorblax ${n} S.p.A.`, shortName: `Zorblax ${n}`, sectorId: null, city: null, logo: null }));
    overlayIdentities(w, { packId: 'finto', title: 'Finto', companies: [first!, second!], people: [
      { id: 'q0', firstName: 'Quixo', lastName: 'Brambazza', sex: null, roles: kinds.map((kind) => ({ companyId: 'z0', kind })) },
      { id: 'q1', firstName: 'Quaxa', lastName: 'Brombezzi', sex: null, roles: [{ companyId: 'z1', kind: 'owner' }] },
    ] });
    withPlayer('large', { world: w });
    me = w.playerId!;
    const c = Object.values(w.companies).find(({ name }) => name === 'Zorblax 0')!;
    const id = c.ceoId;
    if ((c.shares[id] ?? 0) * 2 <= c.sharesOutstanding) issueShares(w, c.id, id, 2 * c.sharesOutstanding);
    return { id, c };
  }

  it('is a hired manager if the file gives them as head and not as owner, whatever shares the world has given them', () => {
    const { id, c } = named('ceo');
    expect(w.identities!.hired).toEqual([id]);
    expect(why(toFound(id))).not.toBe('ownCompany');
    // Nor do they have it for having founded it lately, if that is what the world has made up.
    Object.assign(c, { foundedDay: w.startDay - 1_000 });
    w.heldSince[`${id}:${c.id}`] = c.foundedDay;
    expect(why(toFound(id))).not.toBe('ownCompany');
    // But a company that they found in the game is theirs.
    const own = mkCompany(w, { ceoId: id, foundedDay: w.day + 1, ceoSinceDay: w.day + 1 });
    w.day += 2;
    issueShares(w, own.id, id, 100);
    expect(why(toFound(id))).toBe('ownCompany');
  });

  it('has it if the file says so', () => {
    const { id } = named('ceo', 'owner');
    expect(w.identities!.hired).toEqual([]);
    expect(why(toFound(id))).toBe('ownCompany');
  });

  it('in a game begun before that was written down, is never told to have what was there when it began', () => {
    const { id } = named('ceo', 'founder');
    delete w.identities!.hired;
    expect(why(toFound(id))).not.toBe('ownCompany');
    expect(() => deserialize(serialize(w))).not.toThrow();
  });

  it.each([['a word', 'lui'], ['somebody without such a name', [2]], ['the same twice', null]])('a save with %s in that list does not open', (what, value) => {
    const { id } = named('ceo');
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    w.identities!.hired = (value ?? [id, id]) as Id[];
    expect(() => deserialize(serialize(w)), what).toThrow();
  });
});

describe('the fame of the player', () => {
  it('of a star brings the heads of great companies also to a new one, and nobody who is too good to lead it', () => {
    const comes = (at: number, gaps: Partial<Place>) => { stars(at); return answerOf(w, { ...placeToFound(w, me, sector())!, ...gaps, comesAnyway: () => false }, head).comes; };
    const { star } = w.pack.params.search!.reach;
    w.persons[head]!.repIndustry = 1;
    // Their fame is that of the player: what is left is what a star does by itself.
    const easy = { reach: 2 };
    const gapTo = (gap: number) => ({ ...easy, appeal: appealOfGiant() - gap });
    expect([comes(3.5, gapTo(0.1)), comes(5, gapTo(star.most - 0.02))]).toEqual([false, true]);
    expect(comes(5, gapTo(star.most + 0.05))).toBe(false);
    // Slowly at first: at four stars little more than a tenth of it.
    expect([comes(4, gapTo(star.most * 0.2)), comes(4, gapTo(star.most * 0.05))]).toEqual([false, true]);
    // Not for who is too good.
    expect(comes(5, { reach: standingFor(w, head, 'ceo') - 0.2 })).toBe(false);
  });
  /** How good a place theirs is, from outside: what a place would need to be as good. */
  function appealOfGiant(): number {
    let [low, high] = [0, 3];
    w.persons[me]!.repIndustry = 0;
    for (let i = 0; i < 40; i++) {
      const middle = (low + high) / 2;
      if (answerOf(w, { ...placeToFound(w, me, sector())!, reach: 2, appeal: middle, comesAnyway: () => false }, head).comes) high = middle;
      else low = middle;
    }
    return high;
  }
});

describe('what would change their mind', () => {
  it('is true, whatever else stands between: with those stars, that friendship, or the two together they come', () => {
    w = withPlayer('large', { world: smallWorld(5, 0.25) });
    me = w.playerId!;
    const started = w.persons[me]!.repIndustry;
    const told = Object.keys(w.persons).map(Number).filter((id) => isSomebody(w, id)).map((id) => ({ id, answer: toFound(id) }));
    const counts = { fameStars: 0, friend: 0, together: 0 };
    for (const { id, answer } of told) {
      if (answer.comes) continue;
      const { friend, fameStars, together } = answer.unless;
      if (fameStars !== undefined) {
        counts.fameStars += 1;
        stars(fameStars);
        expect(why(toFound(id)), `${id} at ${fameStars}`).toBe('comes');
        w.persons[me]!.repIndustry = started;
      }
      if (friend === undefined && together === undefined) continue;
      expect(friend !== undefined && together !== undefined).toBe(false);
      if ((counts.friend + counts.together) % 7 === 0 || together !== undefined) {
        likes(id, 45, true);
        if (seenOpinion(w, id)!.value >= 15) {
          if (together !== undefined) stars(together);
          expect(why(toFound(id)), `${id} as a friend`).toBe('comes');
        }
        w.persons[me]!.repIndustry = started;
      }
      counts[friend !== undefined ? 'friend' : 'together'] += 1;
    }
    for (const n of Object.values(counts)) expect(n).toBeGreaterThan(3);
  }, 60_000);
});

describe('friends by insisting', () => {
  const askTime = (id: Id) => applyCommand(w, { c: 'approach', personId: id, how: 'time', ability: null, via: null, cost: w.pack.params.bonds.gestures.each.time.cost[w.player!.lifestyle] });
  /** One who likes the player a little, met two years ago or since then: their characters are at odds in this world, and something has happened that makes up for it. */
  const known = (since = 800): Id => {
    const { id } = mkPerson(w);
    w.player!.met[id] = w.day - since;
    note(w, id, me, 'event', undefined, { weight: 40, cardId: 'nuovaAmicizia' });
    return id;
  };
  const always = (chance = 1) => { w.pack.params.bonds.ties.byTime = { opinion: 15, chance, cold: 1 }; };

  it('time together may make a friend of who likes the player, once they have known each other for two years', () => {
    always();
    const [old, fresh, cold] = [known(), known(300), mkPerson(w).id];
    w.player!.met[cold] = w.day - 800;
    note(w, cold, me, 'hardDeal');
    for (const id of [old, fresh, cold]) for (let i = 0; i < 4 && tieWith(w, id) === null; i++) {
      delete w.player!.favours[id];
      w.player!.favours = {};
      askTime(id);
      w.day += 31;
      if (id === fresh) w.player!.met[id] = w.day - 300;
    }
    expect([old, fresh, cold].map((id) => tieWith(w, id)?.tie ?? null)).toEqual(['friend', null, null]);
  });

  /** How many of so many people, courted for so many years each, become friends; with so many others beside. */
  function courted(people: number, beside: number): number {
    delete w.pack.params.bonds.ties.byTime;
    const others = Array.from({ length: beside }, () => known());
    let friends = 0;
    transfer(w, WORLD, me, 100 * M, 'seed');
    for (let i = 0; i < people; i++) {
      const id = known(0);
      const from = w.day;
      while (w.day < from + 4.5 * YEAR && tieWith(w, id) === null) {
        w.player!.favours = {};
        for (const one of others) if (w.persons[one]!.deathDay === null) note(w, one, me, 'timeTogether');
        askTime(id);
        w.day += 184;
      }
      if (tieWith(w, id)?.tie === 'friend') friends += 1;
      delete w.bonds[id];
    }
    return friends / people;
  }

  it('who insists with one who likes them gets there about half of the times within five years; who sees ten more, seldom', () => {
    const one = courted(120, 0);
    expect(one).toBeGreaterThan(0.35);
    expect(one).toBeLessThan(0.75);
    expect(courted(120, 10)).toBeLessThan(0.2);
  });

  /** The player is like that, and so are they. */
  const between = (mine: TraitId[], theirs: TraitId[] = []): Id => {
    setExtra(w.persons[me]!, 'traits', mine);
    const { id } = mkPerson(w, { traits: theirs });
    w.player!.met[id] = w.day - 900;
    return id;
  };
  const near = (id: Id) => gestureViews(w, me, id).find(({ how }) => how === 'time')!.friendship;

  it('of whom time together would seldom bring near, for how the two are, it is said; by what the player knows of them alone', () => {
    expect(near(between(['avido', 'instancabile']))).toBe('unlike');
    expect(near(between(['generoso', 'conviviale']))).toBe('possible');
    // Of traits that are at odds nothing is said until the player knows them: the words are those of any other.
    const id = between(['prudente', 'metodico', 'diplomatico'], ['temerario', 'visionario', 'schietto']);
    const plain = near(between(['prudente', 'metodico', 'diplomatico']));
    expect(near(id)).toBe(plain);
    w.player!.knownTraits[id] = 3;
    expect(traitsSeen(w, me, id).known).toHaveLength(3);
    expect(near(id)).not.toBe(plain);
    // Something else between them may make up for it.
    const helped = between(['avido', 'instancabile']);
    note(w, helped, me, 'savedCompany');
    note(w, helped, me, 'gaveShares');
    expect(near(helped)).not.toBe('unlike');
  });

  /** How many of so many such people, each seen alone twice a year, are friends after ten years. */
  function patient(mine: TraitId[], people = 150): number {
    let friends = 0;
    transfer(w, WORLD, me, 100 * M, 'seed');
    for (let i = 0; i < people; i++) {
      const id = between(mine), from = w.day;
      while (w.day < from + 10 * YEAR && tieWith(w, id) === null) {
        w.player!.favours = {};
        askTime(id);
        w.day += 184;
      }
      if (tieWith(w, id)?.tie === 'friend') friends += 1;
      delete w.bonds[id];
    }
    return friends / people;
  }

  it('with a character that few take to, it is rare and not impossible', () => {
    const cold = patient(['avido', 'instancabile']);
    expect(cold).toBeGreaterThan(0.02);
    expect(cold).toBeLessThan(0.35);
    expect(patient(['prudente', 'leale'])).toBeGreaterThan(2 * cold);
  });

  it('a friend by insisting is one as long as they see each other, also if they are not much alike', () => {
    const id = between(['avido', 'instancabile']);
    for (let i = 0; i < 8; i++) {
      note(w, id, me, 'timeTogether');
      w.day += 184;
    }
    expect(opinionOf(w, id, me)).toBeLessThan(0);
    setTie(w, id, 'friend', 'gesture');
    stepTies(w);
    expect(tieWith(w, id)?.tie).toBe('friend');
    w.day += 5 * 366;
    stepTies(w);
    expect(tieWith(w, id)).toBeNull();
  });

  it('the search says where a friendship would do, and that it is rare: it sends nobody after it', () => {
    setExtra(w.persons[me]!, 'traits', ['avido', 'instancabile']);
    const { reach } = w.pack.params.search!;
    const near = () => answerOf(w, { ...placeToFound(w, me, sector())!, reach: standingFor(w, head, 'ceo') - reach.friend / 2, comesAnyway: () => false }, head);
    w.companies[giant.id]!.stage = 'idea';
    expect(near()).toMatchObject({ comes: false, unless: { friend: true, isRare: true } });
    setExtra(w.persons[me]!, 'traits', ['generoso', 'conviviale']);
    const { unless } = near() as Extract<Answer, { comes: false }>;
    expect(unless.friend).toBe(true);
    expect(unless.isRare).toBeUndefined();
  });

  it('goes by the same numbers in a game begun before', () => {
    always();
    delete w.pack.params.bonds.ties.byTime;
    const text = serialize(w);
    expect(serialize(deserialize(text))).toBe(text);
  });
});

describe('an executive who is to lead a small company of the player’s', () => {
  function small(stage: Company['stage'] = 'idea', name = 'Prova'): Company {
    const { companyId } = applyCommand(w, { c: 'foundCompany', sectorId: sector(), name, capital: 6 * minCapital(w, sector()), lead: null, poolPermille: 0, logo: null }) as { companyId: Id };
    for (let i = 0; i < 40; i++) advanceDay(w);
    w.companies[companyId]!.stage = stage;
    return w.companies[companyId]!;
  }
  const toLead = (c: Company, id: Id): Answer => answerOf(w, placeIn(w, c, 'ceo'), id);
  const hire = (c: Company, id: Id, area: ExecArea = 'finance') => applyCommand(w, { c: 'hireExec', companyId: c.id, area, personId: id, payM: answerOf(w, placeIn(w, c, area), id).payM });

  it('asks what they would from outside, the day they come and later; and one who would have come still does', () => {
    const c = small();
    likes(head, 90, true);
    // With seats enough elsewhere to have no time but for one post.
    for (let i = 0; i < 3; i++) mkBoard(w, working(), [head, mkPerson(w).id, mkPerson(w).id], head);
    const outside = toLead(c, head);
    expect(outside).toMatchObject({ comes: true });
    expect(outside.sharesPermille).toBeGreaterThan(200);
    expect(hire(c, head)).toEqual({ ok: true });
    const inside = toLead(c, head);
    expect(inside).toMatchObject({ comes: true, leaves: { companyId: c.id } });
    // All the company is still to be covered, and the post they leave too: they give up every seat they have elsewhere.
    expect((inside as Extract<Answer, { comes: true }>).seats).toHaveLength(3);
    // Hired, they think a little better still of the player, and nothing else has changed.
    expect(inside.sharesPermille).toBeLessThanOrEqual(outside.sharesPermille);
    expect(inside.sharesPermille).toBeGreaterThan(0.88 * outside.sharesPermille);
    expect(inside.payM).toBeGreaterThanOrEqual(c.execs.finance!.salaryM);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: head, payM: inside.payM, sharesPermille: inside.sharesPermille })).toEqual({ ok: true });
    expect([c.ceoId, c.ceoPayM]).toEqual([head, inside.payM]);
    expect(checkInvariants(w)).toEqual([]);
  });

  /** The same with a board, and long enough in the lead for it to be asked; with an executive who was sought by name, or is one of the month's few. */
  function withBoard(stage: Company['stage'], isSought = true): { c: Company; exec: Id } {
    const c = small(stage), exec = mkPerson(w).id;
    if (isSought) hireExec(w, c, 'product', exec, false).sought = true;
    else hireExec(w, c, 'product', exec, false).chosen = true;
    transferShares(w, c.id, me, mkPerson(w).id, 1_000);
    mkBoard(w, c, [me, mkPerson(w).id, mkPerson(w).id]);
    for (const role of w.roles[me]!) if (role.companyId === c.id) role.sinceDay = c.foundedDay;
    for (const seat of c.board!.seats) if (seat.personId === me) seat.sinceDay = c.foundedDay;
    c.ceoSinceDay = c.foundedDay;
    w.day += 1_000;
    return { c, exec };
  }

  it('on the page of the board too, which shows the same terms and takes nobody without them', () => {
    const { c, exec } = withBoard('seed');
    const terms = toLead(c, exec);
    expect(terms.sharesPermille).toBeGreaterThan(200);
    expect(candidatesView(w, me, c.id, 'ceo').find(({ person }) => person.id === exec)).toMatchObject({ payM: terms.payM, sharesPermille: terms.sharesPermille });
    const cmd: Command = { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: exec };
    expect(applyCommand(w, cmd)).toEqual(no('termsChanged'));
    expect(applyCommand(w, { ...cmd, payM: terms.payM, sharesPermille: terms.sharesPermille })).toEqual({ ok: true });
  });

  it('who was hired by the search is marked, and one of the month’s few is not, whatever the page they were hired from', () => {
    const c = small();
    transfer(w, WORLD, c.id, 5 * M, 'seed');
    likes(head, 90, true);
    expect(hire(c, head)).toEqual({ ok: true });
    expect(c.execs.finance).toMatchObject({ chosen: true, sought: true });
    const few = Array.from({ length: 2 }, () => mkPerson(w, { skill: 0.2 }).id);
    w.talent = [...few];
    expect(candidatesFor(w, c, 'product', me)).toEqual(expect.arrayContaining(few));
    expect(hire(c, few[0]!, 'product')).toEqual({ ok: true });
    expect(applyCommand(w, { c: 'hireExec', companyId: c.id, area: 'operations', personId: few[1]! })).toEqual({ ok: true });
    expect([c.execs.product, c.execs.operations].map((exec) => exec!.sought)).toEqual([undefined, undefined]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    c.execs.finance!.sought = 1 as unknown as true;
    expect(() => deserialize(serialize(w))).toThrow();
  });

  it('one of the month’s few, or hired before anybody could be sought, asks to lead it what the month’s few ask: on the page of the board nothing, and the company may choose them', () => {
    const { c, exec } = withBoard('seed', false);
    const { least } = w.pack.params.search!.shares;
    expect(companyView(w, me, c.id)).toMatchObject({ leadAsksPart: true });
    expect(companyView(w, me, c.id).someAskPart).toBeUndefined();
    const terms = toLead(c, exec);
    expect(terms.comes).toBe(true);
    expect(terms.sharesPermille).toBeGreaterThan(0);
    expect(terms.sharesPermille).toBeLessThan(least);
    expect(terms.sharesPermille).toBeLessThanOrEqual(w.pack.params.founder.leaders.sharesPermille[1]);
    expect(candidatesView(w, me, c.id, 'ceo').find(({ person }) => person.id === exec)!.sharesPermille).toBeUndefined();
    expect(findCandidates(w, c, 'ceo')).toContain(exec);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: exec })).toEqual({ ok: true });
  });

  it('is not put forward where the player has not that part to give; and a relative rises for nothing, as today', () => {
    const { c, exec } = withBoard('seed');
    transferShares(w, c.id, me, mkPerson(w).id, Math.round(0.8 * c.sharesOutstanding));
    expect(toLead(c, exec)).toMatchObject({ comes: false, why: 'wantsPart' });
    expect(candidatesView(w, me, c.id, 'ceo').map(({ person }) => person.id)).not.toContain(exec);
    const idea = small('idea', 'Altra'), son = bearChild(w, [me], w.day - 9_000);
    setExtra(w.persons[son]!, 'upbringing', undefined);
    hireExec(w, idea, 'product', son, false).salaryM = 3_000_00;
    expect(toLead(idea, son)).toMatchObject({ comes: true, payM: 0, sharesPermille: 0 });
  });

  it('is not taken by the company of its own accord, for nobody can give that part in the name of the player', () => {
    const { c, exec } = withBoard('seed');
    expect(companyView(w, me, c.id)).toMatchObject({ leadAsksPart: true, someAskPart: true });
    expect(companyView(w, exec, c.id).leadAsksPart).toBeUndefined();
    expect(findCandidates(w, c, 'ceo')).not.toContain(exec);
    appointCeo(w, c, null, 'dismissed');
    expect(c.ceoId).not.toBe(exec);
  });

  it('rises as today in a company that has grown, and in any of the world’s own', () => {
    const { c, exec } = withBoard('growth');
    expect(companyView(w, me, c.id).leadAsksPart).toBeUndefined();
    expect(findCandidates(w, c, 'ceo')).toContain(exec);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: exec })).toEqual({ ok: true });
    const other = working({ stage: 'seed' }), theirs = mkPerson(w).id;
    hireExec(w, other, 'product', theirs, false);
    expect(findCandidates(w, other, 'ceo')).toContain(theirs);
    expect(companyView(w, me, other.id).leadAsksPart).toBeUndefined();
    expect(candidatesFor(w, other, 'ceo', WORLD)[0]).toBe(theirs);
  });

  describe('and the part of the company it asks for', () => {
    /** An early company with a board, led by the player, who has put to it somebody without a post, on the terms they ask. */
    function proposed(): { c: Company; id: Id; m: Motion; part: number } {
      // Whoever has no post may found a company of their own while the others vote, and then they do not come.
      for (const sector of w.pack.sectors) sector.foundingRate = 0;
      const c = small('early');
      delete w.player!.founded![c.id]!.lean;
      transfer(w, WORLD, c.id, 5 * M, 'seed');
      transferShares(w, c.id, me, mkPerson(w).id, Math.round(0.1 * c.sharesOutstanding));
      mkBoard(w, c, [me, mkPerson(w).id, mkPerson(w).id]);
      const id = mkPerson(w, { skill: 0.3 }).id;
      likes(id, 60, true);
      const { payM, sharesPermille } = toLead(c, id);
      expect(sharesPermille).toBeGreaterThan(50);
      expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: id, payM, sharesPermille })).toEqual({ ok: true });
      const m = Object.values(w.motions).find((one) => one.companyId === c.id && one.payload.successorId === id)!;
      return { c, id, m, part: Math.floor((sharesPermille * c.sharesOutstanding) / 1000) };
    }
    /** Day after day, with a yes of all who sit there, until it is settled. */
    function voted(c: Company, { id }: Motion): void {
      for (let day = 0; day < 200 && (w.motions[id]!.status === 'open' || c.pendingMotionIds.includes(id)); day++) {
        for (const { personId } of c.board!.seats) if (w.day >= w.motions[id]!.votingFromDay) w.motions[id]!.votes[personId] ??= 'yes';
        advanceDay(w);
        expect(checkInvariants(w)).toEqual([]);
      }
    }
    const own = (c: Company) => c.shares[me] ?? 0;
    const mine = (name: string, others: [Id, number][] = [], ceoId = me) => mkHolding(w, { name, ceoId, holders: [[ceoId, 100], ...others], cash: M });
    const into = (holdingId: Id, c: Company, shares: number, from = me) => { transferShares(w, c.id, from, holdingId, shares); syncBoard(w, c); };

    it('is given whole on the day of the vote, also out of the holdings that are all the player’s, however many there are one over the other', () => {
      for (const levels of [0, 1, 2]) {
        const { c, id, m, part } = proposed(), before = own(c);
        let to = levels === 0 ? null : mine(`Cima ${levels}`).id;
        if (levels === 2) to = mkHolding(w, { name: 'Fondo', ceoId: me, holders: [[to!, 100]], cash: M }).id;
        if (to !== null) into(to, c, before - 1);
        voted(c, m);
        expect([c.ceoId, c.shares[id], w.motions[m.id]!.status], `${levels}`).toEqual([id, part, 'passed']);
        expect(own(c) + (to === null ? 0 : c.shares[to] ?? 0)).toBe(before - part);
        w.companies[c.id]!.name = `Prima ${levels}`;
      }
    });

    it('or they do not come, whatever has become of those shares since, and it is said why; who leads it stays', () => {
      const others = mkPerson(w).id;
      const ways: [string, (c: Company) => void][] = [
        ['in a holding with others in it', (c) => into(mine('Con altri', [[others, 1]]).id, c, own(c) - 1)],
        ['given', (c) => { const son = bearChild(w, [me], w.day - 9_000); transferShares(w, c.id, me, son, own(c) - 1); syncBoard(w, c); }],
        ['sold', (c) => { transferShares(w, c.id, me, others, own(c) - 1); syncBoard(w, c); }],
        ['one short', (c) => { const m = Object.values(w.motions).find((one) => one.companyId === c.id && one.payload.sharesPermille !== undefined)!; transferShares(w, c.id, me, others, own(c) - Math.floor((m.payload.sharesPermille! * c.sharesOutstanding) / 1000) + 1); syncBoard(w, c); }],
      ];
      for (const [what, away] of ways) {
        const { c, id, m } = proposed();
        away(c);
        voted(c, m);
        expect([c.ceoId, c.shares[id] ?? 0], what).toEqual([me, 0]);
        expect(w.motions[m.id], what).toMatchObject({ status: 'void', voidWhy: 'partGone' });
        expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
        c.name = `Dopo ${what}`;
      }
    });

    it('is counted, when it is asked, on what the player has through those holdings too, and on no other', () => {
      const { c, id } = proposed(), all = own(c), whole = mine('Tutta mia').id, shared = mine('Con altri', [[mkPerson(w).id, 1]]).id;
      into(whole, c, all - 1);
      expect(toLead(c, id)).toMatchObject({ comes: true });
      expect(companyView(w, me, c.id).partThrough).toBeCloseTo((all - 1) / c.sharesOutstanding, 6);
      into(shared, c, all - 1, whole);
      expect(toLead(c, id)).toMatchObject({ comes: false, why: 'wantsPart' });
      expect(companyView(w, me, c.id).partThrough).toBeUndefined();
    });

    it('is as it was after two holdings have become one, or with a pact among relatives', () => {
      const { c, id, m, part } = proposed(), [one, other] = [mine('Una').id, mine('Altra').id];
      into(one, c, own(c) - 1);
      expect(applyCommand(w, { c: 'mergeHoldings', fromId: one, intoId: other })).toEqual({ ok: true });
      voted(c, m);
      expect([c.ceoId, c.shares[id]]).toEqual([id, part]);
    });
  });

  describe('for a relative who then is played', () => {
    /** A grown son hired by the search in a small company with a board; and the player has died, or retired, and he is played. */
    function heir(how: 'died' | 'retired'): { c: Company; son: Id } {
      const c = small('seed'), son = bearChild(w, [me], w.day - 11_000);
      setExtra(w.persons[son]!, 'upbringing', undefined);
      expect(hire(c, son)).toEqual({ ok: true });
      expect(c.execs.finance!.sought).toBe(true);
      transferShares(w, c.id, me, mkPerson(w).id, Math.round(0.1 * c.sharesOutstanding));
      mkBoard(w, c, [me, mkPerson(w).id, mkPerson(w).id]);
      w.wills[me] = { day: w.day, heirId: son, shares: {}, cash: [], rest: [[son, 1000]] };
      if (how === 'died') {
        w.persons[me]!.deathDay = w.day + 1;
        advanceDay(w);
        expect(applyCommand(w, { c: 'chooseHeir', personId: son })).toEqual({ ok: true });
      } else {
        w.persons[me]!.birthDay = w.day - 26_000;
        expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementView(w, me, son)!.tax })).toEqual({ ok: true });
      }
      expect(w.playerId).toBe(son);
      return { c, son };
    }

    it.each(['died', 'retired'] as const)('there is no part to ask of themself: they may propose themself (%s)', (how) => {
      const { c, son } = heir(how);
      expect(c.execs.finance).toMatchObject({ personId: son });
      expect(c.execs.finance!.sought).toBeUndefined();
      for (let i = 0; i < 400 && c.ceoId === me; i++) advanceDay(w);
      w.day += 400;
      expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: son })).toEqual({ ok: true });
    });

    it('nor in a game saved with the mark still there', () => {
      const { c } = heir('retired');
      c.execs.finance!.sought = true;
      const again = deserialize(serialize(w));
      expect(again.companies[c.id]!.execs.finance!.sought).toBeUndefined();
      delete c.execs.finance!.sought;
      expect(JSON.stringify(again)).toBe(JSON.stringify(w));
    });

    it('a vote open on him, on the terms he had asked, is on no terms once he is played', () => {
      const c = small('seed'), son = bearChild(w, [me], w.day - 11_000);
      setExtra(w.persons[son]!, 'upbringing', undefined);
      w.day += 1_000;
      appointCeo(w, c, mkPerson(w).id, 'resigned');
      w.day += 1_000;
      transferShares(w, c.id, me, mkPerson(w).id, Math.round(0.1 * c.sharesOutstanding));
      mkBoard(w, c, [me, mkPerson(w).id, mkPerson(w).id]);
      const { payM, sharesPermille } = toLead(c, son);
      expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: son, payM, sharesPermille })).toEqual({ ok: true });
      w.persons[me]!.birthDay = w.day - 26_000;
      expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementView(w, me, son)!.tax })).toEqual({ ok: true });
      const votes = Object.values(w.motions).filter(({ id, payload }) => payload.successorId === son && c.pendingMotionIds.includes(id));
      expect(votes).toHaveLength(1);
      expect(votes[0]!.payload).not.toHaveProperty('payM');
    });
  });

  it('is paid what was agreed, also if the post would usually pay a little more or less by then', () => {
    const grown = working({}, me);
    w.player!.insiderSince[grown.id] = w.day;
    appointCeo(w, grown, me, 'retired');
    const { id } = mkPerson(w);
    w.talent.push(id);
    const { payM } = toLead(grown, id);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: grown.id, kind: 'replaceCeo', personId: id, payM })).toEqual({ ok: true });
    expect([grown.ceoPayM, grown.ceoAsked]).toEqual([payM, payM]);
    w.persons[id]!.abilities = [...ABILITIES, ...ABILITIES].map(() => 0);
    for (let i = 0; i < 70; i++) advanceDay(w);
    expect(grown.ceoPayM).toBeGreaterThanOrEqual(payM);
  });
});

describe('who dislikes the player', () => {
  it('asks for more, and past a point does not come; the month’s few come as today', () => {
    const c = working({}, me);
    w.player!.insiderSince[c.id] = w.day;
    appointCeo(w, c, me, 'retired');
    const { id } = mkPerson(w);
    hireExec(w, working(), 'finance', id, false);
    const ask = () => answerOf(w, placeIn(w, c, 'finance'), id);
    const before = ask();
    likes(id, -20);
    const cooler = ask();
    expect(cooler.payM).toBeGreaterThan(before.payM);
    delete w.bonds[id];
    likes(id, -45);
    expect(ask()).toMatchObject({ comes: false, why: 'dislikes', unless: {} });
    const free = mkPerson(w).id;
    w.talent = [free];
    likes(free, -45);
    expect(candidatesFor(w, c, 'finance', me)).toEqual([free]);
    expect(answerOf(w, placeIn(w, c, 'finance'), free).comes).toBe(true);
  });
});

describe('looking for them, and hearing of it', () => {
  const asked = (more: Partial<SoughtQuery> = {}): SoughtQuery => ({ post: { kind: 'founding', sectorId: sector() }, among: 'market', name: '', sort: 'ability', onlyComing: false, offset: 0, limit: 100, ...more });
  const found = (name: string) => soughtView(w, me, asked({ name })).rows.map(({ person }) => person.id);

  it('the name of the company finds who is at its top or on its board, and words count in any order', () => {
    giant.name = 'Dòrica Tessuti';
    Object.assign(w.persons[head]!, { firstName: 'Mara', lastName: 'Palazzi' });
    const director = mkPerson(w, { firstName: 'Ugo', lastName: 'Verri' }).id;
    mkBoard(w, giant, [director, mkPerson(w).id]);
    expect(found('dorica')).toEqual(expect.arrayContaining([head, director]));
    expect(found('palazzi mara')).toEqual([head]);
    expect(found('dorica mara')).toEqual([head]);
    expect(found('tessuti dorica verri')).toEqual([director]);
    expect(found('dorica nessuno')).toEqual([]);
  });

  it('a company’s name lists who leads it first, then its executives, then who sits on its board, whatever the order asked', () => {
    giant.name = 'Dorica Tessuti';
    const [exec, chair, plain] = [1, 1, 0.9].map((skill) => mkPerson(w, { skill }).id) as [Id, Id, Id];
    hireExec(w, giant, 'finance', exec, false);
    mkBoard(w, giant, [plain, chair, head], chair);
    // Somebody else, called as the company is.
    const { id: namesake } = mkPerson(w, { firstName: 'Dorica', lastName: 'Neri', skill: 1 });
    w.talent.push(namesake);
    for (const sort of ['ability', 'pay', 'opinion'] as const) {
      const ids = soughtView(w, me, asked({ name: 'dorica', sort })).rows.map(({ person }) => person.id);
      expect(ids.slice(0, 2).sort()).toEqual([head, namesake].sort());
      expect(ids[2]).toBe(exec);
      expect(ids.slice(3).sort()).toEqual([plain, chair].sort());
    }
  });

  it('who only sits on boards is in the market too', () => {
    const { id } = mkPerson(w);
    expect(found('')).not.toContain(id);
    mkBoard(w, giant, [id, mkPerson(w).id]);
    expect(found('')).toContain(id);
    expect(found('')).not.toContain(me);
  });

  it('a relative who asks nothing is said to', () => {
    const c = working({ stage: 'idea' }, me);
    w.player!.insiderSince[c.id] = w.day;
    appointCeo(w, c, me, 'retired');
    const son = bearChild(w, [me], w.day - 9_000);
    setExtra(w.persons[son]!, 'upbringing', undefined);
    const page = soughtView(w, me, asked({ post: { kind: 'ceo', companyId: c.id }, among: 'known' }));
    expect(page.rows.find(({ person }) => person.id === son)).toMatchObject({ tie: 'relative', payM: 0, sharesPermille: 0, asksNothing: true });
    expect(page.rows.filter(({ tie }) => tie !== 'relative').every(({ asksNothing }) => asksNothing === undefined)).toBe(true);
  });

  it('the news says who has left which company for which, and it is the player’s', () => {
    likes(head, 90, true);
    const { payM, sharesPermille } = toFound(head);
    const { companyId } = applyCommand(w, { c: 'foundCompany', sectorId: sector(), name: 'Prova Nuova', capital: 4 * minCapital(w, sector()), lead: { personId: head, payM, sharesPermille }, poolPermille: 0, logo: null }) as { companyId: Id };
    const { firstName, lastName } = w.persons[head]!;
    const { rows } = newsView(w, me, 0, 20, true);
    expect(rows.find(({ kind }) => kind === 'ceoChanged')).toMatchObject({ data: { how: 'poached', leftName: `${firstName} ${lastName}`, leftId: head, toName: 'Prova Nuova', toId: companyId } });
    expect(rolesOf(w, head).some(({ kind }) => kind === 'ceo')).toBe(true);
  });
});
