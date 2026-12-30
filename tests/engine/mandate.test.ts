/** What each role may do in a company, what goes to whom to be decided, and what nobody may do for themself. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths, nextQuarterStart } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/commands';
import { loadDataPack } from '../../src/engine/datapack';
import { hasInterestIn, isConflicted, knowsItem, openMotion, votersOf } from '../../src/engine/governance';
import { mayTrade, mostToSubscribe } from '../../src/engine/inside';
import { knowsOfBidFor } from '../../src/engine/board';
import { checkInvariants } from '../../src/engine/invariants';
import { aiEstimateValue } from '../../src/engine/investors';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { salaryFor } from '../../src/engine/pay';
import { stepCompanyMonth } from '../../src/engine/financials';
import { hiresAlone, keepsCourse, keepsPay, payTerms, powerBlock, raisesAlone, roundTerms } from '../../src/engine/mandate';
import { aiBoardVote, stepBoardsQuarter } from '../../src/engine/meetings';
import { askAcquirerBoard, stepAcquisitionsMonth } from '../../src/engine/mna';
import { addPlayer } from '../../src/engine/player';
import { maybeProposeRound } from '../../src/engine/rounds';
import { hash01 } from '../../src/engine/rng';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo, candidatesFor, hireExec, vacate } from '../../src/engine/team';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { COURSES, POWERS, WORLD } from '../../src/engine/types';
import type { Command, CommandResult, Company, Id, Motion, Power, PowerBlock, World } from '../../src/engine/types';
import { trueValuePerShare } from '../../src/engine/valuation';
import { companyView } from '../../src/engine/views/company';
import { createWorld } from '../../src/engine/worldgen';
import { moves } from './fuzz/mandate';
import { dropMotions, mkBoard, mkCompany, mkInvestor, mkPerson, PLAYER, withPlayer } from './helpers';

const M = 1_000_000_00;

interface Scene { w: World; c: Company; player: Id; founder: Id }

/** A growing company that earns and has cash for years, whose shares are all of its founder; nobody in its posts but them. */
function scene(change: Partial<Company> = {}): Scene {
  const w = withPlayer('large');
  const founder = mkPerson(w, { skill: 0.5 }).id;
  const c = mkCompany(w, { stage: 'growth', ceoId: founder, revenueM: M, costsM: 0.8 * M, employees: 50, foundedDay: w.day - 3000, ...change });
  issueShares(w, c.id, founder, 10_000);
  transfer(w, WORLD, c.id, 60 * M, 'seed');
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 24), revenue: M, profit: 0.2 * M, cash: 60 * M, valuation: 0 });
  for (let i = 0; i < 20; i++) w.talent.push(mkPerson(w, { skill: 0.3 }).id);
  return { w, c, player: w.playerId!, founder };
}

/** The same, led by the player. */
function led(change: Partial<Company> = {}): Scene {
  const s = scene(change);
  appointCeo(s.w, s.c, s.player, 'retired');
  return s;
}

/** The same, with a board of three people run by the game, or with the player among them. */
function withBoard(s: Scene, sits = false): Scene & { others: Id[] } {
  const others = [mkPerson(s.w).id, mkPerson(s.w).id, ...(sits ? [] : [mkPerson(s.w).id])];
  mkBoard(s.w, s.c, [...others, ...(sits ? [s.player] : [])]);
  return { ...s, others };
}

/** Another company of the sector, small and private, all of somebody. */
function mkTarget({ w }: Scene, holderId?: Id): Company {
  const boss = mkPerson(w).id;
  const t = mkCompany(w, { stage: 'early', ceoId: boss, revenueM: 0.05 * M, costsM: 0.04 * M, employees: 3, foundedDay: w.day - 2000 });
  issueShares(w, t.id, holderId ?? boss, 1_000);
  return t;
}

/** Asks it of the player's company, having checked that the world is whole after, and as it was if refused. */
function ask(w: World, cmd: Command): CommandResult {
  const before = JSON.stringify(w);
  const result = applyCommand(w, cmd);
  expect(checkInvariants(w), JSON.stringify(cmd)).toEqual([]);
  if (!result.ok) expect(JSON.stringify(w), JSON.stringify(cmd)).toBe(before);
  return result;
}
const OK = { ok: true };
const no = (error: string) => ({ ok: false, error });
const items = (w: World, c: Company): Motion[] => c.pendingMotionIds.map((id) => w.motions[id]!);
const only = (w: World, c: Company, kind: Motion['kind']): Motion => {
  const found = items(w, c).filter((m) => m.kind === kind);
  expect(found, kind).toHaveLength(1);
  return found[0]!;
};
const shortOfCash = ({ w, c }: Scene) => {
  c.history.forEach((point) => (point.profit = -10 * M));
  transfer(w, c.id, WORLD, balance(w, c.id) - 20 * M, 'costs');
};
/** The same, by less than it spends: what it loses is among the figures it may ask for. */
const losesSome = ({ w, c }: Scene) => {
  c.history.forEach((point) => (point.profit = -0.5 * M));
  transfer(w, c.id, WORLD, balance(w, c.id) - 2 * M, 'costs');
};
const fairPrice = ({ w, c, player }: Scene) => Math.ceil(roundTerms(w, player, c).estimate);

