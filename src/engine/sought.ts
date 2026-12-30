/**
 * Whom the player may have for a post among everybody, and not only among the month's few (`candidatesFor`, `leadersFor`): whether they would come, what they ask, and what they
 * would leave. One rule for a company to be founded, for one there is and for its executives. All of it is told beforehand, and says nothing that the player may not know: of the pay
 * in a company they have no part in only what such a post usually pays; of what somebody thinks of them only what they can tell; of another company only what everybody sees.
 *
 * The companies of the world go on looking for people as they did: nobody asks here but the player, and nothing takes a number from the generator of the world.
 */
import { agreedWith, areTalksShut, signTalks, talksOf } from './bargain';
import type { Matter } from './bargain';
import { blocOf } from './blocs';
import { leaveSeat, syncBoard } from './board';
import { houseSeen, isPlayersTeam, isUnlike, likingSeen, note, opinionAsOf, seenOpinion, tieWith } from './bonds';
import { yearsBetween, ymd } from './calendar';
import { isFounder } from './captable';
import type { SearchParams } from './datapack';
import { faceMatter } from './faces';
import { fameOf, fameStars, leadFame } from './fame';
import { foundedOf, mostAsked, trimPool } from './founded';
import { askedToLead, leadersFor, placeToFound } from './founding';
import { runwayMonths } from './financials';
import { isHolding } from './holdings';
import { isHiredByName } from './identities';
import { handOver } from './jobs';
import { isMinor, relationOf } from './kin';
import { accessOf } from './knowledge';
import { powerBlock } from './mandate';
import { SEARCH_OF_BEFORE } from './migrations/search';
import { EXEC_AREAS, salaryFor } from './pay';
import { age, personName } from './people';
import { isUnwanted, roadToLead } from './placing';
import { bringUp, throughWhole } from './reshape';
import { giveAway, mayHandOver } from './playerBooks';
import { openProposal } from './proposals';
import { hash01 } from './rng';
import { knownStars } from './publicLife';
import { attentionCost, attentionOf, rolesOf, seatOf, weighsOn } from './roles';
import { APPEAL_RUNWAY_YEARS, appeal, appointCeo, candidatesFor, standingFor, vacate, withinReach, wouldJoin, wouldLead } from './team';
import { foretelling } from './traits';
import type { AskTerms, Cents, CommandResult, Company, Exec, ExecArea, Id, Motion, News, Role, SoughtPost, WhyNot, World } from './types';

/** Keeps what is drawn here apart from the other draws about the same person. */
const SOUGHT_DRAW = 71;
/** What somebody asks to leave a post is in steps of as much as what they ask to lead a new company. */
const PAY_STEP = 50_00;

/** The numbers of the search; those of a game begun before there was one are not in its pack, and are read from a copy that never changes. */
export const searchRules = (w: World): SearchParams => w.pack.params.search ?? SEARCH_OF_BEFORE;

/** What there is to say of a post, whoever it is for. */
export interface Place {
  post: ExecArea | 'ceo';
  /** The same as the player asks for it. */
  asked: SoughtPost;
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
  /** The month's few, by the list there is of them: they come as they always have, whatever they think of the player. */
  monthly: ReadonlySet<Id>;
  /** Where who leads has a part of the company: the month's few, who look for such a post themself; whoever is sought by name knows that they are wanted (`shareAsked`). */
  few?: ReadonlySet<Id>;
  /** How many shares of the company the player has to give, worked out once (`mayGive`). */
  gives?: number;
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
  const would = (id: Id) => (post === 'ceo' ? wouldLead(w, c, id) : wouldJoin(w, c, post, id, whole + slack));
  const role = (personId: Id) => ({ personId, companyId: c.id, kind: post === 'ceo' ? 'ceo' as const : 'cLevel' as const });
  return {
    post, asked: post === 'ceo' ? { kind: 'ceo', companyId: c.id } : { kind: 'cLevel', companyId: c.id, area: post }, c, key: c.id, reach: attraction + slack, leadReach, appeal: attraction, load: attentionCost(w, role(0)), young, monthly: few, ...(asksPart && { few }),
    comesAnyway: (id, ability) => would(id) && (few.has(id) || ability <= w.pack.params.bonds.moves.reach * likingSeen(w, id)),
    usual: (id) => {
      const payM = salaryFor(w, c, id, post);
      if (!asksPart || isRelative(w, id)) return { payM, sharesPermille: 0 };
      const asked = askedToLead(w, w.playerId!, id);
      return { payM: Math.max(payM, asked.payM), sharesPermille: Math.round(young * asked.sharesPermille) };
    },
  };
}

