/**
 * Whom the player may have for a post among everybody, and not only among the month's few (`candidatesFor`, `leadersFor`): whether they would come, what they ask, and what they
 * would leave. One rule for a company to be founded, for one there is and for its executives. All of it is told beforehand, and says nothing that the player may not know: of the pay
 * in a company they have no part in only what such a post usually pays; of what somebody thinks of them only what they can tell; of another company only what everybody sees.
 *
 * The companies of the world go on looking for people as they did: nobody asks here but the player, and nothing takes a number from the generator of the world.
 */
import { blocOf } from './blocs';
import { leaveSeat, syncBoard } from './board';
import { likingSeen, note, opinionAsOf, seenOpinion, tieWith } from './bonds';
import { ymd } from './calendar';
import { isFounder } from './captable';
import type { SearchParams } from './datapack';
import { fameOf, fameStars, leadFame } from './fame';
import { foundedOf, mostAsked, trimPool } from './founded';
import { askedToLead } from './founding';
import { runwayMonths } from './financials';
import { isHolding } from './holdings';
import { handOver } from './jobs';
import { isMinor, relationOf } from './kin';
import { accessOf } from './knowledge';
import { SEARCH_OF_BEFORE } from './migrations/search';
import { EXEC_AREAS, salaryFor } from './pay';
import { age } from './people';
import { isUnwanted, roadToLead } from './placing';
import { giveAway, mayHandOver } from './playerBooks';
import { openProposal } from './proposals';
import { hash01 } from './rng';
import { attentionCost, attentionOf, rolesOf, weighsOn } from './roles';
import { APPEAL_RUNWAY_YEARS, appeal, appointCeo, candidatesFor, standingFor, vacate, withinReach, wouldJoin, wouldLead } from './team';
import { foretelling } from './traits';
import type { Cents, CommandResult, Company, ExecArea, Id, Motion, Role, WhyNot, World } from './types';

/** Keeps what is drawn here apart from the other draws about the same person. */
const SOUGHT_DRAW = 71;
/** What somebody asks to leave a post is in steps of as much as what they ask to lead a new company. */
const PAY_STEP = 50_00;

/** The numbers of the search; those of a game begun before there was one are not in its pack, and are read from a copy that never changes. */
export const searchRules = (w: World): SearchParams => w.pack.params.search ?? SEARCH_OF_BEFORE;

/** What there is to say of a post, whoever it is for. */
export interface Place {
  post: ExecArea | 'ceo';
  /** Null for a company still to be founded. */
  c: Company | null;
  /** Tells it from the others, in what is drawn of who would come. */
  key: number;
  /** As good as somebody may be and still come, 0..1; how attractive the company is; and the attention that the post takes. */
  reach: number;
  /** As good at leading as somebody may be and still come to lead it: for the lead the same. */
  leadReach: number;
  appeal: number;
  load: number;
  /** Whether that person would come as this month's few do, by the rule of every company; `ability`: by how much they are held to be better than those who come, at the post or, of an executive, at leading (`Case`). */
  comesAnyway(personId: Id, ability: number): boolean;
  /** How much the company has all still to be made, 0..1 (`SearchParams.young`): 1 for one to be founded, and 0 for any post that is not the lead when it comes to what they ask. */
  young: number;
  /** Where who leads has a part of the company: the month's few, who look for such a post themself; whoever is sought by name knows that they are wanted (`shareAsked`). */
  few?: ReadonlySet<Id>;
  /** What they would ask if they had no post to leave. */
  usual(personId: Id): { payM: Cents; sharesPermille: number };
}

/** What makes a company attractive beside its stage and its money: the fame of who leads it, and the shares its founder keeps for who comes. */
function appealBeyond(w: World, c: Company): number {
  const { appeal: { byStage, perRunwayYear } } = w.pack.params.team;
  return Math.max(0, appeal(w, c) - byStage[c.stage] - perRunwayYear * Math.min(APPEAL_RUNWAY_YEARS, runwayMonths(w, c) / 12));
}

