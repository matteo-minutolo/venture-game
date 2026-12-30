/** The votes: what each item says to the observer, which wait for them, and what they may propose. */
import { seenTilt } from '../bonds';
import { isoFromDay, nextQuarterStart } from '../calendar';
import { companiesOf, stake } from '../captable';
import { deferralOf } from '../chair';
import { dealDay, WAIT_DAYS } from '../dealDay';
import {
  isInTrouble, sideOf, votersOf, asksPlayer, awaitsPlayer, companiesWithAVote, countVotes, decisiveVote, isAskedByMost, isBoardVoting, knowsItem, namesFormerCeo,
  outcomeWithout, pendingMotions, THRESHOLDS, weightOf,
} from '../governance';
import { foundedOf } from '../founded';
import { feudIfAgainst, feudIfDismissed, feudsIfTaken } from '../houseTies';
import { isByIdea } from '../ideaWorth';
import { accessOf, estimate, isInside, stars } from '../knowledge';
import { dividendDue, dividendPerShare } from '../lifecycle';
import { personName } from '../people';
import { askedOf, dividendShortfall, PROPOSABLE_KINDS, proposalBlock } from '../proposals';
import { barOfChange, barOfClosing } from '../reshape';
import { pausesForOffers, rolesOf, seatOf } from '../roles';
import { defOf, riskWord, shownOrder, subjectOf, sureCostOf } from '../setbacks';
import { personRef } from '../teamViews';
import { barOfDeal } from '../through';
import { COURSES, PUBLIC, RESHAPES } from '../types';
import type { Cents, Company, Day, Id, Motion, ProposableKind, RelatedDeal, Reshape, World } from '../types';
import type { AgendaView, AskedView, ChallengeView, CompanyView, DecisionsView, MotionView, ProposalOption, SetbackView } from '../viewTypes';
import { acquirerOf, holderOf, roundViewsAwaiting, setbacksAwaiting, stateOf } from './common';
import { mainReason } from '../sways';
import { buyoutViews } from './group';
import { feudView } from './houses';
import { lifeCardViews } from './life';
import { leanViews } from './news';
import { closingAsks } from './founding';
import { challengeAnswerOf } from './mandate';

/** Days for which a closed vote is still listed among the player's. */
const RECENT_DAYS = 90;
/** Open votes in which the observer has a vote: of the companies they hold, and of the boards they sit on. */
function openMotionsOf(w: World, obs: Id): Motion[] {
  return companiesWithAVote(w, obs)
    .flatMap((id) => pendingMotions(w, id))
    .filter((m) => m.status === 'open' && weightOf(w, m, obs) > 0);
}

/**
 * Soonest voting first; those decided on the same day in the order in which they are then
 * carried out, which is that of the Chair (`Motion.order`, see `tick.ts`).
 */
export const asCarriedOut = (a: Motion, b: Motion) =>
  a.votingFromDay - b.votingFromDay || a.deadlineDay - b.deadlineDay || a.order - b.order || a.id - b.id;

/** Open votes in which the player has a say and has not said it; none for any other observer. */
export function motionsAwaiting(w: World, obs: Id): Motion[] {
  return obs === w.playerId ? openMotionsOf(w, obs).filter((m) => awaitsPlayer(w, m)) : [];
}

/** Rounded to the hundredth: it comes from an estimate anyway. Adding 0 rules out -0. */
const roughly = (ratio: number) => Math.round(ratio * 100) / 100 + 0;

/** How much more an offer is than what the observer thinks the company would go for, as fractions. */
function premiumOf(w: World, obs: Id, c: Company, pricePerShare: number): Record<string, number> {
  const { low, high } = estimate(w, obs, c, 'valuation');
  if (low <= 0) return {};
  const offer = pricePerShare * c.sharesOutstanding;
  return { premiumLow: roughly(offer / high - 1), premiumHigh: roughly(offer / low - 1) };
}

/** The names of who a deal within a group is between, each beside their id. */
const namesOf = (w: World, ids: Record<string, Id>): Record<string, number | string> =>
  Object.fromEntries(Object.entries(ids).flatMap(([key, id]) => (id === 0 ? [] : [[key, id], [key.replace(/Id$/, 'Name'), holderOf(w, id).name]])));

