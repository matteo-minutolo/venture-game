/**
 * The people at the top of a company: its CEO and its first-level executives. Who
 * is open to a post (`World.talent`), how a company finds, hires, dismisses and loses
 * them, and what their skill is worth to it. Nothing here writes a price or a belief
 * of the market (`nameFactor`, `marketView`, `maturity`, `price`): a change at the top
 * reaches prices only through the accounts and the slow opinions that follow.
 */
import { abilityFor, abilityOf } from './abilities';
import { isAtWork, personOf, tallyOfPosts } from './beside';
import { isPlayersTeam, leansTowards, likingSeen } from './bonds';
import { isYearStart, monthsBetween, quarterStart, ymd } from './calendar';
import { blocOf } from './blocs';
import { chairCandidate, controllerOf, leaveSeat, noteTable, syncBoard, wouldSit } from './board';
import { companiesOf, isFounder, issueShares } from './captable';
import { bumpFame, fameOf, leadFame } from './fame';
import { runwayMonths } from './financials';
import { endLean, foundedOf, keepPowers } from './founded';
import { voidFormerCeoMotions } from './governance';
import { heldForOffer, succession } from './jobs';
import { isHolding } from './holdings';
import { familyLeader } from './houseWork';
import { isMinor } from './kin';
import { headSentAway } from './houseTies';
import { isTooEarly, putEarly, unrestIn } from './placing';
import { GROUP_DRAW, isFamilyKinId } from './kinIds';
import { abilityStars } from './knowledge';
import { hiresAlone, keepsCourse } from './mandate';
import { attach, movedBy, noted } from './marks';
import type { Mark, TraitMark } from './marks';
import { addNews, concernsPlayer } from './news';
import { EXEC_AREAS, salaryFor } from './pay';
import { age, createPerson, personName } from './people';
import { giveAway, onPlayerGrant, reportPostLost } from './playerBooks';
import { noteOusted, noteStaff } from './remembered';
import { chance, drawDistinct, hash01, rand, randInt } from './rng';
import { addRole, attentionCost, attentionOf, canTake, hasDirectors, removeRole, rolesOf } from './roles';
import { isRaising } from './rounds';
import { isNoted } from './careers';
import { noteDeed } from './deeds';
import { recordStory } from './story';
import { swayOf } from './sways';
import { asksToRise } from './sought';
import { leverOf } from './traits';
import { ABILITIES, COURSES, PUBLIC, WORLD } from './types';
import type { Company, Course, Day, Exec, ExecArea, Id, LeaveHow, Person, Role, World } from './types';
import { insertAscending } from './util';
import { annualProfit, marketValue } from './valuation';

export { EXEC_AREAS, payTeamMonth, salaryFor, teamPayM } from './pay';
export { areaSkill, leadSkill } from './atWork';

export type { LeaveHow } from './types';

/** Years of cash beyond which a company is no more attractive. */
export const APPEAL_RUNWAY_YEARS = 2;
/** With fewer months of cash, whoever resigns is leaving a company in trouble. */
const CRISIS_RUNWAY_MONTHS = 3;
/** Companies that hear of an executive who wants to leave. */
const POACHERS = 3;
/** The pool takes back those who leave a post until it holds this many times its target. */
const POOL_ROOM = 2;
/** Stages at which a private company may still pay an executive with shares. */
const GRANT_STAGES: readonly Company['stage'][] = ['idea', 'seed', 'early', 'growth'];

const mid = ({ low, high }: { low: number; high: number }) => (low + high) / 2;
const fullName = (p: Person) => `${p.firstName} ${p.lastName}`;
const isOperative = (role: Role) => role.kind === 'ceo' || role.kind === 'cLevel';

function hasOperativePost(w: World, personId: Id): boolean {
  return isAtWork(tallyOfPosts(w, personId));
}

/** Whether the person could be offered a post: alive, run by the game, young enough and holding no operative post. */
export function isOpenToPosts(w: World, personId: Id): boolean {
  const person = personOf(w, personId);
  if (person === undefined || person.deathDay !== null || personId === w.playerId || isMinor(w, personId)) return false;
  return age(w, person) < w.pack.params.team.retireAge && !hasOperativePost(w, personId);
}

/** How many people the pool is kept at. */
function poolTarget(w: World): number {
  return Math.ceil(w.pack.params.team.talentPerCompany * w.companyIds.length);
}

/** Where the id is in the pool, which is ascending; -1 if it is not there. */
function placeInPool(w: World, personId: Id): number {
  let [low, high] = [0, w.talent.length - 1];
  while (low <= high) {
    const middle = (low + high) >> 1;
    const id = w.talent[middle]!;
    if (id === personId) return middle;
    if (id < personId) low = middle + 1;
    else high = middle - 1;
  }
  return -1;
}

/** Whoever takes a post is no longer among those open to one. */
export function leaveTalent(w: World, personId: Id): void {
  const at = placeInPool(w, personId);
  if (at !== -1) w.talent.splice(at, 1);
}

/** Whoever has left a post is open to another, unless the pool is full or they no longer could take one. */
export function rejoinTalent(w: World, personId: Id): void {
  // Relatives of the player, and who is born of a great family, work where they are put, and are looked for by nobody; and the pool grows by the latest of the ids of the world.
  if (isFamilyKinId(personId) || !isOpenToPosts(w, personId) || placeInPool(w, personId) !== -1) return;
  if (w.talent.length < POOL_ROOM * poolTarget(w)) insertAscending(w.talent, personId);
}

/**
 * Each month, before the companies look for people: who died, grew old or found a
 * post leaves the pool, the oldest leave it if it has grown too large for the companies
 * there are, and new people come until there is about one for every two live companies.
 */
