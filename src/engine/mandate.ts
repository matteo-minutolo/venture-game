/**
 * What the player may do in a company for the post they have there, and what the company goes on
 * doing by itself. Every power is asked of `powerBlock`, by the commands and by the screens alike.
 * Whoever leads a company with no board decides alone; where a board sits, it votes on what they
 * ask for, and never the player on a deal with themself (`isConflicted`).
 */
import { agreedWith, areTalksShut, signTalks } from './bargain';
import { monthsOfCash } from './founding';
import { hasInterestIn, isClosing, isDecidingExit, noteDecision, openMotion, pendingMotions } from './governance';
import { foundedOf, founderLock } from './founded';
import { estimate, eyesOn } from './knowledge';
import { decidedBy } from './blocs';
import { payOutBlock } from './holdingMoney';
import { isHolding } from './holdings';
import { mayList } from './partners';
import { isByIdea } from './ideaWorth';
import { aiEstimateValue } from './investors';
import { heldForOffer } from './jobs';
import { balance } from './ledger';
import { dividendOf, dividendPerShare, dividendReserve, payDividend } from './lifecycle';
import { isReadyToList } from './listed';
import { askedPerShare, canPayAsked, isBuyer, isPossibleTarget, putOffer } from './mna';
import { EXEC_AREAS, salaryFor } from './pay';
import { cancelPendingOn } from './pending';
import { askCourse, courseRefusal, hadDividendThisYear, rejectedLately } from './proposals';
import { hasDirectors, seatOf } from './roles';
import { askCostsM, boldRound, failedLately, hasOpenRound, ideaRound, isRaising, leastTarget, openDecidedRound, usualCostsM, usualTarget } from './rounds';
import type { BoldRound } from './rounds';
import { priceLimits } from './roundPrice';
import type { PriceByAmount } from './roundPrice';
import { leaveFor, noteWish, placeIn, soughtProblem } from './sought';
import { candidatesFor, hireExec, mayChangeCourse, setCourse, vacate } from './team';
import { COURSES } from './types';
import type {
  News, Cents, CommandResult, Company, Course, Day, Delegation, ErrorCode, ExecArea, Id, MandateCommand, MotionKind, Power, PowerBlock, Round, RoundOver, World,
} from './types';
import { annualProfit } from './valuation';
import { addWorkNews } from './workIds';

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });
const isPositiveInteger = (n: number) => Number.isSafeInteger(n) && n > 0;

/** With fewer months of cash, a company is about to run out: its board votes on new capital at once, without waiting for the next meeting. */
export const URGENT_RUNWAY_MONTHS = 6;

/** What the head of finance may ask for besides the CEO. */
const OF_FINANCE: readonly Power[] = ['round', 'dividend'];
/** What the board decides, where one sits. */
const OF_THE_BOARD: readonly Power[] = ['course', 'round', 'dividend', 'purchase', 'ownPay'];

/** Why the post the person has there, if any, does not give them that power. */
function blockOfRole(c: Company, personId: Id, power: Power): PowerBlock | null {
  if (c.ceoId === personId) return null;
  const area = EXEC_AREAS.find((one) => c.execs[one]?.personId === personId);
  if (area !== undefined) return area === 'finance' && OF_FINANCE.includes(power) ? null : 'otherArea';
  return seatOf(c, personId) !== null && OF_THE_BOARD.includes(power) ? 'boardDecides' : 'noPost';
}

/** Whether a motion of that kind awaits its outcome in the company. */
const isPending = (w: World, c: Company, kind: MotionKind) =>
  pendingMotions(w, c.id).some((m) => m.kind === kind && m.status !== 'rejected');

/** Whether the person has asked for that in the company, and was answered, as far back as motions are remembered. */
const wasAnswered = (w: World, c: Company, kind: MotionKind, personId: Id) =>
  w.motionIds.some((id) => {
    const m = w.motions[id]!;
    return m.companyId === c.id && m.kind === kind && m.proposerId === personId && (m.status === 'passed' || m.status === 'rejected');
  });

