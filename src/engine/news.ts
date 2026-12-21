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

/** Drops the oldest entries over the limit, never those about the player. */
function trim(w: World): void {
  if (w.news.length <= KEPT_ENTRIES) return;
  let excess = -KEPT_ENTRIES;
  for (const n of w.news) if (!n.concernsPlayer) excess++;
  if (excess <= 0) return;
  w.news = w.news.filter((n) => n.concernsPlayer || excess-- <= 0);
}

/**
 * Appends an event of today. Pass `aboutPlayer` when the cap table no longer
 * tells whether it concerns the player (the company is gone).
 */
export function addNews(
  w: World,
  entry: Omit<News, 'id' | 'day' | 'concernsPlayer'>,
  aboutPlayer: boolean = concernsPlayer(w, entry.companyId, entry.personId),
): void {
  w.news.push({ ...entry, id: newId(w), day: w.day, concernsPlayer: aboutPlayer });
  trim(w);
}
