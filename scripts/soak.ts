/**
 * Lets a world run on its own, checking its health every month, and measures it.
 *
 *   npx tsx scripts/soak.ts --years 50 --seed 1 --scale 1
 */
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import {
  addMonths, advanceDay, budgetOf, checkInvariants, createWorld, isoFromDay, isYearStart, loadDataPack,
  marketValue, rand, richestPersons, seedRng,
} from '../src/engine';
import { boardBlocs } from '../src/engine/board';
import { fameStars } from '../src/engine/fame';
import { attentionOf } from '../src/engine/roles';
import { EXEC_AREAS } from '../src/engine/pay';
import { balance } from '../src/engine/ledger';
import { PUBLIC } from '../src/engine/types';
import { annualRevenue } from '../src/engine/valuation';
import { companiesById } from '../src/engine/util';
import { companiesOf, stake } from '../src/engine/captable';
import { isHoldingId } from '../src/engine/holdingIds';
import { discountOf, holdingsById, isHolding, levelsUnder, throughValue, topHoldings } from '../src/engine/holdings';
import type { Cents, Company, Day, Id, News, NewsKind, Stage, Tombstone, World } from '../src/engine';

const DAYS_PER_YEAR = 365.2425;
/** Age at which a new company counts as having survived. */
const SURVIVAL_DAYS = Math.round(5 * DAYS_PER_YEAR);
const DECADE_DAYS = Math.round(10 * DAYS_PER_YEAR);

/**
 * The shadow investors, who exist only in this script: each puts the same sum
 * in some seed rounds picked at random among those closed in the first years.
 */
const SHADOW = { investors: 200, tickets: 30, buyingYears: 20, seed: 20_270_101 };
/** Numbers of tickets for which the median investor is also worked out. */
const PORTFOLIO_SIZES = [10, 30, 100, 300] as const;

const COUNTED = [
  'founded', 'bankrupt', 'liquidated', 'acquired', 'ipo', 'roundClosed', 'roundFailed',
] as const satisfies NewsKind[];
type Counts = Record<(typeof COUNTED)[number], number>;

/** What a shareholder run by the game may ask for (R43). */
const HOLDER_ASKS: readonly string[] = ['seekSale', 'liquidation', 'replaceCeo'];

/** Years after which the result of a ticket is written down. */
const HORIZONS = [5, 10, 20] as const;

/** A pre-seed or seed round that closed: someone could have bought shares at that price. */
interface SeedRound {
  companyId: Id;
  day: Day;
  price: Cents;
  /** Multiple of a ticket after each of `HORIZONS`, as far as they have been reached. */
  multiples: number[];
}

/** Money per share going to the shareholders of a company. */
interface Payment {
  day: Day;
  perShare: number;
}

/** What the world forgets, written down day by day from outside. */
interface Chronicle {
  startDay: Day;
  counts: Counts;
  seedRounds: SeedRound[];
  /** Rounds not over yet when last looked at. */
  openRounds: Id[];
  /** By company, oldest first. */
  dividends: Map<Id, Payment[]>;
  /** The latest offer for each company, with the shares it had. */
  offers: Map<Id, { price: Cents; shares: number }>;
  /** Every sale of each company, oldest first: to a fund, under which it lives on, or to another, which absorbs it. */
  sales: Map<Id, Payment[]>;
  listings: Map<Id, Day>;
  /** For each of `HORIZONS`, how many of `seedRounds` have reached it. */
  reached: number[];
  /** Every round, motion and entry of the log up to this id has been read. */
  readUpTo: Id;
  /** Live companies, summed over the days: divided by the days of a year, the company-years lived. */
  companyDays: number;
  /** Changes of CEO for any reason, and those decided by a vote. */
  ceoChanges: number;
  ceoDismissals: number;
  /** Sales, closures and changes of CEO asked for by shareholders run by the game (R43). */
  holderProposals: number;
  /** Rounds closed by each company since the start. */
  closedRounds: Map<Id, number>;
  /** Every company that has ended since the start: the world forgets most of them after some years. */
  ended: Tombstone[];
  decades: Decade[];
  /** The fifty largest companies at the end of each decade. */
  tops: Id[][];
  challenged: number;
  overtaken: number;
  /** Quarrels in holdings until now, and those that go on: since when each has nobody who decides. Not all are in the news. */
  quarrels: number;
  blocked: Map<Id, Day>;
}

