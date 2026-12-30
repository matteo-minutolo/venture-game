/**
 * What an observer knows about a company: ranges for outsiders, exact figures
 * for shareholders and for who has a post there and, a quarter late, for everyone once it is listed. Looking
 * changes nothing: the errors come from `hash01`, never from `world.rng`.
 */
import { abilityNow, abilityOf, averageAbility } from './abilities';
import { companyAt, personOf } from './beside';
import { quarterStart, yearsBetween, ymd } from './calendar';
import { companiesOf, stake } from './captable';
import { decidedShares, discountOf, isHolding, mayDissolveAlone } from './holdings';
import { foundedEstimate } from './ideaWorth';
import { isMinor, kinOf } from './kin';
import { isKinId } from './kinIds';
import { balance } from './ledger';
import { hash01, randNormal } from './rng';
import { holdsPost, rolesOf } from './roles';
import { WORLD } from './types';
import type { Ability, Access, Cents, Company, Day, Estimate, Field, Id, Trend, World } from './types';
import { annualProfit, annualRevenue, revenueByYear, staffFromOutside, trueValuation } from './valuation';
import { holdingsIn } from './voices';

/** Position of each field in the hash behind its error. */
const FIELD_INDEX: Record<Field, number> = { revenueY: 0, profitY: 1, cash: 2, valuation: 3 };
/** Of the quality of a company; 1 was the CEO of a company, when that opinion was of the pair. */
const QUALITY_INDEX = 0;
/** Of each ability of a person, whatever they do and wherever; the first is that of the one skill people had. */
const PERSON_INDEX: Record<Ability, number> = { lead: 2, finance: 10, operations: 11, commercial: 12, product: 13 };
/** Of how far each may go. */
const POTENTIAL_INDEX: Record<Ability, number> = { lead: 20, finance: 21, operations: 22, commercial: 23, product: 24 };
/** In the place of a field in the hash behind the error of a trend, apart from all of them. */
const TREND_INDEX = 4;
/** The same for how many people work there. */
const STAFF_INDEX = 5;
/**
 * How close an observer looks. Each level draws its own errors: were they shared,
 * comparing the ranges of two levels would give the truth away.
 */
const LEVEL = { outsider: 0, holder: 1, seniorHolder: 2, post: 3, parent: 4 } as const;
/** How far the centre of a range strays, as a part of its error; below 1, so the truth stays in. */
const CENTRE_REACH = 0.9;
/** Error of a holder's valuation of a private company. */
const HOLDER_VALUATION_ERROR = 0.1;
/** Years as holder after which stars get sharper, and by how much. */
const SENIORITY_YEARS = 3;
const SENIORITY_GAIN = 0.5;
/** Of a child who is not of age yet, who has them can tell so much and no more. */
const PARENT_HALF_WIDTH = 1;
/** Stars are never sharper than this. */
const MIN_STARS_HALF_WIDTH = 0.5;
/** The centre of a star range strays at most its half-width minus this, so the truth stays in. */
const STARS_MARGIN = 0.25;

/**
 * Whose errors of judgement are drawn: whoever is played goes on seeing as the first of the dynasty did. With eyes of their own a second range of the same figure would come with each of them, and two ranges
 * tell more than one.
 */
const eyesOf = (w: World, id: Id): Id => (id === w.playerId ? w.dynasty?.founderId ?? id : id);

/** Whether a post in the company lets the observer see it from inside, from the first day to the last. */
function seesByPost(w: World, observerId: Id, companyId: Id): boolean {
  return (w.pack.params.knowledge.postsSeeWithin === 'all' || observerId === w.playerId) && holdsPost(w, observerId, companyId);
}

/** A post comes before shares: who has both sees at least as well as either. */
export function accessOf(w: World, observerId: Id, c: Company): Access {
  if (seesByPost(w, observerId, c.id)) return 'insider';
  // Also through a holding they decide for: what they bring into one they go on seeing.
  if ((c.shares[observerId] ?? 0) > 0 || (holdingsIn(w, c.id).length > 0 && decidedShares(w, observerId, c) > 0)) return 'holder';
  return c.listed ? 'listed' : 'outsider';
}

/** Whether they read the accounts of the company as they are today, and what its shareholders are asked. */
export const isInside = (access: Access): boolean => access === 'holder' || access === 'insider';

/**
 * Whose eyes a company is seen through. All outsiders see the same public
 * figures: a second estimate of their own would narrow them down.
 */
