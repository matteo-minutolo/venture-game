/** What others make of a company the player has just founded: what they would pay, how many ask, and why nobody does. */
import { describe, expect, it } from 'vitest';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { founderRules } from '../../src/engine/founding';
import {
  askersOf, fadeOf, firstMoney, foundedEstimate, foundedValue, interestIn, noteBuyer, noteGrown, noteWork, offeredValue, putIn,
} from '../../src/engine/ideaWorth';
import { aiEstimateValue, matchingInvestors } from '../../src/engine/investors';
import { balance, transfer } from '../../src/engine/ledger';
import { serialize } from '../../src/engine/save';
import { WORLD } from '../../src/engine/types';
import type { Company, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { mkCompany, mkInvestor, mkPerson, smallWorld, withPlayer } from './helpers';

const NET = 47_500_00;
const me = (w: World) => w.playerId!;
const idea = (w: World) => founderRules(w).idea;
/** A game in which others see things as they are and the player is an ordinary person, so that the figures are those of the pack. */
function game(world?: World): World {
  const w = withPlayer('medium', world === undefined ? {} : { world });
  idea(w).opinionError = 0;
  idea(w).perLeft = 0;
  idea(w).takeMost = 1000;
  const p = w.persons[me(w)]!;
  p.abilities = Array.from({ length: 10 }, () => w.pack.params.abilities.centre);
  p.repIndustry = w.pack.params.fame.centre;
  return w;
}
/** One founded today with € 50,000, of which that much is still there. */
function founded(w: World, quality: number, cash = NET, overrides: Partial<Company> = {}): Company {
  const c = mkCompany(w, { stage: 'idea', quality, costsM: 12_000_00, ...overrides });
  issueShares(w, c.id, me(w), 1_000_000);
  if (cash > 0) transfer(w, WORLD, c.id, cash, 'investment');
  (w.player!.founded ??= {})[c.id] = { id: c.id, day: c.foundedDay, sectorId: c.sectorId, paidIn: NET, own: NET, taken: 0, worked: Math.max(0, NET - cash) };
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
    const [poor, fair, good, great] = [POOR, FAIR, GOOD, GREAT].map((quality) => { const w = game(); return worth(w, founded(w, quality, 0)) / NET; }) as [number, number, number, number];
    expect(poor).toBeLessThan(0.4);
    expect(fair).toBeGreaterThan(0.5);
    expect(fair).toBeLessThan(1);
    expect(good).toBeGreaterThan(1.2);
    expect(great).toBeGreaterThan(2.5);
    expect(great * NET).toBeLessThan(game().pack.params.model.valuationFloor.idea / 5);
  });

  it('new money is worth itself and no more: neither the founder nor who comes in gains by putting it in', () => {
    for (const quality of [POOR, FAIR, GREAT]) {
      const w = game();
      const c = founded(w, quality, 10_000_00);
      const before = worth(w, c);
      putIn(w, c.id, WORLD, 200_000_00);
      transfer(w, WORLD, c.id, 200_000_00, 'investment');
      expect(worth(w, c)).toBe(before + 200_000_00);
    }
  });

  it('gains no more than on so much spent, however rich the founder', () => {
    const w = game();
    const c = founded(w, GREAT, 0);
    putIn(w, c.id, me(w), 10_000_000_00 - NET);
    noteWork(w, c.id, 1e12);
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

  it('is the usual one of a company nobody founded, and of one that is listed', () => {
    const w = game();
    const c = mkCompany(w, { stage: 'idea', quality: POOR });
    expect(foundedValue(w, c, 123)).toBe(123);
    const listed = founded(w, POOR, 0, { listed: true });
    expect(foundedValue(w, listed, 123)).toBe(123);
  });

  it('falls with each company its founder has left small, from the top of the scale too, and not with one that has grown', () => {
    const w = game();
    idea(w).perLeft = 0.75;
    idea(w).premiumOn = 1e12;
    // Famous beyond the scale: what they left small counts in full all the same.
    w.persons[me(w)]!.repIndustry = 1;
    const first = founded(w, GREAT, 0);
    const alone = worth(w, first);
    const second = founded(w, GREAT, 0);
    const third = founded(w, GREAT, 0);
    expect(worth(w, first)).toBe(alone);
    expect(worth(w, second)).toBeLessThan(0.85 * alone);
    expect(worth(w, third)).toBeLessThan(worth(w, second));
    delete w.companies[first.id];
    expect(worth(w, second)).toBeLessThan(0.85 * alone);
    // Bought whole after it had grown: no failure of theirs.
    noteGrown(w, first.id);
    expect(worth(w, second)).toBe(alone);
    w.day = addMonths(w.day, 12 * idea(w).leftYears + 1);
    expect(worth(w, founded(w, GREAT, 0))).toBe(alone);
  });

  it('is above cost for the founder once, and not once for each company', () => {
    const w = game();
    const one = founded(w, GREAT, 0);
    const two = founded(w, GREAT, 0);
    expect(worth(w, one)).toBeGreaterThan(2.5 * NET);
    expect(worth(w, two)).toBeLessThan(1.2 * NET);
    noteGrown(w, one.id);
    expect(worth(w, two)).toBe(worth(w, one));
  });

  it('counts only what was paid in and lost at work: neither what it earns nor what it borrows changes it', () => {
    const w = game();
    const c = founded(w, GREAT, NET);
    noteWork(w, c.id, 10_000_00);
    transfer(w, c.id, WORLD, 10_000_00, 'costs');
    const before = worth(w, c);
    expect(before).toBeGreaterThan(NET);
    noteWork(w, c.id, -20_000_00);
    transfer(w, WORLD, c.id, 20_000_00, 'revenue');
    expect(worth(w, c)).toBe(before + 20_000_00);
    // Money that leaves without being work, such as a dividend, is only gone.
    transfer(w, c.id, WORLD, 30_000_00, 'costs');
    expect(worth(w, c)).toBe(before - 10_000_00);
    noteWork(w, c.id, 1e12);
    expect(w.player!.founded![c.id]!.worked).toBe(NET);
  });

  it('is shown as a range, half a star wide either way, and exact only while it is all in the till', () => {
    const w = game();
    const usual = { low: 900_000_00, high: 1_100_000_00, exact: false };
    expect(foundedEstimate(w, founded(w, FAIR), usual)).toEqual({ low: NET, high: NET, exact: true });
    expect(foundedEstimate(w, mkCompany(w), usual)).toBe(usual);
    const v = game();
    const mine = founded(v, FAIR, 0);
    const { low, high, exact } = foundedEstimate(v, mine, usual);
    expect(exact).toBe(false);
    expect(low).toBeLessThan(worth(v, mine));
    expect(high).toBeGreaterThan(worth(v, mine));
    // Everything that asks what somebody makes of it hears the same.
    expect(aiEstimateValue(v, me(v), mine.id)).toBeLessThan(100_000_00);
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
  const ask = (w: World, c: Company) => askersOf(w, c, matchingInvestors(w, c), () => trueValuation(w, c));
  const interest = (w: World, c: Company) => interestIn(w, c, matchingInvestors(w, c));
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
    noteBuyer(w, one, first[0]!.holderId, 5_000_00);
    expect(ask(w, one)).toHaveLength(5);
    expect(ask(w, two)).toHaveLength(5);
    expect([...ask(w, one), ...ask(w, two)].map(({ holderId }) => holderId)).not.toContain(first[0]!.holderId);
    // The end of the company brings nobody back, and buyers of one that has grown take nobody away.
    delete w.companies[one.id];
    expect(ask(w, two)).toHaveLength(5);
    noteBuyer(w, founded(w, GREAT, 0, { stage: 'growth' }), 999, 5_000_00);
    expect(ask(w, two)).toHaveLength(5);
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
      const w = withPlayer('medium');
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
    expect(interestIn(w, c, [])).toBeNull();
  });

  it('are more and with more money as its sales grow, even for a poor idea', () => {
    const w = crowd();
    const c = founded(w, POOR, 0, { stage: 'seed' });
    for (const id in w.investorProfiles) w.investorProfiles[id]!.ticketMax = 400_000_00;
    const at = (part: number) => {
      const month = Math.round((part * w.pack.params.model.stageGates.early.minRevenueY) / 12);
      c.history = Array.from({ length: 12 }, (_, i) => ({ day: w.day - 30 * (12 - i), revenue: month, profit: 0, cash: 0, valuation: 0 }));
      return ask(w, c);
    };
    expect(at(0)).toHaveLength(0);
    const some = at(0.8);
    const many = at(0.99);
    expect(some.length).toBeGreaterThan(3);
    expect(many.length).toBeGreaterThan(some.length);
    expect(many[0]!.amountMost).toBeGreaterThan(10 * idea(w).askerMost);
    expect(interest(w, c)).toEqual({ idea: 'grown', expected: 'many', why: 'notYet' });
  });

  it('give the founder back what they put in and one gain, all their small companies together, whichever is sold first', () => {
    const w = crowd();
    idea(w).takeMost = 1.5;
    idea(w).askersPerYear = [30, 30, 30, 30, 30];
    const [one, two] = [founded(w, GREAT, 0), founded(w, GREAT, 0)];
    const all = (c: Company) => ask(w, c).reduce((sum, { amountMost }) => sum + amountMost, 0);
    const most = 2 * NET + 0.5 * NET;
    for (const c of [one, two]) {
      expect(all(c)).toBeLessThanOrEqual(most);
      expect(all(c)).toBeGreaterThan(0.8 * most);
    }
    noteBuyer(w, two, 999, most);
    expect(ask(w, one)).toEqual([]);
    expect(ask(w, two)).toEqual([]);
    expect(interest(w, one)).toMatchObject({ expected: 'many', why: 'taken' });
    // The money of others gives the founder nothing to take; their own does.
    putIn(w, one.id, WORLD, 100_000_00);
    expect(ask(w, one)).toEqual([]);
    putIn(w, one.id, me(w), 100_000_00);
    expect(ask(w, one)).not.toEqual([]);
  });

  it('says what they make of the idea always, and why nobody asks', () => {
    const w = crowd();
    w.day = dayFromIso('2030-01-01');
    expect(interest(w, founded(w, POOR))).toEqual({ idea: 'weak', expected: 'nobody', why: 'idea' });
    const great = founded(w, GREAT);
    expect(interest(w, great)).toEqual({ idea: 'strong', expected: 'many', why: 'notYet' });
    expect(interestIn(w, great, [])).toEqual({ idea: 'strong', expected: 'nobody', why: 'sector' });
    for (const { holderId } of ask(w, great)) noteBuyer(w, great, holderId, 10);
    // Not that those of this year have all come.
    expect(interest(w, great)).toEqual({ idea: 'strong', expected: 'many', why: 'notYet' });
    const nobody = () => { const v = crowd(); idea(v).askersPerYear = [0, 0, 0, 0, 0]; return v; };
    const known = nobody();
    known.persons[me(known)]!.repIndustry = 0;
    known.persons[me(known)]!.abilities = Array.from({ length: 10 }, () => 0.05);
    expect(interest(known, founded(known, 0.6))).toEqual({ idea: 'ordinary', expected: 'nobody', why: 'founder' });
    const slump = nobody();
    slump.markets.software!.mood = -0.8;
    expect(interest(slump, founded(slump, 0.6))).toMatchObject({ why: 'moment' });
    const serial = nobody();
    idea(serial).perLeft = 0.75;
    founded(serial, 0.6);
    expect(interest(serial, founded(serial, 0.6))).toMatchObject({ why: 'left' });
  });
});

