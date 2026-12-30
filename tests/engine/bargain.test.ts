/** Bargaining with whoever is to be hired: what they say to the terms the player names, what a yes looks like beforehand, and what holds once it is agreed. */
import { beforeEach, describe, expect, it } from 'vitest';
import { agreedWith, areTalksShut, bargainRules, checkTalks, mindOf, patienceOf, talksOf, whysOf } from '../../src/engine/bargain';
import { note, opinionOf } from '../../src/engine/bonds';
import { addMonths, isoFromDay, ymd } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { stepCompanyMonth } from '../../src/engine/financials';
import { leadersFor } from '../../src/engine/founding';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { BARGAIN_OF_BEFORE } from '../../src/engine/migrations/bargain';
import { EXEC_AREAS, salaryFor } from '../../src/engine/pay';
import { placesFor } from '../../src/engine/placing';
import { applyCommand } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { deserialize, serialize } from '../../src/engine/save';
import { matterOf } from '../../src/engine/sought';
import { passOn } from '../../src/engine/succession';
import { appointCeo, candidatesFor, hireExec, leaveAllPosts } from '../../src/engine/team';
import { advanceDay, buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { AskTerms, Company, CommandResult, Id, SoughtPost, Talks, World } from '../../src/engine/types';
import { bargainView, leadersView, soughtView, talksShutView, talksView } from '../../src/engine/views';
import { candidatesView } from '../../src/engine/views/career';
import type { SoughtView } from '../../src/engine/viewTypes';
import { addFamily, mkBoard, mkCompany, mkPerson, withPlayer } from './helpers';

const M = 1_000_000_00;
const no = (error: string) => ({ ok: false, error });
const OK = { ok: true };

function working(w: World, change: Partial<Company>, ownerId: Id): Company {
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, revenueM: M, costsM: 0.8 * M, employees: 50, foundedDay: w.day - 3000, ceoSinceDay: w.day - 900, ...change });
  issueShares(w, c.id, ownerId, 10_000);
  transfer(w, WORLD, c.id, 60 * M, 'seed');
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 24), revenue: M, profit: 0.2 * M, cash: 60 * M, valuation: 0 });
  c.ceoPayM = salaryFor(w, c, c.ceoId, 'ceo');
  return c;
}

let w: World, me: Id, mine: Company;
let forFinance: SoughtPost, toLead: SoughtPost, toFound: SoughtPost;
/** The player leads `mine`, which is all theirs, on the first of a month; there is a pool of people looking for a post. */
beforeEach(() => {
  w = withPlayer('large');
  while (ymd(w.day).d !== 1) w.day += 1;
  me = w.playerId!;
  w.persons[me]!.repIndustry = 0.5;
  mine = working(w, {}, me);
  w.player!.insiderSince[mine.id] = w.day;
  appointCeo(w, mine, me, 'retired');
  w.talent.push(...Array.from({ length: 40 }, () => mkPerson(w).id));
  forFinance = { kind: 'cLevel', companyId: mine.id, area: 'finance' };
  toLead = { kind: 'ceo', companyId: mine.id };
  toFound = { kind: 'founding', sectorId: w.pack.sectors[0]!.id };
});

const { room: { hire: ROOM }, named: { hire: NAMED } } = rawFittizioIt.params.bargain;
/** The part of what they first ask that is `off` of it less. */
const less = ({ payM, sharesPermille }: AskTerms, off: number): AskTerms => ({ payM: Math.round(payM * (1 - off)), sharesPermille: Math.round(sharesPermille * (1 - off)) });
const name = (post: SoughtPost, personId: Id, terms: AskTerms): CommandResult => applyCommand(w, { c: 'nameTerms', post, personId, ...terms });
const first = (post: SoughtPost, id: Id): AskTerms => matterOf(w, post, id)!.first;
/** How much of what they ask first they would give up, 0..1: what the player is never told. */
const gives = (post: SoughtPost, id: Id): number => ROOM * mindOf(w, matterOf(w, post, id)!);
/** How much beyond that they bear to be asked, as a part of the same. */
const bears = (post: SoughtPost, id: Id): number => ROOM * patienceOf(w, matterOf(w, post, id)!);
const row = (post: SoughtPost, id: Id): SoughtView | undefined =>
  soughtView(w, me, { post, among: 'market', name: '', sort: 'ability', onlyComing: false, offset: 0, limit: 100 }).rows.find(({ person }) => person.id === id);
const coming = (post: SoughtPost): Id[] =>
  soughtView(w, me, { post, among: 'market', name: '', sort: 'ability', onlyComing: true, offset: 0, limit: 100 }).rows.map(({ person }) => person.id);
