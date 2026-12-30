/** The event log of the world. */
import { heldBy } from './blocs';
import { dayFromIso, ymd } from './calendar';
import { newId } from './ledger';
import { isOfPassage, reignsOf } from './reigns';
import type { Reign } from './reigns';
import { FAMILY_NEWS, HOUSE_NEWS } from './types';
import type { Id, News, NewsKind, World } from './types';
import { hasPartBeneath } from './voices';

/** Entries not about the player that are kept. */
const KEPT_ENTRIES = 5_000;

/** Whether some of the company is theirs, or they decide for some of it: by themself, or by however many holdings. */
export function hasPartOf(w: World, personId: Id, companyId: Id): boolean {
  const c = w.companies[companyId];
  if (c === undefined) return false;
  if ((c.shares[personId] ?? 0) > 0) return true;
  return w.holdingIds.length > 0 && (heldBy(w, c, personId) > 0 || hasPartBeneath(w, personId, companyId));
}

/** True if the event is about the player or a company of which they have a part, also through holdings, as of now. */
export function concernsPlayer(w: World, companyId: Id | null, personId: Id | null): boolean {
  const player = w.playerId;
  if (player === null) return false;
  if (personId === player) return true;
  return companyId !== null && hasPartOf(w, player, companyId);
}

/** Drops the oldest entry not about the player when there are too many. */
function trim(w: World): void {
  if (w.news.length - w.playerNewsCount <= KEPT_ENTRIES) return;
  const at = w.news.findIndex((n) => !n.concernsPlayer);
  // The first of all goes without moving the thousands after it.
  keepOfHouses(w, (at === 0 ? w.news.shift() : w.news.splice(at, 1)[0])!);
}

/** What is about the great families, once the log lets go of it, is kept apart for many years (`HouseParams.news.keptYears`): few lines, and what they tell goes on for longer than anything else. By day. */
function keepOfHouses(w: World, n: News): void {
  if (!(HOUSE_NEWS as readonly NewsKind[]).includes(n.kind)) return;
  let at = w.houseNews.length;
  while (at > 0 && w.houseNews[at - 1]!.day > n.day) at--;
  w.houseNews.splice(at, 0, n);
}

/**
 * Appends an event of today. Pass `aboutPlayer` when the cap table no longer
 * tells whether it concerns the player (the company is gone). Pass an `id` of its
 * own, below zero, for news that must not take one of the world's: ids number
 * everything that happens, and one more would change what follows.
 */
export function addNews(
  w: World,
  entry: Omit<News, 'id' | 'day' | 'concernsPlayer'>,
  aboutPlayer: boolean = concernsPlayer(w, entry.companyId, entry.personId),
  id?: Id,
): void {
  w.news.push({ ...entry, id: id ?? newId(w), day: w.day, concernsPlayer: aboutPlayer });
  if (aboutPlayer) w.playerNewsCount += 1;
  trim(w);
}

/** Years for which everything about the player is kept whole. */
const WHOLE_YEARS = 10;
/** What marks the life of a player, kept for ever: seats, exits, failures and listings, and holdings that begin and end. */
const MILESTONES: readonly NewsKind[] = [
  'seatChanged', 'acquired', 'ipo', 'bankrupt', 'liquidated', 'overtaken', 'playerYear', 'tieChanged', 'married', 'parted', 'childCame', 'relativeDied',
  'holdingFounded', 'holdingEnded',
];
/** What husband or wife has inherited, if it was much. */
const isFortune = ({ kind, data }: News): boolean => kind === 'spouseInherited' && data.large === 1;
/** Of what changes in a group, that somebody left with a branch of it. */
const isBreakUp = ({ kind, data }: News): boolean => kind === 'groupChanged' && data.what === 'branch';
/**
 * What is about the player in person and is forgotten all the same after those years: who asks for posts all their life
 * has thousands of answers. Not the posts lost, which are part of that life.
 */
const PASSING: readonly NewsKind[] = ['jobOffered', 'jobOfferClosed', 'applicationAnswered', 'shortOfCash', 'purchaseEnded', 'courseEnded'];
/** Of their own health what was serious marks a life, and the rest passes. */
const passes = ({ kind, data }: News): boolean => PASSING.includes(kind) || (kind === 'healthChanged' && data.condition !== 'serious' && data.condition !== 'lastStretch');
/** Of the ties made and ended so long ago, and of what happened in the family, as many as are kept: the latest of each. */
const MOST_TIES = 100, MOST_OF_FAMILY = 150;
/** Keeps the ids of the yearly entries apart, by year and then company, and all of them from the other news that take none of the world's. */
const YEAR_SPAN = 2 ** 31, YEAR_NEWS = 2 ** 52 + 2 ** 51;
/** And, of a year in which somebody else began to be played, that of who was before them from that of who came after. */
const PLAYED_SPAN = 2 ** 46;

