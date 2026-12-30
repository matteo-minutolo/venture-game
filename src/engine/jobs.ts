/**
 * The posts of the player: what they are offered, what they ask for, and how they take and leave
 * a post. Whoever is run by the game takes and leaves theirs in team.ts and board.ts, which ask here
 * whether a post is being kept for the player.
 *
 * An offer draws nothing and takes no id of the world: all it changes for the others is that the post
 * waits for the answer, in a game begun before offers too. How a
 * company judges the player is told by what everybody makes of them: they can ask again and again, and
 * would otherwise measure the truth.
 */
import { companyAt, isAtWork, tallyOfPosts } from './beside';
import { abilityFor } from './abilities';
import { chairCandidate, syncBoard, takeBackSeat } from './board';
import { isQuarterStart, ymd } from './calendar';
import { daysWorked, isNewborn, seatBackFrom } from './careers';
import { leftSoon, stepDown } from './chair';
import { fameOf, fameStars } from './fame';
import { runwayMonths } from './financials';
import { isInTrouble, openMotion, pendingMotions } from './governance';
import { isHolding, isPaidBy } from './holdings';
import { isMinor } from './kin';
import { abilityStars, estimate, eyesOn } from './knowledge';
import { EXEC_AREAS, operativePayM, salaryFor } from './pay';
import { giveBackShares, playerOf, postData, reportPostLost, taxOn, tellOfWork, unvested } from './playerBooks';
import { hash01 } from './rng';
import { swayOf } from './sways';
import { written } from './marks';
import type { Mark } from './marks';
import { likingOf, tiltOf } from './bonds';
import { attentionCost, attentionOf, focusOf, holdsPost, rolesOf, seatOf, weighsOn } from './roles';
import {
  appointCeo, candidatesFor, chooserOf, giveShares, hireExec, inCrisis, partOffered, postsToFill, standingFor, vacate, withinReach,
} from './team';
import { WORLD } from './types';
import { annualProfit } from './valuation';
import { lifeAttention } from './lifeEvents';
import { newWorkId } from './workIds';
import type {
  Application, Cents, CommandResult, Company, Day, ErrorCode, ExecArea, Id, JobCommand, JobOffer, LeaveHow, PlayerState, PostRef,
  RefusalWhy, Tombstone, World,
} from './types';

/** What taking a post would change for the player. */
export interface JobPreview {
  /** Points of attention: what the post takes, and what all their posts would take with it. */
  attention: number;
  after: number;
  /** What their operative posts are worth, 0..1, today and then. */
  focus: number;
  focusAfter: number;
  /** Monthly: what they are paid today without a post, and would not be any more. */
  salaryLost: Cents;
}

/** What ends all that is open about somebody or about a company: it is no more, or they are. */
export type Gone = { companyId: Id; fate?: Tombstone['fate'] } | { personId: Id };

/** Why an offer is no longer there, as the log says it. */
export type OfferEnd = 'refused' | 'expired' | 'postTaken' | 'seatLost' | 'companyEnded' | 'gameOver' | 'passed';

/** Months of money below which a company is short of it for whoever is to lead it: such a one does not look outside for them. */
const SOUND_MONTHS = 12;
/** What each star of fame above two adds to the stars of whoever is judged for a post. */
const PER_FAME_STAR = 0.25, FAME_STARS_FROM = 2;
/** For so long a company does not think of somebody it said no to, who said no to it or took back what they had asked for, or who has left a post there. */
export const REST_DAYS = 365;
/** Days for which whoever wants to lead a company waits for its head to go. */
const WAIT_TO_LEAD_DAYS = 365;
/** What tells these draws from the others made after an id. */
const DRAW = { month: 20, company: 21, head: 22, grant: 23, grantSize: 24, answer: 25 };

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });
const mid = ({ low, high }: { low: number; high: number }) => (low + high) / 2;

type Player = { id: Id; state: PlayerState };

/** The player, if there is one still in the game. */
function playerInGame(w: World): Player | null {
  const player = playerOf(w);
  return player === null || player.state.gameOver ? null : player;
}

const offersOf = (w: World): JobOffer[] => Object.values(playerOf(w)?.state.jobOffers ?? {});
const isWaiting = (application: Application) => application.refused === undefined;
const isOperative = (kind: unknown) => kind === 'ceo' || kind === 'cLevel';

/** Whether the person leads the company or is one of its executives. */
const worksIn = (w: World, personId: Id, c: Company) =>
  rolesOf(w, personId).some((role) => role.companyId === c.id && isOperative(role.kind));

/** The post, as those who judge people for it know it. */
const nameOf = ({ kind, area }: Pick<PostRef, 'kind' | 'area'>) => (kind === 'cLevel' ? area! : kind === 'ceo' ? 'ceo' : 'director');

const isNaming = (w: World, c: Company, kind: 'appointIndependent' | 'electChair') =>
  pendingMotions(w, c.id).some((m) => m.kind === kind && m.status !== 'rejected');

/** Whether the company has a seat to give that is nobody's by right, and nobody is being put forward for it. */
const hasFreeSeat = (w: World, c: Company) =>
  c.board !== null && c.board.seats.length < c.board.size && !isNaming(w, c, 'appointIndependent');

/** Whether the board looks for a Chair, and nobody is being put forward. */
const hasFreeChair = (w: World, c: Company) => c.board !== null && c.board.chairId === null && !isNaming(w, c, 'electChair');

