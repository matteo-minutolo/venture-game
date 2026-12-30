/**
 * The meetings of the boards, each quarter: the items a board must discuss, what its
 * Chair puts off, how directors run by the game vote, and what the largest
 * shareholder run by the game asks for. Apart from board.ts, which only knows who
 * sits where: here the rules of teams, acquisitions and proposals are read, and they
 * read board.ts. Nothing here writes a price or a belief of the market.
 */
import { personOf } from './beside';
import { blocOf, isHeadless, isMute } from './blocs';
import { everyCompany, isHolding } from './holdings';
import { isPlayersCare } from './red';
import { chairCandidate, recruitDirector } from './board';
import { addMonths } from './calendar';
import { fameOf } from './fame';
import { runwayMonths } from './financials';
import { duePayM } from './founded';
import {
  addBacker, aiVote, canPropose, deferItem, fameFavour, favourOf, holderFavours, isCandidacy, isConflicted, isDecidingExit, isFairPrice, isInTrouble, isPlayersWish, leadFavour, needsMoney, openMotion, readinessFor, pendingMotions,
  poorIsEnough,
} from './governance';
import { abilityStars, averagePersonStars } from './knowledge';
import { aiEstimateValue } from './investors';
import { offerSeats } from './jobs';
import { agreedPayM, keepsCourse, keepsPay } from './mandate';
import { askedPerShare, canStillAsk, canStillOffer } from './mna';
import { salaryFor } from './pay';
import { openProposal, proposalBlock, recentRejections } from './proposals';
import type { RecentRejections } from './proposals';
import { hasDirectors, seatOf } from './roles';
import { candidatesFor, mayChangeCourse, timesUsual, wantedCourse } from './team';
import { leverOf } from './traits';
import { COURSES, PUBLIC, WORLD } from './types';
import type { Company, Id, Motion, MotionKind, World } from './types';
import { annualProfit } from './valuation';

/** Days a CEO is given before their board asks whether they should go. */
const CEO_TRIAL_DAYS = 365;
/** Days for which a board that has refused somebody as its Chair does not put them forward again. */
const CHAIR_REST_DAYS = 365;
/** Days for which a board that has refused another pay for who leads the company is not asked again. */
const PAY_REST_DAYS = 365;
/** What the largest shareholder run by the game may ask for, the gravest first: one thing a quarter. */
const HOLDER_ASKS = ['liquidation', 'seekSale', 'replaceCeo'] as const;

/** Months after a game begun before boards is opened in which nobody run by the game asks for a CEO to go, a sale or a closure. */
const OLD_GAME_QUIET_MONTHS = 24;

/**
 * Whether this is a game begun before boards that was opened with them less than two
 * years ago. Its CEOs were never judged by anybody: a third of them look poor to
 * some shareholder, and would all be voted out in the first year. For two years
 * directors and shareholders run by the game leave them, and the companies, as they
 * are; the player may still ask. The day of opening is the one noted for those past
 * the age of retirement (upgrade.ts).
 */
function isSettlingIn(w: World): boolean {
  const opened = w.pack.params.team.retireSpreadFromDay;
  return opened !== null && w.day < addMonths(opened, OLD_GAME_QUIET_MONTHS);
}

const mid = ({ low, high }: { low: number; high: number }) => (low + high) / 2;
const answer = (yes: boolean) => (yes ? 'yes' : 'no');

/**
 * The vote of a director run by the game. Null (they say nothing) for the player,
 * and for whoever sits in the player's right beside them until the player has voted:
 * then they vote the same. Where the player has left the room to them, they are for what
 * the player has asked for, and on the rest vote as whoever sits in anybody else's right.
 *
 * Whoever leads the company, and whoever sits in their right, is against their own
 * removal whatever they think of themself: nobody learns from that vote how good
 * they are. A seat held in a holder's right votes as the holder judges; an
 * independent by what they see of the CEO and of the cash. Nobody votes for the player
 * on what the player may not vote on.
 */