/** What the motion offers to whoever has `myShares`: exact terms, and the same after it closed. */
function termsOf(w: World, m: Motion, myShares: number): MotionView['summary'] {
  switch (m.kind) {
    case 'acquisition': {
      const pricePerShare = m.payload.pricePerShare!;
      const acquirer = acquirerOf(w, m.payload.acquirerId);
      return {
        ...(acquirer !== null && {
          acquirerId: acquirer.id,
          acquirerName: acquirer.name,
          acquirerKind: acquirer.isCompany ? 'company' : 'fund',
        }),
        pricePerShare,
        myProceeds: myShares * pricePerShare,
      };
    }
    case 'capitalIncrease':
      return {
        targetAmount: m.payload.targetAmount!,
        // The price is there if somebody has asked for one; below what the player thinks, it binds them.
        ...(m.payload.pricePerShare !== undefined && { pricePerShare: m.payload.pricePerShare }),
        ...(m.payload.wasBelow === 1 && m.payload.askedBy === w.playerId && foundedOf(w, m.companyId) === null && { onlyMyPart: 1 }),
      };
    case 'dividend':
      return { total: m.payload.total! };
    case 'course': {
      const course = COURSES[m.payload.course!];
      return course === undefined ? {} : { course };
    }
    case 'ceoPay':
      return { payM: m.payload.payM! };
    case 'replaceCeo': {
      // Whom they would appoint, if the item names somebody.
      const { successorId } = m.payload;
      const successorName = successorId === undefined ? null : personName(w, successorId);
      return successorId === undefined || successorName === null ? {} : { successorId, successorName, ...(m.payload.payM !== undefined && { payM: m.payload.payM }), ...(m.payload.sharesPermille !== undefined && { sharesPermille: m.payload.sharesPermille }) };
    }
    case 'electChair':
    case 'appointIndependent':
    case 'revokeIndependent': {
      const personId = m.payload.personId!;
      const name = personName(w, personId);
      return name === null ? {} : { personId, personName: name };
    }
    case 'face': {
      const { personId, feeM } = m.payload as { personId: Id; feeM: Cents }, name = personName(w, personId);
      return name === null ? {} : { personId, personName: name, payM: feeM };
    }
    case 'related': {
      const { companyId, fromId, toId, shares, pricePerShare } = m.payload as RelatedDeal;
      return { ...namesOf(w, { targetId: companyId, fromId, toId }), shares, pricePerShare };
    }
    case 'reshape': {
      const { what, companyId, otherId, shares, newShares } = m.payload as Reshape;
      return { reshape: RESHAPES[what] ?? 'dissolve', ...namesOf(w, { targetId: companyId, toId: otherId }), shares, newShares };
    }
    case 'acquire': {
      const target = acquirerOf(w, m.payload.targetId);
      return {
        ...(target !== null && { targetId: target.id, targetName: target.name }),
        premium: m.payload.premiumPermille! / 1000,
      };
    }
    default:
      return {};
  }
}

/**
 * What new capital would do to the shares there are, if all of it is found and the observer buys none: at what price, if it is settled
 * already, the part of the company that is sold, and what is left of theirs. Where the price is still to be agreed, by what they think
 * the company would go for.
 */
function dilutionOf(w: World, obs: Id, c: Company, m: Motion): MotionView['summary'] {
  const { sharesOutstanding: all } = c;
  const mine = c.shares[obs] ?? 0;
  const asked = m.payload.pricePerShare;
  if (all === 0) return {};
  const targetAmount = m.payload.targetAmount!;
  const { low, high } = estimate(w, obs, c, 'valuation');
  const [least, most] = asked === undefined ? [low / all, high / all] : [asked, asked];
  if (least <= 0) return {};
  const [fewest, newMost] = [Math.floor(targetAmount / most), Math.floor(targetAmount / least)];
  const range = (name: string, low: number, high: number) => (low === high ? { [name]: low } : { [`${name}Low`]: low, [`${name}High`]: high });
  const isHalfLost = 2 * mine > all && 2 * mine <= all + newMost;
  return {
    targetAmount,
    ...(asked !== undefined && { pricePerShare: asked }),
    ...range('newPart', fewest / (all + fewest), newMost / (all + newMost)),
    ...(mine > 0 && range('stakeAfter', mine / (all + newMost), mine / (all + fewest))),
    ...(isHalfLost && { losesHalf: 1, ...(foundedOf(w, c.id) !== null && obs === w.playerId && { founder: 1 }) }),
  };
}