/** Of what the log says of the working life of who is played, whether it is of who is played now. */
const isAbout = (w: World, personId: Id | null): boolean => personId === null || personId === w.playerId;

/**
 * Whether the company and the player have lately had enough of each other: they refused its offer or
 * let it expire, or left a post there, by choice or not. The log remembers it.
 */
function isResting(w: World, companyId: Id): boolean {
  for (let i = w.news.length - 1; i >= 0; i--) {
    const { day, kind, companyId: about, personId, data } = w.news[i]!;
    if (w.day - day >= REST_DAYS) return false;
    // Who was played before may have had enough of them; who is now has not.
    if (about !== companyId || !isAbout(w, personId)) continue;
    if (kind === 'postLost' || (kind === 'jobOfferClosed' && (data.reason === 'refused' || data.reason === 'expired'))) return true;
  }
  return false;
}

/** The companies that the player leads or has led, or an area of them, as far as the log remembers. */
const workedAt = (w: World, playerId: Id): Id[] => [
  ...rolesOf(w, playerId).filter(({ kind }) => isOperative(kind)).map(({ companyId }) => companyId),
  ...w.news.filter(({ kind, personId, data }) => kind === 'postLost' && isOperative(data.kind) && isAbout(w, personId)).map(({ companyId }) => companyId!),
];

/** Days for which somebody must have led a company, or an area of one, for others to come and offer them the lead of theirs. */
const WORKED_DAYS = 365;

/** Whether others may come and offer the player the lead of their company: a month at the head of one that then failed is not enough. */
export const hasWorked = (w: World): boolean => daysWorked(w) >= WORKED_DAYS;

/** Whether all that the player has ever led are companies of their own that have not grown: why nobody offers them the lead of another. */
export function hasLedOnlyNewborn(w: World, playerId: Id): boolean {
  const companies = workedAt(w, playerId);
  return companies.length > 0 && companies.every((companyId) => isNewborn(w, companyId));
}

/** Whether the company has something open with the player already: an offer, or an application, answered or not. */
const isInTouch = ({ state }: Player, companyId: Id) =>
  [...Object.values(state.jobOffers), ...Object.values(state.applications)].some((open) => open.companyId === companyId);

/** What somebody would bring to a post, in the eyes of who chooses: stars, as far as their time goes, and something for their fame. */
function worthOf(w: World, eyes: Id, personId: Id, post: ExecArea | 'ceo' | 'director', focus = 1): number {
  const ability = post === 'director' ? 'lead' : abilityFor(post);
  return mid(abilityStars(w, eyes, personId, ability)) * focus + PER_FAME_STAR * Math.max(0, fameStars(fameOf(w, personId)) - FAME_STARS_FROM);
}

/**
 * Whether the company would take the player rather than the best of those who would come this month.
 * Who chooses sees from close only a player who has a post there. Somebody who already has more to do
 * than anybody can is worth less to whoever would hire them.
 */
function isPreferred(w: World, c: Company, playerId: Id, ref: PostRef): boolean {
  const post = nameOf(ref);
  const chooser = post === 'ceo' ? chooserOf(w, c) : post === 'director' ? WORLD : c.ceoId;
  // What life takes of their time for a month or two is nobody's business there: an evening with a friend costs no post.
  const focus = Math.min(1, w.pack.params.team.attentionLimit / Math.max(1, jobPreview(w, playerId, ref).after - lifeAttention(w, playerId)));
  const theirs = worthOf(w, holdsPost(w, playerId, c.id) ? chooser : WORLD, playerId, post, focus);
  const { offers, lead } = w.pack.params.bonds.moves;
  // Who is to lead is not chosen for a name, and little out of friendship (R183).
  const liking = post === 'ceo' ? lead[isInTrouble(w, c) ? 1 : 0] * likingOf(w, whoTakes(w, c, ref)) : offers * tiltOf(w, whoTakes(w, c, ref), playerId);
  return candidatesFor(w, c, post, chooser).every((id) => theirs + liking >= worthOf(w, chooser, id, post));
}

/** Whose liking for the player counts for that post: who chooses who is to lead, who leads for their team, who chairs the board, or leads the company, for a seat. */
const whoTakes = (w: World, c: Company, { kind }: PostRef): Id => (kind === 'ceo' ? chooserOf(w, c) : kind === 'cLevel' ? c.ceoId : c.board?.chairId ?? c.ceoId);

/** Whether what they think of the player is why the company takes them, or does not. */
const jobSways = (w: World, c: Company, playerId: Id, ref: PostRef): Mark[] =>
  swayOf(w, 'post', whoTakes(w, c, ref), () => (isPreferred(w, c, playerId, ref) ? 1 : 0), { byAwe: ref.kind !== 'ceo' });

/** How many offers a year reach the player, for how well known they are; 0 if this world makes none. */
function offersAYear(w: World, playerId: Id): number {
  const { offersPerYear, perFameStar } = w.pack.params.jobs;
  return offersPerYear + perFameStar * (fameStars(fameOf(w, playerId)) - 1);
}

const hasRoomForOffers = (w: World, { state }: Player) => Object.keys(state.jobOffers).length < w.pack.params.jobs.maxOpen;

