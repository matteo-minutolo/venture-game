/** What a day has brought for the player to decide, and whether it is worth stopping time. */
import { decidedBy } from '../engine/blocs';
import { isoFromDay } from '../engine/calendar';
import { seatsOf } from '../engine/board';
import { asksPlayer } from '../engine/governance';
import { redView } from '../engine/views/red';
import { isRealCompany } from '../engine/identities';
import { isOfPerson, readMarks } from '../engine/marks';
import { focusOf, pausesForOffers } from '../engine/roles';
import { FAMILY_NEWS } from '../engine/types';
import type { Id, News, NewsKind, Round, World } from '../engine/types';
import { companyOf } from '../engine/util';
import { greatDayOf } from '../engine/greatDays';
import { buyoutsAwaiting, familyAskViews, greatDayViews, lifeAwaiting, REMINDER_DAYS, roundsAwaiting, setbacksAwaiting } from '../engine/views';
import { lifePerson, newsItem } from '../engine/views/news';
import { companyFacesView } from '../engine/views/publicLife';
import { playedHouse } from '../engine/houses';
import type { CourseEnd, FamilyAskView, GreatDayView, NewsView, TraitMark } from '../engine/viewTypes';
import type { AnswerAlert, CourseAlert, ExecLetAlert, FaceSaidAlert, FaceDroppedAlert, FaceUnpaidAlert, FailedAlert, LifeAlert, OfferAlert, PostAlert, PurchaseAlert, RoundAlert, SeatAlert, SetbackAlert, TickNotice } from './protocol';


type PostLostAlert = Extract<TickNotice, { kind: 'postLost' }>['posts'][number];
type TraitGained = Extract<TickNotice, { kind: 'traitGained' }>;
type CompanyAlert = Extract<TickNotice, { kind: 'shortOfCash' }>['companies'][number];

const alertOf = (w: World, { id, companyId, closesDay }: Round): RoundAlert => ({
  roundId: id, companyId, companyName: companyOf(w, companyId).name, closesIso: isoFromDay(closesDay),
});

/** The seats on a board the player has won or lost today, one line for each company, as the log has them. */
export function seatsToday(w: World): SeatAlert[] {
  const changes: SeatAlert[] = [];
  // The news of today are the last of the log.
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
    const { kind, companyId, data } = w.news[i]!;
    if (kind !== 'seatChanged' || companyId === null) continue;
    const companyName = nameOf(w, companyId);
    const lost = data.change === 'lost';
    // An entry written before the count was kept says only which way it went: the first seat, or the last.
    const seats = typeof data.seats === 'number' ? data.seats : lost ? 0 : 1;
    changes.unshift({ companyId, companyName, change: lost ? 'lost' : 'gained', seats });
  }
  return changes;
}

/**
 * The seats to tell of after a command, given those of today as they were before it.
 * What the log now says and did not say before is told as it is. Where the command has
 * brought a company back to the seats the day began with, the log says nothing of that
 * day any more, but the player has been told of the first half: they are told of the way
 * back too, with the seats they have now.
 */
export function seatsAfterCommand(w: World, before: SeatAlert[]): SeatAlert[] {
  const now = seatsToday(w);
  const known = before.map((seat) => JSON.stringify(seat));
  const fresh = now.filter((seat) => !known.includes(JSON.stringify(seat)));
  const undone = before
    .filter(({ companyId }) => !now.some((seat) => seat.companyId === companyId))
    .map(({ companyId, companyName, change }): SeatAlert => {
      const company = w.companies[companyId];
      const seats = company === undefined || w.playerId === null ? 0 : seatsOf(company, w.playerId);
      return { companyId, companyName, change: change === 'gained' ? 'lost' : 'gained', seats };
    });
  return [...undone, ...fresh];
}

/** Of the notices on the working life of the player, those that stop time as decisions do; offers have a choice of their own. */
const STOPPING: readonly TickNotice['kind'][] = ['setback', 'postLost', 'shortOfCash', 'failed', 'buyout'];

/** An answer does only if it is a yes: the player has a post, or is being voted for one, from today. */
const stopsTime = (notice: TickNotice): boolean =>
  STOPPING.includes(notice.kind) || (notice.kind === 'lifeNews' && notice.rows.some(({ kind }) => WARNINGS.includes(kind))) || (notice.kind === 'applicationAnswered' && notice.answers.some(({ outcome }) => outcome === 'accepted'));

