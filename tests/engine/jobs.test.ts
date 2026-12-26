/** The posts of the player: offered, asked for, paid, left, and a seat taken back in person. */
import { beforeEach, describe, expect, it } from 'vitest';
import { seatOf, syncBoard } from '../../src/engine/board';
import { addMonths, dayFromIso, isoFromDay, quarterStart } from '../../src/engine/calendar';
import { boundUntil, daysWorked } from '../../src/engine/careers';
import { issueShares, multiplyShares, transferShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/commands';
import { fameOf } from '../../src/engine/fame';
import { stepCompanyMonth } from '../../src/engine/financials';
import { castVote, openMotion } from '../../src/engine/governance';
import { mayTrade } from '../../src/engine/inside';
import { settleShortfall } from '../../src/engine/insolvency';
import { checkInvariants } from '../../src/engine/invariants';
import {
  applicationBlock, checkJobs, heldForOffer, incomeM, jobPreview, moneySeen, offerSeats, resignPreview, seatFeeM, seatFeesM, stepJobsDay, stepJobsMonth, succession, tidyJobs,
  hasWorked,
} from '../../src/engine/jobs';
import { estimate } from '../../src/engine/knowledge';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { stepBoardsQuarter } from '../../src/engine/meetings';
import { payTeamMonth } from '../../src/engine/pay';
import { stepPlayerDay, stepPlayerMonth } from '../../src/engine/player';
import { lockedShares, sellPrivate } from '../../src/engine/playerBooks';
import { attentionOf, holdsPost, rolesOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo, hireExec, stepCoursesQuarter, stepTeamMonth, vacate, wantedCourse } from '../../src/engine/team';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Command, Company, ExecArea, Id, JobOffer, PostRef, World } from '../../src/engine/types';
import { teamPayM } from '../../src/engine/valuation';
import { careerView } from '../../src/engine/views/career';
import { companyView, dealsView, portfolioView } from '../../src/engine/views';
import { mkBoard, mkCompany, mkPerson, mkTeam, setSkill, smallWorld, withPlayer } from './helpers';

const OK = { ok: true };
const no = (error: string) => ({ ok: false, error });

/** A growing company with cash, led by somebody of the game, whose posts are filled; the player is very good at everything, and known. */
function world(change: Partial<Company> = {}): { w: World; c: Company; player: Id } {
  const w = withPlayer('large');
  const player = w.playerId!;
  setSkill(w.persons[player]!, 0.8);
  Object.assign(w.pack.params.jobs, { offersPerYear: 12, perFameStar: 0 });
  Object.assign(w.pack.params.team, { quitYearly: 0, ceoQuitYearly: 0, grantProbability: 0, fireAfterMonths: 999 });
  // Everybody is within reach of everybody: the rule of who refuses has a test of its own.
  w.pack.params.team.appeal.slack = 1;
  const c = company(w, change);
  for (let i = 0; i < 20; i++) w.talent.push(mkPerson(w, { skill: 0.2 }).id);
  return { w, c, player };
}

function company(w: World, change: Partial<Company> = {}): Company {
  const founder = mkPerson(w);
  const c = mkCompany(w, { stage: 'growth', ceoId: founder.id, ceoPayM: 10_000_00, revenueM: 100_000_00, costsM: 80_000_00, employees: 10, ...change });
  mkTeam(w, c);
  issueShares(w, c.id, founder.id, 100_000);
  transfer(w, WORLD, c.id, 10_000_000_00, 'seed');
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 24), revenue: c.revenueM, profit: 20_000_00, cash: 0, valuation: 0 });
  return c;
}

/** Leaves that post empty, as if nobody had ever had it. */
function empty(w: World, c: Company, area: ExecArea): void {
  const { personId } = c.execs[area]!;
  c.execs[area] = null;
  delete w.roles[personId];
}

const exec = (c: Company, area: ExecArea): PostRef => ({ companyId: c.id, kind: 'cLevel', area });
const ceo = (c: Company): PostRef => ({ companyId: c.id, kind: 'ceo', area: null });
const seat = (c: Company): PostRef => ({ companyId: c.id, kind: 'director', area: null });
const chair = (c: Company): PostRef => ({ companyId: c.id, kind: 'chair', area: null });
const offers = (w: World): JobOffer[] => Object.values(w.player!.jobOffers);
const applications = (w: World) => Object.values(w.player!.applications);
const newsOf = (w: World, kind: string) => w.news.filter((n) => n.kind === kind);
const accept = (w: World, accepts = true) => applyCommand(w, { c: 'answerJobOffer', offerId: offers(w)[0]!.id, accept: accepts });
const sound = (w: World) => {
  expect(totalCash(w)).toBe(0);
  const problems: string[] = [];
  checkJobs(w, (problem) => problems.push(problem));
  expect(problems).toEqual([]);
};

/** The months pass, at the start of each, until somebody offers something. */
function untilOffered(w: World, months = 24): JobOffer {
  for (let i = 0; i < months && offers(w).length === 0; i++) {
    w.day = addMonths(w.day, 1);
    stepJobsMonth(w);
  }
  expect(offers(w)).toHaveLength(1);
  return offers(w)[0]!;
}

