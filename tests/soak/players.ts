/**
 * Scripted players who hold for years, to measure what playing well is worth.
 * They use the engine as the interface does: they read views and send commands,
 * never the true figures.
 */
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import {
  addMonths, addPlayer, advanceDay, applyCommand, characterView, checkInvariants, companiesView, companyView, createWorld,
  dealsView, decisionsView, deserialize, hash01, headerView, loadDataPack, portfolioView, sectorsView, serialize,
} from '../../src/engine';
import { setExtra } from '../../src/engine/columns';
import { transfer } from '../../src/engine/ledger';
import { WORLD } from '../../src/engine/types';
import { game, now } from './games';
import type {
  Cents, CompanyView, Estimate, Id, MotionView, PlayerSetup, PortfolioRow, RoundView, SectorPhase, Trend, World,
} from '../../src/engine';
import { ceoStars } from './ceoStars';

export const DAYS_PER_YEAR = 365.2425;

/** What a player does; called once a week. */
type Week = (w: World, me: Id, week: number) => void;
export type StrategyName =
  | 'idle' | 'index' | 'random' | 'stars' | 'outsider' | 'momentum' | 'careful' | 'mixed' | 'sectorReader' | 'contrarian';

const middle = ({ low, high }: Estimate) => (low + high) / 2;
const center = ({ low, high }: { low: number; high: number }) => (low + high) / 2;
const worthOf = (w: World, me: Id) => middle(headerView(w, me).netWorth);

/** Cash that is never invested: half a year of living costs and two years of what the salary does not cover. */
function spareCash(w: World, me: Id): Cents {
  const { cash, livingM, salaryM } = characterView(w, me)!;
  return cash - 6 * livingM - 24 * Math.max(0, livingM - salaryM);
}

/** Buys listed shares for about that amount, within what can be traded today. */
function buyListed(w: World, me: Id, companyId: Id, amount: Cents): void {
  const { price, position } = companyView(w, me, companyId);
  if (price === null || position === null) return;
  // A little is left for the cost of the trade.
  const shares = Math.min(position.buyableToday, Math.floor(Math.min(amount, 0.98 * position.cash) / price));
  if (shares > 0) applyCommand(w, { c: 'tradeListed', companyId, side: 'buy', shares });
}

/**
 * When the cash would not cover three months of living costs, sells listed shares
 * for about a year of them, a little of each; without any, puts up for sale the
 * least valuable private stake worth that much, at three quarters of its estimate.
 */
function raiseCash(w: World, me: Id): void {
  const { cash, livingM, salaryM } = characterView(w, me)!;
  const lacking = livingM - salaryM;
  if (lacking <= 0 || cash >= 3 * lacking) return;
  const needed = 12 * lacking;
  const rows = portfolioView(w, me);
  const listed = rows.filter((r) => r.listed);
  const total = listed.reduce((sum, r) => sum + middle(r.value), 0);
  for (const { companyId, shares } of listed) {
    const { position } = companyView(w, me, companyId);
    const wanted = Math.ceil(Math.min(1, needed / total) * shares);
    const lot = Math.min(wanted, position?.sellableToday ?? 0);
    if (lot > 0) applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares: lot });
  }
  if (listed.length > 0) return;
  for (const { id } of dealsView(w, me).myListings) applyCommand(w, { c: 'cancelListing', listingId: id });
  const stake = rows.sort((a, b) => middle(a.value) - middle(b.value)).find((r) => middle(r.value) >= needed)
    ?? rows.at(-1);
  if (stake === undefined) return;
  const pricePerShare = Math.max(1, Math.floor((0.75 * middle(stake.value)) / stake.shares));
  applyCommand(w, {
    c: 'listForSale', companyId: stake.companyId, pricePerShare,
    shares: Math.min(stake.shares, Math.ceil(needed / pricePerShare)),
  });
}

/** Idle: does nothing at all. */
const idle = (): Week => () => {};

/**
 * Index of listed companies: once a year puts all the spare cash, dividends
 * included, in equal parts in the 20 listed companies worth the most. Sells only to live (see `raiseCash`).
 */
