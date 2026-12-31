/**
 * What the interface reads about who governs a company and about persons: the team
 * and the board of a company, the card of a person, the league table of fame, and a
 * board before and after a deal. Like every view: copies, and looking changes nothing.
 * The abilities of a person go through knowledge.ts and are only ever estimates in stars;
 * fame, studies, posts, seats and the course are public; pay is the shareholders' business.
 */
import { abilityFor, originOf } from './abilities';
import { isMinor } from './kin';
import { canBeTold, isBroughtUp } from './schooling';
import { boardBlocs } from './board';
import { mayTurn, seenOpinion } from './bonds';
import type { OpinionReason } from './bonds';
import { previewBoard } from './boardPreview';
import type { BoardChange } from './boardPreview';
import { isoFromDay, ymd } from './calendar';
import { isFounder } from './captable';
import { eachOnce, mostImportant } from './careers';
import { standingBlock } from './chair';
import { fameOf, fameStars } from './fame';
import { hasRealName } from './identities';
import { INVITED_METS } from './lifeCatalogue';
import { limitsOfPost } from './inside';
import { abilityView, accessOf } from './knowledge';
import { EXEC_AREAS } from './pay';
import { age, personName, whoIs } from './people';
import { courseBlock, successorBlock } from './proposals';
import { attentionOf, holdsPost, rolesOf, seatOf } from './roles';
import { doesPoorly } from './team';
import { traitsSeen } from './traits';
import { ABILITIES, COURSES } from './types';
import type { Bloc, Company, Course, Day, ExecArea, Id, Person, ProposalBlock, Role, Seat, TraitId, World } from './types';
import type {
  BoardPreviewChange, BoardPreviewView, ChairStanding, CourseAsk, ExecView, FameRankingView, FameRow, GovernanceView, IndependentAsk, PersonRef,
  PersonView, SeatView, SuccessorAsk,
} from './viewTypes';

/** The posts in which somebody works for a company, as against a seat on its board. */
const OPERATIVE: readonly Role['kind'][] = ['ceo', 'cLevel'];

/** A person by name, with the fame everybody knows them to have; a nameless one for an id that is nobody's. */
export function personRef(w: World, id: Id): PersonRef {
  return { id, name: personName(w, id) ?? '', fameStars: fameStars(w.past[id]?.fame ?? fameOf(w, id)) };
}

/** What the pages tell of what somebody is like: what the observer has discovered, and whether there is more; nothing of who has a real name (R310). No view asks `traitsSeen` itself. */
export const traitsTold = (w: World, obs: Id, id: Id): { known: TraitId[]; more: boolean } => (hasRealName(w, id) ? { known: [], more: false } : traitsSeen(w, obs, id));

/** Why somebody thinks what they think, as far as it may be told: of who has a real name not what the two are like, though the figure counts it (R310), nor that
 * they have met well where the player was invited (R325). */
export const reasonsToTell = (w: World, personId: Id, reasons = seenOpinion(w, personId)?.reasons ?? []): OpinionReason[] =>
  (hasRealName(w, personId) ? reasons.filter(({ kind, cardId }) => kind !== 'character' && !(kind === 'event' && isInvitation(w, cardId))) : reasons);
const isInvitation = (w: World, cardId: string | null): boolean =>
  w.pack.lifeEvents.find(({ id }) => id === cardId)?.options.some(({ good }) => good.some((e) => e.k === 'meets' && (INVITED_METS as readonly string[]).includes(e.who))) === true;

/** The traits told of somebody they might choose, or sit with; left out where there is nothing to tell. */
export function traitsKnown(w: World, obs: Id, id: Id): { traits?: TraitId[] } {
  const { known } = traitsTold(w, obs, id);
  return known.length === 0 ? {} : { traits: known };
}

/** Whether the course a company takes changes anything in this game: not in one begun before courses. */
export function courseCounts(w: World): boolean {
  return Object.values(w.pack.params.team.course).some(
    ({ growthM, costs, noise }) => growthM !== 0 || costs !== 1 || noise !== 1,
  );
}

/**
 * Whether executives, their pay and the course move the accounts of companies in this
 * game. Not in one begun before teams, which keeps the numbers it was born with: all
 * the effects at nothing, every course the same, nobody paid.
 */
export function teamCounts(w: World): boolean {
  const { effects, execSalaryM, ceoPayM } = w.pack.params.team;
  // Two are a weight and a fading: they move nothing by themselves.
  const moves = Object.entries(effects).some(
    ([name, value]) => name !== 'chairFameWeight' && name !== 'productFadeM' && [value].flat().some((x) => x !== 0),
  );
  const pays = [...Object.values(execSalaryM), ...Object.values(ceoPayM)].some((pay) => pay !== 0);
  return moves || pays || courseCounts(w);
}

