/**
 * Where the engine asks about the working life of the player: each question is asked at the right
 * moment, and its answer counts. The answers are made up here; the modules have tests of their own.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { syncBoard } from '../../src/engine/board';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { stepChallengeMonth } from '../../src/engine/challenges';
import { applyCommand } from '../../src/engine/commands';
import { monthlyCosts, stepCompanyMonth } from '../../src/engine/financials';
import { castVote, openMotion } from '../../src/engine/governance';
import { mayTrade } from '../../src/engine/inside';
import * as jobs from '../../src/engine/jobs';
import { endCompany } from '../../src/engine/lifecycle';
import * as mandate from '../../src/engine/mandate';
import { stepBoardsQuarter } from '../../src/engine/meetings';
import { maybeProposeRound, openRound } from '../../src/engine/rounds';
import * as setbacks from '../../src/engine/setbacks';
import { appointCeo, stepTeamMonth } from '../../src/engine/team';
import { advanceDay, buryDead } from '../../src/engine/tick';
import type { Command, Company, World } from '../../src/engine/types';
import { teamPayM } from '../../src/engine/valuation';
import { mkBoard, mkCompany, mkPerson, mkTeam, withPlayer } from './helpers';

vi.mock('../../src/engine/jobs', { spy: true });
vi.mock('../../src/engine/mandate', { spy: true });
vi.mock('../../src/engine/setbacks', { spy: true });
beforeEach(() => void vi.resetAllMocks());

/** A growing company with cash and an average team, whose shares are all of the player. */
function world(change: Partial<Company> = {}): { w: World; c: Company; player: number } {
  const w = withPlayer('large');
  const ceo = mkPerson(w);
  const c = mkCompany(w, { stage: 'growth', ceoId: ceo.id, revenueM: 100_000_00, costsM: 80_000_00, employees: 10, ...change });
  mkTeam(w, c);
  issueShares(w, c.id, w.playerId!, 1_000);
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 24), revenue: c.revenueM, profit: 20_000_00, cash: 0, valuation: 0 });
  for (let i = 0; i < 20; i++) w.talent.push(mkPerson(w, { skill: 0.3 }).id);
  return { w, c, player: w.playerId! };
}

describe('a post kept for the player', () => {
  it('is given to nobody, and the next one is filled', () => {
    const { w, c } = world();
    [c.execs.finance, c.execs.product] = [null, null];
    w.roles = Object.fromEntries(Object.entries(w.roles).filter(([, posts]) => posts.every((r) => r.area !== 'finance' && r.area !== 'product')));
    w.pack.params.team.fillOrder = ['finance', 'product', 'commercial', 'operations'];
    vi.mocked(jobs.heldForOffer).mockImplementation((_w, _c, area) => area === 'finance');
    for (let i = 0; i < 6 && c.execs.product === null; i++) stepTeamMonth(w, c);
    expect(c.execs.finance).toBeNull();
    expect(c.execs.product).not.toBeNull();
  });

  it.each([true, false])('at the head of a company: who leaves stays until the answer (%s)', (offered) => {
    const { w, c } = world();
    const before = c.ceoId;
    w.pack.params.team.ceoQuitYearly = 12;
    vi.mocked(jobs.succession).mockReturnValue(offered);
    stepTeamMonth(w, c);
    expect(jobs.succession).toHaveBeenCalledWith(w, c, 'resigned');
    expect(c.ceoId === before).toBe(offered);
  });

  it.each([true, false])('and so does who is voted out, with nobody named (%s)', (offered) => {
    const { w, c, player } = world();
    const before = c.ceoId;
    vi.mocked(jobs.succession).mockReturnValue(offered);
    const m = openMotion(w, c.id, 'replaceCeo', player);
    castVote(w, m.id, player, 'yes');
    advanceDay(w);
    expect(m.status).toBe('passed');
    expect(jobs.succession).toHaveBeenCalledWith(w, c, 'dismissed');
    expect(c.ceoId === before).toBe(offered);
  });

  it('nobody is asked where somebody is named, the player included', () => {
    const { w, c, player } = world();
    const m = openMotion(w, c.id, 'replaceCeo', player, { successorId: player });
    castVote(w, m.id, player, 'yes');
    advanceDay(w);
    expect(jobs.succession).not.toHaveBeenCalled();
    expect(c.ceoId).toBe(player);
  });

  it.each([true, false])('on a board: nobody else is put forward for it (%s)', (offered) => {
    const { w, c } = world();
    const seated = [mkPerson(w), mkPerson(w)];
    mkBoard(w, c, seated.map((p) => p.id));
    c.board!.size = 5;
    vi.mocked(jobs.offerSeats).mockReturnValue({ chair: offered, seat: offered });
    w.day = dayFromIso('2027-04-01');
    stepBoardsQuarter(w);
    const kinds = c.pendingMotionIds.map((id) => w.motions[id]!.kind);
    expect(kinds.includes('electChair')).toBe(!offered);
    expect(kinds.includes('appointIndependent')).toBe(!offered);
  });
});