function index(): Week {
  const COMPANIES = 20;
  return (w, me, week) => {
    raiseCash(w, me);
    if (week % 52 !== 0) return;
    const spare = spareCash(w, me);
    const { rows } = companiesView(
      w, me, { listed: true }, { by: 'valuation', dir: 'desc' }, 0, COMPANIES,
    );
    for (const { id } of rows) buyListed(w, me, id, Math.floor(spare / rows.length));
  };
}

/**
 * Against the crowd: twice a year puts the spare cash in large listed companies
 * that look good, in sectors in a slowdown or a crisis; sells them once the sector booms.
 */
function contrarian(): Week {
  const COMPANIES = 10;
  return (w, me, week) => {
    raiseCash(w, me);
    if (week % 26 !== 0) return;
    const phases = new Map(sectorsView(w).map(({ id, phase }) => [id, phase]));
    for (const { companyId, sectorId, listed } of portfolioView(w, me)) {
      if (!listed || phases.get(sectorId) !== 'boom') continue;
      const shares = companyView(w, me, companyId).position?.sellableToday ?? 0;
      if (shares > 0) applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares });
    }
    const spare = spareCash(w, me);
    const { rows } = companiesView(
      w, me, { listed: true, sectorPhases: ['slowdown', 'crisis'] }, { by: 'valuation', dir: 'desc' }, 0, Infinity,
    );
    const good = rows.filter(({ id }) => starsOf(companyView(w, me, id)) >= 3.5).slice(0, COMPANIES);
    for (const { id } of good) buyListed(w, me, id, Math.floor(spare / good.length));
  };
}

const EARLY_LABELS: RoundView['label'][] = ['pre-seed', 'seed', 'A'];

/**
 * Random early-stage: every four weeks, while there is spare cash, puts the same
 * ticket (a twentieth of the starting cash, never below the minimum) in one open
 * pre-seed, seed or A round picked at random. Holds to the exit, unless short of cash (see `raiseCash`); never votes.
 */
function random(seed: number, startCash: Cents): Week {
  return (w, me, week) => {
    raiseCash(w, me);
    if (week % 4 !== 0) return;
    const open = dealsView(w, me).openRounds
      .filter((r) => EARLY_LABELS.includes(r.label) && r.myCommitment === 0);
    const round = open[Math.floor(hash01(seed, week, 1) * open.length)];
    if (round === undefined) return;
    const amount = fixedTicket(round, startCash);
    if (amount <= spareCash(w, me)) applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount });
  };
}

/** A twentieth of the starting cash, or what the round allows. */
const fixedTicket = (r: RoundView, startCash: Cents) =>
  Math.min(r.targetAmount, Math.max(r.minTicket, Math.floor(startCash / 20)));

/**
 * Index of stars: puts the same ticket as `random` in every open round of a private
 * company whose product shows four stars or more in the middle of its range, while
 * there is spare cash. Looks at nothing else, not even the price. Holds to the exit;
 * never votes.
 */
function stars(_seed: number, startCash: Cents): Week {
  const seen = new Set<Id>();
  return (w, me) => {
    raiseCash(w, me);
    for (const r of dealsView(w, me).openRounds) {
      if (seen.has(r.id)) continue;
      const amount = fixedTicket(r, startCash);
      // Seen only once there is money for it.
      if (amount > spareCash(w, me)) continue;
      seen.add(r.id);
      const { qualityStars, row } = companyView(w, me, r.companyId);
      if (row!.listed || qualityStars === null || center(qualityStars) < 4) continue;
      applyCommand(w, { c: 'subscribeRound', roundId: r.id, amount });
    }
  };
}

