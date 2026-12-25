/**
 * What others make of a company the player has founded, while it is an idea or a seed: what they would pay for it, how
 * many ask for its shares in a year, and why nobody does. It takes the place of the floor under the value of a young
 * company, which is far above what an idea is founded with. One measure for all: shares sold, new capital, what is shown.
 * It counts the money still in the till for what it is, and what has been spent for more or less, by the idea as others
 * see it, by who founded it and by the moment of the sector; with its sales it becomes the value of any other company.
 * Of how good the idea really is nobody can learn from it more than an opinion told by halves of a star.
 * Nothing here takes a number from the generator of the world. Companies nobody founded are never touched.
 */
import { abilityOf, averageAbility } from './abilities';
import { addMonths, dayFromIso, ymd } from './calendar';
import type { FounderParams } from './datapack';
import { fameOf } from './fame';
import { foundedOf } from './founded';
import { balance } from './ledger';
import { hash01 } from './rng';
import type { Cents, Company, Id, InvestorProfile, World } from './types';
import { mulDiv } from './util';
import { annualRevenue, trueValuation } from './valuation';

type IdeaParams = FounderParams['idea'];

/** Keep what is drawn here apart from the other draws of the game: the opinion of an idea, how many ask, who, what each offers. */
const OPINION_DRAW = 29, COUNT_DRAW = 30, WHO_DRAW = 31, OFFER_DRAW = 32;
const AVERAGE_STARS = 3;

const halves = (stars: number) => Math.round(2 * stars) / 2;

/** The figure of the table at so many stars, 1 to 5, in between two of its five in proportion. */
function atStars(table: IdeaParams['worth'], stars: number): number {
  const at = Math.min(4, Math.max(0, stars - 1));
  const from = Math.min(3, Math.floor(at));
  return table[from]! + (at - from) * (table[from + 1]! - table[from]!);
}

/** The numbers by which the company is judged for its idea; null if it is worth what any other would be. */
function rulesFor(w: World, c: Company): IdeaParams | null {
  const rules = w.pack.params.founder;
  if (rules === undefined || foundedOf(w, c.id) === null || c.listed) return null;
  return isYoung(c) ? rules.idea : null;
}

const isYoung = (c: Company) => c.stage === 'idea' || c.stage === 'seed';

/**
 * How many companies the player founded in the years before this one without making them grow: those still young, sold or
 * not, and those that are no more. Who founds one idea after another to sell them is believed less each time.
 */
function leftSmall(w: World, c: Company, years: number): number {
  const since = addMonths(c.foundedDay, -12 * years);
  return Object.values(w.player?.founded ?? {}).filter(({ id, day }) => {
    const other = w.companies[id];
    return id < c.id && day >= since && (other === undefined || isYoung(other));
  }).length;
}

/** What speaks for the company and against it, in stars above and below the middle. */
function appeal(w: World, c: Company, rules: IdeaParams): { idea: number; founder: number; moment: number } {
  // One opinion for all that is founded in the same years, as the luck of the idea is: trying again does not change it.
  const period = Math.floor(ymd(c.foundedDay).y / w.pack.params.founder!.quality.luckYears);
  const error = rules.opinionError * (2 * hash01(w.seed, OPINION_DRAW, period) - 1);
  const founder = w.playerId!;
  const can = (abilityOf(w, founder, 'lead').now + abilityOf(w, founder, 'product').now) / 2;
  return {
    idea: halves(1 + 4 * c.quality + error) - AVERAGE_STARS,
    founder: rules.byAbility * halves(4 * (can - averageAbility(w))) + rules.byFame * (fameOf(w, founder) - w.pack.params.fame.centre)
      - rules.perLeft * leftSmall(w, c, rules.leftYears),
    moment: rules.byMood * w.markets[c.sectorId]!.mood,
  };
}

function starsOf(w: World, c: Company, rules: IdeaParams): number {
  const { idea, founder, moment } = appeal(w, c, rules);
  return Math.min(5, Math.max(1, AVERAGE_STARS + idea + founder + moment));
}

/**
 * How far the company is valued as any other, 0..1: slowly at first, wholly from the sales that make a seed an early
 * company, so that nothing changes on the day it becomes one. 1 for whatever is not valued for its idea.
 */
export function fadeOf(w: World, c: Company): number {
  const rules = rulesFor(w, c);
  if (rules === null) return 1;
  const way = Math.min(1, Math.max(0, annualRevenue(c) / w.pack.params.model.stageGates.early.minRevenueY));
  return (rules.fadeCurve ** way - 1) / (rules.fadeCurve - 1);
}

/** What the company is worth to others, where `usual` is what it would be by the rules of all. */
export function foundedValue(w: World, c: Company, usual: number): number {
  const rules = rulesFor(w, c);
  if (rules === null) return usual;
  const { paidIn } = foundedOf(w, c.id)!;
  const till = balance(w, c.id) - c.debt;
  // Money borrowed and gone is a debt and nothing else: only what was paid in can have been put to use.
  const spent = Math.min(paidIn, Math.max(0, paidIn - till));
  const times = atStars(rules.worth, starsOf(w, c, rules));
  const work = times <= 1 ? spent * times : spent + Math.min(spent, rules.premiumOn) * (times - 1);
  const byIdea = Math.max(0, till + work);
  return Math.round(byIdea + fadeOf(w, c) * (usual - byIdea));
}

