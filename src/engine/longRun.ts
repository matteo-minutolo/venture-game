/**
 * What keeps the economy of a world within bounds for centuries: a sector has room for so
 * much and no more, products grow old, and nobody stays first for ever. All of it comes in
 * little by little (`ramp`), from nothing in the first decades: while it is nothing, no
 * number changes and nothing is drawn, as if this module were not there.
 *
 * A company about to be overtaken is `Company.challenge`, from the first public signs to
 * the last customer lost. What it does about it is `answer`, 0..1: nobody run by the game
 * answers yet; whoever leads the company as a player will, through that number alone.
 */
import { addMonths, yearsBetween } from './calendar';
import type { LongParams } from './datapack';
import { addNews } from './news';
import { chance, rand, randInt } from './rng';
import { recordStory } from './story';
import type { Company, Day, World } from './types';
import { companiesById } from './util';
import { balance } from './ledger';
import { trueValuation } from './valuation';

const DAYS_PER_YEAR = 365.2425;
/** Quality of an average product: age brings the best of them down towards it. */
const AVERAGE = 0.5;
/** Nothing is worse than this. */
const LEAST_QUALITY = 0.02;

const paramsOf = (w: World): LongParams => w.pack.params.model.long;

/** How far today is between the two, in years from when these rules began for this world: 0 before, 1 after. */
function progress(w: World, [from, to]: readonly [number, number]): number {
  const since = paramsOf(w).fromDay ?? w.startDay;
  // To the day: nothing yet on the last anniversary without.
  const first = addMonths(since, 12 * from);
  if (w.day <= first) return 0;
  return Math.min(1, (w.day - first) / (addMonths(since, 12 * to) - first));
}

/** How much of what keeps the economy within bounds counts today, 0..1. */
export const ramp = (w: World): number => progress(w, paramsOf(w).ramp);

/** The part of the long-run growth of markets that is left today: it fades to nothing. */
export const marketGrowthLeft = (w: World): number => 1 - progress(w, paramsOf(w).marketsFade);

/** The part of the market of each sector that its companies sell for, all together; as of last month. */
export type SectorShares = ReadonlyMap<string, number>;

/** Worked out once a day and never saved: every company of a month finds what the first one found. */
const shares = new WeakMap<World, { day: Day; bySector: SectorShares }>();

export function sectorShares(w: World): SectorShares {
  const known = shares.get(w);
  if (known?.day === w.day) return known.bySector;
  const bySector = new Map<string, number>(w.pack.sectors.map(({ id }) => [id, 0]));
  for (const { sectorId, marketShare } of Object.values(w.companies)) bySector.set(sectorId, (bySector.get(sectorId) ?? 0) + marketShare);
  shares.set(w, { day: w.day, bySector });
  return bySector;
}

/** How empty a sector is, 0..1: nothing from `thinBelow` of its market sold, all when nobody sells. */
function emptiness(w: World, sectorId: string): number {
  const { thinBelow } = paramsOf(w).room;
  return thinBelow > 0 ? Math.max(0, 1 - (sectorShares(w).get(sectorId) ?? 0) / thinBelow) : 0;
}

/**
 * What the room left in the sector adds to the monthly growth of a company, or takes from
 * it. In a crowded one everybody loses customers to the others; room is taken by those
 * already on their way, and a start-up finds it neither easier nor harder, unless there
 * is hardly anybody left: then everyone who sells grows, and the sector comes back to life.
 */
export function roomPush(w: World, c: Company): number {
  const on = ramp(w);
  if (on === 0) return 0;
  const { from, push, max, thinPush } = paramsOf(w).room;
  const beyond = (sectorShares(w).get(c.sectorId) ?? 0) - from;
  const grown = c.stage === 'growth' || c.stage === 'mature' || c.stage === 'decline';
  const room = beyond > 0 || grown ? -Math.min(max, Math.max(-max, push * beyond)) : 0;
  return on * (room + thinPush * emptiness(w, c.sectorId));
}

/** How many times the usual companies are born in the sector: more where there is hardly anybody. */
export function birthsFactor(w: World, sectorId: string): number {
  const on = ramp(w);
  return on === 0 ? 1 : 1 + on * paramsOf(w).room.thinBirths * emptiness(w, sectorId);
}

/** What age takes this month from the product of an established company: a part of what the idea it was born from has above the average. */
export function productAgeing(w: World, c: Company): number {
  const on = ramp(w);
  return on === 0 ? 0 : on * paramsOf(w).ageingM * c.maturity * Math.max(0, c.quality - c.polish - AVERAGE);
}