export function refillTalent(w: World): void {
  w.talent = w.talent.filter((id) => isOpenToPosts(w, id));
  const target = poolTarget(w);
  // A world with fewer companies than it had needs fewer people: those who have waited longest give up.
  if (w.talent.length > POOL_ROOM * target) w.talent.splice(0, w.talent.length - POOL_ROOM * target);
  // New ids are the largest: the pool stays ascending.
  while (w.talent.length < target) w.talent.push(createPerson(w).id);
}

/** Whether the company is in such trouble that leaving it is held against who leaves. */
export function inCrisis(w: World, c: Company): boolean {
  return c.distressMonths > 0 || runwayMonths(w, c) < CRISIS_RUNWAY_MONTHS;
}

/** How attractive the company is to a candidate, 0..1: stage, up to two years of runway, lead fame above the centre, shares kept for its executives. */
export function appeal(w: World, c: Company): number {
  const { byStage, perRunwayYear, perFame } = w.pack.params.team.appeal;
  const years = Math.min(APPEAL_RUNWAY_YEARS, runwayMonths(w, c) / 12);
  const fame = Math.max(0, leadFame(w, c) - w.pack.params.fame.centre);
  // The part of the company that its founder keeps for who comes.
  const kept = c.sharesOutstanding > 0 ? (foundedOf(w, c.id)?.pool ?? 0) / c.sharesOutstanding : 0;
  return Math.min(1, Math.max(0, byStage[c.stage] + perRunwayYear * years + perFame * fame + kept));
}

/**
 * Whether one of the company's own executives could lead it within the limit of
 * attention: they leave their post, which the CEO then covers.
 */
function canLeadFromWithin(w: World, c: Company, personId: Id): boolean {
  if (personId === w.playerId) return true;
  const { attention, attentionPerVacantPost, attentionLimit } = w.pack.params.team;
  const vacant = EXEC_AREAS.filter((area) => c.execs[area] === null).length + 1;
  const after = attentionOf(w, personId) - attention.cLevel + attention.ceo + attentionPerVacantPost * vacant;
  return after <= attentionLimit;
}

/**
 * Refuses somebody named for a post who cannot hold it: unknown, dead, or without the
 * attention for it. Before anything is touched: whoever names a person (a board, a
 * command of the player) must not leave a company led by nobody, or by the dead.
 */
function mustBeAbleToTake(w: World, c: Company, personId: Id, post: ExecArea | 'ceo'): void {
  const person = w.persons[personId];
  const isLiving = person !== undefined && person.deathDay === null;
  const rises = post === 'ceo' && EXEC_AREAS.some((area) => c.execs[area]?.personId === personId);
  const hasTime = canTake(w, personId, post === 'ceo' ? 'ceo' : 'cLevel', c.id)
    || (rises && canLeadFromWithin(w, c, personId));
  if (!isLiving || !hasTime) throw new Error(`person ${personId} cannot take the post of ${post} of company ${c.id}`);
}

/**
 * How good somebody is held to be when they weigh an offer, 0..1. By what everybody
 * makes of them: who may hire watches the refusals, which would otherwise measure the
 * truth. In a game begun before abilities were five, by the truth, as when it began.
 */
export function standingFor(w: World, personId: Id, post: ExecArea | 'ceo'): number {
  const ability = abilityFor(post);
  if (!w.pack.params.abilities.grows) return abilityOf(w, personId, ability).now;
  return (mid(abilityStars(w, WORLD, personId, ability)) - 1) / 4;
}

/** The most that somebody may be held to be worth, 0..1, and still come to the company: the best refuse one that is not attractive enough. */
export const withinReach = (w: World, c: Company) => appeal(w, c) + w.pack.params.team.appeal.slack;

/** Whether somebody is not too good for the company; for one of the player's, who thinks well of them comes from a little further, who does not from a little less far. */
const isWithin = (w: World, c: Company, post: ExecArea | 'ceo', personId: Id, reach: number): boolean =>
  standingFor(w, personId, post) <= reach + (isPlayersTeam(w, c) ? w.pack.params.bonds.moves.reach * likingSeen(w, personId) : 0);

/** Whether somebody from outside would take the post: free, not too good for the company (`reach`), and with the attention for it. */
export function wouldJoin(w: World, c: Company, post: ExecArea | 'ceo', personId: Id, reach: number): boolean {
  // Whoever died today may still be in the pool, and whoever founded this month still has no post there.
  return isOpenToPosts(w, personId) && isWithin(w, c, post, personId, reach)
    && canTake(w, personId, post === 'ceo' ? 'ceo' : 'cLevel', c.id);
}

/** The company's own executives who could come to lead it, in the order of their posts. */
function whoCouldRise(w: World, c: Company): Id[] {
  return EXEC_AREAS.flatMap((area) => {
    const id = c.execs[area]?.personId;
    const person = id === undefined ? undefined : w.persons[id];
    // The player is asked, or asks: nobody makes them rise unasked (see jobs.ts).
    if (id === undefined || person === undefined || person.deathDay !== null || id === c.ceoId || id === w.playerId) return [];
    return age(w, person) < w.pack.params.team.retireAge && canLeadFromWithin(w, c, id) ? [id] : [];
  });
}

/** Whether that person, run by the game, could lead the company today and would: what they were asked months ago may no longer hold. */
export function wouldLead(w: World, c: Company, personId: Id): boolean {
  if (personId === w.playerId || personId === c.ceoId) return false;
  if (isHolding(c)) return couldHead(w, c, personId);
  return whoCouldRise(w, c).includes(personId) || wouldJoin(w, c, 'ceo', personId, withinReach(w, c));
}

/**
 * Up to `candidatesPerSearch` people of the pool, drawn at random, who would come:
 * the best refuse a company that is not attractive enough for them, and nobody takes
 * a post beyond their attention. For the CEO's post also the company's own
 * executives. By ascending id; there may be none.
 */
