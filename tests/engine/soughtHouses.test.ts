/** The search for people in a world of great families: who is at feud with that of the player, who is an ally, who has a company of theirs, and what becomes of one whose head has left. */
import { beforeEach, describe, expect, it } from 'vitest';
import { note, setTie } from '../../src/engine/bonds';
import { holdersOf, transferShares } from '../../src/engine/captable';
import { minCapital, placeToFound } from '../../src/engine/founding';
import { endTie, makeTie, tieBetween } from '../../src/engine/houseTies';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { bringKin } from '../../src/engine/people';
import { rolesOf } from '../../src/engine/roles';
import { beginWedding } from '../../src/engine/household';
import { relationOf } from '../../src/engine/kin';
import { deserialize, serialize } from '../../src/engine/save';
import { answerIfComing, answerOf, placeIn } from '../../src/engine/sought';
import type { Answer, Place } from '../../src/engine/sought';
import { appointCeo, hireExec, standingFor } from '../../src/engine/team';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { soughtView } from '../../src/engine/views';
import type { SoughtQuery } from '../../src/engine/viewTypes';
import { addHouses, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
let w: World, me: Id, mine: Id, laid: ReturnType<typeof addHouses>;
beforeEach(() => {
  w = withPlayer('large', { world: smallWorld(794, 0.05) });
  me = w.playerId!;
  w.day += 1;
  laid = addHouses(w);
  mine = w.dynasty!.familyId;
  for (const id of Object.keys(w.houses).map(Number)) if (![mine, laid.ally, laid.foe].includes(id)) delete w.houses[id];
  transfer(w, WORLD, me, 100 * M, 'seed');
});
const sector = () => w.pack.sectors[0]!.id;
/** To lead a company to be founded, that takes people so much better, or worse, than them. */
const answer = (id: Id, room = 1, change: Partial<Place> = {}): Answer =>
  answerOf(w, { ...placeToFound(w, me, sector())!, reach: standingFor(w, id, 'ceo') + room, appeal: 1, ...change }, id);
const why = (one: Answer) => (one.comes ? 'comes' : one.why);
const likes = (id: Id, value: number, isFriend = false): void => {
  w.player!.met[id] = w.day - 1_000;
  note(w, id, me, 'event', undefined, { weight: value, cardId: 'nuovaAmicizia' });
  const bond = w.bonds[id]!.find(({ to }) => to === me)!;
  bond.notes = bond.notes.map(([kind, , ...rest]) => [kind, w.day - 40, ...rest] as (typeof bond.notes)[number]);
  if (isFriend) setTie(w, id, 'friend', 'card');
};
/** One of that family, of age, who looks for no post and has none; not its head. */
const oneOf = (familyId: Id): Id => bringKin(w, { of: 'house', familyId, firstName: 'Lea', lastName: w.families[familyId]!.name, sex: 'f', birthDay: w.day - 13_000, traits: [] }).id;
const query = (more: Partial<SoughtQuery> = {}): SoughtQuery => ({ post: { kind: 'founding', sectorId: sector() }, among: 'market', name: '', sort: 'ability', onlyComing: false, offset: 0, limit: 100, ...more });

describe('who is of a family at feud with that of the player', () => {
  it('says no, whatever else, and that is the reason; not once there is peace', () => {
    const lea = oneOf(laid.foe);
    expect(answer(lea)).toMatchObject({ comes: false, why: 'feud', unless: {} });
    expect(answerIfComing(w, { ...placeToFound(w, me, sector())!, reach: 1, appeal: 1 }, lea)).toBeNull();
    endTie(w, tieBetween(w, mine, laid.foe)!, 'peace');
    expect(why(answer(lea))).toBe('comes');
  });

  it('also as a friend, unless they think so well of the player that they have a mind of their own', () => {
    const [cool, warm] = [oneOf(laid.foe), oneOf(laid.foe)];
    likes(cool, 25, true);
    likes(warm, 90, true);
    expect([cool, warm].map((id) => why(answer(id)))).toEqual(['feud', 'comes']);
  });

  it('is not asked of who is one of the month’s few, who has come forward, nor of who works there already', () => {
    const lea = oneOf(laid.foe), few = new Set([lea]);
    expect(why(answer(lea, 1, { few, monthly: few, comesAnyway: () => true }))).toBe('comes');
    const c = mkCompany(w, { ceoId: me, stage: 'mature' });
    hireExec(w, c, 'finance', lea, false);
    expect(why(answerOf(w, placeIn(w, c, 'ceo'), lea))).toBe('comes');
  });

  it('is told in the search with the name of the family; not of who has a company of theirs, whom no peace would move', () => {
    const lea = oneOf(laid.foe), [, foe] = laid.heads;
    hireExec(w, mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id }), 'finance', lea, false);
    const rowOf = (id: Id) => soughtView(w, me, query({ name: `${w.persons[id]!.firstName} ${w.persons[id]!.lastName}` })).rows.find(({ person }) => person.id === id)!.answer;
    expect(rowOf(lea)).toEqual({ comes: false, why: 'feud', unless: {}, house: { familyId: laid.foe, name: w.families[laid.foe]!.name } });
    expect(rowOf(foe)).toEqual({ comes: false, why: 'ownCompany', unless: {} });
  });
});

