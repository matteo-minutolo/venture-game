import { describe, expect, test } from 'vitest';
import {
  fmtAgo, fmtAxisMoney, fmtBytes, fmtDate, fmtDuration, fmtEstimate, fmtEstimateOfOffer, fmtExactMoney, fmtGain, fmtMoney, fmtNumber, fmtPct, fmtPctWithArticle, fmtStake,
  parseAmount, parseCount,
} from '../../src/i18n/format';
import { fill } from '../../src/i18n/it';

const range = (low: number, high: number) => ({ low, high, exact: false });
const exactly = (value: number) => ({ low: value, high: value, exact: true });

describe('fmtMoney', () => {
  test('writes amounts in full up to 10 million, compact above', () => {
    expect(fmtMoney(1_250_000_00)).toBe('€\u00a01.250.000');
    expect(fmtMoney(9_999_999_00)).toBe('€\u00a09.999.999');
    expect(fmtMoney(12_340_000_00)).toBe('€\u00a012,3\u00a0mln');
    expect(fmtMoney(3_100_000_000_00)).toBe('€\u00a03,1\u00a0mld');
    expect(fmtMoney(0)).toBe('€\u00a00');
  });

  test('never rounds up to 1.000 of a unit', () => {
    expect(fmtMoney(999_960_000_00)).toBe('€\u00a01,0\u00a0mld');
  });

  test('keeps the cents of small amounts, such as prices per share', () => {
    expect(fmtMoney(12_34)).toBe('€\u00a012,34');
    expect(fmtMoney(5)).toBe('€\u00a00,05');
    expect(fmtMoney(1_234_56)).toBe('€\u00a01.235');
  });

  test('puts the sign before the currency', () => {
    expect(fmtMoney(-250_000_00)).toBe('−€\u00a0250.000');
    expect(fmtMoney(-12_000_000_00)).toBe('−€\u00a012,0\u00a0mln');
  });
});

