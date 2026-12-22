import { expect, test } from 'vitest';
import { niceTicks, timeLabels } from '../../src/ui/components/LineChart';

test('axis ticks are round, take in zero and cover every value', () => {
  expect(niceTicks(300, 870, 4)).toEqual([0, 250, 500, 750, 1000]);
  expect(niceTicks(-30, 90, 4)).toEqual([-50, 0, 50, 100]);
  expect(niceTicks(-80, -20, 4)).toEqual([-80, -60, -40, -20, 0]);
  expect(niceTicks(0, 0, 4)).toEqual([0, 1]);
});

const months = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    dateIso: `${2020 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`,
    value: i,
  }));

test('the time axis shows years, or months when there are few, as many as fit', () => {
  expect(timeLabels(months(120), 700).map((l) => l.text))
    .toEqual(['2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027', '2028', '2029']);
  expect(timeLabels(months(120), 350).map((l) => l.text))
    .toEqual(['2020', '2022', '2024', '2026', '2028']);
  expect(timeLabels(months(4), 700).map((l) => l.text))
    .toEqual(['gen 2020', 'feb 2020', 'mar 2020', 'apr 2020']);
});
