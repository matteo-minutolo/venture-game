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

/** By company, the holdings that have shares of it, ascending: asked of every company of the world, most of which have none, by whoever looks at one. Told of every change by captable.ts. */
const holders = new WeakMap<World, Map<Id, Id[]>>();
const NONE: readonly Id[] = [];
/** The world last asked about, and its companies: it is asked millions of times a year of the same. */
let last: { w: World; known: Map<Id, Id[]> } | null = null;

function holdersIn(w: World): Map<Id, Id[]> {
  if (last?.w === w) return last.known;
  let known = holders.get(w);
  if (known === undefined) {
    holders.set(w, known = new Map());
    for (const id of w.holdingIds) for (const one of w.holdings[id] ?? NONE) known.set(one, [...(known.get(one) ?? NONE), id]);
  }
  last = { w, known };
  return known;
}

/** The holdings among the holders of the company, ascending. */
export const holdingsIn = (w: World, companyId: Id): readonly Id[] => (w.holdingIds.length === 0 ? NONE : holdersIn(w).get(companyId) ?? NONE);

/** All that is under whoever was asked about last, at whatever level: of each of the news it is asked whether the player has a part. Undone by `noteHolder` when they, or a company under them, come to have shares of another or have none any more. */
let beneath: { w: World; personId: Id; all: Set<Id> } | null = null;

/** Whether somebody has a part of the company, by themself or through whatever companies have shares of one another. */
export function hasPartBeneath(w: World, personId: Id, companyId: Id): boolean {
  if (beneath?.w !== w || beneath.personId !== personId) {
    const all = new Set(w.holdings[personId] ?? NONE);
    for (const id of all) for (const under of w.holdings[id] ?? NONE) all.add(under);
    beneath = { w, personId, all };
  }
  return beneath.all.has(companyId);
}

/** That holder has come to have shares of the company, or has none any more. */
export function noteHolder(w: World, holderId: Id, companyId: Id, has: boolean): void {
  if (beneath?.w === w && (holderId === beneath.personId || beneath.all.has(holderId))) beneath = null;
  const known = isHoldingId(holderId) ? holders.get(w) : undefined;
  if (known === undefined) return;
  const others = (known.get(companyId) ?? NONE).filter((id) => id !== holderId);
  const now = has ? [...others, holderId].sort((a, b) => a - b) : others;
  if (now.length > 0) known.set(companyId, now);
  else known.delete(companyId);
}

/** Shares of that company have moved, or are about to: if it is a holding, whoever decided for it and for those under it may do so no more. */
export function forgetVoices(w: World, companyId: Id): void {
  if (isHoldingId(companyId)) voices.delete(w);
}