const nextMonth = () => { do w.day += 1; while (ymd(w.day).d !== 1); };
/** A copy of the world in which something is tried, and forgotten. */
function trying<T>(work: () => T): T {
  const kept = [w, mine] as const;
  w = structuredClone(w);
  mine = w.companies[mine.id]!;
  try { return work(); } finally { [w, mine] = kept; }
}
/** The same where it is only talked about: of the world nothing else changes, and hundreds are tried. */
function saying<T>(work: () => T): T {
  const { player, bonds } = w;
  Object.assign(w, structuredClone({ player, bonds }));
  try { return work(); } finally { Object.assign(w, { player, bonds }); }
}

describe('what they say', () => {
  it('yes to what is not under what they have in mind, and that is what they ask from then on, everywhere', () => {
    const [id] = coming(forFinance) as [Id];
    const asked = first(forFinance, id), named = less(asked, gives(forFinance, id) - 0.005);
    expect(row(forFinance, id)).toMatchObject(asked);
    expect(name(forFinance, id, named)).toEqual(OK);
    expect(agreedWith(w, forFinance, id)).toEqual(named);
    expect(row(forFinance, id)).toMatchObject({ ...named, isAgreed: true, answer: { comes: true } });
    expect(bargainView(w, me, forFinance, id)).toMatchObject({ first: asked, theirs: named, mine: named, roundsLeft: 1, block: null });
    expect(applyCommand(w, { c: 'hireExec', companyId: mine.id, area: 'finance', personId: id, payM: asked.payM })).toEqual(no('termsChanged'));
    expect(applyCommand(w, { c: 'hireExec', companyId: mine.id, area: 'finance', personId: id, payM: named.payM })).toEqual(OK);
    expect(mine.execs.finance).toMatchObject({ personId: id, salaryM: named.payM });
    expect(talksOf(w, forFinance, id)).toBeNull();
    expect(checkInvariants(w)).toEqual([]);
  });

  it('comes some of the way, never under what they have in mind, to who is a little beyond it; and leaves when it is too much', () => {
    let halfway = 0, left = 0;
    for (const id of coming(forFinance)) {
      const asked = first(forFinance, id), mind = gives(forFinance, id);
      saying(() => {
        name(forFinance, id, less(asked, mind + 0.9 * bears(forFinance, id)));
        const { theirs } = talksOf(w, forFinance, id)!;
        expect(theirs.payM).toBeLessThan(asked.payM);
        expect(theirs.payM).toBeGreaterThanOrEqual(Math.floor(asked.payM * (1 - mind)));
        expect(areTalksShut(w, forFinance, id)).toBe(false);
        halfway++;
      });
      saying(() => {
        expect(name(forFinance, id, less(asked, mind + 1.1 * bears(forFinance, id)))).toEqual(OK);
        expect(areTalksShut(w, forFinance, id)).toBe(true);
        expect(agreedWith(w, forFinance, id)).toBeNull();
        left++;
      });
    }
    expect(Math.min(halfway, left)).toBeGreaterThan(10);
  });

  it('two rounds, then take it or leave it', () => {
    const [id] = coming(forFinance) as [Id];
    const asked = first(forFinance, id), beyond = less(asked, gives(forFinance, id) + 0.3 * bears(forFinance, id));
    expect(name(forFinance, id, beyond)).toEqual(OK);
    expect(name(forFinance, id, beyond)).toEqual(OK);
    const { theirs } = talksOf(w, forFinance, id)!;
    expect(bargainView(w, me, forFinance, id)).toMatchObject({ theirs, roundsLeft: 0, block: 'talksSpent' });
    expect(name(forFinance, id, beyond)).toEqual(no('talksSpent'));
    // To leave it there is to have talked about it: not to begin again.
    expect(trying(() => [applyCommand(w, { c: 'leaveTalks', post: forFinance, personId: id }), name(forFinance, id, beyond)])).toEqual([OK, no('talksShut')]);
    expect(applyCommand(w, { c: 'hireExec', companyId: mine.id, area: 'finance', personId: id, ...{ payM: theirs.payM } })).toEqual(OK);
  });

  it('the same whenever it is asked in a season, however often, from a save, and whatever else is asked before', () => {
    const [id, other] = coming(forFinance) as [Id, Id];
    const named = less(first(forFinance, id), 0.08);
    const said = () => trying(() => [name(forFinance, id, named), w.player!.talks]);
    const today = said();
    for (let i = 0; i < 5; i++) bargainView(w, me, forFinance, id, named);
    expect(said()).toEqual(today);
    trying(() => {
      w = deserialize(serialize(w));
      expect([name(forFinance, id, named), w.player!.talks]).toEqual(today);
    });
    trying(() => {
      name(forFinance, other, less(first(forFinance, other), 0.05));
      name(forFinance, id, named);
      expect(talksOf(w, forFinance, id)).toEqual((today[1] as unknown[])[0]);
    });
    const mind = mindOf(w, matterOf(w, forFinance, id)!);
    // Any other post of the same company is the same thing to them, and next season is another.
    expect(mindOf(w, { ...matterOf(w, forFinance, id)!, post: toLead })).toBe(mind);
    const seasons = new Set([1, 2, 3, 4].map((n) => { const day = addMonths(w.day, 3 * n); return mindOf(w, { ...matterOf(w, forFinance, id)!, since: day }); }));
    expect(seasons.size).toBe(4);
  });

  it('who leaves is not there until next month, on any road, and keeps it a little in mind', () => {
    const few = candidatesFor(w, mine, 'finance', me)[0]!, lead = leadersFor(w, me, w.pack.sectors[0]!.id)[0]!.personId;
    w.player!.met[few] = w.day - 400;
    const before = opinionOf(w, few, me);
    expect(name(forFinance, few, less(first(forFinance, few), 0.6))).toEqual(OK);
    expect(opinionOf(w, few, me)).toBeLessThan(before - 3);
    expect(opinionOf(w, few, me)).toBeGreaterThan(before - 15);
    expect(row(forFinance, few)!.answer).toEqual({ comes: false, why: 'noDeal', unless: {} });
    expect(coming(forFinance)).not.toContain(few);
    // For another area of the same company neither.
    expect(row({ kind: 'cLevel', companyId: mine.id, area: 'product' }, few)!.answer).toMatchObject({ why: 'noDeal' });
    expect(name(forFinance, few, first(forFinance, few) ?? { payM: 1, sharesPermille: 0 })).toEqual(no('talksShut'));
    expect(applyCommand(w, { c: 'hireExec', companyId: mine.id, area: 'finance', personId: few })).toEqual(no('notAllowed'));
    expect(applyCommand(w, { c: 'hireExec', companyId: mine.id, area: 'finance', personId: few, payM: salaryFor(w, mine, few, 'finance') })).toEqual(no('candidateGone'));

    const { sectorId } = toFound as { sectorId: string }, offer = leadersFor(w, me, sectorId).find(({ personId }) => personId === lead)!;
    expect(name(toFound, lead, less(offer, 0.6))).toEqual(OK);
    expect(leadersView(w, me, sectorId).map(({ person }) => person.id)).not.toContain(lead);
    const found = { c: 'foundCompany', sectorId, name: 'Officina Prova', capital: 2 * M, lead: offer, poolPermille: 0, logo: null } as const;
    expect(applyCommand(w, found)).toEqual(no('candidateGone'));
    expect(checkInvariants(w)).toEqual([]);
    nextMonth();
    expect(areTalksShut(w, forFinance, few)).toBe(false);
    expect(bargainView(w, me, forFinance, few)?.block ?? null).not.toBe('talksShut');
  });
});