/** Whether the pay they were last granted there is no more what they are paid: they need not wait to ask again. */
function hasLostPay(w: World, c: Company, personId: Id): boolean {
  const last = w.motionIds.map((id) => w.motions[id]!).filter((m) => m.companyId === c.id && m.kind === 'ceoPay' && m.proposerId === personId && (m.status === 'passed' || m.status === 'rejected')).at(-1);
  return last?.status === 'passed' && last.payload.payM !== c.ceoPayM;
}

/** Whether the company has made an offer to the shareholders of that company, or of any, that stands in that state. */
const hasOffered = (w: World, c: Company, isSo: (status: 'waits' | 'refused') => boolean, targetId?: Id) =>
  w.motionIds.some((id) => {
    const m = w.motions[id]!;
    if (m.kind !== 'acquisition' || m.payload.acquirerId !== c.id || (targetId !== undefined && m.companyId !== targetId)) return false;
    return m.status === 'rejected' ? isSo('refused') : !m.reported && m.status !== 'void' && isSo('waits');
  });

/** Null if they may, or why not. `area`: the post of an executive that the power is about, for those that are about one. */
export function powerBlock(w: World, personId: Id, companyId: Id, power: Power, area?: ExecArea): PowerBlock | null {
  const c = w.companies[companyId];
  if (c === undefined) return 'noPost';
  if (isHolding(c)) return IN_HOLDINGS.includes(power) && c.holding.blockedSince === null ? blockOfRole(c, personId, power) ?? blockInHolding(w, c, personId, power) : 'notReady';
  return blockOfRole(c, personId, power) ?? blockOfDay(w, c, personId, power, area);
}

/** What there is to decide for who leads a holding: it hires nobody, has no course, and what it buys and sells is not asked for here (through.ts, reshape.ts). */
const IN_HOLDINGS: readonly Power[] = ['round', 'dividend', 'seekSale', 'listing', 'ownPay'];

/** The same for a holding, where it is not as for any company: when it may pay its holders, and what it takes for it to be listed. */
function blockInHolding(w: World, c: Company, personId: Id, power: Power): PowerBlock | null {
  if (power === 'dividend') {
    if (isPending(w, c, 'dividend') || isRaising(w, c.id) || isDecidingExit(w, c.id)) return 'pending';
    if (rejectedLately(w, c.id, 'dividend')) return 'cooldown';
    const block = payOutBlock(w, c);
    return block === 'paidLately' ? 'cooldown' : block;
  }
  return blockOfDay(w, c, personId, power);
}

/** Why the player is refused something in a holding, in words that say more than those of any company; null for one that works. */
function blockOfHolding(w: World, c: Company, power: Power): ErrorCode | null {
  if (!isHolding(c)) return null;
  if (c.holding.blockedSince !== null) return 'groupBlocked';
  if (power === 'listing' && !c.listed) return mayList(w, c);
  return power === 'dividend' && payOutBlock(w, c) === 'paidLately' ? 'paidLately' : null;
}

