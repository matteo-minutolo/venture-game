/** Investors run by the game: how they value companies, what they commit, where their money comes from. */
import { AVERAGE_STARS, estimate, reputationFactor, stars } from './knowledge';
import { balance, transfer } from './ledger';
import { hash01, hashWithLast } from './rng';
import { WORLD } from './types';
import type { Cents, Company, Day, Id, InvestorProfile, Round, Stage, World } from './types';
import { companyOf, mulDiv } from './util';
import { trueValuation } from './valuation';

/** Keeps the hash behind the ticket size apart from the one behind the day. */
const TICKET_SALT = 1;

/**
 * What is the same for whoever appraises a company on a given day: its true value,
 * which each sees with an error of their own, and its reputation. Worked out once
 * for the many investors who look at the same company one after the other; passing
 * it changes no result, as long as nothing has changed the company meanwhile.
 */
export interface Appraised {
  valuation: Cents;
  reputation: number;
}

export function appraised(w: World, company: Company): Appraised {
  return { valuation: trueValuation(w, company), reputation: reputationFactor(w, company) };
}

/** What the holder believes the company is worth: the geometric middle of what they can tell. */
export function aiEstimateValue(w: World, holderId: Id, companyId: Id, known?: Appraised): Cents {
  const { low, high } = estimate(w, holderId, companyOf(w, companyId), 'valuation', known?.valuation);
  return Math.round(Math.sqrt(low * high));
}

/**
 * What the holder thinks private shares of the whole company would sell for: their
 * estimate of its business, dearer or cheaper by its reputation.
 */
export function aiMarketValue(w: World, holderId: Id, companyId: Id, known?: Appraised): number {
  const reputation = known?.reputation ?? reputationFactor(w, companyOf(w, companyId));
  return aiEstimateValue(w, holderId, companyId, known) * reputation;
}

/**
 * What a share of the company is worth to someone asked for new money: what
 * such shares go for, more if the business and its CEO look good to them or the
 * market mood is high.
 */
function appraiseShare(w: World, holderId: Id, company: Company, known?: Appraised): number {
  const { perStar, sentimentOnAppraisal } = w.pack.params.model.investing;
  const seen = [stars(w, holderId, company, 'quality'), stars(w, holderId, company, 'ceo')];
  const average = seen.reduce((sum, { low, high }) => sum + (low + high) / 2, 0) / seen.length;
  const conviction = Math.max(0, 1 + perStar * (average - AVERAGE_STARS));
  const mood = 1 + sentimentOnAppraisal * w.macro.sentiment;
  const going = aiMarketValue(w, holderId, company.id, known) / company.sharesOutstanding;
  return going * conviction * mood;
}

/**
 * Tells whether today is the only day on which the investor looks at a round:
 * 1 to `roundOpenDays` days after opening. The part that depends on the investor
 * alone is worked out once. This is the rule; `lookersToday` applies it to every
 * investor at once.
 */
export function considersToday(w: World, holderId: Id): (round: Round) => boolean {
  const drawFor = hashWithLast(w.seed, holderId);
  return (round) => {
    const window = round.closesDay - round.openedDay;
    return w.day === round.openedDay + 1 + Math.floor(drawFor(round.id) * window);
  };
}

/** The day on which each investor looks at a round, worked out once for all its days. */
interface RoundLooks {
  openedDay: Day;
  closesDay: Day;
  /** Positions in the list of investors, by the day on which they look, then ascending. */
  order: Uint32Array;
  /** Where each day begins in `order`, from the day after the opening; one more than the days. */
  starts: Uint32Array;
}

/**
 * Who looks at which open round on which day, kept beside the world and never
 * saved: asking every investor about every round every day is too slow in a large
 * world. It holds nothing that cannot be worked out again, and says what it was
 * worked out from, so that it is used only while that still holds.
 */