/**
 * What would have them come, whatever else stands between today: each by itself, that they were a friend, or that the player had so many stars of fame; or, if neither alone would do, the two
 * together (`together`, those stars). Nothing if nothing of that would.
 */
export interface Unless { friend?: true; fameStars?: number; together?: number; /** For how the two are, as far as the player knows, time together seldom makes a friend of them (`isUnlike`). */ isRare?: true }

export type Answer = { payM: Cents; sharesPermille: number } & (
  /** `leaves`: the post they work in now, elsewhere or in the company itself; `seats`: those on boards that they would give up, for want of time. */
  | { comes: true; leaves: Role | null; seats: Role[] }
  | { comes: false; why: WhyNot; unless: Unless }
);

/** The posts somebody works in: to lead a holding takes nobody away from their work, and they go on doing it. */
const workOf = (w: World, personId: Id): Role[] =>
  rolesOf(w, personId).filter(({ kind, companyId }) => (kind === 'ceo' || kind === 'cLevel') && !isHolding(w.companies[companyId]!));

/** The part of the votes of the company that somebody decides, 0..1; nothing of what the world has given to a hired manager whose name is that of somebody real. */
function partHeld(w: World, c: Company, personId: Id): number {
  return c.sharesOutstanding === 0 || isHiredByName(w, c, personId) ? 0 : (blocOf(w, c)[personId] ?? 0) / c.sharesOutstanding;
}

/** Whether they never leave the company they work in, for it is theirs: they have more than half of the votes, or founded it not long ago. */
function isTheirs(w: World, c: Company, { personId, sinceDay }: Role): boolean {
  if (isHiredByName(w, c, personId)) return false;
  const isFounders = isFounder(w, c, personId) || (c.ceoId === personId && sinceDay <= c.foundedDay);
  return (isFounders && yearsBetween(c.foundedDay, w.day) < searchRules(w).theirs.founderYears) || partHeld(w, c, personId) > 0.5;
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
  // Most have no family that is told: seen at once, for thousands are asked about.
  const person = w.persons[personId];
  if (person !== undefined && person.kin === undefined && person.familyId !== w.persons[w.playerId!]?.familyId) return false;
  const relation = relationOf(w, w.playerId!, personId);
  return relation !== null && relation !== 'former';
};

/** What they think of the player, -1..1, as far as the player can tell: as the month began, or worse if something has happened since. 0 for a stranger. */
export function esteemOf(w: World, personId: Id): number {
  const today = seenOpinion(w, personId)?.value;
  if (today === undefined) return 0;
  const first = w.day - ymd(w.day).d + 1;
  // Whoever they have met since, or have known from birth, has thought nothing of them before.
  if ((w.player!.met[personId] ?? first) >= first) return today / 100;
  return Math.min(today, foretelling(w.playerId!, () => opinionAsOf(w, personId, first))) / 100;
}

/** How the player stands with somebody, as it is or as it might be: what they think of them (`esteemOf`), whether they are a friend, the stars of fame of the player, and what there is between their families (`houseSeen`): more than 0 of allies, less of who is at feud. */
interface Standing { esteem: number; isFriend: boolean; stars: number; house: number }