/** Why who has the power may not use it today. */
function blockOfDay(w: World, c: Company, personId: Id, power: Power, area?: ExecArea): PowerBlock | null {
  const areas = area === undefined ? EXEC_AREAS : [area];
  switch (power) {
    case 'delegate':
      return null;
    case 'hire': {
      const empty = areas.filter((one) => c.execs[one] === null);
      if (empty.length === 0) return 'notReady';
      if (empty.every((one) => heldForOffer(w, c, one))) return 'pending';
      return annualProfit(c) > 0 || monthsOfCash(w, c) >= w.pack.params.team.hireMinRunwayMonths ? null : 'hireMonths';
    }
    case 'dismiss':
      return areas.some((one) => c.execs[one] !== null) ? null : 'notReady';
    case 'course': {
      if (!hasDirectors(c)) return mayChangeCourse(w, c) ? null : 'cooldown';
      const refusals = COURSES.filter((course) => course !== c.course).map((course) => courseBlockFor(w, c, personId, course));
      return refusals.includes(null) ? null : refusals[0]!;
    }
    case 'round':
      if (isRaising(w, c.id) || isDecidingExit(w, c.id)) return 'pending';
      if (isClosing(w, c.id)) return 'closing';
      if (failedLately(w, c)) return 'cooldown';
      if (c.sharesOutstanding === 0) return 'notReady';
      // Also where investors would put nothing in it today: they are told so, and may ask all the same (`boldRound`).
      return null;
    case 'dividend':
      if (isPending(w, c, 'dividend') || isRaising(w, c.id) || isDecidingExit(w, c.id)) return 'pending';
      if (hadDividendThisYear(w, c.id) || rejectedLately(w, c.id, 'dividend')) return 'cooldown';
      if (c.sharesOutstanding === 0 || annualProfit(c) < c.sharesOutstanding) return 'noProfit';
      return dividendPerShare(w, c, dividendOf(w, c, 1)) > 0 ? null : 'noCash';
    case 'purchase':
      if (!isBuyer(c)) return c.stage === 'decline' ? 'inDecline' : 'notReady';
      if (!hasDirectors(c) && c.board !== null) return 'boardDecides';
      if (isPending(w, c, 'acquire') || hasOffered(w, c, (status) => status === 'waits')) return 'pending';
      if (rejectedLately(w, c.id, 'acquire')) return 'cooldown';
      return balance(w, c.id) > dividendReserve(w, c) ? null : 'noCash';
    case 'seekSale':
      if (c.listed || c.sharesOutstanding === 0) return 'notReady';
      // By the rules nobody buys one whole.
      if (isByIdea(w, c)) return 'idea';
      if (founderLock(w, c) !== null && personId === w.playerId) return 'cooldown';
      if (isPending(w, c, 'seekSale') || isDecidingExit(w, c.id) || (c.seekingSaleUntil !== null && c.seekingSaleUntil > w.day)) return 'pending';
      return rejectedLately(w, c.id, 'seekSale') ? 'cooldown' : null;
    case 'listing':
      if (!isReadyToList(w, c) || c.sharesOutstanding === 0) return 'notReady';
      if (isRaising(w, c.id) || isDecidingExit(w, c.id)) return 'pending';
      if (isClosing(w, c.id)) return 'closing';
      return rejectedLately(w, c.id, 'ipo') ? 'cooldown' : null;
    case 'ownPay':
      if (!hasDirectors(c) && c.board !== null) return 'boardDecides';
      // With nobody else in the room, nobody could say yes.
      if (hasDirectors(c) && c.board!.seats.every((seat) => seat.personId === personId || seat.holderId === personId)) return 'conflict';
      if (isPending(w, c, 'ceoPay')) return 'pending';
      return wasAnswered(w, c, 'ceoPay', personId) && !hasLostPay(w, c, personId) ? 'cooldown' : null;
  }
}

/** Why the board of the company may not be asked for that course by who leads it, who is told of an item already there (`knowsItem`). */
function courseBlockFor(w: World, c: Company, personId: Id, course: Course): PowerBlock | null {
  const refusal = courseRefusal(w, c, personId, course);
  if (refusal === null) return null;
  return refusal === 'cooldown' ? 'cooldown' : refusal === 'current' ? 'notReady' : 'pending';
}

/** What the company spends in the months a round is to last, or the least that may be asked for. */
const mostToAsk = (w: World, c: Company): Cents => Math.max(leastTarget(w), Math.round(w.pack.params.roundTargetMonths * (isByIdea(w, c) ? askCostsM(w, c) : c.costsM)));

/**
 * The figures within which somebody may ask for new capital: a price for each share around what they
 * think it goes for, which gives nothing away, and an amount that is worth asking for and is not more
 * than the company is worth to them, or than what it spends in the months a round is to last. For a company
 * valued for its idea, what investors would put in, and pay (`ideaRound`): `price` is then for the most money, and `priceLimits` says it for less.
 */
