/**
 * Who decides for each holding, kept beside the world and never saved: a chain is walked once, and asked about for every vote, seat and limit. All of it is forgotten when
 * shares of a holding move (captable.ts); what else it hangs on, who leads the holdings on the way, whether they were voted in and whether their holders disagree, is looked at each time.
 */
import { isHoldingId } from './holdingIds';
import type { Company, Id, World } from './types';

/** `on`: the holdings that were asked, who led each and whether nobody decided for it. */
interface Kept { voice: Id | null; on: { c: Company; ceoId: Id; votedIn: Id | undefined; isBlocked: boolean }[] }

const voices = new WeakMap<World, Map<Id, Kept>>();

const isBlocked = (c: Company) => c.holding !== undefined && c.holding.blockedSince !== null;

/** Who decides for the holding, from memory or by `walk`, which is told where to write down each holding it asks. */
export function keptVoice(w: World, c: Company, walk: (asked: (c: Company) => void) => Id | null): Id | null {
  let known = voices.get(w);
  if (known === undefined) voices.set(w, known = new Map());
  const before = known.get(c.id);
  if (before !== undefined && before.on.every((one) => w.companies[one.c.id] === one.c && one.c.ceoId === one.ceoId && one.c.holding?.votedIn === one.votedIn && isBlocked(one.c) === one.isBlocked)) return before.voice;
  const on: Kept['on'] = [];
  const voice = walk((one) => on.push({ c: one, ceoId: one.ceoId, votedIn: one.holding?.votedIn, isBlocked: isBlocked(one) }));
  known.set(c.id, { voice, on });
  return voice;
}

/** Shares of that company have moved, or are about to: if it is a holding, whoever decided for it and for those under it may do so no more. */
export function forgetVoices(w: World, companyId: Id): void {
  if (isHoldingId(companyId)) voices.delete(w);
}