/** What each who has paid for shares of a company its founder would close has put in, and would have back today as far as the player can tell. */
function payersOf(w: World, obs: Id, c: Company): MotionView['payers'] {
  const { payers } = (obs === w.playerId ? foundedOf(w, c.id) : null) ?? {};
  if (payers === undefined || !isByIdea(w, c)) return undefined;
  const { low, high } = estimate(w, obs, c, 'cash');
  const backOf = (cash: number, shares: number) => Math.floor((Math.max(0, cash) * shares) / c.sharesOutstanding);
  return Object.entries(payers).map(([id, { shares, paid }]) => {
    const holderId = Number(id);
    // All of theirs are paid back, those they were given too.
    const held = c.shares[holderId] ?? shares;
    return { holderId, ...holderOf(w, holderId), paid, back: { low: backOf(low, held), high: backOf(high, held) } };
  });
}

/** What an open motion means today to a holder, as far as they can tell. */
function prospectsOf(w: World, obs: Id, c: Company, m: Motion): MotionView['summary'] {
  switch (m.kind) {
    case 'acquisition':
      return premiumOf(w, obs, c, m.payload.pricePerShare!);
    case 'capitalIncrease':
      return dilutionOf(w, obs, c, m);
    case 'dividend': {
      const perShare = dividendPerShare(w, c, dividendDue(w, c, m));
      return { perShare, myGross: perShare * (c.shares[obs] ?? 0) };
    }
    case 'replaceCeo': {
      const { low, high } = stars(w, obs, c, 'ceo');
      const ceoName = personName(w, c.ceoId);
      return { ...(ceoName !== null && { ceoId: c.ceoId, ceoName }), ceoStarsLow: low, ceoStarsHigh: high };
    }
    case 'course':
      return { currentCourse: c.course };
    case 'ceoPay': {
      const ceoName = personName(w, c.ceoId);
      return { ...(ceoName !== null && { ceoId: c.ceoId, ceoName }), currentPayM: c.ceoPayM };
    }
    case 'liquidation': {
      const { low, high } = estimate(w, obs, c, 'cash');
      const perShare = (cash: number) => Math.floor(Math.max(0, cash) / c.sharesOutstanding);
      return { cashPerShareLow: perShare(low), cashPerShareHigh: perShare(high) };
    }
    default:
      return {};
  }
}

function decidedWithout(w: World, m: Motion, obs: Id): MotionView['decidedWithoutMe'] {
  const outcome = m.status === 'open' ? outcomeWithout(w, m, obs) : null;
  if (outcome === null) return null;
  return outcome === 'passed' ? 'passes' : 'fails';
}

/**
 * Why a motion came to nothing: the CEO it was about had gone, or the company ended
 * or changed hands. A vote that lapsed for its CEO keeps that reason once the company
 * is gone too: it had been cancelled on an earlier day.
 */
function voidWhy(w: World, m: Motion): MotionView['voidWhy'] {
  if (m.status !== 'void') return null;
  if (m.voidWhy !== undefined) return m.voidWhy;
  // Cancelled before the reason was written down: worked out from what is left.
  const company = w.companies[m.companyId];
  if (company !== undefined) return namesFormerCeo(company, m) ? 'ceoChanged' : 'companyEnded';
  const ended = w.tombstones[m.companyId]?.endedDay;
  const aboutCeo = m.kind === 'replaceCeo' && m.payload.ceoId !== undefined;
  return aboutCeo && m.result !== undefined && ended !== undefined && m.result.day < ended ? 'ceoChanged' : 'companyEnded';
}

/** The decisions of the shareholders about who sits on the board by nobody's right. */
const ABOUT_INDEPENDENTS: readonly Motion['kind'][] = ['appointIndependent', 'revokeIndependent'];

