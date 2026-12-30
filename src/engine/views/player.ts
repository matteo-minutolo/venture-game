/** What the player has: the top bar, holdings, their own page and the first page. */
import { familyFriendsOf } from '../bonds';
import { addMonths, isoFromDay } from '../calendar';
import { companiesOf, stake } from '../captable';
import { characterToChoose } from '../creation';
import { livingCostM } from '../household';
import { isByIdea } from '../ideaWorth';
import { FORCED_SALE_MONTHS } from '../insolvency';
import { incomeM } from '../jobs';
import { balance } from '../ledger';
import { age } from '../people';
import { playerEscrow } from '../playerBooks';
import { mainPostOf, personRef, traitsKnown } from '../teamViews';
import type { Cents, Estimate, Id, PlayerState, World } from '../types';
import type { CharacterView, Header, OverviewView, PlayerWarning, PortfolioRow } from '../viewTypes';
import { buyoutsAwaiting } from './group';
import { byItalian, heldFor, holdingValue, roundsAwaiting, roundViewsAwaiting, setbacksAwaiting, stateOf } from './common';
import { duesView } from './dues';
import { familyAskViews } from './family';
import { lifeAwaiting } from './life';
import { motionsAwaiting, motionView } from './motions';
import { newsView } from './news';

/** Days for which the player may be told of rules that have come into their game: several may pass between two looks. */
const NEW_RULES_DAYS = 30;
/** News shown on the player's first page. */
const OVERVIEW_NEWS = 10;
/** Cash, in escrow too, plus what the observer thinks their holdings are worth. */
export function knownNetWorth(w: World, obs: Id): Estimate {
  const cash = balance(w, obs) + (obs === w.playerId ? playerEscrow(w) : 0);
  const total: Estimate = { low: cash, high: cash, exact: true };
  for (const companyId of companiesOf(w, obs)) {
    const value = holdingValue(w, obs, w.companies[companyId]!);
    total.low += value.low;
    total.high += value.high;
    total.exact &&= value.exact;
  }
  return total;
}

/** Whether the rules that keep the economy within bounds have begun to come in this month, in a game begun without them. */
function hasNewRules(w: World): boolean {
  const { fromDay } = w.pack.params.model.long;
  return fromDay !== null && w.day >= fromDay && w.day - fromDay <= NEW_RULES_DAYS;
}

export function headerView(w: World, obs: Id): Header {
  const pendingRoundIds = roundsAwaiting(w, obs).map((r) => r.id);
  const pendingOfferIds = Object.values(stateOf(w, obs)?.jobOffers ?? {}).map(({ id }) => id);
  const pendingSetbackIds = setbacksAwaiting(w, obs).map(({ id }) => id);
  const pendingLifeIds = lifeAwaiting(w, obs).map(({ id }) => id);
  const pendingFamily = familyAskViews(w, obs).length;
  const today = {
    dateIso: isoFromDay(w.day),
    day: w.day,
    pendingDecisions: motionsAwaiting(w, obs).length + pendingRoundIds.length + pendingOfferIds.length + pendingSetbackIds.length + pendingLifeIds.length + pendingFamily + buyoutsAwaiting(w, obs).length,
    pendingRoundIds,
    pendingBidIds: obs === w.playerId ? [...w.attention.bidIds] : [],
    pendingOfferIds,
    pendingSetbackIds,
    pendingLifeIds,
    pendingFamily,
    gameOver: w.player?.gameOver ?? false,
    ...(w.passing !== null && { choosing: true as const }),
    ...(w.dynasty?.ended !== undefined && { ended: true as const }),
    ...(hasNewRules(w) && { newRules: true as const }),
  };
  // The observer of a world without a player owns nothing.
  if (w.persons[obs] === undefined) {
    const nothing = { low: 0, high: 0, exact: true };
    return { ...today, cash: 0, netWorth: nothing };
  }
  return { ...today, cash: balance(w, obs), netWorth: knownNetWorth(w, obs) };
}