describe('role by role', () => {
  type Role = 'ceo' | 'finance' | 'commercial' | 'director' | 'chair' | 'shareholder';
  const seat = (s: Scene, role: Role) => {
    if (role === 'ceo') appointCeo(s.w, s.c, s.player, 'retired');
    if (role === 'finance' || role === 'commercial') hireExec(s.w, s.c, role, s.player, false);
    if (role === 'shareholder') issueShares(s.w, s.c.id, s.player, 100);
    const others = [mkPerson(s.w).id, mkPerson(s.w).id];
    if (role === 'director' || role === 'chair') mkBoard(s.w, s.c, [s.player, ...others], role === 'chair' ? s.player : others[0]);
    else mkBoard(s.w, s.c, [...others, mkPerson(s.w).id]);
  };
  const same = (block: PowerBlock | null) => Object.fromEntries(POWERS.map((power) => [power, block])) as Record<Power, PowerBlock | null>;
  const ofTheBoard = { course: 'boardDecides', round: 'boardDecides', dividend: 'boardDecides', purchase: 'boardDecides', ownPay: 'boardDecides' } as const;
  it.each<[Role, Record<Power, PowerBlock | null>]>([
    // Dismissing: nobody is in a post. Listing: it sells too little.
    ['ceo', { ...same(null), dismiss: 'notReady', listing: 'notReady' }],
    ['finance', { ...same('otherArea'), round: null, dividend: null }],
    ['commercial', same('otherArea')],
    ['director', { ...same('noPost'), ...ofTheBoard }],
    ['chair', { ...same('noPost'), ...ofTheBoard }],
    ['shareholder', same('noPost')],
  ])('%s', (role, expected) => {
    const s = scene();
    seat(s, role);
    expect(Object.fromEntries(POWERS.map((power) => [power, powerBlock(s.w, s.player, s.c.id, power)]))).toEqual(expected);
  });

  it('the commands answer the same, whoever asks', () => {
    for (const role of ['finance', 'commercial', 'director', 'chair', 'shareholder'] as const) {
      const s = scene();
      seat(s, role);
      const at = { companyId: s.c.id };
      const commands: [Power, Command][] = [
        ['hire', { c: 'hireExec', ...at, area: 'product', personId: s.w.talent[0]! }], ['dismiss', { c: 'dismissExec', ...at, area: 'product' }],
        ['course', { c: 'setCourse', ...at, course: 'growth' }], ['purchase', { c: 'askPurchase', ...at, targetId: mkTarget(s).id, premiumPermille: 200 }],
        ['seekSale', { c: 'askShareholders', ...at, kind: 'seekSale' }], ['listing', { c: 'askShareholders', ...at, kind: 'ipo' }],
        ['ownPay', { c: 'askOwnPay', ...at, payM: 1 }], ['delegate', { c: 'setDelegation', ...at, what: 'hiring', on: false }],
        ['dividend', { c: 'askDividend', ...at, payout: 0.4 }], ['round', { c: 'askRound', ...at, targetAmount: M, pricePerShare: fairPrice(s) }],
      ];
      for (const [power, cmd] of commands) {
        const block = powerBlock(s.w, s.player, s.c.id, power);
        const result = applyCommand(s.w, cmd);
        // The second of the two that finance may ask for finds the first on the table.
        expect(result, `${role} ${power}`).toEqual(block === null ? OK : no(block));
      }
    }
  });

  it('nobody has powers in a company that is gone, nor after leaving the post', () => {
    const s = led();
    expect(powerBlock(s.w, s.player, s.c.id, 'delegate')).toBeNull();
    appointCeo(s.w, s.c, s.founder, 'dismissed');
    expect(powerBlock(s.w, s.player, s.c.id, 'delegate')).toBe('noPost');
    endCompany(s.w, s.c.id, 'liquidated');
    expect(powerBlock(s.w, s.player, s.c.id, 'delegate')).toBe('noPost');
    expect(ask(s.w, { c: 'setCourse', companyId: s.c.id, course: 'growth' })).toEqual(no('notFound'));
  });
});

describe('the team', () => {
  it('hires who would come, once, if the company can pay them', () => {
    const { w, c, player } = led();
    const [best] = candidatesFor(w, c, 'product', player);
    const hire = (personId: Id): Command => ({ c: 'hireExec', companyId: c.id, area: 'product', personId });
    for (const wrong of [player, c.ceoId, 999_999, w.talent.find((id) => !candidatesFor(w, c, 'product', player).includes(id))!]) {
      expect(ask(w, hire(wrong))).toEqual(no('notAllowed'));
    }
    expect(ask(w, hire(best!))).toEqual(OK);
    expect(c.execs.product?.personId).toBe(best);
    expect(ask(w, hire(best!))).toEqual(no('postTaken'));
    expect(ask(w, { c: 'dismissExec', companyId: c.id, area: 'product' })).toEqual(OK);
    expect(c.execs.product).toBeNull();
    expect(ask(w, { c: 'dismissExec', companyId: c.id, area: 'product' })).toEqual(no('notReady'));
    expect(ask(w, { c: 'dismissExec', companyId: c.id, area: 'boh' as 'product' })).toEqual(no('notAllowed'));
  });

  it('not without the cash, nor a profit', () => {
    const s = led();
    shortOfCash(s);
    expect(powerBlock(s.w, s.player, s.c.id, 'hire')).toBe('hireMonths');
  });
});

describe('the course', () => {
  it('is the CEO’s alone where there is no board', () => {
    const { w, c } = led();
    expect(ask(w, { c: 'setCourse', companyId: c.id, course: 'balance' })).toEqual(no('notAllowed'));
    expect(ask(w, { c: 'setCourse', companyId: c.id, course: 'growth' })).toEqual(OK);
    expect(c.course).toBe('growth');
    expect(keepsCourse(w, c)).toBe(true);
    expect(ask(w, { c: 'setCourse', companyId: c.id, course: 'profit' })).toEqual(no('cooldown'));
  });

  it('is the board’s where there is one: it grants it to a CEO it trusts, and does not change its mind at the next meeting', () => {
    const s = withBoard(led());
    const { w, c, others } = s;
    expect(ask(w, { c: 'setCourse', companyId: c.id, course: 'growth' })).toEqual(OK);
    const m = only(w, c, 'course');
    expect(m).toMatchObject({ body: 'board', proposerId: s.player, votingFromDay: nextQuarterStart(w.day) });
    expect(aiBoardVote(w, m, others[0]!)).toBe('yes');
    expect(ask(w, { c: 'setCourse', companyId: c.id, course: 'profit' })).toEqual(no('pending'));
    shortOfCash(s);
    expect(aiBoardVote(w, m, others[0]!)).toBe('no');
    Object.assign(m, { status: 'passed', reported: true });
    c.pendingMotionIds = [];
    expect(keepsCourse(w, c)).toBe(true);
    appointCeo(w, c, s.founder, 'resigned');
    expect(keepsCourse(w, c)).toBe(false);
  });

  it('who leads is told that the board has the matter on its table already', () => {
    const { w, c, player } = withBoard(led());
    const hidden = openMotion(w, c.id, 'course', null, { course: 2 });
    expect(powerBlock(w, player, c.id, 'course')).toBe('pending');
    expect(ask(w, { c: 'setCourse', companyId: c.id, course: 'growth' })).toEqual(no('pending'));
    expect(only(w, c, 'course').id).toBe(hidden.id);
  });
});

