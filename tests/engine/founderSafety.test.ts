/** What investors who paid for shares of an idea can count on, when a founder may close it, and when they are told that the money ends (R144, R145). */
import { describe, expect, it } from 'vitest';
import { publicWorth } from '../../src/engine/fairPrice';
import { issueShares, multiplyShares, returnShares, transferShares } from '../../src/engine/captable';
import { addMoneyTerms, splitGrown, valueOf } from '../../src/engine/founding';
import { aiVote, castVote, openMotion } from '../../src/engine/governance';
import { mostToTake, noteGrown } from '../../src/engine/ideaWorth';
import { settleShortfall } from '../../src/engine/insolvency';
import { aiEstimateValue } from '../../src/engine/investors';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { powerBlock, warnOfCash } from '../../src/engine/mandate';
import { proposalBlock } from '../../src/engine/proposals';
import { stepRedDay } from '../../src/engine/red';
import { commit, maybeProposeRound, openDecidedRound, openRound, proRataOf, stepRoundsDay } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, FoundedCompany, Id, World } from '../../src/engine/types';
import { actingView } from '../../src/engine/views';
import { foundedView } from '../../src/engine/views/founding';
import { roundView } from '../../src/engine/views/common';
import { workToday } from '../../src/worker/alerts';
import { addFounded, closeNow, mkCompany, mkFund, mkHolding, mkInvestor, mkPerson, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
const kept = (w: World, c: Company): FoundedCompany => w.player!.founded![c.id]!;
const setCash = (w: World, id: Id, cash: number) => {
  const now = balance(w, id);
  if (now > cash) transfer(w, id, WORLD, now - cash, 'costs');
  if (now < cash) transfer(w, WORLD, id, cash - now, 'investment');
};
/** Its last months, each losing that much. */
const losing = (w: World, c: Company, burn: number) => {
  c.history = [1, 2, 3].map((i) => ({ day: w.day - 30 * (4 - i), revenue: 0, profit: -burn, cash: 0, valuation: 0 }));
};

/** A good idea led by somebody hired, in which an investor has just paid for shares. */
function funded(): { w: World; c: Company; investor: Id; price: number } {
  const w = withPlayer('large');
  w.pack.params.founder.idea.rounds.chance = [1, 1, 1, 1, 1];
  const c = addFounded(w);
  delete kept(w, c).pool;
  delete kept(w, c).lead!.sharesDue;
  Object.assign(c, { quality: 1, costsM: 12_000_00 });
  setCash(w, c.id, 20_000_00);
  kept(w, c).worked = 27_500_00;
  const investor = mkPerson(w).id;
  transfer(w, WORLD, investor, 1_000_000_00, 'seed');
  const round = openDecidedRound(w, c, 100_000_00)!;
  commit(w, round.id, investor, round.targetAmount);
  closeNow(w, round);
  expect(round.raised).toBeGreaterThan(0);
  return { w, c, investor, price: round.pricePerShare };
}

describe('who has paid for shares of an idea', () => {
  it('does not sell them to the founder for less than they paid, and may for more', () => {
    const answer = (times: number, spoil: (w: World, c: Company) => void = () => {}) => {
      const { w, c, investor, price } = funded();
      // Worth little by now: by their usual measure they would sell for much less.
      c.quality = 0;
      setCash(w, c.id, 1_000_00);
      spoil(w, c);
      const had = c.shares[investor]!;
      const pricePerShare = Math.ceil(price * times);
      expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: investor, shares: had, pricePerShare })).toEqual({ ok: true });
      for (let i = 0; i < 15; i++) advanceDay(w);
      expect(checkInvariants(w)).toEqual([]);
      return (c.shares[investor] ?? 0) === 0;
    };
    expect([answer(0.9), answer(1), answer(0.9, (w, c) => { c.stage = 'early'; noteGrown(w, c.id); })]).toEqual([false, true, false]);
  });

  it('is known by what they paid, through splits, gifts and an inheritance, and the page says it', () => {
    const { w, c, investor, price } = funded();
    const had = c.shares[investor]!;
    expect(kept(w, c).payers).toEqual({ [investor]: { shares: had, paid: had * price } });
    expect(foundedView(w, me(w), c)!.paidBy).toEqual([{ holderId: investor, pricePerShare: price }]);
    // Shares they were given cost nothing, and do not count.
    issueShares(w, c.id, investor, 100);
    const heir = mkPerson(w).id;
    transferShares(w, c.id, investor, heir, 1_000);
    expect(kept(w, c).payers![heir]).toEqual({ shares: 1_000, paid: 1_000 * price });
    returnShares(w, c.id, heir, 400);
    expect(kept(w, c).payers![heir]).toEqual({ shares: 600, paid: 600 * price });
    transferShares(w, c.id, heir, me(w), 600);
    expect(Object.keys(kept(w, c).payers!)).toEqual([String(investor)]);
    multiplyShares(w, c.id, 100);
    expect(kept(w, c).payers![investor]).toEqual({ shares: (had - 1_000) * 100, paid: (had - 1_000) * price });
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    kept(w, c).payers![investor]!.shares = 1e9;
    expect(checkInvariants(w).join()).toContain('payers');
  });

  it('is not made smaller cheaply by the founder\'s own money either', () => {
    const { w, c, price } = funded();
    delete kept(w, c).roundPrice;
    c.quality = 0;
    setCash(w, c.id, 1_000_00);
    expect(valueOf(w, c) / c.sharesOutstanding).toBeLessThan(price);
    expect(addMoneyTerms(w, me(w), c)!.pricePerShare).toBe(price);
  });
});

