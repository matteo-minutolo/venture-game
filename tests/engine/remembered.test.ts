/** What the player does in companies and in deals, and who keeps it in mind; each thing done as the game does it. */
import { describe, expect, it } from 'vitest';
import { issueShares } from '../../src/engine/captable';
import { castVote, openMotion } from '../../src/engine/governance';
import { beginWedding } from '../../src/engine/household';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { executeAcquisition } from '../../src/engine/mna';
import { applyCommand, stepPlayerDay } from '../../src/engine/player';
import { giveAway } from '../../src/engine/playerBooks';
import { openRound } from '../../src/engine/rounds';
import { appointCeo, hireExec, vacate } from '../../src/engine/team';
import { governanceView } from '../../src/engine/teamViews';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { aiEstimateValue } from '../../src/engine/investors';
import { closeNow, mkCompany, mkFund, mkInvestor, mkPerson, smallWorld, withPlayer } from './helpers';

const scene = (world?: World) => {
  const w = withPlayer('large', world === undefined ? {} : { world });
  const me = w.playerId!;
  transfer(w, WORLD, me, 1_000_000_000_00, 'seed');
  return { w, me };
};
/** What that person has in mind of the player. */
const kept = (w: World, id: Id): string[] => (w.bonds[id] ?? []).flatMap(({ notes }) => notes.map(([kind]) => kind));
const holder = (w: World, c: Company, shares: number): Id => {
  const { id } = mkPerson(w);
  issueShares(w, c.id, id, shares);
  return id;
};

describe('a vote on what somebody has asked for', () => {
  /** The player, who asks, and a third who has already said yes or no. */
  const vote = (mine: number, third: number, how: 'yes' | 'no') => {
    const { w, me } = scene();
    const c = mkCompany(w);
    const asker = holder(w, c, 300);
    const other = holder(w, c, third);
    issueShares(w, c.id, me, mine);
    const m = openMotion(w, c.id, 'dividend', asker, { total: 1_00 });
    castVote(w, m.id, asker, 'yes');
    castVote(w, m.id, me, how);
    if (m.status === 'open') castVote(w, m.id, other, 'no');
    expect(m.status).not.toBe('open');
    return kept(w, asker);
  };
  it('is remembered by who asked, for or against, if it decided', () => {
    expect(vote(400, 300, 'yes')).toEqual(['votedWith']);
    expect(vote(400, 300, 'no')).toEqual(['votedAgainst']);
    // Sixty shares against a hundred would have changed nothing.
    expect(vote(60, 1_000, 'yes')).toEqual([]);
    expect(vote(60, 1_000, 'no')).toEqual([]);
  });
});