describe('fmtEstimate', () => {
  test('writes an exact figure as a value', () => {
    expect(fmtEstimate(exactly(1_250_000_00), 'money')).toBe('€\u00a01.250.000');
    expect(fmtEstimate(exactly(12_500), 'number')).toBe('12.500');
  });

  test('writes a range in one unit, that of its high end', () => {
    expect(fmtEstimate(range(900_000_00, 1_600_000_00), 'money')).toBe('€\u00a00,9–1,6\u00a0mln');
    expect(fmtEstimate(range(120_400_00, 211_000_00), 'money')).toBe('€\u00a0120–211\u00a0mila');
    expect(fmtEstimate(range(3_020_000_000_00, 5_100_000_000_00), 'money')).toBe('€\u00a03,0–5,1\u00a0mld');
    expect(fmtEstimate(range(10, 20), 'number')).toBe('10–20');
  });

  test('gives each end its own unit when a shared one would mislead', () => {
    expect(fmtEstimate(range(60_000_00, 1_600_000_00), 'money')).toBe('€\u00a060\u00a0mila\u00a0– 1,6\u00a0mln');
  });

  test('keeps the cents of small ranges, such as the value of a share', () => {
    expect(fmtEstimate(range(68, 82), 'money')).toBe('€\u00a00,68–0,82');
    expect(fmtEstimate(range(8_90, 13_05), 'money')).toBe('€\u00a08,90–13,05');
  });

  test('keeps the unit of each end across every size', () => {
    expect(fmtEstimate(range(120_000_00, 1_600_000_00), 'money')).toBe('€\u00a0120\u00a0mila\u00a0– 1,6\u00a0mln');
    expect(fmtEstimate(range(900_00, 1_600_00), 'money')).toBe('€\u00a0900\u00a0– 1,6\u00a0mila');
    expect(fmtEstimate(range(40_000_000_00, 1_200_000_000_00), 'money')).toBe('€\u00a040,0\u00a0mln\u00a0– 1,2\u00a0mld');
    expect(fmtEstimate(range(-1_600_000_00, -60_000_00), 'money')).toBe('−€\u00a060\u00a0mila\u00a0– −€\u00a01,6\u00a0mln');
    expect(fmtEstimate(range(0, 1_600_000_00), 'money')).toBe('€\u00a00–1,6\u00a0mln');
  });

  test('never moves an end by more than a tenth, nor drops one', () => {
    const units: Record<string, number> = { mila: 1e5, mln: 1e8, mld: 1e11 };
    for (let low = 1_00; low < 1e13; low *= 1.37) {
      for (const ratio of [1.001, 1.02, 1.3, 1.7, 5, 40]) {
        const text = fmtEstimate(range(Math.round(low), Math.round(low * ratio)), 'money').replaceAll('\u00a0', ' ');
        if (text.startsWith('~')) {
          expect(ratio, text).toBeLessThan(1.05);
          continue;
        }
        const [from, to] = text.replace('€ ', '').split(/ ?– ?/) as [string, string];
        const read = (s: string, fallback = '') => {
          const [n, unit = fallback] = s.split(' ') as [string, string?];
          return Number(n.replaceAll('.', '').replace(',', '.')) * (units[unit] ?? 100);
        };
        const unit = to.split(' ')[1];
        // Below one thousand no unit is written on the low end of a mixed range either.
        const lowUnit = text.includes(' – ') ? '' : unit;
        expect(Math.abs(read(from, lowUnit) / Math.round(low) - 1), text).toBeLessThanOrEqual(0.1001);
        expect(Math.abs(read(to) / Math.round(low * ratio) - 1), text).toBeLessThanOrEqual(0.1001);
        expect(from, text).not.toBe(to);
      }
    }
  });

  test('writes a loss with one sign, smallest first', () => {
    expect(fmtEstimate(range(-1_600_000_00, -900_000_00), 'money')).toBe('−€\u00a00,9–1,6\u00a0mln');
    expect(fmtEstimate(range(-1_600_000_00, 900_000_00), 'money')).toBe('−€\u00a01.600.000\u00a0– €\u00a0900.000');
  });

  test('adds decimals until the two ends differ, and else says about', () => {
    expect(fmtEstimate(range(5_210_000_000_00, 5_230_000_000_00), 'money')).toBe('€\u00a05,21–5,23\u00a0mld');
    expect(fmtEstimate(range(150_100_000_00, 150_400_000_00), 'money')).toBe('€\u00a0150,1–150,4\u00a0mln');
    expect(fmtEstimate(range(5_211_000_000_00, 5_212_000_000_00), 'money')).toBe('~€\u00a05,2\u00a0mld');
    expect(fmtEstimate(range(5_200_000_000_00, 5_200_000_000_00), 'money')).toBe('~€\u00a05,2\u00a0mld');
    expect(fmtEstimate(range(0, 0), 'money')).toBe('€\u00a00'); // nothing is nothing
    expect(fmtEstimate(range(7, 7), 'number')).toBe('~7');
  });
});

test('no amount can break in the middle at the end of a line', () => {
  const written = [
    ...[5, 12_34, 250_000_00, 12_340_000_00, -3_100_000_000_00].flatMap((c) => [fmtMoney(c), fmtExactMoney(c)]),
    ...[range(900_000_00, 1_600_000_00), range(150_000_00, 150_000_00), range(-1_600_000_00, -900_000_00)]
      .map((e) => fmtEstimate(e, 'money')),
  ];
  for (const text of written) expect(text).not.toContain(' ');
  // Between two whole amounts it can, after the dash.
  expect(fmtEstimate(range(60_000_00, 1_600_000_00), 'money').split(' ')).toEqual(['€\u00a060\u00a0mila\u00a0–', '1,6\u00a0mln']);
});

test('fmtAxisMoney is short at any size', () => {
  expect(fmtAxisMoney(0)).toBe('0');
  expect(fmtAxisMoney(2_500_000_00)).toBe('2,5 mln');
  expect(fmtAxisMoney(50_000_00)).toBe('50 mila');
  expect(fmtAxisMoney(-20_000_000_00)).toBe('−20 mln');
});