export function roundTerms(w: World, personId: Id, c: Company): { estimate: number; price: [Cents, Cents]; target: [Cents, Cents]; byAmount?: PriceByAmount; bold?: BoldRound } {
  const { jobs: { roundPrice: [low, high] }, roundTargetMonths } = w.pack.params;
  const worth = aiEstimateValue(w, personId, c.id);
  const estimate = Math.max(1, worth / c.sharesOutstanding);
  const least = leastTarget(w);
  if (isByIdea(w, c)) {
    // Against the odds as much as such a company usually spends in the months a round is to last, also before its first month has closed.
    const bold = boldRound(w, c, Math.max(mostToAsk(w, c), Math.round(roundTargetMonths * usualCostsM(w, c)))), round = bold ?? ideaRound(w, c, mostToAsk(w, c))!;
    // Against the odds any price may be asked for, down to a cent: it is what may bring somebody.
    const byAmount = { ...round.byAmount, least: bold === null ? Math.ceil(low * estimate) : 1 };
    return { estimate, price: priceLimits({ minPrice: 1, maxPrice: 1, byAmount }, round.target), target: [least, round.target], byAmount, ...(bold !== null && { bold }) };
  }
  return {
    estimate,
    price: [Math.ceil(low * estimate), Math.floor(high * estimate)],
    target: [least, Math.max(least, worth, Math.round(roundTargetMonths * c.costsM))],
  };
}

/** What whoever leads the company may ask to be paid a month: around what the post pays them. */
export function payTerms(w: World, personId: Id, c: Company): { usual: Cents; band: [Cents, Cents] } {
  const [low, high] = w.pack.params.jobs.payBand;
  const usual = salaryFor(w, c, personId, 'ceo');
  return { usual, band: [Math.ceil(low * usual), Math.floor(high * usual)] };
}

const isWithin = (n: number, [low, high]: [number, number]) => n >= low && n <= high;

/** Whether the player leads the company, and is still in the game. */
const isLedByPlayer = (w: World, c: Company) => c.ceoId === w.playerId && w.player?.gameOver === false;

/** Whether the company hires, dismisses and lets executives go by itself: always, unless the player leads it and has it otherwise. */
export function hiresAlone(w: World, c: Company): boolean {
  return !isLedByPlayer(w, c) || w.player!.delegated[c.id]?.hiring !== false;
}

/** Whether the company asks for new capital by itself when it runs short: the same. */
export function raisesAlone(w: World, c: Company): boolean {
  return !isLedByPlayer(w, c) || w.player!.delegated[c.id]?.funding !== false;
}

/** How often who keeps the raising of capital for themself is told that the cash is about to end. */
const REMINDER_DAYS = 85;

/** Whether the player founded that company, does not lead it, and is to know how its money goes: they have more than half of it, or a seat. */
function isFollowedByFounder(w: World, c: Company): boolean {
  const player = w.playerId;
  if (player === null || foundedOf(w, c.id) === null || c.ceoId === player || w.player!.gameOver) return false;
  return seatOf(c, player) !== null || (!c.listed && 2 * decidedBy(w, c, player) > c.sharesOutstanding);
}

/** Whether the company will ask for new capital by itself, and not only after the rest that follows a refusal. */
const asksAlone = (w: World, c: Company): boolean => raisesAlone(w, c) && !failedLately(w, c);

/** What the founder is told besides, each only if so: that they do not lead it, that the new capital it asks for by itself takes their vote, that nobody would put any in it today. */
function toldToFounder(w: World, c: Company): News['data'] {
  if (foundedOf(w, c.id) === null) return {};
  return {
    ...(c.ceoId !== w.playerId && { founder: 1 }),
    ...(asksAlone(w, c) && 2 * decidedBy(w, c, w.playerId!) > c.sharesOutstanding && { yourVote: 1 }),
    ...(isByIdea(w, c) && ideaRound(w, c, mostToAsk(w, c)) === null && { nobody: 1 }),
  };
}

/**
 * Tells the player that a company is about to run out of cash, and whether it looks for capital by itself (`delegated`): one they lead,
 * once a quarter while it lasts; one they founded and others lead, once each time it comes to that. Not while it is raising some, or its end
 * is being decided.
 */