/** How much further than this month's few somebody comes from who stands so with the player: `ability`, being too good for the company; `company`, having a better place. */
function furtherBy(w: World, { young }: Place, personId: Id, { esteem, isFriend, stars, house }: Standing): { ability: number; company: number } {
  const { reach, fameForYoung } = searchRules(w);
  const above = stars - fameStars(fameOf(w, personId));
  // Of allies as much as in any hiring (`tiltOf`); of who is at feud nothing need be said, for they do not come.
  // Who is known by everybody is heard out a little more readily, as if they had so much more fame: the two together never do more than fame alone may.
  const known = knownStars(w), asFame = known === 0 ? 0 : (w.pack.params.publicLife.doors.hiring / reach.fame) * known;
  const ability = reach.opinion * esteem + w.pack.params.bonds.moves.reach * Math.max(0, house) + (isFriend ? reach.friend : 0) + (1 - (1 - fameForYoung) * young) * reach.fame * Math.min(reach.fameStarsMost, Math.max(0, above) + asFame);
  const { from, most, curve } = reach.star;
  return { ability, company: ability + most * Math.max(0, (stars - from) / (5 - from)) ** curve };
}

const upToStep = (amount: Cents): Cents => Math.ceil(amount / PAY_STEP) * PAY_STEP;

/** What the post they would leave pays, as far as the player can tell: what it pays indeed where they may read it, what such a post usually pays elsewhere. */
function paidNow(w: World, { personId, companyId, kind, area }: Role): Cents {
  const c = w.companies[companyId]!;
  if (accessOf(w, w.playerId!, c) === 'outsider') return salaryFor(w, c, personId, kind === 'ceo' ? 'ceo' : area!);
  return kind === 'ceo' ? c.ceoPayM : c.execs[area!]!.salaryM;
}

/** By how much the company they work in looks better than that of the post, a little less if they would rise to lead one, more if they would lead no more; -1 for who has no work to leave. */
function companyGap(w: World, { c, post, appeal: attraction }: Place, work: readonly Pick<Role, 'companyId' | 'kind'>[]): number {
  const { stepUp, stepDown } = searchRules(w).reach;
  let most = -1;
  for (const { companyId, kind } of work) {
    const from = w.companies[companyId];
    if (companyId === c?.id || from === undefined) continue;
    const step = kind === 'ceo' && post !== 'ceo' ? stepDown : kind !== 'ceo' && post === 'ceo' ? -stepUp : 0;
    most = Math.max(most, appealSeen(w, from) + step - attraction);
  }
  return most;
}

/** An executive of the company; undefined for whoever is none. */
const execOf = (c: Company, personId: Id): Exec | undefined => EXEC_AREAS.map((area) => c.execs[area]).find((exec) => exec?.personId === personId) ?? undefined;

/** The post that an executive of the company, sought by name, left to come there, if it is not long ago and of a company that everybody knows (`isNoted`, careers.ts): what they were worth outside. */
function leftFor(w: World, c: Company, personId: Id): Pick<Role, 'companyId' | 'kind'>[] {
  const came = execOf(c, personId);
  if (came?.sought !== true || yearsBetween(came.sinceDay, w.day) >= searchRules(w).shares.cameYears) return [];
  return (w.careers[personId] ?? []).filter(({ to, kind }) => to === came.sinceDay && (kind === 'ceo' || kind === 'cLevel'));
}

/** The part of a new or a small company, in thousandths, that somebody asks who is sought by name: more the further they come from, and a friend less; a relative and the month's few what is usual. */
function shareAsked(w: World, { young }: Place, usual: number, far: number, esteem: number): number {
  const { least, perReach, most, friendly } = searchRules(w).shares;
  return Math.min(most, usual + Math.round(young * (least + perReach * Math.max(0, far)) * (1 - friendly * Math.max(0, esteem))));
}

/** Whether somebody may be thought of for a post at all: alive, of age, and not who is played. */
export const isSomebody = (w: World, personId: Id): boolean =>
  w.persons[personId]?.deathDay === null && personId !== w.playerId && !isMinor(w, personId);