/** Rules of the careful early-stage investor. */
export interface CarefulRules {
  /** How many sectors they look at: those whose growing companies are worth the most per euro of revenue. */
  sectors: number;
  /** Whether they first buy a small stake, to judge from within; if not, they decide on what outsiders see. */
  lookInside: boolean;
  /** Most they spend on that stake, as a part of net worth. */
  look: number;
  /** Average of the middles of the two star ranges (company and CEO) that makes an outsider look closer. */
  outsiderStars: number;
  /** The same, seen as a shareholder, to put real money in. */
  holderStars: number;
  /** Largest price of a round, relative to the middle of their own estimate, which counts the public stars. */
  fairPrice: number;
  /** Ticket, as a part of net worth. */
  ticket: number;
  /** Largest value of one private company, as a part of net worth, beyond which they add nothing. */
  most: number;
  /** Largest value of all their private companies, as a part of net worth, beyond which they add nothing. */
  private: number;
  /** If given, they enter only sectors in one of these phases. */
  phases?: SectorPhase[];
  /** Whether they ask for the seat a round offers, putting in what it takes where their limits allow it. */
  seats?: boolean;
  /** Companies they leave to somebody else once they hold them: neither more money, nor a sale, nor a vote. */
  leaveAlone?: (companyId: Id) => boolean;
  /** If given, they put money only in companies whose revenue is seen to go one of these ways. */
  trends?: Trend[];
  /** Whether they keep what they have for ever, and sell only what it takes to live. */
  keeps?: boolean;
}

/** The first stake, relative to the least that shows a company from within; and what they offer for it, relative to the round. */
const LOOK_STAKE = 1.1, LOOK_PRICE = 1.3;

export const CAREFUL: CarefulRules = {
  sectors: 7, phases: ['normal', 'expansion', 'boom'], lookInside: true, look: 0.1, outsiderStars: 4, holderStars: 4, fairPrice: 1.3, ticket: 0.06, most: 0.25, private: 1,
};

const starsOf = (view: CompanyView) =>
  (center(view.qualityStars ?? { low: 1, high: 1 }) + center(ceoStars(view) ?? { low: 3, high: 3 })) / 2;

/** Revenue of the last 12 months over that of the 12 before, minus 1; null if too young to say. */
function growthOf({ history }: CompanyView): number | null {
  if (history === null || history.length < 24) return null;
  const revenue = (from: number, to?: number) =>
    history.slice(from, to).reduce((sum, m) => sum + m.revenue, 0);
  const before = revenue(-24, -12);
  return before > 0 ? revenue(-12) / before - 1 : null;
}

/** The sectors whose growing companies are worth the most per euro of revenue, by the median of what is shown. */
function dearestSectors(w: World, me: Id, n: number): Set<string> {
  const ratios: Record<string, number[]> = {};
  const { rows } = companiesView(
    w, me, { stages: ['early', 'growth'] }, { by: 'name', dir: 'asc' }, 0, Infinity,
  );
  for (const { sectorId, valuation, revenueY } of rows) {
    if (middle(revenueY) > 0) (ratios[sectorId] ??= []).push(middle(valuation) / middle(revenueY));
  }
  const median = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
  return new Set(
    Object.entries(ratios)
      .map(([id, xs]) => ({ id, ratio: median(xs) }))
      .sort((a, b) => b.ratio - a.ratio)
      .slice(0, n)
      .map(({ id }) => id),
  );
}

/**
 * Votes in their own interest: yes to new capital, listings and dividends; yes to
 * a buyer unless the company still grows by more than the premium offered; yes to
 * replacing a CEO who looks below average; no to liquidations and to putting a
 * company up for sale, unless it is shrinking.
 */
function vote(w: World, me: Id, m: MotionView): void {
  const company = companyView(w, me, m.companyId);
  const growth = growthOf(company);
  const inFavour = () => {
    switch (m.kind) {
      case 'acquisition':
        return growth === null ? starsOf(company) < 3.5
          : (Number(m.summary.premiumLow) + Number(m.summary.premiumHigh)) / 2 >= growth;
      case 'replaceCeo':
        return center(ceoStars(company) ?? { low: 1, high: 1 }) < 2.5;
      case 'seekSale':
      case 'liquidation':
        return growth !== null && growth < 0;
      default:
        return true;
    }
  };
  applyCommand(w, { c: 'castVote', motionId: m.id, vote: inFavour() ? 'yes' : 'no' });
}

/**
 * Careful early-stage:
 * - votes on everything (see `vote`);
 * - looks once at each new pre-seed, seed or A round. If the two star ranges look
 *   good from outside, offers a shareholder 1.3 times the price for a little more
 *   than 1% of the company, to see it from within (up to three shareholders);
 * - as a shareholder, in the last ten days of a round of any kind, subscribes if
 *   the stars still look good and the price is not above their own estimate: a part of net worth, at least their pre-emption, within the
 *   spare cash and the limit per company;
 * - holds private shares until someone buys the company, unless short of cash (see `raiseCash`);
 * - once a company is listed, sells within the daily limit as soon as it is
 *   mature or in decline, or its revenue no longer grows by a tenth a year.
 */
