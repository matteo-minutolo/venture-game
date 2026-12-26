/** A round opens as it was confirmed, or not at all, and what a vote on one says (R154: C1, I1, I2, I3, I4). */
import { describe, expect, it } from 'vitest';
import { issueShares, stake } from '../../src/engine/captable';
import { founderRules, leadersFor } from '../../src/engine/founding';
import { openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { roundTerms } from '../../src/engine/mandate';
import { applyCommand } from '../../src/engine/player';
import { isSeenRaising } from '../../src/engine/proposals';
import { priceLimits } from '../../src/engine/roundPrice';
import { isRaising, maybeProposeRound, openDecidedRound } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, World } from '../../src/engine/types';
import { companyView } from '../../src/engine/views/company';
import { motionView } from '../../src/engine/views/motions';
import { addFounded, mkBoard, mkPerson, smallWorld, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
/** Made once: every test plays in a copy of it. */
const BASE = smallWorld(5, 0.1);
const COSTS = 8_000_00;
const setCash = (w: World, c: Company, cash: number) => {
  const now = balance(w, c.id);
  if (now > cash) transfer(w, c.id, WORLD, now - cash, 'costs');
  if (now < cash) transfer(w, WORLD, c.id, cash - now, 'investment');
};

/** An idea in which investors always believe, with that much in the till, led by the player unless `hired`. */
function game({ cash = 0, hired = false, quality = 0.5 } = {}): { w: World; c: Company } {
  const w = withPlayer('large', { world: structuredClone(BASE) });
  const { idea } = founderRules(w);
  idea.opinionError = 0;
  idea.rounds.chance = [1, 1, 1, 1, 1];
  idea.rounds.months = [20, 20, 20, 20, 20];
  const c = addFounded(w);
  Object.assign(c, { quality, costsM: COSTS });
  if (!hired) appointCeo(w, c, me(w), 'founded');
  c.history = [3, 2, 1].map((ago) => ({ day: w.day - 30 * ago, revenue: 0, profit: -COSTS, cash: 0, valuation: 0 }));
  setCash(w, c, cash);
  return { w, c };
}
const lastRound = (w: World, c: Company) => w.rounds[c.lastRoundId!]!;
const failures = (w: World) => w.news.filter(({ kind, concernsPlayer }) => kind === 'roundFailed' && concernsPlayer);

describe('a round opens as it was confirmed', () => {
  it('whatever the amount: the page, the command and the opening say the same', () => {
    const { w: base, c: { id } } = game();
    const saved = serialize(base);
    const { target: [least, most] } = roundTerms(base, me(base), base.companies[id]!);
    for (const amount of [least, Math.round((least + most) / 2), most]) {
      for (const end of [0, 1] as const) {
        const w = deserialize(saved);
        const c = w.companies[id]!;
        const [low, high] = priceLimits(companyView(w, me(w), id).roundTerms!, amount);
        expect(low).toBeLessThanOrEqual(high);
        const ask = (pricePerShare: number) => applyCommand(w, { c: 'askRound', companyId: id, targetAmount: amount, pricePerShare });
        expect(ask(low - 1).ok).toBe(false);
        expect(ask(high + 1).ok).toBe(false);
        const price = [low, high][end]!;
        expect(ask(price)).toEqual({ ok: true });
        // Where others have shares it takes their vote: the player's settles it, and it is carried out the day after.
        const [motionId] = c.pendingMotionIds;
        if (motionId !== undefined) {
          expect(applyCommand(w, { c: 'castVote', motionId, vote: 'yes' }).ok).toBe(true);
          advanceDay(w);
        }
        expect(lastRound(w, c)).toMatchObject({ targetAmount: amount, pricePerShare: price });
        const sold = Math.floor(amount / price);
        expect(sold / (sold + c.sharesOutstanding)).toBeLessThanOrEqual(companyView(w, me(w), id).roundTerms!.byAmount!.partMost);
      }
    }
  });

  it('or not at all, and says why', () => {
    const terms = (w: World, c: Company) => {
      const { target: [, amount] } = roundTerms(w, me(w), c);
      return [amount, priceLimits(companyView(w, me(w), c.id).roundTerms!, amount)[1]] as const;
    };
    const open = (change: (w: World, c: Company) => void) => {
      const { w, c } = game();
      const [amount, price] = terms(w, c);
      const shares = c.sharesOutstanding;
      change(w, c);
      const round = openDecidedRound(w, c, amount, price, shares);
      return { round, why: failures(w).at(-1)?.data.why, waits: c.lastFailedRoundDay !== null };
    };
    expect(open(() => undefined).round).not.toBeNull();
    expect(open((w) => { founderRules(w).idea.rounds.chance = [0, 0, 0, 0, 0]; })).toEqual({ round: null, why: 'nobody', waits: true });
    expect(open((w, c) => setCash(w, c, COSTS))).toEqual({ round: null, why: 'less', waits: false });
    expect(open((w, c) => issueShares(w, c.id, me(w), 100))).toEqual({ round: null, why: 'shares', waits: false });
    const { w, c } = game();
    const [amount, price] = terms(w, c);
    expect(openDecidedRound(w, c, amount, 2 * price, c.sharesOutstanding)).toBeNull();
    expect(failures(w).at(-1)!.data.why).toBe('price');
  });

  it('also when the company itself has asked for it, which says its price', () => {
    const { w, c } = game({ hired: true });
    const motion = maybeProposeRound(w, c)!;
    const { targetAmount, pricePerShare } = motion.payload;
    expect(applyCommand(w, { c: 'castVote', motionId: motion.id, vote: 'yes' }).ok).toBe(true);
    advanceDay(w);
    expect(lastRound(w, c)).toMatchObject({ targetAmount, pricePerShare });
  });
});

describe('investors stand by what they were asked', () => {
  it('though its costs have come down a little by the day the vote ends', () => {
    const { w, c } = game({ hired: true });
    const motion = maybeProposeRound(w, c)!;
    c.history.forEach((month) => { month.profit *= 0.98; });
    c.costsM *= 0.98;
    // For less than it would ask for by now, so that the need is no reason.
    const { pricePerShare, targetAmount, ofShares, counted } = motion.payload as Record<string, number>;
    const amount = Math.floor(targetAmount! / 2);
    expect(openDecidedRound(structuredClone(w), c, amount, pricePerShare, ofShares)).toBeNull();
    expect(openDecidedRound(w, c, amount, pricePerShare, ofShares, counted)).toMatchObject({ pricePerShare, targetAmount: amount });
  });

  it('and though the idea looks so much better, or worse, that the most they take is another part', () => {
    const { w, c } = game({ hired: true });
    const { rounds } = founderRules(w).idea;
    rounds.partMost = [0.25, 0.25, 0.25, 0.25, 0.25];
    const { targetAmount, pricePerShare, ofShares, counted } = maybeProposeRound(w, c)!.payload as Record<string, number>;
    rounds.partMost = [0.2, 0.2, 0.2, 0.2, 0.2];
    expect(openDecidedRound(w, c, targetAmount!, pricePerShare, ofShares, counted)).toMatchObject({ pricePerShare, targetAmount });
  });
});

describe('a proposal for money that is needed no more', () => {
  it('is withdrawn when the founder puts in enough, and starts no days of waiting', () => {
    const { w, c } = game({ hired: true });
    const motion = maybeProposeRound(w, c)!;
    expect(applyCommand(w, { c: 'addOwnMoney', companyId: c.id, amount: 20 * COSTS })).toEqual({ ok: true });
    expect(motion).toMatchObject({ status: 'void', voidWhy: 'notNeeded' });
    expect(isRaising(w, c.id)).toBe(false);
    expect(w.news.filter(({ kind }) => kind === 'capitalNotNeeded')).toMatchObject([
      { companyId: c.id, concernsPlayer: true, data: { name: c.name, targetAmount: motion.payload.targetAmount } },
    ]);
    advanceDay(w);
    expect(failures(w)).toEqual([]);
    expect(c.lastFailedRoundDay).toBeNull();
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  });

  it('is withdrawn the day after whatever other money has come, and not while it is still short', () => {
    const { w, c } = game({ hired: true });
    const motion = maybeProposeRound(w, c)!;
    const { askBelowMonths } = founderRules(w).idea.rounds;
    setCash(w, c, (askBelowMonths - 1) * COSTS);
    advanceDay(w);
    expect(motion.status).toBe('open');
    setCash(w, c, (askBelowMonths + 1) * COSTS);
    advanceDay(w);
    expect(motion).toMatchObject({ status: 'void', voidWhy: 'notNeeded' });
  });
});

describe('a request that a board is discussing in secret', () => {
  /** What a founder with a small part reads of the company, `seated` on its board or not, once other money has come: with the request on the table, or not. */
  function told(isAsked: boolean, seated = false) {
    const { w, c } = game({ hired: true });
    const others = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
    issueShares(w, c.id, others[0]!, 8 * c.sharesOutstanding);
    mkBoard(w, c, seated ? [...others, me(w)] : others);
    w.day += 1;
    const from = w.news.length;
    const m = isAsked ? openMotion(w, c.id, 'capitalIncrease', null, { targetAmount: 90_000_00 }) : null;
    if (m !== null) expect([m.body, isSeenRaising(w, c.id, me(w))]).toEqual(['board', seated]);
    setCash(w, c, 20 * COSTS);
    advanceDay(w);
    if (m !== null) expect(m).toMatchObject({ status: 'void', voidWhy: 'notNeeded' });
    return w.news.slice(from).filter(({ companyId }) => companyId === c.id).map(({ kind, data }) => ({ kind, data }));
  }

  it('is withdrawn without a word to a founder with no seat, and with one to who sits there', () => {
    expect(told(true)).toEqual(told(false));
    expect(told(true, true).map(({ kind }) => kind)).toContain('capitalNotNeeded');
  });
});

describe('a vote on new capital says what it does to who votes', () => {
  it('at the price that was put to the vote, whatever investors would pay by now', () => {
    const { w, c } = game({ hired: true });
    const other = mkPerson(w).id;
    issueShares(w, c.id, other, Math.round(c.sharesOutstanding * 0.6));
    const motion = maybeProposeRound(w, c)!;
    const { targetAmount, pricePerShare } = motion.payload as { targetAmount: number; pricePerShare: number };
    setCash(w, c, COSTS);
    const { summary } = motionView(w, me(w), motion);
    const shares = Math.floor(targetAmount / pricePerShare);
    expect(summary).toMatchObject({ targetAmount, pricePerShare, newPart: shares / (c.sharesOutstanding + shares), losesHalf: 1 });
    expect(summary.stakeAfter).toBeCloseTo(c.shares[me(w)]! / (c.sharesOutstanding + shares), 10);
    expect(stake(w, c.id, me(w))).toBeGreaterThan(0.5);
    expect(motionView(w, other, motion).summary.losesHalf).toBeUndefined();
  });

  it('by estimate where the price is not known yet', () => {
    const { w, c } = game({ hired: true });
    c.stage = 'early';
    const { summary } = motionView(w, me(w), openMotion(w, c.id, 'capitalIncrease', null, { targetAmount: 100_000_00 }));
    expect(summary.pricePerShare).toBeUndefined();
    expect(Number(summary.newPart ?? summary.newPartLow)).toBeGreaterThan(0);
  });
});

describe('a company whose founder leads it', () => {
  const found = (byMe: boolean) => {
    const w = withPlayer('large', { world: structuredClone(BASE) });
    const lead = byMe ? null : leadersFor(w, me(w), 'software')[0]!;
    expect(applyCommand(w, { c: 'foundCompany', sectorId: 'software', name: 'Prova Fondata', capital: 50_000_00, lead, poolPermille: 0, logo: null }).ok).toBe(true);
    return { w, c: w.companies[w.companyIds.at(-1)!]! };
  };

  it('hires nobody, sends nobody away and asks for no capital by itself until they say so', () => {
    const { w, c } = found(true);
    expect(companyView(w, me(w), c.id).delegation).toEqual({ hiring: false, funding: false });
    setCash(w, c, 1_000_00);
    expect(maybeProposeRound(w, c)).toBeNull();
    expect(applyCommand(w, { c: 'setDelegation', companyId: c.id, what: 'funding', on: true })).toEqual({ ok: true });
    expect(companyView(w, me(w), c.id).delegation).toEqual({ hiring: false, funding: true });
    expect(applyCommand(w, { c: 'setDelegation', companyId: c.id, what: 'hiring', on: true })).toEqual({ ok: true });
    expect(companyView(w, me(w), c.id).delegation).toEqual({ hiring: true, funding: true });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('also when they come to lead it later, and not one they did not found', () => {
    const { w, c } = found(false);
    expect(w.player!.delegated).toEqual({});
    appointCeo(w, c, me(w), 'dismissed');
    expect(companyView(w, me(w), c.id).delegation).toEqual({ hiring: false, funding: false });
    const other = Object.values(w.companies).find(({ id, listed }) => id !== c.id && !listed)!;
    appointCeo(w, other, me(w), 'dismissed');
    expect(companyView(w, me(w), other.id).delegation).toEqual({ hiring: true, funding: true });
  });
});