describe('closing', () => {
  const vote = ({ w, c, investor }: ReturnType<typeof funded>) => 
    aiVote(w, w.motions[c.pendingMotionIds[0] ?? 0] ?? openMotion(w, c.id, 'liquidation', me(w)), investor);

  it('an investor agrees if their part of the cash is what they paid', () => {
    const s = funded();
    const { paid, shares } = kept(s.w, s.c).payers![s.investor]!;
    losing(s.w, s.c, 1);
    kept(s.w, s.c).own = 1e12;
    setCash(s.w, s.c.id, Math.ceil((paid * s.c.sharesOutstanding) / shares) - 100);
    expect(vote(s)).toBe('no');
    setCash(s.w, s.c.id, Math.ceil((paid * s.c.sharesOutstanding) / shares));
    expect(vote(s)).toBe('yes');
  });

  it('or if the money lasts less than three months, unless the founder would take home more than they put in', () => {
    const s = funded();
    setCash(s.w, s.c.id, 30_000_00);
    losing(s.w, s.c, 9_000_00);
    expect(vote(s)).toBe('no');
    losing(s.w, s.c, 11_000_00);
    expect(vote(s)).toBe('yes');
    kept(s.w, s.c).taken = kept(s.w, s.c).own;
    expect(vote(s)).toBe('no');
  });

  /** The investor has said yes to an almost empty till; then `change` comes, and the day passes. */
  function agreed(change: (w: World, c: Company) => void = () => {}) {
    const { w, c, investor } = funded();
    // A round closed today is still one.
    w.day += 1;
    setCash(w, c.id, 18_000_00);
    losing(w, c, 20_000_00);
    expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'liquidation' })).toEqual({ ok: true });
    const m = Object.values(w.motions).at(-1)!;
    expect(aiVote(w, m, investor)).toBe('yes');
    m.votes[investor] = 'yes';
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' }).ok).toBe(true);
    change(w, c);
    advanceDay(w);
    return { w, c, m, investor };
  }

  it('is carried out if the till is as it was when they agreed', () => {
    const { w, c } = agreed();
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'liquidated' });
  });

  it('falls if by then the till would make a no of a yes, and is told; asked again, they answer about today', () => {
    const { w, c, m, investor } = agreed((w, c) => setCash(w, c.id, 311_000_00));
    expect(w.companies[c.id]).toBeDefined();
    expect(m).toMatchObject({ status: 'void', voidWhy: 'cashChanged' });
    expect(w.news.filter(({ kind, data }) => kind === 'motionResolved' && data.motionId === m.id)).toMatchObject([{ data: { outcome: 'void' } }]);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'liquidation' })).toEqual({ ok: true });
    expect(aiVote(w, Object.values(w.motions).at(-1)!, investor)).toBe('no');
  });

  it('falls if a round is open by then, as in a game saved before', () => {
    const { w, c, m } = agreed((w, c) => openRound(w, c.id, 50_000_00, 1_000));
    expect(w.companies[c.id]).toBeDefined();
    expect(m).toMatchObject({ status: 'void', voidWhy: 'raising' });
  });

  it('is not asked for while a round is open, and may be while one is only voted on', () => {
    const { w, c } = funded();
    openRound(w, c.id, 50_000_00, 1_000);
    expect(proposalBlock(w, c.id, me(w), 'liquidation')).toBe('dealPending');
    expect(foundedView(w, me(w), c)).toMatchObject({ close: null, closeBlock: 'raising' });
    const alone = withPlayer('large');
    const all = addFounded(alone);
    openMotion(alone, all.id, 'capitalIncrease', null, { targetAmount: 50_000_00 });
    expect(foundedView(alone, me(alone), all)).toMatchObject({ close: 'now' });
    expect(foundedView(alone, me(alone), all)!.closeBlock).toBeUndefined();
    const round = structuredClone(alone);
    openRound(round, all.id, 50_000_00, 1_000);
    expect(applyCommand(round, { c: 'closeCompany', companyId: all.id })).toEqual({ ok: false, error: 'raising' });
    expect(applyCommand(alone, { c: 'closeCompany', companyId: all.id })).toEqual({ ok: true });
    expect(checkInvariants(alone)).toEqual([]);
  });

  it('asked for beside a vote on new capital, lets no money of others be shared out, whichever passes first', () => {
    for (const closingFirst of [true, false]) {
      const { w, c, investor } = funded();
      w.day += 1;
      setCash(w, c.id, 18_000_00);
      losing(w, c, 20_000_00);
      const capital = () => openMotion(w, c.id, 'capitalIncrease', null, { targetAmount: 50_000_00, pricePerShare: 1_000 });
      if (!closingFirst) capital();
      expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'liquidation' })).toEqual({ ok: true });
      if (closingFirst) capital();
      for (const m of Object.values(w.motions)) if (m.status === 'open') for (const id of [investor, me(w)]) if (m.status === 'open') castVote(w, m.id, id, 'yes');
      advanceDay(w);
      expect(w.roundIds.filter((id) => w.rounds[id]!.companyId === c.id && w.rounds[id]!.status === 'open').length + Number(w.companies[c.id] === undefined)).toBe(1);
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('is not asked for while a listing is being decided, and may be while a buyer’s offer is', () => {
    const asked = (kind: 'ipo' | 'acquisition') => {
      const { w, c } = funded();
      w.day += 1;
      openMotion(w, c.id, kind, null, kind === 'ipo' ? {} : { acquirerId: mkFund(w).id, pricePerShare: 1 });
      return proposalBlock(w, c.id, me(w), 'liquidation');
    };
    expect(asked('ipo')).toBe('dealPending');
    expect(asked('acquisition')).toBeNull();
  });

  it('and while it is being voted on nobody asks for capital, nor does a round decided before open', () => {
    const { w, c } = funded();
    w.day += 1;
    appointCeo(w, c, me(w), 'dismissed');
    w.player!.delegated = {};
    setCash(w, c.id, 1_000_00);
    losing(w, c, 20_000_00);
    openMotion(w, c.id, 'liquidation', me(w));
    expect(powerBlock(w, me(w), c.id, 'round')).toBe('closing');
    expect(maybeProposeRound(w, c)).toBeNull();
    expect(openDecidedRound(w, c, 50_000_00)).toBeNull();
    expect(w.news.at(-1)).toMatchObject({ kind: 'roundFailed', data: { why: 'closing' } });
  });

  it('a founder with 98% and a leader with 2% can close, whatever the leader thinks', () => {
    const w = withPlayer('large');
    const c = addFounded(w);
    delete kept(w, c).pool;
    delete kept(w, c).lead!.sharesDue;
    w.day += 1;
    transferShares(w, c.id, me(w), c.ceoId, 200);
    Object.assign(c, { quality: 1 });
    setCash(w, c.id, 30_000_00);
    kept(w, c).worked = 17_500_00;
    expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'liquidation' })).toEqual({ ok: true });
    const m = Object.values(w.motions).at(-1)!;
    expect(aiVote(w, m, c.ceoId)).toBe('no');
    applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' });
    for (let i = 0; i < 20 && w.companies[c.id] !== undefined; i++) advanceDay(w);
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'liquidated' });
  });
});

