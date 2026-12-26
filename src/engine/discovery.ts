/** How the player comes to know the character of others: by being beside them. What they know is `traitsSeen` (traits.ts), and is never lost. */
import { isMonthStart } from './calendar';
import { fameOf, fameStars } from './fame';
import { EXEC_AREAS } from './pay';
import { rolesOf } from './roles';
import { candidatesFor } from './team';
import { countIn, discover } from './traits';
import type { Day, Id, World } from './types';

/** A person beside the player in a company, and since when. */
interface Beside { id: Id; since: Day }

/** Those with whom the player works or sits, and since when they have been there together: those at the top of each company where they have a post. */
export function besidePlayer(w: World, me: Id): Beside[] {
  return rolesOf(w, me).filter(({ kind }) => kind !== 'shareholder').flatMap(({ companyId, sinceDay }): Beside[] => {
    const c = w.companies[companyId];
    if (c === undefined) return [];
    const execs = Object.values(c.execs).flatMap((exec) => (exec === null ? [] : [{ id: exec.personId, since: exec.sinceDay }]));
    const seats = (c.board?.seats ?? []).map((seat) => ({ id: seat.personId, since: seat.sinceDay }));
    return [{ id: c.ceoId, since: c.ceoSinceDay }, ...execs, ...seats].map(({ id, since }) => ({ id, since: Math.max(since, sinceDay) }));
  });
}

/** One trait of each of those who would come to the empty posts of the companies the player leads: of all of them, or only of those they lead since today. */
function discoverCandidates(w: World, me: Id, onlyNew: boolean): void {
  for (const { kind, companyId, sinceDay } of rolesOf(w, me)) {
    const c = w.companies[companyId];
    if (kind !== 'ceo' || c === undefined || (onlyNew && sinceDay !== w.day)) continue;
    for (const area of EXEC_AREAS) if (c.execs[area] === null) for (const id of candidatesFor(w, c, area, me)) discover(w, id, 1);
  }
}

/** After what the player has done: whoever has come to lead a company, or has founded one, looks for people there and then, and not only the day after. */
export function discoverAtOnce(w: World): void {
  if (w.playerId !== null && w.player?.gameOver === false && countIn(w)) discoverCandidates(w, w.playerId, true);
}

/**
 * What the day has let the player discover of others, in a game where traits count. One trait of whoever they work or sit with, and one more
 * for each full year together; on the first of the month, and on the day they come to lead a company, one of those who would come to its empty
 * posts; and, for good, the one that everybody knows of the famous people they have met.
 */
export function stepDiscovery(w: World): void {
  const { playerId: me, player } = w;
  if (me === null || player === null || player.gameOver || !countIn(w)) return;
  const { daysEach, fameStars: stars } = w.pack.params.traits.seen;
  for (const { id, since } of besidePlayer(w, me)) discover(w, id, 1 + Math.floor((w.day - since) / daysEach));
  const monthly = isMonthStart(w.day);
  discoverCandidates(w, me, !monthly);
  if (monthly) for (const key in player.met) if (fameStars(fameOf(w, Number(key))) >= stars) discover(w, Number(key), 1);
}