/** What the operative posts of the player are worth for the time they have, 0..1: below 1, they have more to do than anybody can. */
export const focusOfPlayer = (w: World): number => (w.playerId === null ? 1 : focusOf(w, w.playerId));

const nameOf = (w: World, companyId: Id): string => w.companies[companyId]?.name ?? w.tombstones[companyId]?.name ?? '';

/** Of what one leaves, what comes by itself: not what the player has just done, nor what the page of the passage has told. */
const LEFT_NEWS: readonly NewsKind[] = ['giftAnswers', 'inherited', 'spouseInherited', 'slighted', 'reconciled', 'promiseCut', 'taxShort', 'taxPart', 'taxOver', 'taxSale', 'pactRenewed', 'pactLeft', 'pactLed', 'pactOver', 'yearsAhead', 'lineEnds'];
/** Of these, what there is still time to do something about, and so is worth stopping for. */
export const WARNINGS: readonly NewsKind[] = ['taxShort', 'lineEnds'];
/** What is told of the life of the player on the day itself: a tie is only in the news. */
const LIFE_NEWS: readonly NewsKind[] = ['lifeSettled', 'lifeClosed', 'loanEnded', 'approached', ...FAMILY_NEWS, ...LEFT_NEWS];
/** The same of their group, where it is of theirs: not what they have just done themself, nor what a page says better. */
const isGroupNews = ({ kind, data, concernsPlayer }: News): boolean => concernsPlayer && (kind === 'holdingBlocked' || kind === 'othersJoined' || (kind === 'groupChanged' && data.what === 'forced'));

/** Of the great families only what comes to be, or ends, between that of the player and another, what their name is worth, and whether theirs is one: not what they have just asked for, paid or chosen. */
const isHouseNews = (w: World, { kind, data }: News): boolean => (kind === 'prestigeChanged' || kind === 'mayAlly' || ((kind === 'houseRose' || kind === 'houseFell') && data.ours === 1) || ((kind === 'allianceMade' || kind === 'feudBegun' || kind === 'houseTieOver' || kind === 'allianceWorn') && data.why !== 'asked' && data.why !== 'card' && data.how !== 'peace'))
  && [data.houseId, data.withId].includes(playedHouse(w) ?? -1);

/** A price that somebody has named to them, or what has come of one: not one that they have just named. */
const isBuyoutNews = ({ kind, data, concernsPlayer }: News): boolean => concernsPlayer && kind === 'buyoutNamed' && data.how !== 'named';

/** What a day has brought to the working life of the player, and to the rest of it, one list for each notice. */
interface Work {
  offers: OfferAlert[];
  setbacks: SetbackAlert[];
  posts: PostLostAlert[];
  answers: AnswerAlert[];
  companies: CompanyAlert[];
  failed: FailedAlert[];
  people: ExecLetAlert[];
  purchases: PurchaseAlert[];
  faces: FaceSaidAlert[];
  unpaid: FaceUnpaidAlert[];
  dropped: FaceDroppedAlert[];
  courses: CourseAlert[];
  traits: TraitGained[];
  cards: LifeAlert[];
  life: NewsView[];
  buyouts: NewsView[];
  family: FamilyAskView[];
  /** The great days of the family, and the entries that tell them. */
  great: { days: GreatDayView[]; rows: NewsView[] };
  /** See `focusOfPlayer`. */
  focus: number;
}

/** What the character of the player had to do with it, if anything. */
function marksOf(entry: News): { marks?: TraitMark[] } {
  const marks = readMarks(entry).filter((mark): mark is TraitMark => !isOfPerson(mark));
  return marks.length === 0 ? {} : { marks };
}

/** How far below zero its cash is, and when it fails; nothing if it is back above, or no more. */
function inRed(w: World, companyId: Id): Pick<CompanyAlert, 'red'> {
  const c = w.companies[companyId];
  const red = c === undefined ? null : redView(w, w.playerId!, c);
  return red === null ? {} : { red };
}

/**
 * Today's: what waits for their answer as it is now, the rest as the log has it. Not a post they have
 * left by choice, which is no news to them.
 */
