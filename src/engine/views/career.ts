/** What the interface reads about the working life of the player, and about whom a post could go to. */
import { abilityFor } from '../abilities';
import { agreedWith, areTalksShut } from '../bargain';
import { isoFromDay } from '../calendar';
import { fameChange, fameStars } from '../fame';
import { ifWorkLeft, limitsOfPost } from '../inside';
import { applicationBlock, hasLedOnlyNewborn, hasWorked, incomeM, jobPreview, moneySeen, payFor, resignPreview, REST_DAYS, seatFeeM } from '../jobs';
import { isTooYoungFor } from '../minors';
import { abilityView } from '../knowledge';
import { traitYearOf } from '../marks';
import { EXEC_AREAS, salaryFor } from '../pay';
import { age } from '../people';
import { taxOn } from '../playerBooks';
import { attentionCost, focusOf, rolesOf, seatOf } from '../roles';
import { answerOf, asksToRise, placeIn } from '../sought';
import { studyOf } from '../study';
import { candidatesFor, postsToFill } from '../team';
import { fameRankingView, heldSince, mainPostOf, personRef, personFacts, traitsKnown } from '../teamViews';
import type { Cents, Company, ErrorCode, ExecArea, Id, PlayerState, PostRef, Role, SoughtPost, World } from '../types';
import type {
  ApplicationView, CandidateView, CareerView, JobOfferView, JobPreviewView, OpenPostFilter, OpenPostView, PostPreviewView, ResignView,
  StudyView,
} from '../viewTypes';
import { REMINDER_DAYS, stateOf, tradesLeftView } from './common';
import { busyViews, loanViews } from './life';

/** Fame goes from one star to five. */
const STARS_OF_FAME = 4;

type Post = ExecArea | 'ceo' | 'director';

/** What the company pays the player for that post a month: nothing for shares. */
function payOf(w: World, c: Company, { personId, kind, area }: Role): Cents {
  if (kind === 'ceo') return c.ceoPayM;
  if (kind === 'cLevel') return c.execs[area!]?.salaryM ?? 0;
  return kind === 'shareholder' ? 0 : seatFeeM(w, c, personId);
}

const netOf = (w: World, payM: Cents): Cents => payM - taxOn(w, payM);

/** What leaving that post today would cost, in stars of fame that are not rounded: less than half of one is common. */
function resignView(w: World, obs: Id, { companyId, kind, area }: Role): ResignView | null {
  const cost = kind === 'shareholder' ? null : resignPreview(w, obs, { companyId, kind, area });
  if (cost === null) return null;
  const c = w.companies[companyId]!;
  const works = kind === 'ceo' || kind === 'cLevel';
  const { leftEarly, resignedInCrisis } = w.pack.params.fame.events;
  const change = (cost.leftEarly ? leftEarly : 0) + (cost.inCrisis ? resignedInCrisis : 0);
  return {
    ...cost, fameLost: STARS_OF_FAME * Math.max(0, -fameChange(w, obs, change)),
    trades: works ? tradesLeftView(ifWorkLeft(w, obs, c)) : null,
  };
}

/**
 * How many others would come to that post this month. It takes a seat in that room to hear of them,
 * and nobody is told who they are. Null for anybody else, and for a chair, which goes to who sits there.
 */
function rivalsFor(w: World, c: Company, obs: Id, { kind, area }: PostRef): number | null {
  if (seatOf(c, obs) === null || (kind !== 'ceo' && kind !== 'cLevel' && kind !== 'director')) return null;
  return candidatesFor(w, c, kind === 'cLevel' ? area! : kind, obs).filter((id) => id !== obs).length;
}

/** The offers that wait for an answer, soonest to expire first. */
function offerViews(w: World, obs: Id, state: PlayerState): JobOfferView[] {
  return Object.values(state.jobOffers)
    .sort((a, b) => a.expiresDay - b.expiresDay || a.id - b.id)
    .flatMap((offer) => {
      const c = w.companies[offer.companyId];
      const { id, kind, area, payM, sharesPart, why, expiresDay } = offer;
      return c === undefined ? [] : [{
        id, companyId: c.id, companyName: c.name, kind, area, payM, netM: netOf(w, payM), sharesPart, why,
        sharesLockedUntilIso: sharesPart === 0 ? null : isoFromDay(w.day + w.pack.params.jobs.earlyLeaveDays),
        expiresIso: isoFromDay(expiresDay), daysLeft: expiresDay - w.day, preview: previewOf(w, obs, offer),
        sectorId: c.sectorId, stage: c.stage, listed: c.listed, limits: limitsOfPost(c), rivals: rivalsFor(w, c, obs, offer),
        money: moneySeen(w, obs, c, offer),
      }];
    });
}