export function findCandidates(w: World, c: Company, post: ExecArea | 'ceo'): Id[] {
  const reach = withinReach(w, c);
  const found = drawDistinct(w, w.talent, w.pack.params.team.candidatesPerSearch)
    .filter((id) => wouldJoin(w, c, post, id, reach));
  // For a small company of the player's nobody can give in their name what one of its executives asks to lead it: it finds somebody else by itself.
  if (post === 'ceo') found.push(...whoCouldRise(w, c).filter((id) => !asksToRise(w, c, id)));
  return found.sort((a, b) => a - b);
}

/** What tells whom a company hears of in a month from the other draws about it. */
const CANDIDATE_DRAW = 12;

/**
 * At most `candidatesPerSearch` people who would come to that post, or to a seat as an
 * independent; for the CEO's post the company's own executives first of all. The same all
 * month, whoever asks and however often, and without a draw from the generator: each month
 * has its own order of the people of the pool, and only the first few are asked. Who dies,
 * or takes a post, in the meantime leaves their place to the next. Those who look best to
 * the observer come first (for a seat, the most famous), the lowest id among equals.
 */
export function candidatesFor(w: World, c: Company, post: ExecArea | 'ceo' | 'director', observerId: Id): Id[] {
  // Whoever comes to lead a holding is of those who have it, or sit on its board: it hires nobody.
  if (isHolding(c) && post !== 'director') return post === 'ceo' ? couldLeadHolding(w, c).filter((id) => id !== w.playerId) : [];
  const own = post === 'ceo' ? whoCouldRise(w, c) : [];
  const { y, m } = ymd(w.day);
  const postIndex = post === 'director' ? ABILITIES.length : ABILITIES.indexOf(abilityFor(post));
  const asked = w.talent
    .map((id) => ({ id, at: hash01(w.seed, c.id, CANDIDATE_DRAW, postIndex, 12 * y + m, id) }))
    .sort((a, b) => a.at - b.at || a.id - b.id)
    .slice(0, Math.max(0, w.pack.params.team.candidatesPerSearch - own.length))
    .map(({ id }) => id);
  const reach = withinReach(w, c);
  const come = asked.filter((id) => (post === 'director' ? wouldSit(w, c, id) : wouldJoin(w, c, post, id, reach)));
  const looks = (id: Id) => (post === 'director' ? fameOf(w, id) : mid(abilityStars(w, observerId, id, abilityFor(post))));
  return [...own, ...come]
    .map((id) => ({ id, seen: looks(id) }))
    .sort((a, b) => b.seen - a.seen || a.id - b.id)
    .map(({ id }) => id);
}

/**
 * The candidate who looks best at the post to the observer; the lowest id among equals; null if
 * there is none. In a game begun before abilities were five, by what was seen when it began.
 */
function bestOf(w: World, observerId: Id, candidates: Id[], post: ExecArea | 'ceo'): Id | null {
  let best: Id | null = null;
  let seen = -Infinity;
  for (const id of candidates) {
    const looks = mid(abilityStars(w, observerId, id, abilityFor(post), w.pack.params.abilities.grows));
    if (looks > seen) [best, seen] = [id, looks];
  }
  return best;
}

/** Days over which what a company gives its executives in shares is counted. */
const GRANT_WINDOW_DAYS = 365;

const isRecent = (w: World, { day }: { day: Day }) => w.day - day < GRANT_WINDOW_DAYS;

/**
 * The shares the company may still give its executives today: with those given in
 * the last twelve months they are at most `grantYearlyCap` of the company once
 * issued. Hires and dismissals, one after the other, must not water down the other
 * shareholders without end.
 */
function grantRoom(w: World, c: Company): number {
  const cap = w.pack.params.team.grantYearlyCap;
  if (cap >= 1) return Infinity;
  const given = c.grants.reduce((sum, grant) => sum + (isRecent(w, grant) ? grant.shares : 0), 0);
  // given + x <= cap * (outstanding + x)
  return Math.max(0, Math.floor((cap * c.sharesOutstanding - given) / (1 - cap)));
}

/** Whether the company may pay part of a post with shares: private, and still growing up. */
/** Whether it may give new shares of its own to who comes to work there. */
export const mayGiveShares = (c: Company) => !c.listed && GRANT_STAGES.includes(c.stage) && c.sharesOutstanding > 0;

/** The shares that come with a post for that part of the company once issued, as many as it may still give. */
function sharesFor(w: World, c: Company, part: number): number {
  const wanted = Math.max(1, Math.round((part * c.sharesOutstanding) / (1 - part)));
  return Math.min(wanted, grantRoom(w, c));
}

/**
 * The part of the company it would give with a post, 0 for none: `luck` and `size`, 0..1, are the draws of
 * whether and how much, as `maybeGrant` makes them.
 */
export function partOffered(w: World, c: Company, luck: number, size: number): number {
  const { grantProbability, grantPart: [min, max] } = w.pack.params.team;
  if (!mayGiveShares(c) || luck >= grantProbability) return 0;
  const shares = sharesFor(w, c, min + size * (max - min));
  return shares < 1 ? 0 : shares / (c.sharesOutstanding + shares);
}

/** Sometimes a private company that is still growing up pays part of the post with shares. */
function maybeGrant(w: World, c: Company, personId: Id): void {
  const { grantProbability, grantPart: [min, max] } = w.pack.params.team;
  if (mayGiveShares(c) && chance(w, grantProbability)) giveShares(w, c, personId, min + rand(w) * (max - min));
}

/** What was given longer ago counts no more, and is forgotten; not what the player still has, which cost them nothing. */
function forgetOldGrants(w: World, c: Company): void {
  const counts = (grant: Company['grants'][number]) => isRecent(w, grant) || grant.to !== undefined;
  if (!c.grants.every(counts)) c.grants = c.grants.filter(counts);
}