describe('what a yes looks like beforehand', () => {
  /** A hundred and more people, and what they say to so much less. */
  const tried = (off: number) => coming(forFinance).map((id) => {
    const asked = first(forFinance, id), named = less(asked, off), { likely } = bargainView(w, me, forFinance, id, named)!;
    return saying(() => {
      name(forFinance, id, named);
      const theirs = agreedWith(w, forFinance, id);
      return { likely, said: theirs === null ? 'leaves' : theirs.payM === named.payM ? 'yes' : 'halfway' };
    });
  });

  const EACH = Array.from({ length: Math.round(100 * NAMED) }, (_, i) => (i + 1) / 100);
  const part = <T>(group: readonly T[], is: (one: T) => boolean): number => group.filter(is).length / Math.max(1, group.length);

  it('likely is mostly a yes, and who may well leave is risky; and each is seen in a tenth of what may be named', () => {
    w.talent.push(...Array.from({ length: 60 }, () => mkPerson(w).id));
    const all = EACH.flatMap(tried);
    const [likely, open, risky] = (['likely', 'open', 'risky'] as const).map((word) => all.filter((one) => one.likely === word)) as [typeof all, typeof all, typeof all];
    for (const group of [likely, open, risky]) expect(group.length).toBeGreaterThan(all.length / 10);
    expect(part(likely, ({ said }) => said === 'yes')).toBeGreaterThan(0.65);
    expect(part(likely, ({ said }) => said === 'leaves')).toBeLessThan(0.02);
    expect(part(risky, ({ said }) => said === 'leaves')).toBeGreaterThan(0.25);
    expect(part(open, ({ said }) => said === 'leaves')).toBeLessThan(0.15);
  });

  it('at the least that may be named many leave, a little under what they ask nobody; and who always names it has less for it than who judges', () => {
    w.talent.push(...Array.from({ length: 160 }, () => mkPerson(w).id));
    const left = (off: number) => part(tried(off), ({ said }) => said === 'leaves');
    expect(left(0.06)).toBeLessThanOrEqual(0.02);
    expect(left(NAMED)).toBeGreaterThanOrEqual(0.25);
    expect(left(NAMED)).toBeLessThanOrEqual(0.6);
    /** What is saved on who was wanted, two rounds each: nothing on who has left. */
    const saves = (off: (id: Id) => number) => {
      const all = coming(forFinance).map((id) => saying(() => {
        const asked = first(forFinance, id);
        for (let i = 0; i < 2; i++) name(forFinance, id, less(asked, off(id)));
        const agreed = agreedWith(w, forFinance, id);
        return agreed === null ? 0 : 1 - agreed.payM / asked.payM;
      }));
      return all.reduce((sum, x) => sum + x, 0) / all.length;
    };
    const judged = saves((id) => Math.max(0, ...EACH.filter((off) => bargainView(w, me, forFinance, id, less(first(forFinance, id), off))!.likely === 'likely')));
    expect(judged).toBeGreaterThan(1.1 * saves(() => NAMED));
    expect(judged).toBeGreaterThan(0.045);
    expect(judged).toBeLessThan(0.075);
  });

  it('says nothing of a trait not discovered, though it counts', () => {
    const [id] = coming(forFinance) as [Id];
    const greedy = structuredClone(w), easy = structuredClone(w);
    greedy.persons[id]!.traits = ['avido', 'negoziatore'];
    easy.persons[id]!.traits = ['accomodante', 'generoso'];
    const seen = (world: World) => Array.from({ length: 21 }, (_, i) => bargainView(world, me, forFinance, id, less(first(forFinance, id), i / 100)));
    expect(seen(greedy)).toEqual(seen(easy));
    const mind = (world: World) => mindOf(world, matterOf(world, forFinance, id)!);
    expect(mind(greedy)).toBeLessThan(mind(easy));
    greedy.player!.knownTraits[id] = 9;
    easy.player!.knownTraits[id] = 9;
    expect(seen(greedy)).not.toEqual(seen(easy));
  });

  it('who thinks well of the player, and who has no other place, gives up more', () => {
    const [id] = coming(forFinance) as [Id];
    const alone = mindOf(w, matterOf(w, forFinance, id)!);
    w.player!.met[id] = w.day - 400;
    note(w, id, me, 'event', undefined, { weight: 80, cardId: 'nuovaAmicizia' });
    const liked = mindOf(w, matterOf(w, forFinance, id)!);
    expect(liked).toBeGreaterThan(alone);
    const elsewhere = working(w, { stage: 'early' }, mkPerson(w).id);
    hireExec(w, elsewhere, 'finance', id, false);
    expect(mindOf(w, matterOf(w, forFinance, id)!)).toBeLessThan(liked);
  });
});