export function workToday(w: World): Work {
  const work: Work = { offers: [], setbacks: [], posts: [], answers: [], companies: [], failed: [], people: [], purchases: [], faces: [], unpaid: [], dropped: [], courses: [], traits: [], cards: [], life: [], buyouts: [], family: [], great: { days: [], rows: [] }, focus: focusOfPlayer(w) };
  const { player, day } = w;
  if (!player) return work;
  for (const { id, companyId, kind, area, openedDay } of Object.values(player.jobOffers)) {
    if (openedDay === day) work.offers.push({ offerId: id, companyId, companyName: nameOf(w, companyId), post: kind, area });
  }
  for (const { id, companyId, openedDay } of setbacksAwaiting(w, w.playerId!)) {
    if (openedDay === day) work.setbacks.push({ setbackId: id, companyId, companyName: nameOf(w, companyId) });
  }
  for (const { id, defId, personId, companyId, openedDay, feeM } of lifeAwaiting(w, w.playerId!)) {
    if (openedDay !== day) continue;
    work.cards.push({ cardId: id, defId, person: personId === null ? null : lifePerson(w, personId), companyName: companyId === null ? null : nameOf(w, companyId), ...(feeM !== undefined && { payM: feeM }), ...(companyId !== null && isRealCompany(w, companyId) && { isReal: true as const }) });
  }
  work.great.days = greatDayViews(w, w.playerId!, 1);
  work.family = familyAskViews(w, w.playerId!).filter(({ sinceIso }) => sinceIso === isoFromDay(day));
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === day; i--) {
    const { kind, companyId, data } = w.news[i]!;
    if (kind === 'inherited' && w.dynasty?.heads.at(-1)?.from === day) continue;
    if (isBuyoutNews(w.news[i]!)) {
      work.buyouts.unshift(newsItem(w, w.playerId!, w.news[i]!));
      continue;
    }
    if (LIFE_NEWS.includes(kind) || isGroupNews(w.news[i]!) || isHouseNews(w, w.news[i]!)) {
      (greatDayOf(w.news[i]!) === null ? work.life : work.great.rows).unshift(newsItem(w, w.playerId!, w.news[i]!));
      continue;
    }
    // One they have left is no news to them.
    if (kind === 'courseEnded' && data.outcome === 'finished') {
      const end = { ...data };
      delete end.marks;
      work.courses.unshift({ ...(end as unknown as CourseEnd), ...marksOf(w.news[i]!) });
    }
    if (kind === 'traitGained') work.traits.unshift({ kind, trait: String(data.trait), why: data.why as TraitGained['why'] });
    if (companyId === null) continue;
    const company = { companyId, companyName: nameOf(w, companyId) };
    const post = { ...company, post: data.kind as PostAlert['post'], area: (data.area ?? null) as PostAlert['area'] };
    if (kind === 'postLost' && data.how !== 'resigned') work.posts.unshift({ ...post, how: data.how as PostLostAlert['how'], why: (data.why ?? null) as PostLostAlert['why'] });
    if (kind === 'shortOfCash') work.companies.unshift({
      ...company, ...(data.holding !== undefined ? { holding: { how: data.holding as 'sells' | 'fails', dayIso: isoFromDay(Number(data.until)), isBelow: data.belowZero === 1 } } : data.belowZero === 1 && inRed(w, companyId)), delegated: data.delegated === 1,
      ...(data.founder === 1 && { founder: true as const }), ...(data.yourVote === 1 && { yourVote: true as const }),
      ...(data.nobody === 1 && { nobody: true as const }),
    });
    if (kind === 'execLeft' && data.yours === 1) {
      work.people.unshift({ ...company, personName: String(data.name), area: data.area as ExecLetAlert['area'], how: data.how as ExecLetAlert['how'] });
    }
    if (kind === 'bankrupt' && data.mine !== undefined) work.failed.unshift({ ...company, founded: data.mine === 'founded', lost: Number(data.lost ?? 0), ...marksOf(w.news[i]!) });
    // Of a company that they lead, and may end the contract of: who sees it there is told of it (`companyFacesView`).
    const of = kind === 'publicTalk' && data.face === 1 ? companyFacesView(w, w.playerId!, companyId)?.said.find(({ who }) => who !== null && who.id === w.news[i]!.personId) : undefined;
    if (of !== undefined) work.faces.unshift({ ...company, personId: of.who!.id, personName: of.who!.name, untilIso: of.loss?.untilIso ?? null });
    // What concerns the player of a contract is what they pay, or are paid.
    if (kind === 'faceOver' && data.how === 'unpaid' && w.news[i]!.concernsPlayer && w.news[i]!.personId !== null) work.unpaid.unshift({ ...company, personId: w.news[i]!.personId!, personName: String(data.name), isMe: w.news[i]!.personId === w.playerId });
    // Only an answer that has gone badly makes a company do so to the player (`endBySaid`).
    if (kind === 'faceOver' && data.how === 'scandal' && w.news[i]!.personId === w.playerId) work.dropped.unshift({ ...company, isForAnswer: !isRealCompany(w, companyId) });
    if (kind === 'purchaseEnded') {
      work.purchases.unshift({
        ...company, targetId: Number(data.targetId), targetName: String(data.target),
        outcome: data.outcome as PurchaseAlert['outcome'], why: (data.reason ?? null) as PurchaseAlert['why'],
      });
    }
    if (kind === 'applicationAnswered') {
      const outcome = data.outcome === 'accepted' ? 'accepted' : 'refused';
      // A company that is no more has said nothing.
      const why = data.reason === 'betterCandidate' || data.reason === 'notHiring' ? data.reason : null;
      work.answers.unshift({ ...post, outcome, why });
    }
  }
  // What a wedding has made of two families is on the card of that day; what a separation has, the player has read before they chose it.
  const isWed = work.great.days.some(({ house, kind }) => house !== undefined && kind !== 'greatHouse'), hasLeft = work.life.some(({ kind, data }) => kind === 'parted' && data.by === 'player');
  work.life = work.life.filter(({ kind, data }) => !(isWed && kind === 'allianceMade' && data.why === 'wedding') && !(hasLeft && kind === 'feudBegun' && data.why === 'separation'));
  // The log has first what somebody has left, and then that they have died.
  const isDeath = ({ kind }: NewsView) => kind === 'relativeDied';
  if (work.life.some(({ kind }) => kind === 'spouseInherited')) work.life = [...work.life.filter(isDeath), ...work.life.filter((one) => !isDeath(one))];
  // Below zero says more than that little is left.
  work.companies = work.companies.filter(({ companyId, red }) => red !== undefined || !work.companies.some((other) => other.companyId === companyId && other.red !== undefined));
  // That their company has failed says that the post is gone too.
  work.posts = work.posts.filter(({ companyId }) => !work.failed.some((failed) => failed.companyId === companyId));
  return work;
}