export function eyesOn(w: World, obs: Id, c: Company): Id {
  return accessOf(w, obs, c) === 'outsider' ? WORLD : obs;
}

function exactly(value: Cents): Estimate {
  return { low: value, high: value, exact: true };
}

function truthOf(w: World, c: Company, f: Field): Cents {
  switch (f) {
    case 'revenueY':
      return annualRevenue(c);
    case 'profitY':
      return annualProfit(c);
    case 'cash':
      return balance(w, c.id);
    case 'valuation':
      return trueValuation(w, c);
  }
}

/** Counts quarters: year × 4, plus 0 for January to March up to 3 for October to December. */
function quarterIndex(d: Day): number {
  const { y, m } = ymd(d);
  return y * 4 + Math.floor((m - 1) / 3);
}

/** The figure as of the last quarter start, or today's if nothing had been recorded by then. */
function published(w: World, c: Company, f: Exclude<Field, 'valuation'>): Cents {
  const cutoff = quarterStart(w.day);
  const past = { ...c, history: c.history.filter((p) => p.day <= cutoff) };
  const last = past.history.at(-1);
  if (last === undefined) return truthOf(w, c, f);
  return f === 'cash' ? last.cash : truthOf(w, past, f);
}

/**
 * A range from centre / (1 + error) to centre × (1 + error), where the centre is
 * the truth's magnitude times (1 + error) raised to a stable power within
 * ±`CENTRE_REACH`. It always contains the truth, and its width depends on the
 * centre alone, so the truth cannot be worked out from its ends.
 */
function blurred(
  w: World,
  observerId: Id,
  c: Company,
  f: Field,
  level: number,
  error: number,
  known?: Cents,
): Estimate {
  const truth = known ?? truthOf(w, c, f);
  if (truth === 0) return { low: 0, high: 0, exact: false };

  const draw = hash01(w.seed, eyesOf(w, observerId), c.id, FIELD_INDEX[f], quarterIndex(w.day), level);
  const u = 2 * draw - 1;
  const spread = 1 + error;
  const centre = Math.abs(truth) * spread ** (CENTRE_REACH * u);
  const near = centre / spread;
  const far = centre * spread;

  // Rounded outwards. Adding 0 turns the -0 that rounding up can give into 0.
  const [low, high] = truth > 0 ? [near, far] : [-far, -near];
  return { low: Math.floor(low), high: Math.ceil(high) + 0, exact: false };
}

/**
 * What the observer can tell about one figure of the company, in cents. `truth`
 * is the figure itself, for who has just worked it out and asks for many
 * observers in a row: it saves working it out again, and changes nothing.
 */
export function estimate(w: World, observerId: Id, c: Company, f: Field, truth?: Cents): Estimate {
  const usual = usualEstimate(w, observerId, c, f, truth);
  return f === 'valuation' ? foundedEstimate(w, c, usual) : usual;
}

/** The same by the rules of all, even for a company of the player's that is valued for its idea (see ideaWorth.ts). */
export function usualEstimate(w: World, observerId: Id, c: Company, f: Field, truth?: Cents): Estimate {
  if (f === 'valuation' && isHolding(c)) return priceEstimate(w, observerId, c);
  const access = accessOf(w, observerId, c);
  if (access === 'outsider') {
    const error = w.pack.params.knowledge.outsiderFinancialError;
    return blurred(w, observerId, c, f, LEVEL.outsider, error, truth);
  }
  if (f === 'valuation') {
    // The market tells everyone what a listed company is worth.
    if (c.listed && c.price !== null) return exactly(c.price * c.sharesOutstanding);
    return blurred(w, observerId, c, f, LEVEL.holder, HOLDER_VALUATION_ERROR, truth);
  }
  return exactly(isInside(access) ? truthOf(w, c, f) : published(w, c, f));
}

/**
 * What there is under a holding, for all the observer can tell: its cash and its part of each company, by the very ranges they have of these. With a range of its own it
 * would be a second opinion of the same companies, and the two together would tell more than either.
 */