/**
 * Who governs the company. Names, posts, seats and the course are public. The stars of
 * whoever leads it and of its executives are what the observer can tell of each of them,
 * the same as on their own page. What they are paid is for who has shares or a post there,
 * and for listed companies.
 */
export function governanceView(w: World, obs: Id, c: Company): GovernanceView {
  const seesPay = accessOf(w, obs, c) !== 'outsider' && teamCounts(w);
  const execOf = (post: ExecArea | 'ceo', personId: Id, sinceDay: number, salaryM: number): ExecView | null => {
    const person = w.persons[personId];
    if (person === undefined) return null;
    return {
      person: personRef(w, personId),
      age: age(w, person),
      ability: abilityView(w, obs, personId, abilityFor(post)),
      sinceIso: isoFor(w, person, sinceDay),
      salaryM: seesPay ? salaryM : null,
      ...traitsKnown(w, obs, personId),
      // What who leads can tell of them decides it: nothing is said that the stars do not show.
      ...(post !== 'ceo' && obs === c.ceoId && mayTurn(w, personId) && !doesPoorly(w, c, personId, post) && { noCause: true as const }),
    };
  };
  const execs = Object.fromEntries(EXEC_AREAS.map((area) => {
    const exec = c.execs[area];
    return [area, exec === null ? null : execOf(area, exec.personId, exec.sinceDay, exec.salaryM)];
  })) as Record<ExecArea, ExecView | null>;
  const ceo = execOf('ceo', c.ceoId, c.ceoSinceDay, c.ceoPayM);
  const courseAsk = Object.fromEntries(COURSES.map((course) => {
    const block = courseBlock(w, c.id, obs, course);
    const ask: CourseAsk = block === null ? { available: true, reason: null } : { available: false, reason: block };
    return [course, ask];
  })) as Record<Course, CourseAsk>;

  const blocOf = (holderId: Id | null): Bloc =>
    holderId === null ? 'independent' : isFounder(w, c, holderId) ? 'founders' : 'investors';
  const isMine = (seat: Seat) => seat.personId === obs || seat.holderId === obs;
  const seatOf = (seat: Seat): SeatView => {
    const { personId, holderId } = seat;
    const person = w.persons[personId];
    const sitsForSomebody = holderId !== null && holderId !== personId;
    return {
      person: personRef(w, personId),
      kind: seat.kind,
      principal: sitsForSomebody ? { id: holderId, name: holderName(w, holderId) } : null,
      bloc: blocOf(holderId),
      isChair: c.board?.chairId === personId,
      isMe: personId === obs,
      mine: isMine(seat),
      sinceIso: person === undefined ? isoFromDay(seat.sinceDay) : isoFor(w, person, seat.sinceDay),
      ...traitsKnown(w, obs, personId),
    };
  };
  const { board } = c;
  return {
    course: c.course,
    courseSinceIso: isoFromDay(c.courseSinceDay),
    courseAsk,
    ceo: ceo === null ? null : { ...ceo, emptyPosts: EXEC_AREAS.filter((area) => c.execs[area] === null).length },
    execs,
    board: board === null ? null : {
      size: board.size,
      seats: board.seats.map(seatOf),
      blocs: boardBlocs(w, c),
      mine: board.seats.filter(isMine).length,
    },
    independentAsk: independentAskOf(w, obs, c),
    standing: standingOf(w, obs, c),
    successor: successorOf(w, obs, c),
  };
}

/** Whether the board, as it is, leaves room for the observer among those who sit by nobody's right; not whether they may propose it. */
function independentAskOf(w: World, obs: Id, c: Company): IndependentAsk | null {
  if (obs !== w.playerId) return null;
  const { board } = c;
  const no = (reason: NonNullable<IndependentAsk['reason']>): IndependentAsk => ({ available: false, reason });
  if (board === null) return no('noBoard');
  if (seatOf(c, obs) !== null) return no('seated');
  if (board.seats.some(({ holderId }) => holderId === obs)) return no('delegateSits');
  return board.seats.length < board.size ? { available: true, reason: null } : no('noFreeSeat');
}

function standingOf(w: World, obs: Id, c: Company): ChairStanding | null {
  const block = standingBlock(w, c, obs);
  if (block === undefined) return null;
  return block === null ? { available: true, reason: null } : { available: false, reason: block };
}

