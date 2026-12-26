/** The event log of the world. */
import { dayFromIso, ymd } from './calendar';
import { newId } from './ledger';
import type { Id, News, NewsKind, World } from './types';

/** Entries not about the player that are kept. */
const KEPT_ENTRIES = 5_000;

/** True if the event is about the player or a company they hold shares in, as of now. */
export function concernsPlayer(w: World, companyId: Id | null, personId: Id | null): boolean {
  const player = w.playerId;
  if (player === null) return false;
  if (personId === player) return true;
  return companyId !== null && (w.companies[companyId]?.shares[player] ?? 0) > 0;
}

/** Drops the oldest entry not about the player when there are too many. */
function trim(w: World): void {
  if (w.news.length - w.playerNewsCount <= KEPT_ENTRIES) return;
  w.news.splice(w.news.findIndex((n) => !n.concernsPlayer), 1);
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
/** What marks the life of a player, kept for ever: seats, exits, failures and listings. */
const MILESTONES: readonly NewsKind[] = [
  'seatChanged', 'acquired', 'ipo', 'bankrupt', 'liquidated', 'overtaken', 'playerYear', 'tieChanged',
];
/**
 * What is about the player in person and is forgotten all the same after those years: who asks for posts all their life
 * has thousands of answers. Not the posts lost, which are part of that life.
 */
const PASSING: readonly NewsKind[] = ['jobOffered', 'jobOfferClosed', 'applicationAnswered', 'shortOfCash', 'purchaseEnded', 'courseEnded'];
/** Of the ties made and ended so long ago, as many as are kept: the latest. */
const MOST_TIES = 100;
/** Keeps the ids of the yearly entries apart, by year and then company, and all of them from the other news that take none of the world's. */
const YEAR_SPAN = 2 ** 31, YEAR_NEWS = 2 ** 52 + 2 ** 51;

/** The shares of a company the player came by with that entry, if it says so. */
function boughtWith({ kind, data }: News): number {
  if (kind === 'playerTrade' && data.side === 'buy') return Number(data.shares) * Number(data.pricePerShare);
  return kind === 'playerAllotment' ? Number(data.paid) : 0;
}

/**
 * Each 1 January, of what is about the player and more than ten years old, only what
 * marked their life stays as it was: the first purchase of each company, seats, exits,
 * failures, posts lost, the latest ties. What they were offered or answered goes (`PASSING`); the rest becomes one entry a year for each company, dated the last day of the
 * year: dividends and their tax, what else was bought, what was sold and what the game sold
 * for them. Nothing is counted twice. It takes no id of
 * the world.
 */
export function foldPlayerNews(w: World): void {
  if (w.playerId === null) return;
  const from = dayFromIso(`${ymd(w.day).y - WHOLE_YEARS}-01-01`);
  let end = 0;
  while (end < w.news.length && w.news[end]!.day < from) end++;
  if (end === 0) return;

  const known = new Set<Id>();
  const kept: News[] = [];
  const years = new Map<number, News>();
  for (const n of w.news.slice(0, end)) {
    const bought = boughtWith(n);
    const { y: year } = ymd(n.day);
    if (!n.concernsPlayer) {
      kept.push(n);
      continue;
    }
    const isFirst = bought > 0 && !known.has(n.companyId!);
    if (isFirst) known.add(n.companyId!);
    // What stays whole is told once: it is in no sum.
    if (isFirst || MILESTONES.includes(n.kind) || (n.personId === w.playerId && !PASSING.includes(n.kind))) {
      kept.push(n);
      continue;
    }
    const sold = n.kind === 'playerTrade' && n.data.side === 'sell' ? Number(n.data.shares) * Number(n.data.pricePerShare) : 0;
    const [net, tax] = n.kind === 'playerDividend' ? [Number(n.data.net), Number(n.data.tax)] : [0, 0];
    const forced = n.kind === 'playerForcedSale' ? Number(n.data.amount) : 0;
    if (bought + sold + forced + net + tax === 0) continue;
    const id = -(YEAR_NEWS + year * YEAR_SPAN + n.companyId!);
    let entry = years.get(id);
    if (entry === undefined) {
      // Only what there was: there are thousands of these in a long game.
      const data = { year };
      entry = { id, day: dayFromIso(`${year}-12-31`), kind: 'playerYear', companyId: n.companyId, personId: null, data, concernsPlayer: true };
      years.set(id, entry);
    }
    for (const [key, amount] of Object.entries({ net, tax, bought, sold, forced })) {
      if (amount > 0) entry.data[key] = Number(entry.data[key] ?? 0) + amount;
    }
  }
  let ties = kept.filter(({ kind }) => kind === 'tieChanged').length;
  const told = kept.filter(({ kind }) => kind !== 'tieChanged' || ties-- <= MOST_TIES);
  // Those of a day stay in the order they came in, the summaries of its year after them.
  const folded = [...told, ...years.values()].sort((a, b) => a.day - b.day);
  w.news.splice(0, end, ...folded);
  w.playerNewsCount = w.news.reduce((n, entry) => n + (entry.concernsPlayer ? 1 : 0), 0);
}