export function throughEstimate(w: World, observerId: Id, c: Company): Estimate {
  // The player outside has the public figures, as anywhere (`eyesOn`).
  const eyes = (one: Company) => (observerId === w.playerId ? eyesOn(w, observerId, one) : observerId);
  // Each once: a group where all have a part of all has thousands of ways through it.
  const known = new Map<Id, Estimate>();
  const under = (one: Company): Estimate => {
    if (!isHolding(one)) return estimate(w, eyes(one), one, 'valuation');
    const before = known.get(one.id);
    if (before !== undefined) return before;
    const cash = estimate(w, eyes(one), one, 'cash');
    let { low, high, exact } = cash;
    for (const id of companiesOf(w, one.id)) {
      const theirs = under(w.companies[id]!), part = stake(w, id, one.id);
      low += part * theirs.low;
      high += part * theirs.high;
      exact &&= theirs.exact;
    }
    // What it owes takes from what it has; and beyond that nobody answers for the debts of what they own.
    const all = { low: Math.max(0, low), high: Math.max(0, high), exact };
    known.set(one.id, all);
    return all;
  };
  return rounded(under(c));
}

/** In whole cents, outwards; a figure that is exact goes to the nearest. */
const rounded = ({ low, high, exact }: Estimate): Estimate =>
  (exact ? exactly(Math.round((low + high) / 2)) : { low: Math.floor(low), high: Math.ceil(high), exact });

/** What a holding goes for: its price if it is listed, or else what is under it less the discount, which everybody can work out. */
function priceEstimate(w: World, observerId: Id, c: Company): Estimate {
  if (c.listed && c.price !== null) return exactly(c.price * c.sharesOutstanding);
  const { low, high, exact } = throughEstimate(w, observerId, c), left = 1 - discountOf(w, c);
  return rounded({ low: left * low, high: left * high, exact });
}

/**
 * What all of the company is worth to one of its holders, for all the observer can tell: what it goes for, but of a holding that they could dissolve alone what is under it.
 * Wherever somebody's shares are counted in what they own, and not in what they would sell for.
 */
export const worthEstimate = (w: World, observerId: Id, holderId: Id, c: Company): Estimate =>
  (isHolding(c) && mayDissolveAlone(w, holderId, c) ? throughEstimate(w, observerId, c) : estimate(w, observerId, c, 'valuation'));

/**
 * How many people work there: exactly for who is inside and for listed companies.
 * An outsider counts them from afar, as of the last quarter start, with the error of
 * the other figures: staff follows revenue so closely that it would give it away.
 */
export function employeesSeen(w: World, observerId: Id, c: Company): { count: number; exact: boolean } {
  if (isHolding(c) || accessOf(w, observerId, c) !== 'outsider') return { count: c.employees, exact: true };
  const cutoff = quarterStart(w.day);
  const past = c.history.filter((p) => p.day <= cutoff).at(-1);
  // Nothing yet: a handful of founders.
  if (past === undefined) return { count: c.employees, exact: true };
  const eyes = observerId === w.playerId ? WORLD : observerId;
  const u = 2 * hash01(w.seed, eyes, c.id, STAFF_INDEX, quarterIndex(w.day), LEVEL.outsider) - 1;
  const spread = 1 + w.pack.params.knowledge.outsiderFinancialError;
  // Never `staffIn`: that count knows the skill of the executives and the course.
  const seen = Number((staffFromOutside(w, c, past) * spread ** u).toPrecision(2));
  return { count: Math.max(1, Math.round(seen)), exact: false };
}

/**
 * How the company's revenue is going, year on year, as a class and never as a
 * figure; null for a company without two years of sales to compare. Who is inside
 * reads it in the accounts of today, everybody else in those of the last quarter
 * start. Of a private company an outsider has only an impression of them, which may
 * be off by `outsiderError` either way: it is drawn once a year for each company,
 * apart from every other draw, and is the same for the player and everybody else
 * outside, so that asking again, or comparing two views, sharpens nothing.
 */
export function growthTrend(w: World, observerId: Id, c: Company): Trend | null {
  // What a holding is paid by its companies is no trend of anything.
  if (isHolding(c)) return null;
  const access = accessOf(w, observerId, c);
  const cutoff = quarterStart(w.day);
  const years = revenueByYear(isInside(access) ? c.history : c.history.filter((p) => p.day <= cutoff));
  if (years === null) return null;
  const { boom, growing, shrinking, outsiderError } = w.pack.params.knowledge.trend;
  let seen = years.last / years.before;
  if (access === 'outsider') {
    const eyes = observerId === w.playerId ? WORLD : observerId;
    const u = 2 * hash01(w.seed, eyes, c.id, TREND_INDEX, ymd(w.day).y, LEVEL.outsider) - 1;
    seen *= (1 + outsiderError) ** u;
  }
  if (seen >= 1 + boom) return 'boom';
  if (seen >= 1 + growing) return 'growing';
  return seen <= 1 + shrinking ? 'shrinking' : 'flat';
}