/** What the player has asked for, the latest first: with no day for an answer that waits for somebody to go. */
function applicationViews(w: World, obs: Id, state: PlayerState): ApplicationView[] {
  return Object.values(state.applications)
    .sort((a, b) => b.sinceDay - a.sinceDay || b.id - a.id)
    .flatMap((application) => {
      const c = w.companies[application.companyId];
      if (c === undefined) return [];
      const { id, kind, area, sinceDay, answersDay, refused } = application;
      return [{
        id, companyId: c.id, companyName: c.name, kind, area, sinceIso: isoFromDay(sinceDay),
        answersIso: refused !== undefined || kind === 'ceo' ? null : isoFromDay(answersDay),
        refused: refused === undefined ? null : { why: refused.why, againIso: isoFromDay(refused.day + REST_DAYS) },
        // Who leads the company has not gone: to count who would come would say that they are about to.
        rivals: refused !== undefined || kind === 'ceo' ? null : rivalsFor(w, c, obs, application),
        money: refused !== undefined ? null : moneySeen(w, obs, c),
      }];
    });
}

function studyView(w: World, obs: Id): StudyView | null {
  const study = studyOf(w, obs);
  if (study === null) return null;
  const { courseId, ability, sectorId, from, until, attention, cost } = study;
  return { courseId, ability, sectorId, fromIso: isoFromDay(from), untilIso: isoFromDay(until), attention, cost };
}

/**
 * The posts of the player, what they take, what the player can do and how well known they are,
 * today and year by year. Their own abilities are theirs to know; how far they may go is an
 * estimate, as on their page. Null for who only watches.
 */
export function careerView(w: World, obs: Id): CareerView | null {
  const state = stateOf(w, obs);
  const me = state === null ? null : personFacts(w, obs, obs);
  if (state === null || me === null) return null;
  const ranking = fameRankingView(w, obs, 0);
  const offers = offerViews(w, obs, state);
  const { studied = [], raises } = w.persons[obs]!;
  return {
    me: { id: obs, name: me.name },
    posts: rolesOf(w, obs).flatMap((role) => {
      const company = w.companies[role.companyId];
      return company === undefined ? [] : [{
        companyId: company.id, companyName: company.name, kind: role.kind, area: role.area, sinceIso: isoFromDay(heldSince(w, role)),
        attention: attentionCost(w, role), payM: payOf(w, company, role), resign: resignView(w, obs, role),
      }];
    }),
    attention: me.attention,
    attentionLimit: me.attentionLimit,
    focus: focusOf(w, obs),
    abilities: me.abilities,
    fameStars: me.fameStars,
    fameRank: ranking.me?.rank ?? ranking.total,
    fameTotal: ranking.total,
    // A dynasty is played by several people: each reads their own years. Abilities go by the same half stars as fame.
    history: state.careerHistory
      .filter(({ personId }) => personId === obs)
      .map(({ day, fame, abilities }) => ({ dateIso: isoFromDay(day), fameStars: fameStars(fame), abilities: abilities.map(fameStars) })),
    schooling: me.schooling,
    study: studyView(w, obs),
    studied: studied
      .map(({ courseId, ability, sectorId, day }) => ({ courseId, ability, sectorId, dateIso: isoFromDay(day) }))
      .reverse(),
    raised: raises === undefined ? null : { times: raises.n, lastIso: isoFromDay(raises.day) },
    traitYear: traitYearOf(w, obs),
    pastPosts: me.pastRoles,
    offers,
    ledOnlyNewborn: hasLedOnlyNewborn(w, obs),
    offeredNoLead: !hasWorked(w),
    applications: applicationViews(w, obs, state),
    salaryM: incomeM(w, obs),
    loans: loanViews(w, obs),
    busy: busyViews(w, obs),
    warnings: [
      ...(me.attention > me.attentionLimit ? ['overloaded' as const] : []),
      ...(offers.some(({ daysLeft }) => daysLeft <= REMINDER_DAYS) ? ['offerExpiring' as const] : []),
    ],
  };
}

/**
 * Why the player may not ask for that post, as far as they can know: that a free seat is
 * about to go to somebody is told to the shareholders and to the board, and the others hear of it only by asking.
 */
function blockSeen(w: World, c: Company, obs: Id, post: PostRef): ErrorCode | null {
  if (isTooYoungFor(w, obs, { c: 'applyFor', post })) return 'notOfAge';
  const block = applicationBlock(w, obs, post);
  const isSecret = block === 'postTaken' && post.kind === 'director' && hasEmptySeat(c)
    && seatOf(c, obs) === null && (c.shares[obs] ?? 0) === 0;
  return isSecret ? null : block;
}

const hasEmptySeat = ({ board }: Company) => board !== null && board.seats.length < board.size;

