/** The list of companies: what of each is told in a row, and how the list is filtered and sorted. */
import { stake } from '../captable';
import { estimate, eyesOn, growthTrend } from '../knowledge';
import { feudsIfTaken } from '../houseTies';
import { isOnTheMarket, targetBlock } from '../mandate';
import { canPayAsked } from '../mna';
import { hasOpenRound } from '../rounds';
import type { Company, Id, SectorPhase, Stage, Trend, World } from '../types';
import { companiesById } from '../util';
import type { CompanyFilter, CompanyRow, CompanySort, PurchaseTarget } from '../viewTypes';
import { byItalian, offerOf, phaseOf, rowOf, stateOf } from './common';
import { feudView } from './houses';

const STAGE_ORDER: Record<Stage, number> = {
  idea: 0, seed: 1, early: 2, growth: 3, mature: 4, decline: 5,
};
function matches(w: World, obs: Id, f: CompanyFilter): (c: Company) => boolean {
  const text = f.text?.toLocaleLowerCase('it') ?? '';
  // An empty selection selects everything.
  const sectors = f.sectorIds?.length ? new Set(f.sectorIds) : null;
  const stages = f.stages?.length ? new Set(f.stages) : null;
  const phases = f.sectorPhases?.length ? new Set<SectorPhase | null>(f.sectorPhases) : null;
  const trends = f.trends?.length ? new Set<Trend | null>(f.trends) : null;
  return (c) =>
    (text === '' || c.name.toLocaleLowerCase('it').includes(text)) &&
    (sectors === null || sectors.has(c.sectorId)) &&
    (phases === null || phases.has(phaseOf(w, c.sectorId))) &&
    (stages === null || stages.has(c.stage)) &&
    (f.listed === undefined || c.listed === f.listed) &&
    (!f.onlyMine || (c.shares[obs] ?? 0) > 0) &&
    (!f.openRound || hasOpenRound(w, c.id)) &&
    (trends === null || trends.has(growthTrend(w, eyesOn(w, obs, c), c)));
}

const TREND_ORDER: Record<Trend, number> = { shrinking: 0, flat: 1, growing: 2, boom: 3 };

/** What a company is sorted on; only what the observer can see. */
function sortKey(w: World, obs: Id, { by, dir }: CompanySort): (c: Company) => number | string {
  switch (by) {
    // Those whose trend cannot be told: after all the others, whichever way.
    case 'trend':
      return (c) => {
        const trend = growthTrend(w, eyesOn(w, obs, c), c);
        return trend === null ? (dir === 'asc' ? Infinity : -Infinity) : TREND_ORDER[trend];
      };
    case 'name':
      return (c) => c.name;
    case 'sector': {
      const names = new Map(w.pack.sectors.map((s) => [s.id, s.name]));
      return (c) => names.get(c.sectorId) ?? c.sectorId;
    }
    case 'stage':
      return (c) => STAGE_ORDER[c.stage];
    case 'founded':
      return (c) => c.foundedDay;
    case 'revenueY':
    case 'valuation':
      return (c) => {
        const eyes = eyesOn(w, obs, c);
        const { low, high } = estimate(w, eyes, c, by);
        return (low + high) / 2;
      };
    case 'myStake':
      return (c) => stake(w, c.id, obs);
    // Without a round: after all the others, from the smallest.
    case 'agreed':
      return (c) => offerOf(w, obs, c)?.agreed ?? Number.MAX_VALUE;
    case 'offer':
      return (c) => offerOf(w, obs, c)?.dearness ?? Number.MAX_VALUE;
  }
}

export function companiesView(
  w: World,
  obs: Id,
  f: CompanyFilter,
  s: CompanySort,
  offset: number,
  limit: number,
): { total: number; rows: CompanyRow[] } {
  const key = sortKey(w, obs, s);
  const sign = s.dir === 'asc' ? 1 : -1;
  // Each key is worked out once: estimates are too slow to redo at every comparison.
  const sorted = companiesById(w)
    .filter(matches(w, obs, f))
    .map((c) => ({ c, key: key(c) }))
    .sort((a, b) => {
      const order =
        typeof a.key === 'string'
          ? byItalian(a.key, b.key as string)
          : a.key - (b.key as number);
      return sign * order || a.c.id - b.c.id;
    });
  const from = Math.max(0, offset);
  const page = sorted.slice(from, from + Math.max(0, limit));
  return { total: sorted.length, rows: page.map(({ c }) => rowOf(w, obs, c)) };
}

/**
 * The companies that the one the player leads could be asked to buy at that premium, those its cash can pay first and then
 * the dearest, whose name has that text; none for whoever does not lead it. An interest of the player in one does not hide it.
 */
export function purchaseTargetsView(
  w: World, obs: Id, companyId: Id, text: string, premiumPermille: number, offset: number, limit: number,
): { total: number; rows: PurchaseTarget[] } {
  const c = w.companies[companyId];
  if (c === undefined || obs !== w.playerId || c.ceoId !== obs || (stateOf(w, obs)?.gameOver ?? true)) return { total: 0, rows: [] };
  const worth = sortKey(w, obs, { by: 'valuation', dir: 'desc' });
  const found = companiesById(w)
    .filter(matches(w, obs, { text }))
    .filter((target) => target !== c && isOnTheMarket(w, c, target))
    .map((target) => ({ target, canPay: canPayAsked(w, c, target, premiumPermille), worth: worth(target) as number }))
    .sort((a, b) => Number(b.canPay) - Number(a.canPay) || b.worth - a.worth || a.target.id - b.target.id);
  const from = Math.max(0, offset);
  return {
    total: found.length,
    rows: found.slice(from, from + Math.max(0, limit)).map(({ target, canPay }) => {
      const feud = feudView(w, feudsIfTaken(w, target, c.id));
      return { row: rowOf(w, obs, target), canPay, block: targetBlock(w, obs, c, target.id, premiumPermille), ...(feud !== null && { feud }) };
    }),
  };
}