/** Whether the holder's stake is enough to see the company's stars from within. */
export function seesFromWithin(w: World, holderId: Id, companyId: Id): boolean {
  const c = companyAt(w, companyId)!;
  // Said at once: nearly all who look at a company have nothing of it.
  if (c.shares[holderId] === undefined && holdingsIn(w, companyId).length === 0) return false;
  const held = c.sharesOutstanding === 0 ? 0 : decidedShares(w, holderId, c) / c.sharesOutstanding;
  return held > 0 && held >= w.pack.params.knowledge.holderStarsMinStake;
}

/** The day from which the holder has seen the company from within; of others than the player, since they hold shares. */
function insiderSince(w: World, holderId: Id, companyId: Id): Day | undefined {
  return holderId === w.playerId
    ? w.player?.insiderSince[companyId]
    : w.heldSince[`${holderId}:${companyId}`];
}

/** Half the width of a range of stars seen that closely. */
function starsHalfWidth(w: World, level: number): number {
  const { holderStarsHalfWidth, outsiderStarsHalfWidth, postStarsHalfWidth } = w.pack.params.knowledge;
  if (level === LEVEL.outsider) return Math.max(MIN_STARS_HALF_WIDTH, outsiderStarsHalfWidth);
  if (level === LEVEL.parent) return PARENT_HALF_WIDTH;
  if (level === LEVEL.post) return Math.max(MIN_STARS_HALF_WIDTH, postStarsHalfWidth);
  const gain = level === LEVEL.seniorHolder ? SENIORITY_GAIN : 0;
  return Math.max(MIN_STARS_HALF_WIDTH, holderStarsHalfWidth - gain);
}

/**
 * How closely the observer sees the company. Who has a post there sees it at once as
 * closely as it can be; a token holding is not enough to see it from within. Whoever has for years gets sharper, about those who have been there as
 * long (`sinceDay`: the company itself, unless it is a person in a post). `byPost`: whether a post counts.
 */
function sightOf(w: World, observerId: Id, companyId: Id, sinceDay?: Day, byPost = true): number {
  if (byPost && seesByPost(w, observerId, companyId)) return LEVEL.post;
  if (!seesFromWithin(w, observerId, companyId)) return LEVEL.outsider;
  const since = insiderSince(w, observerId, companyId);
  const longHere = since !== undefined && yearsBetween(since, w.day) >= SENIORITY_YEARS;
  const longThere = sinceDay === undefined || yearsBetween(sinceDay, w.day) >= SENIORITY_YEARS;
  return longHere && longThere ? LEVEL.seniorHolder : LEVEL.holder;
}

const toHalfStars = (x: number) => Math.round(x * 2) / 2;
const onScale = (x: number) => Math.min(5, Math.max(1, x));

/** The stars of an average business: the middle of the scale. */
export const AVERAGE_STARS = 3;

/**
 * The stars of somebody average in any ability: those of `averageAbility`, so that what counts as
 * average is one number, for how a company grows and for what others make of who leads it.
 * The middle of the scale in a game where abilities do not grow.
 */
export const averagePersonStars = (w: World): number => 1 + 4 * averageAbility(w);

/** How many stars above the average, or below, the observer gives the business or who leads it. */
export function starsAbove(w: World, observerId: Id, c: Company, what: 'quality' | 'ceo'): number {
  const { low, high } = stars(w, observerId, c, what);
  return (low + high) / 2 - (what === 'ceo' ? averagePersonStars(w) : AVERAGE_STARS);
}

/**
 * How much the reputation still counts, from 1 for a small company to 0 for one
 * large enough to be listed: by then the accounts speak for themselves. It falls
 * evenly with the order of magnitude of revenue.
 */
function reputationWeight(w: World, c: Company): number {
  if (c.listed || c.stage === 'mature' || c.stage === 'decline') return 0;
  const { ipoMinRevenueY, model } = w.pack.params;
  const revenue = annualRevenue(c);
  if (revenue >= ipoMinRevenueY) return 0;
  const from = model.reputation.fadesFromRevenueY;
  if (revenue <= from) return 1;
  return Math.log(ipoMinRevenueY / revenue) / Math.log(ipoMinRevenueY / from);
}

