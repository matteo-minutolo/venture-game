/**
 * Relatives who vote as one: a pact on a company, or on a holding and so on all that is under it. Counted as one holder with the sum of the shares, in blocs.ts and nowhere else: of who leads it the others say
 * the vote, and the seats are named by them. It is a pact on votes alone: nobody sells, gives or puts in a holding what is another's, nor sees more of the company, nor counts it as worth something of theirs.
 */
import { syncBoard } from './board';
import { opinionOf, seenOpinion } from './bonds';
import { addMonths } from './calendar';
import { votesMoved } from './inOrder';
import { isMinor, relationOf } from './kin';
import { tellEstate } from './legacy';
import type { PactLeft } from './legacy';
import { judgeHolding } from './partners';
import type { CommandResult, Company, Day, ErrorCode, Id, Pact, PactCommand, World } from './types';
import { forgetVoices } from './voices';
import { newWorkId } from './workIds';

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** By company, the pacts on it, kept beside the very record they are read from and never saved: it is asked at every vote of every company, and of nearly all there is none. Written and ended here alone (`write`, `erase`). */
const byCompany = new WeakMap<World['pacts'], Map<Id, Pact[]>>();
const NONE: readonly Pact[] = [];

/** The pacts on that company, the first agreed first. */
export function pactsOn(w: World, companyId: Id): readonly Pact[] {
  let known = byCompany.get(w.pacts);
  if (known === undefined) {
    byCompany.set(w.pacts, known = new Map());
    for (const pact of Object.values(w.pacts)) known.set(pact.companyId, [...(known.get(pact.companyId) ?? NONE), pact]);
  }
  return known.size === 0 ? NONE : known.get(companyId) ?? NONE;
}
function write(w: World, pact: Pact): void {
  const others = pactsOn(w, pact.companyId);
  w.pacts[pact.id] = pact;
  byCompany.get(w.pacts)!.set(pact.companyId, [...others, pact]);
}
function erase(w: World, { id, companyId }: Pact): void {
  const others = pactsOn(w, companyId).filter((one) => one.id !== id);
  delete w.pacts[id];
  if (others.length > 0) byCompany.get(w.pacts)!.set(companyId, others);
  else byCompany.get(w.pacts)!.delete(companyId);
}

/** The pact in which that holder is on the company; null if none. */
export const pactOf = (w: World, { id }: Pick<Company, 'id'>, holderId: Id): Pact | null => pactsOn(w, id).find(({ memberIds }) => memberIds.includes(holderId)) ?? null;

/** Who leads those: who led them, if still one of them; or else who has the most shares. */
function leaderOf(leadId: Id, memberIds: readonly Id[], shares: Record<Id, number>): Id {
  return memberIds.includes(leadId) ? leadId : memberIds.reduce((most, id) => ((shares[id] ?? 0) > (shares[most] ?? 0) ? id : most));
}

/** Whom the pact binds with those shares, and who leads them: whoever has none is out of it from that moment, before anybody writes it down. Null for fewer than two. */
export function boundBy(pact: Pact, shares: Record<Id, number>): Pick<Pact, 'leadId' | 'memberIds'> | null {
  const memberIds = pact.memberIds.filter((id) => (shares[id] ?? 0) > 0);
  return memberIds.length < 2 ? null : { leadId: leaderOf(pact.leadId, memberIds, shares), memberIds };
}

// ---- To make one

/** Until when, not included, the player and that relative may not be in a pact again, for one of the two has gone out of one or ended it (R236); null if they may. */
export function pactAgainOn(w: World, memberId: Id): Day | null {
  const since = w.player?.pactsLeft?.[memberId];
  if (since === undefined) return null;
  const again = addMonths(since, 12 * w.pack.params.estate.pact.againYears);
  return w.day < again ? again : null;
}

