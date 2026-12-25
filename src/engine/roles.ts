/**
 * Who holds which post: the index by person of what companies say (`ceoId`,
 * `execs`, `board`), and what the posts cost in attention. This is the only
 * module that writes `World.roles`. A post that ends is noted in the career of who held
 * it, and each has taught them something by then.
 */
import { learn, startCareer } from './abilities';
import { dayFromIso, ymd } from './calendar';
import { meet, meetThoseOf, noteCareer } from './careers';
import { ABILITIES } from './types';
import type { Company, Day, ExecArea, Id, Role, RoleKind, Seat, Stage, World } from './types';

/** The order of the posts of a person within one company. */
const KINDS: readonly RoleKind[] = ['shareholder', 'director', 'chair', 'cLevel', 'ceo'];
const NONE: readonly Role[] = [];

/** The order of the posts of one person: by company, then kind, then area. */
export function compareRoles(a: Role, b: Role): number {
  if (a.companyId !== b.companyId) return a.companyId - b.companyId;
  if (a.kind !== b.kind) return KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind);
  // Both of them executives, or the same post.
  return a.area === b.area ? 0 : a.area! < b.area! ? -1 : 1;
}

const isPost = (r: Role, companyId: Id, kind: RoleKind, area: ExecArea | null) =>
  r.companyId === companyId && r.kind === kind && r.area === area;

/** The posts of a person, by ascending company, then kind, then area. */
export function rolesOf(w: World, personId: Id): readonly Role[] {
  return w.roles[personId] ?? NONE;
}

/** Whether the person has a post in the company: CEO, executive, Chair, or a seat on the board where they sit themself. */
export function holdsPost(w: World, personId: Id, companyId: Id): boolean {
  return rolesOf(w, personId).some((role) => role.companyId === companyId);
}

/** Who sits on the board of the company, in the order of the seats; nobody without a board. */
export function directorsOf(c: Company): Id[] {
  return c.board === null ? [] : c.board.seats.map((seat) => seat.personId);
}

/** Whether somebody sits on the board of the company: one with nobody on it decides nothing. */
export function hasDirectors(c: Company): boolean {
  return c.board !== null && c.board.seats.length > 0;
}

/** The seat the person has on the board of the company, if any. */
export function seatOf(c: Company, personId: Id): Seat | null {
  return c.board?.seats.find((seat) => seat.personId === personId) ?? null;
}

/** Records a post; the company must say the same (see `checkRoles` in invariants.ts). */
export function addRole(w: World, role: Role): void {
  const { personId, companyId, kind, area } = role;
  // The cap table says who is a shareholder.
  if (kind === 'shareholder') throw new Error('a shareholder holds no post');
  if ((kind === 'cLevel') !== (area !== null)) {
    throw new Error(`a ${kind} post has ${area === null ? 'no area' : `the area ${area}`}`);
  }
  const posts = (w.roles[personId] ??= []);
  if (posts.some((r) => isPost(r, companyId, kind, area))) {
    throw new Error(`person ${personId} is already ${kind} of company ${companyId}`);
  }
  const at = posts.findIndex((r) => compareRoles(r, role) > 0);
  posts.splice(at === -1 ? posts.length : at, 0, { ...role });
  startCareer(w, personId);
  const { playerId } = w;
  const company = w.companies[companyId];
  if (playerId === null || company === undefined) return;
  // The player meets those they sit with, and those who come to a company they hold.
  if (personId === playerId) meetThoseOf(w, company);
  else if ((company.shares[playerId] ?? 0) > 0 || rolesOf(w, playerId).some((r) => r.companyId === companyId)) meet(w, personId);
}

export function removeRole(
  w: World, personId: Id, companyId: Id, kind: RoleKind, area: ExecArea | null = null,
): void {
  const posts = w.roles[personId];
  const at = posts?.findIndex((r) => isPost(r, companyId, kind, area)) ?? -1;
  if (posts === undefined || at === -1) {
    throw new Error(`person ${personId} holds no ${kind} post in company ${companyId}`);
  }
  const company = w.companies[companyId];
  // Whoever takes or leaves the chair goes on sitting there: the year of that seat is counted once, when it ends.
  const stays = (kind === 'director' || kind === 'chair') && company !== undefined && seatOf(company, personId) !== null;
  if (!stays) creditExperience(w, posts[at]!);
  if (company !== undefined) noteCareer(w, posts[at]!, company);
  if (posts.length === 1) delete w.roles[personId];
  else posts.splice(at, 1);
}