/**
 * Whether a decision of the shareholders on an independent director is approved and
 * waits: it is carried out when the vote the board is holding has closed, since who
 * counts the heads does not change during a vote.
 */
function isHeldForBoardVote(w: World, m: Motion): boolean {
  const company = w.companies[m.companyId];
  return m.status === 'passed' && !m.reported && ABOUT_INDEPENDENTS.includes(m.kind)
    && company !== undefined && company.pendingMotionIds.includes(m.id) && isBoardVoting(w, company);
}

/** From when a deal of a holding may be carried out, or the holding be closed, for a vote that is open or has passed and waits. */
function dealDayView(w: World, m: Motion, counted: boolean): Pick<MotionView, 'dealDay'> {
  const isWaiting = m.status === 'passed' && !m.reported && m.waitsSince !== undefined;
  if (!counted || !(m.status === 'open' || isWaiting) || w.companies[m.companyId]?.holding === undefined) return {};
  const bar = m.kind === 'reshape' ? barOfChange(w, m.payload as unknown as Reshape) : m.kind === 'related' ? barOfDeal(w, m.payload as unknown as RelatedDeal)
    : m.kind === 'liquidation' ? barOfClosing(w, m) : null;
  const known = dealDay(w, bar, isWaiting ? w.day : m.deadlineDay);
  if (known === null) return {};
  const iso = (day: Day | null) => (day === null ? null : isoFromDay(day));
  return { dealDay: { fromIso: iso(known.day), fromIs: known.dayIs, lastIso: iso(known.lastDay), untilIso: isWaiting ? isoFromDay(m.waitsSince! + WAIT_DAYS) : null } };
}

/** How inclined somebody has to be, as far as the player can tell, to be worth telling before they vote; and how many are told. */
const LIKELY = 0.1, MOST_TOLD = 5;

/** Of what the player asks for or is about: who is likely to be led by what they think of the player, and who has been. */
function leaningViews(w: World, obs: Id, m: Motion, counted: boolean): Pick<MotionView, 'leanings' | 'leans'> {
  const c = w.companies[m.companyId];
  if (obs !== w.playerId || !counted) return {};
  const leans = leanViews(w, m.leans ?? [], m.result?.day);
  const told = leans.length === 0 ? {} : { leans };
  if (m.status !== 'open' || c === undefined || sideOf(w, c, m) === 0) return told;
  const waiting = votersOf(w, m).filter(({ voterId }) => m.votes[voterId] === undefined)
    .map(({ voterId }) => (m.body === 'board' ? seatOf(c, voterId)?.holderId ?? voterId : voterId));
  // Of a company that is well nobody is told to be ready to change its head for that: they hardly are (see `leadFavour`).
  const isSafe = m.kind === 'replaceCeo' && !isInTrouble(w, c);
  const inclined = [...new Set(waiting)].filter((who) => who !== obs && who !== PUBLIC).flatMap((who) => {
    const tilt = seenTilt(w, who), isHead = m.kind === 'replaceCeo', by = tilt.opinion + (isHead ? 0 : tilt.awe + tilt.house);
    if (Math.abs(by) < LIKELY || (isSafe && sideOf(w, c, m) * by > 0)) return [];
    return [{ by, who, way: by > 0 ? 'helped' as const : 'hurt' as const, why: mainReason(isHead ? { ...tilt, awe: 0, house: 0 } : tilt, by)! }];
  }).sort((a, b) => Math.abs(b.by) - Math.abs(a.by) || a.who - b.who).slice(0, MOST_TOLD);
  const leanings = leanViews(w, inclined);
  return { ...told, ...(leanings.length > 0 && { leanings }) };
}

/**
 * A vote as the observer may see it: one of the shareholders for holders, or former
 * ones; an item of a board in full only for who has a seat there, their own or held
 * for them. Of an item of a board they do not sit on, a shareholder is shown how it
 * ended and nothing of the room: no heads, no names, no terms, not who asked for it.
 * The company of a closed motion may be gone.
 */