/** Whoever goes out of one, or ends it, is not in another with the same people for a while: a majority is not borrowed for one vote. Kept of the player, who alone asks for any. */
function noteLeft(w: World, others: readonly Id[]): void {
  if (w.player != null && others.length > 0) w.player.pactsLeft = { ...w.player.pactsLeft, ...Object.fromEntries(others.map((id) => [id, w.day])) };
}

/**
 * Why that relative would not be in a pact on the company with the player; null if they would. Whoever is not of age agrees to nothing; and never who has the name of a real person. They answer by what the
 * player can tell they think of them, so that the page says it before, and a no tells nothing of what is hidden (R178); whoever has never met them is doubtful. Whether they stay is another matter.
 */
export function pactBlock(w: World, playerId: Id, companyId: Id, memberId: Id): 'notAllowed' | 'hasPact' | 'pactLately' | 'notMet' | 'wontAgree' | null {
  const c = w.companies[companyId], relation = relationOf(w, playerId, memberId);
  const isThere = w.persons[memberId]?.deathDay === null && !isMinor(w, memberId) && w.identities?.personIds.includes(memberId) !== true;
  if (c === undefined || !isThere || relation === null || relation === 'former' || (c.shares[memberId] ?? 0) === 0) return 'notAllowed';
  if (pactOf(w, c, memberId) !== null) return 'hasPact';
  if (pactAgainOn(w, memberId) !== null) return 'pactLately';
  const thinks = seenOpinion(w, memberId);
  if (thinks === null) return 'notMet';
  return thinks.value >= w.pack.params.estate.pact.joinFrom ? null : 'wontAgree';
}

function offer(w: World, playerId: Id, companyId: Id, asked: readonly Id[]): CommandResult {
  const c = w.companies[companyId];
  if (c === undefined) return refuse('notFound');
  if (!Array.isArray(asked) || asked.length === 0 || new Set(asked).size < asked.length || (c.shares[playerId] ?? 0) === 0) return refuse('notAllowed');
  if (pactOf(w, c, playerId) !== null) return refuse('hasPact');
  for (const id of asked) {
    const block = pactBlock(w, playerId, companyId, id);
    if (block !== null) return refuse(block);
  }
  bind(w, c, playerId, [playerId, ...asked]);
  for (const personId of asked) tellEstate(w, 'pactMade', { personId, companyId }, {});
  follow(w, c);
  return OK;
}

/** Writes it, before anybody is told: the two take a number each, by which later answers are drawn. */
function bind(w: World, c: Company, leadId: Id, memberIds: readonly Id[]): void {
  write(w, { id: newWorkId(w), companyId: c.id, leadId, memberIds: [...memberIds].sort((a, b) => a - b), since: w.day, until: addMonths(w.day, 12 * w.pack.params.estate.pact.years) });
}
/** They vote as one on the company from today, as `leadId`, who is one of them, says; who may be in it with whom has been asked. */
export function agreeOn(w: World, c: Company, leadId: Id, memberIds: readonly Id[]): void {
  bind(w, c, leadId, memberIds);
  follow(w, c);
}

export function carryOutPact(w: World, playerId: Id, cmd: PactCommand): CommandResult {
  if (cmd.c === 'offerPact') return offer(w, playerId, cmd.companyId, cmd.memberIds);
  const pact = Object.hasOwn(w.pacts, cmd.pactId) ? w.pacts[cmd.pactId] : undefined;
  if (pact?.memberIds.includes(playerId) !== true) return refuse('notAllowed');
  // It is theirs, whoever else is in it: without who has asked for it there is none.
  noteLeft(w, pact.memberIds.filter((id) => id !== playerId));
  if (pact.leadId === playerId) end(w, pact, true);
  else leave(w, pact, playerId, 'chose');
  return OK;
}

// ---- As it goes on

/** The votes of the company are counted otherwise from now on: its board follows, if it is not voting, and those under it; and of a holding it is seen at once whether its holders still disagree. */
function follow(w: World, c: Company): void {
  forgetVoices(w, c.id);
  votesMoved(c);
  judgeHolding(w, c);
  syncBoard(w, c);
}

