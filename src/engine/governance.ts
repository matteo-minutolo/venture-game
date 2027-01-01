/**
 * Motions of the two bodies of a company: the shareholders, who vote by shares, and
 * the board, which votes by heads, meets each quarter and has a Chair. Opening, voting
 * and resolution; outcomes are not applied here: the daily tick does that with the
 * motions returned by `stepMotionsDay`. Everybody, the player included, votes the same way.
 */
import { leansTowards, likingOf, tiltOf } from './bonds';
import { blocOf, byVoice, companiesDecidedBy, decidedBy, heldBy, isHeadless, voiceIn, voiceOf } from './blocs';
import { controllerOf } from './board';
import { monthsOfCash } from './founding';
import { nextQuarterStart, yearsBetween } from './calendar';
import { companiesOf, holdersOf, isFounder } from './captable';
import { fameOf } from './fame';
import { foundedOf, paidBy } from './founded';
import { isHoldingId } from './holdingIds';
import { isHolding, throughValue } from './holdings';
import { dearestEven, FAIR_WITHIN, isEvenPrice, publicWorth } from './fairPrice';
import { answeredBefore, isAgainstLeader, suitsThem } from './partners';
import { isUnevenMerger, lostByDeals } from './ownDeals';
import { suitsOthers } from './faces';
import { isByIdea } from './ideaWorth';
import { aiEstimateValue } from './investors';
import { averagePersonStars, estimate, growthTrend, stars } from './knowledge';
import { balance, newId } from './ledger';
import { holdsUpSector } from './longRun';
import { playerOf } from './playerBooks';
import { isInHand } from './kin';
import { isPlayersCare } from './red';
import { noteVote } from './remembered';
import { directorsOf, hasDirectors, holdsPost, rolesOf, seatOf } from './roles';
import { leverOf } from './traits';
import { PUBLIC, RESHAPES, WORLD } from './types';
import type { Company, ExecArea, Id, Motion, MotionBody, MotionKind, MotionResult, RelatedDeal, Reshape, RoleKind, VoidWhy, World } from './types';
import { companyOf, insertAscending } from './util';
import { annualProfit } from './valuation';

const RETENTION_DAYS = 365;
/** What a founder still running the company wants on top of its value to sell it. */
const FOUNDER_CEO_PREMIUM = 0.2;

/** The majority each kind of motion needs. */
export const THRESHOLDS: Record<MotionKind, Motion['threshold']> = {
  acquisition: 'twoThirds',
  capitalIncrease: 'twoThirds',
  ipo: 'twoThirds',
  liquidation: 'twoThirds',
  seekSale: 'twoThirds',
  dividend: 'simple',
  replaceCeo: 'simple',
  course: 'simple',
  ceoPay: 'simple',
  electChair: 'simple',
  acquire: 'simple',
  appointIndependent: 'simple',
  revokeIndependent: 'simple',
  related: 'simple',
  reshape: 'twoThirds',
  face: 'simple',
};

/** What the board decides, where there is one. */
export const BOARD_KINDS: readonly MotionKind[] =
  ['replaceCeo', 'capitalIncrease', 'dividend', 'course', 'ceoPay', 'electChair', 'acquire'];
/** What only a board decides: where there is none, the CEO or the founders see to it without a vote. */
const BOARD_ONLY: readonly MotionKind[] = ['course', 'ceoPay', 'electChair', 'acquire'];
/** The place of each kind among the items a board carries out on the same day, as a Chair run by the game orders them. */
const ORDER: Partial<Record<MotionKind, number>> = {
  replaceCeo: 0, electChair: 1, capitalIncrease: 2, acquire: 3, course: 4, ceoPay: 5, dividend: 6,
};
/** The kinds that are about whoever leads the company when they are opened. */
const ABOUT_CEO: readonly MotionKind[] = ['replaceCeo', 'ceoPay'];

/** The kinds about people: who leads the company, who chairs its board, who sits there by nobody's right. */
const ABOUT_PEOPLE: readonly MotionKind[] = ['replaceCeo', 'electChair', 'appointIndependent', 'revokeIndependent'];
/** The kinds the head of finance answers for besides the CEO. */
const OF_FINANCE: readonly MotionKind[] = ['capitalIncrease', 'dividend'];

type Outcome = 'passed' | 'rejected';

/** Whether they hold shares of the company, or of others through which they have a part of it, however many there are between. */
export function isInvestedIn(w: World, personId: Id, companyId: Id, seen = new Set<Id>()): boolean {
  const c = w.companies[companyId];
  if (c === undefined || seen.has(companyId)) return false;
  if ((c.shares[personId] ?? 0) > 0) return true;
  // Companies may hold one another in a circle.
  seen.add(companyId);
  return Object.keys(c.shares).some((holderId) => isInvestedIn(w, personId, Number(holderId), seen));
}

/**
 * Whether somebody would gain by what is paid for the company, whoever pays it: they have a part of
 * it, directly or through other companies, or a post there.
 */
export function hasInterestIn(w: World, personId: Id, companyId: Id): boolean {
  return w.companies[companyId] !== undefined && (holdsPost(w, personId, companyId) || isInvestedIn(w, personId, companyId));
}

/**
 * Whether that director may not vote on the item, because it is a deal of the player with
 * themself: to buy a company in which they have an interest, or their own pay as CEO, where they
 * have asked for it or would keep it from being cut. The same for whoever sits in their right.
 */
export function isConflicted(w: World, m: Motion, directorId: Id): boolean {
  const player = w.playerId;
  if (player === null || m.body !== 'board' || (m.kind !== 'acquire' && m.kind !== 'ceoPay')) return false;
  const c = w.companies[m.companyId];
  if (c === undefined || (directorId !== player && seatOf(c, directorId)?.holderId !== player)) return false;
  if (m.kind === 'acquire') return hasInterestIn(w, player, m.payload.targetId!);
  return c.ceoId === player && (m.proposerId === player || m.payload.payM! < c.ceoPayM);
}

/**
 * Who decides that kind of motion in the company: its board, if the matter is a
 * board's and somebody sits on it. A board with nobody on it decides nothing: until
 * the shareholders have named directors they decide themselves, as where there is none.
 */
export function bodyOf(w: World, companyId: Id, kind: MotionKind): MotionBody {
  return BOARD_KINDS.includes(kind) && hasDirectors(companyOf(w, companyId)) ? 'board' : 'assembly';
}

/** Who is on the other side of a deal of a holding (`related`), or gives or takes in a change of the group (`reshape`); null if nobody is, or it is the public, or everybody in their parts. */
function otherSideOf({ kind, companyId, payload }: Judged): Id | null {
  const from = payload.fromId, to = payload.toId;
  const isMerger = RESHAPES[payload.what!] === 'merge';
  const other = kind === 'related' ? (from === companyId ? to : from)
    : kind !== 'reshape' ? null
      : isMerger ? (from === companyId ? payload.otherId : from)
        : RESHAPES[payload.what!] === 'contribute' ? (from === companyId ? null : from)
          : RESHAPES[payload.what!] === 'branch' ? payload.otherId : null;
  return other == null || other === 0 || other === PUBLIC || other === companyId ? null : other;
}

/** Who decides what that holder does with their money and votes: of a holding who speaks for it, of a company that works who has more than half of it, or else who leads it; themself for anybody else. */
function deciderOf(w: World, holderId: Id): Id | null {
  const c = w.companies[holderId];
  return c === undefined || isHolding(c) ? voiceOf(w, holderId) : controllerOf(blocOf(w, c), c.sharesOutstanding) ?? c.ceoId;
}

/**
 * Whether a holder is of the same side as somebody, and is not to agree in place of the others to what these do with themselves: it is them, or of their family, or the fund of
 * it, or one that any of these decides for. To have a part of it is not enough: whoever bought one share of a partner would silence them (R211).
 */