export function warnOfCash(w: World, c: Company): void {
  const isShort = monthsOfCash(w, c) < URGENT_RUNWAY_MONTHS;
  const founded = foundedOf(w, c.id);
  if (founded !== null && !isShort) delete founded.toldOfCash;
  const asFounder = isFollowedByFounder(w, c);
  if (!isShort || !(asFounder || isLedByPlayer(w, c)) || isRaising(w, c.id) || isDecidingExit(w, c.id)) return;
  const isTold = asFounder ? founded!.toldOfCash === true
    : w.news.some((n) => n.kind === 'shortOfCash' && n.data.belowZero === undefined && n.companyId === c.id && w.day - n.day < REMINDER_DAYS);
  if (isTold) return;
  if (asFounder) founded!.toldOfCash = true;
  const data = { delegated: asksAlone(w, c) ? 1 : 0, ...toldToFounder(w, c) };
  addWorkNews(w, { kind: 'shortOfCash', companyId: c.id, personId: w.playerId, data }, true);
}

/** Whether what the player, who leads the company, has asked for since they came was granted, as far back as motions are remembered: about a year. */
const wasGranted = (w: World, c: Company, kind: MotionKind) =>
  isLedByPlayer(w, c) && w.motionIds.some((id) => {
    const m = w.motions[id]!;
    return m.companyId === c.id && m.kind === kind && m.status === 'passed' && m.proposerId === c.ceoId && m.openedDay >= c.ceoSinceDay;
  });

/** Whether the company stays on its course because the player who leads it has chosen it lately: nobody takes another by habit. */
export const keepsCourse = (w: World, c: Company): boolean => wasGranted(w, c, 'course');

/**
 * What the player who leads the company has asked to be paid and was granted, for as long as they lead it or until another pay is asked for or voted; null if nothing was, and
 * they are paid what the post pays. In a game in which it was granted before that was written down (`Company.ceoAsked`), what they are paid, while the motion is remembered.
 */
export function agreedPayM(w: World, c: Company): Cents | null {
  if (!isLedByPlayer(w, c)) return null;
  if (c.ceoAsked !== undefined) return c.ceoAsked;
  return wasGranted(w, c, 'ceoPay') && isWithin(c.ceoPayM, payTerms(w, c.ceoId, c).band) ? c.ceoPayM : null;
}

/** How many times what the post pays the player may go on being paid before the board of itself puts another pay to the vote: more than they may ask for, or it would be taken back at once. */
const TOO_WELL_PAID = 1.5;

/** Whether the board leaves the pay of who leads the company as it is: what it has granted the player, unless the post has come to be worth much less. */
export function keepsPay(w: World, c: Company): boolean {
  const agreed = agreedPayM(w, c);
  return agreed !== null && agreed <= TOO_WELL_PAID * salaryFor(w, c, c.ceoId, 'ceo');
}

/**
 * Puts what the person asks for to who decides it: the board, at its next meeting unless it is urgent;
 * or, where nobody sits, the shareholders. False if there is no board and the person leads the company:
 * it is theirs to decide, it is noted that they have, and whoever calls carries it out.
 */
function isPutToOthers(
  w: World, c: Company, personId: Id, kind: MotionKind, payload: Record<string, number>, isUrgent = false,
): boolean {
  if (c.board === null && c.ceoId === personId) {
    noteDecision(w, c, kind, personId, payload);
    return false;
  }
  const motion = openMotion(w, c.id, kind, personId, payload, { atNextMeeting: !isUrgent });
  if (kind === 'acquire') {
    // Whoever has asked for it knows of it, even with no seat in that room.
    motion.playerKnows = true;
  }
  return true;
}

function hire(w: World, player: Id, c: Company, { area, personId, payM }: Extract<MandateCommand, { c: 'hireExec' }>): CommandResult {
  if (!EXEC_AREAS.includes(area)) return refuse('notAllowed');
  if (c.ceoId === player && (c.execs[area] !== null || heldForOffer(w, c, area))) return refuse('postTaken');
  const block = powerBlock(w, player, c.id, 'hire', area);
  if (block !== null) return refuse(block);
  const post = { kind: 'cLevel', companyId: c.id, area } as const;
  if (payM !== undefined) {
    // Somebody found among everybody, on the terms they were shown.
    const place = placeIn(w, c, area), problem = soughtProblem(w, place, personId, payM);
    if (problem !== null) return refuse(problem);
    const settle = leaveFor(w, personId, place), found = hireExec(w, c, area, personId);
    settle(c);
    [found.salaryM, found.chosen] = [payM, true];
    if (!place.monthly.has(personId)) found.sought = true;
    signTalks(w, post, personId, null);
    noteWish(w, personId);
    return OK;
  }
  // Among those who would come this month: the others have not said why they would not.
  if (!candidatesFor(w, c, area, player).includes(personId) || areTalksShut(w, post, personId)) return refuse('notAllowed');
  const agreed = agreedWith(w, post, personId), exec = hireExec(w, c, area, personId);
  if (agreed !== null) exec.salaryM = agreed.payM;
  signTalks(w, post, personId, null);
  if (c.ceoId === player) exec.chosen = true;
  return OK;
}