export function careful(rules: CarefulRules = CAREFUL): Week {
  const seen = new Set<Id>();
  /** Offers for a first stake already made, by company. */
  const asked: Record<Id, number> = {};
  /** Companies in which they held shares before any listing. */
  const wasPrivate = new Set<Id>();
  let sectors = new Set<string>();

  const buyALook = (w: World, me: Id, r: RoundView, company: CompanyView, worth: Cents) => {
    const shares = Math.ceil(LOOK_STAKE * company.insiderStake * r.sharesOutstanding);
    const pricePerShare = Math.ceil(r.pricePerShare * LOOK_PRICE);
    if (shares * pricePerShare > Math.min(rules.look * worth, spareCash(w, me))) return;
    const n = asked[r.companyId] ?? 0;
    const seller = (company.position?.sellers ?? []).filter((x) => x.shares >= shares)[n];
    if (seller === undefined || n >= 3) return;
    asked[r.companyId] = n + 1;
    applyCommand(w, {
      c: 'offerBuyPrivate', companyId: r.companyId, sellerId: seller.holderId, shares, pricePerShare,
    });
  };

  const subscribe = (w: World, me: Id, r: RoundView, row: PortfolioRow | undefined, worth: Cents, left: Cents) => {
    const company = companyView(w, me, r.companyId);
    const value = middle(company.row!.valuation);
    const seen = starsOf(company);
    if (seen < rules.holderStars) return;
    if (rules.trends !== undefined && !rules.trends.includes(company.growthTrend!)) return;
    const worthPaying = rules.fairPrice * value;
    if (r.pricePerShare * r.sharesOutstanding > worthPaying) return;
    const room = rules.most * worth - (row === undefined ? 0 : middle(row.value));
    const wanted = Math.max(rules.ticket * worth, r.myPreemption, r.minTicket);
    const most = Math.floor(Math.min(room, left, r.targetAmount, spareCash(w, me)));
    // The seat is for whoever takes the largest part: half of the round leads it for sure.
    const lead = Math.ceil(Math.max(0.5, r.seat.minPart) * r.targetAmount);
    const wantsSeat = rules.seats === true && r.seat.offered && lead <= most;
    const amount = Math.min(Math.floor(wantsSeat ? Math.max(wanted, lead) : wanted), most);
    if (amount > 0) applyCommand(w, { c: 'subscribeRound', roundId: r.id, amount, ...(wantsSeat && { wantsSeat }) });
  };

  const isLeft = (companyId: Id) => rules.leaveAlone?.(companyId) === true;

  return (w, me, week) => {
    raiseCash(w, me);
    if (week % 52 === 0) sectors = dearestSectors(w, me, rules.sectors);
    for (const m of decisionsView(w, me).open) if (m.myVote === null && !isLeft(m.companyId)) vote(w, me, m);

    const phases = new Map(sectorsView(w).map(({ id, phase }) => [id, phase]));
    const mine = new Map(portfolioView(w, me).map((row) => [row.companyId, row]));
    const { openRounds, myOffers } = dealsView(w, me);
    const worth = worthOf(w, me);
    const inPrivate = [...mine.values()]
      .reduce((sum, row) => sum + (row.listed ? 0 : middle(row.value)), 0);
    const left = rules.private * worth - inPrivate;
    for (const r of openRounds) {
      if (isLeft(r.companyId)) continue;
      const row = mine.get(r.companyId);
      const isTarget = EARLY_LABELS.includes(r.label) && sectors.has(r.sectorId)
        && (rules.phases === undefined || rules.phases.includes(phases.get(r.sectorId)!));
      if (row !== undefined || (!rules.lookInside && isTarget)) {
        if (r.daysLeft <= 10 && r.myCommitment === 0 && !row?.listed) subscribe(w, me, r, row, worth, left);
        continue;
      }
      if (!isTarget || r.daysLeft <= 10) continue;
      if (seen.has(r.id) && asked[r.companyId] === undefined) continue;
      if (myOffers.some((o) => o.companyId === r.companyId)) continue;
      seen.add(r.id);
      const company = companyView(w, me, r.companyId);
      if (starsOf(company) >= rules.outsiderStars) buyALook(w, me, r, company, worth);
    }

    for (const row of rules.keeps === true ? [] : mine.values()) {
      // Those bought on the market are not a matter for this strategy.
      if (!row.listed) wasPrivate.add(row.companyId);
      if (isLeft(row.companyId)) continue;
      if (!row.listed || !wasPrivate.has(row.companyId)) continue;
      const company = companyView(w, me, row.companyId);
      const growth = growthOf(company);
      const done = row.stage === 'mature' || row.stage === 'decline' || (growth !== null && growth < 0.1);
      const shares = company.position?.sellableToday ?? 0;
      if (done && shares > 0) {
        applyCommand(w, { c: 'tradeListed', companyId: row.companyId, side: 'sell', shares });
      }
    }
  };
}

