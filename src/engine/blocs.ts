/**
 * Who decides on the shares that a company has: whoever has more than half of it, by themself or through others, and so on up to a person, a fund or nobody. Every limit
 * that is somebody's holds for all that speaks with their voice, and a majority may be made of what they have themself and through several holdings. Relatives in a pact on a
 * company count there as one holder, who leads it (pacts.ts): for its votes alone, and not for what is in the hands of each (`waysOf`, `heldBy`).
 */
import { controllerOf } from './board';
import { companiesOf } from './captable';
import { isHoldingId } from './holdingIds';
import { isHolding } from './holdings';
import { boundBy, pactOf } from './pacts';
import { rolesOf } from './roles';
import { PUBLIC } from './types';
import type { Company, Holding, Id, World } from './types';
import { holdingsIn, keptVoice } from './voices';

/**
 * Who decides how the shares of that holder are voted: themself for whoever is no holding; for one, who has more than half of it, with all that answers to them, all the way up; or else
 * who leads it, if it is theirs to decide (`mayDecide`). Null if nobody does: nobody has put there who leads it, or its holders disagree (`blockedSince`), here or in the holding that has most of it. Never another holding.
 */
export function voiceOf(w: World, holderId: Id): Id | null {
  const c = w.companies[holderId];
  return c === undefined || !isHolding(c) ? holderId : keptVoice(w, c, (asked) => climb(w, c, new Map(), asked));
}

/** `known`: who decides for those already climbed, each once however many ways there are up; nobody, for one that leads back to itself. */
function climb(w: World, c: Company & { holding: Holding }, known: Map<Id, Id | null>, asked: (c: Company) => void): Id | null {
  const before = known.get(c.id);
  if (before !== undefined) return before;
  asked(c);
  known.set(c.id, null);
  if (c.holding.blockedSince !== null) return null;
  const by = gathered(w, c.id, holdingsIn(w, c.id), c.shares, (id) => climb(w, w.companies[id] as Company & { holding: Holding }, known, asked));
  const controller = controllerOf(by, c.sharesOutstanding);
  // Whoever has most of it may be a holding on which nobody decides: then nobody does on this one either.
  const voice = controller !== null ? (isHoldingId(controller) ? null : controller) : w.persons[c.ceoId] !== undefined && mayDecide(c, by) ? c.ceoId : null;
  known.set(c.id, voice);
  return voice;
}

/**
 * Whether who leads a holding decides for it where nobody has more than half: nobody has more of it than they have, or they have been voted in (R211). Of the public nobody asks:
 * where it has more than half, who leads goes on until the board sends them away, as in any listed company.
 */
function mayDecide(c: Company & { holding: Holding }, by: Record<Id, number>): boolean {
  if (c.holding.votedIn === c.ceoId || 2 * (by[PUBLIC] ?? 0) > c.sharesOutstanding) return true;
  const theirs = by[c.ceoId] ?? 0;
  return theirs > 0 && Object.keys(by).every((key) => Number(key) === PUBLIC || by[Number(key)]! <= theirs);
}

/** Whether nobody decides for the holding until its holders have voted for somebody: none has more than half, and who leads it has neither the largest part nor their vote. */
export const isHeadless = (w: World, c: Company): boolean => {
  if (!isHolding(c) || c.holding.blockedSince !== null) return false;
  const by = blocOf(w, c);
  return controllerOf(by, c.sharesOutstanding) === null && !mayDecide(c, by);
};

/** Those shares of the company by who decides on them, where `through` are the holdings that have some; the very same object where none has any and nobody is in a pact. Those on which nobody decides stay with the holding that has them. */
function gathered(w: World, companyId: Id, through: readonly Id[], shares: Record<Id, number>, voice: (holdingId: Id) => Id | null): Record<Id, number> {
  return agreed(w, companyId, shares, inHand(through, shares, voice));
}

/** The same with those of whoever is in a pact on the company given to who leads it, those of their holdings too. */
function agreed(w: World, companyId: Id, shares: Record<Id, number>, by: Record<Id, number>): Record<Id, number> {
  let all = by;
  for (const key in w.pacts) {
    const bound = w.pacts[key]!.companyId === companyId ? boundBy(w.pacts[key]!, shares) : null;
    if (bound === null) continue;
    if (all === by) all = { ...by };
    for (const id of bound.memberIds) {
      if (id === bound.leadId || all[id] === undefined) continue;
      all[bound.leadId] = (all[bound.leadId] ?? 0) + all[id];
      delete all[id];
    }
  }
  return all;
}

/** Those shares by in whose hands they are, whoever they vote with. */
function inHand(through: readonly Id[], shares: Record<Id, number>, voice: (holdingId: Id) => Id | null): Record<Id, number> {
  if (through.length === 0) return shares;
  const by: Record<Id, number> = {};
  // The others first, as they are: to take out of a copy what is counted elsewhere would make it slow to read.
  for (const key in shares) if (!isHoldingId(Number(key))) by[key as unknown as Id] = shares[key as unknown as Id]!;
  for (const id of through) {
    const who = voice(id) ?? id;
    by[who] = (by[who] ?? 0) + shares[id]!;
  }
  return by;
}

