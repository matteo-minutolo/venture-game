/**
 * Lets a world run on its own, checking its health every month, and measures it.
 *
 *   npx tsx scripts/soak.ts --years 50 --seed 1 --scale 1
 */
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import {
  addMonths, advanceDay, checkInvariants, createWorld, isoFromDay, loadDataPack,
  marketValue, rand, richestPersons, seedRng,
} from '../src/engine';
import { companiesById } from '../src/engine/util';
import type { Cents, Company, Day, Id, NewsKind, World } from '../src/engine';

const DAYS_PER_YEAR = 365.2425;
/** Age at which a new company counts as having survived. */
const SURVIVAL_DAYS = Math.round(5 * DAYS_PER_YEAR);
const DECADE_DAYS = Math.round(10 * DAYS_PER_YEAR);

/**
 * The shadow investors, who exist only in this script: each puts the same sum
 * in some seed rounds picked at random among those closed in the first years.
 */
const SHADOW = { investors: 200, tickets: 30, buyingYears: 20, seed: 20_270_101 };

const COUNTED = [
  'founded', 'bankrupt', 'liquidated', 'acquired', 'ipo', 'roundClosed', 'roundFailed',
] as const satisfies NewsKind[];
type Counts = Record<(typeof COUNTED)[number], number>;

/** A pre-seed or seed round that closed: someone could have bought shares at that price. */
interface SeedRound {
  companyId: Id;
  day: Day;
  price: Cents;
  /** Dividends per share the company had paid before. */
  dividendsBefore: Cents;
}

/** All the shares of a company changing hands. */
interface Sale {
  day: Day;
  price: Cents;
  shares: number;
  /** Dividends per share the company had paid before. */
  dividendsBefore: Cents;
}

/** What the world forgets, written down day by day from outside. */
interface Chronicle {
  startDay: Day;
  counts: Counts;
  seedRounds: SeedRound[];
  /** Rounds not over yet when last looked at. */
  openRounds: Id[];
  /** Per share since the start, by company. */
  dividends: Map<Id, Cents>;
  /** The latest offer for each company, with the shares it had. */
  offers: Map<Id, { price: Cents; shares: number }>;
  /** The first sale of each company: to another, which absorbs it, or to a fund, under which it lives on. */
  sales: Map<Id, Sale>;
  listings: Map<Id, Day>;
  /** Every round, motion and entry of the log up to this id has been read. */
  readUpTo: Id;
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
      readUpTo: w.nextId - 1,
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

/** Writes down what happened today. Only reads the world. */
function observe(w: World, ch: Chronicle): void {
  const itself = (id: Id) => id;
  for (const id of newerThan(w.motionIds, ch.readUpTo, itself)) noteOffer(w, ch, id);

  ch.openRounds.push(...newerThan(w.roundIds, ch.readUpTo, itself));
  ch.openRounds = ch.openRounds.filter((id) => {
    const { status, label, companyId, pricePerShare: price } = w.rounds[id]!;
    if (status === 'open') return true;
    if (status === 'closed' && (label === 'pre-seed' || label === 'seed')) {
      const dividendsBefore = ch.dividends.get(companyId) ?? 0;
      ch.seedRounds.push({ companyId, day: w.day, price, dividendsBefore });
    }
    return false;
  });

  for (const { kind, companyId, data } of newerThan(w.news, ch.readUpTo, (n) => n.id)) {
    const counted = COUNTED.find((k) => k === kind);
    if (counted !== undefined) ch.counts[counted] += 1;
    if (companyId === null) continue;
    const dividendsBefore = ch.dividends.get(companyId) ?? 0;
    if (kind === 'dividend') {
      ch.dividends.set(companyId, dividendsBefore + (data.perShare as Cents));
    } else if (kind === 'ipo') {
      ch.listings.set(companyId, w.day);
    } else if (kind === 'acquired' && !ch.sales.has(companyId)) {
      ch.sales.set(companyId, { day: w.day, ...ch.offers.get(companyId)!, dividendsBefore });
    }
  }
  ch.readUpTo = w.nextId - 1;
}

/** The engine's `advanceDays`, writing down along the way what `stats` needs. */
export function advanceDays(w: World, n: number): void {
  const chronicle = chronicleOf(w);
  for (let i = 0; i < n; i++) {
    advanceDay(w);
    observe(w, chronicle);
  }
}

/** What a sum put in the round has become: 1 means the same sum. */
function multipleOf(w: World, ch: Chronicle, round: SeedRound): number {
  const sale = ch.sales.get(round.companyId);
  const c = w.companies[round.companyId];
  const dividends = (until: Cents) => until - round.dividendsBefore;
  // Whoever buys sells with everyone else at the first sale; rounds after it are of the new owner.
  if (sale !== undefined && sale.day >= round.day) {
    return (sale.price + dividends(sale.dividendsBefore)) / round.price;
  }
  const value = c === undefined ? 0 : marketValue(w, c) / c.sharesOutstanding;
  return (value + dividends(ch.dividends.get(round.companyId) ?? 0)) / round.price;
}

/** The value below which the given part of the numbers lies. */
function quantile(xs: readonly number[], part: number): number {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))] ?? NaN;
}