/**
 * Careful mixed: the careful early-stage strategy with at most half of net worth
 * in private companies and, every four weeks until they are worth the other half,
 * equal parts of the spare cash in the ten listed companies that earn the most for
 * their price, among the mature ones whose revenue is not falling. Keeps those for
 * the dividends, and sells one that goes into decline.
 */
function mixed(): Week {
  const PART = 0.5, COMPANIES = 10;
  const early = careful({ ...CAREFUL, private: PART });
  const bought = new Set<Id>();
  return (w, me, week) => {
    if (week % 4 === 0) {
      const rows = portfolioView(w, me).filter((r) => bought.has(r.companyId));
      for (const { companyId, stage } of rows) {
        const shares = companyView(w, me, companyId).position?.sellableToday ?? 0;
        if (stage !== 'decline' || shares === 0) continue;
        applyCommand(w, { c: 'tradeListed', companyId, side: 'sell', shares });
      }
      const held = rows.reduce((sum, r) => sum + middle(r.value), 0);
      const amount = Math.min(PART * worthOf(w, me) - held, spareCash(w, me));
      // Not worth the trouble of ten small orders.
      if (amount >= 10_000_00) {
        const best = companiesView(
          w, me, { listed: true, stages: ['mature'] }, { by: 'name', dir: 'asc' }, 0, Infinity,
        ).rows
          .map(({ id, valuation }) => {
            const company = companyView(w, me, id);
            const earns = middle(company.profitY!) / middle(valuation);
            return { id, earns, growth: growthOf(company) ?? -1 };
          })
          .filter(({ earns, growth }) => earns > 0 && growth >= 0)
          .sort((a, b) => b.earns - a.earns)
          .slice(0, COMPANIES);
        for (const { id } of best) {
          bought.add(id);
          buyListed(w, me, id, Math.floor(amount / best.length));
        }
      }
    }
    early(w, me, week);
  };
}

/**
 * Who plays: each strategy starts afresh in every game. `outsider` is `careful`
 * without the first stake, on public stars alone; `momentum` is `outsider` who
 * also wants the revenue to be growing, by what everybody is told of it.
 */
/** They trust the stars that everybody sees, and look at nothing else. */
const FROM_OUTSIDE: CarefulRules = { ...CAREFUL, lookInside: false, phases: undefined };

export const STRATEGIES: Record<StrategyName, (seed: number, startCash: Cents) => Week> = {
  idle, index, random, stars, careful: () => careful(), mixed,
  // Whoever cannot judge better than the market does best by paying a little more to be in.
  outsider: () => careful(FROM_OUTSIDE),
  // The same, entering only sectors that are doing well: small companies, held through what comes after.
  sectorReader: () => careful({ ...FROM_OUTSIDE, phases: ['expansion', 'boom'] }),
  contrarian,
  momentum: () => careful({ ...FROM_OUTSIDE, trends: ['boom', 'growing'] }),
};

export interface YearEnd {
  year: number;
  /** Middle of the net worth shown in the header. */
  worth: Cents;
  cash: Cents;
  bankrupt: boolean;
  /** Paid since the start: tells how much of the gains was really cashed in. */
  taxPaid: Cents;
}