interface Looks {
  seed: number;
  /** The investors it was made for, by ascending id. */
  holderIds: Id[];
  /** For each of them, the draw behind the day they look at a round. */
  draws: ((roundId: Id) => number)[];
  rounds: Map<Id, RoundLooks>;
}

const looks = new WeakMap<World, Looks>();

function looksOf(w: World, investors: readonly InvestorProfile[]): Looks {
  const known = looks.get(w);
  const same = known?.seed === w.seed && known.holderIds.length === investors.length
    && investors.every(({ holderId }, i) => known.holderIds[i] === holderId);
  if (known !== undefined && same) {
    for (const id of known.rounds.keys()) {
      if (w.rounds[id]?.status !== 'open') known.rounds.delete(id);
    }
    return known;
  }
  const holderIds = investors.map(({ holderId }) => holderId);
  const draws = holderIds.map((holderId) => hashWithLast(w.seed, holderId));
  const made: Looks = { seed: w.seed, holderIds, draws, rounds: new Map() };
  looks.set(w, made);
  return made;
}

function roundLooks({ draws }: Looks, round: Round, days: number): RoundLooks {
  const offsets = draws.map((drawFor) => Math.floor(drawFor(round.id) * days));
  const starts = new Uint32Array(days + 1);
  for (const offset of offsets) starts[offset + 1]! += 1;
  for (let day = 0; day < days; day++) starts[day + 1]! += starts[day]!;
  const next = starts.slice(0, days);
  const order = new Uint32Array(offsets.length);
  offsets.forEach((offset, position) => {
    order[next[offset]!++] = position;
  });
  return { openedDay: round.openedDay, closesDay: round.closesDay, order, starts };
}

const STAGE_ORDER: Record<Stage, number> = { idea: 0, seed: 1, early: 2, growth: 3, mature: 4, decline: 5 };
const STAGES = Object.keys(STAGE_ORDER).length;

/** Marks, for a stage and a sector, the positions of the investors who look for such companies. */
function tastes(w: World, investors: readonly InvestorProfile[]): (c: Company) => Uint8Array {
  const sectorOrder = new Map(w.pack.sectors.map(({ id }, i) => [id, i]));
  const everySector = [...sectorOrder.values()];
  // One row of marks for each stage and sector, side by side.
  const marks = Array.from({ length: STAGES * everySector.length + 1 }, () => new Uint8Array(investors.length));
  const nobody = marks[marks.length - 1]!;
  investors.forEach(({ stages, sectors }, position) => {
    const theirs = sectors === null ? everySector : sectors.map((id) => sectorOrder.get(id));
    for (const stage of stages) {
      const row = STAGE_ORDER[stage] * everySector.length;
      for (const sector of theirs) {
        // A sector that the data pack does not have suits no company.
        if (sector !== undefined) marks[row + sector]![position] = 1;
      }
    }
  });
  return ({ stage, sectorId }) => {
    const sector = sectorOrder.get(sectorId);
    return sector === undefined ? nobody : marks[STAGE_ORDER[stage] * everySector.length + sector]!;
  };
}

/**
 * Finds the investors for whom today is the day to look at a round (see
 * `considersToday`) and who may put money in it: those who look for companies
 * like this one and those who hold its shares. `chooseTicket` says no for all the
 * others, who are most of them, so they are left out; except in a round that asks
 * for no least amount, where it may not. In the order of `investors`, which must
 * be by ascending holder id.
 */