test('fmtNumber separates thousands with dots, four digits included', () => {
  expect(fmtNumber(1234)).toBe('1.234');
  expect(fmtNumber(-1234567)).toBe('−1.234.567');
});

test('fmtPct has one decimal', () => {
  expect(fmtPct(0.042)).toBe('4,2%');
  expect(fmtPct(1)).toBe('100,0%');
  expect(fmtPct(0.0001)).toBe('<0,1%');
  expect(fmtPct(0)).toBe('0,0%');
});

test('fmtExactMoney leaves nothing out', () => {
  expect(fmtExactMoney(12_345_678_90)).toBe('€\u00a012.345.678,90');
  expect(fmtExactMoney(25_000_00)).toBe('€\u00a025.000');
  expect(fmtExactMoney(-1_234_05)).toBe('−€\u00a01.234,05');
});

test('fmtStake keeps two decimals for small stakes', () => {
  expect(fmtStake(0.00484)).toBe('0,48%');
  expect(fmtStake(0.00001)).toBe('<0,01%');
  expect(fmtStake(0.1234)).toBe('12,3%');
  expect(fmtStake(0)).toBe('0%');
});

test('fmtStake never rounds a stake up to a line it has not reached', () => {
  // A fifth gives a seat, a tenth the right to propose, half the majority.
  expect(fmtStake(0.1995)).toBe('19,9%');
  expect(fmtStake(0.19999)).toBe('19,9%');
  expect(fmtStake(0.2)).toBe('20,0%');
  expect(fmtStake(100 / 500)).toBe('20,0%');
  expect(fmtStake(0.20004)).toBe('20,0%');
  expect(fmtStake(0.09996)).toBe('9,9%');
  expect(fmtStake(0.49999)).toBe('49,9%');
  // Away from a whole number, rounding is as ever.
  expect(fmtStake(0.1996 - 0.001)).toBe('19,9%');
  expect(fmtStake(0.12349)).toBe('12,3%');
  expect(fmtStake(0.1235)).toBe('12,4%');
  expect(fmtStake(0.009996)).toBe('0,99%');
});

test('fmtGain signs both gains and losses', () => {
  expect(fmtGain({ low: 0.2012, high: 0.2012, exact: true })).toBe('+20,1%');
  expect(fmtGain({ low: -0.124, high: 0.08, exact: false })).toBe('−12% – +8%');
  expect(fmtGain({ low: 0.081, high: 0.079, exact: false })).toBe('+8%');
  expect(fmtGain({ low: 0, high: 0, exact: true })).toBe('0,0%');
});

test('parseCount reads whole numbers only', () => {
  expect(parseCount('1.000')).toBe(1000);
  expect(parseCount(' 25000 ')).toBe(25_000);
  for (const s of ['', '0', '-1', '1,5', '1.00', 'abc', '10 mila', '99999999999999999999']) {
    expect(parseCount(s), s).toBeNull();
  }
});

test('fmtDate', () => {
  expect(fmtDate('2029-03-14')).toBe('14 mar 2029');
  expect(fmtDate('2027-01-01')).toBe('1 gen 2027');
});

describe('parseAmount', () => {
  test('reads Italian amounts', () => {
    expect(parseAmount('10.000,50')).toBe(10_000_50);
    expect(parseAmount('1,5 mln')).toBe(1_500_000_00);
    expect(parseAmount('€ 2.500')).toBe(2_500_00);
    expect(parseAmount('10000')).toBe(10_000_00);
    expect(parseAmount('250 mila')).toBe(250_000_00);
    expect(parseAmount('2 mld')).toBe(2_000_000_000_00);
  });

  test('refuses the rest', () => {
    const bad = ['abc', '', '-5', '0', '0,00', '1.2.3,4,5', '1.5', '10.00', '1,234', '1 000', '1e5', 'mln',
      '99999999999999999999'];
    for (const s of bad) expect(parseAmount(s), s).toBeNull();
  });
});