describe('offers of an empty post', () => {
  it('come from a company that wants somebody, and say what the post pays', () => {
    const { w, c, player } = world();
    empty(w, c, 'finance');
    const [rng, nextId] = [structuredClone(w.rng), w.nextId];
    const offer = untilOffered(w);
    expect(offer).toMatchObject({ companyId: c.id, kind: 'cLevel', area: 'finance', why: 'vacant', openedDay: w.day, expiresDay: w.day + 14 });
    expect(offer.payM).toBeGreaterThan(0);
    expect([w.rng, w.nextId]).toEqual([rng, nextId]);
    expect(newsOf(w, 'jobOffered').at(-1)).toMatchObject({ concernsPlayer: true, data: { kind: 'cLevel', area: 'finance', payM: offer.payM, offerId: offer.id } });
    sound(w);
    expect(accept(w)).toEqual(OK);
    expect(c.execs.finance).toEqual({ personId: player, sinceDay: w.day, salaryM: offer.payM });
    expect(offers(w)).toEqual([]);
  });

  it('do not come to who is not as good as those who would come, or is too good for the company', () => {
    for (const spoil of [
      (w: World) => { for (const id of w.talent) setSkill(w.persons[id]!, 0.99); setSkill(w.persons[w.playerId!]!, 0.05); },
      (w: World) => { w.pack.params.team.appeal.slack = -1; },
    ]) {
      const { w, c } = world();
      empty(w, c, 'finance');
      spoil(w);
      for (let i = 0; i < 24; i++) { w.day = addMonths(w.day, 1); stepJobsMonth(w); }
      expect(offers(w)).toEqual([]);
    }
  });

  it('do not come where nobody is wanted, nor from a company that cannot pay, nor in game over, nor with the numbers at 0', () => {
    for (const spoil of [
      () => {},
      (w: World, c: Company) => { empty(w, c, 'finance'); w.pack.params.team.postsByStage.growth = 3; },
      (w: World, c: Company) => {
        empty(w, c, 'finance');
        transfer(w, c.id, WORLD, balance(w, c.id), 'seed');
        c.history.forEach((point) => (point.profit = -50_000_00));
      },
      (w: World, c: Company) => { empty(w, c, 'finance'); w.player!.gameOver = true; },
      (w: World, c: Company) => { empty(w, c, 'finance'); w.pack.params.jobs.offersPerYear = 0; },
    ] as ((w: World, c: Company) => void)[]) {
      const { w, c } = world();
      spoil(w, c);
      for (let i = 0; i < 24; i++) { w.day = addMonths(w.day, 1); stepJobsMonth(w); }
      expect(offers(w)).toEqual([]);
    }
  });

  it('come more often to who is better known, and never more than so many at once', () => {
    const count = (fame: number) => {
      const { w } = world();
      Object.assign(w.pack.params.jobs, { offersPerYear: 1, perFameStar: 1, maxOpen: 3 });
      w.persons[w.playerId!]!.repIndustry = fame;
      for (let i = 0; i < 40; i++) empty(w, company(w), 'finance');
      let [all, most] = [0, 0];
      for (let i = 0; i < 48; i++) {
        w.day = addMonths(w.day, 1);
        const before = offers(w).length;
        stepJobsMonth(w);
        all += offers(w).length - before;
        most = Math.max(most, offers(w).length);
        if (i % 6 === 5) w.player!.jobOffers = {};
      }
      expect(most).toBeLessThanOrEqual(3);
      return all;
    };
    expect(count(0.95)).toBeGreaterThan(count(0.05));
  });

  it('keep the post while the player decides: it counts as filled, and nobody else is hired for it', () => {
    const { w, c } = world();
    empty(w, c, 'finance');
    empty(w, c, 'product');
    const offer = untilOffered(w);
    w.pack.params.team.postsByStage.growth = 3;
    expect(heldForOffer(w, c, offer.area!)).toBe(true);
    for (let i = 0; i < 6; i++) stepTeamMonth(w, c);
    expect([c.execs.finance, c.execs.product]).toEqual([null, null]);
    accept(w, false);
    expect(heldForOffer(w, c, offer.area!)).toBe(false);
    stepTeamMonth(w, c);
    expect([c.execs.finance, c.execs.product].filter((post) => post !== null)).toHaveLength(1);
  });

  it('expire, and leave the company alone for a year; so does a refusal', () => {
    for (const end of [(w: World) => void accept(w, false), (w: World) => { w.day += 14; stepJobsDay(w); }]) {
      const { w, c } = world();
      empty(w, c, 'finance');
      untilOffered(w);
      end(w);
      expect(offers(w)).toEqual([]);
      expect(newsOf(w, 'jobOfferClosed')).toHaveLength(1);
      const closed = w.day;
      expect(applyCommand(w, { c: 'applyFor', post: exec(c, 'finance') })).toEqual(no('cooldown'));
      while (offers(w).length === 0 && w.day < closed + 1_000) { w.day = addMonths(w.day, 1); stepJobsMonth(w); }
      expect(w.day - closed).toBeGreaterThanOrEqual(365);
      expect(offers(w)).toHaveLength(1);
    }
  });

  it('may come with shares, stated in the offer, as the company gives them to others', () => {
    const { w, c, player } = world();
    empty(w, c, 'finance');
    w.pack.params.team.grantProbability = 1;
    const { sharesPart } = untilOffered(w);
    const [min, max] = w.pack.params.team.grantPart;
    expect(sharesPart).toBeGreaterThanOrEqual(min * 0.99);
    expect(sharesPart).toBeLessThanOrEqual(max * 1.01);
    accept(w);
    expect(c.shares[player]! / c.sharesOutstanding).toBeCloseTo(sharesPart, 4);
    expect(w.player!.costBasis[c.id] ?? 0).toBe(0);
    expect(w.player!.everHeld[c.id]).toBe(w.day);
    sound(w);
  });

  it('accepting an offer whose company was sold this morning is refused and changes nothing', () => {
    const { w, c } = world();
    empty(w, c, 'finance');
    const { id } = untilOffered(w);
    endCompany(w, c.id, 'liquidated');
    // Of a company that is no more nothing else is said.
    expect(newsOf(w, 'jobOfferClosed')).toEqual([]);
    const before = JSON.stringify(w);
    expect(applyCommand(w, { c: 'answerJobOffer', offerId: id, accept: true })).toEqual(no('notFound'));
    expect(JSON.stringify(w)).toBe(before);
  });

  it('close when somebody has the post by another door', () => {
    const { w, c } = world();
    empty(w, c, 'finance');
    untilOffered(w);
    hireExec(w, c, 'finance', mkPerson(w).id, false);
    expect(accept(w)).toEqual(no('postTaken'));
    tidyJobs(w);
    expect(offers(w)).toEqual([]);
    expect(newsOf(w, 'jobOfferClosed').at(-1)!.data).toEqual({ kind: 'cLevel', area: 'finance', reason: 'postTaken' });
  });
});