describe('a company led by a player who keeps its decisions', () => {
  it('neither hires, nor dismisses, nor lets anybody go; people still leave by themselves', () => {
    const { w, c } = world();
    vi.mocked(mandate.hiresAlone).mockReturnValue(false);
    Object.assign(w.pack.params.team, { fireBelowStars: 6, fireAfterMonths: 0, quitYearly: 0, ceoQuitYearly: 0 });
    c.history.forEach((point) => (point.profit = -10_000_00));
    const posts = JSON.stringify(c.execs);
    stepTeamMonth(w, c);
    expect(JSON.stringify(c.execs)).toBe(posts);
    w.pack.params.team.quitYearly = 12;
    stepTeamMonth(w, c);
    expect(Object.values(c.execs)).toEqual([null, null, null, null]);
    stepTeamMonth(w, c);
    expect(Object.values(c.execs)).toEqual([null, null, null, null]);
  });

  it('does not ask for capital by itself', () => {
    const { w, c } = world();
    c.history.forEach((point) => (point.profit = -10_000_00));
    vi.mocked(mandate.raisesAlone).mockReturnValue(false);
    expect(maybeProposeRound(w, c)).toBeNull();
    vi.mocked(mandate.raisesAlone).mockReturnValue(true);
    expect(maybeProposeRound(w, c)?.kind).toBe('capitalIncrease');
  });

  it('may ask for a price of its own', () => {
    const { w, c } = world();
    expect(() => openRound(w, c.id, 100_000_00, 0)).toThrow(RangeError);
    expect(openRound(w, c.id, 100_000_00, 12_34).pricePerShare).toBe(12_34);
    const voted = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
    issueShares(w, voted.id, w.playerId!, 1_000);
    const m = openMotion(w, voted.id, 'capitalIncrease', null, { targetAmount: 100_000_00, pricePerShare: 77 });
    castVote(w, m.id, w.playerId!, 'yes');
    advanceDay(w);
    expect(w.rounds[voted.lastRoundId!]!.pricePerShare).toBe(77);
  });
});

describe('what has happened to a company', () => {
  it('acts on its sales and on all its costs, and seats that are paid are among them', () => {
    const [plain, struck] = [world(), world()];
    const month = ({ w, c }: ReturnType<typeof world>) => {
      w.pack.params.model.noiseSd.growth = 0;
      stepCompanyMonth(w, c);
      return c;
    };
    const before = month(plain);
    vi.mocked(setbacks.lasting).mockReturnValue({ growthM: -0.02, costs: 1.1 });
    const after = month(struck);
    expect(after.revenueM / before.revenueM).toBeCloseTo(0.98 / 1, 2);
    const costs = monthlyCosts(struck.w, struck.c, struck.w.pack.sectors[0]!);
    vi.mocked(setbacks.lasting).mockReturnValue({ growthM: 0, costs: 1 });
    expect(costs / monthlyCosts(struck.w, struck.c, struck.w.pack.sectors[0]!)).toBeCloseTo(1.1, 6);
    const pay = teamPayM(struck.w, struck.c);
    vi.mocked(jobs.seatFeesM).mockReturnValue(500);
    expect(teamPayM(struck.w, struck.c)).toBe(pay + 500);
  });

  it('is answered month by month from the signs to the fall, and no longer', () => {
    const { w, c } = world({ stage: 'mature' });
    c.challenge = { sinceDay: w.day, fallsOn: w.day + 40, endsOn: w.day + 400, keep: 0.5, fallen: false, answer: 0 };
    vi.mocked(setbacks.answerMonth).mockImplementation((_w, x) => void (x.challenge!.answer += 0.1));
    stepChallengeMonth(w, c);
    expect(c.challenge).toMatchObject({ answer: 0.1, fallen: false });
    w.day += 40;
    stepChallengeMonth(w, c);
    expect(c.challenge).toMatchObject({ answer: 0.2, fallen: true });
    stepChallengeMonth(w, c);
    expect(c.challenge!.answer).toBe(0.2);
  });

  it('keeps who must choose from trading its shares, listed or not', () => {
    const { w, c, player } = world();
    appointCeo(w, c, player, 'dismissed');
    expect(mayTrade(w, player, c)).toEqual({ ok: true });
    const card = { id: 1, companyId: c.id, def: 'x', openedDay: w.day, deadlineDay: w.day + 14 };
    vi.mocked(setbacks.openCardOf).mockReturnValue(card);
    for (const listed of [false, true]) {
      Object.assign(c, { listed, price: listed ? 100 : null });
      expect(mayTrade(w, player, c)).toEqual({ ok: false, why: 'setback', left: false, day: null, dayIs: null });
    }
  });
});