const mean = (xs: readonly number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;

/** What a ticket in each of the seed rounds of the buying years has become. */
export function seedRoundMultiples(w: World): number[] {
  const ch = chronicleOf(w);
  const last = ch.startDay + SHADOW.buyingYears * DAYS_PER_YEAR;
  return ch.seedRounds.filter((r) => r.day <= last).map((r) => multipleOf(w, ch, r));
}

/** Overall multiple of each shadow investor, who holds some of the tickets. */
function shadowMultiples(tickets: readonly number[]): number[] {
  // A generator of its own: drawing from the world's would change its history.
  const own = { rng: seedRng(SHADOW.seed) } as World;
  return Array.from({ length: SHADOW.investors }, () => {
    const left = [...tickets];
    const held = Array.from({ length: Math.min(SHADOW.tickets, left.length) }, () =>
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
  /** The multiple exceeded by one shadow investor in ten. */
  randomSeedInvestorBestDecileMultiple: number;
  /** The same for single tickets, over every seed round of the buying years. */
  ticket: { rounds: number; mean: number; median: number; best10: number; best1: number; lost: number };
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
  for (const { id, foundedDay, endedDay, fate } of Object.values(w.tombstones)) {
    if (foundedDay <= ch.startDay) continue;
    const offer = fate === 'acquired' ? ch.offers.get(id)! : { price: 0, shares: 0 };
    startups.push({ id, foundedDay, endedDay, value: offer.price * offer.shares });
  }

  const oldEnough = startups.filter((s) => s.foundedDay + SURVIVAL_DAYS <= w.day);
  const survived = oldEnough.filter(({ id, foundedDay, endedDay }) => {
    const test = foundedDay + SURVIVAL_DAYS;
    const soldOrListed = Math.min(ch.sales.get(id)?.day ?? Infinity, ch.listings.get(id) ?? Infinity);
    return endedDay >= test || soldOrListed < test;
  });

  const values = startups.map((s) => s.value).sort((a, b) => b - a);
  const total = values.reduce((sum, v) => sum + v, 0);
  const top = values.slice(0, Math.ceil(values.length / 10)).reduce((sum, v) => sum + v, 0);

  const tickets = seedRoundMultiples(w);
  const multiples = shadowMultiples(tickets);
  return {
    fiveYearSurvivalOfNewCompanies: survived.length / oldEnough.length,
    shareOfStartupValueInTopDecile: top / total,
    minFoundedPerDecade: fewestPerDecade(w, ch, startups.map((s) => s.foundedDay)),
    minEndedPerDecade: fewestPerDecade(w, ch, Object.values(w.tombstones).map((t) => t.endedDay)),
    ipos: ch.counts.ipo,
    acquisitions: ch.counts.acquired,
    richestNetWorth: richestPersons(w, 1)[0]?.netWorth ?? 0,
    randomSeedInvestorMedianMultiple: quantile(multiples, 0.5),
    randomSeedInvestorBestDecileMultiple: quantile(multiples, 0.9),
    ticket: {
      rounds: tickets.length,
      mean: mean(tickets),
      median: quantile(tickets, 0.5),
      best10: quantile(tickets, 0.9),
      best1: quantile(tickets, 0.99),
      lost: tickets.filter((x) => x === 0).length / tickets.length,
    },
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
  const { counts } = chronicleOf(w);
  for (let year = 1; year <= years; year++) {
    const before = { ...counts };
    let seconds = 0;
    for (let month = 0; month < 12; month++) {
      seconds += timed(() => advanceDays(w, addMonths(w.day, 1) - w.day));
      checkHealth(w);
    }
    secondsOf.push(seconds);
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
    },
  });
  const positive = (name: 'years' | 'scale') => {
    const n = Number(values[name]);
    if (!(n > 0)) throw new RangeError(`--${name} must be a positive number, not ${values[name]}`);
    return n;
  };
  const seed = Number(values.seed);
  if (!Number.isInteger(seed)) throw new RangeError(`--seed must be an integer, not ${values.seed}`);
  runSoak(rawFittizioIt, seed, positive('scale'), positive('years'));
}

// Not when imported by the soak test.
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