describe('the head of a company', () => {
  /** The player works in the company, and is always asked when its head goes. */
  function insider() {
    const made = world();
    empty(made.w, made.c, 'finance');
    hireExec(made.w, made.c, 'finance', made.player, false);
    return made;
  }

  it.each(['retired', 'resigned', 'dismissed'] as const)('who has %s stays until the answer, and goes if it is no', (how) => {
    for (const answer of ['yes', 'no', 'silence']) {
      const { w, c, player } = insider();
      const before = c.ceoId;
      w.day += 30;
      expect(succession(w, c, how)).toBe(true);
      expect(offers(w)[0]).toMatchObject({ kind: 'ceo', area: null, why: how });
      // Asked again while they wait: still one offer.
      expect(succession(w, c, how)).toBe(true);
      expect(offers(w)).toHaveLength(1);
      expect(c.ceoId).toBe(before);
      const { payM } = offers(w)[0]!;
      if (answer === 'silence') { w.day += 14; stepJobsDay(w); } else accept(w, answer === 'yes');
      expect(offers(w)).toEqual([]);
      expect(c.ceoId).not.toBe(before);
      expect(c.ceoId === player).toBe(answer === 'yes');
      if (answer === 'yes') {
        expect(c.ceoPayM).toBe(payM);
        expect(c.execs.finance).toBeNull();
      }
      expect(newsOf(w, 'ceoChanged').at(-1)!.data.how).toBe(how);
      sound(w);
    }
  });

  it('a CEO voted out stays until the answer, and one save later too', () => {
    const made = insider();
    let { w } = made;
    const { c, player } = made;
    const before = c.ceoId;
    issueShares(w, c.id, player, 300_000);
    const m = openMotion(w, c.id, 'replaceCeo', player);
    castVote(w, m.id, player, 'yes');
    advanceDay(w);
    expect(m.status).toBe('passed');
    expect(offers(w)).toHaveLength(1);
    w = deserialize(serialize(w));
    advanceDays(w, 5);
    expect(w.companies[c.id]!.ceoId).toBe(before);
    advanceDays(w, 10);
    expect(offers(w)).toEqual([]);
    expect(w.companies[c.id]!.ceoId).not.toBe(before);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is never offered to the player who is losing it, nor again within the year', () => {
    const { w, c, player } = world();
    appointCeo(w, c, player, 'dismissed');
    w.day += 400;
    expect(succession(w, c, 'dismissed')).toBe(false);
    appointCeo(w, c, null, 'dismissed');
    // With what the character of the player has made of it.
    expect(newsOf(w, 'postLost').at(-1)!.data).toEqual({ kind: 'ceo', how: 'dismissed', marks: expect.stringMatching(/^carismatico hurt fame \w+$/) });
    w.day += 30;
    expect(succession(w, c, 'resigned')).toBe(false);
    expect(applicationBlock(w, player, ceo(c))).toBe('cooldown');
  });

  it('is offered to somebody from outside only if they have worked at the top of a company, for a year in all', () => {
    const { w, c, player } = world();
    w.pack.params.jobs.offersPerYear = 1_000;
    expect(succession(w, c, 'retired')).toBe(false);
    const other = company(w);
    empty(w, other, 'finance');
    hireExec(w, other, 'finance', player, false);
    w.day += 364;
    expect([hasWorked(w), succession(structuredClone(w), c, 'retired')]).toEqual([false, false]);
    vacate(w, other, 'finance', 'resigned');
    // Another beside it on the same days adds none; the days after, in any post, do, today's included.
    hireExec(w, other, 'finance', player, false);
    expect(hasWorked(w)).toBe(false);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    w.day += 1;
    expect(hasWorked(w)).toBe(true);
    vacate(w, other, 'finance', 'resigned');
    expect(daysWorked(w)).toBe(365);
    const months = Array.from({ length: 12 }, (_, month) => { const v = structuredClone(w); v.day = addMonths(w.day, month); return succession(v, v.companies[c.id]!, 'retired'); });
    expect(months).toContain(true);
    // A game of before says it by the career of the player, as far as it is remembered.
    delete w.player!.worked;
    expect(daysWorked(w)).toBe((w.careers[player] ?? []).reduce((sum, { from, to }) => sum + to - from, 0));
  });

  it('is offered to somebody from outside only by a company that has begun, and earns or has money for a year', () => {
    const offers = (change: Partial<Company>, months: number | null) => {
      const { w, c, player } = world(change);
      w.pack.params.jobs.offersPerYear = 1_000;
      const other = company(w);
      empty(w, other, 'finance');
      hireExec(w, other, 'finance', player, false);
      w.day += 365;
      vacate(w, other, 'finance', 'resigned');
      if (months !== null) {
        for (const point of c.history) point.profit = -500_000_00;
        transfer(w, c.id, WORLD, balance(w, c.id) - months * 500_000_00, 'costs');
      }
      return succession(w, c, 'retired');
    };
    expect(offers({}, null)).toBe(true);
    expect(offers({}, 12)).toBe(true);
    expect(offers({}, 11)).toBe(false);
    expect(offers({ stage: 'idea' }, null)).toBe(false);
  });

  it('is asked for knowing of its money what its page lets them guess, in classes, and no more', () => {
    const { w, c, player } = world();
    const seen = (months: number, profit = -500_000_00) => {
      for (const point of c.history) Object.assign(point, { profit });
      transfer(w, c.id, WORLD, balance(w, c.id), 'costs');
      transfer(w, WORLD, c.id, Math.round(months * 500_000_00), 'revenue');
      return moneySeen(w, player, c);
    };
    expect(seen(1)).toBe('underSixMonths');
    expect(seen(100)).toBeNull();
    expect(seen(1, 100_00)).toBeNull();
    // Two worlds that differ only in the exact cash, by as little as a guess from outside does not notice: they read the same.
    const middles = [0, 1].map((extra) => {
      const word = seen(8.2 + extra / 10);
      const { low, high } = estimate(w, WORLD, c, 'cash');
      return { word, middle: (low + high) / 2 };
    });
    expect(middles[0]!.word).not.toBeNull();
    expect(middles[1]!.word).toBe(middles[0]!.word);
    // The word follows the guess they are shown, right or wrong, and never the truth.
    const { low, high } = estimate(w, WORLD, c, 'cash'), burned = estimate(w, WORLD, c, 'profitY');
    const guess = (low + high) / (-(burned.low + burned.high) / 12);
    expect(middles[1]!.word).toBe(guess < 6 ? 'underSixMonths' : 'underAYear');
  });

  it('is offered with the word of the company that it has money, whatever it looks like from outside', () => {
    const { w, c, player } = world();
    const offer = { companyId: c.id, kind: 'ceo', area: null, why: 'retired' } as JobOffer;
    for (const point of c.history) point.profit = -500_000_00;
    transfer(w, c.id, WORLD, balance(w, c.id) - 12 * 500_000_00, 'costs');
    expect(moneySeen(w, player, c, offer)).toBe('sound');
    // It is their word only while it is true.
    transfer(w, c.id, WORLD, 9 * 500_000_00, 'costs');
    expect(moneySeen(w, player, c, offer)).toBe('underSixMonths');
  });

  it('the player who works there never rises unasked', () => {
    const { w, c, player } = insider();
    w.pack.params.jobs.offersPerYear = 0;
    expect(succession(w, c, 'retired')).toBe(false);
    appointCeo(w, c, null, 'retired');
    expect(c.ceoId).not.toBe(player);
  });

  it('who asked for it waits for the head to go, and is then judged at once', () => {
    const { w, c, player } = world();
    expect(applyCommand(w, { c: 'applyFor', post: ceo(c) })).toEqual(OK);
    w.day += 100;
    stepJobsDay(w);
    expect(applications(w)).toHaveLength(1);
    expect(succession(w, c, 'retired')).toBe(true);
    expect(c.ceoId).toBe(player);
    expect(newsOf(w, 'applicationAnswered').at(-1)!.data).toEqual({ kind: 'ceo', outcome: 'accepted' });
    const late = world();
    applyCommand(late.w, { c: 'applyFor', post: ceo(late.c) });
    late.w.day += 365;
    stepJobsDay(late.w);
    expect(newsOf(late.w, 'applicationAnswered').at(-1)!.data).toEqual({ kind: 'ceo', outcome: 'refused', reason: 'notHiring' });
    expect(applications(late.w)).toEqual([]);
  });
});