/** The economy as it is every ten years from the start, and what happened in those ten years. */
export interface Decade {
  founded: number;
  bankrupt: number;
  liquidated: number;
  acquired: number;
  ipo: number;
  live: number;
  listed: number;
  mature: number;
  /** Of all the companies together: sales of a year, cash, and what they would go for. */
  sales: Cents;
  cash: Cents;
  value: Cents;
  /** Of the private company in the middle, the year's sales; of the listed one, the value and the price of a share. */
  medianPrivateSales: Cents;
  medianListedValue: Cents;
  medianPrice: Cents;
  people: number;
  /** Sales of a year over the size of the markets: of all of them, and of the sectors with the least and the most. */
  soldPart: number;
  leastSold: number;
  mostSold: number;
  /** Sectors whose companies sell less than 3% of their market, and the fewest companies in one. */
  emptySectors: number;
  fewestInSector: number;
  /** Part of all the value that is cash, and that the ten largest have. */
  cashPart: number;
  topTen: number;
  /** Of the fifty largest: those founded before the game, and those that were among the fifty largest fifty years before. */
  topOld: number;
  topKept: number;
  largest: Cents;
  challenged: number;
  overtaken: number;
  /** The largest amount over what a number holds. */
  headroom: number;
  /** What the best early ticket is worth by now, in times what was paid. */
  bestTicket: number;
  /** Of the mature companies, those with all the posts they want; and the fame of the person in the middle. */
  matureFull: number;
  medianFame: number;
  /** Holdings; those listed; groups of two levels or more, and of three or more, among all; and how many times in those years the holders of one came to disagree so much that nobody decided. */
  holdings: number;
  holdingsListed: number;
  deepGroups: number;
  deepestGroups: number;
  quarrels: number;
  /** Of what the large companies are worth, the part that groups have; and of what all companies are worth, the part that the largest group has. */
  groupsOfLarge: number;
  largestGroup: number;
  /** By how much holdings go for less than what is under them: the least, the one in the middle, the most. */
  discount: [number, number, number];
}

const chronicles = new WeakMap<World, Chronicle>();

/** The world's chronicle, begun today if there is none. */
function chronicleOf(w: World): Chronicle {
  let chronicle = chronicles.get(w);
  if (chronicle === undefined) {
    chronicle = {
      startDay: w.day,
      counts: {
        founded: 0, bankrupt: 0, liquidated: 0, acquired: 0, ipo: 0, roundClosed: 0, roundFailed: 0,
      },
      seedRounds: [],
      openRounds: w.roundIds.filter((id) => w.rounds[id]!.status === 'open'),
      dividends: new Map(),
      offers: new Map(),
      sales: new Map(),
      listings: new Map(),
      reached: HORIZONS.map(() => 0),
      readUpTo: w.nextId - 1,
      companyDays: 0,
      ceoChanges: 0,
      ceoDismissals: 0,
      holderProposals: 0,
      closedRounds: new Map(),
      ended: [],
      decades: [],
      tops: [],
      challenged: 0,
      overtaken: 0,
      quarrels: 0,
      blocked: new Map(),
    };
    for (const id of w.motionIds) noteOffer(w, chronicle, id);
    chronicles.set(w, chronicle);
  }
  return chronicle;
}

function noteOffer(w: World, ch: Chronicle, motionId: Id): void {
  const { kind, companyId, payload } = w.motions[motionId]!;
  const company = w.companies[companyId];
  if (kind !== 'acquisition' || company === undefined) return;
  ch.offers.set(companyId, { price: payload.pricePerShare!, shares: company.sharesOutstanding });
}

/** The last elements of an ascending list, from the first with an id above `id`. */
function newerThan<T>(list: readonly T[], id: Id, idOf: (item: T) => Id): T[] {
  let from = list.length;
  while (from > 0 && idOf(list[from - 1]!) > id) from--;
  return list.slice(from);
}

/** The entries of the log written since, but for those that take no id of the world and may stand anywhere among the others. */
function newsSince(w: World, id: Id): News[] {
  let from = w.news.length;
  while (from > 0 && (w.news[from - 1]!.id < 0 || w.news[from - 1]!.id > id)) from--;
  return w.news.slice(from).filter((n) => n.id > id);
}

function notePayment(payments: Map<Id, Payment[]>, companyId: Id, payment: Payment): void {
  const earlier = payments.get(companyId);
  if (earlier === undefined) payments.set(companyId, [payment]);
  else earlier.push(payment);
}