/** Keeps the draw of how much of what the founder keeps goes to each executive apart from the others with `hash01`. */
const POOL_DRAW = 34;

/**
 * Whoever comes to work at the top of a company whose founder keeps shares for its executives has some of the founder's, always,
 * and nobody else has less of it. Not the founder themself. True if there are such shares: then the company gives none of its own.
 * Whoever comes on the day of the founding has theirs the day after (`stepFoundingDay`).
 */
export function giveFromPool(w: World, c: Company, personId: Id): boolean {
  const pool = foundedOf(w, c.id)?.pool;
  if (pool === undefined || c.listed || personId === w.playerId) return false;
  if (w.day === c.foundedDay) return true;
  const { grantPart: [min, max] } = w.pack.params.team;
  const part = min + hash01(w.seed, c.id, POOL_DRAW, personId) * (max - min);
  const shares = Math.min(pool, Math.max(1, Math.round(part * c.sharesOutstanding)));
  foundedOf(w, c.id)!.pool = pool - shares;
  giveAway(w, c.id, personId, shares);
  forgetOldGrants(w, c);
  c.grants.push({ day: w.day, shares, to: personId });
  syncBoard(w, c);
  return true;
}

/** Gives the person that part of the company with their post, or what it may still give; nothing if it may give nothing by now. */
export function giveShares(w: World, c: Company, personId: Id, part: number): void {
  if (part <= 0 || !mayGiveShares(c)) return;
  forgetOldGrants(w, c);
  const shares = sharesFor(w, c, part);
  if (shares < 1) return;
  c.grants.push({ day: w.day, shares, ...(personId === w.playerId && { to: personId }) });
  issueShares(w, c.id, personId, shares);
  onPlayerGrant(w, personId, c.id);
  // Whoever is paid with shares is a shareholder who founded nothing, and everybody else has a little less.
  syncBoard(w, c);
}

function tellHolders(
  w: World, c: Company, kind: 'execHired' | 'execLeft', personId: Id, data: Record<string, string | number>,
): void {
  // Like a round that opens: only who holds shares hears of it, and who had chosen somebody that the company sends away.
  if (!concernsPlayer(w, c.id, null) && data.yours === undefined) return;
  const person = w.persons[personId];
  const name = person === undefined ? '' : fullName(person);
  addNews(w, { kind, companyId: c.id, personId, data: { name, ...data } }, data.yours === undefined ? undefined : true);
}

/**
 * Puts the person in the empty post, at the pay of the day; with `grant`, a private
 * company that is not yet mature may give them shares as well.
 */
export function hireExec(w: World, c: Company, area: ExecArea, personId: Id, grant = true): Exec {
  if (c.execs[area] !== null) throw new Error(`company ${c.id} already has a ${area} executive`);
  mustBeAbleToTake(w, c, personId, area);
  const isEarly = isTooEarly(w, c, personId, area);
  const sways = isPlayersTeam(w, c) ? swayOf(w, 'team', personId, () => (isWithin(w, c, area, personId, withinReach(w, c)) ? 1 : 0)) : [];
  const exec: Exec = { personId, sinceDay: w.day, salaryM: salaryFor(w, c, personId, area) };
  c.execs[area] = exec;
  addRole(w, { personId, companyId: c.id, kind: 'cLevel', area, sinceDay: w.day });
  leaveTalent(w, personId);
  noteDeed(w, personId, 'hired', c);
  noteStaff(w, c, personId, 'hired');
  if (isEarly) putEarly(w, c, personId);
  if (grant && !giveFromPool(w, c, personId)) maybeGrant(w, c, personId);
  tellHolders(w, c, 'execHired', personId, { area });
  attach(w, 'execHired', c.id, sways);
  return exec;
}

/** Looks for somebody for the post and hires who looks best to the CEO; null if nobody would come. */
export function hireBest(w: World, c: Company, area: ExecArea, grant = true): Exec | null {
  const best = bestOf(w, c.ceoId, findCandidates(w, c, area), area);
  return best === null ? null : hireExec(w, c, area, best, grant);
}

/** Who is played leaves everything, and somebody else is played from today: that they have lost a post is news to nobody. */
const isForGood = (how: LeaveHow | 'founded'): boolean => how === 'died' || how === 'retired';

/** Leaves the seat; if it was somebody's by right, whoever has the right sends another at once. */
function giveUpSeat(w: World, c: Company, personId: Id): void {
  leaveSeat(w, c, personId);
  syncBoard(w, c);
}

/**
 * Makes a person of the world above the limit of attention give up posts until
 * within it: seats on boards, those of other companies first, the newest first.
 * Never a post in which they work; the player answers for their own excess.
 */
export function shedOverload(w: World, personId: Id): void {
  if (personId === w.playerId) return;
  const { attentionLimit } = w.pack.params.team;
  while (attentionOf(w, personId) > attentionLimit) {
    const roles = rolesOf(w, personId);
    let last: Role | null = null;
    let lastElsewhere = false;
    for (const role of roles) {
      if (isOperative(role) || attentionCost(w, role) === 0) continue;
      const elsewhere = !roles.some((r) => isOperative(r) && r.companyId === role.companyId);
      const newer = last === null || role.sinceDay >= last.sinceDay;
      if (last === null || (elsewhere && !lastElsewhere) || (elsewhere === lastElsewhere && newer)) {
        [last, lastElsewhere] = [role, elsewhere];
      }
    }
    if (last === null) return;
    giveUpSeat(w, w.companies[last.companyId]!, personId);
  }
}

/**
 * Somebody who was played, and is so no more, may keep no more than anybody else (the player alone answers for their own excess): they leave seats until they are within the limit, first those in the companies in
 * which they have least. To be asked once somebody else is played; how many they have left. Whatever they worked at they have left already (`leaveAllPosts`).
 */