describe('on a board', () => {
  function withBoard(change: Partial<Company> = {}) {
    const made = world(change);
    const seated = [mkPerson(made.w), mkPerson(made.w)];
    seated.forEach((p) => (p.repIndustry = 0));
    return { ...made, seated: seated.map((p) => p.id) };
  }

  it('a free seat is offered, kept, and given by the vote of the shareholders', () => {
    const { w, c, player, seated } = withBoard();
    // Who had all the shares would have all the seats by right.
    issueShares(w, c.id, PUBLIC, 900_000);
    mkBoard(w, c, seated);
    c.board!.size = 5;
    const offer = untilOffered(w);
    expect(offer).toMatchObject({ kind: 'director', area: null });
    expect(offerSeats(w, c)).toEqual({ chair: false, seat: true });
    w.day = dayFromIso('2028-04-01');
    stepBoardsQuarter(w);
    expect(c.pendingMotionIds.map((id) => w.motions[id]!.kind)).not.toContain('appointIndependent');
    accept(w);
    const m = w.motions[c.pendingMotionIds.at(-1)!]!;
    expect(m).toMatchObject({ kind: 'appointIndependent', proposerId: null, payload: { personId: player } });
    expect(seatOf(c, player)).toBeNull();
    castVote(w, m.id, c.ceoId, 'yes');
    // Nobody comes in while the board votes on the items of the quarter.
    for (let i = 0; i < 30 && seatOf(c, player) === null; i++) advanceDay(w);
    expect(seatOf(c, player)).toMatchObject({ kind: 'independent', holderId: null });
  });

  it('the chair is offered to who sits there and is best known; accepting is standing for it', () => {
    const { w, c, player, seated } = withBoard();
    mkBoard(w, c, [...seated, player]);
    w.persons[player]!.repIndustry = 0.9;
    const offer = untilOffered(w);
    expect(offer.kind).toBe('chair');
    expect(offerSeats(w, c)).toEqual({ chair: true, seat: false });
    accept(w);
    expect(w.motions[c.pendingMotionIds.at(-1)!]).toMatchObject({ kind: 'electChair', payload: { personId: player } });
    const outside = withBoard();
    mkBoard(outside.w, outside.c, [...outside.seated, mkPerson(outside.w).id]);
    for (let i = 0; i < 12; i++) { outside.w.day = addMonths(outside.w.day, 1); stepJobsMonth(outside.w); }
    expect(offers(outside.w)).toEqual([]);
  });

  /** The player has sent somebody to sit in their right, and left the seat on the day the clock says. */
  function delegate() {
    const { w, c, player } = world();
    w.player!.everHeld[c.id] = w.day;
    w.day += 1;
    issueShares(w, c.id, player, 60_000);
    syncBoard(w, c);
    expect(seatOf(c, player)).not.toBeNull();
    const [left, before] = [w.day, attentionOf(w, player)];
    expect(applyCommand(w, { c: 'leaveSeat', companyId: c.id, what: 'seat' })).toEqual(OK);
    expect(seatOf(c, player)).toBeNull();
    return { w, c, player, left, before, back: { c: 'retakeSeat', companyId: c.id } as Command };
  }

  it('a seat taken back in person: the block starts that day, the attention rises, and a save later it is still theirs', () => {
    const { w, c, player, left, before, back } = delegate();
    Object.assign(c, { listed: true, price: 100 });
    w.day = boundUntil(w, left);
    // Outside the first days of a quarter, where who sits may not trade.
    expect(mayTrade(w, player, c).ok).toBe(true);
    const sent = c.board!.seats.find((s) => s.holderId === player)!;
    const m = openMotion(w, c.id, 'course', null, { course: 0 });
    m.votes[sent.personId] = 'no';
    const attention = attentionOf(w, player);
    expect(applyCommand(w, back)).toEqual(OK);
    expect(seatOf(c, player)).toEqual({ ...sent, personId: player, sinceDay: w.day });
    expect(holdsPost(w, sent.personId, c.id)).toBe(false);
    expect(m.votes).toEqual({ [player]: 'no' });
    expect(attentionOf(w, player)).toBeGreaterThan(attention);
    expect(attentionOf(w, player)).toBe(before);
    expect(mayTrade(w, player, c).ok).toBe(false);
    syncBoard(w, c);
    const again = deserialize(serialize(w));
    expect(seatOf(again.companies[c.id]!, player)).toEqual(seatOf(c, player));
    expect(checkInvariants(again)).toEqual([]);
    // Who sits there already has nothing to take back.
    expect(applyCommand(w, back)).toEqual(no('notAllowed'));
  });

  it('nor before the votes of the next meeting after leaving it are over', () => {
    const { w, left, back } = delegate();
    for (const day of [left, left + 1, boundUntil(w, left) - 1]) {
      w.day = day;
      const before = JSON.stringify(w);
      expect(applyCommand(w, back)).toEqual(no('cooldown'));
      expect(JSON.stringify(w)).toBe(before);
    }
    w.day = boundUntil(w, left);
    expect(applyCommand(w, back)).toEqual(OK);
    // And once a quarter at most: leaving again starts it all over.
    applyCommand(w, { c: 'leaveSeat', companyId: (back as { companyId: Id }).companyId, what: 'seat' });
    expect(applyCommand(w, back)).toEqual(no('cooldown'));
  });

  it('no seat comes back once the shares are sold', () => {
    const { w, c, player, left, back } = delegate();
    transferShares(w, c.id, player, c.ceoId, 60_000);
    w.day = boundUntil(w, left);
    expect(applyCommand(w, back)).toEqual(no('notAllowed'));
    expect(applyCommand(w, { c: 'retakeSeat', companyId: 999_999 })).toEqual(no('notFound'));
  });
});