describe('why, as far as one can tell', () => {
  const why = (id: Id) => bargainView(w, me, forFinance, id)!.why;
  it('of who thinks well of the player, or ill; who has no post, or a good one; and how the player deals', () => {
    const [id] = coming(forFinance) as [Id];
    expect(why(id).helps).not.toContain('opinion');
    expect(why(id).hinders).not.toContain('opinion');
    w.player!.met[id] = w.day - 400;
    // Who thinks very ill of the player does not come at all: asked of the same thing, as it was to be agreed on before.
    const thinking = (weight: number) => trying(() => { const matter = matterOf(w, forFinance, id)!; note(w, id, me, 'event', undefined, { weight, cardId: 'nuovaAmicizia' }); return whysOf(w, matter); });
    expect(thinking(80).helps).toContain('opinion');
    expect(thinking(-80).hinders).toContain('opinion');
    expect(why(id).helps).toContain('others');
    const elsewhere = working(w, { stage: 'early' }, mkPerson(w).id);
    hireExec(w, elsewhere, 'finance', id, false);
    expect(why(id).hinders).toContain('others');
    const dealing = (commercial: number) => trying(() => { w.persons[me]!.abilities = Array.from({ length: 10 }, () => commercial); return why(id); });
    expect(dealing(0.95).helps).toContain('skill');
    expect(dealing(0.05).hinders).toContain('skill');
  });

  it('of their character only what has been discovered; and what counts most first', () => {
    const [id] = coming(forFinance) as [Id];
    w.persons[id]!.traits = ['avido', 'negoziatore'];
    expect(why(id).hinders).not.toContain('character');
    w.player!.knownTraits[id] = 9;
    expect(why(id).hinders).toContain('character');
    w.persons[id]!.traits = ['accomodante', 'generoso'];
    expect(why(id).helps[0]).toBe('character');
  });
});

it('who has left is told by name and until when, as long as it is so, and nobody else is', () => {
  const [id, other] = coming(forFinance) as [Id, Id], post = forFinance;
  name(post, other, less(first(post, other), 0.01));
  expect(talksShutView(w, me)).toEqual([]);
  name(post, id, less(first(post, id), 0.6));
  const { until } = w.player!.talks!.find(({ how }) => how === 'over')!;
  expect(talksShutView(w, me)).toEqual([{ post, companyName: mine.name, person: expect.objectContaining({ id }), untilIso: isoFromDay(until) }]);
  expect(talksView(w, me).map(({ person }) => person.id)).toEqual([other]);
  nextMonth();
  expect(talksShutView(w, me)).toEqual([]);
});