/** The holdings among those holders, whatever the shares are: today's, or what they would be. */
const holdingsAmong = (w: World, shares: Record<Id, number>): readonly Id[] => (w.holdingIds.length === 0 ? [] : Object.keys(shares).map(Number).filter(isHoldingId));

/** Those shares of the company, today's or what they would be, by who decides on them (`voiceIn`). */
export const byVoice = (w: World, companyId: Id, shares: Record<Id, number>): Record<Id, number> => gathered(w, companyId, holdingsAmong(w, shares), shares, (id) => voiceOf(w, id));

/** Who has shares of the company in their hands, by themself or through holdings, and how many: relatives in a pact each their own, for what is won or lost on them is theirs (`heldBy`). */
export const byHand = (w: World, c: Company): Record<Id, number> => inHand(holdingsIn(w, c.id), c.shares, (id) => voiceOf(w, id));

/** Who decides how the shares that holder has of the company are voted: who decides for the holder (`voiceOf`), or who leads the pact in which these are on it. Null if nobody does. */
export function voiceIn(w: World, { id, shares }: Pick<Company, 'id' | 'shares'>, holderId: Id): Id | null {
  const voice = voiceOf(w, holderId), pact = voice === null ? null : pactOf(w, { id }, voice);
  const bound = pact === null ? null : boundBy(pact, shares);
  return bound?.memberIds.includes(voice!) === true ? bound.leadId : voice;
}

/** The shares of the company by who decides on them; its very `shares` where no holding has any. */
export const blocOf = (w: World, c: Company): Record<Id, number> => gathered(w, c.id, holdingsIn(w, c.id), c.shares, (id) => voiceOf(w, id));

/** In whose hands somebody has shares of the company that are theirs to buy and sell, and how many: themself first, then holdings by ascending id. Never those of who is in a pact with them. */
export function waysOf(w: World, c: Company, personId: Id): { holderId: Id; shares: number }[] {
  const own = isHoldingId(personId) ? 0 : c.shares[personId] ?? 0;
  return [
    ...(own > 0 ? [{ holderId: personId, shares: own }] : []),
    ...holdingsIn(w, c.id).flatMap((id) => (voiceOf(w, id) === personId ? [{ holderId: id, shares: c.shares[id]! }] : [])),
  ];
}

/** On how many shares of the company somebody votes: their own, those of their holdings, and those of who is in a pact that they lead; none if somebody else leads it. */
export function decidedBy(w: World, c: Company, personId: Id): number {
  const pact = pactOf(w, c, personId), bound = pact === null ? null : boundBy(pact, c.shares);
  if (bound?.memberIds.includes(personId) !== true) return heldBy(w, c, personId);
  return bound.leadId === personId ? bound.memberIds.reduce((sum, id) => sum + heldBy(w, c, id), 0) : 0;
}

/** How many shares of the company are in somebody's hands, their own and those of their holdings; of a holding none, for it has no mind of its own. */
export function heldBy(w: World, c: Company, personId: Id): number {
  if (holdingsIn(w, c.id).length === 0) return isHoldingId(personId) ? 0 : c.shares[personId] ?? 0;
  return waysOf(w, c, personId).reduce((sum, { shares }) => sum + shares, 0);
}

/** The holdings that somebody decides for, ascending: looked for only among those of which they have shares, or that they lead, and what is under these. Asked every day of the player. */
export function holdingsDecidedBy(w: World, personId: Id): Id[] {
  if (w.holdingIds.length === 0) return [];
  const near = new Set([...(w.holdings[personId] ?? []), ...rolesOf(w, personId).filter(({ kind }) => kind === 'ceo').map(({ companyId }) => companyId)].filter(isHoldingId));
  for (const id of near) for (const under of w.holdings[id] ?? []) if (isHoldingId(under)) near.add(under);
  return [...near].filter((id) => voiceOf(w, id) === personId).sort((a, b) => a - b);
}

/** The companies on whose shares somebody decides, those of their own and those of their holdings, ascending. */
export function companiesDecidedBy(w: World, personId: Id): Id[] {
  const own = companiesOf(w, personId);
  const through = holdingsDecidedBy(w, personId);
  if (through.length === 0) return own;
  return [...new Set([...own, ...through.flatMap((id) => companiesOf(w, id))])].sort((a, b) => a - b);
}

/** Whether nobody decides on the shares of that holder, which then does not vote; never for a person or a fund. */
export const isMute = (w: World, holderId: Id): boolean => voiceOf(w, holderId) === null;

/** Whether the player decides for that holding, and may act for it and through it. */
export const isTheirs = (w: World, playerId: Id, holdingId: Id): boolean => {
  const c = w.companies[holdingId];
  return c !== undefined && isHolding(c) && voiceOf(w, holdingId) === playerId;
};
