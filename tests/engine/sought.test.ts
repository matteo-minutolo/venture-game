/** Somebody for a post, chosen among everybody: who would come and why not, what they ask, and what comes of it. */
import { beforeEach, describe, expect, it } from 'vitest';
import { note, opinionOf, seenOpinion } from '../../src/engine/bonds';
import { addMonths, ymd } from '../../src/engine/calendar';
import { syncBoard } from '../../src/engine/board';
import { isFounder, issueShares, transferShares } from '../../src/engine/captable';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { leadersFor, leadProblem, minCapital, placeToFound } from '../../src/engine/founding';
import { checkInvariants } from '../../src/engine/invariants';
import { abilityStars } from '../../src/engine/knowledge';
import { transfer } from '../../src/engine/ledger';
import { SEARCH_OF_BEFORE } from '../../src/engine/migrations/search';
import { openMotion } from '../../src/engine/governance';
import { salaryFor } from '../../src/engine/pay';
import { settleDeath } from '../../src/engine/people';
import { isUnwanted } from '../../src/engine/placing';
import { voteOfAnyone } from '../../src/engine/meetings';
import { applyCommand } from '../../src/engine/player';
import { rolesOf, seatOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { passOn } from '../../src/engine/succession';
import { answerIfComing, answerOf, placeIn } from '../../src/engine/sought';
import type { Answer } from '../../src/engine/sought';
import { appointCeo, candidatesFor, hireExec, leaveAllPosts, standingFor, withinReach } from '../../src/engine/team';
import { foretelling } from '../../src/engine/traits';
import { advanceDay } from '../../src/engine/tick';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Command, Company, ExecArea, Id, World } from '../../src/engine/types';
import { soughtView } from '../../src/engine/views';
import type { SoughtQuery, SoughtView } from '../../src/engine/viewTypes';
import { addFamily, dropMotions, mkBoard, mkCompany, mkHolding, mkPerson, setSkill, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
const no = (error: string) => ({ ok: false, error });

/** A company that earns and lasts, led by somebody, with all its shares of `ownerId`, or of who has nothing to do with its work. */
function working(w: World, change: Partial<Company> = {}, ownerId = mkPerson(w, { birthDay: w.day - 27_000 }).id): Company {
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, revenueM: M, costsM: 0.8 * M, employees: 50, foundedDay: w.day - 3000, ceoSinceDay: w.day - 900, ...change });
  issueShares(w, c.id, ownerId, 10_000);
  transfer(w, WORLD, c.id, 60 * M, 'seed');
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 24), revenue: M, profit: 0.2 * M, cash: 60 * M, valuation: 0 });
  c.ceoPayM = salaryFor(w, c, c.ceoId, 'ceo');
  return c;
}

let w: World, me: Id, mine: Company, theirs: Company;
/** The player leads `mine`, which is theirs, and there is another as good: `theirs`. Ten years after the beginning: whoever has been met has been for long. */
beforeEach(() => {
  w = withPlayer('large');
  me = w.playerId!;
  w.persons[me]!.repIndustry = 0.5;
  mine = working(w, {}, me);
  w.player!.insiderSince[mine.id] = w.day;
  appointCeo(w, mine, me, 'retired');
  theirs = working(w);
  w.talent.push(...Array.from({ length: 20 }, () => mkPerson(w).id));
});

/** They think that well of the player, 0..100, and have for a year; a friend, if they are to be one. */
function likes(id: Id, value: number, isFriend = false): void {
  w.player!.met[id] = w.day - 400;
  note(w, id, me, 'event', undefined, { weight: value, cardId: 'nuovaAmicizia' });
  const bond = w.bonds[id]!.find(({ to }) => to === me)!;
  bond.notes = bond.notes.map(([kind, , ...rest]) => [kind, w.day - 40, ...rest] as (typeof bond.notes)[number]);
  if (isFriend) Object.assign(bond, { tie: 'friend', tieSince: w.day - 40 });
}
const forExec = (id: Id, area: ExecArea = 'finance'): Answer => answerOf(w, placeIn(w, mine, area), id);
const toFound = (id: Id): Answer => answerOf(w, placeToFound(w, me, w.pack.sectors[0]!.id)!, id);
const why = (answer: Answer) => (answer.comes ? 'comes' : answer.why);
const execAt = (c: Company, skill = 0.5): Id => {
  const { id } = mkPerson(w, { skill });
  hireExec(w, c, 'finance', id, false);
  return id;
};
const asked = (more: Partial<SoughtQuery> = {}): SoughtQuery =>
  ({ post: { kind: 'cLevel', companyId: mine.id, area: 'finance' }, among: 'market', name: '', sort: 'ability', onlyComing: false, offset: 0, limit: 100, ...more });