describe('what is agreed', () => {
  /** A company still small, all the player's, that somebody is sought to lead: they ask for a part of it. */
  function small(): { id: Id; post: SoughtPost } {
    mine.stage = 'seed';
    for (const month of mine.history) month.revenue = M / 100;
    const [id] = coming(toLead).filter((one) => first(toLead, one).sharesPermille > 100) as [Id];
    return { id, post: toLead };
  }

  it('is what is paid and given, as long as they lead the company, also as it grows', () => {
    const { id, post } = small();
    const asked = first(post, id), named = less(asked, gives(post, id) - 0.005);
    expect(name(post, id, named)).toEqual(OK);
    expect(agreedWith(w, post, id)).toEqual(named);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: mine.id, kind: 'replaceCeo', personId: id, ...named })).toEqual(OK);
    expect(mine).toMatchObject({ ceoId: id, ceoPayM: named.payM, ceoAsked: named.payM });
    expect(mine.shares[id]).toBe(Math.floor(named.sharesPermille * 10));
    expect(checkInvariants(w)).toEqual([]);
    mine.board = null;
    const due = Math.max(named.payM, Math.round(salaryFor(w, mine, id, 'ceo') * (named.payM / asked.payM)));
    stepCompanyMonth(w, mine);
    expect(mine.ceoPayM).toBe(due);
    mine.stage = 'mature';
    stepCompanyMonth(w, mine);
    const usual = salaryFor(w, mine, id, 'ceo');
    expect(mine.ceoPayM).toBeLessThan(usual);
    expect(mine.ceoPayM / usual).toBeCloseTo(named.payM / asked.payM, 5);
    // With who comes after them it begins again.
    appointCeo(w, mine, null, 'dismissed');
    advanceDay(w);
    expect(w.player!.talks ?? []).toEqual([]);
  });

  it('giving on one buys on the other, each within what may be given up', () => {
    const { id, post } = small();
    const asked = first(post, id);
    const even = { payM: Math.round(asked.payM * 1.1), sharesPermille: Math.ceil(asked.sharesPermille * 0.9) };
    expect(trying(() => [name(post, id, even), agreedWith(w, post, id)])).toEqual([OK, even]);
    // No money buys the whole part: what they ask of it stays, but for so much.
    const paid = { payM: Math.floor(asked.payM * (1 + ROOM)), sharesPermille: Math.round(asked.sharesPermille * 0.5) };
    expect(trying(() => { name(post, id, paid); return agreedWith(w, post, id); })).toBeNull();
    // Nor is it a way to pay somebody more than they ask.
    expect(name(post, id, { ...asked, payM: asked.payM * 2 })).toEqual(no('invalidAmount'));
    expect(name(post, id, { payM: asked.payM + 100, sharesPermille: asked.sharesPermille })).toEqual(no('invalidAmount'));
    for (const wrong of [{ payM: -1, sharesPermille: 0 }, { payM: 1.5, sharesPermille: 0 }, { payM: NaN, sharesPermille: 0 }, { payM: asked.payM, sharesPermille: 1001 }]) expect(name(post, id, wrong)).toEqual(no('invalidAmount'));
  });

  it('never below the least that somebody is asked by all that count together', () => {
    for (const id of coming(forFinance)) {
      const asked = first(forFinance, id);
      for (let i = 0; i < 2; i++) name(forFinance, id, less(asked, i === 0 ? NAMED : 0.15));
      const agreed = agreedWith(w, forFinance, id);
      if (agreed !== null) expect(agreed.payM).toBeGreaterThanOrEqual(Math.round(asked.payM * (1 - ROOM)));
    }
  });

  it('is what is voted, for who is sought and for one of the month’s few on the page of the board', () => {
    const other = mkPerson(w).id;
    issueShares(w, mine.id, other, 3000);
    appointCeo(w, mine, null, 'retired');
    mkBoard(w, mine, [me, other, mkPerson(w).id]);
    for (const role of w.roles[mine.ceoId]!) role.sinceDay = w.day - 1000;
    mine.ceoSinceDay = w.day - 1000;
    const [few] = candidatesFor(w, mine, 'ceo', me) as [Id];
    const shown = () => candidatesView(w, me, mine.id, 'ceo').find(({ person }) => person.id === few);
    expect(first(toLead, few)).toEqual({ payM: shown()!.payM, sharesPermille: 0 });
    const named = less(first(toLead, few), gives(toLead, few) - 0.005);
    expect(name(toLead, few, named)).toEqual(OK);
    expect(shown()).toMatchObject({ ...named, isAgreed: true });
    // Also by the command that says no terms.
    expect(applyCommand(w, { c: 'proposeMotion', companyId: mine.id, kind: 'replaceCeo', personId: few })).toEqual(OK);
    const motion = Object.values(w.motions).find(({ kind, status }) => kind === 'replaceCeo' && status === 'open')!;
    expect(motion.payload).toMatchObject({ successorId: few, payM: named.payM });
    expect(name(toLead, few, less(named, 0.02)).ok).toBe(false);
    // However long it takes to vote on it.
    for (let i = 0; i < 200 && mine.ceoId !== few; i++) {
      if (w.day >= motion.votingFromDay) for (const { personId } of mine.board!.seats) motion.votes[personId] ??= 'yes';
      advanceDay(w);
    }
    expect(mine).toMatchObject({ ceoId: few, ceoPayM: named.payM, ceoAsked: named.payM });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('of a relative is as of anybody, also on the page where they are put to work', () => {
    const { son } = addFamily(w);
    delete w.persons[son]!.upbringing;
    const asked = first(forFinance, son), named = less(asked, gives(forFinance, son) - 0.005);
    expect(asked.payM).toBe(salaryFor(w, mine, son, 'finance'));
    const placed = () => placesFor(w, son).find(({ post }) => post.companyId === mine.id && post.area === 'finance');
    expect(placed()!.payM).toBe(asked.payM);
    expect(name(forFinance, son, named)).toEqual(OK);
    expect(placed()!.payM).toBe(named.payM);
    const put = (payM: number) => applyCommand(w, { c: 'putToWork', personId: son, post: { companyId: mine.id, kind: 'cLevel', area: 'finance' }, payM });
    expect(put(asked.payM)).toEqual(no('termsChanged'));
    expect(trying(() => { name(forFinance, son, less(asked, 0.6)); return [areTalksShut(w, forFinance, son), placed()]; })).toEqual([true, undefined]);
    expect(put(named.payM)).toEqual(OK);
    expect(mine.execs.finance).toMatchObject({ personId: son, salaryM: named.payM });
    expect(w.player!.talks).toBeUndefined();
  });

  it('passes with the company to an heir, and nobody waits for an answer; of the heir who leads one nothing is left', () => {
    const { son } = addFamily(w), { id, post } = small();
    const named = less(first(post, id), gives(post, id) - 0.005);
    name(post, id, named);
    applyCommand(w, { c: 'proposeMotion', companyId: mine.id, kind: 'replaceCeo', personId: id, ...named });
    const [other] = leadersFor(w, me, w.pack.sectors[0]!.id) as [ReturnType<typeof leadersFor>[number]];
    name(toFound, other.personId, less(other, 0.02));
    expect(w.player!.talks).toHaveLength(2);
    trying(() => {
      passOn(w, son, 'retired');
      expect(w.player!.talks).toMatchObject([{ personId: id, how: 'signed' }]);
      expect(checkInvariants(w)).toEqual([]);
    });
    w.player!.talks![0]!.personId = son;
    passOn(w, son, 'retired');
    expect(w.player!.talks).toBeUndefined();
  });

  it('of who leads a new company holds from the day it is founded', () => {
    const { sectorId } = toFound as { sectorId: string };
    const [offer] = leadersFor(w, me, sectorId) as [ReturnType<typeof leadersFor>[number]];
    const { personId, ...asked } = offer, named = less(asked, gives(toFound, personId) - 0.01);
    expect(name(toFound, personId, named)).toEqual(OK);
    expect(leadersView(w, me, sectorId).find(({ person }) => person.id === personId)).toMatchObject({ ...named, isAgreed: true });
    const found = (lead: AskTerms) => applyCommand(w, { c: 'foundCompany', sectorId, name: 'Officina Prova', capital: 2 * M, lead: { personId, ...lead }, poolPermille: 0, logo: null });
    expect(found(asked)).toEqual(no('termsChanged'));
    const done = found(named) as { ok: true; companyId: Id };
    expect(done.ok).toBe(true);
    const c = w.companies[done.companyId]!;
    expect(c).toMatchObject({ ceoId: personId, ceoPayM: named.payM });
    expect(w.player!.founded![c.id]!.lead).toMatchObject({ payM: named.payM });
    expect(checkInvariants(w)).toEqual([]);
    c.stage = 'growth';
    stepCompanyMonth(w, c);
    expect(c.ceoPayM / salaryFor(w, c, personId, 'ceo')).toBeCloseTo(named.payM / asked.payM, 5);
  });

  it('holds until the month ends, and nothing is on the table with who dies, is hired by others or for a company that is no more', () => {
    const [id, other] = coming(forFinance) as [Id, Id];
    const asked = first(forFinance, id);
    name(forFinance, id, less(asked, 0.02));
    name(forFinance, other, less(first(forFinance, other), 0.02));
    expect(talksView(w, me).map(({ person }) => person.id)).toEqual([id, other]);
    w.persons[other]!.deathDay = w.day;
    buryDead(w, other);
    expect(w.player!.talks!.map(({ personId }) => personId)).toEqual([id]);
    expect(checkInvariants(w)).toEqual([]);
    const until = w.player!.talks![0]!.until;
    expect(ymd(until + 1).d).toBe(1);
    trying(() => {
      leaveAllPosts(w, me, 'resigned');
      applyCommand(w, { c: 'setLifestyle', level: 1 });
      expect(w.player!.talks ?? []).toEqual([]);
    });
    while (w.day <= until) advanceDay(w);
    expect(w.player!.talks ?? []).toEqual([]);
  });
});