/** Drops every post held in the company by the people it names (CEO, executives, directors). */
export function clearCompanyRoles(w: World, c: Company): void {
  const people = new Set([c.ceoId]);
  for (const exec of Object.values(c.execs)) if (exec !== null) people.add(exec.personId);
  for (const seat of c.board?.seats ?? []) people.add(seat.personId);
  for (const personId of people) {
    const posts = w.roles[personId];
    if (posts === undefined) continue;
    for (const role of posts) {
      if (role.companyId !== c.id) continue;
      creditExperience(w, role);
      noteCareer(w, role, c);
    }
    const kept = posts.filter((r) => r.companyId !== c.id);
    if (kept.length === 0) delete w.roles[personId];
    else w.roles[personId] = kept;
  }
}

const HARD_STAGES: readonly Stage[] = ['idea', 'seed', 'early'];

const yearStart = (day: Day): Day => dayFromIso(`${ymd(day).y}-01-01`);

/**
 * What the post has taught since `from`, 1 January, or since it began if later: a part of
 * the distance left in what it asks for, in proportion to the days and to the attention
 * they could give it; more in a young company or in one in trouble.
 */
function creditFrom(w: World, { personId, companyId, kind, area, sinceDay }: Role, from: Day): void {
  const { experienceY } = w.pack.params.abilities;
  const days = w.day - Math.max(from, sinceDay);
  if (days <= 0) return;
  const c = w.companies[companyId];
  const isHard = c !== undefined && (HARD_STAGES.includes(c.stage) || c.distressMonths > 0);
  const year = yearStart(from + 366) - from;
  const part = (days / year) * focusOf(w, personId) * (isHard ? experienceY.hard : 1);
  if (kind === 'cLevel') {
    learn(w, personId, area!, part * experienceY.cLevel);
    learn(w, personId, 'lead', part * experienceY.cLevelLead);
  } else if (kind === 'chair') {
    // They may have sat there long before they chaired: until then it taught what a seat does.
    const chaired = Math.min(days, w.day - (c?.board?.chairSinceDay ?? sinceDay)) / days;
    learn(w, personId, 'lead', part * (chaired * experienceY.chair + (1 - chaired) * experienceY.director));
  } else if (kind !== 'shareholder') learn(w, personId, 'lead', part * experienceY[kind]);
  if (kind !== 'ceo' || c === undefined) return;
  for (const covered of ABILITIES) {
    if (covered !== 'lead' && c.execs[covered] === null) learn(w, personId, covered, part * experienceY.ceoVacantArea);
  }
}

/** Experience of a post since the later of its first day and the last 1 January, today included: to be called whenever a post ends. */
export function creditExperience(w: World, role: Role): void {
  if (w.pack.params.abilities.grows) creditFrom(w, role, yearStart(w.day));
}

/** Each 1 January, before anybody leaves a post that day: what the year just ended has taught to whoever holds one. */
export function stepExperienceYear(w: World): void {
  if (!w.pack.params.abilities.grows) return;
  const from = yearStart(w.day - 1);
  // Each on their own: the order of the people does not matter.
  for (const key in w.roles) for (const role of w.roles[key]!) creditFrom(w, role, from);
}

/**
 * Points a post costs that person: what the table says, more for a CEO for each
 * empty first-level post of the company, and nothing for a plain director's seat
 * on the board of the company the person leads.
 */
export function attentionCost(
  w: World, role: Pick<Role, 'personId' | 'companyId' | 'kind'>,
): number {
  const { attention, attentionPerVacantPost } = w.pack.params.team;
  const c = w.companies[role.companyId];
  if (role.kind === 'director' && c?.ceoId === role.personId) return 0;
  if (role.kind !== 'ceo' || c === undefined) return attention[role.kind];
  const vacant = Object.values(c.execs).filter((exec) => exec === null).length;
  return attention.ceo + attentionPerVacantPost * vacant;
}

export function attentionOf(w: World, personId: Id): number {
  return rolesOf(w, personId).reduce((points, role) => points + attentionCost(w, role), 0);
}

/** What the operative posts of the person are worth, 0..1: less beyond the limit, in proportion. */
export function focusOf(w: World, personId: Id): number {
  return Math.min(1, w.pack.params.team.attentionLimit / attentionOf(w, personId));
}

/** Whether taking the post keeps the person within the limit; always true for the player. */
export function canTake(w: World, personId: Id, kind: RoleKind, companyId: Id): boolean {
  if (personId === w.playerId) return true;
  const { attention, attentionLimit } = w.pack.params.team;
  const more = attentionCost(w, { personId, companyId, kind });
  // Whoever comes to lead a company no longer pays for a plain seat on its board.
  const seat = kind === 'ceo' && rolesOf(w, personId).some((r) => isPost(r, companyId, 'director', null));
  const saved = seat && w.companies[companyId]?.ceoId !== personId ? attention.director : 0;
  return attentionOf(w, personId) + more - saved <= attentionLimit;
}