export function isSideOf(w: World, personId: Id, holderId: Id): boolean {
  if (holderId === personId) return true;
  const deciderId = deciderOf(w, holderId);
  if (deciderId === null || deciderId === personId) return deciderId !== null;
  if (personId === w.playerId && isInHand(w, deciderId)) return true;
  const family = w.persons[deciderId]?.familyId ?? w.funds[deciderId]?.familyId;
  return family != null && w.persons[personId]?.familyId === family;
}

/** The same by who decides for that one: whether a deal with them is one with that person. */
export function isWithSide(w: World, personId: Id, otherId: Id): boolean {
  const theirs = voiceOf(w, otherId);
  return isSideOf(w, personId, otherId) || (theirs !== null && isSideOf(w, personId, theirs));
}

/**
 * Whose shares do not count when the holders of a holding are asked about a deal, or a change of the group, with who decides for it or with whoever is one side with them: of who
 * decides, and of the other side. Of a deal with a stranger only the stranger's, if they have any.
 */
function partiesTo(w: World, m: Judged): Id[] {
  const other = otherSideOf(m);
  if (other === null) return [];
  const [voice, theirs] = [voiceOf(w, m.companyId!), voiceOf(w, other)];
  return [...(voice !== null && isWithSide(w, voice, other) ? [voice] : []), other, ...(theirs === null || theirs === other ? [] : [theirs])];
}

/** Whether the deal, or the change, is one with who decides for the holding: then more than half of the others' shares must agree, however many who decides has. */
export const isWithWhoDecides = (w: World, m: Judged): boolean => partiesTo(w, m).includes(voiceOf(w, m.companyId!)!);

/** The shares of the holding that are nobody's who has an interest of their own in it (`partiesTo`), by who decides on them. */
function othersByVoice(w: World, m: Motion): Record<Id, number> {
  const c = companyOf(w, m.companyId);
  // The player, who leads it, is to pay themself or a relative: their side says nothing.
  if (m.kind === 'face') return othersOf(w, c, [m.proposerId!]);
  const parties = partiesTo(w, m);
  // The other side, if it is a holding with others in it, asks these by itself.
  return parties.length === 0 ? blocOf(w, c) : othersOf(w, c, parties, otherSideOf(m));
}

/**
 * The shares of the holding that are of nobody on the side of those, by who decides on them. Those that a holding on that side has are, for their part, of the others in it, and so on up: whoever has partners in
 * a holding does not go round them by one beneath it (R240). `butNot`: one whose others are not to be counted here.
 */
export function othersOf(w: World, c: Company, parties: readonly Id[], butNot: Id | null = null): Record<Id, number> {
  const isParty = (id: Id) => parties.some((party) => isSideOf(w, party, id)), holders = Object.entries(c.shares).map(([id, shares]) => [Number(id), shares] as const);
  const by = { ...byVoice(w, c.id, Object.fromEntries(holders.filter(([id]) => !isParty(id)))) };
  for (const [id, shares] of holders) {
    const above = w.companies[id];
    if (above === undefined || !isHolding(above) || id === butNot || !isParty(id)) continue;
    // At least one: nobody is left out for having little of it.
    for (const [key, theirs] of Object.entries(othersOf(w, above, parties, butNot))) by[Number(key)] = (by[Number(key)] ?? 0) + Math.ceil((shares * theirs) / above.sharesOutstanding);
  }
  return by;
}

/**
 * Who may vote on the motion and with what weight: for the shareholders whoever decides on some shares, with all those they
 * decide on (`voiceOf`), the most first; one for each director, in the order of the seats, for the board. A holding votes by who decides for it, and not at all if nobody does; on a
 * deal with somebody (`related`) who has an interest in it does not vote.
 */
export function votersOf(w: World, m: Motion): { voterId: Id; weight: number }[] {
  if (m.body === 'board') {
    return directorsOf(companyOf(w, m.companyId)).filter((id) => !isConflicted(w, m, id)).map((voterId) => ({ voterId, weight: 1 }));
  }
  if (m.kind !== 'face' && w.holdingIds.length === 0 && Object.keys(w.pacts).length === 0) return holdersOf(w, m.companyId).map(({ holderId, shares }) => ({ voterId: holderId, weight: shares }));
  const all = m.kind === 'related' || m.kind === 'face' ? othersByVoice(w, m) : blocOf(w, companyOf(w, m.companyId));
  // Of a change with who decides for it, those who have a part of it from above are asked too, by whom it stands or falls (`othersAgree`).
  return Object.entries(m.kind === 'reshape' && isWithWhoDecides(w, m) ? { ...othersByVoice(w, m), ...all } : all)
    .filter(([id]) => !isHoldingId(Number(id))).map(([id, weight]) => ({ voterId: Number(id), weight }))
    .sort((a, b) => b.weight - a.weight || a.voterId - b.voterId);
}

/** What the vote of that voter weighs now: the shares they decide on, or one if they sit on the board; 0 if they have no vote, or may not use it. */
export function weightOf(w: World, m: Motion, voterId: Id): number {
  const company = w.companies[m.companyId];
  if (company === undefined) return 0;
  if (m.body === 'board') return seatOf(company, voterId) === null || isConflicted(w, m, voterId) ? 0 : 1;
  if (m.kind === 'related' || m.kind === 'face') return isHoldingId(voterId) ? 0 : othersByVoice(w, m)[voterId] ?? 0;
  const decided = decidedBy(w, company, voterId);
  return decided > 0 || m.kind !== 'reshape' || isHoldingId(voterId) || !isWithWhoDecides(w, m) ? decided : othersByVoice(w, m)[voterId] ?? 0;
}

/** The company's motions that are open, or closed by a vote but not yet returned by `stepMotionsDay`. */
export function pendingMotions(w: World, companyId: Id): Motion[] {
  return companyOf(w, companyId).pendingMotionIds.map((id) => w.motions[id]!);
}

/**
 * Whether who has that post in a company is told when an item of that kind is on the agenda, with no seat on
 * the board: who leads it, of everything but what is about people; the head of finance, of rounds and dividends.
 */
export function isToldOf(post: RoleKind, area: ExecArea | null, kind: MotionKind): boolean {
  if (post === 'ceo') return !ABOUT_PEOPLE.includes(kind);
  return post === 'cLevel' && area === 'finance' && OF_FINANCE.includes(kind);
}

/**
 * Whether the person knows today that the item is on the agenda: they sit on the board, they are to vote on
 * it as a shareholder, or they are told for the post they have (`isToldOf`). What their own requests
 * and the posts they have left taught them is another matter (`mayTrade`).
 */
export function knowsItem(w: World, personId: Id, m: Motion): boolean {
  const c = w.companies[m.companyId];
  if (c === undefined) return false;
  if (seatOf(c, personId) !== null || (m.body === 'assembly' && heldBy(w, c, personId) > 0)) return true;
  return rolesOf(w, personId).some(({ companyId, kind, area }) => companyId === c.id && isToldOf(kind, area, m.kind));
}

/**
 * Forgets the motions that ended long ago. The candidacy of a director who asked to chair a
 * board is remembered from its end and not from its opening, months before: a board that said
 * no is not to be asked again for as long as `askCooldownDays` says. So is any other refusal of a
 * Chair, whom the board does not put forward again for a year.
 */
function forgetOldMotions(w: World): void {
  const isKeptLonger = (m: Motion) => isCandidacy(m) || (m.kind === 'electChair' && m.status === 'rejected');
  const isOld = (id: Id) => {
    const m = w.motions[id]!;
    const from = isKeptLonger(m) ? m.deadlineDay : m.openedDay;
    return m.status !== 'open' && w.day - from > RETENTION_DAYS;
  };
  // Ids ascend with the opening day; a candidacy may stay longer than those opened after it.
  const first = w.motionIds.find((id) => !isKeptLonger(w.motions[id]!) || isOld(id));
  if (first === undefined || !isOld(first)) return;
  // None is old from the first that was opened within that time.
  const end = w.motionIds.findIndex((id) => w.day - w.motions[id]!.openedDay <= RETENTION_DAYS), late = end === -1 ? w.motionIds.length : end;
  const kept = w.motionIds.slice(0, late).filter((id) => {
    if (!isOld(id)) return true;
    delete w.motions[id];
    return false;
  });
  w.motionIds = [...kept, ...w.motionIds.slice(late)];
}