/**
 * The head of a company there is, or one of its executives. Where all is still to be made, whoever is to lead it does not come for the fame of who leaves its lead, nor for what is kept
 * for its executives: as if it were founded today.
 */
export function placeIn(w: World, c: Company, post: ExecArea | 'ceo'): Place {
  const young = searchRules(w).young[c.stage];
  const withLead = appealBeyond(w, c), whole = appeal(w, c), toLead = whole - young * withLead, slack = withinReach(w, c) - whole;
  const [attraction, leadReach] = [post === 'ceo' ? toLead : whole, toLead + slack];
  // Who is to lead one that is still small asks what they would to lead it had it been founded today: nobody gets round it by founding it alone and putting them there after.
  const asksPart = post === 'ceo' && young > 0;
  const own = EXEC_AREAS.map((area) => c.execs[area]?.personId);
  const few = new Set(candidatesFor(w, c, post, w.playerId!).filter((id) => !own.includes(id)));
  const rises = (id: Id) => post === 'ceo' && own.includes(id);
  const would = (id: Id) => (post === 'ceo' ? wouldLead(w, c, id) : wouldJoin(w, c, post, id, whole + slack));
  const role = (personId: Id) => ({ personId, companyId: c.id, kind: post === 'ceo' ? 'ceo' as const : 'cLevel' as const });
  return {
    post, c, key: c.id, reach: attraction + slack, leadReach, appeal: attraction, load: attentionCost(w, role(0)), young, ...(asksPart && { few }),
    comesAnyway: (id, ability) => would(id) && (few.has(id) || rises(id) || ability <= w.pack.params.bonds.moves.reach * likingSeen(w, id)),
    usual: (id) => {
      const payM = salaryFor(w, c, id, post);
      if (!asksPart || isRelative(w, id)) return { payM, sharesPermille: 0 };
      const asked = askedToLead(w, w.playerId!, id);
      return { payM: Math.max(payM, asked.payM), sharesPermille: Math.round(young * asked.sharesPermille) };
    },
  };
}

/** What would have them come, each by itself: that they were a friend, or that the player had so many stars of fame. */
export interface Unless { friend?: true; fameStars?: number }

export type Answer = { payM: Cents; sharesPermille: number } & (
  /** `leaves`: the post they work in now, elsewhere or in the company itself; `seats`: those on boards that they would give up, for want of time. */
  | { comes: true; leaves: Role | null; seats: Role[] }
  | { comes: false; why: WhyNot; unless: Unless }
);

/** The posts somebody works in: to lead a holding takes nobody away from their work, and they go on doing it. */
const workOf = (w: World, personId: Id): Role[] =>
  rolesOf(w, personId).filter(({ kind, companyId }) => (kind === 'ceo' || kind === 'cLevel') && !isHolding(w.companies[companyId]!));

/** Whether a company is of who works there: they founded it, or nobody decides on more of it. */
function isTheirs(w: World, c: Company, { personId, sinceDay }: Role): boolean {
  if (isFounder(w, c, personId) || (c.ceoId === personId && sinceDay <= c.foundedDay)) return true;
  const by = blocOf(w, c), own = by[personId] ?? 0;
  return own > 0 && Object.keys(by).every((id) => w.persons[Number(id)] === undefined || by[Number(id)]! <= own);
}

/** The seats on boards they would have to give up to have so much attention free once out of those posts, the newest first; null if not even all of them would do. */
function seatsToLeave(w: World, personId: Id, leaving: readonly Role[], load: number): Role[] | null {
  const { attention, attentionLimit } = w.pack.params.team;
  let points = attentionOf(w, personId) + load;
  const seats: { role: Role; cost: number }[] = [];
  for (const role of rolesOf(w, personId)) {
    if (leaving.includes(role)) points -= attentionCost(w, role);
    else if (role.kind === 'director' || role.kind === 'chair') {
      // A plain seat where they lead costs nothing until they lead it no more.
      const cost = weighsOn(w, personId, attention[role.kind]), today = attentionCost(w, role);
      const isFreed = today < cost && leaving.some(({ companyId, kind }) => kind === 'ceo' && companyId === role.companyId);
      if (isFreed) points += cost - today;
      if (isFreed || today > 0) seats.push({ role, cost: isFreed ? cost : today });
    }
  }
  seats.sort((a, b) => b.role.sinceDay - a.role.sinceDay || b.role.companyId - a.role.companyId);
  const given: Role[] = [];
  for (const { role, cost } of seats) {
    if (points <= attentionLimit) break;
    given.push(role);
    points -= cost;
  }
  return points <= attentionLimit ? given : null;
}