/** What a company of that kind pays its Chair, or an independent director. */
function feeFor(w: World, c: Company, kind: 'chair' | 'director'): Cents {
  const { fee, feeStages } = w.pack.params.jobs;
  if (!feeStages.includes(c.stage)) return 0;
  return Math.round((kind === 'chair' ? fee.chair : fee.independent) * c.ceoPayM);
}

/** What the seat the person has in the company would pay them if it were the only one: nothing to who sits for a stake or already works there. */
function feeDue(w: World, companyId: Id, personId: Id): Cents {
  const c = companyAt(w, companyId);
  const seat = c === undefined ? null : seatOf(c, personId);
  if (c === undefined || seat === null) return 0;
  const isChair = c.board!.chairId === personId;
  // Said at once of most, who sit there for what they own of it.
  if ((!isChair && seat.kind !== 'independent') || (isAtWork(tallyOfPosts(w, personId)) && worksIn(w, personId, c)) || (isHolding(c) && !isPaidBy(w, personId, companyId))) return 0;
  return feeFor(w, c, isChair ? 'chair' : 'director');
}

/** What the company pays somebody who sits on its board a month. One person is paid for so many seats, those they have had for longest. */
export function seatFeeM(w: World, c: Company, personId: Id): Cents {
  const { fee, paidSeats } = w.pack.params.jobs;
  if (fee.chair === 0 && fee.independent === 0) return 0;
  const due = feeDue(w, c.id, personId);
  if (due === 0) return 0;
  const seats = rolesOf(w, personId).filter(({ kind }) => kind === 'director' || kind === 'chair');
  if (seats.length <= paidSeats) return due;
  const paid = seats
    .filter(({ companyId }) => feeDue(w, companyId, personId) > 0)
    .sort((a, b) => a.sinceDay - b.sinceDay || a.companyId - b.companyId)
    .slice(0, paidSeats);
  return paid.some(({ companyId }) => companyId === c.id) ? due : 0;
}

/** What the company pays a month whoever chairs its board and its independents, all together; among its costs, like the pay of its team. */
export function seatFeesM(w: World, c: Company): Cents {
  const { fee, feeStages } = w.pack.params.jobs;
  if (c.board === null || (fee.chair === 0 && fee.independent === 0) || !feeStages.includes(c.stage)) return 0;
  return c.board.seats.reduce((sum, { personId }) => sum + seatFeeM(w, c, personId), 0);
}

/** What the post would pay the player a month; for a seat or a chair, nothing beyond those one person is paid for. */
export function payFor(w: World, c: Company, playerId: Id, { kind, area }: PostRef): Cents {
  if (kind === 'ceo') return salaryFor(w, c, playerId, 'ceo');
  if (kind === 'cLevel') return salaryFor(w, c, playerId, area!);
  if (worksIn(w, playerId, c)) return 0;
  const paid = rolesOf(w, playerId).filter((role) => role.companyId !== c.id && feeDue(w, role.companyId, playerId) > 0).length;
  return paid < w.pack.params.jobs.paidSeats ? feeFor(w, c, kind) : 0;
}

/**
 * What the posts of the player bring in a month, before and after tax, and the salary of the game they
 * have besides: null while an operative post pays them.
 */
export function incomeM(w: World, playerId: Id): { gross: Cents; net: Cents; generic: Cents | null } {
  let [gross, net] = [0, 0];
  let isPaid = false;
  for (const { companyId, kind, area } of rolesOf(w, playerId)) {
    const c = w.companies[companyId];
    if (c === undefined || kind === 'shareholder') continue;
    const pay = kind === 'ceo' ? c.ceoPayM : kind === 'cLevel' ? (c.execs[area!]?.salaryM ?? 0) : seatFeeM(w, c, playerId);
    gross += pay;
    net += pay - taxOn(w, pay);
    isPaid ||= isOperative(kind) && pay > 0;
  }
  return { gross, net, generic: isPaid ? null : isMinor(w, playerId) ? 0 : (playerOf(w)?.state.salaryM ?? 0) };
}

function openOffer(w: World, c: Company, { id: playerId, state }: Player, ref: PostRef, why: JobOffer['why'], sways: Mark[] = []): void {
  const { kind, area } = ref;
  const payM = payFor(w, c, playerId, ref);
  const id = newWorkId(w);
  const luck = (draw: number) => hash01(w.seed, c.id, draw, w.day);
  state.jobOffers[id] = {
    id, companyId: c.id, kind, area, payM,
    sharesPart: kind === 'cLevel' ? partOffered(w, c, luck(DRAW.grant), luck(DRAW.grantSize)) : 0,
    openedDay: w.day, expiresDay: w.day + w.pack.params.jobs.offerDays, why,
  };
  tellOfWork(w, 'jobOffered', c.id, { ...postData(ref), payM, offerId: id, ...written(sways) });
}

/** Takes the offer away and tells the player why. Whoever was only waiting for their answer to leave the head of the company goes. */
function closeOffer(w: World, offer: JobOffer, reason: OfferEnd): void {
  delete w.player!.jobOffers[offer.id];
  const { companyId, kind, why } = offer;
  // Nothing is said of a company that is no more: the news of its end are enough. Of who has died or retired, `closeAffairs` (succession.ts) says it once for all.
  if (reason !== 'companyEnded' && reason !== 'passed') tellOfWork(w, 'jobOfferClosed', companyId, { ...postData(offer), reason });
  const c = w.companies[companyId];
  const goesAhead = reason === 'refused' || reason === 'expired' || reason === 'gameOver' || reason === 'passed';
  if (goesAhead && c !== undefined && kind === 'ceo' && why !== 'vacant') appointCeo(w, c, null, why);
}