describe('a post', () => {
  it('given or taken by the player who leads the company is remembered; not by who sees others do it', () => {
    const { w, me } = scene();
    const c = mkCompany(w);
    issueShares(w, c.id, me, 1_000);
    const [ada, ugo] = [mkPerson(w).id, mkPerson(w).id];
    hireExec(w, c, 'finance', ada);
    vacate(w, c, 'finance', 'dismissed');
    expect(kept(w, ada)).toEqual([]);
    appointCeo(w, c, me, 'retired');
    hireExec(w, c, 'finance', ugo);
    vacate(w, c, 'finance', 'dismissed');
    expect(kept(w, ugo).filter((kind) => kind !== 'gaveShares')).toEqual(['hired', 'dismissed']);
    hireExec(w, c, 'finance', ada);
    vacate(w, c, 'finance', 'resigned');
    expect(kept(w, ada).filter((kind) => kind !== 'gaveShares')).toEqual(['hired']);
  });

  it('taken for how badly they did it weighs much less than for no reason', () => {
    const weight = (skill: number) => {
      const { w, me } = scene();
      const c = mkCompany(w);
      issueShares(w, c.id, me, 1_000);
      appointCeo(w, c, me, 'retired');
      const { id } = mkPerson(w, { skill });
      hireExec(w, c, 'finance', id, false);
      vacate(w, c, 'finance', 'dismissed');
      return w.bonds[id]![0]!.notes.find(([kind]) => kind === 'dismissed')![2];
    };
    expect([weight(0.02), weight(0.9)]).toEqual([-26, -65]);
  });

  it('taken without cause is said to be so beforehand, to who leads the company alone', () => {
    for (const skill of [0.02, 0.9]) {
      const { w, me } = scene();
      const c = mkCompany(w);
      issueShares(w, c.id, me, 1_000);
      appointCeo(w, c, me, 'retired');
      const { id } = mkPerson(w, { skill });
      hireExec(w, c, 'finance', id, false);
      const said = governanceView(w, me, c).execs.finance!.noCause === true;
      expect(governanceView(w, holder(w, c, 10), c).execs.finance).not.toHaveProperty('noCause');
      vacate(w, c, 'finance', 'dismissed');
      expect(said).toBe(w.bonds[id]![0]!.notes.find(([kind]) => kind === 'dismissed')![2] === w.pack.params.bonds.weights.dismissed);
      expect(said).toBe(skill === 0.9);
    }
  });

  it('taken without cause from who the player is married to makes no rival, and is not said to be past forgiving', () => {
    const { w, me } = scene();
    const c = mkCompany(w);
    issueShares(w, c.id, me, 1_000);
    appointCeo(w, c, me, 'retired');
    const { id } = mkPerson(w, { skill: 0.9, traits: [] });
    hireExec(w, c, 'finance', id, false);
    expect(governanceView(w, me, c).execs.finance!.noCause).toBe(true);
    beginWedding(w, me, id, { ownWorth: 0, warmth: 90 });
    expect(governanceView(w, me, c).execs.finance).not.toHaveProperty('noCause');
    vacate(w, c, 'finance', 'dismissed');
    expect(w.bonds[id]!.find(({ to }) => to === me)!.tie).toBeUndefined();
  });

  it('at the top of a company goes to one and is taken from another by a vote that the player asked for', () => {
    for (const isFounder of [true, false]) {
      const { w, me } = scene(smallWorld(760, 0.02));
      const c = mkCompany(w, { foundedDay: isFounder ? w.day : w.day - 900, name: 'Alfa' });
      const boss = mkPerson(w).id;
      c.ceoId = boss;
      w.roles[boss] = [{ personId: boss, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day }];
      issueShares(w, c.id, boss, 100);
      issueShares(w, c.id, me, 900);
      const next = mkPerson(w, { skill: 1 }).id;
      const m = openMotion(w, c.id, 'replaceCeo', me, { ceoId: boss, successorId: next });
      castVote(w, m.id, me, 'yes');
      advanceDays(w, 1);
      expect(c.ceoId).not.toBe(boss);
      expect(kept(w, boss)).toEqual([isFounder ? 'pushedOut' : 'dismissed']);
      if (c.ceoId === next) expect(kept(w, next)).toEqual(['hired']);
    }
  });
});

it('shares given are remembered by who has them', () => {
  const { w, me } = scene();
  const c = mkCompany(w);
  issueShares(w, c.id, me, 1_000);
  const { id } = mkPerson(w);
  giveAway(w, c.id, id, 10);
  expect(kept(w, id)).toEqual(['gaveShares']);
});

describe('money put in a company', () => {
  const rescue = (over: Partial<Company>, amount: number) => {
    const { w } = scene();
    const boss = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: boss, foundedDay: w.day, costsM: 100_000_00, ...over });
    const founder = holder(w, c, 1_000);
    w.day += 400;
    const later = holder(w, c, 100);
    const round = openRound(w, c.id, amount);
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount })).toEqual({ ok: true });
    closeNow(w, round);
    expect(round.status).toBe('closed');
    return [boss, founder, later].map((id) => kept(w, id));
  };
  it('that cannot pay its way is remembered by who leads it and by who founded it', () => {
    expect(rescue({ distressMonths: 2 }, 500_000_00)).toEqual([['savedCompany'], ['savedCompany'], []]);
    expect(rescue({ distressMonths: 0 }, 500_000_00)).toEqual([[], [], []]);
    // Less than a month of what it spends saves nobody.
    expect(rescue({ distressMonths: 2, costsM: 900_000_00 }, 500_000_00)).toEqual([[], [], []]);
  });
});

