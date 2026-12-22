/**
 * The cycle of each sector: phases that last for years, which everybody can see,
 * and what they do to the companies in it. The phase moves the sector's `heat` in
 * a few months; the `mood` of investors follows a year or so late, so that
 * whoever reads the phase in time is ahead of the crowd. How long a phase will last
 * is not decided anywhere in advance: there is only a chance, each month, that it ends.
 */
import { addMonths } from './calendar';
import type { Sector } from './datapack';
import { addNews } from './news';
import { chance, rand } from './rng';
import type { Company, SectorMarket, SectorPhase, World } from './types';

/** From the best to the worst. */
export const SECTOR_PHASES = ['boom', 'expansion', 'normal', 'slowdown', 'crisis'] as const satisfies readonly SectorPhase[];

/** Months of the index kept, for the interface to draw. */
export const INDEX_MONTHS = 120;

/** A market before any cycle. */
export function calmMarket(size: number, growth: number, day: number): SectorMarket {
  return { size, growth, phase: 'normal', phaseSince: day, heat: 0, mood: 0, index: [] };
}

/** The phase after this one: good times make a better one more likely, bad times a worse one. */
function nextPhase(w: World, now: SectorPhase): SectorPhase {
  const { phases, macroTilt } = w.pack.params.model.cycle;
  const options = SECTOR_PHASES.flatMap((phase) => {
    const weight = phases[now].next[phase] ?? 0;
    const tilt = Math.exp(macroTilt * w.macro.sentiment * phases[phase].heat);
    return weight > 0 ? [{ phase, weight: weight * tilt }] : [];
  });
  let left = rand(w) * options.reduce((sum, { weight }) => sum + weight, 0);
  return (options.find(({ weight }) => (left -= weight) < 0) ?? options.at(-1)!).phase;
}

/** The heat of each sector in the months up to today, oldest first. */
export type PastHeat = Record<string, number[]>;

/** Lives the sectors' cycles from today for so many months, with the day going back to today after. */
export function liveThroughCycles(w: World, months: number): PastHeat {
  const today = w.day;
  const past: PastHeat = Object.fromEntries(w.pack.sectors.map(({ id }) => [id, []]));
  for (const { id } of w.pack.sectors) w.markets[id]!.phaseSince = addMonths(today, -months);
  for (let ago = months - 1; ago >= 0; ago--) {
    w.day = addMonths(today, -ago);
    stepCycles(w);
    for (const { id } of w.pack.sectors) past[id]!.push(w.markets[id]!.heat);
  }
  w.day = today;
  return past;
}

/** A month of every sector's cycle; nothing at all in games without cycles. */
export function stepCycles(w: World): void {
  const { cycle } = w.pack.params.model;
  if (!cycle.on) return;
  for (const { id } of w.pack.sectors) {
    const m = w.markets[id]!;
    const { months } = cycle.phases[m.phase];
    const least = Math.min(cycle.leastMonths, months - 1);
    if (addMonths(m.phaseSince, least) <= w.day && chance(w, 1 / (months - least))) {
      const was = m.phase;
      m.phase = nextPhase(w, was);
      repriceListed(w, id, onListed(w, m.phase) / onListed(w, was));
      m.phaseSince = w.day;
      addNews(w, { kind: 'sectorPhase', companyId: null, personId: null, data: { sectorId: id, phase: m.phase } });
    }
    const before = 1 + cycle.multiple * m.mood;
    m.heat += cycle.heatReversion * (cycle.phases[m.phase].heat - m.heat);
    m.mood += cycle.moodReversion * (m.heat - m.mood);
    const change = (1 + m.growth / 12 + cycle.marketSwing * m.heat) * ((1 + cycle.multiple * m.mood) / before);
    m.index.push(Math.round((m.index.at(-1) ?? 100) * change * 100) / 100);
    if (m.index.length > INDEX_MONTHS) m.index.shift();
  }
}

/**
 * How strongly a phase hits the companies of the sector: a boom most of all where
 * the market is young and growing fast, a crisis where customers put off what they buy.
 */
export function sectorPush(w: World, sector: Sector, stage: Company['stage'], heat: number): number {
  const { growth, boomPerGrowth, crisisPerCyclicality } = w.pack.params.model.cycle;
  const [down, up] = growth[stage];
  return heat >= 0
    ? up * heat * (1 + boomPerGrowth * sector.growth)
    : down * heat * (1 + crisisPerCyclicality * (sector.cyclicality - 0.5));
}

/** What a phase does to the price of a listed business, 1 at rest. */
function onListed(w: World, phase: SectorPhase): number {
  const { listedMultiple, phases } = w.pack.params.model.cycle;
  return 1 + listedMultiple * phases[phase].heat;
}

/**
 * The stock market reads the same news as everybody, on the same day: whoever buys
 * after it finds the price already changed.
 */
function repriceListed(w: World, sectorId: string, change: number): void {
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    if (c.sectorId === sectorId && c.listed && c.price !== null) c.price = Math.max(1, Math.round(c.price * change));
  }
}

/** What the cycle does to the price of a business, 1 at rest: the mood of investors moves private prices, the phase listed ones. */
export function cycleOnPrice(w: World, c: Company): number {
  const { phase, mood } = w.markets[c.sectorId]!;
  return c.listed ? onListed(w, phase) : 1 + w.pack.params.model.cycle.multiple * mood;
}