/** Why the post offered is no longer there for the player to take; null if it is. */
function whyGone(w: World, playerId: Id, { companyId, kind, area, openedDay }: JobOffer): OfferEnd | null {
  const c = w.companies[companyId];
  if (c === undefined) return 'companyEnded';
  switch (kind) {
    case 'ceo':
      // Whoever was to go has gone by another door: somebody else has led it since.
      return c.ceoId === playerId || c.ceoSinceDay >= openedDay ? 'postTaken' : null;
    case 'cLevel':
      return c.execs[area!] !== null || worksIn(w, playerId, c) ? 'postTaken' : null;
    case 'director':
      return hasFreeSeat(w, c) && seatOf(c, playerId) === null ? null : 'postTaken';
    case 'chair':
      if (seatOf(c, playerId) === null) return 'seatLost';
      return hasFreeChair(w, c) ? null : 'postTaken';
  }
}

/** Puts the player in the post: at once where they work, by a vote where others elect them. */
function give(w: World, c: Company, playerId: Id, { kind, area }: PostRef, payM: Cents, sharesPart: number, how: LeaveHow): void {
  switch (kind) {
    case 'ceo':
      appointCeo(w, c, playerId, how);
      c.ceoPayM = payM;
      break;
    case 'cLevel':
      hireExec(w, c, area!, playerId, false).salaryM = payM;
      giveShares(w, c, playerId, sharesPart);
      break;
    case 'director':
      // It is the company that puts them forward, as when it looks for somebody by itself.
      openMotion(w, c.id, 'appointIndependent', null, { personId: playerId });
      break;
    case 'chair':
      openMotion(w, c.id, 'electChair', null, { personId: playerId });
      break;
  }
}

/**
 * What the company answers to an application, and what it does if it is a yes. A no because it takes nobody now says
 * nothing of the player: they may ask again when it does. Any other is remembered for a year.
 */
function answer(w: World, c: Company, player: Player, application: Application, no: RefusalWhy | null, how: LeaveHow = 'resigned'): void {
  tellOfWork(w, 'applicationAnswered', c.id, {
    ...postData(application), outcome: no === null ? 'accepted' : 'refused', ...(no !== null && { reason: no }),
    ...((no === null || no === 'betterCandidate') && written(jobSways(w, c, player.id, application))),
  });
  if (no !== null && no !== 'notHiring') {
    application.refused = { day: w.day, why: no };
    return;
  }
  delete player.state.applications[application.id];
  if (no === null) give(w, c, player.id, application, payFor(w, c, player.id, application), 0, how);
}

/** Why the company says no today to who asks for the post of an executive or a seat; null if it is a yes. */
function refusalOf(w: World, c: Company, playerId: Id, application: Application): RefusalWhy | null {
  const { kind, area } = application;
  if (kind === 'cLevel' ? !postsToFill(w, c).includes(area!) : c.board === null) return 'notHiring';
  if (kind === 'director' && !hasFreeSeat(w, c)) return 'betterCandidate';
  return isPreferred(w, c, playerId, application) ? null : 'betterCandidate';
}

/** Each day: offers that expire, answers that are due. */
export function stepJobsDay(w: World): void {
  const player = playerInGame(w);
  if (player === null) return;
  // What the votes of today have already settled is not to be settled again.
  tidyJobs(w);
  for (const offer of offersOf(w)) if (w.day >= offer.expiresDay) closeOffer(w, offer, 'expired');
  for (const application of Object.values(player.state.applications)) {
    const { id, companyId, kind, answersDay, refused } = application;
    if (refused !== undefined) {
      if (w.day - refused.day >= REST_DAYS) delete player.state.applications[id];
    } else if (w.day >= answersDay) {
      const c = w.companies[companyId]!;
      // Whoever leads it has not gone in all this time.
      answer(w, c, player, application, kind === 'ceo' ? 'notHiring' : refusalOf(w, c, player.id, application));
    }
  }
}

/** What the company would offer the player this month; null if it looks for nobody, or for somebody better or cheaper. */
function openingFor(w: World, c: Company, playerId: Id): PostRef | null {
  if (!worksIn(w, playerId, c)) {
    const reach = withinReach(w, c);
    const worth = (area: ExecArea) => worthOf(w, WORLD, playerId, area);
    const posts = postsToFill(w, c)
      .filter((area) => standingFor(w, playerId, area) <= reach)
      // What they are best at first: whoever offers has looked at who they are.
      .sort((a, b) => worth(b) - worth(a) || EXEC_AREAS.indexOf(a) - EXEC_AREAS.indexOf(b));
    for (const area of posts) {
      const post: PostRef = { companyId: c.id, kind: 'cLevel', area };
      if (isPreferred(w, c, playerId, post)) return post;
    }
  }
  // Boards look for people today, if it is the start of a quarter: a seat is offered between two meetings.
  if (isQuarterStart(w.day) || !hasFreeSeat(w, c) || seatOf(c, playerId) !== null) return null;
  const seat: PostRef = { companyId: c.id, kind: 'director', area: null };
  return isPreferred(w, c, playerId, seat) ? seat : null;
}