export function aiBoardVote(w: World, m: Motion, directorId: Id): 'yes' | 'no' | null {
  const c = w.companies[m.companyId];
  const seat = c === undefined ? null : seatOf(c, directorId);
  if (c === undefined || seat === null) return null;
  const player = w.playerId;
  if (player !== null) {
    if (directorId === player || w.persons[directorId]?.isPlayer === true) return null;
    if (seat.holderId === player && seatOf(c, player) !== null) return m.votes[player] ?? null;
  }
  // Whoever sits in the right of a holding on which nobody decides has nobody to speak for.
  if (seat.holderId !== null && isMute(w, seat.holderId)) return null;
  if (isConflicted(w, m, directorId)) return null;
  if (player !== null && seat.holderId === player && isPlayersWish(m, player)) return 'yes';
  const { board } = w.pack.params.team;
  // What a CEO asks for, as the player does: those run by the game leave it to their board.
  const isAsked = m.proposerId !== null && m.proposerId === c.ceoId;
  /** Whoever the seat is held for judges, and with what they think of the player. */
  const voter = seat.holderId ?? directorId;
  const { judgment, vote: aLittle } = w.pack.params.bonds.moves;
  const favour = () => judgment * favourOf(w, c, m, voter);
  switch (m.kind) {
    case 'course':
      return answer(COURSES[m.payload.course!] === wantedCourse(w, c) || (isAsked && trustsCeo(w, c, directorId, favour())));
    case 'ceoPay':
      return answer(!isAsked || m.payload.payM! <= salaryFor(w, c, c.ceoId, 'ceo') * (1 + aLittle * Math.max(0, favourOf(w, c, m, voter))) || canBeGenerous(w, c));
    case 'electChair': {
      const candidate = m.payload.personId!;
      // Whoever stands for an empty chair is weighed against who the game would have put there.
      const chair = c.board?.chairId ?? (isCandidacy(m) ? chairCandidate(w, c) : null);
      // With nobody else for the chair there is nothing to weigh.
      return answer(chair === null || chair === candidate || fameOf(w, candidate) + fameFavour(w, c, m, voter) >= fameOf(w, chair));
    }
    case 'acquire':
      // Asked for by the player, whoever leads now: the offer is on what they think it is worth.
      if (m.proposerId !== null) return answer(isGoodPurchase(w, m, directorId));
      return answer(canStillOffer(w, c.id, m.payload.targetId!, m.payload.premiumPermille!));
    case 'replaceCeo':
      if (directorId === c.ceoId || seat.holderId === c.ceoId) return 'no';
      if (isHeadless(w, c)) return answer(holderFavours(w, c, m, voter));
      // Whoever asks for more than the post pays is for a company that can pay it.
      if (m.payload.payM !== undefined && m.payload.payM > salaryFor(w, c, m.payload.successorId!, 'ceo') && !canBeGenerous(w, c)) return 'no';
      if (isMuchBetter(w, c, m, voter)) return 'yes';
      if (seat.holderId !== null) return answer(holderFavours(w, c, m, seat.holderId));
      return answer(mid(abilityStars(w, directorId, c.ceoId, 'lead')) - leadFavour(w, c, m, voter) < board.poorCeoStars && poorIsEnough(w, c));
    case 'capitalIncrease':
      if (seat.holderId !== null) return answer(holderFavours(w, c, m, seat.holderId));
      return answer(needsMoney(w, c, directorId, m.proposerId) && isFairPrice(w, c, m, directorId));
    case 'dividend':
      return seat.holderId === null ? 'yes' : answer(holderFavours(w, c, m, seat.holderId));
    // Matters of the shareholders: no board votes on them.
    case 'acquisition':
    case 'ipo':
    case 'liquidation':
    case 'seekSale':
    case 'appointIndependent':
    case 'revokeIndependent':
    case 'related':
    case 'reshape':
    case 'face':
      return null;
  }
}

/** Whether the director lets whoever leads the company choose its course: a CEO who looks no worse than most, of a company that is well. */
function trustsCeo(w: World, c: Company, directorId: Id, favour: number): boolean {
  return !isInTrouble(w, c) && runwayMonths(w, c) >= w.pack.params.team.courseCashMonths
    && mid(abilityStars(w, directorId, c.ceoId, 'lead')) + favour >= averagePersonStars(w);
}

/** Whether the company can pay its CEO more than the post does: it is well, and could afford one more at its top. */
function canBeGenerous(w: World, c: Company): boolean {
  return !isInTrouble(w, c) && (annualProfit(c) > 0 || runwayMonths(w, c) >= w.pack.params.team.hireMinRunwayMonths);
}