test('fmtBytes uses the largest unit, with a decimal only for small sizes', () => {
  expect([0, 999, 1000, 850_400, 999_600, 6_540_000, 6_960_000, 9_960_000, 120_400_000, 2e9, 2.44e9, 5e12].map(fmtBytes))
    .toEqual(['0 byte', '999 byte', '1 kB', '850 kB', '1 MB', '6,5 MB', '7 MB', '10 MB', '120 MB', '2 GB', '2,4 GB', '5.000 GB']);
});

test('fmtAgo goes by the days of the calendar', () => {
  const now = new Date(2026, 2, 1, 0, 30).getTime();
  expect(fmtAgo(new Date(2026, 2, 1, 0, 5).getTime(), now)).toBe('oggi alle 0:05');
  expect(fmtAgo(new Date(2026, 1, 28, 23, 59).getTime(), now)).toBe('ieri alle 23:59');
  expect(fmtAgo(new Date(2026, 1, 27, 23, 59).getTime(), now)).toBe('27 feb 2026');
  expect(fmtAgo(new Date(2025, 11, 31).getTime(), now)).toBe('31 dic 2025');
});

test('fmtDuration', () => {
  const minute = 60_000;
  expect([0, 59_999, minute, 59 * minute, 60 * minute, 23.9 * 60 * minute, 24 * 60 * minute, 72 * 60 * minute].map(fmtDuration))
    .toEqual(['meno di un minuto', 'meno di un minuto', '1 minuto', '59 minuti', '1 ora', '23 ore', '1 giorno', '3 giorni']);
});

describe('an estimate next to the price of a round', () => {
  const guess = { low: 1_348_000_00, high: 2_300_000_00, exact: false };
  const beside = (agreed: number, verdict: 'below' | 'within' | 'above', e = guess) =>
    fmtEstimateOfOffer(e, { agreed, verdict });

  test('has one more decimal where rounding would hide which side the price is on', () => {
    expect(fmtEstimate(guess, 'money')).toBe('€\u00a01,3–2,3\u00a0mln');
    expect(beside(1_328_546_00, 'below')).toBe('€\u00a01,35–2,30\u00a0mln');
    expect(beside(2_320_000_00, 'above')).toBe('€\u00a01,35–2,30\u00a0mln');
  });

  test('goes on until the two can be told apart', () => {
    expect(beside(1_346_000_00, 'below')).toBe('€\u00a01,348–2,300\u00a0mln');
  });

  test('is written as ever where the price is clearly in or out', () => {
    expect(beside(1_000_000_00, 'below')).toBe(fmtEstimate(guess, 'money'));
    expect(beside(1_500_000_00, 'within')).toBe(fmtEstimate(guess, 'money'));
    expect(beside(3_000_000_00, 'above')).toBe(fmtEstimate(guess, 'money'));
    const exact = { low: 1_000_00, high: 1_000_00, exact: true };
    expect(beside(900_00, 'below', exact)).toBe('€\u00a01.000');
  });
});

test('a percentage takes the article it is read with', () => {
  expect(fmtPctWithArticle(0.0025)).toBe('lo 0,25%');
  expect([0.01, 0.05, 0.08, 0.1, 0.11, 0.2].map(fmtPctWithArticle)).toEqual(['l’1%', 'il 5%', 'l’8%', 'il 10%', 'l’11%', 'il 20%']);
});

test('«a» becomes «ad» before a name that begins with it', () => {
  expect(fill('Offri a {company}, e a {other}.', { company: 'Agrisca', other: 'Beta' })).toBe('Offri ad Agrisca, e a Beta.');
  expect(fill('Vale fino a {amount}, pasta {company}', { amount: '€ 3', company: 'Alfa' })).toBe('Vale fino a € 3, pasta Alfa');
});