/** How attractive a company is to who sees it from outside: of its cash nobody is told. */
function appealSeen(w: World, c: Company): number {
  const { byStage, perRunwayYear, perFame } = w.pack.params.team.appeal;
  return Math.min(1, byStage[c.stage] + perRunwayYear * APPEAL_RUNWAY_YEARS + perFame * Math.max(0, leadFame(w, c) - w.pack.params.fame.centre));
}

/** The relatives of the player are what they are to them, whatever they think. */
const isRelative = (w: World, personId: Id): boolean => {
  const relation = relationOf(w, w.playerId!, personId);
  return relation !== null && relation !== 'former';
};

/** What they think of the player, -1..1, as far as the player can tell: as the month began, or worse if something has happened since. 0 for a stranger. */
function esteemOf(w: World, personId: Id): number {
  const today = seenOpinion(w, personId)?.value;
  if (today === undefined) return 0;
  const first = w.day - ymd(w.day).d + 1;
  // Whoever they have met since, or have known from birth, has thought nothing of them before.
  if ((w.player!.met[personId] ?? first) >= first) return today / 100;
  return Math.min(today, foretelling(w.playerId!, () => opinionAsOf(w, personId, first))) / 100;
}

/** How much further than this month's few somebody comes from, who thinks so of the player, is a friend or not, and is so many stars less famous. */
function furtherBy(w: World, { young }: Place, esteem: number, isFriend: boolean, starsAbove: number): number {
  const { reach, fameForYoung } = searchRules(w);
  return reach.opinion * Math.max(0, esteem) + (isFriend ? reach.friend : 0) + (1 - (1 - fameForYoung) * young) * reach.fame * Math.min(reach.fameStarsMost, Math.max(0, starsAbove));
}

/** What would have somebody come who is so far, each by itself; nothing if neither would. */
function whatWouldDo(w: World, place: Place, personId: Id, gap: number, esteem: number, isFriend: boolean): Unless {
  const theirs = fameStars(fameOf(w, personId)), mine = fameStars(fameOf(w, w.playerId));
  const asFriend = Math.max(esteem, w.pack.params.bonds.ties.friendFrom / 100);
  const unless: Unless = {};
  if (!isFriend && furtherBy(w, place, asFriend, true, mine - theirs) >= gap) unless.friend = true;
  for (let stars = mine + 0.5; stars <= 5; stars += 0.5) {
    if (furtherBy(w, place, esteem, isFriend, stars - theirs) < gap) continue;
    unless.fameStars = stars;
    break;
  }
  return unless;
}

const upToStep = (amount: Cents): Cents => Math.ceil(amount / PAY_STEP) * PAY_STEP;

/** What the post they would leave pays, as far as the player can tell: what it pays indeed where they may read it, what such a post usually pays elsewhere. */
function paidNow(w: World, { personId, companyId, kind, area }: Role): Cents {
  const c = w.companies[companyId]!;
  if (accessOf(w, w.playerId!, c) === 'outsider') return salaryFor(w, c, personId, kind === 'ceo' ? 'ceo' : area!);
  return kind === 'ceo' ? c.ceoPayM : c.execs[area!]!.salaryM;
}