/**
 * What the market would make of the company's business by what everybody sees of it
 * today: 1 for average stars, more for a good reputation, always 1 for a listed
 * company or one large enough to be. It follows the public stars, never the truth,
 * so the market pays too much for some companies and too little for others. Prices
 * do not use it: they use `nameFactor`, which moves towards it.
 */
export function nameTarget(w: World, c: Company): number {
  const weight = reputationWeight(w, c);
  if (weight === 0) return 1;
  const { perQualityStar, perCeoStar, band: [min, max] } = w.pack.params.model.reputation;
  const factor = 1 + perQualityStar * starsAbove(w, WORLD, c, 'quality') + perCeoStar * starsAbove(w, WORLD, c, 'ceo');
  return 1 + weight * (Math.min(max, Math.max(min, factor)) - 1);
}

/**
 * A month of a market that changes its mind slowly: `nameFactor` goes towards its
 * target by `monthlyStep` at most, whatever has happened to the company. No event,
 * least of all one a shareholder can cause, moves the price of a name at once.
 */
export function stepNameFactor(w: World, c: Company): void {
  const { monthlyStep } = w.pack.params.model.reputation;
  const target = nameTarget(w, c);
  const gap = Math.log(target / c.nameFactor);
  c.nameFactor = Math.abs(gap) <= monthlyStep ? target : c.nameFactor * Math.exp(Math.sign(gap) * monthlyStep);
}

/**
 * What the stock market would think of a listed company by its public stars. It
 * keeps an opinion of its own around it, which moves slowly and is shown nowhere: a
 * share that looks cheap for its accounts often has a reason to, and may stay so.
 */
export function marketViewTarget(w: World, c: Company): number {
  const { perStar } = w.pack.params.model.stockMarket.view;
  return perStar === 0 ? 1 : Math.exp(perStar * (starsAbove(w, WORLD, c, 'quality') + starsAbove(w, WORLD, c, 'ceo')));
}

/** A month of that opinion; that of a private company is always 1. */
export function stepMarketView(w: World, c: Company): void {
  const { reversion, sd } = w.pack.params.model.stockMarket.view;
  if (!c.listed || (reversion === 0 && sd === 0)) return;
  const gap = Math.log(marketViewTarget(w, c) / c.marketView);
  c.marketView *= Math.exp(reversion * gap + randNormal(w, 0, sd));
}

/**
 * Whether the stars everybody sees still count for the price, as far as the observer
 * can tell: by the stage, which is public, and by the revenue they think it has.
 */
export function nameCounts(w: World, observerId: Id, c: Company): boolean {
  const { ipoMinRevenueY, model: { reputation: { perQualityStar, perCeoStar } } } = w.pack.params;
  if (perQualityStar + perCeoStar === 0 || isHolding(c)) return false;
  if (c.listed || c.stage === 'mature' || c.stage === 'decline') return false;
  const { low, high } = estimate(w, observerId, c, 'revenueY');
  return Math.sqrt(low * high) < ipoMinRevenueY;
}

/**
 * A range of stars `half` either way of a centre that strays from the truth by `u`
 * (-1..1) of what leaves the truth inside; at least one star wide, on the scale.
 */
function starRange(value: number, u: number, half: number): StarRange {
  const centre = 1 + 4 * value + u * (half - STARS_MARGIN);
  // Rounding moves an end by 0.25 at most, so the truth stays inside.
  let low = onScale(toHalfStars(centre - half));
  const high = onScale(Math.max(toHalfStars(centre + half), low + 1));
  low = Math.min(low, high - 1);
  return { low, high };
}

/** How closely the observer sees the person, and through whose eyes: those of everybody for the player outside. */
function lookAt(w: World, observerId: Id, personId: Id, byPost = true): { level: number; eyes: Id } {
  // They see themself as anybody who has long been beside them would, wherever they work.
  let level: number = observerId === personId ? LEVEL.seniorHolder : LEVEL.outsider;
  // Nobody in particular is within no company: it is asked for every salary.
  if (observerId !== personId && observerId !== WORLD) {
    if (observerId === w.playerId && isKinId(personId) && kinOf(w, observerId).children.includes(personId)) {
      // The player knows their children: as they grow up a little, then as somebody they have worked with.
      if (isMinor(w, personId)) return { level: LEVEL.parent, eyes: observerId };
      level = LEVEL.holder;
    }
    for (const role of rolesOf(w, personId)) {
      if (role.kind !== 'ceo' && role.kind !== 'cLevel') continue;
      level = Math.max(level, sightOf(w, observerId, role.companyId, role.sinceDay, byPost));
    }
  }
  // What the player sees from outside is what everybody sees: a second draw would sharpen it.
  return { level, eyes: level === LEVEL.outsider && observerId === w.playerId ? WORLD : observerId };
}