const mayApproach = (w: World, player: Player, companyId: Id) => !isInTouch(player, companyId) && !isResting(w, companyId);

/** Whether the person has left the chair of that board, by choice or not, too lately to be asked back. */
const hasLeftChair = (w: World, personId: Id, companyId: Id) =>
  (w.careers[personId] ?? []).some((post) => post.companyId === companyId && post.kind === 'chair' && w.day - post.to < REST_DAYS);

/** The chair of a board where the player already sits, if it is empty between two meetings and nobody there who could is better known. */
function offerChairs(w: World, player: Player): void {
  if (isQuarterStart(w.day)) return;
  for (const role of rolesOf(w, player.id)) {
    const c = w.companies[role.companyId];
    if (role.kind !== 'director' || c === undefined || !hasFreeChair(w, c) || !hasRoomForOffers(w, player)) continue;
    if (fameOf(w, player.id) < fameOf(w, chairCandidate(w, c)) || !mayApproach(w, player, c.id)) continue;
    if (hasLeftChair(w, player.id, c.id)) continue;
    openOffer(w, c, player, { companyId: c.id, kind: 'chair', area: null }, 'vacant');
  }
}

/** Each month: who offers the player a post, an empty one or a seat, one a month at most; and the chairs of their own boards. */
export function stepJobsMonth(w: World): void {
  const player = playerInGame(w);
  // Nobody offers a post to who may not take one (R225).
  if (player === null || isMinor(w, player.id)) return;
  const aYear = offersAYear(w, player.id);
  if (aYear <= 0) return;
  offerChairs(w, player);
  const { y, m } = ymd(w.day);
  const month = 12 * y + m;
  if (!hasRoomForOffers(w, player) || hash01(w.seed, player.id, DRAW.month, month) >= aYear / 12) return;
  const drawn = w.companyIds
    .map((id) => ({ id, at: hash01(w.seed, id, DRAW.company, month) }))
    .sort((a, b) => a.at - b.at || a.id - b.id)
    .slice(0, w.pack.params.jobs.companiesAMonth);
  for (const { id } of drawn) {
    const c = w.companies[id]!;
    if (c.ceoId === player.id || !mayApproach(w, player, id)) continue;
    const post = openingFor(w, c, player.id);
    if (post === null) continue;
    openOffer(w, c, player, post, 'vacant', jobSways(w, c, player.id, post));
    return;
  }
}

/** Whether that post is being kept for the player, who has not answered yet: nobody else is to be hired for it. */
export function heldForOffer(w: World, c: Company, area: ExecArea): boolean {
  const player = playerOf(w);
  if (player === null) return false;
  for (const id in player.state.jobOffers) {
    const offer = player.state.jobOffers[id as unknown as Id]!;
    if (offer.companyId === c.id && offer.area === area) return true;
  }
  return false;
}

/** Whether the company may go looking outside for who is to lead it: it has begun to work, and has money for a year or earns some. */
const isSound = (w: World, c: Company) => c.stage !== 'idea' && (annualProfit(c) > 0 || runwayMonths(w, c) >= SOUND_MONTHS);

/** How the money of a company looks to somebody: they are told by who offers them its lead that it is `sound`, or it seems to have less than half a year of it, or than a year. */
export type MoneySeen = 'sound' | 'underSixMonths' | 'underAYear';

/**
 * What the observer can tell of the money of the company where they may work: null if it seems enough, for a year at least.
 * It is worked out from the very estimates its page shows them, and said in classes, so that it tells nothing
 * more than they do. Only `sound` is certain: who offers its lead to somebody from outside says so, and it is true (see `isSound`).
 */
export function moneySeen(w: World, observerId: Id, c: Company, offered: JobOffer | null = null): MoneySeen | null {
  if (offered?.kind === 'ceo' && !worksIn(w, observerId, c) && isSound(w, c)) return 'sound';
  const eyes = eyesOn(w, observerId, c);
  const [cash, profitY] = (['cash', 'profitY'] as const).map((field) => {
    const { low, high } = estimate(w, eyes, c, field);
    return (low + high) / 2;
  });
  if (profitY! >= 0) return null;
  const months = cash! / (-profitY! / 12);
  if (months >= SOUND_MONTHS) return null;
  return months < SOUND_MONTHS / 2 ? 'underSixMonths' : 'underAYear';
}

/**
 * Whether the company thinks of the player now that its head is going: always, if they work there;
 * otherwise, if they have worked at the top of a company for a year, only a sound one, and only now and then, so
 * that a large world does not offer them a company a week.
 */
function thinksOfPlayer(w: World, c: Company, player: Player): boolean {
  if (isMinor(w, player.id)) return false;
  const aYear = offersAYear(w, player.id);
  if (aYear <= 0) return false;
  if (worksIn(w, player.id, c)) return true;
  if (!isSound(w, c)) return false;
  if (hash01(w.seed, c.id, DRAW.head, w.day) >= (w.pack.params.jobs.leadsOffered * aYear) / w.companyIds.length) return false;
  return hasWorked(w) && standingFor(w, player.id, 'ceo') <= withinReach(w, c);
}