describe('the first money of others', () => {
  const WANTED = 240_000_00;
  const over = (quality: number) => {
    const w = game();
    const c = founded(w, quality, 0);
    return Array.from({ length: 200 }, (_, i) => {
      w.day = dayFromIso(`${2028 + i}-03-01`);
      return firstMoney(w, c, WANTED, 1_000_000_00);
    });
  };

  it('is as many months of costs, and as often, as the numbers say for each star: none for the worst', () => {
    const { chance, months } = idea(game()).rounds;
    for (const [star, quality] of [[0, 0], [2, FAIR], [3, GOOD], [4, GREAT]] as const) {
      const lasts = over(quality).map((x) => (x?.target ?? 0) / 12_000_00);
      const found = lasts.filter((x) => x > 0);
      expect(new Set(found)).toEqual(new Set(chance[star] === 0 ? [] : [months[star]]));
      expect(Math.abs(found.length / 200 - chance[star]!)).toBeLessThan(0.1);
    }
    expect(chance[0]).toBe(0);
  });

  it('sells no more of the company than the most there may be, whatever the idea', () => {
    const { partMost } = idea(game()).rounds;
    for (const quality of [FAIR, GOOD, GREAT]) {
      for (const x of over(quality)) if (x !== null) expect(x.target / (x.target + x.before)).toBeLessThanOrEqual(partMost);
    }
  });

  it('counts the company for the same however much is asked for, so that less money takes less of it', () => {
    const w = game();
    idea(w).rounds.chance = [1, 1, 1, 1, 1];
    const c = founded(w, GREAT);
    const { months, partMost } = idea(w).rounds;
    const need = 12_000_00 * months[4]!;
    const [all, third, little] = [need, need / 3, 20_000_00].map((wanted) => firstMoney(w, c, wanted, 1_000_000_00)!);
    expect([third!.before, little!.before]).toEqual([all!.before, all!.before]);
    expect(all!.before).toBeCloseTo((need * (1 - partMost)) / partMost, -2);
    const part = ({ target, before }: { target: number; before: number }) => target / (target + before);
    // A third of the money for about a third of the shares: a little more, as there is less money beside them.
    for (const x of [all!, third!, little!]) {
      const asked = x.target / need;
      expect(part(x)).toBeCloseTo((asked * partMost) / (1 - partMost + asked * partMost), 5);
    }
  });

  it('never gives more of the company for the same money to a better idea', () => {
    const w = game();
    idea(w).rounds.chance = [1, 1, 1, 1, 1];
    for (const amount of [20_000_00, 40_000_00, 80_000_00, 110_000_00]) {
      let [least, raised] = [1, 0];
      for (let quality = 0; quality <= 1; quality += 0.05) {
        const x = firstMoney(w, founded(w, quality, NET), amount, 1_000_000_00);
        // Of an idea that is worth less, investors would put in less, or nothing.
        if (x === null || x.target < amount) continue;
        const part = x.target / (x.target + x.before);
        expect(part).toBeLessThanOrEqual(least);
        [least, raised] = [part, raised + 1];
      }
      expect(raised).toBeGreaterThan(5);
    }
  });

  it('never sells shares below what a buyer would pay the founder for theirs', () => {
    const w = game();
    idea(w).rounds.chance = [1, 1, 1, 1, 1];
    const c = founded(w, GREAT, 2_000_00, { costsM: 2_000_00 });
    const x = firstMoney(w, c, 20_000_00, 1_000_000_00)!;
    expect(x.before).toBeGreaterThanOrEqual(worth(w, c));
    expect(offeredValue(w, c, mkPerson(w).id, 1e12)).toBeLessThan(x.before);
  });

  it('answers the same for half a year, asks for no more than is wanted, and leaves the others to the usual rules', () => {
    const w = game();
    const c = founded(w, FAIR, 0);
    w.day = dayFromIso('2031-01-02');
    const first = firstMoney(w, c, WANTED, 1e8);
    w.day = dayFromIso('2031-06-30');
    expect(firstMoney(w, c, WANTED, 1e8)).toEqual(first);
    const v = game();
    expect(firstMoney(v, founded(v, GREAT, 0), 1, 1e8)).toBeNull();
    expect(firstMoney(w, mkCompany(w), WANTED, 1e8)).toBeNull();
  });
});

it('looking changes nothing', () => {
  const w = game(smallWorld(5, 0.05));
  const c = founded(w, FAIR);
  w.day = addMonths(w.day, 1);
  const before = serialize(w);
  for (const { holderId } of askersOf(w, c, matchingInvestors(w, c), () => 5)) offeredValue(w, c, holderId, 5);
  interestIn(w, c, matchingInvestors(w, c));
  firstMoney(w, c, 1e8, 1e8);
  worth(w, c);
  expect(serialize(w)).toBe(before);
});