/**
 * The posts that a company looks for somebody for, and that the player could ask for, by ascending id of the company:
 * whoever hires says so to everybody. And the seats that anybody can see are free. Never the head of a company:
 * it has one. None in the companies where the player works.
 */
export function openPostsView(w: World, obs: Id, filter: OpenPostFilter): OpenPostView[] {
  if (stateOf(w, obs)?.gameOver ?? true) return [];
  return w.companyIds.flatMap((companyId) => {
    const c = w.companies[companyId]!;
    const posts: PostRef[] = [];
    if (filter === null || filter === 'cLevel') posts.push(...postsToFill(w, c).map((area) => ({ companyId, kind: 'cLevel' as const, area })));
    if ((filter === null || filter === 'director') && hasEmptySeat(c)) posts.push({ companyId, kind: 'director', area: null });
    return posts.flatMap((post) => {
      const block = blockSeen(w, c, obs, post);
      if (block === 'notAllowed') return [];
      const payM = payFor(w, c, obs, post);
      return [{
        companyId, companyName: c.name, sectorId: c.sectorId, stage: c.stage, listed: c.listed, kind: post.kind, area: post.area,
        payM, netM: netOf(w, payM), block, rivals: rivalsFor(w, c, obs, post), money: moneySeen(w, obs, c),
      }];
    });
  });
}

const previewOf = (w: World, obs: Id, post: PostRef): JobPreviewView =>
  ({ ...jobPreview(w, obs, post), limit: w.pack.params.team.attentionLimit });

/** Whether what came from outside is a post at all. */
const isPost = (post: PostRef | null | undefined): post is PostRef => {
  if (post == null) return false;
  if (post.kind === 'cLevel') return EXEC_AREAS.includes(post.area!);
  return post.area === null && (post.kind === 'ceo' || post.kind === 'chair' || post.kind === 'director');
};

/** What a post would change for the player, and pay; null for who only watches, and for a company that is no more. */
export function jobPreviewView(w: World, obs: Id, post: PostRef): PostPreviewView | null {
  const c = isPost(post) ? w.companies[post.companyId] : undefined;
  if (stateOf(w, obs) === null || c === undefined) return null;
  const payM = payFor(w, c, obs, post);
  return {
    ...previewOf(w, obs, post), payM, netM: netOf(w, payM), block: blockSeen(w, c, obs, post), limits: limitsOfPost(c),
    // As for who waits to lead it: there is nothing to run for yet.
    rivals: post.kind === 'ceo' ? null : rivalsFor(w, c, obs, post),
    money: moneySeen(w, obs, c),
  };
}

/** Whether the observer may name somebody for that post: a director a new CEO, a Chair an independent, whoever leads the company an executive. */
function hasSay(c: Company, obs: Id, post: Post): boolean {
  if (post === 'ceo') return seatOf(c, obs) !== null;
  return post === 'director' ? c.board?.chairId === obs : c.ceoId === obs;
}

/**
 * Who would come to that post of the company, as the observer sees them; nobody for an
 * observer who has no say there. What they would be paid goes by what everybody thinks of them.
 */
export function candidatesView(w: World, obs: Id, companyId: Id, post: Post): CandidateView[] {
  const c = w.companies[companyId];
  const state = stateOf(w, obs);
  if (c === undefined || state === null || state.gameOver || !hasSay(c, obs, post)) return [];
  const asked: SoughtPost | null = post === 'director' || obs !== w.playerId ? null : post === 'ceo' ? { kind: 'ceo', companyId } : { kind: 'cLevel', companyId, area: post };
  return candidatesFor(w, c, post, obs).flatMap((id) => {
    const person = w.persons[id];
    if (person === undefined || (asked !== null && areTalksShut(w, asked, id))) return [];
    const agreed = asked === null ? null : agreedWith(w, asked, id);
    const now = mainPostOf(w, id);
    // One of its executives, who asks for a part of a small company to lead it: nobody who would say no is put forward.
    const answer = post === 'ceo' && asksToRise(w, c, id) ? answerOf(w, placeIn(w, c, 'ceo'), id) : null;
    if (answer?.comes === false) return [];
    return [{
      person: personRef(w, id),
      age: age(w, person),
      ability: abilityView(w, obs, id, post === 'director' ? 'lead' : abilityFor(post)),
      payM: answer !== null ? answer.payM : post === 'director' ? 0 : salaryFor(w, c, id, post),
      ...(answer !== null && { sharesPermille: answer.sharesPermille }),
      // For the lead both are to be said by the command: it is what is agreed that is voted.
      ...(agreed !== null && { payM: agreed.payM, ...(post === 'ceo' && { sharesPermille: agreed.sharesPermille }), isAgreed: true as const }),
      post: now,
      ...traitsKnown(w, obs, id),
    }];
  });
}