describe('applications', () => {
  it('for an empty post are answered in a few weeks, and won by who is better', () => {
    const { w, c, player } = world();
    empty(w, c, 'finance');
    const id = w.nextId;
    expect(applyCommand(w, { c: 'applyFor', post: exec(c, 'finance') })).toEqual(OK);
    expect(w.nextId).toBe(id);
    const { answersDay } = applications(w)[0]!;
    expect(answersDay - w.day).toBeGreaterThanOrEqual(7);
    expect(answersDay - w.day).toBeLessThanOrEqual(21);
    w.day = answersDay - 1;
    stepJobsDay(w);
    expect(c.execs.finance).toBeNull();
    w.day += 1;
    stepJobsDay(w);
    expect(c.execs.finance!.personId).toBe(player);
    expect(applications(w)).toEqual([]);
    sound(w);
  });

  it('say why it is no: somebody better, then a year of rest; or nobody is wanted, and they may ask again', () => {
    const refused = (spoil: (w: World, c: Company) => void, rests = true) => {
      const { w, c } = world();
      empty(w, c, 'finance');
      expect(applyCommand(w, { c: 'applyFor', post: exec(c, 'finance') })).toEqual(OK);
      spoil(w, c);
      w.day = applications(w)[0]!.answersDay;
      stepJobsDay(w);
      const [application] = applications(w);
      if (!rests) {
        expect(application).toBeUndefined();
        expect(applyCommand(w, { c: 'applyFor', post: ceo(c) })).toEqual(OK);
        return newsOf(w, 'applicationAnswered').at(-1)!.data.reason;
      }
      expect(applyCommand(w, { c: 'applyFor', post: ceo(c) })).toEqual(no('cooldown'));
      expect(applyCommand(w, { c: 'withdrawApplication', applicationId: application!.id })).toEqual(no('notAllowed'));
      expect(newsOf(w, 'applicationAnswered').at(-1)!.data).toMatchObject({ outcome: 'refused', reason: application!.refused!.why });
      sound(w);
      w.day += 365;
      stepJobsDay(w);
      expect(applyCommand(w, { c: 'applyFor', post: ceo(c) })).toEqual(OK);
      return application!.refused!.why;
    };
    expect(refused((w) => {
      for (const id of w.talent) setSkill(w.persons[id]!, 0.99);
      setSkill(w.persons[w.playerId!]!, 0.05);
    })).toBe('betterCandidate');
    expect(refused((w) => (w.pack.params.team.postsByStage.growth = 3), false)).toBe('notHiring');
    expect(refused((w, c) => { hireExec(w, c, 'finance', mkPerson(w).id, false); tidyJobs(w); })).toBe('betterCandidate');
  });

  it('are one for each company and a few in all, may be withdrawn, and not made for oneself', () => {
    const { w, c, player } = world();
    const others = [company(w), company(w), company(w)];
    expect(applyCommand(w, { c: 'applyFor', post: ceo(c) })).toEqual(OK);
    expect(applyCommand(w, { c: 'applyFor', post: ceo(c) })).toEqual(no('pending'));
    expect(applyCommand(w, { c: 'applyFor', post: ceo(others[0]!) })).toEqual(OK);
    expect(applyCommand(w, { c: 'applyFor', post: ceo(others[1]!) })).toEqual(OK);
    expect(applyCommand(w, { c: 'applyFor', post: ceo(others[2]!) })).toEqual(no('pending'));
    expect(applyCommand(w, { c: 'withdrawApplication', applicationId: applications(w)[0]!.id })).toEqual(OK);
    expect(applyCommand(w, { c: 'withdrawApplication', applicationId: 77_777 })).toEqual(no('notFound'));
    // It leaves room for another, but that company is not to be asked again for a year.
    expect(applyCommand(w, { c: 'applyFor', post: ceo(c) })).toEqual(no('cooldown'));
    expect(applyCommand(w, { c: 'withdrawApplication', applicationId: applications(w)[0]!.id })).toEqual(no('notAllowed'));
    expect(newsOf(w, 'applicationAnswered')).toEqual([]);
    expect(careerView(w, player)!.applications.find(({ companyId }) => companyId === c.id)).toMatchObject({
      answersIso: null, refused: { why: 'withdrawn', againIso: isoFromDay(w.day + 365) },
    });
    const later = deserialize(serialize(w));
    later.day += 365;
    stepJobsDay(later);
    expect(applyCommand(later, { c: 'applyFor', post: ceo(later.companies[c.id]!) })).toEqual(OK);
    expect(applyCommand(w, { c: 'applyFor', post: ceo(others[2]!) })).toEqual(OK);
    w.player!.applications = {};
    expect(applyCommand(w, { c: 'applyFor', post: exec(c, 'finance') })).toEqual(no('postTaken'));
    expect(applyCommand(w, { c: 'applyFor', post: chair(c) })).toEqual(no('notAllowed'));
    expect(applyCommand(w, { c: 'applyFor', post: seat(c) })).toEqual(no('notAllowed'));
    expect(applyCommand(w, { c: 'applyFor', post: { companyId: 99_999, kind: 'ceo', area: null } })).toEqual(no('notFound'));
    const led = company(w);
    appointCeo(w, led, player, 'dismissed');
    empty(w, led, 'finance');
    expect(applyCommand(w, { c: 'applyFor', post: exec(led, 'finance') })).toEqual(no('notAllowed'));
  });
});

