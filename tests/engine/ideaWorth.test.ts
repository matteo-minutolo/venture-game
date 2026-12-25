/** What others make of a company the player has just founded: what they would pay, how many ask, and why nobody does. */
import { describe, expect, it } from 'vitest';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { founderRules } from '../../src/engine/founding';
import { askersOf, fadeOf, foundedValue, interestIn, offeredValue, putIn } from '../../src/engine/ideaWorth';
import { matchingInvestors } from '../../src/engine/investors';
import { balance, transfer } from '../../src/engine/ledger';
import { serialize } from '../../src/engine/save';
import { WORLD } from '../../src/engine/types';
import type { Company, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { mkCompany, mkInvestor, mkPerson, smallWorld, withFounding, withPlayer } from './helpers';

const NET = 47_500_00;
const me = (w: World) => w.playerId!;
const idea = (w: World) => founderRules(w)!.idea;
/** A game in which others see things as they are and the player is an ordinary person, so that the figures are those of the pack. */
function game(world?: World): World {
  const w = withFounding(withPlayer('medium', world === undefined ? {} : { world }));
  idea(w).opinionError = 0;
  idea(w).perLeft = 0;
  const p = w.persons[me(w)]!;
  p.abilities = Array.from({ length: 10 }, () => w.pack.params.abilities.centre);
  p.repIndustry = w.pack.params.fame.centre;
  return w;
}
/** One founded today with € 50,000, of which that much is still there. */
function founded(w: World, quality: number, cash = NET, overrides: Partial<Company> = {}): Company {
  const c = mkCompany(w, { stage: 'idea', quality, ...overrides });
  issueShares(w, c.id, me(w), 1_000_000);
  if (cash > 0) transfer(w, WORLD, c.id, cash, 'investment');
  (w.player!.founded ??= {})[c.id] = { id: c.id, day: c.foundedDay, sectorId: c.sectorId, paidIn: NET };
  return c;
}
const worth = (w: World, c: Company) => foundedValue(w, c, trueValuation(w, c));
const [POOR, FAIR, GOOD, GREAT] = [0.15, 0.45, 0.75, 1];

describe('what a founded idea is worth to others', () => {
  it('is on the first day the money in its till, whatever the idea: less than what was put in', () => {
    const w = game();
    for (const quality of [0, POOR, FAIR, GOOD, GREAT]) expect(worth(w, founded(w, quality))).toBe(NET);
  });

  it('is, once the money has been spent, what the idea is worth to them: far from the floor of the others', () => {
    const w = game();
    const [poor, fair, good, great] = [POOR, FAIR, GOOD, GREAT].map((quality) => worth(w, founded(w, quality, 0)) / NET) as [number, number, number, number];
    expect(poor).toBeLessThan(0.4);
    expect(fair).toBeGreaterThan(0.5);
    expect(fair).toBeLessThan(1);
    expect(good).toBeGreaterThan(1.2);
    expect(great).toBeGreaterThan(2.5);
    expect(great * NET).toBeLessThan(w.pack.params.model.valuationFloor.idea / 5);
  });

  it('new money is worth itself and no more: neither the founder nor who comes in gains by putting it in', () => {
    const w = game();
    for (const quality of [POOR, FAIR, GREAT]) {
      const c = founded(w, quality, 10_000_00);
      const before = worth(w, c);
      putIn(w, c.id, 200_000_00);
      transfer(w, WORLD, c.id, 200_000_00, 'investment');
      expect(worth(w, c)).toBe(before + 200_000_00);
    }
  });

  it('gains no more than on so much spent, however rich the founder', () => {
    const w = game();
    const c = founded(w, GREAT, 0);
    putIn(w, c.id, 10_000_000_00 - NET);
    const { premiumOn, worth: table } = idea(w);
    expect(worth(w, c)).toBe(10_000_000_00 + (table[4]! - 1) * premiumOn);
  });

  it('depends on who founded it, as far as others see, and on the moment of its sector', () => {
    const w = game();
    const c = founded(w, FAIR, 0);
    const before = worth(w, c);
    w.persons[me(w)]!.repIndustry += 0.3;
    const famous = worth(w, c);
    expect(famous).toBeGreaterThan(before);
    w.persons[me(w)]!.abilities = Array.from({ length: 10 }, () => 0.9);
    expect(worth(w, c)).toBeGreaterThan(famous);
    w.markets[c.sectorId]!.mood = -1;
    expect(worth(w, c)).toBeLessThan(famous);
  });

  it('is one opinion for all that is founded in the same two years, and tells it by halves of a star', () => {
    const w = game();
    idea(w).opinionError = 0.5;
    w.day = dayFromIso('2028-01-05');
    const first = worth(w, founded(w, FAIR, 0));
    w.day = dayFromIso('2029-12-20');
    expect(worth(w, founded(w, FAIR, 0, { sectorId: 'moda' }))).toBe(first);
    expect(worth(w, founded(w, FAIR + 1e-4, 0))).toBe(first);
    const others = Array.from({ length: 30 }, (_, i) => {
      w.day = dayFromIso(`${2030 + 2 * i}-06-01`);
      return worth(w, founded(w, FAIR, 0));
    });
    expect(new Set(others).size).toBeGreaterThan(1);
    expect(new Set(others).size).toBeLessThan(5);
  });

  it('becomes that of any company little by little, with its sales, and does not jump at the change of stage', () => {
    const w = game();
    const c = founded(w, FAIR, 5_000_00, { stage: 'seed' });
    const { minRevenueY } = w.pack.params.model.stageGates.early;
    const at = (part: number) => {
      const month = Math.round((part * minRevenueY) / 12);
      c.revenueM = month;
      c.history = Array.from({ length: 12 }, (_, i) => ({ day: w.day - 30 * (12 - i), revenue: month, profit: 0, cash: 0, valuation: 0 }));
      return worth(w, c);
    };
    const values = Array.from({ length: 101 }, (_, i) => at(i / 100));
    values.slice(1).forEach((value, i) => {
      expect(value).toBeGreaterThanOrEqual(values[i]!);
      expect(value - values[i]!).toBeLessThan(0.05 * values[100]!);
    });
    expect(values[20]!).toBeLessThan(2 * values[0]!);
    const seed = at(1);
    expect(fadeOf(w, c)).toBe(1);
    c.stage = 'early';
    expect(worth(w, c)).toBe(trueValuation(w, c));
    expect(Math.abs(worth(w, c) / seed - 1)).toBeLessThan(0.02);
  });

  it('is the usual one of a company nobody founded, one that is listed, and in a game where nobody can found', () => {
    const w = game();
    const c = mkCompany(w, { stage: 'idea', quality: POOR });
    expect(foundedValue(w, c, 123)).toBe(123);
    const listed = founded(w, POOR, 0, { listed: true });
    expect(foundedValue(w, listed, 123)).toBe(123);
    const mine = founded(w, POOR, 0);
    delete w.pack.params.founder;
    expect(foundedValue(w, mine, 123)).toBe(123);
  });

  it('falls with each company its founder has left small, and not with one that has grown', () => {
    const w = game();
    idea(w).perLeft = 0.75;
    const first = founded(w, GREAT, 0);
    const alone = worth(w, first);
    const second = founded(w, GREAT, 0);
    const third = founded(w, GREAT, 0);
    expect(worth(w, first)).toBe(alone);
    expect(worth(w, second)).toBeLessThan(alone);
    expect(worth(w, third)).toBeLessThan(worth(w, second));
    first.stage = 'early';
    expect(worth(w, second)).toBe(alone);
    delete w.companies[first.id];
    expect(worth(w, second)).toBeLessThan(alone);
    w.day = addMonths(w.day, 12 * idea(w).leftYears + 1);
    expect(worth(w, founded(w, GREAT, 0))).toBe(alone);
  });

  it('is never below nothing', () => {
    const w = game();
    expect(worth(w, founded(w, 0, 0, { debt: 1_000_000_00 }))).toBe(0);
  });
});

describe('who asks', () => {
  const crowd = () => {
    const w = game();
    for (let i = 0; i < 60; i++) {
      const { id } = mkPerson(w);
      transfer(w, WORLD, id, 5_000_000_00, 'investment');
      mkInvestor(w, id);
    }
    return w;
  };
  const ask = (w: World, c: Company) => askersOf(w, c, matchingInvestors(w, c));
  /** How many a year, on average over many years. */
  const onAverage = (quality: number) => {
    const w = crowd();
    const c = founded(w, quality);
    let sum = 0;
    for (let y = 0; y < 200; y++) {
      w.day = dayFromIso(`${2028 + y}-03-01`);
      sum += ask(w, c).length;
    }
    return sum / 200;
  };

  it('is nobody for a poor idea, seldom for an ordinary one, a few for a good one, several for an excellent one', () => {
    expect(onAverage(POOR)).toBe(0);
    expect(onAverage(FAIR)).toBeGreaterThan(0.4);
    expect(onAverage(FAIR)).toBeLessThan(1.2);
    expect(onAverage(GOOD)).toBeGreaterThan(2);
    expect(onAverage(GOOD)).toBeLessThan(4);
    expect(onAverage(GREAT)).toBeCloseTo(6, 0);
  });

  it('are the same all year, whatever the day, and no more for who founds in many sectors', () => {
    const w = crowd();
    w.day = dayFromIso('2030-01-01');
    const [one, two] = [founded(w, GREAT), founded(w, GREAT, NET, { sectorId: 'moda' })];
    const first = ask(w, one);
    expect(first).toHaveLength(6);
    w.day = dayFromIso('2030-12-31');
    expect(ask(w, one)).toEqual(first);
    // Whoever has bought into one of the two is one fewer for both, until the year is over.
    issueShares(w, one.id, first[0]!.holderId, 1000);
    expect(ask(w, one)).toHaveLength(5);
    expect(ask(w, two)).toHaveLength(5);
    expect([...ask(w, one), ...ask(w, two)].map(({ holderId }) => holderId)).not.toContain(first[0]!.holderId);
    w.day++;
    expect(ask(w, two)).toHaveLength(6);
  });

  it('put in no more than the pack says, nor than they have, and never pay above what it is worth to all', () => {
    const w = crowd();
    const c = founded(w, GREAT, 0);
    for (const { holderId, amountMost, value } of ask(w, c)) {
      expect(amountMost).toBeLessThanOrEqual(Math.min(idea(w).askerMost, balance(w, holderId)));
      expect(value).toBe(offeredValue(w, c, holderId, 1e12));
      expect(value).toBeLessThanOrEqual(worth(w, c));
      expect(value).toBeGreaterThan(0.8 * worth(w, c));
    }
  });

  it('nobody pays at once more than was put in, on any seed and for any idea', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const w = withFounding(withPlayer('medium'));
      w.seed = seed;
      const c = founded(w, 1);
      const { id } = mkPerson(w);
      expect(offeredValue(w, c, id, 1e12)).toBeLessThan(NET);
    }
  });

  it('offers what they usually would, once the company has grown', () => {
    const w = game();
    const c = founded(w, FAIR, 0, { stage: 'early' });
    expect(offeredValue(w, c, mkPerson(w).id, 777)).toBe(777);
    expect(interestIn(w, c)).toBeNull();
  });

  it('says why nobody asks', () => {
    const w = crowd();
    w.day = dayFromIso('2030-01-01');
    expect(interestIn(w, founded(w, POOR))).toEqual({ expected: 'nobody', why: 'idea' });
    const great = founded(w, GREAT);
    expect(interestIn(w, great)).toEqual({ expected: 'many', why: null });
    for (const { holderId } of ask(w, great)) issueShares(w, great.id, holderId, 10);
    expect(interestIn(w, great)).toEqual({ expected: 'many', why: 'served' });
    const known = crowd();
    known.persons[me(known)]!.repIndustry = 0;
    known.persons[me(known)]!.abilities = Array.from({ length: 10 }, () => 0.05);
    known.pack.params.founder!.idea.askersPerYear = [0, 0, 0, 0, 0];
    expect(interestIn(known, founded(known, 0.6))).toEqual({ expected: 'nobody', why: 'founder' });
    const slump = crowd();
    slump.pack.params.founder!.idea.askersPerYear = [0, 0, 0, 0, 0];
    slump.markets.software!.mood = -0.8;
    expect(interestIn(slump, founded(slump, 0.6))).toEqual({ expected: 'nobody', why: 'moment' });
  });
});

it('looking changes nothing', () => {
  const w = game(smallWorld(5, 0.05));
  const c = founded(w, FAIR);
  w.day = addMonths(w.day, 1);
  const before = serialize(w);
  for (const { holderId } of askersOf(w, c, matchingInvestors(w, c))) offeredValue(w, c, holderId, 5);
  interestIn(w, c);
  worth(w, c);
  expect(serialize(w)).toBe(before);
});