function dismiss(w: World, player: Id, c: Company, area: ExecArea): CommandResult {
  if (!EXEC_AREAS.includes(area)) return refuse('notAllowed');
  const block = powerBlock(w, player, c.id, 'dismiss', area);
  if (block !== null) return refuse(block);
  vacate(w, c, area, 'dismissed');
  return OK;
}

function chooseCourse(w: World, player: Id, c: Company, course: Course): CommandResult {
  if (!COURSES.includes(course)) return refuse('notAllowed');
  const role = blockOfRole(c, player, 'course');
  if (role !== null) return refuse(role);
  if (course === c.course) return refuse('notAllowed');
  if (hasDirectors(c)) {
    const block = courseBlockFor(w, c, player, course);
    if (block !== null) return refuse(block);
    askCourse(w, player, c.id, course);
    return OK;
  }
  if (!mayChangeCourse(w, c)) return refuse('cooldown');
  // Where nobody sits on the board, whoever leads the company sets its course alone.
  noteDecision(w, c, 'course', player, { course: COURSES.indexOf(course) });
  setCourse(w, c, course);
  return OK;
}

/** Whether that person thinks today that a share of the company is worth more than that. */
const isBelow = (w: World, personId: Id, c: Company, pricePerShare: Cents) =>
  pricePerShare < Math.floor(roundTerms(w, personId, c).estimate);

/** Whether the person has gone on leading the company, or its finance, since that day. */
function hasStayedSince(c: Company, personId: Id, day: Day): boolean {
  if (c.ceoId === personId) return c.ceoSinceDay <= day;
  const { finance } = c.execs;
  return finance?.personId === personId && finance.sinceDay <= day;
}

/**
 * Notes on a round just opened who asked for its price (`payload.askedBy`), on that day, if it gives
 * something away: it was below what they thought a share was worth when they asked (`payload.wasBelow`),
 * it is today, or they have left the post they asked with, and nobody can say what they know.
 */
export function noteAsked(w: World, c: Company, round: Round, personId: Id, askedDay: Day, wasBelow: boolean): void {
  // The founder may take of it as much as they like (`isCheapForFounder`).
  if (w.persons[personId] === undefined || (personId === w.playerId && foundedOf(w, c.id) !== null)) return;
  if (wasBelow || !hasStayedSince(c, personId, askedDay) || isBelow(w, personId, c, round.pricePerShare)) round.askedBelow = personId;
}

/** The values of `payload.over`, which holds numbers alone: 1 and so on. */
const OVERS: readonly RoundOver[] = ['amount', 'price', 'both'];

/** What of a round goes beyond the usual, by what who asks for it knows (`Round.over`); null of an idea, whose price and amount are what investors would give. */
function overOf(w: World, personId: Id, c: Company, targetAmount: Cents, pricePerShare: Cents): RoundOver | null {
  if (isByIdea(w, c)) return null;
  const isMuch = targetAmount > usualTarget(w, c);
  const isDear = pricePerShare * c.sharesOutstanding > estimate(w, eyesOn(w, personId, c), c, 'valuation').high;
  return isMuch && isDear ? 'both' : isMuch ? 'amount' : isDear ? 'price' : null;
}

/** Notes on a round just opened what the motion that asked for it said (`payload.over`). */
export function noteOver(round: Round, over: number | undefined): void {
  const what = over === undefined ? undefined : OVERS[over - 1];
  if (what !== undefined) round.over = what;
}

