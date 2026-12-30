/** Investors run by the game: how they value companies, what they commit, where their money comes from. */
import { tiltOf } from './bonds';
import { leadFame } from './fame';
import { companiesOf } from './captable';
import { isHolding } from './holdings';
import { isByIdea } from './ideaWorth';
import { estimate, starsAbove } from './knowledge';
import { balance, transfer } from './ledger';
import { ramp } from './longRun';
import { hash01, hashWithLast } from './rng';
import { WORLD } from './types';
import type { Cents, Company, Day, Id, InvestorProfile, Round, Stage, World } from './types';
import { companyOf, mulDiv } from './util';

/** Keeps the hash behind the ticket size apart from the one behind the day. */
const TICKET_SALT = 1;

/**
 * What the holder believes the company would go for: the geometric middle of what
 * they can tell. `known` is its true valuation, for who has just worked it out and
 * asks for many investors in a row: passing it changes no result.
 */
export function aiEstimateValue(w: World, holderId: Id, companyId: Id, known?: Cents): Cents {
  const { low, high } = estimate(w, holderId, companyOf(w, companyId), 'valuation', known);
  return Math.round(Math.sqrt(low * high));
}

/**
 * What a share of the company is worth to someone asked for new money: what
 * such shares go for, more if the business and its CEO look good to them, or the
 * mood of the market or of the sector is high.
 */
function appraiseShare(w: World, holderId: Id, company: Company, known?: Cents, fame?: number): number {
  // A share of a holding for what it goes for, less than what is under it, and no more for who leads it or for the mood: those are in the companies already.
  if (isHolding(company)) return aiEstimateValue(w, holderId, company.id, known) / company.sharesOutstanding;
  const { investing: { perStar, sentimentOnAppraisal }, cycle } = w.pack.params.model;
  const above = (starsAbove(w, holderId, company, 'quality') + starsAbove(w, holderId, company, 'ceo')) / 2;
  // Well-known leaders draw money, whatever the investor makes of them.
  const { effects } = w.pack.params.team;
  const renown = effects.fameConviction * ((fame ?? leadFame(w, company)) - w.pack.params.fame.centre);
  const conviction = Math.max(0, 1 + perStar * above + renown);
  const mood = (1 + sentimentOnAppraisal * w.macro.sentiment) * (1 + cycle.appraisal * (w.markets[company.sectorId]?.mood ?? 0));
  const going = aiEstimateValue(w, holderId, company.id, known) / company.sharesOutstanding;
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
  /** The very list last asked about: the same is not looked through again. */
  investors: readonly InvestorProfile[];
  /** The investors it was made for, by ascending id. */
  holderIds: Id[];
  /** For each of them, the draw behind the day they look at a round. */
  draws: ((roundId: Id) => number)[];
  rounds: Map<Id, RoundLooks>;
  /** Whom they look for, and the very profiles and pack it was read from. */
  taste: { profiles: readonly InvestorProfile[]; pack: World['pack']; suitedTo: (c: Company) => Uint8Array };
}

const looks = new WeakMap<World, Looks>();

const lists = new WeakMap<World, readonly InvestorProfile[]>();

/** Every investor, by ascending id: the very same list as long as they are the same, which most days they are. None is ever changed where it is. */
export function allInvestors(w: World): readonly InvestorProfile[] {
  const known = lists.get(w);
  if (known !== undefined) {
    let [i, isSame] = [0, true];
    // Keys that are ids are read in ascending order.
    for (const key in w.investorProfiles) {
      if (w.investorProfiles[key] !== known[i++]) {
        isSame = false;
        break;
      }
    }
    if (isSame && i === known.length) return known;
  }
  const all = Object.values(w.investorProfiles).sort((a, b) => a.holderId - b.holderId);
  lists.set(w, all);
  return all;
}