/** Whether the motion is a director's own request to chair the board, and not the game's choice for a vacant chair. */
export function isCandidacy(m: Motion): boolean {
  return m.kind === 'electChair' && m.proposerId !== null;
}

/** Yes and no votes, weighted by the shares that each decides on now, or one for each director who sits now: who has voted for a holding and decides for it no more has voted for nothing. */
function tally(w: World, m: Motion): { yes: number; no: number } {
  const total = { yes: 0, no: 0 };
  for (const [voterId, vote] of Object.entries(m.votes)) total[vote] += weightOf(w, m, Number(voterId));
  return total;
}

/** How the Chair voted, if there is one and they did: it decides a board that is split in two. */
function chairVote(w: World, m: Motion): 'yes' | 'no' | null {
  const chair = companyOf(w, m.companyId).board?.chairId ?? null;
  // Not one they may no longer use.
  return chair === null || weightOf(w, m, chair) === 0 ? null : (m.votes[chair] ?? null);
}

/**
 * Of the shares of a voter, those that count when the others are asked whether to close: all, but of a private company that the player
 * founded only those that were paid for. What was given to who leads it, or works there, votes and does not stop anybody.
 */
function sharesPaidFor(w: World, c: Company, voterId: Id, shares: number): number {
  if (c.listed || foundedOf(w, c.id) === null || voterId === w.playerId) return shares;
  return paidBy(w, c.id, voterId)?.shares ?? 0;
}

/**
 * To close a company takes more than two thirds of the votes: more than half of the shares that are not in the hands of who
 * proposes it must say yes, or whoever has nearly all would take home the money others have just put in. In the player's hands are also
 * the shares of their relatives, of the fund of their family and of whoever they decide for (`isSideOf`). The public, which never votes,
 * counts against the player only. `most`: every vote not cast is counted as a yes. The same of a change of a group with who decides for the holding (`isWithWhoDecides`).
 */
function othersAgree(w: World, m: Motion, most = false): boolean {
  if (m.kind === 'reshape' && isWithWhoDecides(w, m)) {
    const others = Object.entries(othersByVoice(w, m));
    const [yes, all] = others.reduce(([y, a], [id, shares]) => {
      const vote = m.votes[Number(id)];
      return [y + (vote === 'yes' || (most && vote === undefined && !isHoldingId(Number(id))) ? shares : 0), a + shares];
    }, [0, 0]);
    return all === 0 || 2 * yes > all;
  }
  if (m.kind !== 'liquidation' || m.proposerId === null) return true;
  const player = w.playerId;
  // A relative who asks for it asks for the player too.
  const proposer = player !== null && isSideOf(w, player, m.proposerId) ? player : m.proposerId;
  let [yes, all] = [0, 0];
  const c = companyOf(w, m.companyId);
  // Whoever asks for it, the founder is not one of those whose money is to be kept safe from them.
  const founder = foundedOf(w, c.id) === null ? proposer : player!;
  for (const { holderId: voterId, shares } of holdersOf(w, m.companyId)) {
    if ((voterId === PUBLIC && proposer !== player) || isSideOf(w, proposer, voterId) || isSideOf(w, founder, voterId)) continue;
    const weight = sharesPaidFor(w, c, voterId, shares);
    all += weight;
    // A holding says what who decides for it does, and whoever is in a pact what who leads it does; where nobody decides, it says nothing.
    const voice = voiceIn(w, c, voterId);
    const vote = voice === null ? 'none' : m.votes[voice];
    if (vote === 'yes' || (most && vote === undefined && voterId !== PUBLIC)) yes += weight;
  }
  return all === 0 || 2 * yes > all;
}

/** Whether it is only for who has shares and is not on the side of who asks for it: more than half of theirs must agree. */
const isOfOthers = (w: World, m: Motion): boolean => m.kind === 'face' || (m.kind === 'related' && isWithWhoDecides(w, m));

/** The outcome no further vote can change, or null. Integer arithmetic only. */
function earlyOutcome(w: World, m: Motion): Outcome | null {
  const company = companyOf(w, m.companyId);
  const { yes, no } = tally(w, m);
  if (m.body === 'board') {
    const seats = votersOf(w, m).length;
    if (2 * yes > seats) return 'passed';
    if (2 * no > seats) return 'rejected';
    // Everybody has voted and they are split: the Chair's vote counts twice.
    const split = seats > 0 && yes === no && yes + no === seats ? chairVote(w, m) : null;
    return split === null ? null : split === 'yes' ? 'passed' : 'rejected';
  }
  if (isOfOthers(w, m)) {
    // More than half of the shares that are not theirs, whoever keeps silent; of nobody nothing is asked.
    const others = Object.values(othersByVoice(w, m)).reduce((sum, shares) => sum + shares, 0);
    if (2 * yes > others || others === 0) return 'passed';
    return 2 * no >= others ? 'rejected' : null;
  }
  const total = company.sharesOutstanding;
  if (total === 0) return null;
  if (m.threshold === 'simple') {
    if (2 * yes > total) return 'passed';
    return 2 * no >= total ? 'rejected' : null;
  }
  if (!othersAgree(w, m, true)) return 'rejected';
  if (3 * yes >= 2 * total && othersAgree(w, m)) return 'passed';
  return 3 * no > total ? 'rejected' : null;
}

/** They end or transform a holding, so the player is asked however small it is. */
const EXTRAORDINARY: readonly MotionKind[] = ['acquisition', 'liquidation', 'ipo', 'related', 'reshape'];

/**
 * Whether the player is to be asked about the motion, and not only free to vote. In
 * the assembly, by the part on which they decide from which they want the game to stop, whether or not it
 * does stop. On a board, whenever they sit there: a seat is one head among a few, and
 * a director who is not asked would find the items decided before looking.
 */
export function asksPlayer(w: World, m: Motion): boolean {
  const player = playerOf(w);
  if (player === null) return false;
  if (m.body === 'board') return weightOf(w, m, player.id) > 0;
  const { kind, companyId } = m;
  const c = companyOf(w, companyId);
  const held = c.sharesOutstanding === 0 ? 0 : weightOf(w, m, player.id) / c.sharesOutstanding;
  return held > 0 && (EXTRAORDINARY.includes(kind) || held >= w.settings.pauseThreshold);
}

/** The outcome that no further vote can change, unless the player is asked and still has to answer. */
function settledOutcome(w: World, m: Motion): Outcome | null {
  return awaitsPlayer(w, m) && asksPlayer(w, m) ? null : earlyOutcome(w, m);
}

/** Whether the voting on the motion has begun: an item of a board may wait for a meeting. */
const votingBegun = (w: World, m: Motion) => w.day >= m.votingFromDay;

const mayVote = (w: World, m: Motion, voterId: Id) =>
  m.status === 'open' && votingBegun(w, m) && weightOf(w, m, voterId) > 0;

/**
 * Who votes as that voter does: the voter, and on a board whoever sits there in their
 * right. A holder with two fifths of a company has two heads on its board, and one mind.
 */
function voicesOf(w: World, m: Motion, voterId: Id): Id[] {
  if (m.body !== 'board') return [voterId];
  const seats = w.companies[m.companyId]?.board?.seats ?? [];
  return [voterId, ...seats.filter((seat) => seat.holderId === voterId && seat.personId !== voterId).map((seat) => seat.personId)];
}

/** The motion as it would stand if that voter, and whoever votes with them, had said `vote`, or nothing. */
function withVoice(w: World, m: Motion, voterId: Id, vote: 'yes' | 'no' | null): Motion {
  const votes = { ...m.votes };
  for (const id of voicesOf(w, m, voterId)) {
    if (vote === null) delete votes[id];
    else votes[id] = vote;
  }
  return { ...m, votes };
}

/**
 * How an open motion ends whatever that holder or director votes, by the votes of the
 * others so far; or null. On a board, the others are those who do not sit in their right.
 */