/** Nobody is bound any more. */
function end(w: World, pact: Pact, isTold: boolean): void {
  erase(w, pact);
  if (isTold) tellEstate(w, 'pactOver', { companyId: pact.companyId }, {});
  const c = w.companies[pact.companyId];
  if (c !== undefined) follow(w, c);
}

/** Those who are in it have fallen out: of one that is none of the player's, who hears nothing of it. */
export const endPact = (w: World, pact: Pact): void => end(w, pact, false);

/** They are out of it. With one left it ends; one that they led is led by who has the most shares of the others. The player is told of those they are in, and hears nothing of the others. */
function leave(w: World, pact: Pact, personId: Id, why: PactLeft): void {
  if (w.pacts[pact.id] !== pact || !pact.memberIds.includes(personId)) return;
  const c = w.companies[pact.companyId]!, { playerId } = w, wasIn = playerId !== null && pact.memberIds.includes(playerId);
  pact.memberIds = pact.memberIds.filter((id) => id !== personId);
  if (wasIn && personId !== playerId && (why === 'esteem' || why === 'sold')) noteLeft(w, [personId]);
  if (wasIn && personId === playerId && why === 'sold') noteLeft(w, pact.memberIds);
  // What the player has done themself they know.
  if (wasIn && personId !== playerId) tellEstate(w, 'pactLeft', { personId, companyId: c.id }, { why });
  if (pact.memberIds.length < 2) return end(w, pact, wasIn);
  const leadId = leaderOf(pact.leadId, pact.memberIds, c.shares);
  if (leadId !== pact.leadId) {
    pact.leadId = leadId;
    if (wasIn && personId !== playerId) tellEstate(w, 'pactLed', { personId: leadId === playerId ? null : leadId, companyId: c.id }, {});
  }
  follow(w, c);
}

/** Each month: who thinks too little of who leads it leaves; and one whose years are over goes on for as many. */
export function stepPactsMonth(w: World): void {
  const { years, leaveBelow } = w.pack.params.estate.pact, left = w.player?.pactsLeft;
  for (const key in left) if (pactAgainOn(w, Number(key)) === null) delete left[Number(key)];
  if (left !== undefined && Object.keys(left).length === 0) delete w.player!.pactsLeft;
  for (const pact of Object.values(w.pacts)) {
    // The player leaves by saying so, whatever they think.
    for (const id of pact.memberIds) if (id !== pact.leadId && id !== w.playerId && opinionOf(w, id, pact.leadId) < leaveBelow) leave(w, pact, id, 'esteem');
    if (w.pacts[pact.id] === undefined || w.day < pact.until) continue;
    pact.until = addMonths(pact.until, 12 * years);
    if (w.playerId !== null && pact.memberIds.includes(w.playerId)) tellEstate(w, 'pactRenewed', { companyId: pact.companyId }, { n: years });
  }
}

/** They leave every pact they are in: they have died, or left everything. */
export function leavePactsOf(w: World, personId: Id, why: PactLeft): void {
  for (const pact of Object.values(w.pacts)) if (pact.memberIds.includes(personId)) leave(w, pact, personId, why);
}

/** After each command and each day: who has no more shares of the company is in no pact on it, nor who is no more of the family of who leads it. */
export function tidyPacts(w: World): void {
  for (const pact of Object.values(w.pacts)) {
    for (const personId of pact.memberIds) if ((w.companies[pact.companyId]?.shares[personId] ?? 0) === 0) leave(w, pact, personId, 'sold');
    for (const personId of pact.memberIds) {
      if (personId === pact.leadId) continue;
      const relation = relationOf(w, pact.leadId, personId);
      if (relation === null || relation === 'former') leave(w, pact, personId, 'parted');
    }
  }
}

/** The company is no more, and nor are the pacts on it. */
export function endPactsOn(w: World, companyId: Id): void {
  for (const pact of pactsOn(w, companyId)) erase(w, pact);
}