function looksOf(w: World, investors: readonly InvestorProfile[]): Looks {
  const known = looks.get(w);
  const isList = known?.investors === investors && known.taste.pack === w.pack;
  const same = known?.seed === w.seed && (isList || known.holderIds.length === investors.length
    && investors.every(({ holderId }, i) => known.holderIds[i] === holderId));
  if (known !== undefined && same) {
    const { profiles, pack } = known.taste;
    // Whoever invests otherwise than yesterday has another profile: none is ever changed where it is.
    if (!isList && (pack !== w.pack || investors.some((profile, i) => profiles[i] !== profile))) known.taste = tasteOf(w, investors);
    known.investors = investors;
    for (const id of known.rounds.keys()) {
      if (w.rounds[id]?.status !== 'open') known.rounds.delete(id);
    }
    return known;
  }
  const holderIds = investors.map(({ holderId }) => holderId);
  const draws = holderIds.map((holderId) => hashWithLast(w.seed, holderId));
  const made: Looks = { seed: w.seed, investors, holderIds, draws, rounds: new Map(), taste: tasteOf(w, investors) };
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

const tasteOf = (w: World, investors: readonly InvestorProfile[]): Looks['taste'] =>
  ({ profiles: [...investors], pack: w.pack, suitedTo: tastes(w, investors) });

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
  return (c) => {
    if (isHolding(c)) return Uint8Array.from(investors, (profile) => (suits(w, profile, c) ? 1 : 0));
    const { stage, sectorId } = c;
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
  const { suitedTo } = known.taste;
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
    const lookers: InvestorProfile[] = [];
    for (let i = found.starts[day]!; i < found.starts[day + 1]!; i++) {
      const position = found.order[i]!;
      if (everyone || suited[position] === 1 || company.shares[investors[position]!.holderId] !== undefined) {
        lookers.push(investors[position]!);
      }
    }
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
  investors = Object.keys(w.investorProfiles).length,
): number {
  const { roundsPerInvestor, choosiness: [min, max] } = w.pack.params.model.investing;
  const usual = roundsPerInvestor * investors;
  return Math.min(max, Math.max(min, open / usual));
}

/**
 * Whether the company is of the stage and sector the investor looks for. A holding is for who buys grown companies and takes them whole, never for who backs young ones, and all
 * that is under it must be of their sectors.
 */
function suits(w: World, { stages, sectors }: InvestorProfile, company: Company): boolean {
  if (isHolding(company)) return stages.includes('mature') && (sectors === null || sectorsUnder(w, company.id).every((id) => sectors.includes(id)));
  return (
    stages.includes(company.stage) && (sectors === null || sectors.includes(company.sectorId))
  );
}

/** The sectors of the companies that work under a holding, some more than once; each holding is gone into once, however many ways there are to it. */
const sectorsUnder = (w: World, holdingId: Id, seen = new Set<Id>()): string[] => companiesOf(w, holdingId).flatMap((id) => {
  const c = companyOf(w, id);
  if (!isHolding(c)) return [c.sectorId];
  if (seen.has(id)) return [];
  seen.add(id);
  return sectorsUnder(w, id, seen);
});

/** The investors who look for companies like this one, by ascending holder id. */
export function matchingInvestors(w: World, company: Company): InvestorProfile[] {
  return Object.values(w.investorProfiles)
    .filter((profile) => suits(w, profile, company))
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
 * decide like everyone else. `known` is the true valuation of the company now
 * and `fame` that of who leads it, for who asks many investors in a row: passing them changes no result.
 */
export function chooseTicket(
  w: World,
  profile: InvestorProfile,
  round: Round,
  choosiness: number,
  known?: Cents,
  fame?: number,
): Cents | null {
  if (round.unheard === true) return null;
  const { holderId } = profile;
  const company = companyOf(w, round.companyId);
  const least = Math.max(profile.ticketMin, round.minTicket);
  const held = company.shares[holderId] ?? 0;
  // Neither a shareholder nor after such companies: nothing, whatever the price or their cash. Said
  // at once, since most investors asked about a round are in this case.
  if (held === 0 && least > 0 && !suits(w, profile, company)) return null;
  const most = Math.min(profile.ticketMax, round.targetAmount, balance(w, holderId));
  if (most < least) return null;

  const { margin } = w.pack.params.model.investing;
  // What they want on top is a little less, or a little more, by how they are inclined towards a player who leads it; never less than nothing.
  const liking = company.ceoId === w.playerId ? w.pack.params.bonds.moves.rounds * tiltOf(w, holderId, w.playerId) : 0;
  const hurdle = round.pricePerShare * (1 + (liking === 0 ? margin * choosiness : Math.max(0, margin * choosiness - liking)));
  // The price of a company valued for its idea was set by what investors would pay (`firstMoney`), above what its shares go for.
  if (!isByIdea(w, company) && appraiseShare(w, holderId, company, known, fame) <= hurdle) return null;

  const proRata = mulDiv(round.targetAmount, held, company.sharesOutstanding).quotient;
  if (proRata >= least) return Math.min(proRata, most);

  if (!suits(w, profile, company)) return null;
  const size = hash01(w.seed, holderId, round.id, TICKET_SALT);
  return least + Math.floor(size * (most - least + 1));
}

/** Mean mood of the sectors in which a fund invests. */
function moodOf(w: World, fundId: Id): number {
  const sectors = w.investorProfiles[fundId]?.sectors ?? w.pack.sectors.map(({ id }) => id);
  return sectors.reduce((sum, id) => sum + w.markets[id]!.mood, 0) / Math.max(1, sectors.length);
}

/** New money for every fund, more of it when the mood of the market and of its sectors is good; later on, what it could not place goes back. */
export function stepFundsYear(w: World): void {
  const { funds: { inflowY, sentimentOnInflow }, cycle, long: { money: { fundYears, fundReturnY } } } = w.pack.params.model;
  const on = ramp(w);
  for (const fund of Object.values(w.funds).sort((a, b) => a.id - b.id)) {
    const inflow = Math.round(inflowY[fund.kind] * (1 + sentimentOnInflow * w.macro.sentiment) * (1 + cycle.inflow * moodOf(w, fund.id)));
    transfer(w, WORLD, fund.id, inflow, 'fundInflow');
    // Money it will never place goes back to who gave it.
    const idle = on === 0 ? 0 : balance(w, fund.id) - Math.round(fundYears * inflowY[fund.kind]);
    if (idle > 0) transfer(w, fund.id, WORLD, Math.floor(on * fundReturnY * idle), 'fundDistribution');
  }
}

/** Returns to a fund's backers their part of what it earned from an exit. */
export function distributeExit(w: World, fundId: Id, proceeds: Cents): void {
  if (w.funds[fundId] === undefined) throw new Error(`unknown fund ${fundId}`);
  const due = Math.round(w.pack.params.fundDistributionRate * proceeds);
  transfer(w, fundId, WORLD, Math.min(due, Math.max(0, balance(w, fundId))), 'fundDistribution');
}