export function leaveBeyondLimit(w: World, personId: Id): number {
  if (personId === w.playerId) return 0;
  const theirs = (companyId: Id) => { const c = w.companies[companyId]!; return ((c.shares[personId] ?? 0) / c.sharesOutstanding) * marketValue(w, c); };
  let left = 0;
  const seats = rolesOf(w, personId).filter((role) => !isOperative(role) && attentionCost(w, role) > 0).map(({ companyId }) => ({ companyId, worth: theirs(companyId) })).sort((a, b) => a.worth - b.worth || b.companyId - a.companyId);
  for (const { companyId } of seats) {
    if (attentionOf(w, personId) <= w.pack.params.team.attentionLimit) break;
    giveUpSeat(w, w.companies[companyId]!, personId);
    left += 1;
  }
  return left;
}

/**
 * Empties the post: the fame it costs who leaves that way, the news for who holds
 * shares, and the person back among those open to a post, if they still are. The
 * CEO covers the post from now on, and gives up seats if that is too much.
 */
export function vacate(w: World, c: Company, area: ExecArea, how: LeaveHow, byItself = false): void {
  const exec = c.execs[area];
  if (exec === null) throw new Error(`company ${c.id} has no ${area} executive`);
  const { events } = w.pack.params.fame;
  const { personId } = exec;
  c.execs[area] = null;
  removeRole(w, personId, c.id, 'cLevel', area);
  let marks: TraitMark[] = [];
  if (how === 'dismissed') marks = bumpFame(w, personId, events.dismissedExec);
  else if (how === 'resigned' && inCrisis(w, c)) marks = bumpFame(w, personId, events.resignedInCrisis);
  if (how === 'dismissed') noteStaff(w, c, personId, 'dismissed', doesPoorly(w, c, personId, area));
  const isYours = byItself && exec.chosen === true && c.ceoId === w.playerId;
  tellHolders(w, c, 'execLeft', personId, { area, how, ...(isYours && { yours: 1 }) });
  if (personId === w.playerId && !isForGood(how)) {
    // A company lets somebody go only for want of cash.
    reportPostLost(w, c, { kind: 'cLevel', area }, how, how === 'laidOff' ? 'noCash' : undefined);
    attach(w, 'postLost', c.id, marks);
  }
  rejoinTalent(w, personId);
  shedOverload(w, c.ceoId);
}

/**
 * Through whose eyes a new CEO is chosen: the Chair's; without one, or if it is the player,
 * those of the director run by the game who would chair the board; or else of the largest
 * shareholder, by themself and through holdings, who is a person run by the game, or everybody's. Never the player's: what they
 * happen to know must not change whom the company takes. In a game begun before abilities were
 * five, a company without a Chair chooses as it did then, whoever its largest shareholder is.
 */
export function chooserOf(w: World, c: Company): Id {
  const chairId = c.board?.chairId ?? null;
  if (chairId !== null && chairId !== w.playerId) return chairId;
  const asThen = chairId === null && !w.pack.params.abilities.grows;
  const by = blocOf(w, c);
  const largest = () => Object.keys(by).map(Number).sort((a, b) => by[b]! - by[a]! || a - b)
    .find((id) => w.persons[id] !== undefined && (asThen || id !== w.playerId));
  return (asThen ? null : chairCandidate(w, c)) ?? largest() ?? WORLD;
}

/**
 * Puts `personId` at the head of the company, or, if null, somebody of the great family that decides for it (`familyLeader`), or the candidate who looks
 * best to whoever chooses, or somebody new to the world if nobody would come. Whoever
 * led it loses the post, keeps their shares and is open to another post; a dismissal
 * costs them fame, and so does resigning from a company in trouble. Everybody hears
 * of it. No price moves: the market changes its mind about the name month by month.
 * `insteadOf`: who had been voted for the post and could not take it, which the news then says.
 */
export function appointCeo(
  w: World, c: Company, personId: Id | null, how: LeaveHow | 'founded', insteadOf: Id | null = null,
): Person {
  const outgoing = c.ceoId;
  if (personId === outgoing) throw new Error(`person ${personId} already leads company ${c.id}`);
  if (isHolding(c)) return appointHead(w, c, personId, how);
  if (personId !== null) mustBeAbleToTake(w, c, personId, 'ceo');
  // Asked while who leads it is still there: it is their doing.
  const isEarly = personId !== null && how !== 'founded' && isTooEarly(w, c, personId, 'ceo');
  const { events } = w.pack.params.fame;
  if (how === 'dismissed') {
    noteOusted(w, c);
    headSentAway(w, c);
  }
  const troubled = how === 'resigned' && inCrisis(w, c);
  const chosen = personId ?? familyLeader(w, c) ?? bestOf(w, chooserOf(w, c), findCandidates(w, c, 'ceo'), 'ceo');
  const ceo = chosen === null ? createPerson(w) : w.persons[chosen];
  if (ceo === undefined) throw new Error(`unknown person ${chosen}`);

  // An executive of the company who rises to lead it leaves the post they had.
  for (const area of EXEC_AREAS) {
    if (c.execs[area]?.personId !== ceo.id) continue;
    c.execs[area] = null;
    removeRole(w, ceo.id, c.id, 'cLevel', area);
  }
  leaveTalent(w, ceo.id);
  // A company made by hand for a test may be led by nobody.
  if (w.persons[outgoing] !== undefined) removeRole(w, outgoing, c.id, 'ceo');
  addRole(w, { personId: ceo.id, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day });
  c.ceoId = ceo.id;
  delete c.ceoAsked;
  endLean(w, c.id);
  c.ceoSinceDay = w.day;
  // A board that was voting on whoever led had kept its seats as they were: it follows the shares again.
  if (voidFormerCeoMotions(w, c)) syncBoard(w, c);
  if (ceo.id === w.playerId) {
    noteTable(w, c);
    if (how !== 'founded') keepPowers(w, c.id);
  }

  let marks: TraitMark[] = [];
  if (how === 'dismissed') marks = bumpFame(w, outgoing, events.dismissedCeo);
  else if (troubled) marks = bumpFame(w, outgoing, events.resignedInCrisis);
  rejoinTalent(w, outgoing);
  if (how !== 'founded') {
    if (!isNoted(w, c) && !companiesOf(w, ceo.id).some((id) => isFounder(w, w.companies[id]!, ceo.id))) noteDeed(w, ceo.id, 'led', c);
    recordStory(w, c.id, 'ceo', { ref: ceo.id });
    const proposed = insteadOf === null ? null : personName(w, insteadOf);
    const data = { name: fullName(ceo), how, ...(proposed !== null && { proposed }) };
    addNews(w, { kind: 'ceoChanged', companyId: c.id, personId: ceo.id, data });
    if (outgoing === w.playerId && !isForGood(how)) {
      reportPostLost(w, c, { kind: 'ceo', area: null }, how);
      attach(w, 'postLost', c.id, marks);
    }
  }
  if (isEarly) putEarly(w, c, ceo.id);
  shedOverload(w, ceo.id);
  return ceo;
}