describe('who is of an allied family', () => {
  it('comes from as much further as the rule for ties says of every hiring, and no more', () => {
    const lea = oneOf(laid.ally), { reach } = w.pack.params.bonds.moves, { lean } = w.pack.params.houses.ties;
    const further = reach * lean, still = { comesAnyway: () => false };
    w.pack.params.search!.reach.mood = 0;
    // Nothing of fame: whoever is less known than the player comes from further for that.
    w.persons[lea]!.repIndustry = 1;
    expect(why(answer(lea, -0.9 * further, still))).toBe('comes');
    expect(why(answer(lea, -1.1 * further, still))).toBe('tooGood');
    endTie(w, tieBetween(w, mine, laid.ally)!, 'time');
    expect(why(answer(lea, -0.9 * further, still))).toBe('tooGood');
    makeTie(w, mine, laid.ally, 'alliance', 'asked');
    expect(why(answer(lea, -0.9 * further, still))).toBe('comes');
  });
});

describe('a widow, or a widower, of another great family is played', () => {
  it('finds their own people as relatives, those of the family they lead now too, and is at feud with whom that is', () => {
    const [ally] = laid.heads, [[spouse, brother]] = laid.children, founder = me, lea = oneOf(laid.foe), cousin = oneOf(laid.ally);
    w.persons[brother]!.birthDay = w.day - 25 * 366;
    w.persons[spouse]!.birthDay = w.day - 26 * 366;
    beginWedding(w, founder, spouse, { ownWorth: 0, warmth: 90 });
    const sister = bringKin(w, { familyId: mine, firstName: 'Ada', lastName: w.families[mine]!.name, sex: 'f', birthDay: w.day - 12_000, kin: { parents: [], partners: [], children: [] } }).id;
    w.wills[founder] = { day: w.day, heirId: spouse, shares: {}, cash: [], rest: [[spouse, 1000]] };
    w.persons[founder]!.deathDay = w.day + 1;
    advanceDay(w);
    expect(applyCommand(w, { c: 'chooseHeir', personId: spouse })).toEqual({ ok: true });
    me = w.playerId!;
    expect(me).toBe(spouse);
    transfer(w, WORLD, me, 100 * M, 'seed');
    for (const id of [ally, brother, cousin]) if (relationOf(w, me, id) === null) throw new Error(`${id} is nobody of theirs`);
    // What the month's few ask, and nothing more for having been sought by name.
    for (const id of [brother, cousin]) {
      expect(answer(id)).toMatchObject({ comes: true });
      expect(answer(id).sharesPermille).toBeLessThan(w.pack.params.search!.shares.least);
    }
    expect(why(answer(lea))).toBe('feud');
    // Of the family they lead, and no relative of theirs by blood or by marriage that anybody has written.
    expect(relationOf(w, me, sister)).toBeNull();
    expect(answer(sister)).toMatchObject({ comes: true });
    expect(answer(sister).sharesPermille).toBeGreaterThanOrEqual(w.pack.params.search!.shares.least);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('the head of a great family', () => {
  const found = (id: Id) => {
    const place = placeToFound(w, me, sector())!, { payM, sharesPermille } = answerOf(w, place, id);
    return applyCommand(w, { c: 'foundCompany', sectorId: sector(), name: 'Prova', capital: 6 * minCapital(w, sector()), lead: { personId: id, payM, sharesPermille }, poolPermille: 0, logo: null });
  };

  it('does not leave a company of which they have more than half', () => {
    const [ally] = laid.heads;
    likes(ally, 90, true);
    expect(why(answer(ally))).toBe('ownCompany');
  });

  it('with less than that may leave it for the player, and decides for the family as before; the company finds another, and it is no feud', () => {
    const [ally] = laid.heads, c = w.companies[laid.companyIds[0]]!;
    transferShares(w, c.id, ally, mkPerson(w).id, Math.round(0.2 * c.sharesOutstanding));
    w.persons[me]!.repIndustry = 1;
    likes(ally, 90, true);
    const before = w.houseTies.length;
    expect(found(ally)).toMatchObject({ ok: true });
    expect(c.ceoId).not.toBe(ally);
    expect(w.houses[laid.ally]!.headId).toBe(ally);
    expect(holdersOf(w, c.id).some(({ holderId }) => holderId === ally)).toBe(true);
    expect([tieBetween(w, mine, laid.ally)!.kind, w.houseTies.length]).toEqual(['alliance', before]);
    expect(checkInvariants(w)).toEqual([]);
    advanceDays(w, 60);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('a child of theirs who leads the company of the family may be asked, and another of the family takes it, never the one who leaves', () => {
    const [ally] = laid.heads, c: Company = w.companies[laid.companyIds[0]]!, lea = bringKin(w, {
      of: 'house', familyId: laid.ally, firstName: 'Lea', lastName: 'Prova', sex: 'f', birthDay: w.day - 11_000, traits: [], kin: { parents: [ally], partners: [], children: [] },
    }).id;
    w.persons[ally]!.kin!.children.push(lea);
    c.stage = 'mature';
    appointCeo(w, c, lea, 'resigned');
    w.persons[me]!.repIndustry = 1;
    likes(lea, 90, true);
    expect(found(lea)).toMatchObject({ ok: true });
    expect(c.ceoId).not.toBe(lea);
    expect(rolesOf(w, lea).filter(({ kind }) => kind === 'ceo').map(({ companyId }) => w.companies[companyId]!.name)).toEqual(['Prova']);
    advanceDays(w, 60);
    expect(c.ceoId).not.toBe(lea);
    expect(checkInvariants(w)).toEqual([]);
  });
});