/**
 * What decides of somebody, worked out once: thousands are asked about for a page. `gaps`: how far they stand, by how good they are held to be against who comes to the company, and by the
 * company they are in, or came from; `rising`: they are an executive of the company and are asked to lead it.
 */
interface Case { personId: Id; work: Role[]; gaps: { ability: number; company: number }; relative: boolean; rising: boolean; stands: Standing }
type Verdict = { comes: true; leaves: Role | null; seats: Role[] } | { comes: false; why: WhyNot; unless: Unless };

function caseOf(w: World, place: Place, personId: Id): Case {
  const { c, post } = place;
  const work = workOf(w, personId), relative = isRelative(w, personId);
  const rising = c !== null && post === 'ceo' && EXEC_AREAS.some((area) => c.execs[area]?.personId === personId);
  const good = standingFor(w, personId, post);
  // An executive may rise to lead the company: whoever is too good to lead it does not come as one either.
  const best = post === 'ceo' || relative ? good : Math.max(good, standingFor(w, personId, 'ceo') - place.leadReach + place.reach);
  const esteem = esteemOf(w, personId);
  return {
    personId, work, relative, rising, gaps: { ability: best - place.reach, company: companyGap(w, place, rising ? leftFor(w, c, personId) : work) },
    stands: { esteem, isFriend: relative || tieWith(w, personId)?.tie === 'friend', stars: fameStars(fameOf(w, w.playerId)), house: relative ? 0 : houseSeen(w, personId, 100 * esteem) },
  };
}

/** How many shares of the company the player has to give: their own, but for those they may have to give back or have promised, and those of the holdings that are all theirs. */
const mayGive = (w: World, c: Company): number => mayHandOver(w, c) + throughWhole(w, w.playerId!, c.id).reduce((sum, { shares }) => sum + shares, 0);

/** The shares of the company there is that make that part of it. */
const partOf = (c: Company, permille: number): number => Math.floor((permille * c.sharesOutstanding) / 1000);

/** Whether what they ask of the company is more than the player has to give: nobody else gives anything. */
function lacksPart(w: World, place: Place, one: Case): boolean {
  if (place.c === null || place.few === undefined) return false;
  return partOf(place.c, termsOf(w, place, one).sharesPermille) > (place.gives ??= mayGive(w, place.c));
}

/** What still keeps somebody who could come, if they stand so with the player; null if nothing does. */
function whatKeeps(w: World, place: Place, one: Case, stands: Standing): 'tooGood' | 'betterPlace' | 'wantsPart' | null {
  const { personId, gaps, relative } = one;
  const { y, m } = ymd(w.day);
  const { mood } = searchRules(w).reach;
  const byChance = mood * hash01(w.seed, SOUGHT_DRAW, place.key, 12 * y + m, personId);
  const further = furtherBy(w, place, personId, stands);
  // Of the relatives it is as it is where they are put to work (placing.ts): no company is better for being of the family.
  const most = relative ? w.pack.params.bonds.moves.reach * Math.max(0, stands.esteem) : further.ability;
  if (gaps.ability - byChance > most) return 'tooGood';
  if (gaps.company - byChance > further.company) return 'betterPlace';
  return lacksPart(w, place, { ...one, stands }) ? 'wantsPart' : null;
}

/** The least that a friend may think of the player, -1..1 (`familiarOpinion`): in spite of how the two are, and where nothing much stands between them. */
const COLDEST_FRIEND = -0.15, COOLEST_FRIEND = -0.05;