export function outcomeWithout(w: World, m: Motion, holderId: Id): Outcome | null {
  if (!mayVote(w, m, holderId)) return null;
  return earlyOutcome(w, withVoice(w, m, holderId, null));
}

/**
 * The votes of the holder that would settle an open motion at once: yes by passing
 * it, no by rejecting it. Null if neither would, or if the others have settled it.
 */
export function decisiveVote(w: World, m: Motion, holderId: Id): 'yes' | 'no' | 'both' | null {
  if (!mayVote(w, m, holderId) || outcomeWithout(w, m, holderId) !== null) return null;
  const leadsTo = (vote: 'yes' | 'no') => earlyOutcome(w, withVoice(w, m, holderId, vote));
  const passes = leadsTo('yes') === 'passed';
  const rejects = leadsTo('no') === 'rejected';
  if (passes && rejects) return 'both';
  if (passes) return 'yes';
  return rejects ? 'no' : null;
}

/**
 * Abstentions do not count; without votes the motion is rejected. A board split in two
 * goes the way its Chair voted, and rejects if the Chair did not vote or there is none.
 */
function finalOutcome(w: World, m: Motion): Outcome {
  const { yes, no } = tally(w, m);
  if (m.body === 'board') return yes > no || (yes === no && chairVote(w, m) === 'yes') ? 'passed' : 'rejected';
  if (isOfOthers(w, m)) return earlyOutcome(w, m) ?? 'rejected';
  if (yes + no === 0) return 'rejected';
  const passed = m.threshold === 'simple' ? yes > no : 3 * yes >= 2 * (yes + no);
  return passed && othersAgree(w, m) ? 'passed' : 'rejected';
}

/**
 * How the vote stands now, with what `holderId` has in it. In shares for the
 * shareholders; for a board in heads: the directors who sit, and the seats that vote
 * in that holder's right, their own and those of their delegates.
 */
export function countVotes(w: World, m: Motion, holderId: Id): Omit<MotionResult, 'day'> {
  const company = companyOf(w, m.companyId);
  if (m.body === 'board') {
    const seats = company.board?.seats ?? [];
    const theirs = seats.filter((seat) => seat.personId === holderId || seat.holderId === holderId).length;
    return { ...tally(w, m), outstanding: seats.length, playerShares: theirs };
  }
  return {
    ...tally(w, m),
    outstanding: company.sharesOutstanding,
    playerShares: weightOf(w, m, holderId),
  };
}

/** An increase that has come to nothing is not proposed again for a while, as after a round that found no money. */
function noteRefusal(w: World, m: Motion): void {
  const c = w.companies[m.companyId];
  if (m.kind === 'capitalIncrease' && c !== undefined && isPlayersCare(w, c)) c.lastRefusedRoundDay = w.day;
}

/** Whether a no to somebody else at the head of a holding is a yes to who leads it: as many votes for them as it takes to be put there. */
export const keepsHead = (w: World, m: Motion): boolean => {
  const votes = Object.fromEntries(Object.entries(m.votes).map(([id, vote]) => [id, vote === 'yes' ? 'no' as const : 'yes' as const]));
  return m.status === 'rejected' && m.kind === 'replaceCeo' && m.payload.ceoId === w.companies[m.companyId]?.ceoId && finalOutcome(w, { ...m, votes }) === 'passed';
};

/** Closes a motion, noting how the vote stood when there is a player who may want to know. */
function close(w: World, m: Motion, status: 'passed' | 'rejected'): void {
  m.status = status;
  if (status === 'rejected') noteRefusal(w, m);
  if (w.playerId === null || m.result !== undefined) return;
  m.result = { day: w.day, ...countVotes(w, m, w.playerId) };
  noteVote(w, m);
}

/**
 * Cancels a motion, whatever its state, and notes why. Whoever calls it takes it off
 * the list of the company's pending motions, if it is still there.
 */
export function voidMotion(w: World, m: Motion, why: VoidWhy): void {
  m.status = 'void';
  m.voidWhy = why;
  if (why !== 'notNeeded') noteRefusal(w, m);
  if (w.playerId === null || m.result !== undefined) return;
  m.result = { day: w.day, ...countVotes(w, m, w.playerId) };
  noteVote(w, m);
}

/** Whether the player can vote on the motion now, with their shares or their seat, and has not done so. */
export function awaitsPlayer(w: World, m: Motion): boolean {
  const player = playerOf(w);
  return player !== null && !player.state.gameOver
    && m.status === 'open' && votingBegun(w, m) && m.votes[player.id] === undefined
    && weightOf(w, m, player.id) > 0;
}

/** The holdings under those of which the holder has shares, at any level: a deal of one with who decides for them is theirs to vote on (`othersOf`). */
function holdingsBelow(w: World, holderId: Id): Id[] {
  const found = new Set<Id>(companiesOf(w, holderId).filter(isHoldingId));
  for (const id of found) for (const under of companiesOf(w, id)) if (isHoldingId(under)) found.add(under);
  return [...found];
}

/** The companies whose votes may be the holder's to cast: those they hold, by themself or through holdings, and those where they sit; ascending. */
export function companiesWithAVote(w: World, holderId: Id): Id[] {
  const decided = companiesDecidedBy(w, holderId), below = w.holdingIds.length === 0 ? [] : holdingsBelow(w, holderId).filter((id) => !decided.includes(id));
  const held = below.length === 0 ? decided : [...decided, ...below].sort((a, b) => a - b);
  const sat = rolesOf(w, holderId)
    .filter((role) => (role.kind === 'director' || role.kind === 'chair') && !held.includes(role.companyId))
    .map((role) => role.companyId);
  // Each list is ascending, and where a delegate sits in their right they hold shares.
  return sat.length === 0 ? held : [...held, ...sat].sort((a, b) => a - b);
}

/** Lists again what waits for the player, after votes, trades, meetings and closings. */
export function refreshAttention(w: World): void {
  if (w.playerId === null) return;
  w.attention.motionIds = companiesWithAVote(w, w.playerId)
    .flatMap((id) => pendingMotions(w, id))
    .filter((m) => awaitsPlayer(w, m))
    .map((m) => m.id)
    .sort((a, b) => a - b);
  // Keys that are ids are read in ascending order.
  w.attention.bidIds = Object.keys(w.player?.bids ?? {}).map(Number);
}

/**
 * Puts a motion to the body that decides its kind. An item of a board may wait for
 * its next meeting, at the start of the coming quarter (`atNextMeeting`): nobody votes
 * on it before; the shareholders have no meetings, and vote at once. Kinds that only
 * a board decides cannot be opened where there is none.
 */
export function openMotion(
  w: World,
  companyId: Id,
  kind: MotionKind,
  proposerId: Id | null,
  payload: Record<string, number> = {},
  o: { atNextMeeting?: boolean } = {},
): Motion {
  const company = companyOf(w, companyId);
  const body = bodyOf(w, companyId, kind);
  if (body === 'assembly' && BOARD_ONLY.includes(kind)) {
    throw new Error(`company ${companyId} has no board to decide a ${kind} motion`);
  }
  const votingFromDay = body === 'board' && o.atNextMeeting === true ? nextQuarterStart(w.day) : w.day;
  const duplicate = pendingMotions(w, companyId).some(
    (m) => m.status === 'open' && m.kind === kind,
  );
  if (duplicate) throw new Error(`a ${kind} motion is already open for company ${companyId}`);
  const motion = addMotion(w, company, { kind, proposerId, body, payload, votingFromDay });
  company.pendingMotionIds.push(motion.id);
  if (awaitsPlayer(w, motion)) w.attention.motionIds.push(motion.id);
  return motion;
}