/** To be told of all that shareholders pay into a company the player founded, and, below 0, of what it pays out to them. */
export function putIn(w: World, companyId: Id, amount: Cents): void {
  const founded = foundedOf(w, companyId);
  if (founded !== null) founded.paidIn = Math.max(0, founded.paidIn + amount);
}

/**
 * What the shares of the player in a company they founded count for in all they own; null for the usual estimate.
 * Every total, list and history asks here.
 */
export function foundedWorth(w: World, playerId: Id, c: Company): Cents | null {
  if (playerId !== w.playerId || rulesFor(w, c) === null) return null;
  return mulDiv(Math.round(foundedValue(w, c, trueValuation(w, c))), c.shares[playerId] ?? 0, c.sharesOutstanding).quotient;
}

/**
 * What somebody would pay for the whole company, where `usual` is what they would by the rules of all: a little less than
 * it is worth, each their own and the same all year. As the company grows it becomes their usual figure.
 */
export function offeredValue(w: World, c: Company, holderId: Id, usual: number): number {
  const rules = rulesFor(w, c);
  if (rules === null) return usual;
  const [least, most] = rules.offerBelow;
  const below = least + (most - least) * hash01(w.seed, OFFER_DRAW, c.id, holderId, ymd(w.day).y);
  return Math.round(foundedValue(w, c, usual) * (1 - below * (1 - fadeOf(w, c))));
}

/** How many ask this year for shares of what the player has founded, before taking off who has already bought. */
function askersThisYear(w: World, c: Company, rules: IdeaParams): number {
  return Math.floor(atStars(rules.askersPerYear, starsOf(w, c, rules)) + hash01(w.seed, COUNT_DRAW, ymd(w.day).y));
}

/** The investors who have come this year into any company the player founded: each is one fewer still to come. */
function servedThisYear(w: World): Set<Id> {
  const since = dayFromIso(`${ymd(w.day).y}-01-01`);
  const served = new Set<Id>();
  for (const { id } of Object.values(w.player?.founded ?? {})) {
    for (const key of Object.keys(w.companies[id]?.shares ?? {})) {
      const holderId = Number(key);
      if (w.investorProfiles[holderId] !== undefined && (w.heldSince[`${holderId}:${id}`] ?? -Infinity) >= since) served.add(holderId);
    }
  }
  return served;
}

export interface Asker {
  holderId: Id;
  /** The most they put in. */
  amountMost: Cents;
  /** What the whole company is worth to them. */
  value: number;
}

/**
 * Who, among those investors, asks this year for shares of a company the player founded: few or none, the same all year
 * long and whichever company they are asked about. For a company not valued for its idea, nobody: there the usual rules hold.
 */
export function askersOf(w: World, c: Company, investors: readonly InvestorProfile[]): Asker[] {
  const rules = rulesFor(w, c);
  if (rules === null) return [];
  const [year, served] = [ymd(w.day).y, servedThisYear(w)];
  const left = Math.max(0, askersThisYear(w, c, rules) - served.size);
  return investors
    .filter(({ holderId, ticketMin }) =>
      holderId !== w.playerId && ticketMin <= rules.askerMost && !served.has(holderId) && (c.shares[holderId] ?? 0) === 0)
    .map((profile) => ({ profile, at: hash01(w.seed, WHO_DRAW, year, profile.holderId) }))
    .sort((a, b) => a.at - b.at || a.profile.holderId - b.profile.holderId)
    .slice(0, left)
    .filter(({ profile }) => balance(w, profile.holderId) >= profile.ticketMin)
    .map(({ profile: { holderId } }) => ({
      holderId,
      amountMost: Math.min(rules.askerMost, balance(w, holderId)),
      value: offeredValue(w, c, holderId, trueValuation(w, c)),
    }));
}

export interface Interest {
  /** How many are likely to ask in a year. */
  expected: 'nobody' | 'few' | 'many';
  /** Why nobody asks now: what speaks most against the company, those of this year have bought already, or no luck this year. */
  why: 'idea' | 'founder' | 'moment' | 'served' | 'chance' | null;
}

/** What the player is told of who might buy; null where the usual rules hold. */
export function interestIn(w: World, c: Company): Interest | null {
  const rules = rulesFor(w, c);
  if (rules === null) return null;
  const perYear = atStars(rules.askersPerYear, starsOf(w, c, rules));
  const expected = perYear < 0.25 ? 'nobody' : perYear < 2 ? 'few' : 'many';
  const asking = askersThisYear(w, c, rules);
  if (asking > 0) return { expected, why: asking > servedThisYear(w).size ? null : 'served' };
  if (expected !== 'nobody') return { expected, why: 'chance' };
  const { idea, founder, moment } = appeal(w, c, rules);
  const worst = Math.min(idea, founder, moment);
  return { expected, why: worst === idea || worst >= 0 ? 'idea' : worst === founder ? 'founder' : 'moment' };
}
