/** What is the same for everybody: the league tables, the sectors, the rules of the game and its names. */
import { voiceOf } from '../blocs';
import { isoFromDay } from '../calendar';
import { topHoldings } from '../holdings';
import { FORCED_SALE_MONTHS, LAST_MONTH } from '../insolvency';
import { isMinor } from '../kin';
import { middle, publicNetWorth, throughEstimate } from '../knowledge';
import { TABLE_LENGTH } from '../memory';
import { teamCounts } from '../teamViews';
import { WORLD } from '../types';
import type { Estimate, Id, World } from '../types';
import { companiesById } from '../util';
import type { IdentitiesView, RankingView, RulesView, SectorView } from '../viewTypes';
import { publicValue, waitingCash } from './common';

/** How every sector is going, in the order of the pack; none in games without cycles. */
export function sectorsView(w: World): SectorView[] {
  if (!w.pack.params.model.cycle.on) return [];
  const companies = new Map<string, number>();
  for (const { sectorId } of companiesById(w)) companies.set(sectorId, (companies.get(sectorId) ?? 0) + 1);
  return w.pack.sectors.map(({ id }) => {
    const { phase, phaseSince, index } = w.markets[id]!;
    return { id, phase, sinceIso: isoFromDay(phaseSince), index: [...index], companies: companies.get(id) ?? 0 };
  });
}

interface Ranked {
  id: Id;
  name: string;
  value: Estimate;
  rank: number;
}

function rankedCompanies(w: World): Ranked[] {
  return companiesById(w).map((c) => {
    const value = publicValue(w, c);
    return { id: c.id, name: c.name, value, rank: middle(value) };
  });
}

/** The highest holdings, by what there is under them and not by what they would go for: a level more makes no group smaller. */
function rankedGroups(w: World): Ranked[] {
  return topHoldings(w).map((c) => {
    const value = throughEstimate(w, WORLD, c);
    return { id: c.id, name: c.name, value, rank: middle(value) };
  });
}

/** The living only, and of age. */
function rankedPersons(w: World): Ranked[] {
  // Worked out once for all the holders of a company.
  const values = new Map<Id, Estimate>();
  const valueOf = (companyId: Id) => {
    let value = values.get(companyId);
    if (value === undefined) {
      value = publicValue(w, w.companies[companyId]!);
      values.set(companyId, value);
    }
    return value;
  };
  const waiting = waitingCash(w);
  return Object.values(w.persons)
    .filter((p) => p.deathDay === null && !isMinor(w, p.id))
    .map((p) => ({
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      ...publicNetWorth(w, p.id, valueOf, waiting(p.id)),
    }));
}

/** The row of somebody in the league table that everybody can read; null if they are not in it. */
export function rowInTable(w: World, personId: Id): Estimate | null {
  const all = rankedPersons(w);
  const own = all.find(({ id }) => id === personId);
  if (own === undefined) return null;
  const ahead = all.filter(({ id, rank }) => rank > own.rank || (rank === own.rank && id < personId)).length;
  return ahead < TABLE_LENGTH ? own.value : null;
}

/** Public league tables, largest first, ties by id: the same for every observer but for `me`. */
export function rankingsView(
  w: World,
  obs: Id,
  kind: 'persons' | 'companies' | 'groups',
  n: number,
): RankingView {
  const all = (kind === 'persons' ? rankedPersons(w) : kind === 'groups' ? rankedGroups(w) : rankedCompanies(w))
    .sort((a, b) => b.rank - a.rank || a.id - b.id);
  const rowAt = (i: number) => {
    const { id, name, value } = all[i]!;
    return { rank: i + 1, id, name, value, isPlayer: kind === 'groups' ? w.playerId !== null && voiceOf(w, id) === w.playerId : id === w.playerId };
  };
  const mine = kind === 'persons' && obs === w.playerId ? all.findIndex(({ id }) => id === obs) : -1;
  return {
    rows: all.slice(0, Math.max(0, n)).map((_, i) => rowAt(i)),
    me: mine < 0 ? null : rowAt(mine),
    total: all.length,
  };
}

export function rulesView(w: World): RulesView {
  const { taxRate, lifestyles, roundMinFill, agendaThreshold, team, fame, abilities, traits, model: { stockMarket: { dealingCost } } } = w.pack.params;
  return {
    seed: w.seed, taxRate, lifestyles: [...lifestyles], forcedSaleMonths: FORCED_SALE_MONTHS, lastMonth: LAST_MONTH,
    roundMinFill, dealingCost,
    stakePerSeat: team.board.stakePerSeat, seatRoundMinPart: team.board.seatRoundMinPart, agendaThreshold,
    attentionLimit: team.attentionLimit, teamCounts: teamCounts(w),
    ...(!abilities.grows && { stillAbilities: true as const }),
    fameGetsHarder: fame.gainAtTop < 1,
    fameSalesY: [...team.effects.fameSalesY],
    traits: traits.reach,
    raises: { most: abilities.success.most, restYears: abilities.success.restYears },
    hireMonths: team.hireMinRunwayMonths,
  };
}

/** Null in a world where every name is invented. */
export function identitiesView({ identities }: World): IdentitiesView | null {
  if (identities === undefined) return null;
  const { packId, title, companies } = identities;
  const logos = Object.fromEntries(Object.entries(companies).map(([id, { logo }]) => [id, logo]));
  return { packId, title, logos };
}