/** Writes down a new motion, open. */
function addMotion(
  w: World,
  company: Company,
  { kind, proposerId, body, payload, votingFromDay }: Pick<Motion, 'kind' | 'proposerId' | 'body' | 'payload' | 'votingFromDay'>,
): Motion {
  const motion: Motion = {
    id: newId(w),
    companyId: company.id,
    kind,
    proposerId,
    body,
    openedDay: w.day,
    votingFromDay,
    deadlineDay: votingFromDay + w.pack.params.motionDays,
    deferredOnce: false,
    backers: [],
    order: body === 'board' ? (ORDER[kind] ?? 0) : 0,
    // One head one vote, and more heads for than against: a board has no larger majorities.
    threshold: body === 'board' ? 'simple' : THRESHOLDS[kind],
    votes: {},
    // A vote on the CEO, or on their pay, is a vote on that person: it names them, and lapses if they go first.
    payload: ABOUT_CEO.includes(kind) ? { ceoId: company.ceoId, ...payload } : { ...payload },
    status: 'open',
    reported: false,
  };
  w.motions[motion.id] = motion;
  w.motionIds.push(motion.id);
  return motion;
}

/**
 * Notes what whoever leads a company with no board has decided alone, today: a motion that passed
 * with nobody voting, which no screen lists among the votes (it has no result). The rules that
 * look back, as on the last dividend, find it like any other. Whoever calls it carries the
 * decision out.
 */
export function noteDecision(w: World, c: Company, kind: MotionKind, deciderId: Id, payload: Record<string, number>): Motion {
  const motion = addMotion(w, c, { kind, proposerId: deciderId, body: 'assembly', payload, votingFromDay: w.day });
  motion.status = 'passed';
  motion.reported = true;
  return motion;
}

/** Whether the board of the company is voting on an item now: open, and no longer waiting for a meeting. */
export function isBoardVoting(w: World, c: Company): boolean {
  return c.pendingMotionIds.some((id) => {
    const m = w.motions[id]!;
    return m.body === 'board' && m.status === 'open' && votingBegun(w, m);
  });
}

/** True if an acquisition or a listing is being voted, or has passed but is not applied yet. */
export function isDecidingExit(w: World, companyId: Id): boolean {
  return pendingMotions(w, companyId).some(
    (m) => (m.kind === 'acquisition' || m.kind === 'ipo') && m.status !== 'rejected',
  );
}

/** True while the shareholders decide on listing the company, or have said yes and it is still to be done. */
export function isDecidingListing(w: World, companyId: Id): boolean {
  return pendingMotions(w, companyId).some((m) => m.kind === 'ipo' && m.status !== 'rejected');
}

/** True while the shareholders vote on closing the company, or have said yes and it is still to be done: it asks nobody for money then, which they would share out. */
export function isClosing(w: World, companyId: Id): boolean {
  return pendingMotions(w, companyId).some((m) => m.kind === 'liquidation' && m.status !== 'rejected');
}

/**
 * Whether the shareholders would still close the company on the day it is to be done: whoever agreed is asked again about what is in the
 * till by now, and what was a yes may have become a no. Only of a company born of an idea do they look at the till at all
 * (`acceptsClosing`): of any other they agree for how it does, and that is not asked twice.
 */
export function closingHolds(w: World, m: Motion): boolean {
  if (!isByIdea(w, companyOf(w, m.companyId))) return true;
  const votes = { ...m.votes };
  for (const { voterId } of votersOf(w, m)) {
    if (votes[voterId] === 'yes' && aiVote(w, m, voterId) === 'no') votes[voterId] = 'no';
  }
  return finalOutcome(w, { ...m, votes }) === 'passed';
}

/** The open motion with that id; throws if there is none or it is closed. */
function openMotionOf(w: World, motionId: Id): Motion {
  const motion = w.motions[motionId];
  if (motion === undefined) throw new Error(`unknown motion ${motionId}`);
  if (motion.status !== 'open') throw new Error(`motion ${motionId} is not open`);
  return motion;
}

/**
 * Records or replaces the vote of a holder, or of a director; closes the motion if
 * that settles it and the player is not still being asked. Throws for whoever has no
 * vote there, and before the meeting an item waits for. On a board, whoever sits in
 * the right of the voter votes with them: the delegates of a holder with several
 * seats have no mind of their own, and the player's say nothing until the player has.
 */
export function castVote(w: World, motionId: Id, voterId: Id, vote: 'yes' | 'no'): void {
  const motion = openMotionOf(w, motionId);
  if (weightOf(w, motion, voterId) === 0) {
    throw new Error(motion.body === 'board'
      ? `person ${voterId} has no seat on the board of company ${motion.companyId}`
      : `holder ${voterId} has no shares of company ${motion.companyId}`);
  }
  if (!votingBegun(w, motion)) throw new Error(`motion ${motionId} is not voted before day ${motion.votingFromDay}`);
  for (const id of voicesOf(w, motion, voterId)) motion.votes[id] = vote;
  const outcome = settledOutcome(w, motion);
  if (outcome !== null) close(w, motion, outcome);
}

/** The open item of a board with that id; throws if it is not one. */
function openItemOf(w: World, motionId: Id): Motion {
  const motion = openMotionOf(w, motionId);
  if (motion.body !== 'board') throw new Error(`motion ${motionId} is not an item of a board`);
  return motion;
}

/** Notes that a director asks for an item: what most of them ask for, the Chair cannot put off. */
export function addBacker(w: World, motionId: Id, directorId: Id): void {
  const motion = openItemOf(w, motionId);
  if (weightOf(w, motion, directorId) === 0) {
    throw new Error(`person ${directorId} has no seat on the board of company ${motion.companyId}`);
  }
  if (!motion.backers.includes(directorId)) insertAscending(motion.backers, directorId);
}

/**
 * Whether most of the directors who sit have asked for the item: those noted
 * (`Motion.backers`), and whoever sits in the right of who put it on the table, a
 * shareholder with their delegates or the player whose request is this item: not one
 * whose request for another course has only joined it. `backers` lets a question ask "what if".
 */
export function isAskedByMost(w: World, m: Motion, backers: readonly Id[] = m.backers): boolean {
  const seats = companyOf(w, m.companyId).board?.seats ?? [];
  const isPlayers = m.asked !== undefined && (m.asked.course === undefined || m.asked.course === m.payload.course);
  const askers = [m.proposerId, isPlayers ? w.playerId : null].filter((id) => id !== null);
  const asking = seats.filter(({ personId, holderId }) =>
    backers.includes(personId) || askers.some((id) => id === personId || id === holderId)).length;
  return 2 * asking > seats.length;
}

export type DeferralBlock = 'notChair' | 'tooLate' | 'alreadyDeferred' | 'protected';

/**
 * Why that person may not put an open item of a board off now, or null if they may: only
 * the Chair, once for each item, not once the voting has gone on for a day; and never an
 * item that most directors asked for, a change of CEO or the election of a Chair, which
 * may be their own removal, nor the capital increase the company itself asks for.
 * `backers`: who would be asking for it, if not only those noted.
 */
export function deferralBlock(w: World, motion: Motion, byPersonId: Id, backers?: readonly Id[]): DeferralBlock | null {
  const board = companyOf(w, motion.companyId).board;
  if (board === null || board.chairId !== byPersonId) return 'notChair';
  if (w.day > motion.votingFromDay) return 'tooLate';
  if (motion.deferredOnce) return 'alreadyDeferred';
  // Nobody puts off a vote they may not take part in: a cut of their own pay, say.
  if (isConflicted(w, motion, byPersonId)) return 'protected';
  // A company that asks for money at once is short of it: it cannot wait a quarter.
  const urgent = motion.kind === 'capitalIncrease' && (motion.proposerId === null || motion.votingFromDay === motion.openedDay);
  if (motion.kind === 'replaceCeo' || motion.kind === 'electChair' || urgent || isAskedByMost(w, motion, backers)) return 'protected';
  return null;
}

/**
 * The Chair puts an item off by one meeting, to the start of the quarter after the
 * day its voting was to begin, even when asked before that day: what had been voted
 * is forgotten. Not where `deferralBlock` says why not.
 */
export function deferItem(w: World, motionId: Id, byPersonId: Id): 'ok' | DeferralBlock {
  const motion = openItemOf(w, motionId);
  const block = deferralBlock(w, motion, byPersonId);
  if (block !== null) return block;
  motion.votes = {};
  // One meeting on from the one it was due at, whenever the Chair says so.
  motion.votingFromDay = nextQuarterStart(motion.votingFromDay);
  motion.deadlineDay = motion.votingFromDay + w.pack.params.motionDays;
  motion.deferredOnce = true;
  return 'ok';
}