/** The player looking at themself: the only one who is told a truth. */
const isPlayerThemself = (w: World, observerId: Id, personId: Id) =>
  observerId === personId && personId === w.playerId && personOf(w, personId) !== undefined;

/**
 * One of a person's abilities as a range of 1 to 5 stars, at least one star wide, as far as
 * the observer can tell. Everybody sees it from outside, but who sees from within a company
 * where the person leads or is an executive: they see closer, and closer still with a post
 * there themself, or after years together. Only the player knows their own exactly; anybody
 * else sees themself as closely as an insider of many years, and no closer. The opinion is of
 * the person, not of the post: one draw for each observer, each way of seeing and each
 * ability, wherever the person works, so that somebody who changes company or holds two posts
 * is never drawn twice the same way. Without `byPost`, as closely as their shares alone let them
 * see: what companies of a game begun before posts let one see still choose by.
 */
export function abilityStars(w: World, observerId: Id, personId: Id, ability: Ability, byPost = true): StarRange {
  const now = abilityNow(w, personId, ability);
  // The player is told their own. Nobody else knows theirs: what they do with it (a
  // vote on their own removal, for one) would give the truth away to who watches.
  if (isPlayerThemself(w, observerId, personId)) {
    const own = onScale(toHalfStars(1 + 4 * now));
    return { low: own, high: own };
  }
  const { level, eyes } = lookAt(w, observerId, personId, byPost);
  // Five opinions of the one value somebody has would tell what it is.
  const index = PERSON_INDEX[isFlat(w, personId) ? 'lead' : ability];
  // An opinion lasts: drawn again from time to time, it would give the truth away
  // to whoever remembers, and prices that follow it would jump for no reason.
  const u = 2 * hash01(w.seed, eyesOf(w, eyes), personId, index, level) - 1;
  return starRange(now, u, starsHalfWidth(w, level));
}

/** Whether the person has one value for every ability and its potential, as in a game where abilities do not grow. */
const isFlat = (w: World, personId: Id) => personOf(w, personId)?.flat !== undefined;

/**
 * How far that ability may go, as the observer can tell: a wider range, with a draw of its
 * own. Not even the player knows it of themself: they have a good estimate. Of somebody
 * whose abilities are still, the same opinion as of the ability: a wider look at the same
 * number would sharpen it. A player who has made their own character was shown it when they chose, and is told it by half stars.
 */
export function potentialStars(w: World, observerId: Id, personId: Id, ability: Ability): StarRange {
  if (isFlat(w, personId)) return abilityStars(w, observerId, personId, ability);
  if (isPlayerThemself(w, observerId, personId) && w.persons[personId]!.origin !== undefined) {
    const own = onScale(toHalfStars(1 + 4 * abilityOf(w, personId, ability).max));
    return { low: own, high: own };
  }
  const { level, eyes } = isPlayerThemself(w, observerId, personId)
    ? { level: LEVEL.holder, eyes: observerId }
    : lookAt(w, observerId, personId);
  const u = 2 * hash01(w.seed, eyesOf(w, eyes), personId, POTENTIAL_INDEX[ability], level) - 1;
  const half = starsHalfWidth(w, level) + w.pack.params.knowledge.potentialExtraHalfWidth;
  return starRange(abilityOf(w, personId, ability).max, u, half);
}

export interface StarRange {
  low: number;
  high: number;
}

/** How sure an opinion of a person is: it tells how close the observer looks, never anything of the figures. */
export type Sureness = 'uncertain' | 'good' | 'well' | 'exact';

/** The word for each way of seeing. */
function surenessAt(level: number): Sureness {
  if (level === LEVEL.outsider) return 'uncertain';
  return level === LEVEL.holder || level === LEVEL.parent ? 'good' : 'well';
}

/**
 * `range`: the estimate of what they can do today, with equal ends when it is exact; `at`: its
 * middle; `upTo`: that of the potential, never less than `at`. All by half stars. The word is about `at`: how far the player may go is only estimated, for them too.
 */