/**
 * Asked when whoever leads the company is to go, and nobody has been named: true if the post is
 * offered to the player, or already is. Then nothing happens today: they stay, and this module calls
 * `appointCeo` once it knows, whether anybody asks again or not: a resignation is not drawn twice, and
 * a dismissal is asked once. True too if the player had asked to lead it and is taken: then they
 * already do. Never after a death, and never for a post the player themself is losing.
 */
export function succession(w: World, c: Company, how: LeaveHow): boolean {
  const player = playerInGame(w);
  if (player === null || c.ceoId === player.id) return false;
  if (offersOf(w).some((offer) => offer.companyId === c.id && offer.kind === 'ceo')) return true;
  const post: PostRef = { companyId: c.id, kind: 'ceo', area: null };
  const asked = Object.values(player.state.applications).find((a) => a.companyId === c.id && a.kind === 'ceo' && isWaiting(a));
  if (asked !== undefined) {
    const isTaken = isPreferred(w, c, player.id, post);
    answer(w, c, player, asked, isTaken ? null : 'betterCandidate', how);
    return isTaken;
  }
  if (!hasRoomForOffers(w, player) || !thinksOfPlayer(w, c, player)) return false;
  if (!mayApproach(w, player, c.id) || !isPreferred(w, c, player.id, post)) return false;
  openOffer(w, c, player, post, how, jobSways(w, c, player.id, post));
  return true;
}

/**
 * At each meeting, before the board looks for people: what of it is offered to the player, who has
 * not answered. For that the board puts nobody else forward.
 */
export function offerSeats(w: World, c: Company): { chair: boolean; seat: boolean } {
  const isOffered = (kind: PostRef['kind']) => offersOf(w).some((offer) => offer.companyId === c.id && offer.kind === kind);
  return { chair: isOffered('chair'), seat: isOffered('director') };
}

/** Closes the offers and the applications of who, or what, is gone. The company still says who had a post there. */
export function closeJobsOf(w: World, gone: Gone): void {
  const player = playerOf(w);
  if (player === null) return;
  if ('personId' in gone) {
    if (gone.personId !== player.id) return;
    for (const offer of offersOf(w)) closeOffer(w, offer, 'gameOver');
    player.state.applications = {};
    return;
  }
  const { companyId } = gone;
  const c = w.companies[companyId]!;
  for (const offer of offersOf(w)) if (offer.companyId === companyId) closeOffer(w, offer, 'companyEnded');
  for (const application of Object.values(player.state.applications)) {
    if (application.companyId !== companyId) continue;
    // Who is no more has answered nobody.
    delete player.state.applications[application.id];
  }
  // Who holds shares hears of the end of the company; who only works or sits there, of the end of their post.
  const holds = (c.shares[player.id] ?? 0) > 0;
  for (const { companyId: where, kind, area } of rolesOf(w, player.id)) {
    if (where !== companyId || kind === 'shareholder') continue;
    if (!holds || isOperative(kind)) reportPostLost(w, c, { kind, area }, 'laidOff', gone.fate);
  }
}

/** After each command and each day: closes what no longer makes sense, as an offer for a post that somebody has. */
export function tidyJobs(w: World): void {
  const player = playerOf(w);
  if (player === null) return;
  if (player.state.gameOver) {
    closeJobsOf(w, { personId: player.id });
    return;
  }
  for (const offer of offersOf(w)) {
    const why = whyGone(w, player.id, offer);
    if (why !== null) closeOffer(w, offer, why);
  }
  for (const application of Object.values(player.state.applications)) {
    if (!isWaiting(application)) continue;
    const c = w.companies[application.companyId]!;
    const { kind, area } = application;
    const hasIt = kind === 'director' ? seatOf(c, player.id) !== null : kind === 'ceo' ? c.ceoId === player.id : worksIn(w, player.id, c);
    // They have come to that post, or to a better one there, by another door.
    if (hasIt) delete player.state.applications[application.id];
    else if (kind === 'cLevel' && c.execs[area!] !== null) answer(w, c, player, application, 'betterCandidate');
  }
}

/** What a post would change for the player: nothing is promised, and nothing is changed. */
export function jobPreview(w: World, playerId: Id, post: PostRef): JobPreview {
  const { attention: points, attentionLimit } = w.pack.params.team;
  const [before, focus] = [attentionOf(w, playerId), focusOf(w, playerId)];
  const c = w.companies[post.companyId];
  const { kind, area } = post;
  const has = c === undefined || rolesOf(w, playerId).some((role) =>
    role.companyId === post.companyId && role.kind === kind && role.area === area);
  if (has) return { attention: 0, after: before, focus, focusAfter: focus, salaryLost: 0 };

  // Whoever rises to lead a company they work in leaves their own post there empty.
  const wasExec = kind === 'ceo' && EXEC_AREAS.some((other) => c.execs[other]?.personId === playerId);
  const attention = attentionCost(w, { personId: playerId, companyId: c.id, kind }, wasExec ? 1 : 0);
  // What the post takes the place of: another there, or a plain seat, which costs nothing to who leads the company.
  let saved = 0;
  const seat = seatOf(c, playerId);
  if (kind === 'ceo') {
    saved = (wasExec ? weighsOn(w, playerId, points.cLevel) : 0) + (seat !== null && c.board!.chairId !== playerId ? weighsOn(w, playerId, points.director) : 0);
  } else if (kind === 'chair' && seat !== null) saved = attentionCost(w, { personId: playerId, companyId: c.id, kind: 'director' });
  const after = before + attention - saved;
  const pays = isOperative(kind) && payFor(w, c, playerId, post) > 0;
  return {
    attention, after, focus, focusAfter: Math.min(1, attentionLimit / after),
    salaryLost: pays && operativePayM(w, playerId) === 0 ? (w.player?.salaryM ?? 0) : 0,
  };
}

