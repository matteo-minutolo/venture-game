/** The economy around the companies: its cycle, interest rates and the size of the markets. */
import { randNormal } from './rng';
import type { DataPack } from './datapack';
import { calmMarket } from './cycles';
import { marketGrowthLeft } from './longRun';
import type { Day, SectorMarket, World } from './types';

const MAX_RATE = 0.12;

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

/** Monthly step: every value is pulled towards its target and shaken by noise. */
export function stepMacro(w: World): void {
  const p = w.pack.params.model.macro;
  const m = w.macro;
  const step = (value: number, target: number, reversion: number, sd: number) =>
    value + reversion * (target - value) + randNormal(w, 0, sd);

  m.sentiment = clamp(step(m.sentiment, 0, p.sentimentReversion, p.sentimentSd), -1, 1);
  m.growth = clamp(
    step(m.growth, p.growthPerSentiment * m.sentiment, p.growthReversion, p.growthSd),
    -p.growthLimit,
    p.growthLimit,
  );
  m.rate = clamp(
    step(m.rate, p.rateMean + p.ratePerSentiment * m.sentiment, p.rateReversion, p.rateSd),
    0,
    MAX_RATE,
  );
}

/** The markets of a new world, as the data pack describes them. */
export function initialMarkets(pack: DataPack, day: Day): Record<string, SectorMarket> {
  return Object.fromEntries(
    pack.sectors.map(({ id, marketSize, growth }) => [id, calmMarket(marketSize, growth, day)]),
  );
}

/** Monthly step: markets grow, and as they age their growth nears that of the whole economy. */
export function stepMarkets(w: World): void {
  const { market: { longRunGrowth, reversion }, cycle: { marketSwing } } = w.pack.params.model;
  // After a century a euro is worth a euro: markets have their good and bad years, and no more growth of their own.
  const target = longRunGrowth * marketGrowthLeft(w);
  for (const { id } of w.pack.sectors) {
    const market = w.markets[id]!;
    market.size = Math.round(market.size * (1 + market.growth / 12 + marketSwing * market.heat));
    market.growth += reversion * (target - market.growth);
  }
}