/** Whether the part on which the holder decides, by themself and through holdings, gives them the right to put a motion on the agenda. */
export function canPropose(w: World, companyId: Id, holderId: Id): boolean {
  // Division is correctly rounded, so a stake of exactly the threshold compares equal to it.
  const c = companyOf(w, companyId);
  const held = c.sharesOutstanding === 0 ? 0 : decidedBy(w, c, holderId) / c.sharesOutstanding;
  return held > 0 && held >= w.pack.params.agendaThreshold;
}

/** With money for fewer months than these, whoever has put some in a company of the player's takes what is left of it. */
const LAST_MONTHS = 3;

/**
 * Whether somebody who paid for shares of an idea of the player's agrees to close it: if their part of the cash is what they paid, or if
 * the money is about to end, and something is better than nothing. Never if the founder would take home more than they have put in.
 */
function acceptsClosing(w: World, c: Company, holderId: Id): boolean {
  const { own, taken } = foundedOf(w, c.id)!;
  const partOf = (id: Id) => (Math.max(0, balance(w, c.id)) * (c.shares[id] ?? 0)) / c.sharesOutstanding;
  if (partOf(w.playerId!) > own - taken) return false;
  return partOf(holderId) >= paidBy(w, c.id, holderId)!.paid || monthsOfCash(w, c) < LAST_MONTHS;
}

/**
 * How a holder run by the game votes, out of economic interest; null (abstaining)
 * for the public, but on the deals and changes of a listed holding, and the directors it is offered, where nobody else speaks for it; for the player and whoever is not a person, a fund or a live company.
 */
export function aiVote(w: World, m: Motion, holderId: Id): 'yes' | 'no' | null {
  const person = w.persons[holderId];
  if (holderId === PUBLIC && (m.kind === 'related' || m.kind === 'reshape' || m.kind === 'face')) return holderFavours(w, companyOf(w, m.companyId), m, WORLD) ? 'yes' : 'no';
  // Of a listed holding that is all the public's there would never be a director otherwise, nor anybody to judge who leads it.
  if (holderId === PUBLIC && m.kind === 'appointIndependent' && m.proposerId === null && isHoldingId(m.companyId)) return 'yes';
  if (holderId === PUBLIC || holderId === w.playerId || person?.isPlayer || isHoldingId(holderId)) return null;
  const isFund = w.funds[holderId] !== undefined;
  if (person === undefined && !isFund && w.companies[holderId] === undefined) return null;
  // The director the company itself puts forward is wanted by everybody.
  if (m.kind === 'appointIndependent' && m.proposerId === null) return 'yes';
  const c = companyOf(w, m.companyId);
  // Whoever puts up for sale a company that they have through a holding has made up their mind: it is a branch they can do without, however it goes.
  if (m.kind === 'seekSale' && m.proposerId === holderId && c.shares[holderId] === undefined) return 'yes';
  // Closing pays each their part of the cash: enough for who thinks their shares worth no more. Asked only where a player has
  // founded the company or proposes it: the companies of the game close as they always have.
  const isPlayers = foundedOf(w, c.id) !== null || (m.proposerId !== null && m.proposerId === w.playerId);
  if (m.kind === 'liquidation' && isByIdea(w, c) && paidBy(w, c.id, holderId) !== null) return acceptsClosing(w, c, holderId) ? 'yes' : 'no';
  if (m.kind === 'liquidation' && isPlayers && balance(w, c.id) >= aiEstimateValue(w, holderId, c.id)) return 'yes';
  return holderFavours(w, c, m, holderId) ? 'yes' : 'no';
}

/** Whether the company is in trouble: short of cash for some months, or with sales that shrink; of a holding, which sells nothing, if most of what it is worth is in companies whose sales do. */
export function isInTrouble(w: World, c: Company): boolean {
  if (isHolding(c)) {
    const worth = (counts: (one: Company) => boolean) => throughValue(w, c.id, (one) => (counts(one) ? publicWorth(w, one) : 0));
    return c.distressMonths > 0 || 2 * worth((one) => !isInTrouble(w, one)) < worth(() => true);
  }
  return c.distressMonths > 0 || growthTrend(w, WORLD, c) === 'shrinking';
}

/**
 * Whether a CEO who looks poor is to go: never for that alone. The company must be in
 * trouble too, short of cash for some months or with sales that shrink year on year, as
 * when a board asks itself the question. A third of all CEOs look poor to some
 * shareholder, and most of those lead companies that do well: without this they were
 * voted out at five times a believable rate (R71).
 */
export function poorIsEnough(w: World, c: Company): boolean {
  return isInTrouble(w, c);
}

/**
 * Whether the price asked for the new shares, if whoever leads the company has asked for one, is not
 * too low for that holder, or director: not below the least that could be asked if a share were worth
 * what they think it is.
 */
export function isFairPrice(w: World, c: Company, { payload: { pricePerShare, askedBy } }: Pick<Motion, 'payload'>, observerId: Id): boolean {
  if (pricePerShare === undefined || askedBy === undefined) return true;
  const least = w.pack.params.jobs.roundPrice[0] * (1 + waitsFor(w, c, observerId, askedBy === w.playerId));
  return pricePerShare * c.sharesOutstanding >= least * aiEstimateValue(w, observerId, c.id);
}

/**
 * By how much the patient want a better price, as a part of it, and the impatient take a worse one: but not from the player, to whom
 * nobody sells for less than anybody would.
 */
function waitsFor(w: World, c: Company, voterId: Id, isForPlayer: boolean): number {
  const patience = leverOf(w, voterId, 'patience', c.id, isForPlayer);
  return isForPlayer ? Math.max(0, patience) : patience;
}

/**
 * Whether the company has money for so few months that somebody would have it look for more: the careful sooner, and anybody sooner if whoever
 * asks for it is easy to follow. Never later than most would, be they as bold, or who asks as hard to follow, as can be: by then the game
 * itself says that the money is about to end, and a no would be against a clear interest.
 */
export function needsMoney(w: World, c: Company, voterId: Id, askedBy: Id | null | undefined): boolean {
  const tilt = readinessFor(w, voterId, askedBy, c.id) - leverOf(w, voterId, 'risk', c.id, askedBy != null && askedBy === w.playerId);
  return monthsOfCash(w, c) < w.pack.params.roundRunwayTriggerMonths * (1 + Math.max(0, tilt));
}

/**
 * How much more readily that voter follows somebody in what they ask of the company, as a part of what would do for anybody: less for who they do not think well of.
 */
export function readinessFor(w: World, voterId: Id, askedBy: Id | null | undefined, companyId: Id): number {
  return askedBy == null ? 0 : leansTowards(w, voterId, askedBy, 'vote', companyId);
}

/** Whether a company would be bought for the player: they lead the buyer, have shares of it or have asked for it. */
function buysForPlayer(w: World, { payload: { acquirerId }, proposerId }: Judged): boolean {
  const { playerId } = w;
  if (playerId === null) return false;
  const buyer = acquirerId === undefined ? undefined : w.companies[acquirerId];
  return proposerId === playerId || acquirerId === playerId || buyer?.ceoId === playerId || (buyer !== undefined && heldBy(w, buyer, playerId) > 0);
}

/**
 * Whether the price of a deal of the holding (`RelatedDeal`) is one to agree to, by what anybody can tell and not by what the voter knows, which their answers to one price
 * after another would tell. With who decides for it, at the middle (`isEvenPrice`): at the two ends of what a company may be worth they would sell to it, and buy back. New shares
 * of a company of theirs at that or for less: a low price is a bargain for the holding that buys them. With anybody else, not more than it may be worth, or not less.
 */