/** What would have them come, with nothing left between: a friend is thought of as whoever has just become one. */
function whatWouldDo(w: World, place: Place, one: Case): Unless {
  const { stands, relative } = one;
  const asFriend = (least: number): Standing => ({ ...stands, isFriend: true, esteem: Math.max(stands.esteem, least) });
  const starsFor = (how: Standing): number | undefined => {
    for (let stars = stands.stars + 0.5; stars <= 5; stars += 0.5) if (whatKeeps(w, place, one, { ...how, stars }) === null) return stars;
    return undefined;
  };
  const fameStarsNeeded = starsFor(stands);
  const byFriendship = (how: Standing): Unless | null => {
    if (whatKeeps(w, place, one, how) === null) return { friend: true };
    const together = fameStarsNeeded === undefined ? starsFor(how) : undefined;
    return together === undefined ? null : { together };
  };
  let friendly = stands.isFriend || relative ? null : byFriendship(asFriend(COOLEST_FRIEND));
  // Whether the two would seldom be friends is asked only of whom it matters for: it takes longer to say than all the rest.
  if (friendly !== null && isUnlike(w, one.personId)) {
    friendly = byFriendship(asFriend(COLDEST_FRIEND));
    if (friendly !== null) friendly.isRare = true;
  }
  return { ...friendly, ...(fameStarsNeeded !== undefined && { fameStars: fameStarsNeeded }) };
}

/** `inShort`: without what would change their mind, which takes longer to say than all the rest. */
function verdictOf(w: World, place: Place, one: Case, inShort = false): Verdict {
  const { personId, work, stands } = one;
  const { c } = place;
  const no = (why: WhyNot, unless: Unless = {}): Verdict => ({ comes: false, why, unless });
  const would = (): Unless => (inShort ? {} : whatWouldDo(w, place, one));
  // Of the player's children alone: the month's few are never asked among them.
  if (w.persons[personId]!.upbringing !== undefined) return no('stillStudies');
  const isOld = age(w, w.persons[personId]!) >= w.pack.params.team.retireAge;
  if (one.rising) {
    // They work there already: whoever would have come to lead it does as well now, and leaves the seats they would have left.
    const seats = seatsToLeave(w, personId, work, loadOf(w, place, true));
    if (isOld || seats === null) return no(isOld ? 'tooOld' : 'noTime');
    return lacksPart(w, place, one) ? no('wantsPart', would()) : { comes: true, leaves: work[0] ?? null, seats };
  }
  const isMonthly = place.monthly.has(personId), dislikes = stands.esteem <= searchRules(w).dislike.never && !isMonthly, atFeud = stands.house < 0 && !isMonthly;
  if (!dislikes && !atFeud && place.comesAnyway(personId, one.gaps.ability)) {
    return lacksPart(w, place, one) ? no('wantsPart') : { comes: true, leaves: work[0] ?? null, seats: [] };
  }
  if (c !== null && work.some(({ companyId }) => companyId === c.id)) return no('alreadyThere');
  if (isOld) return no('tooOld');
  if (tieWith(w, personId)?.tie === 'rival') return no('rival');
  if (dislikes) return no('dislikes');
  if (work.some((role) => isTheirs(w, w.companies[role.companyId]!, role))) return no('ownCompany');
  if (atFeud) return no('feud');
  const seats = seatsToLeave(w, personId, work, place.load);
  if (seats === null) return no('noTime');
  const kept = whatKeeps(w, place, one, stands);
  return kept === null ? { comes: true, leaves: work[0] ?? null, seats } : no(kept, would());
}

/** The attention that the post takes; of an executive who rises to lead the company, also what it takes to cover the post they leave. */
const loadOf = (w: World, { load }: Pick<Place, 'load'>, isRising: boolean): number => load + (isRising ? w.pack.params.team.attentionPerVacantPost : 0);

/**
 * What they ask: nobody less than they have now, who thinks well of the player not much more, who does not a good deal more, and more also who leaves a company of which they have a large part.
 * An executive who rises asks no less than they are paid there. With whoever has bargained about it, what they have come to.
 */