/** Whether the offer the player has asked for can be made, and is not more than the director would ever pay on top of what they think the target goes for: the bold a little more, and any of them for somebody easy to follow. */
function isGoodPurchase(w: World, m: Motion, directorId: Id): boolean {
  const { targetId, premiumPermille } = m.payload as { targetId: Id; premiumPermille: number };
  if (!canStillAsk(w, m.companyId, targetId, premiumPermille)) return false;
  const tilt = leverOf(w, directorId, 'risk', m.companyId, true) + readinessFor(w, directorId, m.proposerId, m.companyId);
  const most = aiEstimateValue(w, directorId, targetId) * (1 + w.pack.params.acquisitionPremium[1] * (1 + tilt));
  return askedPerShare(w, w.companies[targetId]!, premiumPermille) * w.companies[targetId]!.sharesOutstanding <= most;
}

/**
 * Whether the successor an item names, if any, looks to `eyes` so much better at leading
 * than who leads the company that they would have the change even in good times. Who is
 * named themself looks as everybody does: what they think of themself would tell too much.
 */
function isMuchBetter(w: World, c: Company, m: Motion, eyes: Id): boolean {
  const { successorId } = m.payload;
  if (successorId === undefined || w.persons[successorId]?.deathDay !== null) return false;
  const looks = (personId: Id) => mid(abilityStars(w, eyes === successorId ? WORLD : eyes, personId, 'lead'));
  return looks(successorId) + leadFavour(w, c, m, eyes) >= looks(c.ceoId) + w.pack.params.team.board.betterCeoStars;
}

/** The directors run by the game who would vote for the item: they ask for it, if its Chair would put it off. Ascending. */
export function wouldBack(w: World, m: Motion): Id[] {
  const seats = w.companies[m.companyId]?.board?.seats ?? [];
  return seats.map((seat) => seat.personId).filter((id) => aiBoardVote(w, m, id) === 'yes').sort((a, b) => a - b);
}

/** How whoever is run by the game votes: a shareholder out of their own interest, a director as directors do. */
export function voteOfAnyone(w: World, m: Motion, voterId: Id): 'yes' | 'no' | null {
  return m.body === 'board' ? aiBoardVote(w, m, voterId) : aiVote(w, m, voterId);
}

/** The kinds of motion of the company still awaiting an outcome: open, or passed and not carried out yet. */
function kindsPending(w: World, c: Company): Set<MotionKind> {
  const kinds = new Set<MotionKind>();
  for (const m of pendingMotions(w, c.id)) if (m.status !== 'rejected') kinds.add(m.kind);
  return kinds;
}

/** Whether the board should ask if the CEO is to go: long enough in the post, poor in the eyes of the Chair, and the company in trouble. */
function ceoIsFailing(w: World, c: Company): boolean {
  const eyes = c.board?.chairId ?? WORLD;
  // A Chair who finds it hard to send people away gives them longer, one who does not less.
  if (w.persons[c.ceoId] === undefined || w.day - c.ceoSinceDay < CEO_TRIAL_DAYS * timesUsual(1 + leverOf(w, eyes, 'loyalty', c.id))) return false;
  if (mid(abilityStars(w, eyes, c.ceoId, 'lead')) >= w.pack.params.team.board.poorCeoStars) return false;
  return isInTrouble(w, c);
}

/** Who has been refused as Chair in the last year, by company: read once for all of them, as there are motions by the thousand. */
function refusedChairs(w: World): Map<Id, Id[]> {
  const refused = new Map<Id, Id[]>();
  for (const id of w.motionIds) {
    const { companyId, kind, status, result, deadlineDay, payload } = w.motions[id]!;
    if (kind !== 'electChair' || status !== 'rejected' || w.day - (result?.day ?? deadlineDay) >= CHAIR_REST_DAYS) continue;
    const those = refused.get(companyId);
    if (those === undefined) refused.set(companyId, [payload.personId!]);
    else those.push(payload.personId!);
  }
  return refused;
}

/**
 * Whether the board has said no in the last year to another pay for who leads the company: it is not asked again every quarter where the
 * player answers, because they lead it, sit there or have a part that counts (`isPlayersCare`).
 */
function wasRefusedPay(w: World, c: Company): boolean {
  if (w.playerId === null || !(isPlayersCare(w, c) || seatOf(c, w.playerId) !== null)) return false;
  return w.motionIds.some((id) => {
    const { companyId, kind, status, result, deadlineDay, payload } = w.motions[id]!;
    return companyId === c.id && kind === 'ceoPay' && status === 'rejected' && payload.ceoId === c.ceoId && w.day - (result?.day ?? deadlineDay) < PAY_REST_DAYS;
  });
}

