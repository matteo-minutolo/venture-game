/** Companies whose cash is below zero, for the player who has something to lose: told on the first day, with what it takes to get out of it. */
import { addMonths, ymd } from './calendar';
import { companiesOf } from './captable';
import { foundedOf } from './founded';
import { estimate, eyesOn } from './knowledge';
import { balance } from './ledger';
import type { Cents, Company, Day, Id, World } from './types';
import { addWorkNews } from './workIds';

/** Why the end of the company matters to the player: they founded it, or have more than half of it; null if neither. */
export function mineIs(w: World, c: Company): 'founded' | 'most' | null {
  if (w.playerId === null) return null;
  if (foundedOf(w, c.id) !== null) return 'founded';
  return 2 * (c.shares[w.playerId] ?? 0) > c.sharesOutstanding ? 'most' : null;
}

export interface Red {
  /** What it takes to get back to zero: exact for who sees its accounts, enough by the estimate for the others; null if that does not tell. */
  missing: Cents | null;
  /** The day on which it fails if it is still below zero; later if it is raising capital then. */
  failsDay: Day;
}

/** Of a company below zero that the player leads, founded or has most of; null otherwise. */
export function redOf(w: World, obs: Id, c: Company): Red | null {
  if (obs !== w.playerId || balance(w, c.id) >= 0 || (c.ceoId !== obs && mineIs(w, c) === null)) return null;
  const { low } = estimate(w, eyesOn(w, obs, c), c, 'cash');
  // Each month closed below zero counts, and the last of them ends it (`stepDistressMonth`).
  const closings = Math.max(1, w.pack.params.distressGraceMonths - c.distressMonths);
  return { missing: low < 0 ? Math.ceil(-low) : null, failsDay: addMonths(w.day - ymd(w.day).d + 1, closings) };
}

/** At the end of each day: tells of each company of theirs that is below zero and was not. */
export function stepRedDay(w: World): void {
  const { player, playerId } = w;
  if (!player || playerId === null || player.gameOver) return;
  const ids = new Set([...companiesOf(w, playerId), ...Object.keys(player.founded ?? {}).map(Number)]);
  const red = [...ids].filter((id) => {
    const c = w.companies[id];
    return c !== undefined && balance(w, id) < 0 && mineIs(w, c) !== null;
  }).sort((a, b) => a - b);
  for (const id of red) {
    if (!player.inRed?.includes(id)) addWorkNews(w, { kind: 'shortOfCash', companyId: id, personId: playerId, data: { belowZero: 1 } }, true);
  }
  if (red.length > 0) player.inRed = red;
  else delete player.inRed;
}