describe('pay', () => {
  let w: World, c: Company, player: Id;
  beforeEach(() => {
    ({ w, c, player } = world());
    w.pack.params.lifestyles = [0, 0, 0];
    w.player!.salaryM = 3_000_00;
  });
  const month = () => {
    const before = balance(w, player);
    w.day = addMonths(w.day, 1);
    for (const id of [...w.companyIds]) stepCompanyMonth(w, w.companies[id]!);
    stepPlayerMonth(w);
    expect(totalCash(w)).toBe(0);
    return balance(w, player) - before;
  };

  it('two salaries, one tax each, no generic salary; back the month after leaving', () => {
    const generic = month();
    const second = company(w);
    for (const [where, pay] of [[c, 5_000_01], [second, 7_000_03]] as const) {
      empty(w, where, 'finance');
      hireExec(w, where, 'finance', player, false).salaryM = pay;
    }
    const { taxRate } = w.pack.params;
    w.player!.lossCarry = 1_000_000_00;
    expect(month()).toBe(5_000_01 - Math.round(5_000_01 * taxRate) + 7_000_03 - Math.round(7_000_03 * taxRate));
    expect(w.player!.lossCarry).toBe(1_000_000_00);
    for (const where of [c, second]) applyCommand(w, { c: 'resign', post: exec(where, 'finance') });
    expect(month()).toBe(generic);
  });

  it('the Chair and the independents earn a part of the pay of the CEO, among the costs; who sits for a stake or works there does not', () => {
    const [chairs, sits, stake] = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
    mkBoard(w, c, [chairs, sits, stake, c.ceoId], chairs);
    Object.assign(seatOf(c, stake)!, { kind: 'shareholder', holderId: stake });
    const { fee } = w.pack.params.jobs;
    const [asChair, asOne] = [Math.round(fee.chair * c.ceoPayM), Math.round(fee.independent * c.ceoPayM)];
    expect([chairs, sits, stake, c.ceoId].map((id) => seatFeeM(w, c, id))).toEqual([asChair, asOne, 0, 0]);
    expect(seatFeesM(w, c)).toBe(asChair + asOne);
    expect(teamPayM(w, c)).toBe(c.ceoPayM + asChair + asOne);
    const before = balance(w, c.id);
    payTeamMonth(w, c);
    expect(before - balance(w, c.id)).toBe(teamPayM(w, c));
    c.stage = 'early';
    expect(seatFeesM(w, c)).toBe(0);
  });

  it('what comes in each month is what the posts pay after tax, or the salary of the game; and it is what who is in the red counts on', () => {
    expect(incomeM(w, player)).toEqual({ gross: 0, net: 0, generic: 3_000_00 });
    mkBoard(w, c, [player]);
    const fee = seatFeeM(w, c, player);
    const net = (pay: number) => pay - Math.round(pay * w.pack.params.taxRate);
    expect(incomeM(w, player)).toEqual({ gross: fee, net: net(fee), generic: 3_000_00 });
    const second = company(w);
    empty(w, second, 'finance');
    hireExec(w, second, 'finance', player, false).salaryM = 7_000_03;
    expect(incomeM(w, player)).toEqual({ gross: fee + 7_000_03, net: net(fee) + net(7_000_03), generic: null });
    expect(month()).toBe(incomeM(w, player).net);
    // In the red, and living on more than they earn: they sell for the hole and for what the next months will lack.
    const spare = 100_000_00;
    w.pack.params.lifestyles = [incomeM(w, player).net + spare, 0, 0];
    w.player!.lifestyle = 0;
    const listed = company(w, { listed: true, price: 1_00, stage: 'mature' });
    issueShares(w, listed.id, player, 50_000_000);
    issueShares(w, listed.id, PUBLIC, 500_000_000);
    w.pack.params.listedDailyVolumeCap = 1;
    transfer(w, player, WORLD, balance(w, player) + 1_00, 'living');
    settleShortfall(w);
    const wanted = w.pack.params.forcedSaleBufferMonths * spare;
    expect(balance(w, player)).toBeGreaterThanOrEqual(wanted);
    expect(balance(w, player)).toBeLessThan(wanted * 1.01);
  });

  it('the sixth paid seat pays nothing and still costs attention', () => {
    const where = Array.from({ length: 6 }, () => company(w));
    const fees: number[] = [];
    let attention = attentionOf(w, player);
    for (const x of where) {
      mkBoard(w, x, [player]);
      seatOf(x, player)!.sinceDay = w.day;
      expect(attentionOf(w, player)).toBeGreaterThan(attention);
      attention = attentionOf(w, player);
      w.day += 1;
    }
    for (const x of where) fees.push(seatFeeM(w, x, player));
    expect(fees.map((fee) => fee > 0)).toEqual([true, true, true, true, true, false]);
  });
});

