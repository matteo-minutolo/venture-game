/** Investors run by the game: how they value companies, what they commit, where their money comes from. */
import { AVERAGE_STARS, estimate, reputationFactor, stars } from './knowledge';
import { balance, transfer } from './ledger';
import { hash01, hashWithLast } from './rng';
import { WORLD } from './types';
import type { Cents, Company, Id, InvestorProfile, Round, World } from './types';
import { companyOf, mulDiv } from './util';

/** Keeps the hash behind the ticket size apart from the one behind the day. */
const TICKET_SALT = 1;

/** What the holder believes the company is worth: the geometric middle of what they can tell. */
export function aiEstimateValue(w: World, holderId: Id, companyId: Id): Cents {
  const { low, high } = estimate(w, holderId, companyOf(w, companyId), 'valuation');
  return Math.round(Math.sqrt(low * high));
}

/**
 * What the holder thinks private shares of the whole company would sell for: their
 * estimate of its business, dearer or cheaper by its reputation.
 */
export function aiMarketValue(w: World, holderId: Id, companyId: Id): number {
  return aiEstimateValue(w, holderId, companyId) * reputationFactor(w, companyOf(w, companyId));
}

/**
 * What a share of the company is worth to someone asked for new money: what
 * such shares go for, more if the business and its CEO look good to them or the
 * market mood is high.
 */
function appraiseShare(w: World, holderId: Id, company: Company): number {
  const { perStar, sentimentOnAppraisal } = w.pack.params.model.investing;
  const seen = [stars(w, holderId, company, 'quality'), stars(w, holderId, company, 'ceo')];
  const average = seen.reduce((sum, { low, high }) => sum + (low + high) / 2, 0) / seen.length;
  const conviction = Math.max(0, 1 + perStar * (average - AVERAGE_STARS));
  const mood = 1 + sentimentOnAppraisal * w.macro.sentiment;
  const going = aiMarketValue(w, holderId, company.id) / company.sharesOutstanding;
  return going * conviction * mood;
}

/**
 * Tells whether today is the only day on which the investor looks at a round:
 * 1 to `roundOpenDays` days after opening. The part that depends on the investor
 * alone is worked out once, since every open round is checked every day.
 */
export function considersToday(w: World, holderId: Id): (round: Round) => boolean {
  const drawFor = hashWithLast(w.seed, holderId);
  return (round) => {
    const window = round.closesDay - round.openedDay;
    return w.day === round.openedDay + 1 + Math.floor(drawFor(round.id) * window);
  };
}

/**
 * How choosy investors are today: 1 when the open rounds are as many as they can
 * usually look after, more when companies compete for their money, less when
 * investors compete for companies.
 */
export function investorChoosiness(w: World): number {
  const { roundsPerInvestor, choosiness: [min, max] } = w.pack.params.model.investing;
  const open = w.roundIds.filter((id) => w.rounds[id]!.status === 'open').length;
  const usual = roundsPerInvestor * Object.keys(w.investorProfiles).length;
  return Math.min(max, Math.max(min, open / usual));
}

/** Whether the company is of the stage and sector the investor looks for. */
function suits({ stages, sectors }: InvestorProfile, company: Company): boolean {
  return (
    stages.includes(company.stage) && (sectors === null || sectors.includes(company.sectorId))
  );
}

/** The investors who look for companies like this one, by ascending holder id. */
export function matchingInvestors(w: World, company: Company): InvestorProfile[] {
  return Object.values(w.investorProfiles)
    .filter((profile) => suits(profile, company))
    .sort((a, b) => a.holderId - b.holderId);
}

/**
 * How much the investor commits to the round, or null for nothing; `choosiness`
 * is that of today (see `investorChoosiness`). Shareholders follow with their
 * pro-rata whatever their profile says; where that is too small a ticket, they
 * decide like everyone else.
 */
export function chooseTicket(
  w: World,
  profile: InvestorProfile,
  round: Round,
  choosiness: number,
): Cents | null {
  const { holderId } = profile;
  const company = companyOf(w, round.companyId);
  const least = Math.max(profile.ticketMin, round.minTicket);
  const most = Math.min(profile.ticketMax, round.targetAmount, balance(w, holderId));
  if (most < least) return null;

  const { margin } = w.pack.params.model.investing;
  const hurdle = round.pricePerShare * (1 + margin * choosiness);
  if (appraiseShare(w, holderId, company) <= hurdle) return null;

  const held = company.shares[holderId] ?? 0;
  const proRata = mulDiv(round.targetAmount, held, company.sharesOutstanding).quotient;
  if (proRata >= least) return Math.min(proRata, most);

  if (!suits(profile, company)) return null;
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