/**
 * Why the player may not ask for that post now; null if they may: what the command and the screens
 * both ask. One thing at a time with each company, and as many answers to wait for as offers.
 */
export function applicationBlock(w: World, playerId: Id, post: PostRef): ErrorCode | null {
  const player = playerInGame(w);
  const c = w.companies[post?.companyId];
  if (player === null || player.id !== playerId) return 'notAllowed';
  if (c === undefined) return 'notFound';
  const { kind, area } = post;
  if (kind !== 'ceo' && kind !== 'cLevel' && kind !== 'director') return 'notAllowed';
  if (kind === 'cLevel' ? !EXEC_AREAS.includes(area!) : area !== null) return 'notAllowed';
  // Who works there rises to lead it; nobody hires themself, nor works there twice.
  if (c.ceoId === playerId || (kind === 'cLevel' && worksIn(w, playerId, c))) return 'notAllowed';
  if (kind === 'cLevel' && c.execs[area!] !== null) return 'postTaken';
  if (kind === 'director') {
    if (c.board === null || seatOf(c, playerId) !== null) return 'notAllowed';
    if (!hasFreeSeat(w, c)) return 'postTaken';
  }
  const applications = Object.values(player.state.applications);
  const here = applications.find((application) => application.companyId === c.id);
  if (here?.refused !== undefined) return 'cooldown';
  if (here !== undefined || offersOf(w).some((offer) => offer.companyId === c.id)) return 'pending';
  if (applications.filter(isWaiting).length >= w.pack.params.jobs.maxOpen) return 'pending';
  return isResting(w, c.id) ? 'cooldown' : null;
}

function applyFor(w: World, { id: playerId, state }: Player, post: PostRef): CommandResult {
  const block = applicationBlock(w, playerId, post);
  if (block !== null) return refuse(block);
  const id = newWorkId(w);
  const { companyId, kind, area } = post;
  const [min, max] = w.pack.params.jobs.answerDays;
  const wait = kind === 'ceo' ? WAIT_TO_LEAD_DAYS : min + Math.floor(hash01(w.seed, id, DRAW.answer) * (max - min + 1));
  state.applications[id] = { id, companyId, kind, area, sinceDay: w.day, answersDay: w.day + wait };
  return OK;
}

function answerOffer(w: World, { id: playerId, state }: Player, offerId: Id, accept: boolean): CommandResult {
  const offer = state.jobOffers[offerId];
  if (offer === undefined) return refuse('notFound');
  if (typeof accept !== 'boolean') return refuse('notAllowed');
  if (!accept) {
    closeOffer(w, offer, 'refused');
    return OK;
  }
  if (whyGone(w, playerId, offer) !== null) return refuse('postTaken');
  delete state.jobOffers[offerId];
  give(w, w.companies[offer.companyId]!, playerId, offer, offer.payM, offer.sharesPart, offer.why === 'vacant' ? 'resigned' : offer.why);
  return OK;
}

/** What leaving that post by choice would cost the player today. */
export interface ResignPreview {
  /** Whether it costs fame: they have just come, or the company is in trouble. */
  leftEarly: boolean;
  inCrisis: boolean;
  /** Of the shares given to them with a post there, how many they would give back. */
  sharesBack: number;
}

/**
 * What the company has lately given the player with a post and they must give back if they leave today. Not what
 * they had been given before the company itself sent them away from a post there: that they keep.
 */
function grantsToReturn(w: World, c: Company): Company['grants'] {
  const isKept = (since: Day) => w.news.some(({ kind, day, companyId, data }) =>
    kind === 'postLost' && companyId === c.id && day >= since && data.how !== 'resigned' && isOperative(data.kind));
  return unvested(w, c).filter(({ day }) => !isKept(day));
}

const sharesOf = (c: Company, playerId: Id, grants: Company['grants']): number =>
  Math.min(grants.reduce((sum, { shares }) => sum + shares, 0), c.shares[playerId] ?? 0);

/** Null if they do not have that post. */
export function resignPreview(w: World, playerId: Id, post: PostRef): ResignPreview | null {
  const c = w.companies[post.companyId];
  const role = rolesOf(w, playerId).find((r) => r.companyId === post.companyId && r.kind === post.kind && r.area === post.area);
  if (c === undefined || role === undefined) return null;
  const operative = isOperative(role.kind);
  const isChosen = operative || (role.kind === 'director' && seatOf(c, playerId)?.holderId === null);
  return {
    leftEarly: isChosen && w.day - role.sinceDay < w.pack.params.jobs.earlyLeaveDays,
    inCrisis: operative && inCrisis(w, c),
    sharesBack: operative ? sharesOf(c, playerId, grantsToReturn(w, c)) : 0,
  };
}