describe('leaving', () => {
  it('costs fame soon after coming, and nothing later; the company stays without', () => {
    for (const [days, delta] of [[100, -0.02], [400, 0]] as const) {
      const { w, c, player } = world();
      empty(w, c, 'finance');
      hireExec(w, c, 'finance', player, false);
      w.day += days;
      Object.assign(w.persons[player]!, { repIndustry: 0.5, traits: [] });
      const before = fameOf(w, player);
      expect(applyCommand(w, { c: 'resign', post: exec(c, 'finance') })).toEqual(OK);
      expect(fameOf(w, player) - before).toBeCloseTo(delta, 6);
      expect(c.execs.finance).toBeNull();
      expect(newsOf(w, 'postLost').at(-1)!.data).toEqual({ kind: 'cLevel', area: 'finance', how: 'resigned' });
      expect(applyCommand(w, { c: 'applyFor', post: exec(c, 'finance') })).toEqual(no('cooldown'));
      expect(applyCommand(w, { c: 'resign', post: exec(c, 'finance') })).toEqual(no('noPost'));
      sound(w);
    }
  });

  it('the head of a company leaves it to somebody else, who is chosen at once', () => {
    const { w, c, player } = world();
    appointCeo(w, c, player, 'dismissed');
    expect(applyCommand(w, { c: 'resign', post: ceo(c) })).toEqual(OK);
    expect(c.ceoId).not.toBe(player);
    expect(offers(w)).toEqual([]);
    sound(w);
  });

  it('who is dismissed keeps their shares, and is told', () => {
    const { w, c, player } = world();
    issueShares(w, c.id, player, 1_000);
    empty(w, c, 'finance');
    hireExec(w, c, 'finance', player, false);
    vacate(w, c, 'finance', 'dismissed');
    expect(c.shares[player]).toBe(1_000);
    expect(newsOf(w, 'postLost').at(-1)!.data.how).toBe('dismissed');
  });

  /** The player has come to the company with shares of it, and bought as many besides. */
  function withShares() {
    const { w, c, player } = world();
    empty(w, c, 'finance');
    w.pack.params.team.grantProbability = 1;
    untilOffered(w);
    accept(w);
    const given = c.shares[player]!;
    issueShares(w, c.id, player, given);
    w.player!.costBasis[c.id] = 5_000_00;
    return { w, c, player, given, leave: () => applyCommand(w, { c: 'resign', post: rolesOf(w, player).find((r) => r.kind !== 'shareholder') as PostRef }) };
  }

  it('gives back the shares that came with the post if it is soon, and the preview says so', () => {
    const { w, c, player, given, leave } = withShares();
    const outstanding = c.sharesOutstanding;
    w.player!.listings[900] = { id: 900, companyId: c.id, shares: 2 * given, pricePerShare: 1_00, openedDay: w.day };
    const before = JSON.stringify(w);
    expect(resignPreview(w, player, exec(c, 'finance'))).toEqual({ leftEarly: true, inCrisis: false, sharesBack: given });
    expect(JSON.stringify(w)).toBe(before);
    expect(leave()).toEqual(OK);
    expect(c.shares[player]).toBe(given);
    expect(c.sharesOutstanding).toBe(outstanding - given);
    // What was bought keeps all its cost, and nothing is for sale that is not theirs.
    expect(w.player!.costBasis[c.id]).toBe(5_000_00);
    expect(w.player!.lossCarry).toBe(0);
    expect(w.player!.listings).toEqual({});
    expect(checkInvariants(w)).toEqual([]);
    expect(deserialize(serialize(w)).companies[c.id]!.shares).toEqual(c.shares);
  });

  it('also from the head of the company, if it has made them rise; and what is left, if they have sold some', () => {
    const risen = withShares();
    appointCeo(risen.w, risen.c, risen.player, 'retired');
    expect(resignPreview(risen.w, risen.player, ceo(risen.c))!.sharesBack).toBe(risen.given);
    risen.leave();
    expect(risen.c.shares[risen.player]).toBe(risen.given);
    // Only to keep the game going may they have been sold before: what is left goes back.
    const sold = withShares();
    transfer(sold.w, WORLD, sold.c.ceoId, 1_000_000_000_00, 'seed');
    sellPrivate(sold.w, sold.c.id, sold.c.ceoId, 2 * sold.given - 1, 1);
    expect(sold.leave()).toEqual(OK);
    expect(sold.c.shares[sold.player]).toBeUndefined();
    expect(sold.w.player!.costBasis).toEqual({});
    expect(checkInvariants(sold.w)).toEqual([]);
  });

  describe('the shares that came with the post', () => {
    const list = (c: Company, shares: number): Command => ({ c: 'listForSale', companyId: c.id, shares, pricePerShare: 1 });

    it('are not sold nor offered for a year; the others are free', () => {
      const { w, c, player, given } = withShares();
      const until = w.day + 365;
      expect(lockedShares(w, c)).toEqual({ why: 'post', shares: given, until });
      expect(applyCommand(w, list(c, given + 1))).toEqual(no('sharesLocked'));
      expect(applyCommand(w, list(c, 2 * given + 1))).toEqual(no('insufficientShares'));
      const buyer = mkPerson(w).id;
      transfer(w, WORLD, buyer, 1_000_000_00, 'seed');
      const bid = { companyId: c.id, buyerId: buyer, shares: 2 * given, pricePerShare: 1, openedDay: w.day, expiresDay: w.day + 30 };
      w.player!.bids[800] = { id: 800, ...bid };
      expect(applyCommand(w, { c: 'acceptBid', bidId: 800, shares: given + 1 })).toEqual(no('sharesLocked'));
      expect(dealsView(w, player).bids[0]).toMatchObject({ free: given, held: 2 * given, locked: { shares: given, untilIso: isoFromDay(until) } });
      expect(applyCommand(w, list(c, 1))).toEqual(OK);
      expect(applyCommand(w, { c: 'acceptBid', bidId: 800, shares: given })).toEqual(no('sharesLocked'));
      expect(applyCommand(w, { c: 'acceptBid', bidId: 800, shares: given - 1 })).toEqual(OK);
      expect(lockedShares(w, c)!.shares).toBe(given);
      // With nothing left that may be sold, a bid has no object.
      w.player!.listings = {};
      sellPrivate(w, c.id, buyer, 1, 1);
      w.player!.bids[801] = { id: 801, ...bid };
      stepPlayerDay(w);
      expect(w.player!.bids).toEqual({});
      expect(deserialize(serialize(w)).companies[c.id]!.grants).toEqual(c.grants);
      w.day = until - 1;
      expect(applyCommand(w, list(c, 1))).toEqual(no('sharesLocked'));
      w.day = until;
      expect(lockedShares(w, c)).toBeNull();
      expect(applyCommand(w, list(c, given))).toEqual(OK);
    });

    it('are said to be locked wherever the player reads of them', () => {
      const { w, c, player, given } = withShares();
      const locked = { why: 'post', shares: given, untilIso: isoFromDay(w.day + 365) };
      expect(portfolioView(w, player).find(({ companyId }) => companyId === c.id)!.locked).toEqual(locked);
      expect(companyView(w, player, c.id)!.position!.locked).toEqual(locked);
      const offered = world();
      empty(offered.w, offered.c, 'finance');
      offered.w.pack.params.team.grantProbability = 1;
      untilOffered(offered.w);
      const view = () => careerView(offered.w, offered.player)!.offers[0]!;
      expect(view().sharesLockedUntilIso).toBe(isoFromDay(offered.w.day + 365));
      offers(offered.w)[0]!.sharesPart = 0;
      expect(view().sharesLockedUntilIso).toBeNull();
    });

    it('stay locked for who is dismissed, who keeps them even if they come back and then resign', () => {
      const { w, c, player, given, leave } = withShares();
      vacate(w, c, 'finance', 'dismissed');
      expect(lockedShares(w, c)!.shares).toBe(given);
      expect(applyCommand(w, list(c, given + 1))).toEqual(no('sharesLocked'));
      w.day += 10;
      appointCeo(w, c, player, 'dismissed');
      expect(resignPreview(w, player, ceo(c))!.sharesBack).toBe(0);
      leave();
      expect(c.shares[player]).toBe(2 * given);
      expect(lockedShares(w, c)!.shares).toBe(given);
    });

    it('are as many more after a split, and follow all the others once the company is listed or sold', () => {
      const { w, c, player, given } = withShares();
      multiplyShares(w, c.id, 10);
      expect(lockedShares(w, c)!.shares).toBe(10 * given);
      const listed = structuredClone(w);
      listed.companies[c.id]!.listed = true;
      expect(lockedShares(listed, listed.companies[c.id]!)).toBeNull();
      expect(resignPreview(listed, player, exec(c, 'finance'))!.sharesBack).toBe(0);
      // Sold with all the others to a fund: those they buy after are theirs.
      const buyer = mkPerson(w).id;
      transfer(w, WORLD, buyer, 1_000_000_00, 'seed');
      sellPrivate(w, c.id, buyer, c.shares[player]!, 1);
      issueShares(w, c.id, player, 50);
      expect(lockedShares(w, c)).toBeNull();
    });

    it('never count as the success of who invests, however much they are sold for', () => {
      const raised = (isGrant: boolean) => {
        const { w, c, player, given } = withShares();
        w.pack.params.abilities.grows = true;
        w.day += 1_000;
        if (!isGrant) c.grants = [];
        // One share alone was bought, long ago, and for next to nothing.
        transferShares(w, c.id, player, c.ceoId, given - 1);
        w.player!.costBasis[c.id] = 1_00;
        w.player!.costDay[c.id] = w.day - 1_000;
        const buyer = mkPerson(w).id;
        transfer(w, WORLD, buyer, 1_000_000_000_00, 'seed');
        transfer(w, player, WORLD, balance(w, player), 'living');
        const sell = (shares: number) => sellPrivate(w, c.id, buyer, shares, Math.ceil(100_000_000_00 / given));
        sell(given);
        sell(1);
        expect(checkInvariants(w)).toEqual([]);
        return w.persons[player]!.raises !== undefined;
      };
      expect(raised(false)).toBe(true);
      expect(raised(true)).toBe(false);
    });
  });

  it('keeps them after a year, or if it is the company that sends them away', () => {
    const late = withShares();
    late.w.day += 365;
    expect(resignPreview(late.w, late.player, exec(late.c, 'finance'))).toEqual({ leftEarly: false, inCrisis: false, sharesBack: 0 });
    late.leave();
    expect(late.c.shares[late.player]).toBe(2 * late.given);
    const sent = withShares();
    vacate(sent.w, sent.c, 'finance', 'dismissed');
    expect(sent.c.shares[sent.player]).toBe(2 * sent.given);
  });

  it('a company that ends takes the post with it, and says so', () => {
    const { w, c, player } = world();
    empty(w, c, 'finance');
    hireExec(w, c, 'finance', player, false);
    endCompany(w, c.id, 'liquidated');
    expect(newsOf(w, 'postLost').at(-1)).toMatchObject({ companyId: c.id, data: { kind: 'cLevel', area: 'finance', how: 'laidOff' } });
    expect(checkInvariants(w)).toEqual([]);
  });
});