export interface GameOptions {
  seed: number;
  start: PlayerSetup['start'];
  /** Their age, and a character of their own in place of the one of the start. */
  who?: Partial<Pick<PlayerSetup, 'age' | 'character'>>;
  years: number;
  /** Changes the world before the player enters it. */
  adjust?: (w: World) => void;
  /** Years the world lives alone before the player enters it. */
  enters?: number;
  /** At the end of this year the game is saved and loaded again. */
  resumeAfter?: number;
  /**
   * Cash given to the player on the first day, on top of the start: for tactics that only
   * somebody already rich can try (owning a mature company costs tens of millions).
   */
  endowment?: Cents;
  /** Told at the end of every day, once the player has acted: `day` counts from 1. For who measures; it changes nothing. */
  watch?: (w: World, me: Id, day: number) => void;
}

/** Whoever is played does not die by themself from now on, as in the first years of an old game: for what is measured not to end with them. */
export const promiseYears = (w: World): void => { w.dynasty!.grace = { until: Number.MAX_SAFE_INTEGER, came: true }; };

/** What is measured is one pair of hands: with the signs of the end they get well, and have the years that an old game promises. Until then nothing is different. Who goes on after a death is for dynasties.ts. */
export function staysPlayed(w: World, me: Id): void {
  const person = w.persons[me]!;
  if (person.ills?.some(({ id }) => id === 'lastStretch') !== true) return;
  const others = person.ills.filter(({ id }) => id !== 'lastStretch');
  setExtra(person, 'ills', others.length > 0 ? others : undefined);
  w.dynasty!.grace = { until: addMonths(w.day, 12 * w.pack.params.estate.grace.years), came: true };
}

/** Plays a whole game in a full-size world and tells how each year ended. */
export function playGame(
  strategy: StrategyName | ((seed: number, startCash: Cents) => Week),
  { seed, start, who, years, adjust = () => {}, enters = 0, resumeAfter, endowment = 0, watch }: GameOptions,
): { world: World; ends: YearEnd[] } {
  let w = createWorld(loadDataPack(rawFittizioIt), { seed });
  adjust(w);
  for (let ago = Math.round(enters * DAYS_PER_YEAR); ago > 0; ago--) advanceDay(w);
  const me = addPlayer(w, { firstName: 'Paola', lastName: 'Attenti', sex: 'f', age: 30, start, ...who });
  if (endowment > 0) transfer(w, WORLD, me, endowment, 'seed');
  const startCash = headerView(w, me).cash;
  const act = (typeof strategy === 'string' ? STRATEGIES[strategy] : strategy)(seed, startCash);
  const ends: YearEnd[] = [];
  let day = 0;
  for (let year = 1; year <= years; year++) {
    for (const last = Math.round(year * DAYS_PER_YEAR); day < last; day++) {
      advanceDay(w);
      staysPlayed(w, me);
      if (day % 7 === 0) act(w, me, day / 7);
      watch?.(w, me, day + 1);
    }
    if (year === resumeAfter) w = deserialize(serialize(w));
    const { cash, gameOver } = headerView(w, me);
    ends.push({ year, worth: Math.round(worthOf(w, me)), cash, bankrupt: gameOver, taxPaid: characterView(w, me)!.taxPaidTotal });
  }
  return { world: w, ends };
}

/** What a way of playing has come to in each of those worlds, and how often a success raised how far the player may go. */
export function playForRaises(
  name: string, rule: StrategyName | ((seed: number, startCash: Cents) => Week), seeds: readonly number[],
  { start = 'medium', years = 20, tally = { n: 0 } }: Partial<Pick<GameOptions, 'start' | 'years'>> & { tally?: Tally } = {},
): { after: Record<number, number[]>; raises: number[] } {
  const looked = [2, 5, 10, 20].filter((year) => year <= years);
  const played = seeds.flatMap((seed) => game(`raises of ${name}, ${start} start, ${years} years, seed ${seed}`, () => {
    const before = tally.n;
    const { world, ends } = playGame(rule, { seed, start, years });
    const times = tally.n - before;
    tally.n = before;
    const problems = checkInvariants(world);
    if (problems.length > 0) throw new Error(problems.join('\n'));
    const cash = world.pack.params.starts[start].cash;
    return { times, worth: looked.map((year) => ends[year - 1]!.worth / cash), raises: world.persons[world.playerId!]!.raises?.n ?? 0 };
  }) ?? []);
  const raises = played.map((one) => one.raises);
  for (const { times } of played) tally.n += times;
  console.log(`${name}, times a success raised their potential in ${years} years:`, raises.join(' '));
  return { after: Object.fromEntries(looked.map((year, i) => [year, played.map(({ worth }) => worth[i]!)])), raises };
}