/** By how much the company they work in looks better than that of the post, a little less if they would rise to lead one, more if they would lead no more; -1 for who has no work to leave. */
function companyGap(w: World, { c, post, appeal: attraction }: Place, work: readonly Role[]): number {
  const { stepUp, stepDown } = searchRules(w).reach;
  let most = -1;
  for (const { companyId, kind } of work) {
    if (companyId === c?.id) continue;
    const step = kind === 'ceo' && post !== 'ceo' ? stepDown : kind !== 'ceo' && post === 'ceo' ? -stepUp : 0;
    most = Math.max(most, appealSeen(w, w.companies[companyId]!) + step - attraction);
  }
  return most;
}

/** The part of a new or a small company, in thousandths, that somebody asks who is sought by name: more the further they come from, and a friend less; a relative and the month's few what is usual. */
function shareAsked(w: World, { young }: Place, usual: number, far: number, esteem: number): number {
  const { least, perReach, most, friendly } = searchRules(w).shares;
  return Math.min(most, usual + Math.round(young * (least + perReach * Math.max(0, far)) * (1 - friendly * Math.max(0, esteem))));
}

/** Whether somebody may be thought of for a post at all: alive, of age, and not who is played. */
export const isSomebody = (w: World, personId: Id): boolean =>
  w.persons[personId]?.deathDay === null && personId !== w.playerId && !isMinor(w, personId);

/** What decides of somebody, worked out once: thousands are asked about for a page. `gaps`: how far they stand, by how good they are held to be against who comes to the company, and by the company they are in. */
interface Case { personId: Id; work: Role[]; esteem: number; gaps: { ability: number; company: number }; relative: boolean }
/** Whether they come; `anyway`: as this month's few would, or rising in the company itself, on the usual terms. */
type Verdict = { comes: true; anyway: boolean; leaves: Role | null; seats: Role[] } | { comes: false; why: WhyNot; unless: Unless };

function caseOf(w: World, place: Place, personId: Id): Case {
  const work = workOf(w, personId), relative = isRelative(w, personId);
  const good = standingFor(w, personId, place.post);
  // An executive may rise to lead the company, on the usual terms: whoever is too good to lead it does not come as one either.
  const best = place.post === 'ceo' || relative ? good : Math.max(good, standingFor(w, personId, 'ceo') - place.leadReach + place.reach);
  return { personId, work, esteem: esteemOf(w, personId), gaps: { ability: best - place.reach, company: companyGap(w, place, work) }, relative };
}

/** The shares of the company there is that make that part of it. */
const partOf = (c: Company, permille: number): number => Math.floor((permille * c.sharesOutstanding) / 1000);

/** Whether what they ask of the company is more than the player has to give: nobody else gives anything. */
function lacksPart(w: World, place: Place, one: Case, isRising: boolean): boolean {
  if (place.c === null || place.few === undefined) return false;
  return partOf(place.c, termsOf(w, place, one, isRising).sharesPermille) > mayHandOver(w, place.c);
}

function verdictOf(w: World, place: Place, one: Case): Verdict {
  const { personId, work, esteem, gaps, relative } = one;
  const { c } = place;
  const rules = searchRules(w);
  const no = (why: WhyNot, unless: Unless = {}): Verdict => ({ comes: false, why, unless });
  // Of the player's children alone: the month's few are never asked among them.
  if (w.persons[personId]!.upbringing !== undefined) return no('stillStudies');
  if (place.comesAnyway(personId, gaps.ability)) return lacksPart(w, place, one, true) ? no('wantsPart') : { comes: true, anyway: true, leaves: work[0] ?? null, seats: [] };
  if (c !== null && work.some(({ companyId }) => companyId === c.id)) return no('alreadyThere');
  if (age(w, w.persons[personId]!) >= w.pack.params.team.retireAge) return no('tooOld');
  const tie = tieWith(w, personId)?.tie;
  if (tie === 'rival') return no('rival');
  if (work.some((role) => isTheirs(w, w.companies[role.companyId]!, role))) return no('ownCompany');
  const seats = seatsToLeave(w, personId, work, place.load);
  if (seats === null) return no('noTime');

  const isFriend = tie === 'friend' || relative;
  const { y, m } = ymd(w.day);
  const mood = rules.reach.mood * hash01(w.seed, SOUGHT_DRAW, place.key, 12 * y + m, personId);
  const further = furtherBy(w, place, esteem, isFriend, fameStars(fameOf(w, w.playerId)) - fameStars(fameOf(w, personId)));
  const tooGoodBy = gaps.ability - mood, betterBy = gaps.company - mood;
  // Of the relatives it is as it is where they are put to work (placing.ts): no company is better for being of the family.
  if (relative ? tooGoodBy > w.pack.params.bonds.moves.reach * Math.max(0, esteem) : tooGoodBy > further) {
    return no('tooGood', relative ? {} : whatWouldDo(w, place, personId, tooGoodBy, esteem, isFriend));
  }
  if (betterBy > further) return no('betterPlace', whatWouldDo(w, place, personId, betterBy, esteem, isFriend));
  if (lacksPart(w, place, one, false)) return no('wantsPart');
  return { comes: true, anyway: false, leaves: work[0] ?? null, seats };
}

