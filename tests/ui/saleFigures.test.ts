/** What a sale of the player's shares comes to, against what they paid for them. */
import { describe, expect, it } from 'vitest';
import { saleFigures } from '../../src/ui/deals';
import { fmtHeld, fmtSignedPct } from '../../src/i18n/format';

/** 4,000 shares that cost € 40,000 two years ago. */
const HELD = { shares: 4_000, cost: 40_000_00, lossCarry: 0, costDays: 730 };
const RULES = { taxRate: 0.26, dealingCost: 0 };

describe('the figures of a sale', () => {
  it('set what is offered against what was paid: per share, in all, in euro and as a part', () => {
    expect(saleFigures(HELD, 1_000, 12_00, RULES)).toEqual({
      sold: 1_000, part: 0.25, avgCost: 10_00, costOfSold: 10_000_00, gross: 12_000_00, fees: 0, proceeds: 12_000_00,
      gain: 2_000_00, gainPct: 0.2, tax: 520_00, net: 11_480_00, yearly: expect.closeTo(0.0954, 3),
      left: 3_000, leftCost: 30_000_00,
    });
  });

  it('show a loss as one, which costs no tax', () => {
    expect(saleFigures(HELD, 4_000, 7_50, RULES)).toMatchObject({
      part: 1, costOfSold: 40_000_00, proceeds: 30_000_00, gain: -10_000_00, gainPct: -0.25, tax: 0, net: 30_000_00,
      yearly: expect.closeTo(-0.134, 3), left: 0, leftCost: 0,
    });
  });

  it('take the cost of dealing from the proceeds, and past losses from the gain that is taxed', () => {
    const f = saleFigures({ ...HELD, lossCarry: 1_500_00 }, 1_000, 12_00, { taxRate: 0.26, dealingCost: 0.005 });
    expect(f).toMatchObject({ gross: 12_000_00, fees: 60_00, proceeds: 11_940_00, gain: 1_940_00, tax: 114_40, net: 11_825_60 });
    expect(f.gainPct).toBeCloseTo(0.194);
  });

  it('round the cost of the shares sold as the books of the game do, and the average to the cent', () => {
    const f = saleFigures({ shares: 3, cost: 10_00, lossCarry: 0, costDays: 400 }, 1, 5_00, RULES);
    expect(f).toMatchObject({ avgCost: 3_33, costOfSold: 3_33, leftCost: 6_67, gain: 1_67 });
  });

  it('give no yearly return when the day of purchase is not known, or is too near to tell', () => {
    expect(saleFigures({ ...HELD, costDays: null }, 1_000, 12_00, RULES).yearly).toBeNull();
    expect(saleFigures({ ...HELD, costDays: 89 }, 1_000, 12_00, RULES).yearly).toBeNull();
    expect(saleFigures({ ...HELD, costDays: 90 }, 1_000, 12_00, RULES).yearly).not.toBeNull();
  });

  it('give no percentage, average or yearly return for shares that cost nothing', () => {
    expect(saleFigures({ shares: 100, cost: 0, lossCarry: 0, costDays: null }, 10, 5_00, RULES)).toMatchObject({
      avgCost: null, costOfSold: 0, gain: 50_00, gainPct: null, yearly: null, tax: 13_00,
    });
  });

  it('sell nothing of nothing', () => {
    expect(saleFigures({ shares: 0, cost: 0, lossCarry: 0, costDays: null }, 0, 5_00, RULES)).toMatchObject({
      sold: 0, part: 0, gross: 0, gain: 0, gainPct: null, left: 0,
    });
  });
});

describe('how long and how much, in words', () => {
  it('says how long shares have been held in years and months, or in days when it is little', () => {
    expect(fmtHeld(0)).toBe('oggi');
    expect(fmtHeld(1)).toBe('1 giorno');
    expect(fmtHeld(29)).toBe('29 giorni');
    expect(fmtHeld(31)).toBe('1 mese');
    expect(fmtHeld(200)).toBe('6 mesi');
    expect(fmtHeld(366)).toBe('1 anno');
    expect(fmtHeld(400)).toBe('1 anno e 1 mese');
    expect(fmtHeld(830)).toBe('2 anni e 3 mesi');
    expect(fmtHeld(3653)).toBe('10 anni');
  });

  it('writes a percentage with its sign, but for nothing', () => {
    expect(fmtSignedPct(0.2)).toBe('+20,0%');
    expect(fmtSignedPct(-0.134)).toBe('−13,4%');
    expect(fmtSignedPct(0)).toBe('0,0%');
    expect(fmtSignedPct(12.3456)).toBe('+1.235%');
  });
});