/** What an open vote may set between the family of the player and others. */
function feudOf(w: World, obs: Id, m: Motion): Pick<MotionView, 'feud'> {
  const c = w.companies[m.companyId], { targetId, acquirerId } = m.payload;
  if (m.status !== 'open' || obs !== w.playerId || c === undefined) return {};
  const target = targetId === undefined ? undefined : w.companies[targetId];
  const [what, ahead] = m.kind === 'replaceCeo' ? ['dismissal' as const, feudIfDismissed(w, c)] : m.kind === 'acquire' && target !== undefined ? ['takeover' as const, feudsIfTaken(w, target, c.id)]
    : m.kind === 'acquisition' ? (feudsIfTaken(w, c, acquirerId!) !== null ? ['takeover' as const, feudsIfTaken(w, c, acquirerId!)] : ['against' as const, feudIfAgainst(w, m)]) : ['dismissal' as const, null];
  const feud = feudView(w, ahead);
  return feud === null ? {} : { feud: { what, ...feud } };
}

export function motionView(w: World, obs: Id, m: Motion): MotionView {
  const company = w.companies[m.companyId];
  const isOpen = m.status === 'open';
  const isBoard = m.body === 'board';
  const { yes, no, outstanding, playerShares } = m.result ?? countVotes(w, m, obs);
  // What a closed vote remembers is the player's part in it, nobody else's.
  const myPart = m.result !== undefined && obs !== w.playerId ? 0 : playerShares;
  const inRoom = isBoard && myPart > 0;
  const counted = !isBoard || inRoom;
  const part = (n: number) => (counted && outstanding > 0 ? n / outstanding : 0);
  const seats = company?.board?.seats ?? [];
  // When the room began to vote, and until when, is the room's too: outside it only the day it ended is told.
  const closedDay = m.result?.day ?? w.day;
  const closeAsks = m.kind === 'liquidation' && isOpen && company !== undefined ? closingAsks(w, obs, company) : null;
  const payers = closeAsks === 'payers' ? payersOf(w, obs, company!) : undefined;
  const proposer = m.proposerId === null || !counted ? null : holderOf(w, m.proposerId);
  const [fromDay, untilDay] = counted ? [m.votingFromDay, m.deadlineDay] : [closedDay, closedDay];
  return {
    id: m.id,
    companyId: m.companyId,
    companyName: company?.name ?? w.tombstones[m.companyId]!.name,
    kind: m.kind,
    proposer: proposer?.name ?? null,
    proposerId: proposer?.kind === 'person' ? m.proposerId : null,
    deadlineIso: isoFromDay(untilDay),
    daysLeft: isOpen ? untilDay - w.day : 0,
    resolvedIso: m.result === undefined ? null : isoFromDay(m.result.day),
    threshold: m.threshold,
    ...(closeAsks !== null && { closeAsks }),
    ...(payers !== undefined && { payers }),
    myStake: isBoard ? (company === undefined ? 0 : stake(w, company.id, obs)) : part(myPart),
    myVote: m.votes[obs] ?? null,
    myVoteDecides: isOpen ? decisiveVote(w, m, obs) : null,
    decidedWithoutMe: decidedWithout(w, m, obs),
    waitsForMe: obs === w.playerId && awaitsPlayer(w, m) && asksPlayer(w, m),
    yesShare: part(yes),
    noShare: part(no),
    summary: counted
      ? { ...termsOf(w, m, myPart), ...(isOpen && company !== undefined && prospectsOf(w, obs, company, m)) }
      : {},
    status: m.status,
    voidWhy: voidWhy(w, m),
    body: m.body,
    votingFromIso: isoFromDay(fromDay),
    waitsForMeeting: isOpen && w.day < fromDay,
    deferred: counted && m.deferredOnce,
    askedByMost: inRoom && isOpen && w.day < fromDay && isAskedByMost(w, m),
    seats: inRoom ? outstanding : null,
    heads: inRoom ? { yes, no } : null,
    myVotes: isBoard ? myPart : 0,
    ...leaningViews(w, obs, m, counted), ...feudOf(w, obs, m),
    boardVotes: inRoom && isOpen
      ? seats.map(({ personId, holderId }) => ({
          person: personRef(w, personId),
          vote: m.votes[personId] ?? null,
          isChair: company?.board?.chairId === personId,
          mine: personId === obs || holderId === obs,
        }))
      : null,
    // That it is held says that the board is voting: for who sits there.
    ...dealDayView(w, m, counted),
    heldForBoardVote: seats.some(({ personId }) => personId === obs) && isHeldForBoardVote(w, m),
    // The Chair's alone: nobody else is told whether it could be put off.
    deferral: isOpen && isBoard && company?.board?.chairId === obs ? deferralOf(w, m, obs) : null,
  };
}