export function median(xs: readonly number[]): number {
  const sorted = [...xs].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return (sorted[Math.ceil(half) - 1]! + sorted[Math.floor(half)]!) / 2;
}

/** What a way of playing has made of its start. */
export interface Results {
  /** Times the start, by seed, 2, 5, 10 and 20 years on. */
  after: Record<2 | 5 | 10 | 20, number[]>;
  /** Purchases from shareholders, by seed. */
  bought: number[];
  /** Games that ended in bankruptcy. */
  bankrupt: number;
}

/**
 * The first seed of the worlds, with players or left alone: 1 to 30 are those numbers are tuned on, and the plain
 * command plays them. Any other range is asked for by name (`SOAK_FIRST_SEED`), as a final run does: each is good
 * for one, before any result on it is known. Spent: 401 to 430, the final run of layer 1; 501 to 530, that of delivery 2A;
 * 101 to 110, 201 to 220, 301 to 320 and 951 to 980, earlier runs and reviews. Those still kept are in scripts/prove/request.ts.
 */
const FIRST_SEED = Number(process.env.SOAK_FIRST_SEED ?? 1);
export const soakSeeds = (n: number) => Array.from({ length: n }, (_, i) => FIRST_SEED + i);

/** How many times a rule did what its test is about, and asked for it: its games may be played by other processes. */
export interface Tally { n: number; asked?: number }

/** Plays 20 years, unless told otherwise, by the rule in the world of each seed, and prints the results. */
export function playSeeds(
  name: string, rule: StrategyName | ((seed: number, startCash: Cents) => Week), seeds: readonly number[],
  { start = 'medium', years = 20, enters = 0, endowment = 0, tally = { n: 0 } }: Partial<Pick<GameOptions, 'start' | 'years' | 'enters' | 'endowment'>> & { tally?: Tally } = {},
): Results {
  const result: Results = { after: { 2: [], 5: [], 10: [], 20: [] }, bought: [], bankrupt: 0 };
  // A rule known by its name is the same for every test; one made by a test is told apart by the file and the name given there.
  const who = typeof rule === 'string' ? rule : `${now.file()} > "${name}"`;
  for (const seed of seeds) {
    const played = game(`${who}, ${start} start + ${endowment}, ${years} years${enters > 0 ? `, entering after ${enters}` : ''}, seed ${seed}`, () => {
      const before = { n: tally.n, asked: tally.asked ?? 0 };
      const { world, ends } = playGame(rule, { seed, start, years, enters, endowment });
      const problems = checkInvariants(world);
      if (problems.length > 0) throw new Error(problems.join('\n'));
      const times = tally.n - before.n;
      const asked = (tally.asked ?? 0) - before.asked;
      Object.assign(tally, before);
      const cash = world.pack.params.starts[start].cash + endowment;
      return {
        after: ([2, 5, 10, 20] as const).filter((year) => year <= years).map((year) => [year, ends[year - 1]!.worth / cash] as const),
        bankrupt: ends.at(-1)!.bankrupt,
        bought: world.news.filter((n) => n.kind === 'playerTrade' && n.data.side === 'buy').length,
        times,
        asked,
      };
    });
    if (played === undefined) continue;
    for (const [year, x] of played.after) result.after[year].push(x);
    if (played.bankrupt) result.bankrupt += 1;
    result.bought.push(played.bought);
    tally.n += played.times;
    tally.asked = (tally.asked ?? 0) + played.asked;
  }
  for (const [year, xs] of Object.entries(result.after)) {
    if (xs.length === 0) continue;
    console.log(`${name}, times the start after ${year} years:`, xs.map((x) => x.toFixed(2)).join(' '));
  }
  return result;
}