/** What they ask: nobody less than they have now, and who thinks well of the player not much more. */
function termsOf(w: World, place: Place, { personId, work, esteem, gaps, relative }: Case, isRising: boolean): { payM: Cents; sharesPermille: number } {
  const usual = place.usual(personId);
  const [least, most] = searchRules(w).over;
  const paid = isRising ? 0 : work.reduce((sum, role) => sum + paidNow(w, role), 0);
  const isWanted = place.few !== undefined && !relative && !place.few.has(personId);
  return {
    payM: paid === 0 ? usual.payM : Math.min(mostAsked(w), Math.max(usual.payM, upToStep(paid * (1 + most - (most - least) * Math.max(0, esteem))))),
    sharesPermille: isWanted ? shareAsked(w, place, usual.sharesPermille, Math.max(gaps.ability, gaps.company), esteem) : usual.sharesPermille,
  };
}

/**
 * Whether that person would come to the post, what they ask for it, and what they would leave; or why they would not, and what would change their mind. The same all month, as long
 * as nothing happens to them, to the company or between them and the player. Only of somebody (`isSomebody`), and for a player who is there.
 */
export function answerOf(w: World, place: Place, personId: Id): Answer {
  const one = caseOf(w, place, personId), verdict = verdictOf(w, place, one);
  if (!verdict.comes) return { ...termsOf(w, place, one, false), ...verdict };
  const { anyway, ...yes } = verdict;
  return { ...termsOf(w, place, one, anyway), ...yes };
}

/** The same, or null for who would not come: of them nothing else is worked out. */
export function answerIfComing(w: World, place: Place, personId: Id): Answer | null {
  // Most have better places, and a stranger is not brought closer by anything but fame: seen at once, before all the rest.
  if (w.player!.met[personId] === undefined && !isRelative(w, personId)) {
    const further = furtherBy(w, place, 0, false, fameStars(fameOf(w, w.playerId)) - fameStars(fameOf(w, personId)));
    if (companyGap(w, place, workOf(w, personId)) > further + searchRules(w).reach.mood) return null;
  }
  const one = caseOf(w, place, personId), verdict = verdictOf(w, place, one);
  if (!verdict.comes) return null;
  const { anyway, ...yes } = verdict;
  return { ...termsOf(w, place, one, anyway), ...yes };
}

/** Why that person may not be taken for the post on those terms today; null if they may. */
export function soughtProblem(w: World, place: Place, personId: Id, payM: Cents, sharesPermille = 0): 'candidateGone' | 'termsChanged' | null {
  if (!isSomebody(w, personId)) return 'candidateGone';
  const answer = answerOf(w, place, personId);
  if (!answer.comes) return 'candidateGone';
  return answer.payM === payM && answer.sharesPermille === sharesPermille ? null : 'termsChanged';
}

/**
 * Somebody who has said yes leaves, the same day, the post they work in, and the seats for which they would have no time: their company finds somebody else by its own rules, and
 * the news says no more than that they have gone to another. What they rise from in the company itself is seen to by whoever appoints them. Gives what is to be done once they have
 * the new post: only then those boards take somebody else, for whoever sits there by right would be sent back to the seat as long as they had time for it.
 */