function termsOf(w: World, place: Place, one: Case): AskTerms {
  const agreed = agreedWith(w, place.asked, one.personId);
  return agreed === null ? asksFor(w, place, one) : { ...agreed };
}
function asksFor(w: World, place: Place, { personId, work, gaps, relative, rising, stands: { esteem } }: Case): AskTerms {
  const usual = place.usual(personId);
  const { over: [least, most], dislike, theirs } = searchRules(w);
  const more = esteem < 0 ? most - dislike.over * esteem : most - (most - least) * esteem;
  const paid = rising && relative ? 0 : work.reduce((sum, role) => (
    sum + paidNow(w, role) * (rising ? 1 : 1 + more + theirs.over * partHeld(w, w.companies[role.companyId]!, personId))), 0);
  // An executive who came as one of the month's few asks what these ask; so does whoever was there before anybody could be sought.
  const isOneOfFew = place.few?.has(personId) === true || (rising && execOf(place.c!, personId)?.sought !== true);
  const isWanted = place.few !== undefined && !relative && !isOneOfFew;
  return {
    payM: paid === 0 ? usual.payM : Math.min(mostAsked(w), Math.max(usual.payM, upToStep(paid))),
    sharesPermille: isWanted ? shareAsked(w, place, usual.sharesPermille, Math.max(gaps.ability, gaps.company), esteem) : usual.sharesPermille,
  };
}

/**
 * Whether that person would come to the post, what they ask for it, and what they would leave; or why they would not, and what would change their mind. The same all month, as long
 * as nothing happens to them, to the company or between them and the player. Only of somebody (`isSomebody`), and for a player who is there.
 */
export function answerOf(w: World, place: Place, personId: Id): Answer {
  const one = caseOf(w, place, personId);
  if (areTalksShut(w, place.asked, personId)) return { ...termsOf(w, place, one), comes: false, why: 'noDeal', unless: {} };
  return { ...termsOf(w, place, one), ...verdictOf(w, place, one) };
}

/** The same without what would change their mind: for who is only counted, and put in order among the others. */
export function answerInShort(w: World, place: Place, personId: Id): Answer {
  const one = caseOf(w, place, personId);
  if (areTalksShut(w, place.asked, personId)) return { ...termsOf(w, place, one), comes: false, why: 'noDeal', unless: {} };
  return { ...termsOf(w, place, one), ...verdictOf(w, place, one, true) };
}

/** The same, or null for who would not come: of them nothing else is worked out. */
export function answerIfComing(w: World, place: Place, personId: Id): Answer | null {
  if (areTalksShut(w, place.asked, personId)) return null;
  // Most have better places, and a stranger is not brought closer by anything but fame: seen at once, before all the rest.
  if (w.player!.met[personId] === undefined && !isRelative(w, personId)) {
    const further = furtherBy(w, place, personId, { esteem: 0, isFriend: false, stars: fameStars(fameOf(w, w.playerId)), house: houseSeen(w, personId) });
    if (companyGap(w, place, workOf(w, personId)) > further.company + searchRules(w).reach.mood) return null;
  }
  const one = caseOf(w, place, personId), verdict = verdictOf(w, place, one);
  return verdict.comes ? { ...termsOf(w, place, one), ...verdict } : null;
}

/** The part of the company, 0..1, that the player has through holdings that are all theirs, and may give as if it were in their own hands. */
export const partThrough = (w: World, c: Company): number => throughWhole(w, w.playerId!, c.id).reduce((sum, { shares }) => sum + shares, 0) / c.sharesOutstanding;

/** Whether that is a small company that the player founded or leads: whoever is sought to lead it asks for a part of it. */
export const leadAsksPart = (w: World, c: Company): boolean =>
  w.playerId !== null && w.player?.gameOver === false && !isHolding(c) && isPlayersTeam(w, c) && searchRules(w).young[c.stage] > 0;

/**
 * Whether that is an executive of a small company that the player founded or leads who had been sought by name (`Exec.sought`) and, to lead it, asks for a part of it as they would from
 * outside: whatever the road they come by, and on those terms alone. Not who was hired as one of the month's few, nor a relative, nor in a company of the world's own.
 */
export function asksToRise(w: World, c: Company, personId: Id): boolean {
  return leadAsksPart(w, c) && execOf(c, personId)?.sought === true && !isRelative(w, personId);
}

