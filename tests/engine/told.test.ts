/** What the player is told, and when time stops, once they work: how a purchase ends, why a post is lost, who hires, what to buy. */
import { describe, expect, it } from 'vitest';
import { addMonths, nextQuarterStart } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/commands';
import { fameOf } from '../../src/engine/fame';
import { castVote, openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { powerBlock } from '../../src/engine/mandate';
import { aiBoardVote, stepBoardsQuarter } from '../../src/engine/meetings';
import { addNews, foldPlayerNews } from '../../src/engine/news';
import { maybeProposeRound, openRound } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo, hireExec, stepTeamMonth, vacate } from '../../src/engine/team';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { COURSES, WORLD } from '../../src/engine/types';
import type { Company, Id, Motion, NewsKind, World } from '../../src/engine/types';
import { companyView, newsView, purchaseTargetsView } from '../../src/engine/views';
import { openPostsView } from '../../src/engine/views/career';
import { addWorkNews } from '../../src/engine/workIds';
import { alertsOf } from '../../src/worker/alerts';
import { dropMotions, mkBoard, mkCompany, mkPerson, mkTeam, runDays, withPlayer } from './helpers';

const M = 1_000_000_00;
const OK = { ok: true };
const no = (error: string) => ({ ok: false, error });

/** A growing company that earns, with cash for years, led by the player; its shares are all of its founder. */
function led(change: Partial<Company> = {}) {
  const w = withPlayer('large');
  Object.assign(w.pack.params.jobs, { offersPerYear: 0, perFameStar: 0 });
  Object.assign(w.pack.params.setbacks, { perYear: 0 });
  Object.assign(w.pack.params.team, { quitYearly: 0, ceoQuitYearly: 0, fireAfterMonths: 999 });
  const player = w.playerId!;
  const founder = mkPerson(w).id;
  const c = mkCompany(w, { stage: 'growth', ceoId: founder, revenueM: M, costsM: 0.8 * M, employees: 50, foundedDay: w.day - 3000, ...change });
  issueShares(w, c.id, founder, 10_000);
  transfer(w, WORLD, c.id, 60 * M, 'seed');
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 24), revenue: M, profit: 0.2 * M, cash: 60 * M, valuation: 0 });
  for (let i = 0; i < 10; i++) w.talent.push(mkPerson(w, { skill: 0.3 }).id);
  appointCeo(w, c, player, 'retired');
  w.news = [];
  w.playerNewsCount = 0;
  return { w, c, player, founder };
}

/** Another company of the sector, small and private, all of whoever leads it. */
function mkTarget(w: World, change: Partial<Company> = {}): Company {
  const boss = mkPerson(w).id;
  const t = mkCompany(w, { stage: 'early', ceoId: boss, revenueM: 0.05 * M, costsM: 0.04 * M, employees: 3, foundedDay: w.day - 2000, ...change });
  issueShares(w, t.id, boss, 1_000);
  return t;
}

const told = (w: World, kind: NewsKind) => w.news.filter((n) => n.kind === kind);
const shares = (w: World, c: Company, n: number) => issueShares(w, c.id, w.playerId!, n);
const buy = (w: World, c: Company, t: Company, premiumPermille = 0) =>
  applyCommand(w, { c: 'askPurchase', companyId: c.id, targetId: t.id, premiumPermille });
const offer = (w: World, t: Company) => Object.values(w.motions).find((m) => m.kind === 'acquisition' && m.companyId === t.id)!;

