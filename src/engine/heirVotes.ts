/**
 * Votes and seats on the day somebody dies, or leaves everything (R100). What they had said in the votes still open goes on being said: by whoever has had most of what they now vote with from them, and by who
 * sits in the seat that was theirs by right (`passSeatsOf`, board.ts). What they had not said the heirs may say. Asked of who dies before their estate moves, and said again once the boards have followed the
 * shares. Only of whose estate is divided (`estateRules`): of the others nothing is kept, as always.
 */
import { companiesDecidedBy, voiceIn, waysOf } from './blocs';
import { passRightsOf, passSeatsOf } from './board';
import { companiesOf } from './captable';
import { estateRules } from './estateTax';
import { aiVote, castVote, companiesWithAVote, pendingMotions, votersOf, weightOf } from './governance';
import { tellEstate } from './legacy';
import { aiBoardVote } from './meetings';
import { pactOf } from './pacts';
import { leaveHoldings } from './team';
import type { LeaveHow } from './team';
import type { Company, EstatePart, Id, Motion, World } from './types';

/** Of each company of which they had shares, or voted with some, the holders of those with which they voted; and what they had said to its shareholders. */
export interface Said { companyId: Id; holders: Id[]; votes: { motionId: Id; vote: 'yes' | 'no' }[] }

/** In whose hands are the shares of the company with which somebody votes: theirs and their holdings', and those of whoever is in a pact that they lead. */
function votedBy(w: World, c: Company, personId: Id): Id[] {
  if (voiceIn(w, c, personId) !== personId) return [];
  const people = pactOf(w, c, personId)?.memberIds ?? [personId];
  return [...new Set(people.flatMap((id) => waysOf(w, c, id).map(({ holderId }) => holderId)))];
}

export function saidByDead(w: World, personId: Id): Said[] {
  if (estateRules(w, w.persons[personId]!) === null) return [];
  return [...new Set([...companiesOf(w, personId), ...companiesDecidedBy(w, personId)])].sort((a, b) => a - b).map((companyId) => ({
    companyId, holders: votedBy(w, w.companies[companyId]!, personId),
    votes: pendingMotions(w, companyId).flatMap((m) => {
      const vote = m.status === 'open' && m.body === 'assembly' ? m.votes[personId] : undefined;
      return vote === undefined ? [] : [{ motionId: m.id, vote }];
    }),
  }));
}

/** How many shares each has had of that company from who has gone. */
const hadOf = (parts: readonly EstatePart[], companyId: Id): { personId: Id; shares: number }[] =>
  parts.flatMap(({ personId, shares }) => shares.filter(([id]) => id === companyId).map(([, n]) => ({ personId, shares: n })));

/** Who votes now with the shares with which the dead did, and how many of these each has: the most first. */
function heirsIn(w: World, c: Company, personId: Id, { holders }: Said, parts: readonly EstatePart[]): Map<Id, number> {
  const all = new Map<Id, number>();
  const add = (holderId: Id, shares: number) => {
    const voice = voiceIn(w, c, holderId);
    if (voice !== null && voice !== personId && shares > 0) all.set(voice, (all.get(voice) ?? 0) + shares);
  };
  const had = holders.includes(personId) ? hadOf(parts, c.id) : [];
  for (const { personId: heirId, shares } of had) add(heirId, shares);
  // What a holding, or who was in a pact with them, had is all there still; but not what these have just had from them.
  for (const id of holders) if (id !== personId) add(id, (c.shares[id] ?? 0) - (had.find((one) => one.personId === id)?.shares ?? 0));
  return new Map([...all].sort(([a, one], [b, other]) => other - one || a - b));
}

/** The shares have moved: who leads the holdings, rights to a seat won in a round, and seats, go with them, before whoever leaves gives up what is only theirs and the boards follow. */
export function passSeats(w: World, personId: Id, how: LeaveHow, said: readonly Said[], parts: readonly EstatePart[]): void {
  if (said.length > 0) leaveHoldings(w, personId, how);
  for (const one of said) {
    const c = w.companies[one.companyId];
    if (c === undefined) continue;
    passRightsOf(c, personId, hadOf(parts, c.id));
    passSeatsOf(w, c, personId, [...heirsIn(w, c, personId, one, parts).keys()]);
  }
}

/**
 * The heirs say what the dead had, where more than half of what they vote with has come from them and they had said nothing yet; whoever had shares of their own to say something else with says it, or has said
 * it. Then who is run by the game says what nobody has: unless somebody is still to be chosen as whom to go on, for it may be theirs to say (`haveTheirSay`).
 */
export function sayAgain(w: World, personId: Id, said: readonly Said[], parts: readonly EstatePart[]): void {
  for (const one of said) {
    const c = w.companies[one.companyId];
    if (c === undefined) continue;
    const heirs = heirsIn(w, c, personId, one, parts);
    for (const { motionId, vote } of one.votes) {
      const m = w.motions[motionId];
      if (m?.status !== 'open') continue;
      // Written, and not cast: it is counted tomorrow, as all that was said today.
      for (const [heirId, shares] of heirs) {
        const weight = weightOf(w, m, heirId);
        if (weight > 0 && 2 * shares > weight && m.votes[heirId] === undefined) m.votes[heirId] = vote;
      }
    }
  }
  if (w.playerId === null || (w.playerId !== personId && w.persons[w.playerId]?.deathDay === null)) haveTheirSay(w, parts);
}

/** Whether those who are run by the game have been asked already how they vote: they are on the day after it begins (`stepMotionsDay`). */
const isAsked = (w: World, m: Motion): boolean => m.status === 'open' && w.day > m.votingFromDay;

/** Heirs run by the game, and who sits for them, vote on what they were not there to be asked. */
function haveTheirSay(w: World, parts: readonly EstatePart[]): void {
  for (const { personId } of parts) {
    if (personId === w.playerId || w.persons[personId]?.deathDay !== null) continue;
    for (const companyId of companiesWithAVote(w, personId)) {
      for (const m of pendingMotions(w, companyId)) {
        if (!isAsked(w, m)) continue;
        for (const { voterId } of votersOf(w, m)) {
          const isTheirs = voterId === personId || (m.body === 'board' && w.companies[companyId]!.board!.seats.some((seat) => seat.personId === voterId && seat.holderId === personId));
          if (!isTheirs || m.status !== 'open' || m.votes[voterId] !== undefined) continue;
          const vote = m.body === 'board' ? aiBoardVote(w, m, voterId) : aiVote(w, m, voterId);
          if (vote !== null) castVote(w, m.id, voterId, vote);
        }
      }
    }
  }
}

/** Somebody else is played from now on: the other heirs say what they had waited to, and the player is told who leads the pacts in which they find themself. */
export function speakAfterPassage(w: World, parts: readonly EstatePart[]): void {
  haveTheirSay(w, parts);
  for (const { companyId, leadId, memberIds } of Object.values(w.pacts)) {
    if (memberIds.includes(w.playerId!)) tellEstate(w, 'pactLed', { personId: leadId === w.playerId ? null : leadId, companyId }, {});
  }
}