/** The post, and how whoever is chosen comes to it; null where the player may choose nobody. */
export function soughtPlace(w: World, post: SoughtPost): { place: Place; road: 'atOnce' | 'vote' } | null {
  const me = w.playerId!;
  if (post.kind === 'founding') {
    const place = placeToFound(w, me, post.sectorId);
    return place === null ? null : { place, road: 'atOnce' };
  }
  const c = w.companies[post.companyId];
  if (c === undefined || isHolding(c)) return null;
  // Whose face a company may have is no post: see faces.ts.
  if (post.kind === 'face') return null;
  if (post.kind === 'cLevel') return c.ceoId === me && EXEC_AREAS.includes(post.area) && c.execs[post.area] === null ? { place: placeIn(w, c, post.area), road: 'atOnce' } : null;
  const road = post.kind === 'ceo' ? roadToLead(w, c) : null;
  return road === null ? null : { place: placeIn(w, c, 'ceo'), road };
}

/** What one of the month's few asks on the page that shows them; null for whoever is not one, or is not there to be chosen by the player. */
function askedAsFew(w: World, post: SoughtPost, road: 'atOnce' | 'vote', personId: Id): AskTerms | null {
  const me = w.playerId!;
  if (post.kind === 'founding') {
    const offer = leadersFor(w, me, post.sectorId).find((one) => one.personId === personId);
    return offer === undefined ? null : { payM: offer.payM, sharesPermille: offer.sharesPermille };
  }
  if (post.kind === 'face') return null;
  const c = w.companies[post.companyId]!, at = post.kind === 'ceo' ? 'ceo' : post.area;
  if (post.kind === 'ceo' && (road === 'atOnce' || seatOf(c, me) === null || asksToRise(w, c, personId))) return null;
  return candidatesFor(w, c, at, me).includes(personId) ? { payM: salaryFor(w, c, personId, at), sharesPermille: 0 } : null;
}