/** Whether somebody could be at the head of that holding: it takes nobody away from their work. */
const couldHead = (w: World, c: Company, id: Id): boolean =>
  id !== c.ceoId && personOf(w, id)?.deathDay === null && !isMinor(w, id) && (id === w.playerId || canTake(w, id, 'ceo', c.id));

/**
 * Who could come to lead a holding, best placed first: who decides on more than half of it; who chairs its board, or would, and the other directors; and who decides on some of it,
 * the most first. Where nobody has voted on it, who has the largest part comes before the board: they decide for it at once.
 */
function couldLeadHolding(w: World, c: Company, isVoted = true): Id[] {
  const by = blocOf(w, c);
  const controller = controllerOf(by, c.sharesOutstanding);
  const chairs = [c.board?.chairId ?? null, chairCandidate(w, c, [c.ceoId])];
  const holders = Object.keys(by).map(Number).sort((a, b) => by[b]! - by[a]! || a - b);
  const directors = [...chairs, ...(c.board?.seats ?? []).map((seat) => seat.personId)];
  const all = isVoted ? [controller, ...directors, ...holders] : [controller, holders.find((id) => id !== PUBLIC) ?? null, ...directors, ...holders];
  // The player comes to lead only what is theirs: nobody puts them at the head of the rest unasked.
  return [...new Set(all.filter((id) => id !== null))].filter((id) => couldHead(w, c, id) && (id !== w.playerId || id === controller));
}

/** Among the draws of groups, that of who comes to lead a holding that has nobody. */
const FOR_HEAD = 2;

/**
 * The same for a holding, which looks for nobody outside and draws nothing from the generator of the world: with nobody named, whoever has more than half of it comes to lead it, the
 * player too; or else who its board has at its head. To lead one is no work: it costs no fame to leave it, and nobody is sought elsewhere for that. Where nobody has more than half
 * of it, whoever leads it decides for all it has: the boards under it follow at once.
 */
function appointHead(w: World, c: Company, personId: Id | null, how: LeaveHow | 'founded', isFollowed = true): Person {
  const outgoing = c.ceoId;
  if (personId !== null) mustBeAbleToTake(w, c, personId, 'ceo');
  const anybody = () => Object.keys(w.persons).map(Number).filter((id) => id !== w.playerId && couldHead(w, c, id))
    .map((id) => ({ id, at: hash01(w.seed, c.id, GROUP_DRAW, FOR_HEAD, w.day, id) })).sort((a, b) => a.at - b.at)[0]?.id;
  const chosen = personId ?? couldLeadHolding(w, c, how === 'dismissed')[0] ?? anybody();
  const head = chosen === undefined ? createPerson(w) : w.persons[chosen]!;
  if (how === 'dismissed') headSentAway(w, c);
  if (rolesOf(w, outgoing).some((role) => role.companyId === c.id && role.kind === 'ceo')) removeRole(w, outgoing, c.id, 'ceo');
  addRole(w, { personId: head.id, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day });
  [c.ceoId, c.ceoSinceDay] = [head.id, w.day];
  // Nobody sends away who leads a holding but by a vote, which puts there who comes; whoever comes otherwise has been voted for only if it says so already.
  if (how === 'dismissed') c.holding!.votedIn = head.id;
  else if (c.holding!.votedIn !== head.id) delete c.holding!.votedIn;
  voidFormerCeoMotions(w, c);
  if (isFollowed) syncBoard(w, c);
  if (head.id === w.playerId) noteTable(w, c);
  if (how !== 'founded') {
    addNews(w, { kind: 'ceoChanged', companyId: c.id, personId: head.id, data: { name: fullName(head), how } });
    if (outgoing === w.playerId && !isForGood(how)) reportPostLost(w, c, { kind: 'ceo', area: null }, how);
  }
  shedOverload(w, head.id);
  // Whoever led it keeps their seat there, which cost them nothing until now.
  shedOverload(w, outgoing);
  return head;
}

/**
 * Somebody else leads the holdings that the person did, before anything else of theirs goes: who leads one may be who decides for it, and so whose the seats under it are (`passSeats`, heirVotes.ts). The boards
 * are not to follow yet: whoever calls it sees to that.
 */
export function leaveHoldings(w: World, personId: Id, how: LeaveHow): void {
  for (const { kind, companyId } of [...rolesOf(w, personId)]) {
    const c = w.companies[companyId]!;
    if (kind === 'ceo' && isHolding(c)) appointHead(w, c, null, how, false);
  }
}