it('closes what is open about a company that ends and a person who dies', () => {
  const { w, c } = world();
  const { ceoId } = c;
  w.persons[ceoId]!.deathDay = w.day;
  buryDead(w, ceoId);
  endCompany(w, c.id, 'liquidated');
  for (const close of [jobs.closeJobsOf, setbacks.closeSetbacksOf]) {
    expect(close).toHaveBeenCalledWith(w, { personId: ceoId });
    expect(close).toHaveBeenCalledWith(w, { companyId: c.id });
  }
});

it('puts things in order after each command that is carried out, and each day', () => {
  const { w } = world();
  const tidy = [jobs.tidyJobs, mandate.tidyMandates, setbacks.tidySetbacks];
  applyCommand(w, { c: 'setLifestyle', level: 5 as 0 });
  for (const f of tidy) expect(f).not.toHaveBeenCalled();
  applyCommand(w, { c: 'setLifestyle', level: 1 });
  for (const f of tidy) expect(f).toHaveBeenCalledTimes(1);
  advanceDay(w);
  for (const f of tidy) expect(f).toHaveBeenCalledTimes(2);
  for (const f of [jobs.stepJobsDay, setbacks.stepSetbacksDay]) expect(f).toHaveBeenCalledTimes(1);
  for (const f of [jobs.stepJobsMonth, setbacks.stepSetbacksMonth]) expect(f).not.toHaveBeenCalled();
  while (w.day < dayFromIso('2027-02-01')) advanceDay(w);
  for (const f of [jobs.stepJobsMonth, setbacks.stepSetbacksMonth]) expect(f).toHaveBeenCalledTimes(1);
});

it('sends each command to who answers it', () => {
  const { w, c, player } = world();
  const post = { companyId: c.id, kind: 'ceo', area: null } as const;
  const at = { companyId: c.id };
  const sent: [(...args: never[]) => unknown, Command[]][] = [
    [jobs.carryOutJob, [
      { c: 'answerJobOffer', offerId: 1, accept: true }, { c: 'applyFor', post }, { c: 'withdrawApplication', applicationId: 1 }, { c: 'resign', post },
    ]],
    [mandate.carryOutMandate, [
      { c: 'hireExec', ...at, area: 'finance', personId: 1 }, { c: 'dismissExec', ...at, area: 'finance' }, { c: 'setCourse', ...at, course: 'growth' },
      { c: 'askRound', ...at, targetAmount: 1, pricePerShare: 1 }, { c: 'askDividend', ...at, payout: 0.4 },
      { c: 'askPurchase', ...at, targetId: 1, premiumPermille: 1 }, { c: 'askShareholders', ...at, kind: 'ipo' }, { c: 'askOwnPay', ...at, payM: 1 },
      { c: 'setDelegation', ...at, what: 'hiring', on: false },
    ]],
    [setbacks.carryOutSetback, [{ c: 'answerSetback', setbackId: 1, option: 0 }, { c: 'answerChallenge', ...at, effort: 1 }]],
  ];
  for (const [answer, commands] of sent) {
    for (const cmd of commands) {
      vi.mocked(answer).mockClear();
      applyCommand(w, cmd);
      expect(answer, cmd.c).toHaveBeenCalledWith(w, player, cmd);
    }
  }
  applyCommand(w, { c: 'retakeSeat', companyId: c.id });
  expect(jobs.retakeSeat).toHaveBeenCalledWith(w, player, c.id);
  syncBoard(w, c);
});