function askForRound(w: World, player: Id, c: Company, targetAmount: Cents, pricePerShare: Cents): CommandResult {
  const block = blockOfHolding(w, c, 'round') ?? powerBlock(w, player, c.id, 'round');
  if (block !== null) return refuse(block);
  if (!isPositiveInteger(targetAmount) || !isPositiveInteger(pricePerShare)) return refuse('invalidAmount');
  const { price: [minPrice, maxPrice], target, byAmount, bold } = roundTerms(w, player, c);
  const price = priceLimits({ minPrice, maxPrice, ...(byAmount && { byAmount }) }, targetAmount);
  if (!isWithin(pricePerShare, price) || !isWithin(targetAmount, target) || targetAmount < pricePerShare) return refuse('outOfRange');
  const wasBelow = isBelow(w, player, c, pricePerShare);
  const over = overOf(w, player, c, targetAmount, pricePerShare);
  const payload = { targetAmount, pricePerShare, askedBy: player, ...(over !== null && { over: OVERS.indexOf(over) + 1 }), ...(wasBelow && { wasBelow: 1 }), ...(isByIdea(w, c) && { ofShares: c.sharesOutstanding, ...(byAmount && { counted: byAmount.before }) }), ...(bold !== undefined && { bold: 1 }) };
  if (!isPutToOthers(w, c, player, 'capitalIncrease', payload, monthsOfCash(w, c) < URGENT_RUNWAY_MONTHS)) {
    const round = openDecidedRound(w, c, targetAmount, pricePerShare, undefined, 0, bold !== undefined);
    if (round !== null) {
      noteAsked(w, c, round, player, w.day, wasBelow);
      noteOver(round, payload.over);
    }
  }
  return OK;
}

function askForDividend(w: World, player: Id, c: Company, payout: number): CommandResult {
  const block = blockOfHolding(w, c, 'dividend') ?? powerBlock(w, player, c.id, 'dividend');
  if (block !== null) return refuse(block);
  // Of a holding, a part of what may leave it.
  if (isHolding(c)) {
    const total = payout > 0 && payout <= 1 ? dividendOf(w, c, payout) : 0;
    if (total < c.sharesOutstanding) return refuse('outOfRange');
    if (!isPutToOthers(w, c, player, 'dividend', { total })) payDividend(w, c.id, total);
    return OK;
  }
  if (!(payout > 0 && payout <= 1) || Math.floor(payout * annualProfit(c)) < c.sharesOutstanding) return refuse('outOfRange');
  const total = dividendOf(w, c, payout);
  if (!isPutToOthers(w, c, player, 'dividend', { total })) payDividend(w, c.id, total);
  return OK;
}

/** Whether everybody can see that the company may be asked to buy that one: of its sector, private, and not raising capital. */
export const isOnTheMarket = (w: World, c: Company, target: Company): boolean =>
  isPossibleTarget(w, c, target) && !hasOpenRound(w, target.id);

/** Why the player, who leads the company and may have it buy another, may not have it buy that one at that premium today; null if they may. */
export function targetBlock(w: World, player: Id, c: Company, targetId: Id, premiumPermille: number): ErrorCode | null {
  const target = w.companies[targetId];
  if (target === undefined) return 'notFound';
  if (hasInterestIn(w, player, targetId)) return 'conflict';
  if (!isOnTheMarket(w, c, target)) return 'notAllowed';
  if (!Number.isSafeInteger(premiumPermille) || !isWithin(premiumPermille, [0, Math.round(1000 * w.pack.params.acquisitionPremium[1])])) {
    return 'outOfRange';
  }
  if (hasOffered(w, c, (status) => status === 'refused', targetId)) return 'cooldown';
  if (askedPerShare(w, target, premiumPermille) < 1) return 'notAllowed';
  return canPayAsked(w, c, target, premiumPermille) ? null : 'noCash';
}

/**
 * The company offers to buy another at a premium on what the player thinks it goes for. What is going on
 * there and nobody can see from outside is not said now: then the offer comes to nothing, and it is told why (`tellPurchase`).
 */