describe('who would come, and what they ask', () => {
  it('the month’s few would, on the very terms they have there', () => {
    const { id: sector } = w.pack.sectors[0]!;
    const leaders = leadersFor(w, me, sector);
    expect(leaders.length).toBeGreaterThan(0);
    for (const { personId, ...terms } of leaders) expect(toFound(personId)).toEqual({ ...terms, comes: true, leaves: null, seats: [] });
    const few = candidatesFor(w, mine, 'finance', me);
    expect(few.length).toBeGreaterThan(0);
    for (const id of few) expect(forExec(id)).toEqual({ comes: true, leaves: null, seats: [], payM: salaryFor(w, mine, id, 'finance'), sharesPermille: 0 });
  });

  it('who has a post asks for more than it pays, less the better they think of the player, and never less than that', () => {
    const id = execAt(theirs);
    const a = forExec(id);
    likes(id, 90, true);
    const b = forExec(id);
    const paid = salaryFor(w, theirs, id, 'finance');
    expect([a.comes, b.comes]).toEqual([true, true]);
    expect(a.payM).toBeGreaterThanOrEqual(paid * 1.3);
    expect(b.payM).toBeGreaterThan(paid);
    expect(b.payM).toBeLessThan(a.payM);
    expect(a).toMatchObject({ leaves: { companyId: theirs.id, kind: 'cLevel', area: 'finance' } });
  });

  it('what they are paid is told only where the player may read it', () => {
    const id = execAt(theirs);
    const before = forExec(id).payM;
    theirs.execs.finance!.salaryM *= 4;
    expect(forExec(id).payM).toBe(before);
    theirs.listed = true;
    expect(forExec(id).payM).toBeGreaterThan(4 * salaryFor(w, theirs, id, 'finance'));
  });

  it('somebody too good for the company comes for a friend, or for who is much more famous, and is told so', () => {
    const { id } = mkPerson(w, { repIndustry: 0.25 });
    // A little too good: what the month adds for no reason, and a tenth of a star more than the fame of the player brings them.
    const { reach } = w.pack.params.search!;
    const little = (): Answer => answerOf(w, { ...placeIn(w, mine, 'ceo'), reach: standingFor(w, id, 'ceo') - reach.mood - reach.fame * 2.1, comesAnyway: () => false }, id);
    const alone = little();
    expect(alone).toMatchObject({ comes: false, why: 'tooGood', unless: { friend: true } });
    const { fameStars } = (alone as Extract<Answer, { comes: false }>).unless;
    expect(fameStars).toBeGreaterThan(3);
    w.persons[me]!.repIndustry = (fameStars! - 1) / 4;
    expect(why(little())).toBe('comes');
    w.persons[me]!.repIndustry = (fameStars! - 1.5) / 4;
    expect(why(little())).toBe('tooGood');
    // The best of all come to an idea for a friend alone.
    const { id: best } = mkPerson(w, { skill: 1, repIndustry: 0.25 });
    w.persons[me]!.repIndustry = 1;
    expect(toFound(best)).toMatchObject({ comes: false, why: 'tooGood', unless: { friend: true } });
    w.persons[me]!.repIndustry = 0.5;
    likes(best, 70);
    expect(why(toFound(best))).toBe('tooGood');
    w.bonds[best]!.find(({ to }) => to === me)!.tie = 'friend';
    expect(why(toFound(best))).toBe('comes');
  });

  it('nobody goes to a worse company for a stranger, and a friend does', () => {
    const giant = working(w, { stage: 'mature', listed: true });
    const id = execAt(giant, 0.4);
    expect(toFound(id)).toMatchObject({ comes: false, why: 'betterPlace', unless: { friend: true } });
    likes(id, 80, true);
    expect(toFound(id)).toMatchObject({ comes: true, leaves: { companyId: giant.id } });
  });

  it('says no who has a company of their own, is a rival, too old, still studies or is there already', () => {
    const [founder, rival, old, there] = [mkPerson(w).id, execAt(theirs), mkPerson(w, { birthDay: w.day - 27_000 }).id, mkPerson(w).id];
    const own = mkCompany(w, { stage: 'seed', ceoId: founder });
    issueShares(w, own.id, founder, 100);
    likes(founder, 100, true);
    expect(why(toFound(founder))).toBe('ownCompany');
    // Whoever has founded it stays, however little of it is left to them.
    issueShares(w, own.id, mkPerson(w).id, 10_000);
    expect(why(toFound(founder))).toBe('ownCompany');
    likes(rival, 20);
    w.bonds[rival]!.find(({ to }) => to === me)!.tie = 'rival';
    expect(why(forExec(rival))).toBe('rival');
    expect(why(forExec(old))).toBe('tooOld');
    hireExec(w, mine, 'product', there, false);
    expect(why(forExec(there))).toBe('alreadyThere');
    // They may rise to lead it, as today, on the usual terms.
    expect(answerOf(w, placeIn(w, mine, 'ceo'), there)).toMatchObject({ comes: true, payM: salaryFor(w, mine, there, 'ceo'), leaves: { companyId: mine.id } });
  });

  it('who has the largest part of the company they work in does not leave it, through a holding of theirs either', () => {
    const boss = theirs.ceoId;
    expect(why(forExec(boss))).not.toBe('ownCompany');
    const big = working(w, { sharesOutstanding: 0 });
    issueShares(w, big.id, big.ceoId, 9_999);
    expect(why(forExec(big.ceoId))).toBe('betterPlace');
    issueShares(w, big.id, big.ceoId, 2);
    expect(why(forExec(big.ceoId))).toBe('ownCompany');
    const group = working(w);
    mkHolding(w, { ceoId: group.ceoId, holders: [[group.ceoId, 100]] });
    // To lead a holding is no work, and keeps nobody.
    expect(why(forExec(group.ceoId))).not.toBe('noTime');
  });

  it('is the same all month, and what they were told by the player’s doing counts at once', () => {
    const people = [...w.talent, ...Array.from({ length: 6 }, (_, i) => mkPerson(w, { skill: 0.5 + i / 12 }).id)];
    likes(people[0]!, 60);
    while (ymd(w.day).d !== 2) w.day += 1;
    const told = people.map((id) => toFound(id));
    w.day += 20;
    expect(people.map((id) => toFound(id))).toEqual(told);
    const { id: gem } = mkPerson(w, { skill: 0.9 });
    likes(gem, 80, true);
    expect(why(toFound(gem))).toBe('comes');
    note(w, gem, me, 'pushedOut');
    note(w, gem, me, 'dismissed');
    expect(opinionOf(w, gem, me)).toBeLessThan(30);
    expect(toFound(gem).comes).toBe(false);
  });
});