/**
 * The items the board of the company opens at its quarterly meeting, each only if
 * none of its kind awaits an outcome: a Chair if it has none and somebody can take
 * the chair; the course, if the company would take another and may; the pay of the
 * CEO, if it is not what the post pays; the removal of a CEO who is failing, unless it
 * said no to that lately. What the board has granted to a player who leads the company, a
 * course for a while, their pay for as long as the post is not worth much less, is left as it is. Nobody is put forward to chair it for a year after a no. Nobody is put forward for a chair that has been offered to the player.
 */
function openItems(
  w: World, c: Company, pending: Set<MotionKind>, rejections: RecentRejections, refused: Id[], isChairOffered: boolean,
): void {
  const board = c.board!;
  if (board.chairId === null && !isChairOffered && !pending.has('electChair')) {
    const personId = chairCandidate(w, c, refused);
    if (personId !== null) openMotion(w, c.id, 'electChair', null, { personId });
  }
  if (!pending.has('course') && mayChangeCourse(w, c) && (!keepsCourse(w, c) || isInTrouble(w, c))) {
    const wanted = wantedCourse(w, c);
    if (wanted !== c.course) openMotion(w, c.id, 'course', null, { course: COURSES.indexOf(wanted) });
  }
  if (!pending.has('ceoPay')) {
    // Too much by now: what the post pays, or nobody would ever ask for less.
    const payM = agreedPayM(w, c) === null ? duePayM(w, c, salaryFor(w, c, c.ceoId, 'ceo')) : keepsPay(w, c) ? agreedPayM(w, c)! : salaryFor(w, c, c.ceoId, 'ceo');
    if (payM !== c.ceoPayM && !wasRefusedPay(w, c)) openMotion(w, c.id, 'ceoPay', null, { payM });
  }
  // A board that has said no does not ask itself again every quarter: the rest holds for it as for a shareholder.
  if (pending.has('replaceCeo') || rejections.has(c.id, 'replaceCeo') || isSettlingIn(w)) return;
  if (ceoIsFailing(w, c)) openMotion(w, c.id, 'replaceCeo', null);
}

/**
 * The Chair run by the game puts off, once and where it may, each item whose voting
 * begins today and that it would vote against. The other directors run by the game who
 * are for it ask, then and there, that it be voted (`Motion.backers`): with whoever put
 * it on the table and their delegates, if they are most of those who sit the Chair may
 * not. A Chair who is the player, or sits in the player's right beside them, is left to decide.
 */
function deferItems(w: World, c: Company): void {
  const chair = c.board!.chairId;
  if (chair === null) return;
  for (const m of pendingMotions(w, c.id)) {
    if (m.body !== 'board' || m.status !== 'open' || m.votingFromDay !== w.day || m.deferredOnce) continue;
    if (aiBoardVote(w, m, chair) !== 'no') continue;
    for (const personId of wouldBack(w, m)) addBacker(w, m.id, personId);
    deferItem(w, m.id, chair);
  }
}

/** Whether the holder sits on the board of the company, or somebody does in their right. */
function hasSeat(c: Company, holderId: Id): boolean {
  return (c.board?.seats ?? []).some((seat) => seat.personId === holderId || seat.holderId === holderId);
}

/**
 * The shareholder run by the game who may speak for the others: a living person or
 * a fund, that decides on the most shares, the lowest id among equals; never the public, the
 * player, another company or whoever leads this one. Null if there is none.
 */
function largestHolder(w: World, c: Company): Id | null {
  let [best, most] = [null as Id | null, 0];
  const by = blocOf(w, c);
  for (const key in by) {
    const id = Number(key);
    const shares = by[id]!;
    if (shares < most || (shares === most && best !== null && id > best)) continue;
    if (id === PUBLIC || id === w.playerId || id === c.ceoId) continue;
    const person = personOf(w, id);
    const isPerson = person !== undefined && person.deathDay === null && !person.isPlayer;
    if (isPerson || w.funds[id] !== undefined) [best, most] = [id, shares];
  }
  return best;
}