/**
 * Takes the person out of every post, in every company: where they led, somebody
 * else does; the posts they worked in are empty; their seats on boards are free.
 */
export function leaveAllPosts(w: World, personId: Id, how: LeaveHow): void {
  for (const role of [...rolesOf(w, personId)]) {
    const c = w.companies[role.companyId]!;
    if (role.kind === 'ceo') appointCeo(w, c, null, how);
    else if (role.kind === 'cLevel') vacate(w, c, role.area!, how);
    else giveUpSeat(w, c, personId);
  }
  if (!isOpenToPosts(w, personId)) leaveTalent(w, personId);
}

/**
 * What a CEO run by the game wants: the course of the stage, or, short of cash and
 * with no capital increase on its way, one step from the course in force towards
 * profit: the careful sooner, the bold later. By stage and cash alone: nobody reads the phase of the sector. A company that the
 * player leads is judged as any other.
 */
export function wantedCourse(w: World, c: Company): Course {
  const { courseByStage, courseCashMonths } = w.pack.params.team;
  const bold = c.ceoId === w.playerId ? 0 : leverOf(w, c.ceoId, 'risk', c.id);
  if (runwayMonths(w, c) >= courseCashMonths * (1 - bold) || isRaising(w, c.id)) return courseByStage[c.stage];
  return COURSES[Math.min(COURSES.length - 1, COURSES.indexOf(c.course) + 1)]!;
}

/** Keeps the ids of the news of a course apart: by day and course, then by company, whose id is never as large. */
const ID_SPAN = 2 ** 31;
/** ...and apart from the other news that take no id of the world, which stay below this (see `reportDoubling`). */
const COURSE_NEWS = 2 ** 52;

/**
 * Puts the company on that course; who holds shares hears of it. It changes what the
 * company sells and spends from the next month on, and no price today. The news takes
 * nothing from the world, neither a random number nor an id: whether the player holds
 * shares of the company must not change what follows, least of all in a game begun
 * before courses, where a course changes nothing else.
 */
export function setCourse(w: World, c: Company, course: Course): void {
  if (c.course === course) return;
  c.course = course;
  c.courseSinceDay = w.day;
  if (!concernsPlayer(w, c.id, null)) return;
  const id = -(COURSE_NEWS + (w.day * COURSES.length + COURSES.indexOf(course)) * ID_SPAN + c.id);
  addNews(w, { kind: 'courseChanged', companyId: c.id, personId: null, data: { name: c.name, course } }, true, id);
}

/**
 * Whether the company may take another course: not in the quarter in which it took
 * the one it has, nor before `courseCooldownQuarters` quarters have begun since.
 * Whoever decides the course asks first: a CEO alone, a board, the player. `day` asks
 * about a day to come, as that of the meeting an item waits for.
 */
export function mayChangeCourse(w: World, c: Company, day: Day = w.day): boolean {
  const quarters = monthsBetween(quarterStart(c.courseSinceDay), quarterStart(day)) / 3;
  return quarters >= w.pack.params.team.courseCooldownQuarters;
}

/**
 * At the start of a quarter, where no board decides it (there is none, or nobody
 * sits on it): the CEO sets the course alone, if it has not changed too lately. A player who
 * leads it has their own command for that: what they have lately chosen stays.
 */
export function stepCoursesQuarter(w: World, c: Company): void {
  if (!hasDirectors(c) && mayChangeCourse(w, c) && !keepsCourse(w, c)) setCourse(w, c, wantedCourse(w, c));
}

/** Whether the company may look for somebody for that post by itself: it is empty, and kept for nobody. */
const isFree = (w: World, c: Company, area: ExecArea) => c.execs[area] === null && !heldForOffer(w, c, area);

/** Whether it wants one executive more than it has, and than it is waiting for: a post kept for somebody counts as filled. */
const hasRoom = (w: World, c: Company) =>
  EXEC_AREAS.filter((area) => c.execs[area] !== null || heldForOffer(w, c, area)).length < w.pack.params.team.postsByStage[c.stage];

/** Whether the company would take somebody for that post today. */
function wants(w: World, c: Company, area: ExecArea): boolean {
  return hiresAlone(w, c) && isFree(w, c, area) && hasRoom(w, c);
}

/** Whether the company can pay one executive more: with enough months of cash, or making money. */
function canHire(w: World, c: Company, runway = runwayMonths(w, c)): boolean {
  const { layoffRunwayMonths, hireMinRunwayMonths } = w.pack.params.team;
  return runway >= layoffRunwayMonths && (runway >= hireMinRunwayMonths || annualProfit(c) > 0);
}

/** The posts for which the company would take an executive today, and can pay one. */
export function postsToFill(w: World, c: Company): ExecArea[] {
  return canHire(w, c) ? EXEC_AREAS.filter((area) => wants(w, c, area)) : [];
}

/** An executive leaves of their own will: for a more attractive company that has heard of it, or for nowhere. */
function quit(w: World, c: Company, area: ExecArea): void {
  const { personId } = c.execs[area]!;
  let taker: Company | null = null;
  if (chance(w, w.pack.params.team.poachShare)) {
    const here = appeal(w, c);
    for (let i = 0; i < POACHERS; i++) {
      const other = w.companies[w.companyIds[randInt(w, 0, w.companyIds.length - 1)]!]!;
      if (taker === null && other.id !== c.id && wants(w, other, area) && appeal(w, other) > here) taker = other;
    }
  }
  if (taker === null) {
    vacate(w, c, area, 'resigned');
    return;
  }
  vacate(w, c, area, 'poached');
  if (canTake(w, personId, 'cLevel', taker.id)) hireExec(w, taker, area, personId);
}

/** What tells the month in which somebody past the age leaves, in a game opened with people already past it. */
const RETIRE_DRAW = 9;
/** Months over which those people leave. */
const RETIRE_SPREAD_MONTHS = 12;

