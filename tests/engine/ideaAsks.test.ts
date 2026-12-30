/** How much money, and when, investors are asked for by a company valued for its idea (R151). */
import { describe, expect, it } from 'vitest';
import { founderRules } from '../../src/engine/founding';
import { note } from '../../src/engine/bonds';
import { openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { powerBlock, roundTerms } from '../../src/engine/mandate';
import { applyCommand } from '../../src/engine/player';
import { boldChance, priceLimits } from '../../src/engine/roundPrice';
import { askCostsM, boldRound, ideaRound, maybeProposeRound, openDecidedRound, stepRoundsDay, usualCostsM, withdrawNeedless } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { WORLD } from '../../src/engine/types';
import type { Company, World } from '../../src/engine/types';
import { companyView } from '../../src/engine/views/company';
import { addFounded, mkInvestor, mkPerson, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
const COSTS = 8_000_00;
/** Months closed, of which each cost that much, without sales. */
const spent = (w: World, c: Company, ...costs: number[]) => {
  c.history = costs.map((cost, i) => ({ day: w.day - 30 * (costs.length - i), revenue: 0, profit: -cost, cash: 0, valuation: 0 }));
};
const setCash = (w: World, c: Company, cash: number) => {
  const now = balance(w, c.id);
  if (now > cash) transfer(w, c.id, WORLD, now - cash, 'costs');
  if (now < cash) transfer(w, WORLD, c.id, cash - now, 'investment');
};

/** An excellent idea in which investors always believe, with that much in the till, led by the player unless `hired`. */
function game(cash: number, hired = false): { w: World; c: Company } {
  const w = withPlayer('large');
  const { idea } = founderRules(w);
  idea.opinionError = 0;
  idea.rounds.chance = [1, 1, 1, 1, 1];
  idea.rounds.months = [12, 12, 12, 12, 12];
  const c = addFounded(w);
  Object.assign(c, { quality: 1, costsM: COSTS });
  if (!hired) appointCeo(w, c, me(w), 'founded');
  spent(w, c, COSTS, COSTS, COSTS);
  setCash(w, c, cash);
  return { w, c };
}
const most = (w: World, c: Company) => roundTerms(w, me(w), c).target[1];
/** Within the price of a share: a round sells whole ones. */
const expectAbout = (money: number, wanted: number) => {
  expect(money).toBeLessThanOrEqual(wanted);
  expect(money).toBeGreaterThan(wanted * 0.999);
};

describe('what a company valued for its idea asks for', () => {
  it('is months of its costs, less what is in the till', () => {
    for (const cash of [0, 10_000_00, 40_000_00]) {
      const { w, c } = game(cash);
      expect(usualCostsM(w, c)).toBeGreaterThan(COSTS);
      expectAbout(ideaRound(w, c, 1e12)!.target, 12 * COSTS - cash);
      expectAbout(most(w, c), 12 * COSTS - cash);
    }
  });

  it('follows the last three months closed, not what it has begun to spend today', () => {
    const { w, c } = game(0);
    spent(w, c, 90_000_00, 5_000_00, 6_000_00, 7_000_00);
    c.costsM = 50_000_00;
    expectAbout(most(w, c), 12 * 6_000_00);
    spent(w, c, 7_000_00);
    expectAbout(most(w, c), 12 * 7_000_00);
  });

  it('is never more than for what such companies usually spend, whoever has been hired and on whatever course', () => {
    const { w, c } = game(0);
    spent(w, c, 60_000_00, 60_000_00, 60_000_00);
    const usual = usualCostsM(w, c);
    expect(usual).toBeLessThan(20_000_00);
    expectAbout(most(w, c), 12 * usual);
    // Those at the top, and the course, are not in it.
    Object.assign(c, { ceoPayM: 30_000_00, course: 'profit' });
    expect(usualCostsM(w, c)).toBe(usual);
    // One with sales has more people, and spends more.
    c.stage = 'seed';
    const small = usualCostsM(w, c);
    expect(small).toBeGreaterThan(usual);
    c.history.forEach((month) => { month.revenue = 40_000_00; });
    expect(usualCostsM(w, c)).toBeGreaterThan(small);
  });

  it('cannot be piled up: the money of one round is taken off the next', () => {
    const { w, c } = game(0);
    setCash(w, c, 30_000_00);
    expectAbout(most(w, c), 12 * COSTS - 30_000_00);
    setCash(w, c, 30_000_00 + 10_000_00);
    expectAbout(most(w, c), 12 * COSTS - 40_000_00);
  });

  it('is nothing before the first month, as before', () => {
    const { w, c } = game(20_000_00);
    c.history = [];
    c.costsM = 0;
    expect(askCostsM(w, c)).toBe(0);
    expect(roundTerms(w, me(w), c).bold).toMatchObject({ why: 'nobody' });
  });
});

describe('while the money lasts longer than that at which investors listen', () => {
  const { askBelowMonths: below } = founderRules(withPlayer('large')).idea.rounds;
  const ask = (w: World, c: Company) => {
    const { target, price } = roundTerms(w, me(w), c);
    return applyCommand(w, { c: 'askRound', companyId: c.id, targetAmount: target[1], pricePerShare: price[1] });
  };

  it('it asks nobody by itself; the player may all the same, and is told for how long it lasts', () => {
    const { w, c } = game(below * COSTS);
    expect(maybeProposeRound(w, c)).toBeNull();
    expect(powerBlock(w, me(w), c.id, 'round')).toBeNull();
    expect(companyView(w, me(w), c.id).roundTerms!.bold).toMatchObject({ why: 'lasts', lasts: { months: below, below } });
    const bold = structuredClone(w);
    expect(ask(bold, bold.companies[c.id]!)).toEqual({ ok: true });
    expect(bold.companies[c.id]!.lastRoundId).not.toBeNull();
    setCash(w, c, below * COSTS - 1);
    expect(powerBlock(w, me(w), c.id, 'round')).toBeNull();
    expect(companyView(w, me(w), c.id).roundTerms!.bold).toBeUndefined();
    expect(ask(w, c)).toEqual({ ok: true });
  });

  it('nor if it loses nothing', () => {
    const { w, c } = game(30_000_00);
    c.stage = 'seed';
    c.history.forEach((month) => { Object.assign(month, { revenue: COSTS, profit: 0 }); });
    expect(companyView(w, me(w), c.id).roundTerms!.bold).toMatchObject({ why: 'lasts', lasts: { months: null, below } });
  });

  it('nor when who was hired leads it, or when a vote had said yes', () => {
    const rich = game(below * COSTS, true);
    expect(maybeProposeRound(rich.w, rich.c)).toBeNull();
    expect(openDecidedRound(rich.w, rich.c, 50_000_00)).toBeNull();
    const poor = game(2 * COSTS, true);
    // It would like more: what is in the till is taken off for them too.
    expectAbout(maybeProposeRound(poor.w, poor.c)!.payload.targetAmount!, 10 * COSTS);
  });

  it('an idea in which nobody believes is told that, not to wait', () => {
    const { w, c } = game(20 * COSTS);
    founderRules(w).idea.rounds.chance = [0, 0, 0, 0, 0];
    expect(roundTerms(w, me(w), c).bold).toMatchObject({ why: 'nobody' });
  });

  it('for how many months is a number of the pack', () => {
    const { w, c } = game(4 * COSTS);
    founderRules(w).idea.rounds.askBelowMonths = 3;
    expect(roundTerms(w, me(w), c).bold).toMatchObject({ why: 'lasts' });
  });

  it('a company nobody founded asks as it always has', () => {
    const { w, c } = game(20 * COSTS);
    delete w.player!.founded;
    expect(powerBlock(w, me(w), c.id, 'round')).toBeNull();
  });
});

describe('capital asked for though investors would not hear of it', () => {
  /** An idea in which nobody believes, with little money, and investors who look for such companies; asked at that part of the highest price. */
  const tried = (seed: number, part = 1) => {
    const { w, c } = game(2 * COSTS);
    w.seed = seed;
    founderRules(w).idea.rounds.chance = [0, 0, 0, 0, 0];
    const { target, byAmount, bold } = roundTerms(w, me(w), c);
    const targetAmount = target[0], [, highest] = priceLimits({ minPrice: 1, maxPrice: 1, byAmount: byAmount! }, targetAmount);
    expect(bold).toMatchObject({ why: 'nobody' });
    const pricePerShare = Math.max(Math.ceil(targetAmount / byAmount!.newMost), Math.round(part * highest));
    expect(applyCommand(w, { c: 'askRound', companyId: c.id, targetAmount, pricePerShare })).toEqual({ ok: true });
    return { w, c, round: w.rounds[c.lastRoundId!]! };
  };
  const heard = (part: number) =>
    Array.from({ length: 120 }, (_, seed) => tried(seed + 1, part).round.unheard).filter((unheard) => unheard === undefined).length / 120;

  it('opens at once, and somebody comes one time in about eight', () => {
    const often = heard(1);
    expect(often).toBeGreaterThan(0.05);
    expect(often).toBeLessThan(0.25);
  });

  it('is likelier for who is well known, for less, with a friend who invests, and where only the money lasts; never more than one time in two', () => {
    const chance = (part: number, change: (w: World, c: Company) => void = () => {}) => {
      const { w, c } = game(2 * COSTS);
      founderRules(w).idea.rounds.chance = [0, 0, 0, 0, 0];
      change(w, c);
      return boldChance(boldRound(w, c, 100_000_00)!.base, part, 1);
    };
    const plain = chance(1);
    const known = chance(1, (w) => { w.persons[me(w)]!.repIndustry = 1; });
    const liked = chance(1, (w) => {
      const { id } = mkPerson(w);
      mkInvestor(w, id, { ticketMin: 5_000_00, ticketMax: 1e9 });
      note(w, id, me(w), 'hired');
      Object.assign(w.bonds[id]![0]!, { tie: 'friend', tieSince: w.day });
    });
    const lasting = chance(1, (w, c) => { founderRules(w).idea.rounds.chance = [1, 1, 1, 1, 1]; setCash(w, c, 40 * COSTS); });
    for (const better of [known, liked, lasting, chance(0.2)]) expect(better).toBeGreaterThan(plain);
    expect(chance(0, (w) => { w.persons[me(w)]!.repIndustry = 1; })).toBeLessThanOrEqual(0.5);
    expect(boldChance(0.45, 0, 1)).toBe(0.5);
  });

  it('where nobody hears of it no investor puts anything in, it fails, and it may not be asked for again for three months; the save keeps it', () => {
    const seed = Array.from({ length: 50 }, (_, i) => i + 1).find((one) => tried(one).round.unheard === true)!;
    const { w, c, round } = tried(seed);
    expect(deserialize(serialize(w)).rounds[round.id]!.unheard).toBe(true);
    while (w.day < round.closesDay) stepRoundsDay((w.day += 1, w));
    expect(round).toMatchObject({ status: 'failed', commitments: {} });
    expect(powerBlock(w, me(w), c.id, 'round')).toBe('cooldown');
    expect(checkInvariants(w)).toEqual([]);
  });

  it('does not keep the company from asking on the day investors begin to believe in it', () => {
    const seed = Array.from({ length: 50 }, (_, i) => i + 1).find((one) => tried(one).round.unheard === true)!;
    const { w, c, round } = tried(seed);
    while (w.day < round.closesDay) stepRoundsDay((w.day += 1, w));
    expect(powerBlock(w, me(w), c.id, 'round')).toBe('cooldown');
    founderRules(w).idea.rounds.chance = [1, 1, 1, 1, 1];
    expect(powerBlock(w, me(w), c.id, 'round')).toBeNull();
    expect(roundTerms(w, me(w), c).bold).toBeUndefined();
    // One that they were asked for and did not fill does.
    delete round.unheard;
    expect(powerBlock(w, me(w), c.id, 'round')).toBe('cooldown');
  });

  it('is the same answer for half a year, asked again at the same price', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { w, c, round } = tried(seed);
      const again = structuredClone(w);
      again.day += 1;
      again.rounds[round.id]!.status = 'failed';
      const { target } = roundTerms(again, me(again), again.companies[c.id]!);
      applyCommand(again, { c: 'askRound', companyId: c.id, targetAmount: target[0], pricePerShare: round.pricePerShare });
      expect(again.rounds[again.companies[c.id]!.lastRoundId!]!.unheard).toBe(round.unheard);
    }
  });

  it('put to others, it is not called off because the money lasts', () => {
    const { w, c } = game(founderRules(withPlayer('large')).idea.rounds.askBelowMonths * COSTS);
    const m = openMotion(w, c.id, 'capitalIncrease', me(w), { targetAmount: 50_000_00, pricePerShare: 1, askedBy: me(w), bold: 1 });
    expect(withdrawNeedless(w, c)).toBe(false);
    expect(m.status).toBe('open');
    delete m.payload.bold;
    expect(withdrawNeedless(w, c)).toBe(true);
  });
});