/**
 * What the largest shareholder run by the game asks for, by the judgement it votes
 * with and under the blocks that hold the player: to close a company in decline that
 * loses money, to look for a buyer, to change a poor CEO; one thing a quarter, the
 * first it wants and may ask. The shareholders vote on the first two at once; the
 * change of CEO is an item for the next meeting of the board, where one sits. Whoever
 * has a seat does not ask for that from outside: the board has its own way. Nobody
 * asks to sell a company already for sale, or a listed one, which nobody can buy whole.
 * Nobody asks for anything in the first two years of a game begun before boards.
 */
function holderAsks(w: World, c: Company, rejections: RecentRejections): void {
  if (c.sharesOutstanding === 0 || isSettlingIn(w) || isDecidingExit(w, c.id)) return;
  const holderId = largestHolder(w, c);
  if (holderId === null) return;
  for (const kind of HOLDER_ASKS) {
    if (kind === 'seekSale' && (c.listed || (c.seekingSaleUntil !== null && c.seekingSaleUntil > w.day))) continue;
    if (kind === 'replaceCeo' && hasSeat(c, holderId)) continue;
    if (!holderFavours(w, c, { kind, payload: {} }, holderId)) continue;
    if (proposalBlock(w, c.id, holderId, kind, rejections) !== null) continue;
    openProposal(w, c.id, holderId, kind);
    return;
  }
}

/**
 * Who has most of a holding for whom nobody decides, of those run by the game, puts to the vote that somebody does: themself, if they can, or whoever its board would have. Not
 * where it is the player who has enough of it, and nobody else: it is theirs to ask.
 */
function askForHead(w: World, c: Company): void {
  const holderId = largestHolder(w, c);
  if (holderId === null || !canPropose(w, c.id, holderId)) return;
  openMotion(w, c.id, 'replaceCeo', holderId, candidatesFor(w, c, 'ceo', WORLD).includes(holderId) ? { successorId: holderId } : {});
}

/**
 * The items of a holding: somebody to decide for it, if nobody does; for its board, a Chair if it has none, somebody for a vacant seat, and, if it is listed, whether who leads it
 * is to go, by what any board goes by (`ceoIsFailing`).
 */
function openHoldingItems(w: World, c: Company, refused: Id[], rejections: RecentRejections): void {
  const pending = kindsPending(w, c);
  if (!pending.has('replaceCeo') && isHeadless(w, c)) askForHead(w, c);
  if (c.board === null) return;
  const isJudged = c.listed && hasDirectors(c) && !rejections.has(c.id, 'replaceCeo') && !kindsPending(w, c).has('replaceCeo');
  if (isJudged && ceoIsFailing(w, c)) openMotion(w, c.id, 'replaceCeo', null);
  const personId = hasDirectors(c) && c.board.chairId === null && !pending.has('electChair') ? chairCandidate(w, c, refused) : null;
  if (personId !== null) openMotion(w, c.id, 'electChair', null, { personId });
  if (c.board.seats.length < c.board.size && !pending.has('appointIndependent')) openMotion(w, c.id, 'appointIndependent', null, { personId: recruitDirector(w, c) });
  if (hasDirectors(c)) deferItems(w, c);
}

/**
 * Each quarter start, for every company by ascending id: the items its board must
 * discuss, a director for a vacant seat put to the shareholders, what its Chair puts
 * off, and what its largest shareholder run by the game asks for. Only the search for
 * a director draws from the generator. The board of a holding only sees to its own chair and seats, and to
 * who leads it: what else its holders ask of it is of partners.ts, and it has no course.
 */
export function stepBoardsQuarter(w: World): void {
  // Nothing is rejected within this step: read once, it holds for every company.
  const rejections = recentRejections(w);
  const refused = refusedChairs(w);
  for (const { id } of everyCompany(w)) {
    const c = w.companies[id];
    if (c === undefined) continue;
    if (isHolding(c)) {
      openHoldingItems(w, c, refused.get(id) ?? [], rejections);
      continue;
    }
    if (c.board !== null) {
      const pending = kindsPending(w, c);
      const offered = offerSeats(w, c);
      if (hasDirectors(c)) openItems(w, c, pending, rejections, refused.get(id) ?? [], offered.chair);
      // One candidate at a time: the shareholders name and remove who sits by nobody's right.
      if (c.board.seats.length < c.board.size && !offered.seat && !pending.has('appointIndependent')) {
        openMotion(w, c.id, 'appointIndependent', null, { personId: recruitDirector(w, c) });
      }
      if (hasDirectors(c)) deferItems(w, c);
    }
    holderAsks(w, c, rejections);
  }
}