describe('the finer points of who would come', () => {
  /** The same post, for whom they are too good by that much: 0..1. */
  const above = (id: Id, by: number, place = placeIn(w, mine, 'ceo')): Answer => {
    return answerOf(w, { ...place, reach: standingFor(w, id, 'ceo') - by, comesAnyway: () => false }, id);
  };

  it('fame counts up to three stars of difference, less for an idea, and a relative of the player’s comes from no further than when they are put to work', () => {
    const { id } = mkPerson(w, { repIndustry: 0 });
    w.persons[me]!.repIndustry = 1;
    expect([above(id, 0.14).comes, above(id, 0.19).comes]).toEqual([true, false]);
    // To one still to be founded it brings them from much less far.
    const idea = placeToFound(w, me, w.pack.sectors[0]!.id)!;
    expect([above(id, 0.05, idea).comes, above(id, 0.1, idea).comes]).toEqual([true, false]);
    const { son } = addFamily(w);
    setExtra(w.persons[son]!, 'upbringing', undefined);
    expect(above(son, 0.2)).toMatchObject({ comes: false, why: 'tooGood', unless: {} });
  });

  it('whoever is sought by name for a new company asks for more of it than the month’s few: more the further they come from, and less as a friend', () => {
    const few = leadersFor(w, me, w.pack.sectors[0]!.id).map(({ personId }) => personId);
    const place = placeToFound(w, me, w.pack.sectors[0]!.id)!;
    const id = w.talent.find((one) => !few.includes(one))!;
    const { least, perReach, most, friendly } = w.pack.params.search!.shares;
    const usual = place.usual(id).sharesPermille;
    const asks = (by: number) => answerOf(w, { ...place, reach: standingFor(w, id, 'ceo') - by }, id).sharesPermille;
    expect([asks(-0.1), asks(0.1)]).toEqual([usual + least, usual + least + 0.1 * perReach]);
    expect(asks(0.9)).toBe(most);
    expect(answerOf(w, { ...place, few: new Set([id]) }, id).sharesPermille).toBe(usual);
    // A post in a company there is brings no part of it.
    expect(forExec(id).sharesPermille).toBe(0);
    likes(id, 100, true);
    const part = asks(0.1) - place.usual(id).sharesPermille;
    expect(part).toBeLessThan(0.8 * (least + 0.1 * perReach));
    expect(part).toBeGreaterThan((1 - friendly) * (least + 0.1 * perReach));
  });

  it('whoever still studies does not come', () => {
    const { son } = addFamily(w);
    setExtra(w.persons[son]!, 'upbringing', { school: 'state', since: w.day - 4_000, mentorId: null, years: [12, 0, 0], studies: { level: 'top', field: 'lead', until: w.day + 400 } });
    expect(why(forExec(son))).toBe('stillStudies');
  });

  it('a wrong done this month counts at once, a kindness from the next month on, and for who has just been met at once', () => {
    while (ymd(w.day).d !== 5) w.day += 1;
    const id = execAt(theirs), fresh = execAt(working(w));
    likes(id, 40);
    const before = forExec(id).payM;
    note(w, id, me, 'savedCompany');
    expect(forExec(id).payM).toBe(before);
    w.day += 31;
    expect(forExec(id).payM).toBeLessThan(before);
    const kinder = forExec(id).payM;
    note(w, id, me, 'hardDeal');
    expect(forExec(id).payM).toBeGreaterThan(kinder);
    const asStranger = forExec(fresh).payM;
    note(w, fresh, me, 'event', undefined, { weight: 60, cardId: 'nuovaAmicizia' });
    expect(forExec(fresh).payM).toBeLessThan(asStranger);
  });

  it('who leads a company and sits on its board by right has one seat more to follow once they lead it no more, and gives it up', () => {
    const id = theirs.ceoId;
    transferShares(w, theirs.id, Number(Object.keys(theirs.shares)[0]), id, 4_000);
    theirs.board = { size: 5, seats: [], chairId: null, chairSinceDay: null, investorRights: [] };
    syncBoard(w, theirs);
    expect(seatOf(theirs, id)).not.toBeNull();
    likes(id, 90, true);
    expect(toFound(id)).toMatchObject({ comes: true, leaves: { kind: 'ceo' }, seats: [{ companyId: theirs.id, kind: 'director' }] });
    // Also where it is asked again whether they have the time, as they come.
    const { payM } = answerOf(w, placeIn(w, mine, 'ceo'), id);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: mine.id, kind: 'replaceCeo', personId: id, payM })).toEqual({ ok: true });
    expect([mine.ceoId, seatOf(theirs, id)]).toEqual([id, null]);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('what comes of it', () => {
  const found = (id: Id, more = {}): Command => {
    const { payM, sharesPermille } = toFound(id);
    return { c: 'foundCompany', sectorId: w.pack.sectors[0]!.id, name: 'Prova', capital: 3 * minCapital(w, w.pack.sectors[0]!.id), lead: { personId: id, payM, sharesPermille, ...more }, poolPermille: 0, logo: null };
  };

  it('a new company is led by who had a post elsewhere, who has left it the same day and is replaced there', () => {
    const { id } = w.persons[theirs.ceoId]!;
    likes(id, 90, true);
    expect(leadersFor(w, me, w.pack.sectors[0]!.id).map(({ personId }) => personId)).not.toContain(id);
    expect(applyCommand(w, found(id, { payM: 1 }))).toEqual(no('termsChanged'));
    const { payM } = toFound(id);
    const result = applyCommand(w, found(id));
    expect(result).toMatchObject({ ok: true });
    const c = w.companies[(result as { companyId: Id }).companyId]!;
    expect([c.ceoId, c.ceoPayM]).toEqual([id, payM]);
    expect(theirs.ceoId).not.toBe(id);
    expect(rolesOf(w, id).filter(({ kind }) => kind === 'ceo').map(({ companyId }) => companyId)).toEqual([c.id]);
    expect(w.news.filter(({ personId, companyId }) => personId === theirs.ceoId && companyId === theirs.id)).toMatchObject([{ kind: 'ceoChanged', data: { how: 'poached' } }]);
    expect(checkInvariants(w)).toEqual([]);
    for (let i = 0; i < 70; i++) advanceDay(w);
    expect([c.ceoId, c.ceoPayM]).toEqual([id, payM]);
  });

  it('they give up the seats for which they would have no time, and are not sent back to one of theirs', () => {
    const id = execAt(theirs), other = working(w);
    transferShares(w, other.id, Number(Object.keys(other.shares)[0]), id, 4_000);
    other.board = { size: 3, seats: [], chairId: null, chairSinceDay: null, investorRights: [] };
    syncBoard(w, other);
    expect(seatOf(other, id)).toMatchObject({ kind: 'stake' });
    likes(id, 90, true);
    const answer = toFound(id);
    expect(answer).toMatchObject({ comes: true, seats: [{ companyId: other.id }] });
    const result = applyCommand(w, found(id));
    expect(result).toMatchObject({ ok: true });
    expect(rolesOf(w, id).filter(({ kind }) => kind !== 'shareholder')).toMatchObject([{ kind: 'ceo', companyId: (result as { companyId: Id }).companyId }]);
    expect(other.board.seats).toHaveLength(other.board.size);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('an executive comes on the terms shown, or it is said what has changed', () => {
    const id = execAt(theirs);
    const { payM } = forExec(id);
    const hire = (pay?: number): Command => ({ c: 'hireExec', companyId: mine.id, area: 'finance', personId: id, ...(pay !== undefined && { payM: pay }) });
    // Without the terms it is still for the month's few alone.
    expect(applyCommand(w, hire())).toEqual(no('notAllowed'));
    expect(applyCommand(w, hire(payM - 1))).toEqual(no('termsChanged'));
    expect(applyCommand(w, hire(payM))).toEqual({ ok: true });
    expect(mine.execs.finance).toMatchObject({ personId: id, salaryM: payM, chosen: true });
    expect([theirs.execs.finance, w.talent.includes(id)]).toEqual([null, false]);
    expect(checkInvariants(w)).toEqual([]);
    const dead = execAt(working(w));
    const offer = answerOf(w, placeIn(w, mine, 'product'), dead).payM;
    w.persons[dead]!.birthDay = w.day - 27_000;
    expect(applyCommand(w, { c: 'hireExec', companyId: mine.id, area: 'product', personId: dead, payM: offer })).toEqual(no('candidateGone'));
  });

  const lead = (id: Id): Command => ({ c: 'proposeMotion', companyId: mine.id, kind: 'replaceCeo', personId: id, payM: answerOf(w, placeIn(w, mine, 'ceo'), id).payM });

  it('where there is nobody to ask, they lead from today, and what was agreed holds as long as they do', () => {
    const id = theirs.ceoId;
    likes(id, 80, true);
    const cmd = lead(id) as { payM: number };
    expect(cmd.payM).toBeGreaterThan(salaryFor(w, mine, id, 'ceo'));
    expect(applyCommand(w, cmd as unknown as Command)).toEqual({ ok: true });
    expect([mine.ceoId, mine.ceoPayM, mine.ceoAsked]).toEqual([id, cmd.payM, cmd.payM]);
    for (let i = 0; i < 70; i++) advanceDay(w);
    expect([mine.ceoId, mine.ceoPayM]).toEqual([id, cmd.payM]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    appointCeo(w, mine, null, 'died');
    expect(mine.ceoAsked).toBeUndefined();
  });

  it('who asks for no more than the post pays is paid that, whatever it usually pays by then', () => {
    const id = w.talent[0]!;
    // The terms say something of that proposal alone.
    expect(applyCommand(w, { ...lead(id), kind: 'revokeIndependent' } as Command)).toEqual(no('notAllowed'));
    expect(mine.ceoId).toBe(me);
    expect(applyCommand(w, lead(id))).toEqual({ ok: true });
    expect([mine.ceoId, mine.ceoAsked, mine.ceoPayM]).toEqual([id, salaryFor(w, mine, id, 'ceo'), salaryFor(w, mine, id, 'ceo')]);
  });

  it('a board says no to who asks for more than the post pays, where the company could not pay it', () => {
    mkBoard(w, mine, [me, mkPerson(w).id, mkPerson(w).id]);
    const { id } = mkPerson(w, { skill: 1 });
    const seat = mine.board!.seats[1]!.personId;
    const votes = (payM: number, cash: number) => {
      const m = { ...openMotion(w, mine.id, 'replaceCeo', null, { successorId: id, payM }) };
      const till = w.cash[mine.id]!;
      [w.cash[mine.id], mine.history] = [cash, mine.history.map((point) => ({ ...point, profit: cash === 0 ? -M : 0.2 * M }))];
      const vote = voteOfAnyone(w, m, seat);
      w.cash[mine.id] = till;
      dropMotions(w);
      return vote;
    };
    const usual = salaryFor(w, mine, id, 'ceo');
    setSkill(w.persons[me]!, 0);
    expect([votes(usual, 60 * M), votes(2 * usual, 60 * M)]).toEqual(['yes', 'yes']);
    expect(votes(2 * usual, 0)).toBe('no');
  });

  it.each(['comes', 'too old by then', 'dead by then'])('with a board it is voted, and they come on that day if they still would (%s)', (what) => {
    const goes = what === 'comes';
    {
      const c = working(w, {}, me);
      appointCeo(w, c, me, 'retired');
      mkBoard(w, c, [me, mkPerson(w).id, mkPerson(w).id]);
      for (const role of w.roles[me]!) role.sinceDay = w.day - 1_000;
      c.ceoSinceDay = w.day - 1_000;
      const id = working(w).ceoId;
      likes(id, 90, true);
      const { payM } = answerOf(w, placeIn(w, c, 'ceo'), id);
      expect(soughtView(w, me, asked({ among: 'known', post: { kind: 'ceo', companyId: c.id } }))).toMatchObject({ road: 'vote' });
      expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: id, payM })).toEqual({ ok: true });
      const motion = w.motions[w.motionIds.at(-1)!]!;
      expect(motion).toMatchObject({ kind: 'replaceCeo', body: 'board', payload: { successorId: id, payM } });
      expect([c.ceoId, rolesOf(w, id).length]).toEqual([me, 1]);
      if (what === 'too old by then') w.persons[id]!.birthDay = w.day - 27_000;
      if (what === 'dead by then') {
        leaveAllPosts(w, id, 'died');
        w.persons[id]!.deathDay = w.day;
        settleDeath(w, id);
      }
      votedBy(c, motion.id, () => c.ceoId === me);
      expect([c.ceoId === id, c.ceoAsked]).toEqual([goes, goes ? payM : undefined]);
      if (goes) expect(c.ceoPayM).toBe(payM);
    }
  });
});

/** Every director says yes to it as soon as they may, and the days pass until it is carried out. */
function votedBy(c: Company, motionId: Id, waits: () => boolean): void {
  for (let i = 0; i < 200 && waits(); i++) {
    const motion = w.motions[motionId];
    if (motion !== undefined && w.day >= motion.votingFromDay) for (const { personId } of c.board!.seats) motion.votes[personId] ??= 'yes';
    advanceDay(w);
  }
}

describe('a company of the player’s that is still small', () => {
  /** A company they founded a while ago and lead, all theirs, at that stage; not on its first day unless said. */
  function small(stage: Company['stage'], ago = 40): Company {
    const { id: sectorId } = w.pack.sectors[0]!;
    const { companyId } = applyCommand(w, { c: 'foundCompany', sectorId, name: 'Prova', capital: 4 * minCapital(w, sectorId), lead: null, poolPermille: 0, logo: null }) as { companyId: Id };
    const c = w.companies[companyId]!;
    for (let i = 0; i < ago; i++) advanceDay(w);
    c.stage = stage;
    return c;
  }
  const toLead = (c: Company, id: Id): Answer => answerOf(w, placeIn(w, c, 'ceo'), id);
  const nominate = (c: Company, id: Id, more = {}): Command => {
    const { payM, sharesPermille } = toLead(c, id);
    return { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: id, payM, sharesPermille, ...more };
  };

  it('the fame of the player counts for it as for one still to be founded, and more as it grows', () => {
    const { id } = mkPerson(w, { repIndustry: 0 });
    w.persons[me]!.repIndustry = 1;
    const comes = (stage: Company['stage'], by: number) =>
      answerOf(w, { ...placeIn(w, { ...mine, stage }, 'ceo'), reach: standingFor(w, id, 'ceo') - by, comesAnyway: () => false }, id).comes;
    for (const [stage, near, far] of [['idea', 0.05, 0.1], ['seed', 0.05, 0.1], ['early', 0.1, 0.14], ['growth', 0.14, 0.19], ['mature', 0.14, 0.19]] as const) {
      expect([comes(stage, near), comes(stage, far)], stage).toEqual([true, false]);
    }
  });

  it('the fame of the player who leaves its lead brings nobody to it, nor of who might rise from a lower post', () => {
    const c = small('idea');
    const reaches = () => (['ceo', 'finance'] as const).map((post) => placeIn(w, c, post));
    w.persons[me]!.repIndustry = 0.5;
    const before = reaches();
    w.persons[me]!.repIndustry = 1;
    const [ceo, finance] = reaches();
    expect([ceo!.leadReach, finance!.leadReach]).toEqual([before[0]!.leadReach, before[1]!.leadReach]);
    // Whoever comes to work for them does come for it.
    expect(finance!.reach).toBeGreaterThan(before[1]!.reach + 0.1);
    c.stage = 'growth';
    expect(placeIn(w, c, 'ceo').leadReach).toBe(withinReach(w, c));
    // Too good for a company founded by anybody, and good enough for one led by somebody so famous: only as one of the month's few.
    c.stage = 'idea';
    const { leadReach } = placeIn(w, c, 'ceo');
    const between = Array.from({ length: 200 }, (_, i) => mkPerson(w, { skill: 0.5 + i / 500, repIndustry: 1 }).id).filter((id) => {
      const standing = standingFor(w, id, 'ceo');
      return standing > leadReach + 0.05 && standing < withinReach(w, c);
    });
    w.talent.push(...between);
    const few = candidatesFor(w, c, 'ceo', me);
    expect(between.length).toBeGreaterThan(few.length);
    for (const id of between) expect(toLead(c, id).comes, String(id)).toBe(few.includes(id));
  });

  it('who is sought to lead it asks what they would to lead one just founded, half of that part once it is young, and none once it has grown', () => {
    const c = small('idea');
    const few = [...candidatesFor(w, c, 'ceo', me), ...leadersFor(w, me, c.sectorId).map(({ personId }) => personId)];
    const id = w.talent.find((one) => !few.includes(one) && toFound(one).comes)!;
    const { payM, sharesPermille } = toFound(id);
    expect(sharesPermille).toBeGreaterThan(200);
    expect(toLead(c, id)).toMatchObject({ comes: true, payM });
    // How far they stand from it depends on the money it has.
    expect(Math.abs(toLead(c, id).sharesPermille - sharesPermille)).toBeLessThan(40);
    c.stage = 'seed';
    const seed = toLead(c, id).sharesPermille;
    expect(seed).toBeGreaterThan(200);
    c.stage = 'early';
    expect(toLead(c, id).sharesPermille).toBeGreaterThan(0.4 * seed);
    expect(toLead(c, id).sharesPermille).toBeLessThan(0.6 * seed);
    c.stage = 'growth';
    expect(toLead(c, id)).toMatchObject({ payM: salaryFor(w, c, id, 'ceo'), sharesPermille: 0 });
    // One of the month's few asks for the usual part, and an executive of it who rises for as much as whoever is sought.
    c.stage = 'idea';
    w.talent = Array.from({ length: 5 }, () => mkPerson(w, { skill: 0.2 }).id);
    const [one] = candidatesFor(w, c, 'ceo', me);
    expect(toLead(c, one!).sharesPermille).toBeLessThanOrEqual(120);
    const { id: exec } = mkPerson(w);
    hireExec(w, c, 'product', exec, false).sought = true;
    expect(toLead(c, exec)).toMatchObject({ comes: true, leaves: { companyId: c.id } });
    expect(toLead(c, exec).sharesPermille).toBeGreaterThan(200);
  });

  it.each([['a month after', 40], ['on the very day', 0]])('they come to lead it %s for the terms shown, and the part is given out of the player’s own', (_, ago) => {
    const c = small('idea', ago);
    const id = theirs.ceoId;
    likes(id, 90, true);
    const { payM, sharesPermille } = toLead(c, id);
    expect(sharesPermille).toBeGreaterThan(0);
    const total = c.sharesOutstanding, due = Math.floor((sharesPermille * total) / 1000);
    expect(applyCommand(w, nominate(c, id, { sharesPermille: undefined }))).toEqual(no('termsChanged'));
    expect(applyCommand(w, nominate(c, id, { sharesPermille: sharesPermille - 1 }))).toEqual(no('termsChanged'));
    expect(applyCommand(w, nominate(c, id))).toEqual({ ok: true });
    expect([c.ceoId, c.ceoPayM]).toEqual([id, payM]);
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    if (ago === 0) {
      // Not on the first day, or they would count as one of its founders.
      expect(c.shares).toEqual({ [me]: total });
      advanceDay(w);
    }
    expect(c.shares).toEqual({ [me]: total - due, [id]: due });
    expect(isFounder(w, c, id)).toBe(false);
    for (let i = 0; i < 70; i++) advanceDay(w);
    expect([c.ceoId, c.ceoPayM, c.shares[id]]).toEqual([id, payM, due]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('nobody who is too good to lead it comes as one of its executives, to lead it a month later: but for one of the month’s few, as today', () => {
    const c = small('idea');
    // Good at leading, and at nothing else; the few of a month are drawn, and these are not among them.
    const gems = Array.from({ length: 6 }, () => mkPerson(w).id);
    for (const one of gems) w.persons[one]!.abilities = [...ABILITIES, ...ABILITIES].map((ability) => (ability === 'lead' ? 1 : 0));
    w.talent.push(...gems);
    const id = gems.find((one) => !candidatesFor(w, c, 'finance', me).includes(one))!;
    const place = placeIn(w, c, 'finance');
    expect(standingFor(w, id, 'finance')).toBeLessThan(place.reach);
    expect(standingFor(w, id, 'ceo')).toBeGreaterThan(place.reach);
    expect(answerOf(w, place, id)).toMatchObject({ comes: false, why: 'tooGood', unless: { friend: true } });
    w.talent = [id];
    expect(answerOf(w, placeIn(w, c, 'finance'), id)).toMatchObject({ comes: true, payM: salaryFor(w, c, id, 'finance') });
  });

  it('where others are asked it is given on the day of the vote', () => {
    const c = small('seed');
    transferShares(w, c.id, me, mkPerson(w).id, 1_000);
    mkBoard(w, c, [me, mkPerson(w).id, mkPerson(w).id]);
    for (const role of w.roles[me]!) if (role.companyId === c.id) role.sinceDay = w.day - 1_000;
    c.ceoSinceDay = w.day - 1_000;
    for (const seat of c.board!.seats) if (seat.personId === me) seat.sinceDay = w.day - 1_000;
    const { ceoId: id } = theirs;
    likes(id, 90, true);
    const { payM, sharesPermille } = toLead(c, id);
    expect(applyCommand(w, nominate(c, id))).toEqual({ ok: true });
    const motion = w.motions[w.motionIds.at(-1)!]!;
    expect(motion.payload).toMatchObject({ successorId: id, payM, sharesPermille });
    expect(c.shares[id]).toBeUndefined();
    votedBy(c, motion.id, () => c.ceoId === me);
    expect(c.ceoId).toBe(id);
    expect(c.shares[id]).toBe(Math.floor((sharesPermille * c.sharesOutstanding) / 1000));
    expect(checkInvariants(w)).toEqual([]);
  });

  it('nobody comes for a part that the player has not to give', () => {
    const c = small('seed');
    const { ceoId: id } = theirs;
    likes(id, 90, true);
    transferShares(w, c.id, me, mkPerson(w).id, Math.round(0.95 * c.sharesOutstanding));
    expect(toLead(c, id)).toMatchObject({ comes: false, why: 'wantsPart' });
  });
});

describe('what was promised to who leads', () => {
  const promised = (): Id => {
    const { id } = mkPerson(w);
    appointCeo(w, mine, id, 'resigned');
    [mine.ceoPayM, mine.ceoAsked] = [5 * M, 5 * M];
    return id;
  };

  it('ends with their post, whichever way they leave it', () => {
    for (const how of ['dismissed', 'resigned', 'retired', 'died', 'poached'] as const) {
      promised();
      appointCeo(w, mine, null, how);
      expect(mine.ceoAsked, how).toBeUndefined();
    }
  });

  it('gives way to a pay that is voted', () => {
    mkBoard(w, mine, [me, mkPerson(w).id, mkPerson(w).id], me);
    promised();
    const motion = openMotion(w, mine.id, 'ceoPay', me, { payM: 2_000_00, ceoId: mine.ceoId });
    votedBy(mine, motion.id, () => mine.ceoPayM === 5 * M);
    expect([mine.ceoPayM, mine.ceoAsked]).toEqual([2_000_00, undefined]);
    dropMotions(w);
    [mine.ceoPayM, mine.ceoAsked] = [3 * M, 5 * M];
    const again = openMotion(w, mine.id, 'ceoPay', null, { payM: 5 * M, ceoId: mine.ceoId });
    votedBy(mine, again.id, () => mine.ceoPayM === 3 * M);
    expect([mine.ceoPayM, mine.ceoAsked]).toEqual([5 * M, 5 * M]);
  });

  it('counts for nothing where the post usually pays more', () => {
    promised();
    mine.ceoAsked = 1;
    while (ymd(w.day).d !== 1) advanceDay(w);
    expect(mine.ceoPayM).toBeGreaterThan(1_000_00);
  });

  it('is nothing to an heir who leads and is played now', () => {
    const { son } = addFamily(w);
    appointCeo(w, mine, son, 'resigned');
    mine.ceoAsked = 9_000_00;
    passOn(w, son, 'retired');
    expect(mine.ceoAsked).toBeUndefined();
  });

  it.each([0, -5, 1.5, '3', null, 1e15])('a save with %s for it does not open', (amount) => {
    promised();
    mine.ceoAsked = amount as number;
    expect(() => deserialize(serialize(w))).toThrow();
  });

  it('of the player it is what they were granted for themself (see mandate.test.ts), and the save opens', () => {
    [mine.ceoPayM, mine.ceoAsked] = [5_000_00, 5_000_00];
    expect(checkInvariants(w)).toEqual([]);
    expect(deserialize(serialize(w)).companies[mine.id]!.ceoAsked).toBe(5_000_00);
  });
});

describe('people with the name of somebody real', () => {
  it('are taken like anybody, and nothing else is made up about them', () => {
    const id = theirs.ceoId;
    w.identities = { packId: 'finto', title: 'Nomi finti', companies: {}, personIds: [id], familyIds: [w.persons[id]!.familyId], drawnNames: {}, taken: [] } as unknown as World['identities'];
    likes(id, 90, true);
    const before = structuredClone(w.persons[id]!);
    const { payM } = forExec(id);
    expect(applyCommand(w, { c: 'hireExec', companyId: mine.id, area: 'finance', personId: id, payM })).toEqual({ ok: true });
    expect(w.persons[id]).toEqual(before);
    const told = w.news.filter(({ personId, data }) => personId === id || data.name === `${before.firstName} ${before.lastName}`);
    expect(told.map(({ kind }) => kind)).toEqual(['execHired']);
  });
});

describe('the list', () => {
  it('has everybody at work or looking for it, a page at a time, in the order asked', () => {
    const all = soughtView(w, me, asked());
    expect(all.total).toBe(new Set([...w.talent, theirs.ceoId]).size);
    expect(all).toMatchObject({ road: 'atOnce', coming: all.rows.filter(({ answer }) => answer.comes).length });
    const looks = all.rows.map(({ person: { id } }) => abilityStars(w, me, id, 'finance')).map(({ low, high }) => low + high);
    expect(looks).toEqual([...looks].sort((a, b) => b - a));
    const pays = soughtView(w, me, asked({ sort: 'pay' })).rows.map(({ payM }) => payM);
    expect(pays).toEqual([...pays].sort((a, b) => a - b));
    expect([...soughtView(w, me, asked({ limit: 7 })).rows, ...soughtView(w, me, asked({ offset: 7 })).rows]).toEqual(all.rows);
    expect(soughtView(w, me, asked({ onlyComing: true })).total).toBe(all.coming);
  });

  it('finds a name whatever its accents, and those the player knows', () => {
    const { id } = mkPerson(w, { firstName: 'Niccolò', lastName: "Dell'Òrto" });
    w.talent.push(id);
    expect(soughtView(w, me, asked({ name: 'niccolo dell’orto' })).rows.map(({ person }) => person.id)).toEqual([id]);
    expect(soughtView(w, me, asked({ among: 'known' })).rows.some(({ person }) => person.id === id)).toBe(false);
    likes(id, 50);
    expect(soughtView(w, me, asked({ among: 'known', sort: 'opinion' })).rows[0]).toMatchObject({ person: { id }, opinion: seenOpinion(w, id)!.value, tie: null });
  });

  it('is empty where the player has no say, and changes nothing in the world', () => {
    const before = serialize(w);
    expect(soughtView(w, me, asked({ post: { kind: 'cLevel', companyId: theirs.id, area: 'finance' } })).rows).toEqual([]);
    expect(soughtView(w, me, asked({ post: { kind: 'ceo', companyId: theirs.id } })).rows).toEqual([]);
    expect(soughtView(w, me, asked({ post: { kind: 'founding', sectorId: 'nessuno' } })).rows).toEqual([]);
    for (const post of [{ kind: 'founding', sectorId: w.pack.sectors[0]!.id }, { kind: 'ceo', companyId: mine.id }] as const) expect(soughtView(w, me, asked({ post })).total).toBeGreaterThan(0);
    expect(serialize(w)).toBe(before);
  });
});

it('what is told is what the command takes, in a world with everybody in it, whatever the player does not know of them', () => {
  const world = withPlayer('large', { world: smallWorld(5, 0.15) });
  for (let i = 0; i < 100; i++) advanceDay(world);
  const player = world.playerId!;
  world.persons[player]!.repIndustry = 0.9;
  for (const id of Object.keys(world.persons).map(Number).filter((one) => one !== player).slice(0, 60)) note(world, id, player, 'savedCompany');
  const { id: sectorId } = world.pack.sectors[1]!;
  const place = placeToFound(world, player, sectorId)!;
  let left = 0;
  for (const among of ['known', 'market'] as const) {
    for (let offset = 0, total = 1; offset < total; offset += 100) {
      const page = foretelling(player, () => soughtView(world, player, asked({ post: { kind: 'founding', sectorId }, among, offset })));
      total = page.total;
      const coming = page.rows.filter(({ answer }) => answer.comes);
      for (const row of coming.slice(0, 5)) expect(answerIfComing(world, place, row.person.id)).toEqual(answerOf(world, place, row.person.id));
      for (const { person: { id }, answer } of page.rows) expect(answerIfComing(world, place, id) !== null).toBe(answer.comes);
      for (const { person: { id }, payM, sharesPermille, answer } of page.rows) {
        expect(leadProblem(world, player, sectorId, { personId: id, payM, sharesPermille })).toBe(answer.comes ? null : 'candidateGone');
        if (answer.comes && answer.leaves !== null) left += 1;
        if (!answer.comes) expect(answerOf(world, place, id)).toMatchObject({ why: answer.why });
      }
    }
  }
  expect(left).toBeGreaterThan(10);
  // As many as there is money for are taken from where they are, one after the other, and the world holds together.
  transfer(world, WORLD, player, 100 * M, 'seed');
  for (let n = 1; n <= 12; n++) {
    const all: SoughtView[] = [];
    for (let offset = 0; offset === all.length; offset += 100) all.push(...soughtView(world, player, asked({ post: { kind: 'founding', sectorId }, onlyComing: true, sort: n % 2 === 0 ? 'ability' : 'pay', offset })).rows);
    const row = all.find(({ answer }) => answer.comes && answer.leaves !== null)!;
    expect(applyCommand(world, {
      c: 'foundCompany', sectorId, name: `Prova ${'abcdefghijkl'[n - 1]}`, capital: minCapital(world, sectorId), poolPermille: 0, logo: null,
      lead: { personId: row.person.id, payM: row.payM, sharesPermille: row.sharesPermille },
    })).toMatchObject({ ok: true });
    expect(checkInvariants(world)).toEqual([]);
    advanceDay(world);
  }
}, 60_000);

it('a grown child comes as when they are put to work, also to a post too high for them, and keeps in mind a wish denied', () => {
  const son = bearChild(w, [me], w.day - 9_000);
  setSkill(w.persons[son]!, 0);
  setExtra(w.persons[son]!, 'traits', []);
  setExtra(w.persons[son]!, 'upbringing', undefined);
  const row = soughtView(w, me, asked({ among: 'known', post: { kind: 'ceo', companyId: mine.id } })).rows.find(({ person }) => person.id === son)!;
  expect(row).toMatchObject({ tie: 'relative', answer: { comes: true, isEarly: true } });
  expect(applyCommand(w, { c: 'hireExec', companyId: mine.id, area: 'finance', personId: son, payM: forExec(son).payM })).toEqual({ ok: true });
  expect(w.persons[son]!.placed).toMatchObject({ companyId: mine.id });
  // Some want another life, and some do not: whoever does keeps it in mind.
  const denied = (id: Id) => (w.bonds[id] ?? []).flatMap(({ notes }) => notes).filter(([kind]) => kind === 'wishDenied').length;
  expect(denied(son)).toBe(isUnwanted(w, son) ? 1 : 0);
  const others = Array.from({ length: 12 }, () => bearChild(w, [me], w.day - 9_000));
  for (const id of others) setExtra(w.persons[id]!, 'upbringing', undefined);
  // It is said before they are chosen.
  const told = soughtView(w, me, asked({ among: 'known', post: { kind: 'ceo', companyId: mine.id } })).rows.filter(({ person, answer }) => others.includes(person.id) && answer.comes);
  expect(told.length).toBeGreaterThan(0);
  for (const { person, answer } of told) expect(answer.comes && answer.isUnwanted === true, person.name).toBe(isUnwanted(w, person.id));
  const other = others.find((id) => isUnwanted(w, id))!;
  setSkill(w.persons[other]!, 0);
  const { id: sectorId } = w.pack.sectors[0]!;
  const { payM, sharesPermille } = toFound(other);
  const born = applyCommand(w, { c: 'foundCompany', sectorId, name: 'Di famiglia', capital: minCapital(w, sectorId), lead: { personId: other, payM, sharesPermille }, poolPermille: 0, logo: null }) as { companyId: Id };
  expect(w.persons[other]!.placed).toMatchObject({ companyId: born.companyId });
  expect(denied(other)).toBe(1);
  const last = others.find((id) => isUnwanted(w, id) && id !== other)!;
  expect(applyCommand(w, { c: 'proposeMotion', companyId: mine.id, kind: 'replaceCeo', personId: last, payM: answerOf(w, placeIn(w, mine, 'ceo'), last).payM })).toEqual({ ok: true });
  expect(denied(last)).toBe(1);
});

it('a game begun before the search goes by a copy of its numbers, and its save is not touched', () => {
  expect(loadDataPack(rawFittizioIt).params.search).toEqual(SEARCH_OF_BEFORE);
  const old = smallWorld(3, 0.1);
  delete old.pack.params.search;
  const text = serialize(old);
  const again = deserialize(text), today = smallWorld(3, 0.1);
  expect(serialize(again)).toBe(text);
  for (let i = 0; i < 100; i++) [again, today].forEach(advanceDay);
  expect(again.pack.params.search).toBeUndefined();
  expect({ ...again, pack: null }).toEqual({ ...today, pack: null });
  const id = theirs.ceoId;
  const before = forExec(id);
  delete w.pack.params.search;
  expect(forExec(id)).toEqual(before);
}, 60_000);