it('where the player leads with no board, the company does not change by itself the course they have chosen', () => {
  const quarters = (chosen: boolean) => {
    const { w, c, player } = world();
    appointCeo(w, c, player, 'dismissed');
    w.pack.params.team.courseCooldownQuarters = 1;
    c.courseSinceDay = w.day - 1_000;
    const usual = wantedCourse(w, c);
    const other = usual === 'profit' ? 'growth' : 'profit';
    if (chosen) expect(applyCommand(w, { c: 'setCourse', companyId: c.id, course: other })).toEqual(OK);
    else c.course = other;
    for (let i = 0; i < 2; i++) {
      w.day = addMonths(quarterStart(w.day), 3);
      expect(wantedCourse(w, c)).toBe(usual);
      stepCoursesQuarter(w, c);
    }
    return c.course === other;
  };
  expect(quarters(true)).toBe(true);
  // One that nobody has chosen changes as it always did.
  expect(quarters(false)).toBe(false);
});

it('the preview says what a post takes and what it is worth, and changes nothing', () => {
  const { w, c, player } = world();
  w.player!.salaryM = 3_000_00;
  empty(w, c, 'finance');
  const [text, before] = [JSON.stringify(w), attentionOf(w, player)];
  const preview = jobPreview(w, player, exec(c, 'finance'));
  expect(JSON.stringify(w)).toBe(text);
  expect(preview).toMatchObject({ salaryLost: 3_000_00, after: before + preview.attention });
  hireExec(w, c, 'finance', player, false);
  expect(attentionOf(w, player)).toBe(preview.after);
  const toLead = jobPreview(w, player, ceo(c));
  appointCeo(w, c, player, 'dismissed');
  expect(attentionOf(w, player)).toBe(toLead.after);
});

it('in a world without a player nothing is drawn or kept', () => {
  const w = smallWorld(703, 0.03);
  const before = JSON.stringify(w);
  stepJobsDay(w);
  stepJobsMonth(w);
  tidyJobs(w);
  for (const c of Object.values(w.companies)) {
    expect(succession(w, c, 'retired')).toBe(false);
    expect(offerSeats(w, c)).toEqual({ chair: false, seat: false });
  }
  expect(JSON.stringify(w)).toBe(before);
});