/** What there is to agree on with somebody the player would have for that post (bargain.ts); null if they would not come, or it is not the player's to give. A relative is somebody like any other. */
export function matterOf(w: World, post: SoughtPost, personId: Id): Matter | null {
  if (post.kind === 'face') return faceMatter(w, post, personId);
  const where = isSomebody(w, personId) ? soughtPlace(w, post) : null;
  if (where === null) return null;
  // Whom the company may not hire today is asked nothing: there would be no time to sign.
  if (post.kind === 'cLevel' && powerBlock(w, w.playerId!, post.companyId, 'hire', post.area) !== null) return null;
  const { place, road } = where, one = caseOf(w, place, personId), few = askedAsFew(w, post, road, personId);
  if (few === null && !verdictOf(w, place, one).comes) return null;
  const talks = talksOf(w, post, personId), first = talks?.first ?? few ?? asksFor(w, place, one);
  const ratio = (what: keyof AskTerms, terms: AskTerms) => (first[what] === 0 ? 1 : terms[what] / first[what]);
  return {
    kind: 'hire', post, otherId: personId, first, since: talks?.since ?? w.day,
    // Of the two, in proportion, each counts for as much.
    worth: (terms) => (first.sharesPermille === 0 ? ratio('payM', terms) : first.payM === 0 ? ratio('sharesPermille', terms) : (ratio('payM', terms) + ratio('sharesPermille', terms)) / 2),
    others: (Number(one.work.length > 0) + standingFor(w, personId, place.post)) / 2,
  };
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
 * the news says no more than who has left which post for which company. What they rise from in the company itself is seen to by whoever appoints them. Gives what is to be done once they have
 * the new post: only then those boards take somebody else, for whoever sits there by right would be sent back to the seat as long as they had time for it.
 */
export function leaveFor(w: World, personId: Id, place: Pick<Place, 'c' | 'load' | 'post'>): (to: Company) => void {
  const departures: News[] = [];
  for (const { companyId, kind, area } of workOf(w, personId)) {
    const from = w.companies[companyId]!;
    if (companyId === place.c?.id) continue;
    if (kind === 'ceo') appointCeo(w, from, null, 'poached');
    else vacate(w, from, area!, 'poached');
    const told = [...w.news].reverse().find((one) => one.companyId === companyId && one.data.how === 'poached' && (one.kind === 'ceoChanged' || one.kind === 'execLeft'));
    if (told?.day === w.day) departures.push(told);
  }
  const rest = workOf(w, personId);
  const left = (seatsToLeave(w, personId, rest, loadOf(w, place, place.post === 'ceo' && rest.some(({ companyId }) => companyId === place.c?.id))) ?? []).map(({ companyId }) => w.companies[companyId]!);
  for (const c of left) leaveSeat(w, c, personId);
  return (to) => {
    left.forEach((c) => syncBoard(w, c));
    // Who has left which company, and for which: only that, and to the player as something of theirs.
    for (const news of departures) {
      if (news.kind === 'ceoChanged') Object.assign(news.data, { leftId: personId, leftName: personName(w, personId)! });
      Object.assign(news.data, { toId: to.id, toName: to.name });
      if (!news.concernsPlayer) w.playerNewsCount += 1;
      news.concernsPlayer = true;
    }
  };
}

/** What was agreed with somebody who has come to lead the company is what they are paid, also where the post would usually pay less; and they have the part of it they asked for, out of the player's. */
function settleIn(w: World, c: Company, payM: Cents, sharesPermille: number): void {
  const personId = c.ceoId, part = partOf(c, sharesPermille);
  if (personId === w.playerId) return;
  if (payM > 0) [c.ceoPayM, c.ceoAsked] = [payM, payM];
  const missing = part - mayHandOver(w, c);
  if (missing > 0) bringUp(w, w.playerId!, c.id, missing);
  const shares = Math.min(part, mayHandOver(w, c));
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
  signTalks(w, { kind: 'ceo', companyId }, personId, companyId);
  if (road === 'vote') openProposal(w, companyId, playerId, 'replaceCeo', { successorId: personId, payM, ...(sharesPermille > 0 && { sharesPermille }) });
  else {
    const settle = leaveFor(w, personId, placeIn(w, c, 'ceo'));
    handOver(w, playerId, c, personId);
    settle(c);
    settleIn(w, c, payM, sharesPermille);
  }
  noteWish(w, personId);
  return { ok: true };
}

/**
 * Whether whoever was voted for, found among everybody, would still come: they have given their word on what they ask, but may have changed their life since. Whether the part they asked for is still there
 * is another matter (`partIsThere`).
 */
export function stillComes(w: World, c: Company, m: Motion): boolean {
  const { successorId, payM } = m.payload;
  if (payM === undefined || successorId === undefined || isHolding(c) || !isSomebody(w, successorId)) return false;
  // Whatever they have said since of another post there: they had given their word on this one.
  const place = placeIn(w, c, 'ceo'), verdict = verdictOf(w, place, caseOf(w, place, successorId));
  return verdict.comes || verdict.why === 'wantsPart';
}

/** Whether the part of the company that whoever was voted for has asked can be given whole today: they come for all of it, or not at all. */
export const partIsThere = (w: World, c: Company, { payload: { payM, sharesPermille = 0 } }: Motion): boolean =>
  payM === undefined || sharesPermille === 0 || (w.playerId !== null && partOf(c, sharesPermille) <= mayGive(w, c));

/** Carries out what was voted: they leave what they have, `appoint` puts them at the head of the company, and they are paid what was agreed. */
export function bringSought(w: World, c: Company, m: Motion, appoint: () => void): void {
  const { successorId, payM } = m.payload;
  const settle = payM === undefined ? null : leaveFor(w, successorId!, placeIn(w, c, 'ceo'));
  appoint();
  settle?.(c);
  if (payM !== undefined) settleIn(w, c, payM, m.payload.sharesPermille ?? 0);
}