describe('how a purchase ends', () => {
  /** The holder of the target has answered; the days pass until it is closed. */
  function ends(vote: 'yes' | 'no', before: (w: World, c: Company, t: Company) => void = () => {}) {
    const { w, c, player } = led();
    const t = mkTarget(w);
    expect(buy(w, c, t)).toEqual(OK);
    castVote(w, offer(w, t).id, t.ceoId, vote);
    before(w, c, t);
    for (let i = 0; i < 40 && told(w, 'purchaseEnded').length === 0; i++) advanceDay(w);
    const [entry, ...others] = told(w, 'purchaseEnded');
    expect(others).toEqual([]);
    return { w, c, t, player, entry: entry! };
  }

  it('is told to who asked for it: bought, or refused by the shareholders', () => {
    for (const [vote, outcome] of [['yes', 'bought'], ['no', 'refused']] as const) {
      const { w, c, t, player, entry } = ends(vote);
      expect(entry, vote).toMatchObject({ companyId: c.id, personId: player, concernsPlayer: true, data: { targetId: t.id, target: t.name, outcome } });
      expect(entry.data.reason).toBeUndefined();
      expect(newsView(w, player, 0, 50, true).rows.find(({ kind }) => kind === 'purchaseEnded')!.data).toEqual(entry.data);
      expect(alertsOf(w)).toMatchObject({
        stops: false,
        notices: [{ kind: 'purchaseEnded', purchases: [{ companyId: c.id, companyName: c.name, targetId: t.id, targetName: t.name, outcome, why: null }] }],
      });
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('and why, if it falls through after a yes', () => {
    const broke = ends('yes', (w, c) => transfer(w, c.id, WORLD, balance(w, c.id), 'costs'));
    expect(broke.entry.data).toMatchObject({ outcome: 'fellThrough', reason: 'noCash' });
    const gone = ends('yes', (w, _, t) => endCompany(w, t.id, 'liquidated'));
    expect(gone.entry.data).toMatchObject({ outcome: 'fellThrough', reason: 'targetGone' });
  });

  it('and why, if the board says yes and the offer can no longer be made', () => {
    const cases: [string, (w: World, c: Company, t: Company, player: Id) => void][] = [
      ['targetBusy', (w, _, t) => { openRound(w, t.id, M); }],
      ['noCash', (w, c) => transfer(w, c.id, WORLD, balance(w, c.id), 'costs')],
      ['conflict', (w, _, t) => shares(w, t, 1)],
      ['targetGone', (w, _, t) => endCompany(w, t.id, 'bankrupt')],
      ['notForSale', (_, __, t) => { t.stage = 'idea'; }],
    ];
    for (const [reason, spoil] of cases) {
      const { w, c, player } = led();
      const others = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
      mkBoard(w, c, others);
      const t = mkTarget(w);
      expect(buy(w, c, t)).toEqual(OK);
      const item = Object.values(w.motions).find((m) => m.kind === 'acquire')!;
      w.day = item.votingFromDay;
      for (const id of others) if (item.status === 'open') castVote(w, item.id, id, 'yes');
      spoil(w, c, t, player);
      advanceDays(w, 1);
      expect(told(w, 'purchaseEnded').map(({ data }) => data), reason)
        .toEqual([{ targetId: t.id, target: t.name, outcome: 'notPut', reason }]);
    }
  });

  it('is not told to who has nothing to do with whoever buys', () => {
    const { w, c, player, founder } = led();
    const t = mkTarget(w);
    appointCeo(w, c, founder, 'dismissed');
    mkBoard(w, c, [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id]);
    const m = openMotion(w, c.id, 'acquire', null, { targetId: t.id, premiumPermille: 0 });
    for (const { personId } of c.board!.seats) if (m.status === 'open') castVote(w, m.id, personId, 'yes');
    expect(m.status).toBe('passed');
    expect(player).toBe(w.playerId);
    advanceDays(w, 60);
    expect(told(w, 'purchaseEnded')).toEqual([]);
  });
});

describe('why a post is lost', () => {
  it('for want of money, or for the end of the company, and how it ended', () => {
    const poor = led();
    appointCeo(poor.w, poor.c, poor.founder, 'dismissed');
    hireExec(poor.w, poor.c, 'finance', poor.player, false).salaryM = 9_000_00;
    poor.c.history.forEach((point) => (point.profit = -10 * M));
    transfer(poor.w, poor.c.id, WORLD, balance(poor.w, poor.c.id) - M, 'costs');
    stepTeamMonth(poor.w, poor.c);
    expect(told(poor.w, 'postLost').at(-1)!.data).toEqual({ kind: 'cLevel', area: 'finance', how: 'laidOff', why: 'noCash' });
    expect(alertsOf(poor.w).notices).toContainEqual({
      kind: 'postLost',
      posts: expect.arrayContaining([{ companyId: poor.c.id, companyName: poor.c.name, post: 'cLevel', area: 'finance', how: 'laidOff', why: 'noCash' }]) as unknown,
    });
    for (const fate of ['bankrupt', 'liquidated', 'acquired'] as const) {
      const { w, c, player } = led();
      endCompany(w, c.id, fate, fate === 'acquired' ? mkTarget(w).id : undefined);
      expect(told(w, 'postLost').at(-1)!.data).toEqual({ kind: 'ceo', how: 'laidOff', why: fate });
      expect(newsView(w, player, 0, 50, true).rows.find(({ kind }) => kind === 'postLost')!.data).toMatchObject({ why: fate });
    }
  });

  it('a company that is gone answers nobody, and offers nothing', () => {
    const { w } = led();
    const t = mkTarget(w, { stage: 'growth' });
    expect(applyCommand(w, { c: 'applyFor', post: { companyId: t.id, kind: 'cLevel', area: 'finance' } })).toEqual(OK);
    endCompany(w, t.id, 'bankrupt');
    expect(w.player!.applications).toEqual({});
    expect(told(w, 'applicationAnswered')).toEqual([]);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('the posts there are', () => {
  it('are those of companies that hire: not of one without the cash to', () => {
    const { w, player } = led();
    const t = mkTarget(w, { stage: 'growth' });
    const posts = () => openPostsView(w, player, 'cLevel').filter(({ companyId }) => companyId === t.id);
    t.history = [{ day: w.day - 30, revenue: 0, profit: -M, cash: 0, valuation: 0 }];
    expect(posts()).toEqual([]);
    transfer(w, WORLD, t.id, 100 * M, 'seed');
    expect(posts().length).toBeGreaterThan(0);
    expect(posts()[0]).toMatchObject({ sectorId: t.sectorId, stage: 'growth' });
  });

  it('a no for want of a post closes nothing: they may ask again at once', () => {
    const { w } = led();
    const t = mkTarget(w, { stage: 'growth' });
    const post = { companyId: t.id, kind: 'cLevel', area: 'finance' } as const;
    transfer(w, WORLD, t.id, 100 * M, 'seed');
    applyCommand(w, { c: 'applyFor', post });
    const asked = Object.values(w.player!.applications)[0]!;
    transfer(w, t.id, WORLD, balance(w, t.id), 'costs');
    t.history = [{ day: w.day, revenue: 0, profit: -M, cash: 0, valuation: 0 }];
    asked.answersDay = w.day + 1;
    advanceDay(w);
    expect(told(w, 'applicationAnswered').at(-1)!.data).toMatchObject({ outcome: 'refused', reason: 'notHiring' });
    expect(applyCommand(w, { c: 'applyFor', post })).toEqual(OK);
  });
});

describe('whoever sits in the right of the player', () => {
  /** The player holds enough for a delegate, whom they have sent, and does not sit. */
  function sent() {
    const s = led();
    const { w, c, player, founder } = s;
    appointCeo(w, c, founder, 'dismissed');
    shares(w, c, 5_000);
    const [delegate, other] = [mkPerson(w).id, mkPerson(w).id];
    mkBoard(w, c, [delegate, other, mkPerson(w).id]);
    c.board!.seats[0]!.holderId = player;
    c.board!.seats[0]!.kind = 'stake';
    return { ...s, delegate, other };
  }

  it('backs what the player has asked for, and judges the rest', () => {
    const { w, c, player, delegate, other } = sent();
    const unwanted = COURSES.findIndex((course) => course !== c.course && course !== 'growth');
    const mine = openMotion(w, c.id, 'course', player, { course: unwanted });
    const theirs: Motion = { ...mine, proposerId: null };
    const judged = aiBoardVote(w, theirs, other);
    expect([aiBoardVote(w, mine, delegate), aiBoardVote(w, theirs, delegate)]).toEqual(['yes', judged]);
    expect(judged).toBe('no');
    // An item that was there already, which they have asked for too: only if it is for the same course.
    theirs.asked = { day: w.day, course: unwanted };
    expect(aiBoardVote(w, theirs, delegate)).toBe('yes');
    theirs.asked.course = COURSES.findIndex((_, i) => i !== unwanted);
    expect(aiBoardVote(w, theirs, delegate)).toBe('no');
  });

  it('so too for a new head of the company', () => {
    const { w, c, player, delegate } = sent();
    const m = openMotion(w, c.id, 'replaceCeo', player, { successorId: player });
    expect(aiBoardVote(w, m, delegate)).toBe('yes');
  });
});

describe('the board and its Chair', () => {
  it('does not put forward for a year who has just been refused, but may somebody else', () => {
    const { w, c } = led();
    const [first, second, third] = [0.8, 0.5, 0.3].map((repIndustry) => mkPerson(w, { repIndustry }).id) as [Id, Id, Id];
    mkBoard(w, c, [first, second, third]);
    expect(fameOf(w, first)).toBeGreaterThan(fameOf(w, second));
    const candidates: (Id | undefined)[] = [];
    for (let i = 0; i < 6; i++) {
      w.day = nextQuarterStart(w.day);
      stepBoardsQuarter(w);
      const m = Object.values(w.motions).find((one) => one.kind === 'electChair' && one.openedDay === w.day);
      if (m !== undefined) {
        candidates.push(m.payload.personId);
        for (const id of [first, second, third]) if (m.status === 'open') castVote(w, m.id, id, 'no');
      } else candidates.push(undefined);
      runDays(w, 20);
    }
    expect(candidates).toEqual([first, second, third, undefined, first, second]);
  });
});

describe('time stops', () => {
  it('for a yes to an application, not for a no', () => {
    for (const outcome of ['accepted', 'refused'] as const) {
      const { w, c, player } = led();
      addWorkNews(w, { kind: 'applicationAnswered', companyId: c.id, personId: player, data: { kind: 'director', outcome } }, true);
      expect(alertsOf(w).stops, outcome).toBe(outcome === 'accepted');
      w.settings.autoPauseOnDecision = false;
      expect(alertsOf(w).stops).toBe(false);
    }
  });

  it('when a company they lead has cash for less than six months, whoever looks for capital', () => {
    for (const funding of [true, false]) {
      const { w, c } = led();
      expect(maybeProposeRound(w, c)).toBeNull();
      expect(told(w, 'shortOfCash')).toEqual([]);
      if (!funding) applyCommand(w, { c: 'setDelegation', companyId: c.id, what: 'funding', on: false });
      c.history.forEach((point) => (point.profit = -10 * M));
      transfer(w, c.id, WORLD, balance(w, c.id) - 20 * M, 'costs');
      expect(maybeProposeRound(w, c) !== null).toBe(funding);
      expect(alertsOf(w)).toEqual({
        stops: true, notices: [{ kind: 'shortOfCash', companies: [{ companyId: c.id, companyName: c.name, delegated: funding }] }],
      });
      dropMotions(w);
      maybeProposeRound(w, c);
      expect(told(w, 'shortOfCash')).toHaveLength(1);
    }
  });
});

describe('what to buy', () => {
  it('those the cash can pay come first, and each says whether it can', () => {
    const { w, c, player } = led();
    const [small, dear, mine] = [mkTarget(w), mkTarget(w, { revenueM: 500 * M, costsM: 400 * M, stage: 'growth' }), mkTarget(w)];
    shares(w, mine, 10);
    dear.history = [{ day: w.day - 30, revenue: 500 * M, profit: 100 * M, cash: 0, valuation: 0 }];
    mkTarget(w, { listed: true, price: 1 });
    const { total, rows } = purchaseTargetsView(w, player, c.id, '', 200, 0, 10);
    expect(total).toBe(3);
    expect(rows.at(-1)).toMatchObject({ row: { id: dear.id }, canPay: false, block: 'noCash' });
    expect(rows.find(({ row }) => row.id === mine.id)).toMatchObject({ block: 'conflict' });
    expect(rows.find(({ row }) => row.id === small.id)).toMatchObject({ canPay: true, block: null });
    expect(purchaseTargetsView(w, player, c.id, small.name, 200, 0, 10).rows.map(({ row }) => row.id)).toEqual([small.id]);
    expect(purchaseTargetsView(w, player, small.id, '', 200, 0, 10)).toEqual({ total: 0, rows: [] });
    for (const { row, block } of rows) expect(applyCommand(structuredClone(w), { c: 'askPurchase', companyId: c.id, targetId: row.id, premiumPermille: 200 })).toEqual(block === null ? OK : no(block));
  });

  it('a company in decline is told so, and not that it is too small', () => {
    const { w, c, player } = led({ stage: 'decline' });
    expect(powerBlock(w, player, c.id, 'purchase')).toBe('inDecline');
    c.stage = 'early';
    expect(powerBlock(w, player, c.id, 'purchase')).toBe('notReady');
  });

  it('while they know of it, the page of the target and whoever refuses their offer say why', () => {
    const { w, c, player } = led();
    mkBoard(w, c, [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id]);
    const t = mkTarget(w);
    expect(companyView(w, player, t.id).tradingBlock).toBeNull();
    expect(buy(w, c, t)).toEqual(OK);
    expect(companyView(w, player, t.id).tradingBlock).toEqual({ why: 'purchase', left: false, dayIso: null, dayIs: null });
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: t.id, sellerId: t.ceoId, shares: 1, pricePerShare: 1 })).toEqual(no('purchaseKnown'));
  });
});

describe('the pages of a company', () => {
  it('show who leads it what each of its executives is paid', () => {
    const { w, c, player } = led();
    mkTeam(w, c);
    c.execs.finance!.salaryM = 7_000_00;
    expect(companyView(w, player, c.id).governance!.execs.finance!.salaryM).toBe(7_000_00);
  });

  it('tell apart who sits there from who has somebody sitting for them', () => {
    const { w, c, player } = led();
    const ask = () => companyView(w, player, c.id).governance!.independentAsk;
    const board = (...others: Id[]) => mkBoard(w, c, [mkPerson(w).id, mkPerson(w).id, ...others]);
    expect(ask()).toEqual({ available: false, reason: 'noBoard' });
    board();
    expect(ask()).toEqual({ available: true, reason: null });
    c.board!.seats[0]!.holderId = player;
    expect(ask()).toEqual({ available: false, reason: 'delegateSits' });
    board(mkPerson(w).id);
    expect(ask()).toEqual({ available: false, reason: 'noFreeSeat' });
    board(player);
    expect(ask()).toEqual({ available: false, reason: 'seated' });
  });
});

describe('the log of a long life', () => {
  it('forgets after ten years what was offered, asked and answered; not the posts lost', () => {
    const { w, c, player } = led();
    const KINDS = ['jobOffered', 'jobOfferClosed', 'applicationAnswered', 'shortOfCash', 'purchaseEnded'] as const;
    for (const kind of [...KINDS, 'postLost'] as const) addWorkNews(w, { kind, companyId: c.id, personId: player, data: {} }, true);
    addNews(w, { kind: 'ceoChanged', companyId: c.id, personId: player, data: {} });
    w.day = addMonths(w.day, 12 * 9);
    foldPlayerNews(w);
    expect(w.news).toHaveLength(7);
    w.day = addMonths(w.day, 12 * 3);
    foldPlayerNews(w);
    expect(w.news.map(({ kind }) => kind)).toEqual(['postLost', 'ceoChanged']);
    expect(w.playerNewsCount).toBe(2);
  });
});

describe('a save with a spoilt past', () => {
  it('is refused: careers, people met, companies held', () => {
    const { w, c, founder, player } = led();
    const executive = mkPerson(w).id;
    hireExec(w, c, 'finance', executive, false);
    c.stage = 'mature';
    vacate(w, c, 'finance', 'resigned');
    w.player!.met[founder] = w.day;
    w.player!.everHeld[c.id] = w.day;
    const whole = serialize(w);
    expect(deserialize(whole).careers[executive]).toHaveLength(1);
    const spoil: ((x: World) => void)[] = [];
    for (const bad of ['x', null, 1e308, 1.5, w.day + 1]) {
      spoil.push((x) => { x.player!.met[founder] = bad as number; }, (x) => { x.player!.everHeld[c.id] = bad as number; });
      for (const field of ['from', 'to'] as const) spoil.push((x) => { x.careers[executive]![0]![field] = bad as number; });
    }
    spoil.push(
      (x) => { x.careers[executive]![0]!.major = 'x' as unknown as boolean; },
      (x) => { x.careers[executive]![0]!.companyId = 1.5; },
      (x) => { x.careers['x' as unknown as Id] = x.careers[executive]!; },
      (x) => { x.player!.everHeld['x' as unknown as Id] = 1; },
    );
    for (const [i, change] of spoil.entries()) {
      const raw = deserialize(whole);
      change(raw);
      expect(() => deserialize(JSON.stringify(raw)), String(i)).toThrow();
    }
    expect(player).toBe(w.playerId);
  });
});