/** Writes down what happened today. Only reads the world. */
function observe(w: World, ch: Chronicle): void {
  const itself = (id: Id) => id;
  for (const id of newerThan(w.motionIds, ch.readUpTo, itself)) {
    noteOffer(w, ch, id);
    const { kind, proposerId } = w.motions[id]!;
    if (proposerId !== null && proposerId !== w.playerId && HOLDER_ASKS.includes(kind)) ch.holderProposals += 1;
  }
  ch.companyDays += w.companyIds.length;
  for (const { id, holding: { blockedSince } } of holdingsById(w)) {
    if (blockedSince === null) ch.blocked.delete(id);
    else if (ch.blocked.get(id) !== blockedSince) {
      ch.blocked.set(id, blockedSince);
      ch.quarrels += 1;
    }
  }

  ch.openRounds.push(...newerThan(w.roundIds, ch.readUpTo, itself));
  ch.openRounds = ch.openRounds.filter((id) => {
    const { status, label, companyId, pricePerShare: price } = w.rounds[id]!;
    if (status === 'open') return true;
    if (status === 'closed') ch.closedRounds.set(companyId, (ch.closedRounds.get(companyId) ?? 0) + 1);
    if (status === 'closed' && (label === 'pre-seed' || label === 'seed')) {
      ch.seedRounds.push({ companyId, day: w.day, price, multiples: [] });
    }
    return false;
  });

  for (const { kind, companyId, data } of newsSince(w, ch.readUpTo)) {
    const counted = COUNTED.find((k) => k === kind);
    if (counted !== undefined) ch.counts[counted] += 1;
    if (kind === 'challenged' || kind === 'overtaken') ch[kind] += 1;
    if (kind === 'ceoChanged') {
      ch.ceoChanges += 1;
      if (data.how === 'dismissed') ch.ceoDismissals += 1;
    }
    if (companyId === null) continue;
    // One sold to a fund lives on.
    const tombstone = w.tombstones[companyId];
    if (tombstone !== undefined && kind === tombstone.fate && !isHoldingId(companyId)) ch.ended.push(tombstone);
    if (kind === 'dividend') {
      notePayment(ch.dividends, companyId, { day: w.day, perShare: data.perShare as Cents });
    } else if (kind === 'ipo') {
      ch.listings.set(companyId, w.day);
    } else if (kind === 'acquired' && !isHoldingId(companyId)) {
      // What was paid for a holding is nobody's ticket: rounds are of the companies that work.
      notePayment(ch.sales, companyId, { day: w.day, perShare: ch.offers.get(companyId)!.price });
    }
  }

  HORIZONS.forEach((years, i) => {
    // Rounds come in order of day, so those due today follow those already done.
    for (let next = ch.reached[i]!; next < ch.seedRounds.length; next++) {
      const round = ch.seedRounds[next]!;
      if (w.day < round.day + Math.round(years * DAYS_PER_YEAR)) break;
      round.multiples.push(multipleOf(w, ch, round));
      ch.reached[i] = next + 1;
    }
  });
  ch.readUpTo = w.nextId - 1;
  if (w.day - ch.startDay >= (ch.decades.length + 1) * DECADE_DAYS) ch.decades.push(decadeOf(w, ch));
}

/** What the groups of the world have, those of a player included. */
function groupsOf(w: World, value: number): Pick<Decade, 'holdings' | 'holdingsListed' | 'deepGroups' | 'deepestGroups' | 'groupsOfLarge' | 'largestGroup' | 'discount'> {
  const holdings = holdingsById(w), tops = topHoldings(w), least = w.pack.params.holding.sizes[1];
  const isLarge = (c: Company) => marketValue(w, c) >= least;
  const large = companiesById(w).filter(isLarge).reduce((sum, c) => sum + marketValue(w, c), 0);
  const ofLarge = holdings.reduce((sum, { id }) => sum + companiesOf(w, id).map((one) => w.companies[one]!).filter((c) => !isHolding(c) && isLarge(c)).reduce((all, c) => all + stake(w, c.id, id) * marketValue(w, c), 0), 0);
  const discounts = holdings.map((c) => discountOf(w, c));
  return {
    holdings: holdings.length,
    holdingsListed: holdings.filter(({ listed }) => listed).length,
    deepGroups: tops.length === 0 ? 0 : tops.filter(({ id }) => levelsUnder(w, id) > 1).length / tops.length,
    deepestGroups: tops.length === 0 ? 0 : tops.filter(({ id }) => levelsUnder(w, id) > 2).length / tops.length,
    groupsOfLarge: large === 0 ? 0 : ofLarge / large,
    largestGroup: Math.max(0, ...tops.map(({ id }) => throughValue(w, id, (c) => marketValue(w, c)))) / value,
    discount: discounts.length === 0 ? [0, 0, 0] : [Math.min(...discounts), quantile(discounts, 0.5), Math.max(...discounts)],
  };
}