describe('a deal', () => {
  /** What the seller keeps in mind of an offer for that part of what they have, at so many times what they think it is worth. */
  const offer = (times: number, shares = 100) => {
    const { w } = scene();
    const c = mkCompany(w, { stage: 'mature', employees: 10, revenueM: 100_000_00, costsM: 50_000_00, foundedDay: w.day - 1_000 });
    transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
    holder(w, c, 5_000);
    const seller = holder(w, c, 1_000);
    const worth = aiEstimateValue(w, seller, c.id) / c.sharesOutstanding;
    w.persons[seller]!.traits = [];
    w.heldSince[`${seller}:${c.id}`] = w.day - 5;
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares, pricePerShare: Math.ceil(times * worth) })).toEqual({ ok: true });
    Object.values(w.player!.offers)[0]!.decidesDay = w.day;
    stepPlayerDay(w);
    return kept(w, seller);
  };
  it('is remembered if the offer is far from what they think, one way or the other, and for more than a few shares', () => {
    expect(offer(0.5)).toEqual(['hardDeal']);
    expect(offer(0.9)).toEqual([]);
    expect(offer(1.29)).toEqual([]);
    expect(offer(1.5)).toEqual(['fairDeal']);
    expect(offer(0.5, 10)).toEqual([]);
    expect(offer(1.5, 10)).toEqual([]);
  });
});

describe('a company of the player', () => {
  const owned = (founded: boolean) => {
    const { w, me } = scene();
    const c = mkCompany(w, { stage: 'early', revenueM: 1_000, costsM: 700 });
    if (founded) appointCeo(w, c, me, 'retired');
    issueShares(w, c.id, me, 100_000);
    const [poor, rich, small] = [holder(w, c, 400_000), holder(w, c, 400_000), holder(w, c, 100)];
    transfer(w, WORLD, rich, 1_000_000_000_00, 'seed');
    return { w, c, poor, rich, small };
  };
  it('that is sold is remembered by who had much from it for what they had', () => {
    for (const isMine of [true, false]) {
      const { w, c, poor, rich, small } = owned(isMine);
      const pe = mkFund(w, { kind: 'pe' }).id;
      mkInvestor(w, pe);
      transfer(w, WORLD, pe, 10_000_000_000_00, 'seed');
      expect(executeAcquisition(w, c.id, pe, 10_00)).toBe(true);
      expect(balance(w, poor)).toBeGreaterThan(0);
      expect([poor, rich, small].map((id) => kept(w, id))).toEqual([isMine ? ['madeRich'] : [], [], []]);
    }
  });
  it('that fails is remembered by who had a part of it that counts', () => {
    for (const isMine of [true, false]) {
      const { w, c, poor, rich, small } = owned(isMine);
      endCompany(w, c.id, 'bankrupt');
      const lost = isMine ? ['lostMoney'] : [];
      expect([poor, rich, small].map((id) => kept(w, id))).toEqual([lost, lost, []]);
    }
  });
});

it('nobody keeps anything in mind of what others do, nor in a world where nobody plays', () => {
  const w = smallWorld(761, 0.02);
  advanceDays(w, 200);
  expect(w.bonds).toEqual({});
  const { w: played, me } = scene(smallWorld(761, 0.02));
  advanceDays(played, 200);
  expect(Object.values(played.bonds).flat().every(({ to }) => to === me)).toBe(true);
});
