/**
 * What others make of a company the player has founded, while it is an idea or a seed: what they would pay for it, how
 * many ask for its shares in a year, and why nobody does. It takes the place of the floor under the value of a young
 * company, which is far above what an idea is founded with. `estimate` (knowledge.ts) asks it, and so whatever is shown or decided on.
 * It counts the money still in the till for what it is, and what has been spent for more or less, by the idea as others
 * see it, by who founded it and by the moment of the sector; with its sales it becomes the value of any other company.
 * Of how good the idea really is nobody can learn from it more than an opinion told by halves of a star.
 * Nothing here takes a number from the generator of the world. Companies nobody founded are never touched.
 */
import { abilityOf, averageAbility } from './abilities';
import { addMonths, ymd } from './calendar';
import type { FounderParams } from './datapack';
import { fameOf } from './fame';
import { foundedOf } from './founded';
import { balance } from './ledger';
import { hash01 } from './rng';
import type { Cents, Company, Estimate, FoundedCompany, Id, InvestorProfile, World } from './types';
import { annualRevenue, trueValuation } from './valuation';

type IdeaParams = FounderParams['idea'];

/** Keep what is drawn here apart from the other draws of the game: the opinion of an idea, how many ask, who, what each offers. */
const OPINION_DRAW = 29, COUNT_DRAW = 30, WHO_DRAW = 31, OFFER_DRAW = 32, ROUND_DRAW = 33;
const AVERAGE_STARS = 3;
/** The founder reads what their own idea is worth between so many stars less and more. */
const BAND_STARS = 0.5;
const MONTHS_PER_YEAR = 12;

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
  if (foundedOf(w, c.id) === null || c.listed) return null;
  return isYoung(c) ? rules.idea : null;
}

const isYoung = (c: Company) => c.stage === 'idea' || c.stage === 'seed';

/** Whether the company is valued for its idea, and not only as any other. */
export const isByIdea = (w: World, c: Company): boolean => rulesFor(w, c) !== null;

/** The companies that the player founded since so many years before this one, itself included, and did not make grow: still young, sold or not, or no more. */
function smallSince(w: World, c: Company, years: number): FoundedCompany[] {
  const since = addMonths(c.foundedDay, -MONTHS_PER_YEAR * years);
  return Object.values(w.player?.founded ?? {}).filter(({ id, day, grown }) => {
    const other = w.companies[id];
    return day >= since && !grown && (other === undefined || isYoung(other));
  });
}

/** Those of them that came before it. */
const leftSmall = (w: World, c: Company, years: number) => smallSince(w, c, years).filter(({ id }) => id < c.id);

/** What speaks for the company and against it, in stars above and below the middle. */
interface Appeal { idea: number; founder: number; moment: number; left: number }

function appeal(w: World, c: Company, rules: IdeaParams): Appeal {
  // One opinion for all that is founded in the same years, as the luck of the idea is: trying again does not change it.
  const period = Math.floor(ymd(c.foundedDay).y / w.pack.params.founder.quality.luckYears);
  const error = rules.opinionError * (2 * hash01(w.seed, OPINION_DRAW, period) - 1);
  const founder = w.playerId!;
  const can = (abilityOf(w, founder, 'lead').now + abilityOf(w, founder, 'product').now) / 2;
  return {
    idea: halves(1 + 4 * c.quality + error) - AVERAGE_STARS,
    founder: rules.byAbility * halves(4 * (can - averageAbility(w))) + rules.byFame * (fameOf(w, founder) - w.pack.params.fame.centre),
    moment: rules.byMood * w.markets[c.sectorId]!.mood,
    left: -rules.perLeft * leftSmall(w, c, rules.leftYears).length,
  };
}

const onScale = (stars: number) => Math.min(5, Math.max(1, stars));