/** The overload is told once, on the day they come to have too much to do, and not each time it gets worse. */
function workNotices(
  w: World, { offers, setbacks, posts, answers, companies, failed, people, purchases, faces, unpaid, dropped, courses, traits, cards, life, buyouts, family, great, focus }: Work, focusBefore: number,
): TickNotice[] {
  const notices: TickNotice[] = [];
  if (offers.length > 0) notices.push({ kind: 'jobOffer', offers, stops: pausesForOffers(w) });
  if (setbacks.length > 0) notices.push({ kind: 'setback', setbacks });
  if (cards.length > 0) notices.push({ kind: 'life', cards, stops: w.settings.pauseOnLife ?? true });
  if (family.length > 0) notices.push({ kind: 'family', asks: family, stops: w.settings.pauseOnLife ?? true });
  if (great.days.length > 0) notices.push({ kind: 'greatDay', ...great, stops: w.settings.pauseOnLife ?? true });
  if (life.length > 0) notices.push({ kind: 'lifeNews', rows: life });
  if (buyouts.length > 0) notices.push({ kind: 'buyout', rows: buyouts });
  if (posts.length > 0) notices.push({ kind: 'postLost', posts });
  if (answers.length > 0) notices.push({ kind: 'applicationAnswered', answers });
  if (companies.length > 0) notices.push({ kind: 'shortOfCash', companies });
  if (failed.length > 0) notices.push({ kind: 'failed', companies: failed });
  if (people.length > 0) notices.push({ kind: 'execLet', people });
  if (purchases.length > 0) notices.push({ kind: 'purchaseEnded', purchases });
  if (faces.length > 0) notices.push({ kind: 'faceSaid', faces });
  if (unpaid.length > 0) notices.push({ kind: 'faceUnpaid', faces: unpaid });
  if (dropped.length > 0) notices.push({ kind: 'faceDropped', faces: dropped });
  for (const course of courses) notices.push({ kind: 'courseEnded', course });
  notices.push(...traits);
  if (focusBefore === 1 && focus < 1) notices.push({ kind: 'overload', focus });
  return notices;
}