function decadeOf(w: World, ch: Chronicle): Decade {
  const companies = companiesById(w);
  const listed = companies.filter((c) => c.listed);
  const during = (kind: keyof Counts) => ch.counts[kind] - ch.decades.reduce((sum, d) => sum + (d as Partial<Counts>)[kind]!, 0);
  const total = (of: (c: Company) => number) => companies.reduce((sum, c) => sum + of(c), 0);
  const { bySector, headroom } = budgetOf(w);
  const team = teamStats(w, ch);
  const sold = Object.values(bySector);
  const markets = Object.values(w.markets).reduce((sum, { size }) => sum + size, 0);
  const largest = [...companies].sort((a, b) => marketValue(w, b) - marketValue(w, a) || a.id - b.id);
  const top = largest.slice(0, 50).map((c) => c.id);
  const before = ch.tops[ch.tops.length - 5];
  ch.tops.push(top);
  const value = total((c) => marketValue(w, c));
  const since = (kind: 'challenged' | 'overtaken') => ch[kind] - ch.decades.reduce((sum, d) => sum + d[kind], 0);
  return {
    founded: during('founded'),
    bankrupt: during('bankrupt'),
    liquidated: during('liquidated'),
    acquired: during('acquired'),
    ipo: during('ipo'),
    live: companies.length,
    listed: listed.length,
    mature: companies.filter((c) => c.stage === 'mature').length,
    sales: total(annualRevenue),
    cash: total((c) => balance(w, c.id)),
    value,
    medianPrivateSales: quantile(companies.filter((c) => !c.listed).map(annualRevenue), 0.5),
    medianListedValue: quantile(listed.map((c) => marketValue(w, c)), 0.5),
    medianPrice: quantile(listed.map((c) => c.price!), 0.5),
    people: Object.values(w.persons).filter((p) => p.deathDay === null).length,
    soldPart: total(annualRevenue) / markets,
    leastSold: Math.min(...sold),
    mostSold: Math.max(...sold),
    emptySectors: sold.filter((part) => part < 0.03).length,
    fewestInSector: Math.min(...w.pack.sectors.map(({ id }) => companies.filter((c) => c.sectorId === id).length)),
    cashPart: total((c) => balance(w, c.id)) / value,
    topTen: largest.slice(0, 10).reduce((sum, c) => sum + marketValue(w, c), 0) / value,
    topOld: top.filter((id) => w.companies[id]!.foundedDay < w.startDay).length,
    topKept: before === undefined ? 50 : top.filter((id) => before.includes(id)).length,
    largest: largest[0] === undefined ? 0 : marketValue(w, largest[0]),
    challenged: since('challenged'),
    overtaken: since('overtaken'),
    headroom,
    bestTicket: Math.max(0, ...buyableRounds(ch).map((r) => multipleOf(w, ch, r))),
    matureFull: team.fullTeamShare.mature ?? 1,
    medianFame: team.fame.median,
    ...groupsOf(w, value),
    quarrels: ch.quarrels - ch.decades.reduce((sum, d) => sum + d.quarrels, 0),
  };
}

/** Shares are split on 1 January (see `splitDearShares`): what was written down for each of them is brought up to those of today. */
function noteSplits(w: World, ch: Chronicle, before: Map<Id, number>): void {
  for (const [id, shares] of before) {
    const c = w.companies[id];
    const ratio = c === undefined || !c.listed ? 1 : c.sharesOutstanding / shares;
    // Nothing else makes ten shares or more of one in a day.
    if (ratio < 10) continue;
    for (const round of ch.seedRounds) if (round.companyId === id) round.price /= ratio;
    for (const payments of [ch.dividends, ch.sales]) for (const payment of payments.get(id) ?? []) payment.perShare /= ratio;
  }
}

/** The engine's `advanceDays`, writing down along the way what `stats` needs. */
export function advanceDays(w: World, n: number): void {
  const chronicle = chronicleOf(w);
  for (let i = 0; i < n; i++) {
    const before = isYearStart(w.day + 1) ? new Map(w.companyIds.map((id) => [id, w.companies[id]!.sharesOutstanding])) : null;
    advanceDay(w);
    if (before !== null) noteSplits(w, chronicle, before);
    observe(w, chronicle);
  }
}

/**
 * What a share bought in the round has paid until today: dividends, then the
 * price of the first sale of the company or, without one, what it is worth now
 * (0 if the company is dead).
 */
function paymentsOf(w: World, ch: Chronicle, round: SeedRound): Payment[] {
  // Whoever buys sells with everyone else; earlier sales were of someone else's shares.
  const sale = ch.sales.get(round.companyId)?.find((s) => s.day >= round.day);
  const c = w.companies[round.companyId];
  const worth = c === undefined ? 0 : marketValue(w, c) / c.sharesOutstanding;
  const last = sale ?? { day: w.day, perShare: worth };
  const dividends = (ch.dividends.get(round.companyId) ?? [])
    // Those of the day of the round were paid before it closed.
    .filter(({ day }) => day > round.day && day <= last.day);
  return [...dividends, last];
}

/** What a sum put in the round has become: 1 means the same sum. */
function multipleOf(w: World, ch: Chronicle, round: SeedRound): number {
  return paymentsOf(w, ch, round).reduce((sum, p) => sum + p.perShare, 0) / round.price;
}

/**
 * Money-weighted yearly return (internal rate of return) of the same sum put in
 * each of the rounds: the rate at which everything paid back, discounted from
 * its own day, is worth what was put in, discounted from its own. -1 if nothing
 * came back.
 */
function annualisedReturn(w: World, ch: Chronicle, rounds: readonly SeedRound[]): number {
  const flows = rounds.flatMap((round) => [
    { day: round.day, amount: -1 },
    ...paymentsOf(w, ch, round).map(({ day, perShare }) => ({ day, amount: perShare / round.price })),
  ]);
  if (!flows.some((f) => f.amount > 0)) return -1;
  const presentValue = (rate: number) => flows.reduce(
    (sum, { day, amount }) => sum + amount / (1 + rate) ** ((day - ch.startDay) / DAYS_PER_YEAR), 0);
  let [low, high] = [-0.99, 10];
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (presentValue(middle) > 0) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** The value below which the given part of the numbers lies. */
function quantile(xs: readonly number[], part: number): number {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))] ?? NaN;
}

