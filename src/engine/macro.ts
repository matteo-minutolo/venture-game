/** The economic cycle: sentiment, its effect on growth, and interest rates. */
import { randNormal } from './rng';
import type { World } from './types';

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