it('is not there for who asks for nothing, for a post the player may give to nobody, or for nobody', () => {
  const [id] = coming(forFinance) as [Id];
  const theirs = working(w, {}, mkPerson(w).id), terms = { payM: 100_00, sharesPermille: 0 };
  expect(name({ kind: 'cLevel', companyId: theirs.id, area: 'finance' }, id, terms)).toEqual(no('noTalks'));
  expect(name({ kind: 'ceo', companyId: theirs.id }, id, terms)).toEqual(no('noTalks'));
  expect(name({ kind: 'ceo', companyId: 999_999 }, id, terms)).toEqual(no('noTalks'));
  expect(name({ kind: 'founding', sectorId: 'nessuno' }, id, terms)).toEqual(no('noTalks'));
  expect(name(forFinance, 999_999, terms)).toEqual(no('noTalks'));
  expect(name(forFinance, me, terms)).toEqual(no('noTalks'));
  expect(name(forFinance, theirs.ceoId, terms)).toEqual(no('noTalks'));
  expect(applyCommand(w, { c: 'leaveTalks', post: forFinance, personId: id })).toEqual(no('noTalks'));
  expect(w.player!.talks).toBeUndefined();
  expect(bargainView(w, me, forFinance, 999_999)).toBeNull();
  expect(checkInvariants(w)).toEqual([]);
});