export function leaveFor(w: World, personId: Id, place: Pick<Place, 'c' | 'load'>): () => void {
  for (const { companyId, kind, area } of workOf(w, personId)) {
    const from = w.companies[companyId]!;
    if (companyId === place.c?.id) continue;
    if (kind === 'ceo') appointCeo(w, from, null, 'poached');
    else vacate(w, from, area!, 'poached');
  }
  const left = (seatsToLeave(w, personId, workOf(w, personId), place.load) ?? []).map(({ companyId }) => w.companies[companyId]!);
  for (const c of left) leaveSeat(w, c, personId);
  return () => left.forEach((c) => syncBoard(w, c));
}

/** What was agreed with somebody who has come to lead the company is kept, if it is more than the post pays; and they have the part of it they asked for, out of the player's. */
function settleIn(w: World, c: Company, payM: Cents, sharesPermille: number): void {
  const personId = c.ceoId, shares = Math.min(partOf(c, sharesPermille), mayHandOver(w, c));
  if (personId === w.playerId) return;
  if (payM > salaryFor(w, c, personId, 'ceo')) [c.ceoPayM, c.ceoAsked] = [payM, payM];
  if (shares <= 0) return;
  const founded = foundedOf(w, c.id);
  if (founded !== null && w.day === c.foundedDay) {
    // The day after, as whoever was to lead it from the first moment: today they would count as one of its founders.
    founded.lead = { personId, payM, sharesDue: shares };
    trimPool(w, c.id, c.shares[w.playerId!] ?? 0);
    return;
  }
  giveAway(w, c.id, personId, shares);
  syncBoard(w, c);
}

/** To be told when the player has put somebody to a post: a child of theirs who wanted another life keeps it in mind. */
export function noteWish(w: World, personId: Id): void {
  if (isUnwanted(w, personId)) note(w, personId, w.playerId!, 'wishDenied');
}

/** The player asks for somebody they have found to lead a company there is: at once where there is nobody to ask, by a vote where there is. */
export function proposeSought(w: World, playerId: Id, companyId: Id, personId: Id, payM: Cents, sharesPermille: number): CommandResult {
  const c = w.companies[companyId];
  if (c === undefined) return { ok: false, error: 'notFound' };
  const road = isHolding(c) || personId === playerId ? null : roadToLead(w, c);
  if (road === null) return { ok: false, error: 'notAllowed' };
  const problem = soughtProblem(w, placeIn(w, c, 'ceo'), personId, payM, sharesPermille);
  if (problem !== null) return { ok: false, error: problem };
  if (road === 'vote') openProposal(w, companyId, playerId, 'replaceCeo', { successorId: personId, payM, ...(sharesPermille > 0 && { sharesPermille }) });
  else {
    const settle = leaveFor(w, personId, placeIn(w, c, 'ceo'));
    handOver(w, playerId, c, personId);
    settle();
    settleIn(w, c, payM, sharesPermille);
  }
  noteWish(w, personId);
  return { ok: true };
}

/** Whether whoever was voted for, found among everybody, would still come: they have given their word on what they ask, but may have changed their life since. */
export function stillComes(w: World, c: Company, m: Motion): boolean {
  const { successorId, payM } = m.payload;
  return payM !== undefined && successorId !== undefined && !isHolding(c) && isSomebody(w, successorId) && answerOf(w, placeIn(w, c, 'ceo'), successorId).comes;
}

/** Carries out what was voted: they leave what they have, `appoint` puts them at the head of the company, and they are paid what was agreed. */
export function bringSought(w: World, c: Company, m: Motion, appoint: () => void): void {
  const { successorId, payM } = m.payload;
  const settle = payM === undefined ? null : leaveFor(w, successorId!, placeIn(w, c, 'ceo'));
  appoint();
  settle?.();
  if (payM !== undefined) settleIn(w, c, payM, m.payload.sharesPermille ?? 0);
}