/** Whoever leaves so soon by choice gives back what they were given to come. */
function returnGrants(w: World, c: Company, playerId: Id): void {
  const grants = grantsToReturn(w, c);
  const shares = sharesOf(c, playerId, grants);
  c.grants = c.grants.filter((grant) => !grants.includes(grant));
  if (shares === 0) return;
  giveBackShares(w, c.id, shares);
  syncBoard(w, c);
}

/** Who is played retires from everything: what came with the posts they work in is given back as if they had resigned them. */
export function giveBackAll(w: World, playerId: Id): void {
  for (const { companyId, kind } of [...rolesOf(w, playerId)]) if (isOperative(kind)) returnGrants(w, w.companies[companyId]!, playerId);
}

/** The posts they are offered are offered no more, and nobody says so: they have died, or retired. */
export function discardOffers(w: World): void {
  for (const offer of offersOf(w)) closeOffer(w, offer, 'passed');
}

/** The player leaves the head of the company to somebody, or, if null, to whoever it finds: as anybody who leaves, whoever comes after. */
export function handOver(w: World, playerId: Id, c: Company, successorId: Id | null): void {
  const { ceoSinceDay } = c;
  appointCeo(w, c, successorId, 'resigned');
  leftSoon(w, playerId, c.id, ceoSinceDay);
  returnGrants(w, c, playerId);
}

/** The player leaves a post by choice: at any time, and at a cost in fame if the company is in trouble or they have just come. */
function resign(w: World, playerId: Id, post: PostRef): CommandResult {
  const c = w.companies[post?.companyId];
  if (c === undefined) return refuse('notFound');
  const { kind, area } = post;
  if (kind === 'ceo' && c.ceoId === playerId) {
    handOver(w, playerId, c, null);
    return OK;
  }
  const exec = kind === 'cLevel' && area !== null ? c.execs[area] : null;
  if (exec?.personId === playerId) {
    vacate(w, c, area!, 'resigned');
    leftSoon(w, playerId, c.id, exec.sinceDay);
    returnGrants(w, c, playerId);
    return OK;
  }
  if (kind === 'chair' && c.board?.chairId === playerId) return stepDown(w, playerId, c.id, 'chair');
  if (kind === 'director' && seatOf(c, playerId) !== null) return stepDown(w, playerId, c.id, 'seat');
  return refuse('noPost');
}

export function carryOutJob(w: World, playerId: Id, cmd: JobCommand): CommandResult {
  const player = playerInGame(w);
  if (player === null || player.id !== playerId) return refuse('notAllowed');
  switch (cmd.c) {
    case 'answerJobOffer':
      return answerOffer(w, player, cmd.offerId, cmd.accept);
    case 'applyFor':
      return applyFor(w, player, cmd.post);
    case 'withdrawApplication': {
      const application = player.state.applications[cmd.applicationId];
      if (application === undefined) return refuse('notFound');
      // A no is remembered for a year, whatever the player would rather forget.
      if (!isWaiting(application)) return refuse('notAllowed');
      // Who takes back what they asked for just before the answer is not to ask again at once.
      application.refused = { day: w.day, why: 'withdrawn' };
      return OK;
    }
    case 'resign':
      return resign(w, playerId, cmd.post);
  }
}

/**
 * Command `retakeSeat`: the player sits again where somebody they have sent sits in their right. Only
 * while their shares give them that seat, and not before the votes of the next meeting after they left
 * it are over; from then on they are bound by it as anybody who sits there.
 */
export function retakeSeat(w: World, playerId: Id, companyId: Id): CommandResult {
  const c = w.companies[companyId];
  if (c === undefined) return refuse('notFound');
  const from = seatBackFrom(w, playerId, companyId);
  if (from !== null && w.day < from) return refuse('cooldown');
  return takeBackSeat(w, c, playerId) ? OK : refuse('notAllowed');
}

/** For `checkInvariants`: what is wrong with the offers and the applications there are. */
export function checkJobs(w: World, report: (problem: string) => void): void {
  const player = playerOf(w);
  if (player === null) return;
  const { jobOffers, applications, gameOver } = player.state;
  const offers = Object.values(jobOffers);
  if (gameOver && offers.length + Object.keys(applications).length > 0) report('player: posts offered or asked for after the end of the game');
  if (offers.length > w.pack.params.jobs.maxOpen) report(`player: ${offers.length} posts offered`);
  for (const offer of offers) {
    const gone = whyGone(w, player.id, offer);
    if (gone !== null) report(`offer ${offer.id}: still open, and the post is not (${gone})`);
    if (!(offer.openedDay <= w.day && offer.expiresDay > w.day)) report(`offer ${offer.id}: open from ${offer.openedDay} to ${offer.expiresDay}`);
    if (!Number.isSafeInteger(offer.payM) || offer.payM < 0) report(`offer ${offer.id}: pays ${offer.payM}`);
  }
  const asked = new Set<Id>();
  for (const { id, companyId, sinceDay, answersDay, refused } of Object.values(applications)) {
    if (w.companies[companyId] === undefined) report(`application ${id}: to missing company ${companyId}`);
    if (asked.has(companyId)) report(`application ${id}: another to company ${companyId}`);
    asked.add(companyId);
    if (sinceDay > w.day || (refused === undefined ? answersDay <= w.day : refused.day > w.day)) {
      report(`application ${id}: since ${sinceDay}, answered on ${refused?.day ?? answersDay}`);
    }
  }
}