function isFairDeal(w: World, m: Judged): boolean {
  const { companyId, fromId, toId, pricePerShare } = m.payload as RelatedDeal;
  const c = w.companies[companyId];
  if (c === undefined || c.sharesOutstanding === 0) return false;
  if (fromId === companyId && isWithWhoDecides(w, m)) return pricePerShare <= dearestEven(w, c);
  if (isWithWhoDecides(w, m)) return isEvenPrice(w, c, pricePerShare);
  const { low, high } = estimate(w, WORLD, c, 'valuation'), whole = pricePerShare * c.sharesOutstanding;
  return toId === m.companyId ? whole <= high : whole >= low;
}

/**
 * Whether a change of the group (`Reshape`) leaves who has a part of the holding, and does not ask for it, with no less: what comes in, or is given back, is worth what is given
 * for it, within as little as a price may be off (`FAIR_WITHIN`), by the measure that is one for everybody (`publicWorth`). What goes to all in their parts takes nothing from anybody.
 */
function losesNothing(w: World, c: Company, { payload }: Judged): boolean {
  const { what, companyId, otherId, shares, newShares, fromId } = payload as Reshape;
  const isEven = (got: number, given: number) => got >= given * (1 - FAIR_WITHIN);
  // A holding with nothing in it has its shares at a cent each, as those who change it count them (reshape.ts).
  const worth = (id: Id, n?: number) => {
    const one = w.companies[id];
    if (one === undefined || one.sharesOutstanding === 0) return 0;
    const whole = publicWorth(w, one) || (isHolding(one) ? one.sharesOutstanding : 0);
    return n === undefined ? whole : (whole * n) / one.sharesOutstanding;
  };
  switch (RESHAPES[what]) {
    case 'contribute':
      return fromId === c.id ? isEven(worth(otherId, newShares), worth(companyId, shares)) : isEven(worth(companyId, shares), worth(c.id, newShares));
    case 'merge':
      return fromId === c.id ? isEven(worth(otherId, newShares), worth(c.id)) : isEven(worth(fromId ?? 0), worth(c.id, newShares));
    case 'branch':
      return isEven(worth(c.id, shares), worth(companyId, newShares));
    case 'handUp':
    case 'dissolve':
      return true;
    default:
      return false;
  }
}

/** Whether it is a deal of the holding with who decides for it, in cash or in shares: not a change that leaves to all what they had, as is a merger of two that are of the same people. */
function isOwnDeal(w: World, c: Company, m: Judged): boolean {
  const what = m.kind === 'reshape' ? RESHAPES[m.payload.what!] : undefined;
  const isDeal = m.kind === 'related' || what === 'contribute' || what === 'branch' || (what === 'merge' && isUnevenMerger(w, m.payload.companyId!, m.payload.otherId!));
  return isDeal && isWithWhoDecides(w, { ...m, companyId: c.id });
}

/** What is judged of a motion: not who has voted, nor when. Nobody has asked for it if it does not say who has. */
type Judged = Pick<Motion, 'kind' | 'payload'> & Partial<Pick<Motion, 'id' | 'proposerId' | 'asked' | 'companyId'>>;

/** Whether the player has put the item on the table, or asked for it when it was there already: a change of course only if for the same. */
export function isPlayersWish({ proposerId, asked, payload }: Judged, player: Id): boolean {
  return proposerId === player || (asked !== undefined && (asked.course === undefined || asked.course === payload.course));
}

/** Which way a yes goes for the player: 1 for what they ask, or what is in their favour, -1 for what is against them; 0 for what is not about them. */
export function sideOf(w: World, c: Company, m: Judged): -1 | 0 | 1 {
  const player = w.playerId;
  if (player === null) return 0;
  if (isPlayersWish(m, player)) return 1;
  const { personId, successorId } = m.payload;
  switch (m.kind) {
    case 'replaceCeo': return successorId === player ? 1 : c.ceoId === player ? -1 : 0;
    case 'electChair': return personId === player ? 1 : c.board?.chairId === player ? -1 : 0;
    case 'appointIndependent': return personId === player ? 1 : 0;
    case 'revokeIndependent': return personId === player ? -1 : 0;
    case 'acquisition': return buysForPlayer(w, m) ? 1 : 0;
    default: return 0;
  }
}

/** How inclined that voter is to say yes for the sake of the player, -1..1: how they are inclined towards them, if the item is about them. It tips a judgment, and never goes against a clear interest. */
export function favourOf(w: World, c: Company, m: Judged, voterId: Id): number {
  const side = sideOf(w, c, m);
  return side === 0 ? 0 : side * tiltOf(w, voterId, w.playerId!);
}

/**
 * On who is to lead a company, what the voter thinks of the player counts for much less, in stars, and awe for nothing: least of all while it is well (R183). And nobody
 * sends away who does well, a leader they hold no worse than most of a company that is not in trouble, to please a friend or to spite the player.
 */
export function leadFavour(w: World, c: Company, m: Judged, voterId: Id): number {
  const side = sideOf(w, c, m);
  if (side === 0) return 0;
  const [well, inTrouble] = w.pack.params.bonds.moves.lead;
  const isWell = !isInTrouble(w, c);
  const favour = side * likingOf(w, voterId) * (isWell ? well : inTrouble);
  if (favour <= 0 || !isWell) return favour;
  const { low, high } = stars(w, voterId, c, 'ceo');
  return (low + high) / 2 >= averagePersonStars(w) ? 0 : favour;
}

/** The same in fame, which goes from 0 to 1 where there are four stars from one to five. */
export const fameFavour = (w: World, c: Company, m: Judged, voterId: Id): number => w.pack.params.bonds.moves.judgment * favourOf(w, c, m, voterId) / 4;

/**
 * How a holder run by the game judges a motion, out of its own interest: as a
 * shareholder, and as the principal of whoever sits on the board in its right.
 * Only the kind and the payload of the motion are read, and whether the player has asked for it. Where it is a matter of more or less,
 * character moves how much; never against a clear interest.
 */
export function holderFavours(w: World, c: Company, m: Judged, holderId: Id): boolean {
  const { poorCeoStars, independentMinFame, fundExitYears } = w.pack.params.team.board;
  switch (m.kind) {
    case 'acquisition': {
      const offer = m.payload.pricePerShare! * c.sharesOutstanding;
      // A founder who still runs the company gives up more than money by selling. Not so who
      // leads it with shares that came with a post, or bought.
      const attachment = holderId === c.ceoId && isFounder(w, c, holderId) ? FOUNDER_CEO_PREMIUM : 0;
      const asks = (1 + attachment) * (1 + waitsFor(w, c, holderId, buysForPlayer(w, m)));
      // Whoever sells to the player is content with a little less, or wants a little more: never less than they think it is worth.
      const least = buysForPlayer(w, m) ? Math.max(1, asks * (1 - w.pack.params.bonds.moves.vote * favourOf(w, c, m, holderId))) : asks;
      return offer >= aiEstimateValue(w, holderId, c.id) * least;
    }
    case 'capitalIncrease': {
      return needsMoney(w, c, holderId, m.proposerId) && isFairPrice(w, c, m, holderId) && !(2 * decidedBy(w, c, holderId) > c.sharesOutstanding && annualProfit(c) > 0);
    }
    case 'ipo':
    case 'dividend':
      return true;
    case 'replaceCeo': {
      // Nobody votes their own removal, as a shareholder or on the board, whatever they think of themself.
      if (holderId === c.ceoId) return false;
      // One for whom nobody decides needs somebody: it is a no only for the sake of the player, who leads it, or against them.
      if (isHeadless(w, c)) return favourOf(w, c, m, holderId) >= 0 && !isSideOf(w, c.ceoId, holderId);
      // Whoever stands for the post is for it.
      if (isHolding(c)) return m.payload.successorId === holderId || isAgainstLeader(w, c, holderId);
      const { low, high } = stars(w, holderId, c, 'ceo');
      return (low + high) / 2 - leadFavour(w, c, m, holderId) < poorCeoStars && poorIsEnough(w, c);
    }
    case 'liquidation':
      return c.stage === 'decline' && annualProfit(c) < 0 && !holdsUpSector(w, c);
    case 'seekSale': {
      const since = w.heldSince[`${holderId}:${c.id}`] ?? w.day;
      const isFund = w.funds[holderId] !== undefined;
      // On the anniversary itself it is exactly that many years, not more.
      return c.stage === 'decline' || (isFund && yearsBetween(since, w.day - 1) >= fundExitYears);
    }
    // An independent director is worth the seat if known well enough.
    case 'appointIndependent':
      return fameOf(w, m.payload.personId) + fameFavour(w, c, m, holderId) >= independentMinFame;
    case 'revokeIndependent':
      return fameOf(w, m.payload.personId) - fameFavour(w, c, m, holderId) < independentMinFame;
    case 'related':
      return isFairDeal(w, { ...m, companyId: c.id }) && !(isOwnDeal(w, c, m) && lostByDeals(w, c, holderId));
    case 'reshape':
      if (isOwnDeal(w, c, m) && lostByDeals(w, c, holderId)) return false;
      return (answeredBefore(w, { ...m, companyId: c.id }, holderId) ?? (losesNothing(w, c, m) && suitsThem(w, c, m.payload as unknown as Reshape, holderId, m.proposerId) ? 'yes' : 'no')) === 'yes';
    case 'face':
      return suitsOthers(w, c, { ...m, proposerId: m.proposerId ?? null }, holderId);
    // Matters of a board alone: its directors have rules of their own (meetings.ts).
    case 'course':
    case 'ceoPay':
    case 'electChair':
    case 'acquire':
      return false;
  }
}

