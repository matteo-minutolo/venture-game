/** What the founder of a company is told of its money, of who works there and of what comes (R154: I5-I8, Minor 1, 2, 3, 5). */
import { describe, expect, it } from 'vitest';
import { issueShares, transferShares } from '../../src/engine/captable';
import { addMonths, isoFromDay, nextQuarterStart, ymd } from '../../src/engine/calendar';
import { founderRules, ideaCostsM, MONTHS_TOLD_MOST, monthsOfMoney } from '../../src/engine/founding';
import { interestIn } from '../../src/engine/ideaWorth';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { powerBlock } from '../../src/engine/mandate';
import { monthsAdded, monthsPaid } from '../../src/engine/moneyAhead';
import { applyCommand } from '../../src/engine/player';
import { proposalBlock } from '../../src/engine/proposals';
import { redOf } from '../../src/engine/red';
import { deserialize, serialize } from '../../src/engine/save';
import { ABOUT_CUSTOMERS, fitting } from '../../src/engine/setbacks';
import { castVote, voidLapsed } from '../../src/engine/governance';
import { stepBoardsQuarter } from '../../src/engine/meetings';
import { personName } from '../../src/engine/people';
import { appointCeo, hireExec, stepTeamMonth } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, World } from '../../src/engine/types';
import { companyView } from '../../src/engine/views/company';
import { newsView } from '../../src/engine/views/news';
import { workToday } from '../../src/worker/alerts';
import { addFounded, mkBoard, mkPerson, smallWorld, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
/** Made once: every test plays in a copy of it. */
const BASE = smallWorld(5, 0.1);
const setCash = (w: World, c: Company, cash: number) => {
  const now = balance(w, c.id);
  if (now > cash) transfer(w, c.id, WORLD, now - cash, 'costs');
  if (now < cash) transfer(w, WORLD, c.id, cash - now, 'investment');
};
function game(ledByMe = true): { w: World; c: Company } {
  const w = withPlayer('large', { world: structuredClone(BASE) });
  const c = addFounded(w);
  if (ledByMe) appointCeo(w, c, me(w), 'founded');
  return { w, c };
}
const reds = (w: World) => w.news.filter(({ kind, data }) => kind === 'shortOfCash' && data.belowZero === 1);

describe('below zero', () => {
  it.each([true, false])('is told on the first day, once each time (led by the founder: %s)', (ledByMe) => {
    const { w, c } = game(ledByMe);
    advanceDay(w);
    expect(reds(w)).toEqual([]);
    setCash(w, c, -1_000_00);
    advanceDay(w);
    expect(reds(w)).toMatchObject([{ day: w.day, companyId: c.id, concernsPlayer: true }]);
    advanceDay(w);
    expect(reds(w)).toHaveLength(1);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    setCash(w, c, 1_000_00);
    advanceDay(w);
    setCash(w, c, -1_000_00);
    advanceDay(w);
    expect(reds(w)).toHaveLength(2);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('of one they did not found, only if more than half is theirs', () => {
    for (const [mine, told] of [[400, 0], [600, 1]] as const) {
      const w = withPlayer('large', { world: structuredClone(BASE) });
      const c = Object.values(w.companies).find(({ listed, sharesOutstanding }) => !listed && sharesOutstanding > 0)!;
      const from = Number(Object.keys(c.shares).sort((a, b) => c.shares[Number(b)]! - c.shares[Number(a)]!)[0]);
      const wanted = Math.ceil((mine / 1000) * c.sharesOutstanding);
      if (c.shares[from]! >= wanted) transferShares(w, c.id, from, me(w), wanted);
      else issueShares(w, c.id, me(w), Math.ceil((c.sharesOutstanding * mine) / (1000 - mine)) + 1);
      setCash(w, c, -1_000_00);
      advanceDay(w);
      expect(reds(w)).toHaveLength(told);
    }
  });

  it('says what it owes and when it fails: exactly to who leads it', () => {
    const { w, c } = game();
    expect(redOf(w, me(w), c)).toBeNull();
    expect(companyView(w, me(w), c.id).red).toBeUndefined();
    setCash(w, c, -1_234_56);
    const { failsIso, needs } = companyView(w, me(w), c.id).red!;
    expect(needs!.owed).toBe(1_234_56);
    expect(needs!.total).toBe(needs!.owed + needs!.costs);
    let failed: string | null = null;
    for (let day = 0; day < 130 && failed === null; day++) {
      advanceDay(w);
      if (w.companies[c.id] === undefined) failed = isoFromDay(w.day);
      else expect(companyView(w, me(w), c.id).red!.failsIso).toBe(failsIso);
    }
    expect(failed).toBe(failsIso);
  });

  it('to who only follows it, by estimate', () => {
    const { w, c } = game(false);
    setCash(w, c, -50_000_00);
    const { needs } = redOf(w, me(w), c)!;
    expect(needs === null || needs.total > needs.owed).toBe(true);
    expect(redOf(w, mkPerson(w).id, c)).toBeNull();
  });

  /** Two months closed below zero, and the third closes tomorrow: with what the page says today. */
  function eve() {
    const { w, c } = game();
    w.cash[me(w)] = 1_000_000_00;
    w.day = addMonths(w.day - ymd(w.day).d + 1, 1);
    c.distressMonths = 2;
    w.day = addMonths(w.day, 1) - 1;
    setCash(w, c, -5_000_00);
    return { w, c, red: companyView(w, me(w), c.id).red! };
  }
  const put = (w: World, c: Company, amount: number) => applyCommand(w, { c: 'addOwnMoney', companyId: c.id, amount });

  it('what it says is enough, put in on the eve, takes it past the end of the month', () => {
    const { w, c, red } = eve();
    expect([red.dueIso, red.failsIso]).toEqual([isoFromDay(w.day + 1), isoFromDay(w.day + 1)]);
    expect(red.needs!.costs).toBeGreaterThan(1_000_00);
    const cash = balance(w, me(w));
    expect(put(w, c, red.needs!.total)).toEqual({ ok: true });
    // It is a sum that buys whole shares, or some of it would not be taken.
    expect(cash - balance(w, me(w))).toBe(red.needs!.total);
    expect(companyView(w, me(w), c.id).red).toBeUndefined();
    advanceDay(w);
    expect(w.companies[c.id]).toMatchObject({ distressMonths: 0 });
    expect(balance(w, c.id)).toBeGreaterThanOrEqual(0);
  });

  it('what only pays the debt is not, and it goes on saying so, with the same day', () => {
    const { w, c, red } = eve();
    setCash(w, c, 1_000_00);
    const after = companyView(w, me(w), c.id).red!;
    expect(after.failsIso).toBe(red.failsIso);
    expect(after.needs!.owed).toBe(0);
    expect(after.needs!.total).toBeGreaterThan(0);
    expect(after.needs!.total).toBeLessThan(red.needs!.total);
    advanceDay(w);
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'bankrupt' });
  });

  it('nothing of the sort of one above zero that has closed no month below', () => {
    const { w, c } = eve();
    c.distressMonths = 0;
    setCash(w, c, 1_000_00);
    expect(redOf(w, me(w), c)).toBeNull();
  });
});

describe('a company that hires and dismisses by itself', () => {
  function sentAway(chosen: boolean, on: boolean) {
    const { w, c } = game();
    Object.assign(c, { stage: 'seed' });
    const person = mkPerson(w).id;
    const exec = hireExec(w, c, 'product', person, false);
    if (chosen) exec.chosen = true;
    w.player!.delegated[c.id] = { hiring: false, funding: false };
    if (on) expect(applyCommand(w, { c: 'setDelegation', companyId: c.id, what: 'hiring', on: true })).toEqual({ ok: true });
    c.history = [{ day: w.day - 30, revenue: 0, profit: -20_000_00, cash: 0, valuation: 0 }];
    setCash(w, c, 1_000_00);
    stepTeamMonth(w, c);
    return { w, c, person, told: workToday(w).people };
  }

  it('tells of somebody they had chosen, and of nobody else', () => {
    const { w, c, person, told } = sentAway(true, true);
    expect(c.execs.product).toBeNull();
    expect(told).toEqual([{ companyId: c.id, companyName: c.name, personName: personName(w, person), area: 'product', how: 'laidOff' }]);
    expect(newsView(w, person, 0, 1, false, ['execLeft']).rows[0]!.data.yours).toBeUndefined();
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    expect(sentAway(false, true).told).toEqual([]);
  });

  it('and does not do it until they say so', () => {
    expect(sentAway(true, false).c.execs.product).not.toBeNull();
  });
});

describe('the pay of who leads it', () => {
  it('is not proposed again for a year after the board has said no', () => {
    const { w, c } = game();
    mkBoard(w, c, [me(w), mkPerson(w).id, mkPerson(w).id]);
    Object.assign(c, { stage: 'early', ceoPayM: 1_00 });
    w.day = nextQuarterStart(w.day);
    const asked = () => { stepBoardsQuarter(w); return Object.values(w.motions).filter((m) => m.companyId === c.id && m.kind === 'ceoPay'); };
    const [first] = asked();
    voidLapsed(w, c, 'boardEmpty', (m) => m !== first);
    for (const { personId } of c.board!.seats) if (first!.status === 'open') castVote(w, first!.id, personId, 'no');
    expect(first!.status).toBe('rejected');
    c.pendingMotionIds = [];
    for (const [quarters, times] of [[1, 1], [2, 1], [3, 1], [5, 2]] as const) {
      const later = structuredClone(w);
      for (let i = 0; i < quarters; i++) later.day = nextQuarterStart(later.day);
      stepBoardsQuarter(later);
      expect(Object.values(later.motions).filter((m) => m.companyId === c.id && m.kind === 'ceoPay')).toHaveLength(times);
    }
  });
});

describe('a company that ends', () => {
  it('is told as the founder’s, or as one of which they had most, with what they lose', () => {
    const { w, c } = game(false);
    w.player!.costBasis[c.id] = 30_000_00;
    endCompany(w, c.id, 'bankrupt');
    expect(w.news.at(-1)).toMatchObject({ kind: 'bankrupt', concernsPlayer: true, data: { mine: 'founded', lost: 30_000_00 } });
    expect(newsView(w, me(w), 0, 1, false, ['bankrupt']).rows[0]!.data).toMatchObject({ mine: 'founded', lost: 30_000_00 });
    expect(newsView(w, mkPerson(w).id, 0, 1, false, ['bankrupt']).rows[0]!.data).toEqual({ name: c.name });
    const other = game(false);
    delete other.w.player!.founded;
    endCompany(other.w, other.c.id, 'bankrupt');
    expect(other.w.news.at(-1)!.data.mine).toBe('most');
    // What founding it cost is lost too.
    const costly = game();
    costly.w.player!.costBasis[costly.c.id] = 30_000_00;
    costly.w.player!.founded![costly.c.id]!.cost = 1_500_00;
    endCompany(costly.w, costly.c.id, 'bankrupt');
    expect(costly.w.news.at(-1)!.data.lost).toBe(31_500_00);
  });

  it('closed by its shareholders, with what they had paid and what comes back', () => {
    const { w, c } = game(false);
    w.player!.costBasis[c.id] = 30_000_00;
    setCash(w, c, 12_000_00);
    endCompany(w, c.id, 'liquidated');
    const back = 12_000_00;
    expect(newsView(w, me(w), 0, 1, false, ['liquidated']).rows[0]!.data).toEqual({ name: c.name, mine: 'founded', paid: 30_000_00, back, alone: 1 });
    expect(newsView(w, mkPerson(w).id, 0, 1, false, ['liquidated']).rows[0]!.data).toEqual({ name: c.name });
  });
});

describe('the months that money lasts', () => {
  it('leave the sales out, and count costs that grow', () => {
    const { w } = game();
    const capital = 300_000_00;
    const { months } = monthsOfMoney(w, 'software', capital);
    expect(months).toBeGreaterThan(12);
    expect(months).toBeLessThan((capital * (1 - founderRules(w).cost)) / ideaCostsM(w, 'software', true));
    expect(monthsPaid([10, 30, 60], 0)).toEqual({ months: 0, orMore: false });
    expect(monthsPaid([10, 30, 60], 59)).toEqual({ months: 2, orMore: false });
    expect(monthsPaid([10, 30, 60], 60)).toEqual({ months: 3, orMore: true });
  });

  it('of one more sum are counted from zero, after the debt, at the same costs', () => {
    expect(monthsAdded({ cash: -20, costsAhead: [10, 30, 60] }, 20)).toEqual({ months: 0, orMore: false });
    expect(monthsAdded({ cash: -20, costsAhead: [10, 30, 60] }, 30)).toEqual({ months: 1, orMore: false });
    expect(monthsAdded({ cash: 10, costsAhead: [10, 30, 60] }, 20)).toEqual({ months: 1, orMore: false });
    expect(monthsAdded({ cash: 10, costsAhead: [] }, 20)).toBeNull();
    const w = withPlayer('large', { world: structuredClone(BASE) });
    expect(applyCommand(w, { c: 'foundCompany', sectorId: 'software', name: 'Prova Fondata', capital: 100_000_00, lead: null, poolPermille: 0, logo: null }).ok).toBe(true);
    const c = w.companies[w.companyIds.at(-1)!]!;
    const { addMoney } = companyView(w, me(w), c.id).founded!;
    expect(addMoney!.cash).toBe(balance(w, c.id));
    // The same as before founding.
    expect(monthsPaid(addMoney!.costsAhead, addMoney!.cash).months).toBe(monthsOfMoney(w, 'software', 100_000_00).months);
    expect(addMoney!.costsAhead.length).toBeGreaterThanOrEqual(MONTHS_TOLD_MOST);
  });
});

describe('who works there', () => {
  it('is not hired without money for nine months, and that is the reason', () => {
    const { w, c } = game();
    c.history = [{ day: w.day, revenue: 0, profit: -10_000_00, cash: 0, valuation: 0 }];
    setCash(w, c, 80_000_00);
    expect(powerBlock(w, me(w), c.id, 'hire')).toBe('hireMonths');
  });

  it('has shares of the founder’s if some are kept, and with the first of them a board is born', () => {
    const { w, c } = game();
    const hire = () => companyView(w, me(w), c.id).founded!.hire;
    delete w.player!.founded![c.id]!.pool;
    expect(hire()).toEqual({ gives: 'maybe', startsBoard: true });
    w.player!.founded![c.id]!.pool = 100;
    expect(hire()).toEqual({ gives: 'pool', startsBoard: true });
    c.listed = true;
    expect(hire().gives).toBe('nothing');
  });
});

describe('of what is still to come nothing is said', () => {
  it('nobody has asked so far: the same words whether somebody will or not', () => {
    const { w, c } = game();
    const { idea } = founderRules(w);
    idea.opinionError = 0;
    c.quality = 1;
    const said = [0.1, 0.5, 0.9, 1.5, 3].map((perYear) => {
      idea.askersPerYear = [perYear, perYear, perYear, perYear, perYear];
      return interestIn(w, c, Object.values(w.investorProfiles))!;
    });
    expect(said.filter(({ expected }) => expected !== 'nobody').map(({ why }) => why)).toEqual(['notYet', 'notYet', 'notYet', 'notYet']);
    // Not even that somebody will come where nobody is likely to.
    expect(said[0]!.why).not.toBeNull();
    expect(said[0]!.why).not.toBe('notYet');
  });
});

describe('an idea', () => {
  it('is not to be sold whole, as nobody would buy it', () => {
    const { w, c } = game();
    expect(powerBlock(w, me(w), c.id, 'seekSale')).toBe('idea');
    expect(applyCommand(w, { c: 'askShareholders', companyId: c.id, kind: 'seekSale' })).toEqual({ ok: false, error: 'idea' });
    expect(proposalBlock(w, c.id, me(w), 'seekSale')).toBe('idea');
    c.stage = 'early';
    expect(powerBlock(w, me(w), c.id, 'seekSale')).not.toBe('idea');
  });

  it('that sells nothing has no trouble with customers', () => {
    const { w, c } = game();
    const about = w.pack.setbacks.map(({ id }) => id).filter((id) => ABOUT_CUSTOMERS.includes(id));
    expect(about).toHaveLength(ABOUT_CUSTOMERS.length);
    setCash(w, c, 0);
    c.history = [{ day: addMonths(w.day, -4), revenue: 0, profit: -10_000_00, cash: 1, valuation: 0 }];
    const coming = () => w.pack.setbacks.filter(fitting(w, c)).map(({ id }) => id).filter((id) => about.includes(id));
    c.revenueM = 0;
    expect(coming()).toEqual([]);
    c.revenueM = 1_000_00;
    expect(coming().length).toBeGreaterThan(0);
    // The others go on as they always have.
    c.revenueM = 0;
    delete w.player!.founded;
    expect(coming().length).toBeGreaterThan(0);
  });
});