/** Whoever sits there in person may name who should lead the company, however little of it they hold. */
function successorOf(w: World, obs: Id, c: Company): SuccessorAsk | null {
  if (obs !== w.playerId || seatOf(c, obs) === null) return null;
  const reason = successorBlock(w, c.id, obs);
  if (reason === null) return { available: true, reason };
  return { available: false, reason: reason as Exclude<ProposalBlock, 'cashBelowReserve'> };
}

/** The name of whoever holds a right to a seat: a person, a fund or a company. */
function holderName(w: World, holderId: Id): string {
  return personName(w, holderId) ?? w.funds[holderId]?.name ?? w.companies[holderId]?.name ?? '';
}

export function realNameOf(w: World, { id, familyId }: Pick<Person, 'id' | 'familyId'>): PersonView['realName'] {
  const { identities } = w;
  if (identities === undefined) return null;
  if (identities.personIds.includes(id)) return 'whole';
  return identities.familyIds.includes(familyId) ? 'surname' : null;
}

/**
 * What a person studied, which everybody knows. Null in a game begun before studies, for the
 * dead, and for whoever has the name of a real person: theirs are not the game's to invent.
 */
function schoolingOf(w: World, person: Pick<Person, 'id' | 'familyId' | 'deathDay'>): PersonView['schooling'] {
  const origin = originOf(w, person.id);
  if (origin === null || person.deathDay !== null || realNameOf(w, person) === 'whole' || isBroughtUp(w, person.id)) return null;
  const { level, field } = origin;
  return { level, field };
}

/**
 * The day before which nothing is told of somebody who has the name of a real person: what they had done until the game began is not
 * the game's to invent. Null for everybody else.
 */
export const beganFor = (w: World, person: Pick<Person, 'id' | 'familyId'>): Day | null => (realNameOf(w, person) === 'whole' ? w.startDay : null);

/** A date of theirs, if it may be told (see `beganFor`). */
function isoFor(w: World, person: Pick<Person, 'id' | 'familyId'>, day: Day): string | null {
  const began = beganFor(w, person);
  return began !== null && day < began ? null : isoFromDay(day);
}

/** Since when somebody has had a post: a Chair since their election, though the post remembers the day they sat down. */
export function heldSince(w: World, { personId, companyId, kind, sinceDay }: Role): Day {
  const board = w.companies[companyId]?.board ?? null;
  return kind === 'chair' && board?.chairId === personId ? board.chairSinceDay ?? sinceDay : sinceDay;
}

/**
 * What the card of a person (see views/person.ts) says of who they are, what they can do and their posts; alive or
 * remembered, or null for an id that is nobody's. Fame, posts and the
 * attention they take are the same for everybody; abilities are estimates as far as
 * the observer can tell, exact only for the player looking at themself.
 */
export function personFacts(w: World, obs: Id, personId: Id): Omit<PersonView, 'family' | 'owns' | 'wealth' | 'wealthOf' | 'life' | 'traits' | 'moreTraits' | 'origin' | 'opinion' | 'gestures' | 'moments'> | null {
  const person = whoIs(w, personId);
  if (person === null) return null;
  const past = w.persons[personId] === undefined ? w.past[personId]! : null;
  const alive = person.deathDay === null;
  const began = beganFor(w, person);
  return {
    id: personId,
    name: `${person.firstName} ${person.lastName}`,
    age: age(w, person),
    bornIso: isoFor(w, person, person.birthDay),
    alive,
    diedIso: person.deathDay === null ? null : isoFromDay(person.deathDay),
    isPlayer: personId === w.playerId,
    realName: realNameOf(w, person),
    toldFrom: began === null ? null : ymd(began).y,
    // Nobody has heard of who is not of age.
    fameStars: fameStars(isMinor(w, personId) ? 0 : past?.fame ?? fameOf(w, personId)),
    abilities: alive && canBeTold(w, obs, personId) ? ABILITIES.map((ability) => abilityView(w, obs, personId, ability)) : [],
    schooling: schoolingOf(w, person),
    wealthAtDeath: past === null || past.wealth === null ? null : { ...past.wealth, exact: false },
    attention: attentionOf(w, personId),
    attentionLimit: w.pack.params.team.attentionLimit,
    roles: rolesOf(w, personId).flatMap((role) => {
      const { companyId, kind, area } = role;
      const company = w.companies[companyId];
      return company === undefined ? [] : [{ companyId, companyName: company.name, kind, area, sinceIso: isoFor(w, person, heldSince(w, role)) }];
    }),
    pastRoles: mostImportant(eachOnce(past?.posts ?? w.careers[personId] ?? []))
      .filter(({ to }) => began === null || to >= began)
      .sort((a, b) => b.to - a.to || b.from - a.from || a.companyId - b.companyId)
      .map(({ companyId, companyName, kind, area, from, to, chairSince }) => ({
        companyId: w.companies[companyId] === undefined && w.tombstones[companyId] === undefined ? null : companyId,
        companyName, kind, area,
        // Of a Chair the post begins when they took their seat; the day of their election may not have been written down.
        fromIso: kind !== 'chair' ? isoFor(w, person, from) : chairSince === undefined ? null : isoFor(w, person, chairSince), toIso: isoFromDay(to),
      })),
  };
}