export interface AbilityView {
  ability: Ability;
  range: StarRange;
  at: number;
  upTo: number;
  sureness: Sureness;
}

export function abilityView(w: World, observerId: Id, personId: Id, ability: Ability): AbilityView {
  const halfway = ({ low, high }: StarRange) => toHalfStars((low + high) / 2);
  const range = abilityStars(w, observerId, personId, ability);
  const at = halfway(range);
  const upTo = Math.max(at, halfway(potentialStars(w, observerId, personId, ability)));
  const sureness = isPlayerThemself(w, observerId, personId) ? 'exact' : surenessAt(lookAt(w, observerId, personId).level);
  return { ability, range, at, upTo, sureness };
}

/** The company's quality or how well its CEO leads, as a range of 1 to 5 stars, at least one star wide. */
export function stars(
  w: World,
  observerId: Id,
  c: Company,
  what: 'quality' | 'ceo',
): StarRange {
  if (what === 'ceo') return abilityStars(w, observerId, c.ceoId, 'lead');
  const level = sightOf(w, observerId, c.id);
  // As for a person: one public opinion for the player outside, and one that lasts.
  const eyes = level === LEVEL.outsider && observerId === w.playerId ? WORLD : observerId;
  const u = 2 * hash01(w.seed, eyesOf(w, eyes), c.id, QUALITY_INDEX, c.id, level) - 1;
  return starRange(c.quality, u, starsHalfWidth(w, level));
}

/** The single figure a range is ranked by: its geometric middle. */
export const middle = ({ low, high }: Estimate) => Math.sqrt(low * high);

/**
 * What everybody can tell a person is worth: their cash plus their stakes at the public values that
 * `valueOf` gives; `rank` takes the middle of each. The league tables show it, and it is what is remembered of the dead.
 * `waiting` is cash of theirs in escrow, which is nobody else's yet: whoever shows the figure counts it, or its fall would tell that
 * they have put money in a round.
 */
export function publicNetWorth(
  w: World,
  personId: Id,
  valueOf: (companyId: Id) => Estimate,
  waiting: Cents = 0,
): { value: Estimate; rank: number } {
  return worthWith(w, personId, valueOf, balance(w, personId) + waiting);
}

/** What their stakes alone are worth at those values: nothing of their cash. */
export const publicStakes = (w: World, personId: Id, valueOf: (companyId: Id) => Estimate): Estimate => worthWith(w, personId, valueOf, 0).value;

function worthWith(w: World, personId: Id, valueOf: (companyId: Id) => Estimate, cash: Cents): { value: Estimate; rank: number } {
  let [low, high, rank] = [cash, cash, cash];
  const add = (part: number, value: Estimate, at = middle(value)) => {
    low += part * value.low;
    high += part * value.high;
    rank += part * at;
  };
  // What is under a holding is counted by the same values as the rest: once, and with no other opinion of it.
  const known = new Map<Id, Estimate & { rank: number }>();
  const under = (holding: Company): Estimate & { rank: number } => {
    const before = known.get(holding.id);
    if (before !== undefined) return before;
    const { low: least, high: most } = estimate(w, WORLD, holding, 'cash');
    const sum = { low: least, high: most, exact: false, rank: most < 0 ? -middle({ low: -most, high: -least, exact: false }) : middle({ low: least, high: most, exact: false }) };
    for (const id of companiesOf(w, holding.id)) {
      const one = w.companies[id]!, theirs = stake(w, id, holding.id), all = isHolding(one) ? under(one) : valueOf(id);
      const value = { rank: middle(all), ...all };
      for (const key of ['low', 'high', 'rank'] as const) sum[key] += theirs * value[key];
    }
    for (const key of ['low', 'high', 'rank'] as const) sum[key] = Math.max(0, sum[key]);
    known.set(holding.id, sum);
    return sum;
  };
  for (const companyId of companiesOf(w, personId)) {
    const c = w.companies[companyId]!, part = stake(w, companyId, personId);
    if (isHolding(c) && mayDissolveAlone(w, personId, c)) {
      const all = under(c);
      add(part, all, all.rank);
    } else add(part, valueOf(companyId));
  }
  // Rounded, or the ends would give away the exact cash.
  const rough = (x: number) => Number(x.toPrecision(2));
  return { value: { low: rough(low), high: rough(high), exact: false }, rank };
}