/** NaN if there are none. */
const mean = (xs: readonly number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;

/** The seed rounds closed in the years in which the shadow investors buy. */
function buyableRounds(ch: Chronicle): SeedRound[] {
  const last = ch.startDay + SHADOW.buyingYears * DAYS_PER_YEAR;
  return ch.seedRounds.filter((r) => r.day <= last);
}

/** What a ticket in each of the seed rounds of the buying years has become. */
export function seedRoundMultiples(w: World): number[] {
  const ch = chronicleOf(w);
  return buyableRounds(ch).map((r) => multipleOf(w, ch, r));
}

/** Overall multiple of each shadow investor, who holds that many of the tickets. */
function shadowMultiples(tickets: readonly number[], size: number): number[] {
  // A generator of its own: drawing from the world's would change its history.
  const own = { rng: seedRng(SHADOW.seed) } as World;
  return Array.from({ length: SHADOW.investors }, () => {
    const left = [...tickets];
    const held = Array.from({ length: Math.min(size, left.length) }, () =>
      left.splice(Math.floor(rand(own) * left.length), 1)[0]!);
    return mean(held);
  });
}

/** Fewest of the days that fall in any decade since the start; a last bit counts with the one before. */
function fewestPerDecade(w: World, ch: Chronicle, days: readonly Day[]): number {
  const decades = Math.max(1, Math.round((w.day - ch.startDay) / DECADE_DAYS));
  const perDecade = Array.from({ length: decades }, () => 0);
  for (const day of days) {
    if (day <= ch.startDay) continue;
    perDecade[Math.min(decades - 1, Math.floor((day - ch.startDay) / DECADE_DAYS))]! += 1;
  }
  return Math.min(...perDecade);
}

export interface Stats {
  /**
   * Of the companies founded during the run at least 5 years before its end,
   * the part still alive 5 years later; one sold or listed by then has survived.
   */
  fiveYearSurvivalOfNewCompanies: number;
  /**
   * Of the companies founded during the run, how much of their total value the
   * most valuable 10% have. Worth: market value if alive, the price paid if
   * absorbed by another company, 0 if bankrupt or liquidated.
   */
  shareOfStartupValueInTopDecile: number;
  /** Companies founded in the decade with the fewest. */
  minFoundedPerDecade: number;
  /** Companies gone, for any reason, in the decade with the fewest. */
  minEndedPerDecade: number;
  ipos: number;
  acquisitions: number;
  /** Of the richest living person. */
  richestNetWorth: Cents;
  /**
   * What the shadow investors make of their money, everything included: price of
   * the first sale, market value of what is left at the end, 0 for the dead, and
   * the dividends in between (untaxed, not reinvested).
   */
  randomSeedInvestorMedianMultiple: number;
  /** The same for shadow investors who look at each ticket 10 and 20 years after buying it, over the rounds of the whole run that old. */
  randomSeedInvestorMedianAt10Years: number;
  randomSeedInvestorMedianAt20Years: number;
  /** The best single ticket, and how many have returned that many times the money. */
  tail: { best: number; above50: number; above100: number; above500: number };
  /** The multiple exceeded by one shadow investor in ten. */
  randomSeedInvestorBestDecileMultiple: number;
  /** The same for single tickets, over every seed round of the buying years. */
  ticket: { rounds: number; mean: number; median: number; best10: number; best1: number; lost: number };
  /** Median multiple at the end of shadow investors with other numbers of tickets. */
  medianMultipleByTickets: Record<(typeof PORTFOLIO_SIZES)[number], number>;
  /**
   * Buying everything: the same sum in every pre-seed and seed round. Mean multiple
   * 5, 10 and 20 years after each round, over the rounds of the whole run that
   * old; valued as above, with what has been paid and what is left on that day.
   */
  meanSeedTicketMultipleAt5Years: number;
  meanSeedTicketMultipleAt10Years: number;
  meanSeedTicketMultipleAt20Years: number;
  /**
   * Money-weighted yearly return, up to the end, of buying every round of the
   * buying years (their mean multiple at the end is `ticket.mean`).
   */
  buyEverythingAnnualisedReturn: number;
  /** The same for every round of the whole run, the latest ones included. */
  buyEverythingAlwaysAnnualisedReturn: number;
  /** Teams, boards and fame, as they are at the end; the rates over the whole run. */
  team: TeamStats;
  decades: Decade[];
}

export interface TeamStats {
  /** Companies with all the posts their stage wants; stages that want none are absent. */
  fullTeamShare: Partial<Record<Stage, number>>;
  /** Changes of CEO for any reason, over the whole run. */
  ceoChangesPerCompanyYear: number;
  /** Those of them decided by a vote, of the board or of the shareholders. */
  ceoDismissalsPerCompanyYear: number;
  /** Of live companies beyond the idea stage, those with a board somebody sits on. */
  boardShare: number;
  /** Shares of the boards by number of seats, summing to 1. */
  boardSizes: Record<3 | 4 | 5 | 6 | 7, number>;
  /** Of private companies with at least 3 closed rounds, those where seats held in the right of holders who are not founders are the majority. */
  investorMajorityShare: number;
  /**
   * Fame of the living, 0..1; and of those who lead a company (`leadersP90`): most people never
   * led anything, so the ninetieth of a hundred among everybody is still somebody unknown.
   */
  fame: { median: number; p90: number; shareAbove4Stars: number; leadersP90: number };
  /** How many of the living are shown with at least 4, 4 and a half, 5 stars of fame. */
  famous: { from4: number; from4half: number; five: number };
  /** Quality of the companies 15 years old or more, and the part of all companies within 0.05 of an end of the scale. */
  quality: { oldMedian: number; oldP90: number; atEnds: number };
  maxAttentionOfWorldPeople: number;
  /** seekSale, liquidation, replaceCeo opened by holders run by the game (R43). */
  holderProposalsPerCompanyYear: number;
  /** Of the boards somebody sits on, those without a Chair. */
  chairlessShare: number;
  /**
   * Companies where one holder (never the public) has more than half of the shares: how many,
   * the part of them where that holder's own seats are not the majority of the board today, and
   * the part where they would not be even with every seat that is nobody's by right (those the
   * shareholders name and remove by simple majority) given to people of theirs (R77).
   */
  majorityOwners: { companies: number; withoutMajorityNow: number; withoutMajorityEver: number };
}

/** Teams, boards and fame of the world as it is, and the rates of what happened since the chronicle began. */
function teamStats(w: World, ch: Chronicle): TeamStats {
  const posts = w.pack.params.team.postsByStage;
  const full: Partial<Record<Stage, [number, number]>> = {};
  const sizes = { 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  let [beyondIdea, withBoard, chairless, manyRounds, investorLed] = [0, 0, 0, 0, 0];
  const owners = { companies: 0, withoutMajorityNow: 0, withoutMajorityEver: 0 };
  for (const c of companiesById(w)) {
    if (posts[c.stage] > 0) {
      const filled = EXEC_AREAS.filter((area) => c.execs[area] !== null).length;
      const [yes, all] = full[c.stage] ?? [0, 0];
      full[c.stage] = [yes + (filled >= posts[c.stage] ? 1 : 0), all + 1];
    }
    const seated = c.board !== null && c.board.seats.length > 0;
    if (c.stage !== 'idea') {
      beyondIdea += 1;
      if (seated) withBoard += 1;
    }
    if (seated) {
      sizes[c.board!.size as 3 | 4 | 5 | 6 | 7] += 1;
      if (c.board!.chairId === null) chairless += 1;
    }
    if (!c.listed && (ch.closedRounds.get(c.id) ?? 0) >= 3) {
      manyRounds += 1;
      if (boardBlocs(w, c).majority === 'investors') investorLed += 1;
    }
    if (c.board === null) continue;
    for (const key in c.shares) {
      const holderId = Number(key);
      if (holderId === PUBLIC || c.shares[holderId]! * 2 <= c.sharesOutstanding) continue;
      const { size, seats } = c.board;
      const own = seats.filter((seat) => seat.holderId === holderId || seat.personId === holderId).length;
      const others = seats.filter((seat) => seat.holderId !== null && seat.holderId !== holderId && seat.personId !== holderId).length;
      owners.companies += 1;
      if (own * 2 <= size) owners.withoutMajorityNow += 1;
      if ((size - others) * 2 <= size) owners.withoutMajorityEver += 1;
    }
  }
  const boards = Object.values(sizes).reduce((sum, n) => sum + n, 0);
  const fames = Object.values(w.persons).filter((p) => p.deathDay === null).map((p) => p.repIndustry);
  const leaders = companiesById(w).map((c) => w.persons[c.ceoId]?.repIndustry).filter((fame) => fame !== undefined);
  const shown = (stars: number) => fames.filter((fame) => fameStars(fame) >= stars).length;
  const old = companiesById(w).filter((c) => w.day - c.foundedDay > 15 * DAYS_PER_YEAR).map((c) => c.quality);
  const companyYears = ch.companyDays / DAYS_PER_YEAR;
  let attention = 0;
  for (const key in w.roles) {
    const id = Number(key);
    if (id !== w.playerId) attention = Math.max(attention, attentionOf(w, id));
  }
  return {
    fullTeamShare: Object.fromEntries(Object.entries(full).map(([stage, [yes, all]]) => [stage, yes / all])),
    ceoChangesPerCompanyYear: ch.ceoChanges / companyYears,
    ceoDismissalsPerCompanyYear: ch.ceoDismissals / companyYears,
    boardShare: withBoard / beyondIdea,
    boardSizes: Object.fromEntries(Object.entries(sizes).map(([size, n]) => [size, n / boards])) as TeamStats['boardSizes'],
    investorMajorityShare: investorLed / manyRounds,
    fame: {
      median: quantile(fames, 0.5),
      p90: quantile(fames, 0.9),
      shareAbove4Stars: fames.filter((fame) => fameStars(fame) >= 4).length / fames.length,
      leadersP90: quantile(leaders, 0.9),
    },
    famous: { from4: shown(4), from4half: shown(4.5), five: shown(5) },
    quality: {
      oldMedian: quantile(old, 0.5),
      oldP90: quantile(old, 0.9),
      atEnds: companiesById(w).filter(({ quality }) => quality > 0.95 || quality < 0.05).length / w.companyIds.length,
    },
    maxAttentionOfWorldPeople: attention,
    holderProposalsPerCompanyYear: ch.holderProposals / companyYears,
    chairlessShare: chairless / boards,
    majorityOwners: {
      companies: owners.companies,
      withoutMajorityNow: owners.withoutMajorityNow / owners.companies,
      withoutMajorityEver: owners.withoutMajorityEver / owners.companies,
    },
  };
}

/** Measures a world that has been moved only by the `advanceDays` of this script. */
export function stats(w: World): Stats {
  const ch = chronicleOf(w);
  const startups: { id: Id; foundedDay: Day; endedDay: Day; value: Cents }[] = [];
  for (const c of companiesById(w)) {
    if (c.foundedDay <= ch.startDay) continue;
    startups.push({
      id: c.id, foundedDay: c.foundedDay, endedDay: Infinity, value: marketValue(w, c),
    });
  }
  for (const { id, foundedDay, endedDay, fate } of ch.ended) {
    if (foundedDay <= ch.startDay) continue;
    const offer = fate === 'acquired' ? ch.offers.get(id)! : { price: 0, shares: 0 };
    startups.push({ id, foundedDay, endedDay, value: offer.price * offer.shares });
  }

  const oldEnough = startups.filter((s) => s.foundedDay + SURVIVAL_DAYS <= w.day);
  const survived = oldEnough.filter(({ id, foundedDay, endedDay }) => {
    const test = foundedDay + SURVIVAL_DAYS;
    const soldOrListed = Math.min(ch.sales.get(id)?.[0]?.day ?? Infinity, ch.listings.get(id) ?? Infinity);
    return endedDay >= test || soldOrListed < test;
  });

  const values = startups.map((s) => s.value).sort((a, b) => b - a);
  const total = values.reduce((sum, v) => sum + v, 0);
  const top = values.slice(0, Math.ceil(values.length / 10)).reduce((sum, v) => sum + v, 0);

  const tickets = seedRoundMultiples(w);
  const multiples = shadowMultiples(tickets, SHADOW.tickets);
  const medianWith = (size: number) => quantile(shadowMultiples(tickets, size), 0.5);
  const [after5, after10, after20] = HORIZONS.map((_, i) =>
    mean(ch.seedRounds.slice(0, ch.reached[i]).map((r) => r.multiples[i]!)));
  const medianAt = (i: number) =>
    quantile(shadowMultiples(ch.seedRounds.slice(0, ch.reached[i]).map((r) => r.multiples[i]!), SHADOW.tickets), 0.5);
  const above = (x: number) => tickets.filter((t) => t >= x).length;
  return {
    fiveYearSurvivalOfNewCompanies: survived.length / oldEnough.length,
    shareOfStartupValueInTopDecile: top / total,
    minFoundedPerDecade: fewestPerDecade(w, ch, startups.map((s) => s.foundedDay)),
    minEndedPerDecade: fewestPerDecade(w, ch, ch.ended.map((t) => t.endedDay)),
    ipos: ch.counts.ipo,
    acquisitions: ch.counts.acquired,
    richestNetWorth: richestPersons(w, 1)[0]?.netWorth ?? 0,
    randomSeedInvestorMedianMultiple: quantile(multiples, 0.5),
    randomSeedInvestorMedianAt10Years: medianAt(1),
    randomSeedInvestorMedianAt20Years: medianAt(2),
    tail: { best: Math.max(0, ...tickets), above50: above(50), above100: above(100), above500: above(500) },
    randomSeedInvestorBestDecileMultiple: quantile(multiples, 0.9),
    ticket: {
      rounds: tickets.length,
      mean: mean(tickets),
      median: quantile(tickets, 0.5),
      best10: quantile(tickets, 0.9),
      best1: quantile(tickets, 0.99),
      lost: tickets.filter((x) => x === 0).length / tickets.length,
    },
    medianMultipleByTickets: Object.fromEntries(
      PORTFOLIO_SIZES.map((size) => [size, medianWith(size)]),
    ) as Stats['medianMultipleByTickets'],
    meanSeedTicketMultipleAt5Years: after5!,
    meanSeedTicketMultipleAt10Years: after10!,
    meanSeedTicketMultipleAt20Years: after20!,
    buyEverythingAnnualisedReturn: annualisedReturn(w, ch, buyableRounds(ch)),
    buyEverythingAlwaysAnnualisedReturn: annualisedReturn(w, ch, ch.seedRounds),
    team: teamStats(w, ch),
    decades: ch.decades,
  };
}

const COLUMNS = [
  'date', 'secs', 'live', 'founded', 'bankrupt', 'acquired', 'IPOs', 'rounds', 'failed', 'listed',
  'id/se/ea/gr/ma/de', 'holders', 'alive', 'richest M€',
];

function printRow(cells: readonly (string | number)[]): void {
  console.log(
    cells.map((cell, i) => String(cell).padStart(Math.max(8, COLUMNS[i]!.length))).join(' '),
  );
}

function stagesOf(companies: readonly Company[]): string {
  const stages = ['idea', 'seed', 'early', 'growth', 'mature', 'decline'] as const;
  return stages.map((s) => companies.filter((c) => c.stage === s).length).join('/');
}

function checkHealth(w: World): void {
  const problems = checkInvariants(w);
  if (problems.length === 0) return;
  console.error(`Unhealthy world on ${isoFromDay(w.day)}:\n${problems.slice(0, 20).join('\n')}`);
  process.exit(1);
}

/** Seconds taken by `run`. */
function timed(run: () => void): number {
  const start = performance.now();
  run();
  return (performance.now() - start) / 1000;
}

/** Runs a world for some years, printing a line for each and its statistics at the end. */
export function runSoak(raw: unknown, seed: number, scale: number, years: number): World {
  let w!: World;
  const creation = timed(() => {
    w = createWorld(loadDataPack(raw), { seed, scale });
  });
  checkHealth(w);
  console.log(`seed ${seed}, scale ${scale}: world created in ${creation.toFixed(2)} s`);
  printRow(COLUMNS);

  const secondsOf: number[] = [];
  const best: string[] = [];
  const { counts } = chronicleOf(w);
  for (let year = 1; year <= years; year++) {
    const before = { ...counts };
    let seconds = 0;
    for (let month = 0; month < 12; month++) {
      seconds += timed(() => advanceDays(w, addMonths(w.day, 1) - w.day));
      checkHealth(w);
    }
    secondsOf.push(seconds);
    // The giants are judged by the best ticket of the first 20 years as it stands after 20 and after 30.
    if (year === 20 || year === 30) best.push(`best ticket after ${year} years: ${Math.max(0, ...seedRoundMultiples(w)).toFixed(0)}`);
    const companies = companiesById(w);
    const holdings = companies.reduce((sum, c) => sum + Object.keys(c.shares).length, 0);
    const during = (kind: keyof Counts) => counts[kind] - before[kind];
    printRow([
      isoFromDay(w.day), seconds.toFixed(2), companies.length, during('founded'),
      during('bankrupt') + during('liquidated'), during('acquired'), during('ipo'),
      during('roundClosed'), during('roundFailed'), companies.filter((c) => c.listed).length,
      stagesOf(companies), (holdings / companies.length).toFixed(1),
      Object.values(w.persons).filter((p) => p.deathDay === null).length,
      ((richestPersons(w, 1)[0]?.netWorth ?? 0) / 100_000_000).toFixed(0),
    ]);
  }

  console.log(JSON.stringify(stats(w), null, 2));
  for (const line of best) console.log(line);
  for (let from = 0; from < years; from += 10) {
    const decade = secondsOf.slice(from, from + 10);
    const [average, slowest] = [mean(decade), Math.max(...decade)].map((s) => s.toFixed(2));
    console.log(`years ${from + 1}-${from + decade.length}: ${average} s/year, at most ${slowest}`);
  }
  return w;
}

function main(): void {
  const { values } = parseArgs({
    options: {
      years: { type: 'string', default: '10' },
      seed: { type: 'string', default: '1' },
      scale: { type: 'string', default: '1' },
      /** A parameter to try without touching the files, by its path in params.json: `--set team.board.poorCeoStars=2`. */
      set: { type: 'string', multiple: true, default: [] },
    },
  });
  const positive = (name: 'years' | 'scale') => {
    const n = Number(values[name]);
    if (!(n > 0)) throw new RangeError(`--${name} must be a positive number, not ${values[name]}`);
    return n;
  };
  const seed = Number(values.seed);
  if (!Number.isInteger(seed)) throw new RangeError(`--seed must be an integer, not ${values.seed}`);
  for (const setting of values.set) {
    const [path, value] = setting.split('=') as [string, string];
    const keys = path.split('.');
    const last = keys.pop()!;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a path given by hand
    const parent = keys.reduce((o: any, key) => o?.[key], rawFittizioIt.params as any);
    if (parent?.[last] === undefined) throw new Error(`no parameter ${path}`);
    parent[last] = JSON.parse(value);
  }
  runSoak(rawFittizioIt, seed, positive('scale'), positive('years'));
}

// Not when imported by the soak test.
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