function starsOf(w: World, c: Company, rules: IdeaParams): number {
  const { idea, founder, moment, left } = appeal(w, c, rules);
  // What was left small weighs in full on whoever would be above the scale too.
  return onScale(onScale(AVERAGE_STARS + idea + founder + moment) + left);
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

const between = (from: number, to: number, part: number) => from + part * (to - from);

/** What the company is worth to who gives it so many stars. */
function valueAt(w: World, c: Company, rules: IdeaParams, stars: number, usual: number): number {
  const { worked } = foundedOf(w, c.id)!;
  const times = atStars(rules.worth, stars);
  // Who pays above cost pays for the founder: only once, whatever the number of companies they have begun.
  const before = leftSmall(w, c, rules.leftYears).reduce((sum, other) => sum + other.worked, 0);
  const dear = Math.min(worked, Math.max(0, rules.premiumOn - before));
  const work = times <= 1 ? worked * times : worked + dear * (times - 1);
  const byIdea = Math.max(0, balance(w, c.id) - c.debt + work);
  return Math.round(between(byIdea, usual, fadeOf(w, c)));
}

/** What the company is worth to others, where `usual` is what it would be by the rules of all. */
export function foundedValue(w: World, c: Company, usual: number): number {
  const rules = rulesFor(w, c);
  return rules === null ? usual : valueAt(w, c, rules, starsOf(w, c, rules), usual);
}

/**
 * What the company goes for, the idea of a founder's counted for what others make of it: wherever the true figure is asked
 * and not an estimate. Never to be handed to `estimate` as the truth: the idea would count twice.
 */
export const valueOf = (w: World, c: Company): Cents => foundedValue(w, c, trueValuation(w, c));

/** The same for one share, rounded down, at least 1 cent. */
export const valuePerShare = (w: World, c: Company): Cents => Math.max(1, Math.floor(valueOf(w, c) / c.sharesOutstanding));

/** The same as somebody can tell it, where `usual` is what they would by the rules of all: half a star less, and more. */
export function foundedEstimate(w: World, c: Company, usual: Estimate): Estimate {
  const rules = rulesFor(w, c);
  if (rules === null) return usual;
  const stars = starsOf(w, c, rules);
  const low = valueAt(w, c, rules, onScale(stars - BAND_STARS), usual.low);
  const high = valueAt(w, c, rules, onScale(stars + BAND_STARS), usual.high);
  return { low, high, exact: low === high };
}

/** To be told of all that shareholders pay into a company the player founded. */
export function putIn(w: World, companyId: Id, holderId: Id, amount: Cents): void {
  const founded = foundedOf(w, companyId);
  if (founded === null) return;
  founded.paidIn += amount;
  if (holderId === w.playerId) founded.own += amount;
}

/**
 * To be told each month of what the company has lost at its work: its costs beyond its sales, without what went to the
 * player or to theirs. Never more than was paid in: what is borrowed and lost is only a debt.
 */
export function noteWork(w: World, companyId: Id, lost: Cents): void {
  const founded = foundedOf(w, companyId);
  if (founded !== null && lost > 0) founded.worked = Math.min(founded.paidIn, founded.worked + lost);
}

/** To be told when the company is no longer a seed: whatever becomes of it, its founder has made it grow. */
export function noteGrown(w: World, companyId: Id): void {
  const founded = foundedOf(w, companyId);
  if (founded === null) return;
  founded.grown = true;
  // It counts for nothing from now on, and the shares are about to become more.
  delete founded.roundPrice;
}

/** To be told what a share cost in a round that has closed. */
export function noteRoundPrice(w: World, c: Company, pricePerShare: Cents): void {
  if (isByIdea(w, c)) foundedOf(w, c.id)!.roundPrice = pricePerShare;
}

/** To be told who has bought shares of the player's, and for how much: if of a company valued for its idea, they do not come back this year. */
export function noteBuyer(w: World, c: Company, holderId: Id, paid: Cents): void {
  if (w.player === null || rulesFor(w, c) === null) return;
  foundedOf(w, c.id)!.taken += paid;
  w.player.earlyBuyers = { year: ymd(w.day).y, ids: [...new Set([...servedThisYear(w), holderId])].sort((a, b) => a - b) };
}

/** The investors who have bought this year into any company the player founded: each is one fewer still to come. */
function servedThisYear(w: World): Id[] {
  const buyers = w.player?.earlyBuyers;
  return buyers?.year === ymd(w.day).y ? buyers.ids : [];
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

/**
 * How much more buyers would give the founder for shares of the company: what the founder put in, in all they have not
 * made grow, before it or after, and a gain counted once, on the one where they put in most. No limit once it is like any other.
 */
function leftToTake(w: World, c: Company, rules: IdeaParams): number {
  const small = smallSince(w, c, rules.leftYears);
  const left = small.reduce((sum, { own, taken }) => sum + own - taken, 0) + (rules.takeMost - 1) * Math.max(...small.map(({ own }) => own));
  const fade = fadeOf(w, c);
  return fade >= 1 ? Infinity : Math.max(0, left) / (1 - fade);
}

/** The most that anybody would still give the founder today for shares of the company, whoever buys and why ever they sell; no limit if it is not valued for its idea. */
export function mostToTake(w: World, c: Company): number {
  const rules = rulesFor(w, c);
  return rules === null ? Infinity : leftToTake(w, c, rules);
}

/** How many are likely to ask in a year: more and more as it grows into a company like any other. */
const perYearOf = (w: World, c: Company, rules: IdeaParams): number =>
  between(atStars(rules.askersPerYear, starsOf(w, c, rules)), rules.askersGrown, fadeOf(w, c));

/** How many ask this year for shares of what the player has founded, before taking off who has already bought. */
const askersThisYear = (w: World, c: Company, rules: IdeaParams): number =>
  Math.floor(perYearOf(w, c, rules) + hash01(w.seed, COUNT_DRAW, ymd(w.day).y));

/** The most that investor puts in: little for an idea, as much as they usually would once it has grown. */
const mostOf = (w: World, c: Company, rules: IdeaParams, { ticketMax }: InvestorProfile): Cents =>
  ticketMax <= rules.askerMost ? ticketMax : Math.round(rules.askerMost * (ticketMax / rules.askerMost) ** fadeOf(w, c));

/** Those of them who could be among who asks, whatever the year. */
const couldAsk = (w: World, c: Company, rules: IdeaParams, investors: readonly InvestorProfile[]): InvestorProfile[] =>
  investors.filter((profile) => profile.holderId !== w.playerId && (c.shares[profile.holderId] ?? 0) === 0
    && profile.ticketMin <= mostOf(w, c, rules, profile));

export interface Asker {
  holderId: Id;
  /** The most they put in. */
  amountMost: Cents;
  /** What the whole company is worth to them. */
  value: number;
}

/**
 * Who, among those investors, asks this year for shares of a company the player founded: few or none, the same all year
 * long and whichever company they are asked about. `usualOf` is what each would make of it by the rules of all. For a
 * company not valued for its idea, nobody: there the usual rules hold. Whoever is in the player's own hands is to be left out before.
 */
export function askersOf(w: World, c: Company, investors: readonly InvestorProfile[], usualOf: (holderId: Id) => number): Asker[] {
  const rules = rulesFor(w, c);
  if (rules === null) return [];
  const [year, served] = [ymd(w.day).y, servedThisYear(w)];
  const left = Math.max(0, askersThisYear(w, c, rules) - served.length);
  let money = leftToTake(w, c, rules);
  return couldAsk(w, c, rules, investors)
    .filter(({ holderId }) => !served.includes(holderId))
    .map((profile) => ({ profile, at: hash01(w.seed, WHO_DRAW, year, profile.holderId) }))
    .sort((a, b) => a.at - b.at || a.profile.holderId - b.profile.holderId)
    .slice(0, left)
    .filter(({ profile }) => balance(w, profile.holderId) >= Math.max(1, profile.ticketMin))
    .flatMap(({ profile: { holderId, ...profile } }) => {
      const amountMost = Math.floor(Math.min(mostOf(w, c, rules, { holderId, ...profile }), balance(w, holderId), money));
      if (amountMost < Math.max(1, profile.ticketMin)) return [];
      money -= amountMost;
      return [{ holderId, amountMost, value: offeredValue(w, c, holderId, usualOf(holderId)) }];
    });
}

/** New capital that investors would put in a company the player founded. */
export interface FirstMoney {
  target: Cents;
  /** What the company counts for in it before that money comes in, the same however much is asked for. It may be more than somebody pays for shares of the player's: this money stays in the company. */
  before: Cents;
  /** The most of the company that the new shares may be, by how good the idea looks today. */
  partMost: number;
}

/** Whether investors would come today, by how good the idea looks: the same answer for half a year, and for all that the player has founded, so that asking again does not change it. */
export function hasBackers(w: World, c: Company): boolean {
  const rules = rulesFor(w, c);
  if (rules === null) return false;
  const { y, m } = ymd(w.day);
  const { chance, months } = rules.rounds;
  const [stars, fade] = [starsOf(w, c, rules), fadeOf(w, c)];
  return between(atStars(months, stars), 1, fade) > 0 && hash01(w.seed, ROUND_DRAW, y, m > 6 ? 1 : 0) < between(atStars(chance, stars), 1, fade);
}

/**
 * The most that a company valued for its idea can raise today, or null if nobody would: the better the idea looks, the more
 * months of its costs. Its price is such that all of those months would take `rounds.partMost` of it, and less money less: who
 * founded it still holds it. What is in the till is taken off, so that rounds do not pile up. `wanted` is what it would ask for, `usual`
 * what it would be worth, by the rules of all, and `costsM` what it spends a month, as investors count it (`askCostsM` in rounds.ts).
 */
export function firstMoney(w: World, c: Company, wanted: Cents, usual: number, costsM: Cents = c.costsM): FirstMoney | null {
  const rules = rulesFor(w, c);
  if (rules === null || !hasBackers(w, c)) return null;
  const { months } = rules.rounds;
  const [stars, fade] = [starsOf(w, c, rules), fadeOf(w, c)];
  const partMost = atStars(rules.rounds.partMost, stars);
  const spends = between(atStars(months, stars), w.pack.params.roundTargetMonths, fade) * costsM;
  const target = Math.round(Math.min(wanted, spends - Math.max(0, balance(w, c.id))));
  if (target < 4 * w.pack.params.minTicketFloor) return null;
  return { target, partMost, before: Math.max(foundedValue(w, c, usual), Math.ceil(spends * (1 - partMost) / partMost)) };
}

export interface Interest {
  /** What they make of the idea; of one that has grown, that by now it is its sales they look at. */
  idea: 'strong' | 'ordinary' | 'weak' | 'grown';
  /** How many are likely to ask in a year. */
  expected: 'nobody' | 'few' | 'many';
  /** Why nobody asks now: what speaks most against the company, nobody looks for such ones, or the founder has had enough already. `notYet`: nobody has asked so far, and whether somebody will is not said. */
  why: keyof Appeal | 'sector' | 'taken' | 'notYet' | null;
}

/** What the player is told of who might buy, among those investors; null where the usual rules hold. */
export function interestIn(w: World, c: Company, investors: readonly InvestorProfile[]): Interest | null {
  const rules = rulesFor(w, c);
  if (rules === null) return null;
  const parts = appeal(w, c, rules);
  const idea = fadeOf(w, c) >= 0.5 ? 'grown' : parts.idea >= 1 ? 'strong' : parts.idea >= -0.5 ? 'ordinary' : 'weak';
  if (couldAsk(w, c, rules, investors).length === 0) return { idea, expected: 'nobody', why: 'sector' };
  const perYear = perYearOf(w, c, rules);
  const expected = perYear < 0.25 ? 'nobody' : perYear < 2 ? 'few' : 'many';
  // Nothing here may tell whether somebody is still to come this year.
  if (leftToTake(w, c, rules) < w.pack.params.minTicketFloor) return { idea, expected, why: 'taken' };
  if (expected !== 'nobody') {
    const hasBid = w.news.some(({ kind, companyId, day }) => kind === 'bidReceived' && companyId === c.id && ymd(day).y === ymd(w.day).y);
    return { idea, expected, why: hasBid ? null : 'notYet' };
  }
  const worst = (['idea', 'left', 'founder', 'moment'] as const).reduce((a, b) => (parts[b] < parts[a] ? b : a));
  return { idea, expected, why: worst };
}
