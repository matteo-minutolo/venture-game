/** The event log of the world. */
import { newId } from './ledger';
import type { Id, News, World } from './types';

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
