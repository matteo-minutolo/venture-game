/** Investors run by the game: how they value companies, what they commit, where their money comes from. */
import { ymd } from './calendar';
import { balance, transfer } from './ledger';
import { hash01 } from './rng';
import { WORLD } from './types';
import type { Cents, Company, Id, InvestorProfile, Round, World } from './types';
import { trueValuation } from './valuation';

/** An estimate is the true value times 1 ± this at most. */
const ESTIMATE_ERROR = 0.25;
/** How far above the price an investor's own estimate must be, as a fraction. */
const VALUE_MARGIN = 0.05;
/** Keeps the hash behind the ticket size apart from the one behind the day. */
const TICKET_SALT = 1;

function companyOf(w: World, companyId: Id): Company {
  const company = w.companies[companyId];
  if (company === undefined) throw new Error(`unknown company ${companyId}`);
  return company;
}

/** What the holder believes the company is worth: a noisy guess, renewed every quarter. */
export function aiEstimateValue(w: World, holderId: Id, companyId: Id): Cents {
  const { y, m } = ymd(w.day);
  const quarterIndex = y * 4 + Math.floor((m - 1) / 3);
  const noise = 2 * hash01(w.seed, holderId, companyId, quarterIndex) - 1;
  return Math.round(trueValuation(w, companyOf(w, companyId)) * (1 + ESTIMATE_ERROR * noise));
}

/** The only day on which the investor looks at the round: 1 to `roundOpenDays` days after opening. */
export function considersRoundToday(w: World, profile: InvestorProfile, round: Round): boolean {
  const window = round.closesDay - round.openedDay;
  const delay = 1 + Math.floor(hash01(w.seed, profile.holderId, round.id) * window);
  return w.day === round.openedDay + delay;
}

/**
 * How much the investor commits to the round, or null for nothing. Shareholders
 * follow with their pro-rata whatever their profile says; where that is too
 * small a ticket, they decide like everyone else.
 */
export function chooseTicket(w: World, profile: InvestorProfile, round: Round): Cents | null {
  const { holderId, stages, sectors } = profile;
  const company = companyOf(w, round.companyId);
  const least = Math.max(profile.ticketMin, round.minTicket);
  const most = Math.min(profile.ticketMax, round.targetAmount, balance(w, holderId));
  if (most < least) return null;

  const fairPrice = aiEstimateValue(w, holderId, company.id) / company.sharesOutstanding;
  if (fairPrice <= round.pricePerShare * (1 + VALUE_MARGIN)) return null;

  const held = company.shares[holderId] ?? 0;
  const proRata = Math.floor((round.targetAmount * held) / company.sharesOutstanding);
  if (proRata >= least) return Math.min(proRata, most);

  const suitable =
    stages.includes(company.stage) && (sectors === null || sectors.includes(company.sectorId));
  if (!suitable) return null;
  const size = hash01(w.seed, holderId, round.id, TICKET_SALT);
  return least + Math.floor(size * (most - least + 1));
}

/** New money for every fund, more of it when the market mood is good. */
export function stepFundsYear(w: World): void {
  const { inflowY, sentimentOnInflow } = w.pack.params.model.funds;
  for (const fund of Object.values(w.funds).sort((a, b) => a.id - b.id)) {
    const inflow = Math.round(inflowY[fund.kind] * (1 + sentimentOnInflow * w.macro.sentiment));
    transfer(w, WORLD, fund.id, inflow, 'fundInflow');
  }
}

/** Returns to a fund's backers their part of what it earned from an exit. */
export function distributeExit(w: World, fundId: Id, proceeds: Cents): void {
  if (w.funds[fundId] === undefined) throw new Error(`unknown fund ${fundId}`);
  const due = Math.round(w.pack.params.fundDistributionRate * proceeds);
  transfer(w, fundId, WORLD, Math.min(due, Math.max(0, balance(w, fundId))), 'fundDistribution');
}