describe('a round', () => {
  const round = (s: Scene, part: number): Command =>
    ({ c: 'askRound', companyId: s.c.id, targetAmount: 5 * M, pricePerShare: Math.round(part * roundTerms(s.w, s.player, s.c).estimate) });

  it('opens at once at the price asked where there is no board, and once at a time', () => {
    const s = led();
    expect(ask(s.w, round(s, 1.2))).toEqual(OK);
    expect(s.w.rounds[s.c.lastRoundId!]).toMatchObject({ status: 'open', targetAmount: 5 * M, pricePerShare: Math.round(1.2 * roundTerms(s.w, s.player, s.c).estimate) });
    expect(ask(s.w, round(s, 1.2))).toEqual(no('pending'));
  });

  it('asks within the band around what they think, never around the truth', () => {
    const s = led();
    const { price: [low, high], target: [least, most], estimate } = roundTerms(s.w, s.player, s.c);
    expect(estimate * s.c.sharesOutstanding).toBeCloseTo(aiEstimateValue(s.w, s.player, s.c.id), 0);
    const at = (pricePerShare: number, targetAmount = 5 * M): Command => ({ c: 'askRound', companyId: s.c.id, targetAmount, pricePerShare });
    for (const price of [low - 1, high + 1]) expect(ask(s.w, at(price))).toEqual(no('outOfRange'));
    for (const target of [least - 1, most + 1]) expect(ask(s.w, at(low, target))).toEqual(no('outOfRange'));
    for (const wrong of [0, -1, 1.5, NaN]) {
      expect(ask(s.w, at(wrong))).toEqual(no('invalidAmount'));
      expect(ask(s.w, at(low, wrong))).toEqual(no('invalidAmount'));
    }
    expect(ask(s.w, at(low))).toEqual(OK);
  });

  it('is shown first as the company would ask for it by itself', () => {
    const s = led();
    losesSome(s);
    const { usual, estimate } = companyView(s.w, s.player, s.c.id).roundTerms!;
    const alone = structuredClone(s);
    // Of more than one that is left to itself: what it loses in the months a round is to last.
    expect(usual).toEqual({ target: maybeProposeRound(alone.w, alone.w.companies[s.c.id]!)!.payload.targetAmount, months: s.w.pack.params.roundTargetMonths, restDays: 90 });
    expect(ask(s.w, { c: 'askRound', companyId: s.c.id, targetAmount: usual!.target, pricePerShare: estimate })).toEqual(OK);
    expect(s.w.rounds[s.c.lastRoundId!]!.over).toBeUndefined();
  });

  it.each(['amount', 'price', 'both'] as const)('that finds nobody says what went beyond the usual, by what they knew when they asked: %s', (over) => {
    for (const hasBoard of [false, true]) {
      const s = hasBoard ? withBoard(led()) : led();
      losesSome(s);
      const { usual, estimate, maxPrice } = companyView(s.w, s.player, s.c.id).roundTerms!;
      expect(ask(s.w, {
        c: 'askRound', companyId: s.c.id,
        targetAmount: over === 'price' ? usual!.target : usual!.target + 100, pricePerShare: over === 'amount' ? estimate : maxPrice,
      })).toEqual(OK);
      if (hasBoard) only(s.w, s.c, 'capitalIncrease').votes = Object.fromEntries(s.c.board!.seats.map(({ personId }) => [personId, 'yes']));
      s.w.investorProfiles = {};
      for (let i = 0; i < 100 && s.c.lastFailedRoundDay === null; i++) advanceDay(s.w);
      expect(s.w.rounds[s.c.lastRoundId!]).toMatchObject({ status: 'failed', over });
      const told = (obs: Id) => companyView(s.w, obs, s.c.id).news.find(({ kind }) => kind === 'roundFailed')!.data.over;
      expect([told(s.player), told(s.founder)]).toEqual([over, undefined]);
      expect(JSON.stringify(deserialize(serialize(s.w)))).toBe(JSON.stringify(s.w));
    }
  });

  it('remembers who asked for less than they think a share is worth, with a board or without', () => {
    const below = (s: Scene) => s.w.rounds[s.c.lastRoundId!]!.askedBelow;
    const cheap = led();
    ask(cheap.w, round(cheap, 0.9));
    expect(below(cheap)).toBe(cheap.player);
    const dear = led();
    ask(dear.w, round(dear, 1.1));
    expect(below(dear)).toBeUndefined();
    const voted = withBoard(led());
    ask(voted.w, round(voted, 0.9));
    const m = only(voted.w, voted.c, 'capitalIncrease');
    m.votingFromDay = voted.w.day;
    for (const id of voted.others) m.votes[id] = 'yes';
    advanceDays(voted.w, 2);
    expect(below(voted)).toBe(voted.player);
  });

  it('judges on the day they ask, on the day it opens, and by whether they still have the post they asked with', () => {
    const opened = (part: number, times: number, then: (s: Scene) => void = () => {}) => {
      const s = withBoard(led());
      s.w.pack.params.setbacks.perYear = 0;
      expect(ask(s.w, round(s, part))).toEqual(OK);
      const m = only(s.w, s.c, 'capitalIncrease');
      for (const id of s.others) m.votes[id] = 'yes';
      then(s);
      s.w.day = m.votingFromDay - 1;
      s.c.revenueM = Math.round(times * s.c.revenueM);
      s.c.costsM = Math.round(times * s.c.costsM);
      for (const point of s.c.history) for (const key of ['revenue', 'profit'] as const) point[key] = Math.round(times * point[key]);
      for (let day = 0; day < 40 && s.c.lastRoundId === null; day++) advanceDay(s.w);
      const opens = s.w.rounds[s.c.lastRoundId!]!;
      return { by: opens.askedBelow, player: s.player, most: mostToSubscribe(s.w, opens, s.player) };
    };
    const risen = opened(1.05, 2);
    expect(risen.by).toBe(risen.player);
    expect(risen.most).not.toBeNull();
    // It gave something away when they asked, if no more.
    const fallen = opened(0.9, 0.3);
    expect(fallen.by).toBe(fallen.player);
    // Dear on both days.
    expect(opened(1.25, 0.9).by).toBeUndefined();
    // The same, but they have left, or have left and have another post there, or the same again.
    const leaves = ({ w, c, founder }: Scene) => {
      w.day += 1;
      appointCeo(w, c, founder, 'resigned');
    };
    const inFinance = (s: Scene) => {
      leaves(s);
      hireExec(s.w, s.c, 'finance', s.player, false);
    };
    const back = (s: Scene) => {
      leaves(s);
      s.w.day += 1;
      appointCeo(s.w, s.c, s.player, 'resigned');
    };
    for (const then of [leaves, inFinance, back]) {
      const left = opened(1.25, 0.9, then);
      expect(left.by, then.name).toBe(left.player);
    }
  });

  it('sees an interest through any number of companies, and does not go round in circles', () => {
    const s = led();
    const [target, x, y, z] = Array.from({ length: 4 }, () => mkTarget(s)) as [Company, Company, Company, Company];
    issueShares(s.w, target.id, x.id, 10);
    issueShares(s.w, x.id, y.id, 10);
    issueShares(s.w, y.id, z.id, 10);
    issueShares(s.w, z.id, x.id, 10);
    expect(hasInterestIn(s.w, s.player, target.id)).toBe(false);
    issueShares(s.w, z.id, s.player, 10);
    expect(hasInterestIn(s.w, s.player, target.id)).toBe(true);
  });

  it('too dear, it fails; cheap, it fills and waters down more', () => {
    const play = (part: number) => {
      const s = led();
      for (let i = 0; i < 30; i++) {
        const { id } = mkPerson(s.w);
        transfer(s.w, WORLD, id, 10 * M, 'seed');
        mkInvestor(s.w, id, { ticketMin: 0.2 * M, ticketMax: 0.5 * M });
      }
      s.w.pack.params.model.investing.margin = 0;
      expect(ask(s.w, round(s, part))).toEqual(OK);
      const { id } = s.w.rounds[s.c.lastRoundId!]!;
      while (s.w.rounds[id]!.status === 'open') advanceDay(s.w);
      return { status: s.w.rounds[id]!.status, shares: s.c.sharesOutstanding, s };
    };
    const [cheap, fair, dear] = [play(0.81), play(0.95), play(1.59)];
    expect([cheap.status, fair.status, dear.status]).toEqual(['closed', 'closed', 'failed']);
    expect(cheap.shares).toBeGreaterThan(fair.shares);
    expect(powerBlock(dear.s.w, dear.s.player, dear.s.c.id, 'round')).toBe('cooldown');
  });

  it('waits for the meeting where there is a board, unless the cash is about to end; then the Chair cannot put it off', () => {
    const calm = withBoard(led());
    ask(calm.w, round(calm, 1));
    expect(only(calm.w, calm.c, 'capitalIncrease').votingFromDay).toBe(nextQuarterStart(calm.w.day));
    const hurried = withBoard(led());
    shortOfCash(hurried);
    ask(hurried.w, round(hurried, 1));
    const m = only(hurried.w, hurried.c, 'capitalIncrease');
    expect(m.votingFromDay).toBe(hurried.w.day);
    expect(aiBoardVote(hurried.w, m, hurried.others[0]!)).toBe('yes');
    m.payload.pricePerShare = Math.round(0.4 * roundTerms(hurried.w, hurried.player, hurried.c).estimate);
    expect(aiBoardVote(hurried.w, m, hurried.others[0]!)).toBe('no');
  });

  it('the head of finance asks the shareholders where nobody sits on a board', () => {
    const s = scene();
    hireExec(s.w, s.c, 'finance', s.player, false);
    expect(ask(s.w, round(s, 1))).toEqual(OK);
    expect(only(s.w, s.c, 'capitalIncrease').body).toBe('assembly');
    expect(s.c.lastRoundId).toBeNull();
  });
});