it('asking how it would look changes nothing in the world, and who never bargains has nothing kept of it', () => {
  const before = serialize(w);
  for (const id of coming(forFinance)) for (const off of [0, 0.05, 0.2]) bargainView(w, me, forFinance, id, less(first(forFinance, id), off));
  talksView(w, me);
  expect(serialize(w)).toEqual(before);
  for (let i = 0; i < 60; i++) advanceDay(w);
  expect(w.player!.talks).toBeUndefined();
});

it('a game begun before there was any goes by a copy of its numbers', () => {
  expect(BARGAIN_OF_BEFORE).toEqual(rawFittizioIt.params.bargain);
  const old = structuredClone(w);
  delete old.pack.params.bargain;
  expect(bargainRules(old)).toEqual(rawFittizioIt.params.bargain);
});

it('a game of the first days of bargaining, with what was on the table, opens and goes on with the numbers of today', () => {
  const [id, other, third] = coming(forFinance) as [Id, Id, Id], { rounds, days, shutMonths, halfway, room, moves } = structuredClone(rawFittizioIt.params.bargain);
  w.pack.params.bargain = { rounds, days, shutMonths, halfway, leaves: 0.5, room, moves };
  const asked = first(forFinance, id), said = { payM: Math.ceil((asked.payM * 0.95) / 5000) * 5000, sharesPermille: 0 };
  w.player!.talks = [
    { post: forFinance, personId: id, first: asked, theirs: said, mine: less(asked, 0.1), rounds: 1, since: w.day, until: w.day + 20, isPushed: true },
    { post: forFinance, personId: other, first: first(forFinance, other), theirs: first(forFinance, other), rounds: 1, since: w.day, until: w.day + 20, how: 'over' },
  ];
  const text = serialize(w);
  w = deserialize(text);
  mine = w.companies[mine.id]!;
  expect(serialize(w)).toBe(text);
  const { leaves, ...now } = bargainRules(w) as ReturnType<typeof bargainRules> & { leaves?: number };
  expect([now, leaves]).toEqual([rawFittizioIt.params.bargain, 0.5]);
  expect(bargainView(w, me, forFinance, id)).toMatchObject({ theirs: said, roundsLeft: 1, block: null, isPushed: true, least: { payM: Math.ceil(asked.payM * (1 - NAMED)) } });
  expect(areTalksShut(w, forFinance, other)).toBe(true);
  expect(name(forFinance, id, { payM: said.payM - 100, sharesPermille: 0 })).toEqual(OK);
  expect(applyCommand(w, { c: 'hireExec', companyId: mine.id, area: 'finance', personId: id, payM: agreedWith(w, forFinance, id)!.payM })).toEqual(OK);
  expect(name(toLead, third, less(first(toLead, third), 0.05))).toEqual(OK);
  for (let i = 0; i < 40; i++) advanceDay(w);
  expect(checkInvariants(w)).toEqual([]);
});