/** Part of its customers a company that has been overtaken loses this month, on top of the rest. */
export function customersLost(w: World, c: Company): number {
  const { challenge } = c;
  if (challenge === undefined || w.day < challenge.fallsOn || w.day >= challenge.endsOn) return 0;
  return paramsOf(w).overtaken.lossM * (1 - challenge.answer);
}

/**
 * What a challenge does to what the company goes for, from the day everybody sees it
 * coming: investors take for lost a part of the customers it usually costs. By what is
 * public alone, the usual length and not its own, and not how it is answering, so that the
 * price tells nothing more;
 * and whoever sells on the news finds the price already changed.
 */
export function challengeOnPrice(w: World, c: Company): number {
  const { challenge } = c;
  if (challenge === undefined) return 1;
  const { lossM, months: [least, most], foreseen } = paramsOf(w).overtaken;
  const usual = (least + most) / 2;
  const gone = Math.max(0, (w.day - challenge.fallsOn) / (DAYS_PER_YEAR / 12));
  return (1 - lossM) ** (foreseen * Math.max(0, usual - gone));
}

/** The chance, this year, that something new begins to overtake the company: more, the more of its market it holds. */
function chanceOfChallenge(w: World, c: Company): number {
  const { afterYears, hazardY, perShare, hazardMax } = paramsOf(w).overtaken;
  if (c.stage !== 'mature' || c.challenge !== undefined || yearsBetween(c.foundedDay, w.day) < afterYears) return 0;
  // Where there is hardly anybody else, there is nobody to be overtaken by.
  return Math.min(hazardMax, hazardY + perShare * c.marketShare) * ramp(w) * (1 - emptiness(w, c.sectorId));
}

/** The stock market reads the news on the day everybody does: nobody sells after it at the price of before. */
function reprice(w: World, c: Company, before: number): void {
  if ((globalThis as { LAB_FIX?: boolean }).LAB_FIX) {
    // What it is worth today over what it was a moment ago: the cash in it is not discounted.
    const now = trueValuation(w, c);
    const business = now - balance(w, c.id) + c.debt;
    const was = Math.max(1, (business * before) / challengeOnPrice(w, c) + balance(w, c.id) - c.debt);
    if (c.listed && c.price !== null) c.price = Math.max(1, Math.round((c.price * now) / was));
    return;
  }
  if (c.listed && c.price !== null) c.price = Math.max(1, Math.round((c.price * challengeOnPrice(w, c)) / before));
}

/** Says something of the company to everybody, for good: in the log and in its story. */
function tell(w: World, c: Company, kind: 'challenged' | 'overtaken' | 'heldOff'): void {
  recordStory(w, c.id, kind);
  addNews(w, { kind, companyId: c.id, personId: null, data: { name: c.name } });
}

/**
 * Each 1 January: some of those long established see something new come for their
 * customers. Everybody can tell; the fall comes a year or two later, if nothing is done.
 */
export function stepChallengesYear(w: World): void {
  if (ramp(w) === 0) return;
  const { warningMonths, months, keep: [low, high] } = paramsOf(w).overtaken;
  for (const c of companiesById(w)) {
    const probability = chanceOfChallenge(w, c);
    if (probability === 0 || !chance(w, probability)) continue;
    const month = DAYS_PER_YEAR / 12;
    const fallsOn = w.day + Math.round(randInt(w, ...warningMonths) * month);
    const endsOn = fallsOn + Math.round(randInt(w, ...months) * month);
    c.challenge = { sinceDay: w.day, fallsOn, endsOn, keep: low + rand(w) * (high - low), fallen: false, answer: 0 };
    reprice(w, c, 1);
    tell(w, c, 'challenged');
  }
}

/** The month of a company that is being overtaken: the day its product is no longer the best, and the day it is over. */
export function stepChallengeMonth(w: World, c: Company): void {
  const { challenge } = c;
  if (challenge === undefined || w.day < challenge.fallsOn) return;
  if (challenge.answer >= 1) {
    const before = challengeOnPrice(w, c);
    delete c.challenge;
    reprice(w, c, before);
    tell(w, c, 'heldOff');
    return;
  }
  if (!challenge.fallen) {
    challenge.fallen = true;
    // The idea has had its day; the work done on it stays, for whoever looks after the product to build on.
    const kept = 1 - (1 - challenge.keep) * (1 - challenge.answer);
    c.quality = Math.max(LEAST_QUALITY, Math.min(c.quality, (c.quality - c.polish) * kept + c.polish));
    tell(w, c, 'overtaken');
  }
  // Nothing changes on the day the last customer leaves: the price has gone back to what the accounts say by itself.
  if (w.day >= challenge.endsOn && challengeOnPrice(w, c) === 1) delete c.challenge;
}