describe('a dividend', () => {
  const dividend = ({ c }: Scene, payout = 0.5): Command => ({ c: 'askDividend', companyId: c.id, payout });

  it('is paid at once where there is no board, once a year, and leaves the reserve', () => {
    const s = led();
    const before = balance(s.w, s.c.id);
    for (const wrong of [0, -1, 1.1, NaN]) expect(ask(s.w, dividend(s, wrong))).toEqual(no('outOfRange'));
    expect(ask(s.w, dividend(s))).toEqual(OK);
    expect(before - balance(s.w, s.c.id)).toBeCloseTo(0.5 * 12 * 0.2 * M, -5);
    expect(ask(s.w, dividend(s))).toEqual(no('cooldown'));
    expect(totalCash(s.w)).toBe(0);
  });

  it('waits for the board where there is one, and needs a profit and cash', () => {
    const s = withBoard(led());
    expect(ask(s.w, dividend(s))).toEqual(OK);
    expect(only(s.w, s.c, 'dividend')).toMatchObject({ body: 'board', proposerId: s.player });
    expect(ask(s.w, dividend(s))).toEqual(no('pending'));
    const poor = led();
    transfer(poor.w, poor.c.id, WORLD, balance(poor.w, poor.c.id) - M, 'costs');
    expect(ask(poor.w, dividend(poor))).toEqual(no('noCash'));
    poor.c.history.forEach((point) => (point.profit = -1));
    expect(ask(poor.w, dividend(poor))).toEqual(no('noProfit'));
  });
});