/** The shares of a company the player came by with that entry, if it says so. */
function boughtWith({ kind, data }: News): number {
  if (kind === 'playerTrade' && data.side === 'buy') return Number(data.shares) * Number(data.pricePerShare);
  return kind === 'playerAllotment' ? Number(data.paid) : 0;
}

/**
 * Each 1 January, of what is about the player and more than ten years old, only what
 * marked their life stays as it was: the first purchase of each company, seats, exits,
 * failures, posts lost, the latest ties, weddings, births and deaths in the family. What they were offered or answered goes (`PASSING`); the rest becomes one entry a year for each company, dated the last day of the
 * year: dividends and their tax, what else was bought, what was sold and what the game sold
 * for them. In a year in which somebody died, or retired, there is one for each who was played, and that of who was before is
 * dated that day. Nothing is counted twice. It takes no id of the world.
 */
export function foldPlayerNews(w: World): void {
  if (w.playerId === null) return;
  const from = dayFromIso(`${ymd(w.day).y - WHOLE_YEARS}-01-01`);
  let end = 0;
  while (end < w.news.length && w.news[end]!.day < from) end++;
  if (end === 0) return;

  const known = new Set<string>(), reigns = reignsOf(w);
  /** Who was played then: what is told of who has gone stays as what is told of who is played. */
  const playedAt = (i: number): Reign | undefined => reigns.find(({ start, end }) => i >= start && i < end);
  /** How many of those played have ended their days in that year, from this one on: none, for who was played as it ended. */
  const endedIn = (year: number, reign: Reign | undefined): number => (reign === undefined ? 0 : reigns.slice(reigns.indexOf(reign)).filter(({ to }) => to !== null && ymd(to).y === year).length);
  const kept: News[] = [];
  const beforePassage = new Set<News>();
  const years = new Map<number, News>();
  for (const [i, n] of w.news.slice(0, end).entries()) {
    const bought = boughtWith(n);
    const { y: year } = ymd(n.day);
    if (!n.concernsPlayer) {
      kept.push(n);
      continue;
    }
    const reign = playedAt(i), played: Id = reign?.personId ?? w.playerId, purchase = `${played}:${n.companyId}`;
    const isFirst = bought > 0 && !known.has(purchase);
    if (isFirst) known.add(purchase);
    // What stays whole is told once: it is in no sum.
    if (isFirst || MILESTONES.includes(n.kind) || isBreakUp(n) || isFortune(n) || isOfPassage(w, n) || ((n.personId === played || n.personId === w.playerId) && !passes(n))) {
      kept.push(n);
      continue;
    }
    const sold = n.kind === 'playerTrade' && n.data.side === 'sell' ? Number(n.data.shares) * Number(n.data.pricePerShare) : 0;
    const [net, tax] = n.kind === 'playerDividend' ? [Number(n.data.net), Number(n.data.tax)] : [0, 0];
    const forced = n.kind === 'playerForcedSale' ? Number(n.data.amount) : 0;
    if (bought + sold + forced + net + tax === 0) {
      keepOfHouses(w, n);
      continue;
    }
    const ended = endedIn(year, reign), id = -(YEAR_NEWS + ended * PLAYED_SPAN + year * YEAR_SPAN + n.companyId!);
    let entry = years.get(id);
    if (entry === undefined) {
      // Only what there was: there are thousands of these in a long game.
      const data = { year };
      entry = { id, day: ended > 0 ? reign!.to! : dayFromIso(`${year}-12-31`), kind: 'playerYear', companyId: n.companyId, personId: null, data, concernsPlayer: true };
      years.set(id, entry);
      if (ended > 0) beforePassage.add(entry);
    }
    for (const [key, amount] of Object.entries({ net, tax, bought, sold, forced })) {
      if (amount > 0) entry.data[key] = Number(entry.data[key] ?? 0) + amount;
    }
  }
  const isOfFamily = ({ kind }: News) => (FAMILY_NEWS as readonly NewsKind[]).includes(kind);
  let ties = kept.filter(({ kind }) => kind === 'tieChanged').length;
  let ofFamily = kept.filter(isOfFamily).length;
  const told = kept.filter((n) => (n.kind === 'tieChanged' ? ties-- <= MOST_TIES : !isOfFamily(n) || ofFamily-- <= MOST_OF_FAMILY));
  // Those of a day stay in the order they came in, the summaries of its year after them; but of who has gone that day it is told before that they have.
  const folded = [...told, ...years.values()].sort((a, b) => a.day - b.day || Number(beforePassage.has(b)) - Number(beforePassage.has(a)));
  w.news.splice(0, end, ...folded);
  w.playerNewsCount = w.news.reduce((n, entry) => n + (entry.concernsPlayer ? 1 : 0), 0);
}