/**
 * Collects the votes of whoever is run by the game on the motions whose voting began
 * yesterday, closes what is due, or settled without the player being asked, and
 * returns every motion passed or rejected since the previous call (votes cast in
 * between included), by ascending id. `voteOf` is asked for each holder, or for each
 * director; returning null means abstaining. An item of a board that nobody sits on
 * any more lapses: it is not rejected, and may be put to the shareholders. `boards`,
 * if given, is filled with the companies whose board had, when the step began, an item
 * being voted or decided and not carried out yet: every motion is read here anyway.
 */
export function stepMotionsDay(
  w: World,
  voteOf: (m: Motion, voterId: Id) => 'yes' | 'no' | null,
  boards?: Set<Id>,
): Motion[] {
  const resolved: Motion[] = [];
  for (const id of awaitingOutcome(w)) {
    const m = w.motions[id]!;
    if (boards !== undefined && m.body === 'board' && votingBegun(w, m)) boards.add(m.companyId);
    const company = companyOf(w, m.companyId);
    if (m.status === 'open' && m.body === 'board' && !hasDirectors(company)) {
      voidMotion(w, m, 'boardEmpty');
      company.pendingMotionIds = company.pendingMotionIds.filter((pending) => pending !== id);
      continue;
    }
    if (m.status === 'open') {
      if (w.day === m.votingFromDay + 1) {
        for (const { voterId } of votersOf(w, m)) {
          if (m.votes[voterId] !== undefined) continue;
          const vote = voteOf(m, voterId);
          if (vote !== null) m.votes[voterId] = vote;
        }
      }
      const outcome = settledOutcome(w, m) ?? (w.day >= m.deadlineDay ? finalOutcome(w, m) : null);
      if (outcome !== null) close(w, m, outcome);
    }
    if (m.status === 'open') continue;
    m.reported = true;
    company.pendingMotionIds = company.pendingMotionIds.filter((pending) => pending !== id);
    resolved.push(m);
  }
  forgetOldMotions(w);
  return resolved;
}

/** The motions still awaiting an outcome, kept beside the world and never saved: most of a year's have had theirs, and are asked about every day no more. */
interface Awaiting { motions: World['motions']; lastId: Id; ids: Id[] }

const awaiting = new WeakMap<World, Awaiting>();

const isAwaiting = (m: Motion | undefined): boolean => m !== undefined && !m.reported && m.status !== 'void';

/** Those motions, by ascending id. */
function awaitingOutcome(w: World): readonly Id[] {
  let known = awaiting.get(w);
  if (known?.motions !== w.motions) awaiting.set(w, known = { motions: w.motions, lastId: 0, ids: [] });
  // New ones are added last: ids ascend.
  let from = w.motionIds.length;
  while (from > 0 && w.motionIds[from - 1]! > known.lastId) from--;
  known.ids = [...known.ids, ...w.motionIds.slice(from)].filter((id) => isAwaiting(w.motions[id]));
  known.lastId = w.motionIds.at(-1) ?? known.lastId;
  return known.ids;
}

/** Has the outcome of a motion already told come up again the next day, as if it had not been. */
export function awaitAgain(w: World, m: Motion): void {
  m.reported = false;
  const known = awaiting.get(w);
  if (known?.motions === w.motions && m.id <= known.lastId && !known.ids.includes(m.id)) known.ids = [...known.ids, m.id].sort((a, b) => a - b);
}

/** Whether the motion is about a CEO, to remove them or to pay them, who no longer leads the company. */
export function namesFormerCeo(c: Company, m: Motion): boolean {
  return ABOUT_CEO.includes(m.kind) && m.payload.ceoId !== undefined && m.payload.ceoId !== c.ceoId;
}

/**
 * Of who is played no more, dead or retired: nobody waits for the answers they had asked boards for (`asked`); what they had read on a board who is played next goes on knowing (`playerKnows`, `playerSaw`, R225); deals of theirs with a holding, changes of
 * a group they had asked for and their candidacies come to nothing. What they had voted stands: see heirVotes.ts.
 */
export function closeMotionsOf(w: World, personId: Id): void {
  for (const companyId of new Set(awaitingOutcome(w).map((id) => w.motions[id]!.companyId))) {
    const c = w.companies[companyId]!;
    for (const m of pendingMotions(w, companyId)) delete m.asked;
    const isOwn = (m: Motion) => m.proposerId === personId;
    voidLapsed(w, c, 'candidateGone', (m) => isOwn(m) && (isCandidacy(m) || (m.kind === 'appointIndependent' && m.payload.personId === personId)));
    voidLapsed(w, c, 'termsChanged', (m) => isOwn(m) && (m.kind === 'related' || m.kind === 'reshape' || m.kind === 'face'));
  }
}

/** Cancels those of the company's motions still awaiting an outcome that have lost their object. */
export function voidLapsed(w: World, c: Company, why: VoidWhy, hasLapsed: (m: Motion) => boolean): boolean {
  const lapsed = pendingMotions(w, c.id).filter(hasLapsed);
  if (lapsed.length === 0) return false;
  for (const m of lapsed) voidMotion(w, m, why);
  c.pendingMotionIds = c.pendingMotionIds.filter((id) => !lapsed.some((m) => m.id === id));
  return true;
}

/**
 * Once somebody else leads the company, cancels the votes still awaiting an outcome
 * on removing whoever led it before, or on their pay: they must not fall on the
 * successor. True if any was cancelled: a board that was voting may no longer be.
 */
export function voidFormerCeoMotions(w: World, c: Company): boolean {
  return voidLapsed(w, c, 'ceoChanged', (m) => namesFormerCeo(c, m));
}

/**
 * What a director who has just left the board of the company leaves behind: on the
 * items still open their vote no longer counts and they no longer ask for anything,
 * and a vote to make them Chair has lost its object. Called by whoever takes a seat away.
 */
export function unseat(w: World, c: Company, personId: Id): void {
  if (c.pendingMotionIds.length === 0) return;
  voidLapsed(w, c, 'candidateGone', (m) => m.kind === 'electChair' && m.payload.personId === personId);
  for (const m of pendingMotions(w, c.id)) {
    if (m.body !== 'board' || m.status !== 'open') continue;
    delete m.votes[personId];
    if (m.backers.includes(personId)) m.backers = m.backers.filter((id) => id !== personId);
  }
}

/**
 * Cancels the company's motions still awaiting an outcome: the open ones and
 * those closed by a vote but not yet returned by `stepMotionsDay`.
 */
export function voidMotionsOf(w: World, companyId: Id): void {
  for (const m of pendingMotions(w, companyId)) voidMotion(w, m, 'companyEnded');
  companyOf(w, companyId).pendingMotionIds = [];
}
