/** Whoever reads what everybody can see, and waits, does well too: that is intuition, not a trick. */
import { expect, it } from 'vitest';
import { median, playSeeds, soakSeeds } from './players';
import type { StrategyName } from './players';

it.each<[string, StrategyName]>([
  ['the stars that everybody sees', 'outsider'],
  ['growing revenue', 'momentum'],
  ['sectors that are doing well', 'sectorReader'],
])('choosing by %s pays over 20 years', (_, rule) => {
  expect(median(playSeeds(rule, rule, soakSeeds(10)).after[20])).toBeGreaterThanOrEqual(5);
}, 1_800_000);