/**
 * Whether somebody past the age of retirement leaves this month: on 1 January; or, in
 * the year after a game begun before that age was opened with it, in a month of that
 * year which is theirs alone, so that those who were already past it do not all go on
 * the same day.
 */
function retiresNow(w: World, personId: Id, newYear: boolean): boolean {
  const from = w.pack.params.team.retireSpreadFromDay;
  const months = from === null ? Infinity : monthsBetween(from, w.day);
  if (months > RETIRE_SPREAD_MONTHS) return newYear;
  return months >= 1 + Math.floor(hash01(w.seed, personId, RETIRE_DRAW) * RETIRE_SPREAD_MONTHS);
}

/** However many traits push the same way, somebody goes now and then from anywhere, and nobody has twice the usual turnover. */
const LEAST_TIMES = 0.25, MOST_TIMES = 2;
export const timesUsual = (x: number): number => Math.min(MOST_TIMES, Math.max(LEAST_TIMES, x));

/**
 * The chance that somebody at the top of the company goes this month of their own will, where `yearly` is the usual one in a year: by
 * character, and by that of who leads it, whose team stays with them or does not: with the loyal, and with who is easy to work with. Executives go more easily while
 * somebody the player has put there too early is above them, or beside them (`unrestIn`).
 */
export function quitChanceM(w: World, c: Company, personId: Id, yearly: number): number {
  const forLeader = personId === c.ceoId ? 0 : leverOf(w, c.ceoId, 'loyalty', c.id) + leansTowards(w, personId, c.ceoId, 'resign', c.id);
  const stays = leverOf(w, personId, 'loyalty', c.id) + forLeader;
  return (yearly / 12) * timesUsual((1 - stays) * unrestIn(w, c, personId));
}

/** After how many months who leads the company sends away somebody who does poorly: some find it hard, some do not wait. */
export function dismissesAfterMonths(w: World, c: Company): number {
  return w.pack.params.team.fireAfterMonths * timesUsual(1 + leverOf(w, c.ceoId, 'loyalty', c.id));
}

/** Whether somebody does their work so badly, in the eyes of who leads the company, that it would send them away for that: anybody else is sent away without cause. */
export const doesPoorly = (w: World, c: Company, personId: Id, area: ExecArea): boolean =>
  mid(abilityStars(w, c.ceoId, personId, area)) < w.pack.params.team.fireBelowStars;

/** Who goes this month, of those at the top. True if an executive's post was emptied. */
function stepLeaving(w: World, c: Company): boolean {
  const t = w.pack.params.team;
  const newYear = isYearStart(w.day);
  // People run by the game decide for themselves when to go; the player does for their own posts.
  const decides = (personId: Id) => personId !== w.playerId;
  /** Drawn first: only of the few who might go is it asked what they are like. */
  let swayed: Mark[] = [];
  const quits = (personId: Id, yearly: number) => {
    const u = rand(w);
    if (u >= (yearly / 12) * MOST_TIMES) return false;
    const goes = () => u < quitChanceM(w, c, personId, yearly);
    // For how the player leads they go who would have stayed, or stay who would have gone.
    if (c.ceoId === w.playerId) swayed = [...noted(w, 'team', movedBy(w, () => (goes() ? -1 : 0))), ...swayOf(w, 'team', personId, () => (goes() ? -1 : 0))];
    return goes();
  };
  const tooOld = (personId: Id) => age(w, personOf(w, personId)!) >= t.retireAge && retiresNow(w, personId, newYear);
  const alone = hiresAlone(w, c);
  let left = false;

  if (personOf(w, c.ceoId) !== undefined && decides(c.ceoId)) {
    const how = tooOld(c.ceoId) ? 'retired' : quits(c.ceoId, t.ceoQuitYearly) ? 'resigned' : null;
    if (how !== null && !succession(w, c, how)) appointCeo(w, c, null, how);
  }
  for (const area of EXEC_AREAS) {
    const exec = c.execs[area];
    if (exec === null) continue;
    const { personId } = exec;
    if (decides(personId) && tooOld(personId)) vacate(w, c, area, 'retired');
    else if (
      alone && monthsBetween(exec.sinceDay, w.day) >= t.fireAfterMonths * LEAST_TIMES &&
      doesPoorly(w, c, personId, area) && monthsBetween(exec.sinceDay, w.day) >= dismissesAfterMonths(w, c)
    ) vacate(w, c, area, 'dismissed', true);
    else if (decides(personId) && quits(personId, t.quitYearly)) {
      quit(w, c, area);
      attach(w, 'execLeft', c.id, swayed);
    } else continue;
    left = true;
  }
  return left;
}

/**
 * The month of a company's team: who retires, resigns, is taken by another company
 * or is dismissed; then, short of cash, the company lets its best paid executive go;
 * otherwise, if nobody has left this month and it can afford it, it fills one of
 * the posts it wants. Led by a player who keeps these decisions, it only sees people leave.
 */
export function stepTeamMonth(w: World, c: Company): void {
  const t = w.pack.params.team;
  const left = stepLeaving(w, c);
  if (!hiresAlone(w, c)) return;
  const runway = runwayMonths(w, c);
  if (runway < t.layoffRunwayMonths) {
    let dearest: ExecArea | null = null;
    for (const area of EXEC_AREAS) {
      const exec = c.execs[area];
      if (exec !== null && (dearest === null || exec.salaryM > c.execs[dearest]!.salaryM)) dearest = area;
    }
    if (dearest !== null) vacate(w, c, dearest, 'laidOff', true);
    return;
  }
  if (left || !hasRoom(w, c) || !canHire(w, c, runway)) return;
  const area = t.fillOrder.find((a) => isFree(w, c, a));
  if (area !== undefined) hireBest(w, c, area);
}