/**
 * The day on which a request of the observer comes up, as far as they are told: the
 * first meeting after they asked. Always that day, whatever the board does with the
 * item: one of their own that the Chair puts off moves, one the board already had on
 * its table does not, and a date that followed the item would tell the two apart.
 */
function meetingOf(m: Motion): number {
  return nextQuarterStart(m.asked!.day);
}

/** A request of the observer to a board they do not sit on: that they asked, what, and when it comes up. */
function askedView(w: World, c: Company, m: Motion): AskedView {
  const asked = m.asked!;
  const meeting = meetingOf(m);
  return {
    companyId: c.id,
    companyName: c.name,
    kind: m.kind,
    course: asked.course === undefined ? null : (COURSES[asked.course] ?? null),
    askedIso: isoFromDay(asked.day),
    meetingIso: w.day < meeting ? isoFromDay(meeting) : null,
  };
}

/**
 * What the observer has asked the boards of those companies for and still waits; soonest
 * meeting first, then by company and by what was asked. Never by the number of the item:
 * one the board already had is older than those made by their other requests, and its
 * place in the list would say so.
 */
export function askedViews(w: World, obs: Id, companyIds: Id[]): AskedView[] {
  return companyIds
    .flatMap((id) => askedOf(w, w.companies[id]!, obs))
    .sort((a, b) => meetingOf(a) - meetingOf(b) || a.companyId - b.companyId || (a.kind < b.kind ? -1 : 1))
    .map((m) => askedView(w, w.companies[m.companyId]!, m));
}

/**
 * What the boards of those companies have on the agenda that the observer is told of for their post
 * (`knowsItem`) and has no vote on, in the order in which it will be decided. What they have asked for
 * themself as a shareholder is left to `askedViews`.
 */
export function agendaViews(w: World, obs: Id, companyIds: Id[]): AgendaView[] {
  return companyIds.flatMap((id) => {
    const c = w.companies[id];
    if (c === undefined) return [];
    const asked = askedOf(w, c, obs);
    return pendingMotions(w, id).filter((m) =>
      m.status === 'open' && m.body === 'board' && knowsItem(w, obs, m) && weightOf(w, m, obs) === 0 && !asked.includes(m));
  }).sort(asCarriedOut).map((m) => ({
    motionId: m.id, companyId: m.companyId, companyName: w.companies[m.companyId]!.name, kind: m.kind,
    summary: termsOf(w, m, 0),
    meetingIso: w.day < m.votingFromDay ? isoFromDay(m.votingFromDay) : null,
  }));
}

export function proposalsView(w: World, obs: Id, companyId: Id): CompanyView['proposals'] {
  const optionFor = (kind: ProposableKind): ProposalOption => {
    const reason = proposalBlock(w, companyId, obs, kind);
    const threshold = THRESHOLDS[kind];
    if (reason === null) return { available: true, reason, threshold };
    if (reason !== 'cashBelowReserve') return { available: false, reason, threshold };
    const c = w.companies[companyId]!;
    // Only for who reads the cash and the costs in the accounts: it tells nothing more than they do.
    const missing = isInside(accessOf(w, obs, c)) ? dividendShortfall(w, c) : null;
    return { available: false, reason, threshold, reserve: { months: w.pack.params.model.dividendReserveMonths, missing } };
  };
  return Object.fromEntries(
    PROPOSABLE_KINDS.map((kind) => [kind, optionFor(kind)]),
  ) as CompanyView['proposals'];
}