/** What a command has brought about, given the work of today as it was before it: the rest has been told already. */
export function workAfterCommand(w: World, before: Work): TickNotice[] {
  const now = workToday(w);
  const fresh = <T>(lines: T[], told: T[]): T[] => {
    const known = told.map((line) => JSON.stringify(line));
    return lines.filter((line) => !known.includes(JSON.stringify(line)));
  };
  return workNotices(w, {
    offers: fresh(now.offers, before.offers), setbacks: fresh(now.setbacks, before.setbacks), posts: fresh(now.posts, before.posts),
    answers: fresh(now.answers, before.answers), companies: fresh(now.companies, before.companies),
    failed: fresh(now.failed, before.failed), people: fresh(now.people, before.people), purchases: fresh(now.purchases, before.purchases), faces: fresh(now.faces, before.faces), unpaid: fresh(now.unpaid, before.unpaid), dropped: fresh(now.dropped, before.dropped),
    courses: fresh(now.courses, before.courses), traits: fresh(now.traits, before.traits),
    cards: fresh(now.cards, before.cards), life: fresh(now.life, before.life), buyouts: fresh(now.buyouts, before.buyouts), family: fresh(now.family, before.family), great: { days: fresh(now.great.days, before.great.days), rows: fresh(now.great.rows, before.great.rows) }, focus: now.focus,
  }, before.focus);
}

/**
 * To be asked right after a day has passed. What the player proposed was opened
 * between days, so it is not of today. A vote stops time on the day its voting
 * begins, if the player is asked: for an item of a board that waited for a meeting,
 * or was put off, that is the day of the meeting, and the player is asked whenever
 * they sit there, however small their stake; a shareholder without a seat is never
 * stopped by what a board decides. A round is told in any case, but stops time
 * only when it opens; a bid for the player's shares, on the day it comes and
 * however few they are, since it does not last long. A seat won or lost today is
 * told, and does not stop time. Of their working life, a setback, the loss of a post, a yes to an application, a company short of cash, one of theirs that has failed and a price named in a holding of theirs stop time;
 * an offer of work, what happens in their life and the great days of their family do by choices of their own (`pausesForOffers`, `Settings.pauseOnLife`); the rest does not. `focusBefore`: what `focusOfPlayer` said before the day.
 */
export function alertsOf(w: World, focusBefore = focusOfPlayer(w)): { stops: boolean; notices: TickNotice[] } {
  const player = w.playerId;
  if (player === null) return { stops: false, notices: [] };
  const work = workNotices(w, workToday(w), focusBefore);
  const { autoPauseOnDecision, pauseThreshold } = w.settings;
  // Also of what they decide for through a holding.
  const counts = (companyId: Id) => autoPauseOnDecision && decidedBy(w, companyOf(w, companyId), player) >= pauseThreshold * companyOf(w, companyId).sharesOutstanding;

  const hasDecision = buyoutsAwaiting(w, player).some(({ holding }) => holding.buyout!.openedDay === w.day && autoPauseOnDecision) || w.attention.motionIds
    .map((id) => w.motions[id]!)
    .some((m) => m.votingFromDay === w.day && autoPauseOnDecision && asksPlayer(w, m));
  const waiting = roundsAwaiting(w, player);
  const opened = waiting.filter((r) => r.openedDay === w.day);
  const closing = waiting.filter((r) => r.openedDay !== w.day && r.closesDay - w.day === REMINDER_DAYS);

  const notices: TickNotice[] = w.passing === null ? [] : [{ kind: 'passing' }];
  if (hasDecision) notices.push({ kind: 'decision' });
  for (const [stage, rounds] of [['opened', opened], ['closing', closing]] as const) {
    if (rounds.length > 0) notices.push({ kind: 'round', stage, rounds: rounds.map((r) => alertOf(w, r)) });
  }
  const bids = w.attention.bidIds.map((id) => w.player!.bids[id]!).filter((b) => b.openedDay === w.day);
  if (bids.length > 0) {
    notices.push({
      kind: 'bid',
      bids: bids.map(({ id, companyId, via }) => ({ bidId: id, companyId, companyName: companyOf(w, companyId).name, ...(via !== undefined && { viaName: companyOf(w, via).name }) })),
    });
  }
  const seats = seatsToday(w);
  if (seats.length > 0) notices.push({ kind: 'seat', changes: seats });
  notices.push(...work);
  const asks = bids.length > 0 || work.some(stopsTime);
  const stops = w.passing !== null || hasDecision || opened.some((r) => counts(r.companyId)) || (autoPauseOnDecision && asks)
    || work.some((n) => (n.kind === 'jobOffer' || n.kind === 'life' || n.kind === 'family' || n.kind === 'greatDay') && n.stops);
  return { stops, notices };
}