it('what is wrong with it is found', () => {
  const [id] = coming(forFinance) as [Id];
  name(forFinance, id, less(first(forFinance, id), 0.02));
  const found = (change: (talks: NonNullable<World['player']>['talks'] & object) => void) => {
    const other = structuredClone(w), problems: string[] = [];
    change(other.player!.talks!);
    checkTalks(other, (problem) => problems.push(problem));
    return problems.length;
  };
  expect(found(() => undefined)).toBe(0);
  expect(found((talks) => talks.push(structuredClone(talks[0]!)))).toBeGreaterThan(0);
  expect(found((talks) => { talks[0]!.personId = 999_999; })).toBeGreaterThan(0);
  expect(found((talks) => { talks[0]!.rounds = 9; })).toBeGreaterThan(0);
  expect(found((talks) => { talks[0]!.until = talks[0]!.since - 1; })).toBeGreaterThan(0);
});

it.each<[string, (one: Talks) => unknown]>([
  ['nobody', (one) => { one.personId = 'x' as unknown as Id; }], ['a post that is none', (one) => { one.post = { kind: 'cLevel', companyId: 1, area: 'mare' } as unknown as SoughtPost; }], ['no terms', (one) => { delete (one as Partial<Talks>).theirs; }],
  ['more than the whole company', (one) => { one.first = { payM: 1, sharesPermille: 1001 }; }], ['a pay that is no number', (one) => { one.mine = { payM: null as unknown as number, sharesPermille: 0 }; }], ['an end that there is not', (one) => { one.how = 'maybe' as 'over'; }],
  ['a day still to come', (one) => { one.since = w.day + 9; }], ['nobody who is there', (one) => { one.personId = 999_999; }],
])('a save in which there is %s in it does not open', (_, spoil) => {
  const [id] = coming(forFinance) as [Id];
  name(forFinance, id, less(first(forFinance, id), 0.02));
  expect(deserialize(serialize(w)).player!.talks).toEqual(w.player!.talks);
  spoil(w.player!.talks![0]!);
  expect(() => deserialize(serialize(w))).toThrow();
});

it.each([1, 2, 3])('whoever bargains at random with everybody, hires, sends away and founds, leaves the world whole, and a save of it (%s)', (seed) => {
  let drawn = 0;
  const some = <T>(of: readonly T[]): T => of[Math.floor(hash01(seed, ++drawn) * of.length)]!;
  const said = { agreed: 0, shut: 0, signed: 0 };
  transfer(w, WORLD, me, 500 * M, 'seed');
  for (let day = 0; day < 240; day++) {
    if (day % 2 === 0) {
      const area = some(EXEC_AREAS), post = some([forFinance, toLead, toFound, { kind: 'cLevel', companyId: mine.id, area }] as const) as Exclude<SoughtPost, { kind: 'face' }>, id = some([...coming(post), 999_999]);
      const view = bargainView(w, me, post, id);
      for (let i = 0; view !== null && i < 3; i++) name(post, id, { payM: Math.round(view.first.payM * some([0.7, 0.9, 0.95, 1.05, 1.5])), sharesPermille: Math.round(view.first.sharesPermille * some([0.5, 0.9, 0.95, 1])) });
      if (some([0, 1, 2, 3, 4]) === 0) applyCommand(w, { c: 'leaveTalks', post, personId: id });
      const agreed = agreedWith(w, post, id);
      said.shut += Number(areTalksShut(w, post, id));
      said.agreed += Number(agreed !== null);
      if (agreed !== null) {
        const { ok } = post.kind === 'cLevel' ? applyCommand(w, { c: 'hireExec', companyId: mine.id, area: post.area, personId: id, payM: agreed.payM })
          : post.kind === 'ceo' ? applyCommand(w, { c: 'proposeMotion', companyId: mine.id, kind: 'replaceCeo', personId: id, ...agreed })
            : applyCommand(w, { c: 'foundCompany', sectorId: post.sectorId, name: `Officina ${day}`, capital: 2 * M, lead: { personId: id, ...agreed }, poolPermille: 0, logo: null });
        said.signed += Number(ok);
      }
      applyCommand(w, { c: 'dismissExec', companyId: mine.id, area: some(EXEC_AREAS) });
      expect(checkInvariants(w)).toEqual([]);
    }
    advanceDay(w);
    if (day % 30 === 0) {
      expect(checkInvariants(w)).toEqual([]);
      const saved = serialize(w);
      w = deserialize(saved);
      mine = w.companies[mine.id] ?? mine;
      expect(serialize(w)).toBe(saved);
    }
  }
  expect(Math.min(said.agreed, said.shut, said.signed)).toBeGreaterThan(5);
});