/** What the player has to choose about, soonest to end first: words and money that are sure, never a chance or what may come of it. */
function setbackViews(w: World, obs: Id): SetbackView[] {
  return setbacksAwaiting(w, obs)
    .sort((a, b) => a.deadlineDay - b.deadlineDay || a.id - b.id)
    .flatMap((card) => {
      const [c, def] = [w.companies[card.companyId], defOf(w, card)];
      if (c === undefined || def === undefined) return [];
      const subject = subjectOf(w, c, def, card.openedDay);
      return [{
        id: card.id, companyId: c.id, companyName: c.name, def: def.id, area: def.area,
        openedIso: isoFromDay(card.openedDay), deadlineIso: isoFromDay(card.deadlineDay), daysLeft: card.deadlineDay - w.day,
        executive: subject === null ? null : personRef(w, subject.personId),
        options: shownOrder(w, card).map((option) => ({
          option, risk: riskWord(w, obs, c, def, option), cost: sureCostOf(w, c, card, option),
          ...(def.options[option]!.trait !== undefined && { trait: def.options[option]!.trait }),
        })),
        prudent: def.prudent,
      }];
    });
}

/** The companies the player leads that may be overtaken, and what each does against it. */
function challengeViews(w: World, obs: Id): ChallengeView[] {
  return rolesOf(w, obs)
    .filter(({ kind }) => kind === 'ceo')
    .map(({ companyId }) => companyId)
    .sort((a, b) => a - b)
    .flatMap((companyId) => {
      const c = w.companies[companyId];
      const answer = c === undefined ? null : challengeAnswerOf(w, obs, c);
      return answer === null ? [] : [{ companyId, companyName: c!.name, ...answer }];
    });
}

/**
 * The votes in the player's companies and on the boards where they sit, open now or
 * closed lately, what they have asked other boards for, what their posts tell them of, and the rounds, the setbacks and the
 * companies about to be overtaken that wait for them.
 */
export function decisionsView(w: World, obs: Id): DecisionsView {
  const settings = { ...w.settings, pauseOnOffers: pausesForOffers(w), pauseOnLife: w.settings.pauseOnLife ?? true };
  if (stateOf(w, obs) === null) return { open: [], board: [], asked: [], agenda: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], ...settings };
  const mine = openMotionsOf(w, obs);
  // What they have put to the others of a holding of theirs, on which they do not vote: they wait for the answer.
  const asked = w.holdingIds.flatMap((id) => pendingMotions(w, id)).filter((m) => m.status === 'open' && m.proposerId === obs && weightOf(w, m, obs) === 0);
  const open = [...mine.filter((m) => m.body === 'assembly'), ...asked]
    .sort((a, b) => a.deadlineDay - b.deadlineDay || a.id - b.id);
  const board = mine.filter((m) => m.body === 'board')
    .sort(asCarriedOut);
  // What a board decided is told to the shareholders too, once it is decided: how it ended, not how it
  // went. To who was a shareholder by then and has been since: a share bought today opens no past.
  const holdsStill = (m: Motion) =>
    m.body === 'board' && (w.companies[m.companyId]?.shares[obs] ?? 0) > 0
    && (w.heldSince[`${obs}:${m.companyId}`] ?? w.day) <= m.result!.day;
  const recent = w.motionIds
    .map((id) => w.motions[id]!)
    .filter((m) =>
      m.result !== undefined && w.day - m.result.day <= RECENT_DAYS
      && (m.result.playerShares > 0 || m.votes[obs] !== undefined || holdsStill(m)))
    .sort((a, b) => b.result!.day - a.result!.day || b.id - a.id);
  const view = (m: Motion) => motionView(w, obs, m), buyouts = buyoutViews(w, obs);
  return {
    open: open.map(view), board: board.map(view), asked: askedViews(w, obs, companiesOf(w, obs)),
    agenda: agendaViews(w, obs, [...new Set(rolesOf(w, obs).map(({ companyId }) => companyId))]),
    recent: recent.map(view), rounds: roundViewsAwaiting(w, obs),
    setbacks: setbackViews(w, obs), challenges: challengeViews(w, obs), ...(buyouts.length > 0 && { buyouts }), life: lifeCardViews(w, obs), ...settings,
  };
}