export function lookersToday(
  w: World,
  investors: readonly InvestorProfile[],
): (round: Round) => InvestorProfile[] {
  const known = looksOf(w, investors);
  const suitedTo = tastes(w, investors);
  const positions = new Map(investors.map(({ holderId }, position) => [holderId, position]));
  /** Marks the holders of the company at hand; cleared after each use. */
  const holds = new Uint8Array(investors.length);
  return (round) => {
    const days = round.closesDay - round.openedDay;
    if (!Number.isSafeInteger(days) || days < 1) {
      // No such round is ever opened; the rule itself answers for it.
      return investors.filter(({ holderId }) => considersToday(w, holderId)(round));
    }
    const day = w.day - round.openedDay - 1;
    if (day < 0 || day >= days) return [];
    let found = known.rounds.get(round.id);
    if (found?.openedDay !== round.openedDay || found.closesDay !== round.closesDay) {
      found = roundLooks(known, round, days);
      known.rounds.set(round.id, found);
    }
    const company = companyOf(w, round.companyId);
    const everyone = round.minTicket <= 0;
    const suited = suitedTo(company);
    const holders: number[] = [];
    for (const key of Object.keys(company.shares)) {
      const position = positions.get(Number(key));
      if (position !== undefined) holders.push(position);
    }
    for (const position of holders) holds[position] = 1;
    const lookers: InvestorProfile[] = [];
    for (let i = found.starts[day]!; i < found.starts[day + 1]!; i++) {
      const position = found.order[i]!;
      if (everyone || suited[position] === 1 || holds[position] === 1) {
        lookers.push(investors[position]!);
      }
    }
    for (const position of holders) holds[position] = 0;
    return lookers;
  };
}

/**
 * How choosy investors are today: 1 when the open rounds are as many as they can
 * usually look after, more when companies compete for their money, less when
 * investors compete for companies. `open` is the number of open rounds, for who
 * has counted them already.
 */
export function investorChoosiness(
  w: World,
  open = w.roundIds.filter((id) => w.rounds[id]!.status === 'open').length,
): number {
  const { roundsPerInvestor, choosiness: [min, max] } = w.pack.params.model.investing;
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
 * Sorts things that each belong to an investor by the stages and sectors the
 * investor looks for, and returns how to find those for a stage and a sector, in
 * the order given. Worth it only where many companies are matched against the
 * same investors: it is built anew each time, never kept, so it cannot go stale.
 */
export function byTaste<T>(
  w: World,
  items: readonly T[],
  profileOf: (item: T) => InvestorProfile,
): (stage: Stage, sectorId: string) => readonly T[] {
  const everySector = w.pack.sectors.map((s) => s.id);
  const lists = new Map<string, T[]>();
  for (const item of items) {
    const { stages, sectors } = profileOf(item);
    for (const stage of stages) {
      for (const sectorId of sectors ?? everySector) {
        const key = `${stage}:${sectorId}`;
        const list = lists.get(key);
        if (list === undefined) lists.set(key, [item]);
        // A stage or a sector written twice counts once.
        else if (list[list.length - 1] !== item) list.push(item);
      }
    }
  }
  return (stage, sectorId) => lists.get(`${stage}:${sectorId}`) ?? NOBODY;
}

const NOBODY: readonly never[] = [];

/**
 * How much the investor commits to the round, or null for nothing; `choosiness`
 * is that of today (see `investorChoosiness`). Shareholders follow with their
 * pro-rata whatever their profile says; where that is too small a ticket, they
 * decide like everyone else. `known` is what `appraised` says of the company now.
 */
export function chooseTicket(
  w: World,
  profile: InvestorProfile,
  round: Round,
  choosiness: number,
  known?: Appraised,
): Cents | null {
  const { holderId } = profile;
  const company = companyOf(w, round.companyId);
  const least = Math.max(profile.ticketMin, round.minTicket);
  const most = Math.min(profile.ticketMax, round.targetAmount, balance(w, holderId));
  if (most < least) return null;
  const held = company.shares[holderId] ?? 0;
  // Neither a shareholder nor after such companies: nothing, whatever the price. Said
  // at once, since most investors asked about a round are in this case.
  if (held === 0 && least > 0 && !suits(profile, company)) return null;

  const { margin } = w.pack.params.model.investing;
  const hurdle = round.pricePerShare * (1 + margin * choosiness);
  if (appraiseShare(w, holderId, company, known) <= hurdle) return null;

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