/** The post somebody is known for: the first in which they work for a company, or else their first seat; null without any. */
export function mainPostOf(w: World, id: Id): FameRow['post'] {
  const roles = rolesOf(w, id).filter(({ companyId }) => w.companies[companyId] !== undefined);
  const post = roles.find(({ kind }) => OPERATIVE.includes(kind)) ?? roles[0];
  return post === undefined ? null : { kind: post.kind, companyId: post.companyId, companyName: w.companies[post.companyId]!.name };
}

/**
 * The living who are of age by fame, most famous first. By the stars everybody sees, and by ascending
 * id among those with as many: an order by the figure behind the stars would tell more
 * than the stars do. The same for every observer but for `me`, the player's own row.
 */
export function fameRankingView(w: World, obs: Id, n: number): FameRankingView {
  const all = Object.values(w.persons)
    .filter((p) => p.deathDay === null && !isMinor(w, p.id))
    .map((p) => ({ id: p.id, stars: fameStars(p.repIndustry) }))
    .sort((a, b) => b.stars - a.stars || a.id - b.id);
  const rowAt = (i: number): FameRow => {
    const { id, stars } = all[i]!;
    return {
      rank: i + 1,
      id,
      name: personName(w, id)!,
      fameStars: stars,
      post: mainPostOf(w, id),
      isPlayer: id === w.playerId,
    };
  };
  const mine = obs === w.playerId ? all.findIndex(({ id }) => id === obs) : -1;
  const shown = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  return {
    rows: all.slice(0, shown).map((_, i) => rowAt(i)),
    me: mine < 0 ? null : rowAt(mine),
    total: all.length,
  };
}

const isCount = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x);

/**
 * The board of the company as it is, and as it would be if the observer made that
 * deal; null if there is no such company, or the deal makes no sense (a round that is
 * not open or not its own, figures that are not whole numbers). For a round the seat
 * it offers is taken as won whenever it is asked for and the shares bought are enough
 * of the issue, as if nobody else subscribed: what others have committed is never read.
 * That the board is voting now, and what goes at once for that, is told only to who
 * sits on it (`BoardPreviewView`).
 */
export function boardPreviewView(
  w: World, obs: Id, companyId: Id, change: BoardPreviewChange,
): BoardPreviewView | null {
  const c = w.companies[companyId];
  if (c === undefined || change === null || typeof change !== 'object') return null;
  let deal: BoardChange;
  if (change.viaRoundId !== null && change.viaRoundId !== undefined) {
    const round = w.rounds[change.viaRoundId];
    if (round === undefined || round.companyId !== companyId || round.status !== 'open') return null;
    if (!isCount(change.amount) || change.amount < 0) return null;
    const issued = Math.floor(round.targetAmount / round.pricePerShare);
    const shares = Math.min(issued, Math.floor(change.amount / round.pricePerShare));
    const enough = shares > 0 && shares >= Math.ceil(w.pack.params.team.board.seatRoundMinPart * issued);
    deal = { holderId: obs, sharesDelta: shares, issued, investorSeat: change.wantsSeat === true && round.seatOffered && enough };
  } else {
    if (!isCount(change.sharesDelta)) return null;
    const { otherId = null } = change;
    if (otherId !== null && !isCount(otherId)) return null;
    // Shares that exist come from somebody who has them: nobody buys more than the seller holds, or from nobody.
    const { sharesDelta } = change;
    if (sharesDelta > 0 && (otherId === null || otherId === obs || (c.shares[otherId] ?? 0) < sharesDelta)) return null;
    if (sharesDelta < 0 && (c.shares[obs] ?? 0) < -sharesDelta) return null;
    deal = { holderId: obs, sharesDelta, issued: 0, investorSeat: false, otherId };
  }
  const { sits, ...preview } = previewBoard(w, c, deal);
  const limits = sits && !holdsPost(w, obs, c.id) ? limitsOfPost(c) : null;
  if (seatOf(c, obs) !== null) return { ...preview, limits };
  // Whoever does not sit there, even if somebody does for them, is answered as if the board were not voting, whether it is or not.
  const { before, after } = preview;
  return { before, after, changed: JSON.stringify(before) !== JSON.stringify(after), afterVote: null, atOnce: null, limits };
}