/** What the observer holds, by ascending company id. */
export function portfolioView(w: World, obs: Id): PortfolioRow[] {
  const state = stateOf(w, obs);
  if (state === null) return [];
  return companiesOf(w, obs).map((companyId) => {
    const c = w.companies[companyId]!;
    const cost = state.costBasis[companyId] ?? 0;
    const value = holdingValue(w, obs, c);
    // Shares that cost nothing have no gain in proportion.
    const gain = (worth: number) => (cost === 0 ? 0 : (worth - cost) / cost);
    return {
      companyId,
      name: c.name,
      sectorId: c.sectorId,
      stage: c.stage,
      listed: c.listed,
      stake: stake(w, companyId, obs),
      shares: c.shares[obs]!,
      cost,
      ...heldFor(w, obs, state, companyId),
      value,
      ...(isByIdea(w, c) && { byIdea: true as const }),
      gainPct: { low: gain(value.low), high: gain(value.high), exact: value.exact },
    };
  });
}

/** As far as one looks ahead for that. */
const FAR_MONTHS = 600;
/** `monthly`: what comes in, less what goes out. */
function cashLasts(w: World, obs: Id, monthly: Cents): CharacterView['cashLasts'] {
  let cash = balance(w, obs);
  if (cash < 0) return null;
  const parts = w.taxDue.filter(({ personId }) => personId === obs).flatMap(({ left, parts: n, nextDay }) => Array.from({ length: n }, (_, i) => ({ day: addMonths(nextDay, 12 * i), part: Math.min(Math.ceil(left / n), left - i * Math.ceil(left / n)) })));
  if (monthly >= 0 && parts.length === 0) return null;
  for (let months = 0; months < FAR_MONTHS; months++) {
    const [from, to] = [addMonths(w.day, months), addMonths(w.day, months + 1)];
    for (const { day, part } of parts.filter((one) => (one.day > from || months === 0) && one.day <= to)) {
      if (part > cash) return { months, tax: { part, dayIso: isoFromDay(day) } };
      cash -= part;
    }
    cash += monthly;
    if (cash < 0) return { months };
  }
  return null;
}

/** Null in a world without a player. */
export function characterView(w: World, obs: Id): CharacterView | null {
  const state = stateOf(w, obs);
  const person = w.persons[obs];
  if (state === null || person === undefined) return null;
  const { net, generic } = incomeM(w, obs);
  const { lifestyle, lossCarry, taxPaidTotal, negativeMonths } = state, due = duesView(w, obs);
  return {
    id: obs,
    name: `${person.firstName} ${person.lastName}`,
    age: age(w, person),
    sex: person.sex,
    cash: balance(w, obs),
    netWorth: knownNetWorth(w, obs),
    lifestyle,
    salaryM: net + (generic ?? 0),
    livingM: livingCostM(w), livingAtM: [livingCostM(w, 0), livingCostM(w, 1), livingCostM(w, 2)],
    lossCarry,
    taxPaidTotal,
    ...(due.length > 0 && { taxDue: due }), cashLasts: cashLasts(w, obs, net + (generic ?? 0) - livingCostM(w)),
    negativeMonths,
    choose: characterToChoose(w),
    contacts: familyFriendsOf(w, obs)
      .map((id) => ({ person: personRef(w, id), post: mainPostOf(w, id), ...traitsKnown(w, obs, id) }))
      .sort((a, b) => byItalian(a.person.name, b.person.name) || a.person.id - b.person.id),
  };
}

/** Month by month as long as every month is kept; then a point a year, from the beginning, and that of today. */
function worthSeries({ netWorthHistory, longWorth }: PlayerState): PlayerState['netWorthHistory'] {
  const oldest = netWorthHistory[0];
  if (oldest === undefined || longWorth[0] === undefined || longWorth[0].day >= oldest.day) return netWorthHistory;
  const latest = netWorthHistory.at(-1)!;
  return latest.day === longWorth.at(-1)!.day ? longWorth : [...longWorth, latest];
}

export function overviewView(w: World, obs: Id): OverviewView {
  const state = stateOf(w, obs);
  if (state === null) return { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] };
  const warnings: PlayerWarning[] = [], familyId = w.dynasty?.familyId;
  if (balance(w, obs) < 0) {
    warnings.push('negativeCash');
    if (state.negativeMonths >= FORCED_SALE_MONTHS - 1) warnings.push('forcedSaleNext');
  }
  return {
    netWorthSeries: worthSeries(state).map(({ day, value }) => ({
      dateIso: isoFromDay(day), value,
    })),
    pending: motionsAwaiting(w, obs).map((m) => motionView(w, obs, m)),
    pendingRounds: roundViewsAwaiting(w, obs),
    news: newsView(w, obs, 0, OVERVIEW_NEWS, true).rows,
    warnings, ...(familyId !== undefined && w.pack.params.houses.reach === 'world' && { houseId: familyId }),
  };
}