describe('the money of a company that somebody else leads for its founder', () => {
  function led(months: number) {
    const w = withPlayer('large');
    const c = addFounded(w);
    c.quality = 0;
    // Its costs grow no more, as those of an idea would.
    c.stage = 'seed';
    const run = (left: number) => { setCash(w, c.id, 10_000_00 * left); losing(w, c, 10_000_00); };
    run(months);
    const told = () => w.news.filter(({ kind }) => kind === 'shortOfCash');
    return { w, c, run, told };
  }

  it('is told of once each time it falls below six months, not each month', () => {
    const { w, c, run, told } = led(8);
    for (const [months, times] of [[8, 0], [5, 1], [4, 1], [3, 1], [7, 1], [5, 2], [4, 2]] as const) {
      w.day += 100;
      run(months);
      warnOfCash(w, c);
      expect(told()).toHaveLength(times);
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('with what they need to know, and the notice carries it', () => {
    const { w, c, told } = led(5);
    warnOfCash(w, c);
    expect(told()[0]!.data).toEqual({ delegated: 1, founder: 1, yourVote: 1, nobody: 1 });
    expect(workToday(w).companies).toEqual([{ companyId: c.id, companyName: c.name, delegated: true, founder: true, yourVote: true, nobody: true }]);
  });

  it('below zero on the same day is told once, as that', () => {
    const { w, c } = led(5);
    warnOfCash(w, c);
    setCash(w, c.id, -5_000_00);
    stepRedDay(w);
    const { companies } = workToday(w);
    expect(companies).toHaveLength(1);
    expect(companies[0]!.red).toBeDefined();
  });

  it('is told to who has more than half or a seat, and to nobody else', () => {
    const { w, c, told } = led(5);
    issueShares(w, c.id, mkPerson(w).id, 10_000);
    warnOfCash(w, c);
    expect(told()).toEqual([]);
    c.board = { size: 3, chairId: null, chairSinceDay: null, investorRights: [], seats: [{ personId: me(w), holderId: me(w), kind: 'holder', sinceDay: w.day }] } as unknown as Company['board'];
    warnOfCash(w, c);
    expect(told()).toHaveLength(1);
    expect(told()[0]!.data.yourVote).toBeUndefined();
  });

  it('who leads it is told as before, once a quarter, and that the vote is theirs', () => {
    const { w, c, told } = led(5);
    appointCeo(w, c, me(w), 'dismissed');
    // They have let it ask for capital by itself.
    w.player!.delegated = {};
    warnOfCash(w, c);
    w.day += 30;
    warnOfCash(w, c);
    expect(told()).toHaveLength(1);
    w.day += 60;
    warnOfCash(w, c);
    expect(told()).toHaveLength(2);
    expect(told()[0]!.data).toEqual({ delegated: 1, yourVote: 1, nobody: 1 });
  });
});

it('a sale forced by debts gives no more for an idea than those who buy by choice', () => {
  const w = withPlayer('large');
  const c = addFounded(w);
  delete kept(w, c).pool;
  delete kept(w, c).lead!.sharesDue;
  c.stage = 'seed';
  c.quality = 1;
  setCash(w, c.id, 500_000_00);
  for (let i = 0; i < 20; i++) {
    const { id } = mkPerson(w);
    transfer(w, WORLD, id, 1_000_000_00, 'seed');
    mkInvestor(w, id, { ticketMin: 1_000_00 });
  }
  const most = mostToTake(w, c);
  expect(most).toBe(1.5 * kept(w, c).own);
  setCash(w, me(w), 0);
  transfer(w, me(w), WORLD, 300_000_00, 'living');
  settleShortfall(w);
  expect(kept(w, c).taken).toBeGreaterThan(0.9 * most);
  expect(kept(w, c).taken).toBeLessThanOrEqual(most);
  expect(c.shares[me(w)]).toBeGreaterThan(0);
  expect(checkInvariants(w)).toEqual([]);
});

it('a round decided when nobody would come any more is told', () => {
  const w = withPlayer('large');
  const c = addFounded(w);
  c.quality = 0;
  expect(openDecidedRound(w, c, 100_000_00)).toBeNull();
  expect(w.news.at(-1)).toMatchObject({ kind: 'roundFailed', companyId: c.id, data: { name: c.name, targetAmount: 100_000_00 } });
});

it('a share left for sale does not put off the split for ever', () => {
  const w = withPlayer('large');
  const c = addFounded(w);
  delete kept(w, c).lead;
  c.stage = 'early';
  noteGrown(w, c.id);
  expect(applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 1, pricePerShare: 1_000_000_00 })).toEqual({ ok: true });
  splitGrown(w, c);
  expect(c.sharesOutstanding).toBe(1_000_000);
  expect(w.player!.listings).toEqual({});
});

describe('a round of a company they founded, at less than a share is worth to them', () => {
  /** A grown company of the player's, which they lead or not, of which somebody else has a quarter, with a round open at that part of the estimate that nobody asked for. */
  function cheap(times: number, { leads = true } = {}) {
    const w = withPlayer('large');
    const c = addFounded(w);
    if (leads) appointCeo(w, c, me(w), 'dismissed');
    delete kept(w, c).pool;
    delete kept(w, c).lead!.sharesDue;
    Object.assign(c, { stage: 'growth', quality: 0.6, costsM: 10_000_00, revenueM: 60_000_00 });
    noteGrown(w, c.id);
    transferShares(w, c.id, me(w), mkPerson(w).id, 2_500);
    transfer(w, WORLD, me(w), 1e11, 'seed');
    const worth = aiEstimateValue(w, me(w), c.id) / c.sharesOutstanding;
    const round = openRound(w, c.id, 100_000_00, Math.ceil(worth * times));
    return { w, c, round, part: proRataOf(w, round, me(w)) };
  }

  it('is theirs for as much as they like, whatever the price and whoever asked for it', () => {
    for (const asked of [false, true]) {
      const { w, c, round, part } = cheap(0.6);
      if (asked) round.askedBelow = me(w);
      expect(part).toBeLessThan(round.targetAmount);
      expect(roundView(w, me(w), c)!.most).toBeNull();
      expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: round.targetAmount })).toEqual({ ok: true });
      const other = Object.keys(c.shares).map(Number).find((id) => id !== me(w) && w.persons[id] !== undefined && 4 * c.shares[id]! >= c.sharesOutstanding)!;
      closeNow(w, round);
      expect(c.shares[me(w)]! / c.sharesOutstanding).toBeGreaterThan(0.75);
      // Who had a part that counts, and has a smaller one now, remembers.
      expect((w.bonds[other] ?? []).flatMap(({ notes }) => notes.map(([kind]) => kind))).toContain('hardDeal');
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it.each([0.5, 1.6])('and for a holding of theirs too, alone or with a partner, at %s times what it is worth', (times) => {
    for (const partners of [0, 400]) {
      const { w, round } = cheap(times);
      const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 600], ...(partners > 0 ? [[mkPerson(w).id, partners] as [Id, number]] : [])], cash: 10 * round.targetAmount });
      const answer = applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: round.targetAmount, via: h.id });
      expect(answer).toEqual({ ok: true });
      // Alone it is done; with others in the holding they are asked first.
      if (partners === 0) expect(round.commitments[h.id]).toBe(round.targetAmount);
      else expect(h.pendingMotionIds.map((id) => w.motions[id]!.kind)).toEqual(['related']);
    }
  });

  it.each([[0.3, 'yes'], [0.8, 'yes'], [1.4, 'no']] as const)('at %s times what it is worth a partner in the holding says %s; the money goes in, and it is told by name', (times, answer) => {
    const { w, c, round } = cheap(1);
    // What a share is worth by what everybody can tell, which is what the partner goes by.
    round.pricePerShare = Math.round((times * publicWorth(w, c)) / c.sharesOutstanding);
    const partner = mkPerson(w).id, before = c.shares[me(w)]!;
    const h = mkHolding(w, { ceoId: me(w), holders: [[me(w), 600], [partner, 400]], cash: 10 * round.targetAmount });
    expect(actingView(w, me(w), c.id, h.id)!.asksForNew).toBe(true);
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: round.targetAmount, via: h.id })).toEqual({ ok: true });
    expect(round.commitments[h.id]).toBeUndefined();
    const id = h.pendingMotionIds[0]!;
    for (let days = 0; days < 14 && w.motions[id]?.status === 'open'; days++) advanceDays(w, 1);
    expect(round.commitments[h.id]).toBe(answer === 'yes' ? round.targetAmount : undefined);
    const told = w.news.filter(({ kind, companyId }) => kind === 'motionResolved' && companyId === h.id);
    expect(told.map(({ data }) => data)).toMatchObject([{ outcome: answer === 'yes' ? 'passed' : 'rejected', dealId: c.id, dealName: c.name, isNew: 1 }]);
    expect(c.shares[me(w)]).toBe(before);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is theirs as anybody else\'s where somebody else leads it: the price is not theirs', () => {
    const { w, c, round, part } = cheap(0.8, { leads: false });
    expect(part).toBeLessThan(round.targetAmount);
    const view = roundView(w, me(w), c)!;
    expect(view.most).toBeNull();
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: round.targetAmount })).toEqual({ ok: true });
    closeNow(w, round);
    expect(c.shares[me(w)]! / c.sharesOutstanding).toBeGreaterThan(0.75);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('but not for a relative, a company or a fund of theirs; it is for anybody else, and in a company they did not found', () => {
    const { w, c, round } = cheap(0.8);
    const kin = mkPerson(w, { familyId: w.persons[me(w)]!.familyId }).id;
    const firm = mkCompany(w, { ceoId: me(w) }).id;
    const other = mkPerson(w).id;
    for (const id of [kin, firm, other]) transfer(w, WORLD, id, 1_000_000_00, 'seed');
    expect([kin, firm, other].map((id) => commit(w, round.id, id, 50_000_00))).toEqual(['cheapForFounder', 'cheapForFounder', 'ok']);
    delete w.player!.founded![c.id];
    expect([kin, firm].map((id) => commit(w, round.id, id, 50_000_00))).toEqual(['ok', 'ok']);
  });

  it('the fund of their family takes its part by itself, and no more', () => {
    const { w, c, round } = cheap(0.5);
    const { id: fund } = mkFund(w, { familyId: w.persons[me(w)]!.familyId });
    transfer(w, WORLD, fund, 1e9, 'seed');
    mkInvestor(w, fund, { ticketMin: 5_000_00, ticketMax: 1e9 });
    transferShares(w, c.id, me(w), fund, 100);
    for (let i = 0; i < 60 && round.commitments[fund] === undefined && w.day < round.closesDay; i++) stepRoundsDay((w.day += 1, w));
    expect(round.commitments[fund]).toBe(proRataOf(w, round, fund));
    expect(checkInvariants(w)).toEqual([]);
  });
});