describe('buying another company', () => {
  const buy = ({ c }: Scene, t: Company, premiumPermille = 300): Command => ({ c: 'askPurchase', companyId: c.id, targetId: t.id, premiumPermille });

  it('offers on what the player thinks it goes for: the price says nothing of the truth', () => {
    const s = led();
    const t = mkTarget(s);
    const seen = aiEstimateValue(s.w, s.player, t.id);
    expect(ask(s.w, buy(s, t))).toEqual(OK);
    const { pricePerShare } = only(s.w, t, 'acquisition').payload;
    expect(pricePerShare).toBe(Math.round(seen * 1.3 / t.sharesOutstanding));
    expect(pricePerShare).not.toBe(Math.round(trueValuePerShare(s.w, t) * 1.3));
    expect(ask(s.w, buy(s, t))).toEqual(no('pending'));
  });

  it('goes to the board first, and carries out what it decided', () => {
    const s = withBoard(led());
    const t = mkTarget(s);
    expect(ask(s.w, buy(s, t))).toEqual(OK);
    const m = only(s.w, s.c, 'acquire');
    expect(m).toMatchObject({ playerKnows: true, proposerId: s.player });
    // They know what is about to be offered: they do not buy its shares meanwhile, in or out of the post.
    const offer: Command = { c: 'offerBuyPrivate', companyId: t.id, sellerId: t.ceoId, shares: 10, pricePerShare: 1 };
    expect(ask(s.w, offer)).toEqual(no('purchaseKnown'));
    appointCeo(s.w, s.c, s.founder, 'dismissed');
    expect(ask(s.w, offer)).toEqual(no('purchaseKnown'));
    m.votingFromDay = s.w.day;
    advanceDays(s.w, 3);
    expect(m.status).toBe('passed');
    expect(s.w.tombstones[t.id]).toMatchObject({ fate: 'acquired', acquirerId: s.c.id });
  });

  it.each<[string, (s: Scene, t: Company) => void]>([
    ['they hold shares of it', ({ w, player }, t) => issueShares(w, t.id, player, 1)],
    ['they lead it', ({ w, player }, t) => void appointCeo(w, t, player, 'retired')],
    ['they work there', ({ w, player }, t) => void hireExec(w, t, 'product', player, false)],
    ['they sit on its board', ({ w, player }, t) => mkBoard(w, t, [player])],
    ['a company they hold shares of holds some', (s, t) => {
      const between = mkTarget(s, s.player);
      issueShares(s.w, t.id, between.id, 5);
    }],
  ])('is refused where %s, and comes to nothing if that happens later', (_, tie) => {
    const s = led();
    const t = mkTarget(s);
    tie(s, t);
    expect(ask(s.w, buy(s, t))).toEqual(no('conflict'));
    const later = withBoard(led());
    const wanted = mkTarget(later);
    ask(later.w, buy(later, wanted));
    tie(later, wanted);
    const m = only(later.w, later.c, 'acquire');
    m.votingFromDay = later.w.day;
    // Voted yes all the same.
    for (const id of later.others) m.votes[id] = 'yes';
    advanceDays(later.w, 3);
    expect(m.status).toBe('passed');
    expect(later.w.motionIds.filter((id) => later.w.motions[id]!.kind === 'acquisition')).toEqual([]);
    expect(later.w.companies[wanted.id]).toBe(wanted);
  });

  it('once the offer is out, nobody buys what is about to be paid for', () => {
    const s = led();
    const t = mkTarget(s, mkPerson(s.w).id);
    const [holder] = Object.keys(t.shares).map(Number);
    issueShares(s.w, t.id, t.ceoId, 2_000);
    const offer: Command = { c: 'offerBuyPrivate', companyId: t.id, sellerId: holder!, shares: 10, pricePerShare: 1_000 };
    // Before, they could have.
    expect(applyCommand(structuredClone(s.w), offer)).toEqual(OK);
    expect(ask(s.w, buy(s, t))).toEqual(OK);
    expect(ask(s.w, offer)).toEqual(no('notAllowed'));
    deserialize(serialize(s.w));
  });

  it('a Chair who has come to have an interest in it does not settle a split with the vote they gave before', () => {
    const s = { ...scene(), others: [] as Id[] };
    s.others = [mkPerson(s.w).id, mkPerson(s.w).id];
    mkBoard(s.w, s.c, [s.player, ...s.others], s.player);
    const t = mkTarget(s);
    const m = openMotion(s.w, s.c.id, 'acquire', null, { targetId: t.id, premiumPermille: 200 });
    Object.assign(m.votes, { [s.player]: 'yes', [s.others[0]!]: 'yes', [s.others[1]!]: 'no' });
    issueShares(s.w, t.id, s.player, 1);
    advanceDays(s.w, 1);
    expect(m.status).not.toBe('passed');
  });

  it('brought by others, the player does not vote on what they would sell, nor does who sits for them', () => {
    const s = withBoard(scene(), true);
    const t = mkTarget(s, s.player);
    issueShares(s.w, s.c.id, s.player, 40_000);
    for (const i of [0, 2]) Object.assign(s.c.board!.seats[i]!, { kind: 'stake', holderId: s.player });
    const m = openMotion(s.w, s.c.id, 'acquire', null, { targetId: t.id, premiumPermille: 200 });
    expect(votersOf(s.w, m).map(({ voterId }) => voterId)).toEqual([s.others[1]]);
    expect(s.w.attention.motionIds).toEqual([]);
    expect(ask(s.w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual(no('conflict'));
    expect(aiBoardVote(s.w, m, s.others[0]!)).toBeNull();
    s.c.board!.chairId = null;
    m.votes[s.others[1]!] = 'no';
    advanceDays(s.w, 2);
    expect(m.status).toBe('rejected');
  });

  it('is not done behind the back of a player who leads the company alone', () => {
    const play = (leads: boolean) => {
      const s = leads ? led() : scene();
      const t = mkTarget(s, s.player);
      s.w.pack.params.model.mna.offerProbabilityM.early = 1;
      stepAcquisitionsMonth(s.w);
      return t.pendingMotionIds.length;
    };
    expect([play(false), play(true)]).toEqual([1, 0]);
  });

  it('within the premium, with the cash to spare, of the same sector, and not of who has just said no', () => {
    const s = led();
    const t = mkTarget(s);
    for (const wrong of [-1, 501, 1.5, NaN]) expect(ask(s.w, buy(s, t, wrong))).toEqual(no('outOfRange'));
    expect(ask(s.w, buy(s, s.c))).toEqual(no('conflict'));
    expect(ask(s.w, { c: 'askPurchase', companyId: s.c.id, targetId: 999_999, premiumPermille: 1 })).toEqual(no('notFound'));
    const abroad = mkTarget(s);
    abroad.sectorId = s.w.pack.sectors[1]!.id;
    expect(ask(s.w, buy(s, abroad))).toEqual(no('notAllowed'));
    ask(s.w, buy(s, t));
    Object.assign(only(s.w, t, 'acquisition'), { status: 'rejected', reported: true });
    t.pendingMotionIds = [];
    expect(ask(s.w, buy(s, t))).toEqual(no('cooldown'));
    const poor = led();
    transfer(poor.w, poor.c.id, WORLD, balance(poor.w, poor.c.id) - 1.7 * M, 'costs');
    expect(ask(poor.w, buy(poor, mkTarget(poor)))).toEqual(no('noCash'));
  });
});

describe('their own pay', () => {
  const pay = ({ c }: Scene, payM: number): Command => ({ c: 'askOwnPay', companyId: c.id, payM });

  it('within the band, at once where they decide alone, and once a year', () => {
    const s = led();
    const { band: [low, high] } = payTerms(s.w, s.player, s.c);
    for (const wrong of [low - 1, high + 1]) expect(ask(s.w, pay(s, wrong))).toEqual(no('outOfRange'));
    expect(ask(s.w, pay(s, 0.5))).toEqual(no('invalidAmount'));
    expect(ask(s.w, pay(s, high))).toEqual(OK);
    expect(s.c.ceoPayM).toBe(high);
    expect(keepsPay(s.w, s.c)).toBe(true);
    expect(ask(s.w, pay(s, low))).toEqual(no('cooldown'));
  });

  it('with a board the others decide: more only if the company is well, and it is left as granted', () => {
    const s = withBoard(led(), true);
    const { w, c, player, others } = s;
    const { usual, band: [, high] } = payTerms(w, player, c);
    expect(ask(w, pay(s, high))).toEqual(OK);
    const m = only(w, c, 'ceoPay');
    m.votingFromDay = w.day;
    expect(ask(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual(no('conflict'));
    expect(aiBoardVote(w, m, others[0]!)).toBe('yes');
    advanceDays(w, 2);
    expect(c.ceoPayM).toBe(high);
    stepBoardsQuarter(w);
    expect(items(w, c).filter(({ kind }) => kind === 'ceoPay')).toEqual([]);
    // A cut is not for them to stop; what the post pays, to a company in trouble, is all they get.
    const cut = openMotion(w, c.id, 'ceoPay', null, { payM: usual });
    expect(isConflicted(w, cut, player)).toBe(true);
    const poor = withBoard(led(), true);
    shortOfCash(poor);
    ask(poor.w, pay(poor, high));
    expect(aiBoardVote(poor.w, only(poor.w, poor.c, 'ceoPay'), poor.others[0]!)).toBe('no');
  });

  /** Forgets what was voted, as the world does after about a year. */
  const forget = ({ w, c }: Scene) => {
    const old = new Set(w.motionIds.filter((id) => w.motions[id]!.companyId === c.id));
    expect(old.size).toBeGreaterThan(0);
    w.motionIds = w.motionIds.filter((id) => !old.has(id));
    for (const id of old) delete w.motions[id];
  };

  it.each([['high', 1], ['low', 0]] as const)('is what they asked for as long as they lead it, also once the vote is forgotten and the post pays another sum: %s', (_name, at) => {
    const s = led();
    const { w, c, player } = s;
    const asked = payTerms(w, player, c).band[at];
    expect(ask(w, pay(s, asked))).toEqual(OK);
    forget(s);
    c.stage = 'mature';
    for (let month = 0; month < 3; month++) stepCompanyMonth(w, c);
    expect(salaryFor(w, c, player, 'ceo')).not.toBe(asked);
    expect(c.ceoPayM).toBe(asked);
    expect(checkInvariants(w)).toEqual([]);
    expect(deserialize(serialize(w)).companies[c.id]!.ceoAsked).toBe(asked);
    // Whoever comes after them has what the post pays.
    appointCeo(w, c, s.founder, 'resigned');
    stepCompanyMonth(w, c);
    expect(c.ceoAsked).toBeUndefined();
    expect(c.ceoPayM).toBe(salaryFor(w, c, s.founder, 'ceo'));
  });

  it('with a board too, which asks for another only once the post is worth much less', () => {
    const s = withBoard(led({ stage: 'mature' }), true);
    const { w, c, player } = s;
    const { band: [, high] } = payTerms(w, player, c);
    expect(ask(w, pay(s, high))).toEqual(OK);
    only(w, c, 'ceoPay').votingFromDay = w.day;
    advanceDays(w, 2);
    expect(c.ceoPayM).toBe(high);
    forget(s);
    stepBoardsQuarter(w);
    expect(items(w, c).filter(({ kind }) => kind === 'ceoPay')).toEqual([]);
    c.stage = 'seed';
    stepBoardsQuarter(w);
    expect(only(w, c, 'ceoPay').payload.payM).toBe(salaryFor(w, c, player, 'ceo'));
  });

  it('may be asked for again at once by who was granted one and has lost it', () => {
    const s = led();
    const { w, c, player } = s;
    const { usual, band: [, high] } = payTerms(w, player, c);
    expect(ask(w, pay(s, high))).toEqual(OK);
    expect(powerBlock(w, player, c.id, 'ownPay')).toBe('cooldown');
    // As a game of before found it: back to what the post pays, and nothing written down.
    delete c.ceoAsked;
    c.ceoPayM = usual;
    expect(powerBlock(w, player, c.id, 'ownPay')).toBeNull();
    expect(ask(w, pay(s, high))).toEqual(OK);
    expect(c.ceoPayM).toBe(high);
  });

  it('is refused where only they, and who sits for them, would vote', () => {
    const s = led();
    const delegate = mkPerson(s.w).id;
    mkBoard(s.w, s.c, [s.player, delegate]);
    s.c.board!.seats[1]!.holderId = s.player;
    expect(powerBlock(s.w, s.player, s.c.id, 'ownPay')).toBe('conflict');
  });
});

describe('what only the shareholders decide', () => {
  it('goes to them whatever the CEO holds', () => {
    const s = led();
    expect(ask(s.w, { c: 'askShareholders', companyId: s.c.id, kind: 'seekSale' })).toEqual(OK);
    expect(only(s.w, s.c, 'seekSale')).toMatchObject({ body: 'assembly', proposerId: s.player });
    expect(ask(s.w, { c: 'askShareholders', companyId: s.c.id, kind: 'seekSale' })).toEqual(no('pending'));
    expect(ask(s.w, { c: 'askShareholders', companyId: s.c.id, kind: 'liquidation' as 'ipo' })).toEqual(no('notAllowed'));
    const large = led();
    large.c.history.forEach((point) => (point.revenue = 10 * M));
    expect(ask(large.w, { c: 'askShareholders', companyId: large.c.id, kind: 'ipo' })).toEqual(OK);
    expect(only(large.w, large.c, 'ipo').threshold).toBe('twoThirds');
    advanceDays(large.w, 20);
    expect(large.c.listed).toBe(true);
  });
});

describe('what the board has on its table, for who does not sit there', () => {
  type Post = 'ceo' | 'finance' | 'product' | 'none';
  /** The player in that post of a listed company, with a tenth of it, and no seat on its board. */
  const outside = (post: Post) => {
    const s = withBoard(post === 'ceo' ? led() : scene());
    const { w, c, player, founder } = s;
    if (post === 'finance' || post === 'product') hireExec(w, c, post, player, false);
    transferShares(w, c.id, founder, player, 1_000);
    c.listed = true;
    // The first days of a quarter: nothing but an item keeps them from trading.
    while (w.day !== nextQuarterStart(w.day - 1)) w.day += 1;
    return { ...s, target: mkTarget(s, mkPerson(w).id) };
  };
  type Outside = ReturnType<typeof outside>;
  const open = ({ w, c, founder, others, target }: Outside, kind: Motion['kind']) => {
    const payloads: Partial<Record<Motion['kind'], Record<string, number>>> = {
      dividend: { total: M }, capitalIncrease: { targetAmount: 7 * M }, course: { course: COURSES.findIndex((one) => one !== c.course) },
      ceoPay: { payM: 1_000_00 }, acquire: { targetId: target.id, premiumPermille: 200 }, replaceCeo: { successorId: founder },
      electChair: { personId: others[1]! }, appointIndependent: { personId: w.talent[0]! }, revokeIndependent: { personId: others[2]! },
    };
    return openMotion(w, c.id, kind, null, payloads[kind], { atNextMeeting: true });
  };
  const POWER_OF = { course: 'course', capitalIncrease: 'round', dividend: 'dividend', acquire: 'purchase', ceoPay: 'ownPay' } as const;
  type Matter = keyof typeof POWER_OF;
  const MATTERS = Object.keys(POWER_OF) as Matter[];
  const commandsOf = (s: Outside): Record<Matter, Command> => ({
    course: { c: 'setCourse', companyId: s.c.id, course: COURSES.find((one) => one !== s.c.course)! },
    capitalIncrease: { c: 'askRound', companyId: s.c.id, targetAmount: M, pricePerShare: fairPrice(s) },
    dividend: { c: 'askDividend', companyId: s.c.id, payout: 0.4 },
    acquire: { c: 'askPurchase', companyId: s.c.id, targetId: s.target.id, premiumPermille: 200 },
    ceoPay: { c: 'askOwnPay', companyId: s.c.id, payM: Math.round(payTerms(s.w, s.player, s.c).usual) },
  });

  it.each<[Post, Matter[]]>([['ceo', MATTERS], ['finance', ['capitalIncrease', 'dividend']], ['product', []], ['none', []]])(
    'the %s is told of the matters of their powers, and may not trade meanwhile', (post, told) => {
      for (const kind of MATTERS) {
        const s = outside(post);
        const { w, c, player } = s;
        expect(mayTrade(w, player, c)).toEqual({ ok: true });
        const m = open(s, kind);
        const knows = told.includes(kind);
        expect(knowsItem(w, player, m), kind).toBe(knows);
        expect(mayTrade(w, player, c), kind).toEqual(knows ? { ok: false, why: 'item', left: false, day: null, dayIs: null } : { ok: true });
        if (!knows) continue;
        expect(powerBlock(w, player, c.id, POWER_OF[kind]), kind).toBe('pending');
        // Refused, and nothing is noted: what they asked for is never lost in silence.
        expect(ask(w, commandsOf(s)[kind]), kind).toEqual(no('pending'));
        expect(m.asked).toBeUndefined();
        expect(ask(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 1 })).toMatchObject({ ok: false, error: 'insiderPeriod' });
      }
    });

  it('as shareholders too, they are told what they know of already', () => {
    const answer = (post: Post, kind: Matter, cmd: (s: Outside) => Command) => {
      const s = outside(post);
      open(s, kind);
      return ask(s.w, cmd(s));
    };
    const dividend = (s: Outside): Command => ({ c: 'proposeMotion', companyId: s.c.id, kind: 'dividend' });
    const course = (s: Outside): Command => ({ ...commandsOf(s).course, c: 'proposeCourse' }) as Command;
    for (const post of ['ceo', 'finance'] as const) {
      expect(answer(post, 'dividend', dividend), post).toEqual(no('alreadyOpen'));
      expect(answer(post, 'capitalIncrease', dividend), post).toEqual(no('notAllowed'));
    }
    expect(answer('ceo', 'course', course)).toEqual(no('alreadyOpen'));
    // Of the course the head of finance is not told, nor any other shareholder: theirs joins it.
    for (const post of ['finance', 'none'] as const) expect(answer(post, 'course', course), post).toEqual(OK);
    expect(answer('none', 'dividend', dividend)).toEqual(OK);
  });

  it('what was there when they left the post binds them as if they had stayed, and no more', () => {
    for (const [post, kinds] of [['ceo', MATTERS], ['finance', ['capitalIncrease', 'dividend']]] as [Post, Matter[]][]) {
      for (const kind of kinds) {
        const s = outside(post);
        const { w, c, player } = s;
        const leave = () => (post === 'ceo' ? appointCeo(w, c, s.founder, 'resigned') : vacate(w, c, 'finance', 'resigned'));
        const late = structuredClone(w);
        const m = open(s, kind);
        leave();
        // The vote on the pay of who has gone lapses.
        if (m.status !== 'open') continue;
        expect(knowsItem(w, player, m)).toBe(false);
        expect(mayTrade(w, player, c), kind).toMatchObject({ ok: false, why: 'item', left: true });
        // What comes later they are not told.
        const other = { ...s, w: late, c: late.companies[c.id]! };
        if (post === 'ceo') appointCeo(late, other.c, s.founder, 'resigned');
        else vacate(late, other.c, 'finance', 'resigned');
        late.day += 1;
        open(other, kind);
        expect(mayTrade(late, player, other.c), kind).toEqual({ ok: true });
      }
    }
  });

  it('an item about people is never revealed, by any command or answer', () => {
    const ABOUT_PEOPLE = ['replaceCeo', 'electChair', 'appointIndependent', 'revokeIndependent'] as const;
    for (const post of ['ceo', 'finance'] as const) {
      const told = (hidden: Motion['kind'] | null) => {
        const s = outside(post);
        const { w, c, player, others } = s;
        const m = hidden === null ? null : open(s, hidden);
        // Of the shareholders' own votes, a shareholder is told as any other.
        if (m !== null && m.body === 'board') expect(knowsItem(w, player, m), hidden!).toBe(false);
        const at = { companyId: c.id };
        const commands: Command[] = [
          ...Object.values(commandsOf(s)), { c: 'hireExec', ...at, area: 'product', personId: candidatesFor(w, c, 'product', player)[0]! },
          { c: 'dismissExec', ...at, area: 'finance' }, { c: 'askShareholders', ...at, kind: 'seekSale' }, { c: 'askShareholders', ...at, kind: 'ipo' },
          { c: 'setDelegation', ...at, what: 'hiring', on: false }, { ...commandsOf(s).course, c: 'proposeCourse' } as Command,
          ...(['replaceCeo', 'dividend', 'seekSale', 'liquidation'] as const).map((kind) => ({ c: 'proposeMotion', ...at, kind }) as Command),
          { c: 'proposeMotion', ...at, kind: 'replaceCeo', personId: others[0]! },
          { c: 'tradeListed', ...at, side: 'sell', shares: 1 }, { c: 'tradeListed', ...at, side: 'buy', shares: 1 },
        ];
        // Each from the same day, for one answer not to hide another.
        const answers = commands.map((cmd) => [cmd.c, applyCommand(structuredClone(w), cmd)]);
        return { answers, trade: mayTrade(w, player, c), powers: POWERS.map((power) => powerBlock(w, player, c.id, power)) };
      };
      const nothing = told(null);
      expect(nothing.answers.filter(([, answer]) => (answer as CommandResult).ok).length).toBeGreaterThan(3);
      for (const kind of ABOUT_PEOPLE) expect(told(kind), `${post} ${kind}`).toEqual(nothing);
    }
  });

  it('of the votes on who sits by nobody\'s right, who leads without shares is not told; who sits knows everything', () => {
    const s = withBoard(led());
    const m = openMotion(s.w, s.c.id, 'appointIndependent', null, { personId: s.w.talent[0]! });
    expect(knowsItem(s.w, s.player, m)).toBe(false);
    const inside = withBoard(scene(), true);
    for (const kind of ['replaceCeo', 'dividend'] as const) {
      expect(knowsItem(inside.w, inside.player, openMotion(inside.w, inside.c.id, kind, null, { total: M })), kind).toBe(true);
    }
  });

  it('who is told that the company means to buy another does not trade that one, from the day they lead it', () => {
    for (const leadsFirst of [true, false]) {
      const s = withBoard(leadsFirst ? led() : scene());
      const { w, c, player, founder } = s;
      const t = mkTarget(s, mkPerson(w).id);
      const [holder] = Object.keys(t.shares).map(Number);
      const offer: Command = { c: 'offerBuyPrivate', companyId: t.id, sellerId: holder!, shares: 10, pricePerShare: 1_000 };
      expect(ask(w, offer)).toEqual(OK);
      askAcquirerBoard(w, c.id, t.id, 200);
      if (!leadsFirst) {
        expect(knowsOfBidFor(w, t.id)).toBe(false);
        expect(Object.keys(w.player!.offers)).toHaveLength(1);
        appointCeo(w, c, player, 'retired');
      }
      expect(knowsOfBidFor(w, t.id)).toBe(true);
      expect(w.player!.offers).toEqual({});
      expect(ask(w, offer)).toEqual(no('purchaseKnown'));
      // Leaving does not make them forget.
      appointCeo(w, c, founder, 'resigned');
      expect(knowsOfBidFor(w, t.id)).toBe(true);
    }
  });
});

describe('delegating', () => {
  const set = ({ c }: Scene, what: 'hiring' | 'funding', on: boolean): Command => ({ c: 'setDelegation', companyId: c.id, what, on });

  it('everything at first, and what is kept is given back with the post', () => {
    const s = led();
    const { w, c } = s;
    expect([hiresAlone(w, c), raisesAlone(w, c)]).toEqual([true, true]);
    ask(w, set(s, 'hiring', false));
    expect([hiresAlone(w, c), raisesAlone(w, c)]).toEqual([false, true]);
    expect(deserialize(serialize(w)).player!.delegated).toEqual({ [c.id]: { hiring: false, funding: true } });
    ask(w, set(s, 'hiring', true));
    expect(w.player!.delegated).toEqual({});
    ask(w, set(s, 'funding', false));
    appointCeo(w, c, s.founder, 'dismissed');
    expect(raisesAlone(w, c)).toBe(true);
    advanceDay(w);
    expect(w.player!.delegated).toEqual({});
    expect(ask(w, set(s, 'hiring', false))).toEqual(no('noPost'));
  });

  it('who keeps the capital for themself is told when the cash is about to end, once a quarter', () => {
    const s = led();
    shortOfCash(s);
    const told = () => s.w.news.filter(({ kind }) => kind === 'shortOfCash').length;
    const { nextId } = s.w;
    expect(maybeProposeRound(s.w, s.c)).not.toBeNull();
    dropMotions(s.w);
    ask(s.w, set(s, 'funding', false));
    const ids = s.w.nextId;
    expect(nextId).toBeLessThan(ids);
    for (const [later, times] of [[0, 1], [30, 1], [90, 2]] as const) {
      const day = s.w.day;
      s.w.day += later;
      expect(maybeProposeRound(s.w, s.c)).toBeNull();
      expect(told()).toBe(times);
      s.w.day = day;
    }
    // Nothing of the world's is taken for it.
    expect(s.w.nextId).toBe(ids);
  });

  it('nothing is kept by who is out of the game', () => {
    const s = led();
    ask(s.w, set(s, 'funding', false));
    s.w.player!.gameOver = true;
    expect(raisesAlone(s.w, s.c)).toBe(true);
  });

  it.each([true, false])('over two years untouched, the company hires and asks for money by itself only if left to it (%s)', (on) => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 703, scale: 0.05 });
    const player = addPlayer(w, PLAYER);
    // What was asked for before they came to lead is not theirs to stop.
    const mine = w.companyIds.map((id) => w.companies[id]!)
      .filter((c) => !c.listed && ['seed', 'early', 'growth'].includes(c.stage) && c.pendingMotionIds.length === 0).slice(0, 8);
    for (const c of mine) {
      appointCeo(w, c, player, 'retired');
      for (const area of ['finance', 'operations', 'commercial', 'product'] as const) if (c.execs[area] !== null) vacate(w, c, area, 'resigned');
      if (!on) for (const what of ['hiring', 'funding'] as const) applyCommand(w, { c: 'setDelegation', companyId: c.id, what, on });
    }
    const from = w.day;
    let [hired, raised] = [0, 0];
    for (let d = 0; d < 730; d++) {
      advanceDay(w);
      const led = mine.filter((c) => w.companies[c.id] === c && c.ceoId === player);
      hired += led.flatMap((c) => Object.values(c.execs)).filter((exec) => exec?.sinceDay === w.day).length;
      raised += led.filter((c) => c.lastRoundId !== null && w.rounds[c.lastRoundId]!.openedDay === w.day && w.day > from).length;
    }
    expect(checkInvariants(w)).toEqual([]);
    if (on) for (const n of [hired, raised]) expect(n).toBeGreaterThan(0);
    else expect([hired, raised]).toEqual([0, 0]);
  }, 60_000);
});