function askForPurchase(w: World, player: Id, c: Company, targetId: Id, premiumPermille: number): CommandResult {
  const block = powerBlock(w, player, c.id, 'purchase') ?? targetBlock(w, player, c, targetId, premiumPermille);
  if (block !== null) return refuse(block);
  // What they had asked its shareholders for was asked before they knew what is about to be offered.
  cancelPendingOn(w, targetId);
  if (!isPutToOthers(w, c, player, 'acquire', { targetId, premiumPermille })) putOffer(w, c.id, targetId, premiumPermille);
  return OK;
}

function askTheShareholders(w: World, player: Id, c: Company, kind: 'seekSale' | 'ipo'): CommandResult {
  if (kind !== 'seekSale' && kind !== 'ipo') return refuse('notAllowed');
  const power = kind === 'ipo' ? 'listing' : 'seekSale';
  const block = powerBlock(w, player, c.id, power) === 'noPost' ? 'noPost' : blockOfHolding(w, c, power) ?? powerBlock(w, player, c.id, power);
  if (block !== null) return refuse(block);
  openMotion(w, c.id, kind, player);
  if (kind === 'ipo') cancelPendingOn(w, c.id);
  return OK;
}

/** Sets another pay for who leads the company. What the player has asked for is written down, or it would last only as long as the motion is remembered; whatever was promised before is over. */
export function settlePay(w: World, c: Company, payM: Cents, askedBy: Id | null): void {
  c.ceoPayM = payM;
  if (payM > 0 && askedBy !== null && askedBy === c.ceoId && isLedByPlayer(w, c)) c.ceoAsked = payM;
  // What was promised to have them come holds until another pay is voted.
  else if (payM !== c.ceoAsked) delete c.ceoAsked;
}

function askForPay(w: World, player: Id, c: Company, payM: Cents): CommandResult {
  const block = powerBlock(w, player, c.id, 'ownPay');
  if (block !== null) return refuse(block);
  if (!Number.isSafeInteger(payM) || payM < 0) return refuse('invalidAmount');
  if (!isWithin(payM, payTerms(w, player, c).band)) return refuse('outOfRange');
  if (!isPutToOthers(w, c, player, 'ceoPay', { payM })) settlePay(w, c, payM, player);
  return OK;
}

function delegate(w: World, player: Id, c: Company, what: keyof Delegation, on: boolean): CommandResult {
  if ((what !== 'hiring' && what !== 'funding') || typeof on !== 'boolean') return refuse('notAllowed');
  const block = powerBlock(w, player, c.id, 'delegate');
  if (block !== null) return refuse(block);
  const { delegated } = w.player!;
  const next = { ...(delegated[c.id] ?? { hiring: true, funding: true }), [what]: on };
  // With no entry, everything is.
  if (next.hiring && next.funding) delete delegated[c.id];
  else delegated[c.id] = next;
  return OK;
}

export function carryOutMandate(w: World, player: Id, cmd: MandateCommand): CommandResult {
  const c = w.companies[cmd.companyId];
  if (c === undefined) return refuse('notFound');
  switch (cmd.c) {
    case 'hireExec': return hire(w, player, c, cmd);
    case 'dismissExec': return dismiss(w, player, c, cmd.area);
    case 'setCourse': return chooseCourse(w, player, c, cmd.course);
    case 'askRound': return askForRound(w, player, c, cmd.targetAmount, cmd.pricePerShare);
    case 'askDividend': return askForDividend(w, player, c, cmd.payout);
    case 'askPurchase': return askForPurchase(w, player, c, cmd.targetId, cmd.premiumPermille);
    case 'askShareholders': return askTheShareholders(w, player, c, cmd.kind);
    case 'askOwnPay': return askForPay(w, player, c, cmd.payM);
    case 'setDelegation': return delegate(w, player, c, cmd.what, cmd.on);
  }
}

/** After each command and each day: forgets what was left to a company the player no longer leads. */
export function tidyMandates(w: World): void {
  if (!w.player) return;
  const { delegated } = w.player;
  for (const key in delegated) {
    const c = w.companies[Number(key)];
    if (c === undefined || !isLedByPlayer(w, c)) delete delegated[key];
  }
}