describe('a director', () => {
  it('names themself, and with the majority leads the company the day it is carried out', () => {
    const s = scene();
    const { w, c, player } = s;
    const delegate = mkPerson(w).id;
    issueShares(w, c.id, player, 40_000);
    mkBoard(w, c, [player, delegate, mkPerson(w).id]);
    Object.assign(c.board!.seats[0]!, { kind: 'stake', holderId: player });
    Object.assign(c.board!.seats[1]!, { kind: 'stake', holderId: player });
    expect(ask(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: s.founder })).toEqual(no('notAllowed'));
    expect(ask(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: player })).toEqual(OK);
    const m = only(w, c, 'replaceCeo');
    while (w.day < m.votingFromDay) advanceDay(w);
    expect(ask(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual(OK);
    advanceDay(w);
    expect(c.ceoId).toBe(player);
    expect(powerBlock(w, player, c.id, 'delegate')).toBeNull();
    expect(ask(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: player }).ok).toBe(false);
  });
});

it.each([702, 704, 711])('the world is whole after every order of a player who leads several companies (seed %i)', (seed) => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: 0.04 });
  const player = addPlayer(w, { ...PLAYER, start: 'large' });
  const done: Record<string, number> = {};
  const u = (...key: number[]) => hash01(w.seed, w.day, ...key, 992);
  const run = (cmd: Command) => {
    const result = applyCommand(w, cmd);
    expect(checkInvariants(w), `day ${w.day}, after ${JSON.stringify(cmd)}`).toEqual([]);
    if (result.ok) done[cmd.c] = (done[cmd.c] ?? 0) + 1;
  };
  const post = (n: number) => {
    const free = w.companyIds.map((id) => w.companies[id]!).filter((c) => c.ceoId !== player && Object.values(c.execs).every((e) => e?.personId !== player));
    const mature = free.filter((c) => c.stage === 'growth' || c.stage === 'mature');
    const c = (n % 2 === 0 ? mature : free)[Math.floor(u(n) * (n % 2 === 0 ? mature : free).length)];
    if (c === undefined) return;
    if (n % 3 === 0 && c.execs.finance === null) hireExec(w, c, 'finance', player);
    else appointCeo(w, c, player, 'dismissed');
  };
  for (let i = 0; i < 6; i++) post(i);
  for (let d = 0; d < 400; d++) {
    advanceDay(w);
    expect(checkInvariants(w), `day ${w.day}`).toEqual([]);
    if (d % 60 === 0) post(d / 60);
    moves(w, run, u);
    for (const motionId of [...w.attention.motionIds]) run({ c: 'castVote', motionId, vote: u(motionId, 62) < 0.7 ? 'yes' : 'no' });
  }
  for (const c of ['hireExec', 'dismissExec', 'setCourse', 'askRound', 'askOwnPay', 'setDelegation'] as const) expect(done[c] ?? 0, c).toBeGreaterThan(0);
  expect(totalCash(w)).toBe(0);
  deserialize(serialize(w));
}, 120_000);
