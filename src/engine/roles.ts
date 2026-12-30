/**
 * Who holds which post: the index by person of what companies say (`ceoId`,
 * `execs`, `board`), and what the posts cost in attention. This is the only
 * module that writes `World.roles`. A post that ends is noted in the career of who held
 * it, and each has taught them something by then.
 */
import { learn, startCareer } from './abilities';
import { companyAt, howMany, postsChanged, postsHeld, tallyOfPosts } from './beside';
import { dayFromIso, ymd } from './calendar';
import { meet, meetThoseOf, noteCareer } from './careers';
import { healthAttention } from './health';
import { publicAttention } from './publicLife';
import { holdingAttention, isHolding } from './holdings';
import { isMinor } from './kin';
import { lifeAttention } from './lifeEvents';
import { placedLesson } from './placing';
import { studyAttention, studyDays } from './study';
import { leverOf } from './traits';
import { ABILITIES } from './types';
import type { Ability, Company, Day, ExecArea, Id, Role, RoleKind, Seat, Stage, World } from './types';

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
  return postsHeld(w, personId) ?? NONE;
}

/** Whether time stops for an offer of work: as the player has chosen, or else as long as they have no post at all. */
export const pausesForOffers = (w: World): boolean =>
  w.settings.pauseOnOffers ?? (w.playerId !== null && rolesOf(w, w.playerId).length === 0);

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
  postsChanged(w, personId);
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
  if (!stays) creditExperience(w, personId, [posts[at]!]);
  if (company !== undefined) noteCareer(w, posts[at]!, company);
  if (posts.length > 1) posts.splice(at, 1);
  else delete w.roles[personId];
  postsChanged(w, personId);
}

/** Drops every post held in the company by the people it names (CEO, executives, directors). */
export function clearCompanyRoles(w: World, c: Company): void {
  const people = new Set([c.ceoId]);
  for (const exec of Object.values(c.execs)) if (exec !== null) people.add(exec.personId);
  for (const seat of c.board?.seats ?? []) people.add(seat.personId);
  for (const personId of people) {
    const posts = w.roles[personId];
    if (posts === undefined) continue;
    const ending = posts.filter((role) => role.companyId === c.id);
    creditExperience(w, personId, ending);
    for (const role of ending) noteCareer(w, role, c);
    const kept = posts.filter((r) => r.companyId !== c.id);
    if (kept.length === 0) delete w.roles[personId];
    else w.roles[personId] = kept;
    postsChanged(w, personId);
  }
}

const HARD_STAGES: readonly Stage[] = ['idea', 'seed', 'early'];

/** The first of January of each year asked about so far: a few, asked for thousands of times. */
const yearStarts = new Map<number, Day>();

function yearStart(day: Day): Day {
  const { y } = ymd(day);
  let start = yearStarts.get(y);
  if (start === undefined) yearStarts.set(y, start = dayFromIso(`${y}-01-01`));
  return start;
}

/** What a post teaches in one ability in a year at it: a part of the distance left, since a day. */
interface Lesson {
  ability: Ability;
  part: number;
  /** How much more it teaches as the first of all the posts somebody has: that of one post alone counts. */
  asFirst: number;
  since: Day;
  /** In a young company, or one in trouble, the same time teaches more. */
  isHard: boolean;
}

/**
 * What the post teaches. A seat on a board or a chair has a rate of its own if it is the post
 * that teaches most; beside another it adds only the part of what a CEO learns that the
 * attention it takes is of a CEO's. The days before a Chair was elected count as those of a
 * plain seat.
 */
function lessonsOf(w: World, { personId, companyId, kind, area, sinceDay }: Role): Lesson[] {
  const { abilities: { experienceY }, team: { attention } } = w.pack.params;
  const c = companyAt(w, companyId);
  // Who has a group does no work there that teaches anything: it is done in its companies.
  if (c !== undefined && isHolding(c)) return [];
  const isHard = c !== undefined && (HARD_STAGES.includes(c.stage) || c.distressMonths > 0);
  const lesson = (ability: Ability, part: number, asFirst = 0, since = sinceDay): Lesson =>
    ({ ability, part, asFirst, since, isHard });
  const [seat, chair] = [attention.director, attention.chair].map((points) => experienceY.ceo * points / attention.ceo) as [number, number];
  const sitting = lesson('lead', seat, experienceY.director - seat);
  switch (kind) {
    case 'cLevel':
      return [lesson(area!, experienceY.cLevel), lesson('lead', experienceY.cLevelLead)];
    case 'ceo':
      return [
        lesson('lead', experienceY.ceo),
        ...ABILITIES.filter((ability) => ability !== 'lead' && c !== undefined && c.execs[ability] === null)
          .map((ability) => lesson(ability, experienceY.ceoVacantArea)),
      ];
    case 'director':
      return [sitting];
    case 'chair': {
      const elected = c?.board?.chairId === personId ? c.board.chairSinceDay ?? sinceDay : sinceDay;
      // The chair takes the place of the seat: what it adds to it, and the greater rate as the first.
      return [sitting, lesson('lead', chair - seat, experienceY.chair - chair, elected)];
    }
    case 'shareholder':
      return [];
  }
}

/**
 * A day of lessons in one ability: the post that teaches most as the first, the others by their
 * part; never more than a whole post of its kind teaches (`most`), the hardest counted first.
 * One post more never makes it less.
 */
function dayOf(lessons: readonly Lesson[], most: number, hard: number): number {
  const sum = (isHard: boolean) => lessons.reduce((total, one) => total + (one.isHard === isHard ? one.part : 0), 0);
  const [hardParts, otherParts] = [sum(true), sum(false)];
  return lessons.reduce((best, first) => {
    const fromHard = Math.min(most, hardParts + (first.isHard ? first.asFirst : 0));
    return Math.max(best, hard * fromHard + Math.min(most - fromHard, otherParts + (first.isHard ? 0 : first.asFirst)));
  }, 0);
}

/** What those posts, held together, have taught in the ability from `from`, 1 January, or since each began, to today. */
function taughtBy(lessons: readonly Lesson[], w: World, ability: Ability, from: Day): number {
  const { ceo, cLevel, hard } = w.pack.params.abilities.experienceY;
  const most = ability === 'lead' ? ceo : cLevel;
  const about = lessons.filter((one) => one.ability === ability && one.since < w.day);
  if (about.length === 0) return 0;
  const starts = [...new Set(about.map(({ since }) => Math.max(from, since)))].sort((a, b) => a - b);
  let sum = 0;
  starts.forEach((start, i) => {
    sum += dayOf(about.filter(({ since }) => since <= start), most, hard) * ((starts[i + 1] ?? w.day) - start);
  });
  return sum / (yearStart(from + 366) - from);
}

/** What their posts have been worth to them on average since `from`, with those they hold today: less on the days they followed a course. */
function focusSince(w: World, personId: Id, from: Day): number {
  const spans = studyDays(w, personId, from);
  const { attentionLimit } = w.pack.params.team;
  // Of what life and health take for a month or two only today's is known: it weighs on what they do, and would say nothing of their year.
  const life = lifeAttention(w, personId) + healthAttention(w, personId);
  if (spans.length === 0) return life === 0 ? focusOf(w, personId) : Math.min(1, attentionLimit / (attentionOf(w, personId) - life));
  const others = attentionOf(w, personId) - studyAttention(w, personId) - life;
  const lost = spans.reduce((sum, { days, attention }) => sum + days * (Math.min(1, attentionLimit / others) - Math.min(1, attentionLimit / (others + attention))), 0);
  return Math.min(1, attentionLimit / others) - lost / (w.day - from);
}

/**
 * What the posts that end, all of the same person, have taught them since `from`: what all
 * their posts have together, less what those they keep have, which is counted when they end or
 * the year does. So a year teaches the same in whatever order they leave, and never more than
 * one whole post; and less to whoever has more to do than anybody can.
 */
function creditFrom(w: World, personId: Id, ending: readonly Role[], from: Day): void {
  const all = rolesOf(w, personId);
  const before = all.flatMap((role) => lessonsOf(w, role));
  // At the end of a year they are all counted, and nothing is kept.
  const after = ending === all ? [] : all.filter((role) => !ending.includes(role)).flatMap((role) => lessonsOf(w, role));
  const focus = focusSince(w, personId, from);
  for (const ability of ABILITIES) {
    const part = taughtBy(before, w, ability, from) - taughtBy(after, w, ability, from);
    if (part > 0) learn(w, personId, ability, focus * part * placedLesson(w, personId));
  }
}

/** Experience of posts of one person that end today, which they still hold: since the last 1 January, or their first day if later. */
function creditExperience(w: World, personId: Id, ending: readonly Role[]): void {
  if (w.pack.params.abilities.grows) creditFrom(w, personId, ending, yearStart(w.day));
}

/** Each 1 January, before anybody leaves a post that day: what the year just ended has taught to whoever holds one. */
export function stepExperienceYear(w: World): void {
  if (!w.pack.params.abilities.grows) return;
  const from = yearStart(w.day - 1);
  // Each on their own: the order of the people does not matter.
  for (const key in w.roles) creditFrom(w, Number(key), rolesOf(w, Number(key)), from);
}

/**
 * Points a post costs that person: what the table says, more for a CEO for each
 * empty first-level post of the company, and nothing for a plain director's seat
 * on the board of the company the person leads. `moreVacant`: posts there that they would leave empty.
 */
export function attentionCost(
  w: World, role: Pick<Role, 'personId' | 'companyId' | 'kind'>, moreVacant = 0,
): number {
  const { attention, attentionPerVacantPost } = w.pack.params.team;
  // Of most posts nothing else has to be known.
  if (role.kind === 'cLevel' || role.kind === 'chair') return weighsOn(w, role.personId, attention[role.kind]);
  const c = companyAt(w, role.companyId);
  if (role.kind === 'director' && c?.ceoId === role.personId) return 0;
  if (role.kind !== 'ceo' || c === undefined) return weighsOn(w, role.personId, attention[role.kind]);
  if (isHolding(c)) return weighsOn(w, role.personId, holdingAttention(w, role.personId, c));
  let vacant = moreVacant;
  for (const area in c.execs) if (c.execs[area as ExecArea] === null) vacant += 1;
  return weighsOn(w, role.personId, attention.ceo + attentionPerVacantPost * vacant);
}

/**
 * What so many points of a post are to that person, whole: more or less for the player, by character. For the others what the
 * table says, for everybody reads it on their page: how well they stand it shows only in their work (`leadSkill`).
 */
export function weighsOn(w: World, personId: Id, points: number): number {
  return personId === w.playerId ? Math.round(points * (1 + leverOf(w, personId, 'attention', null))) : points;
}

/** The points of all their posts, of the course they follow, of what life takes of them, and of the profile they see to. */
export function attentionOf(w: World, personId: Id): number {
  const { attention } = w.pack.params.team, tally = tallyOfPosts(w, personId);
  // Whoever leads no company, nearly everybody: so many posts of each kind, each of which takes the same wherever it is.
  if (personId !== w.playerId && howMany(tally, 'ceo') === 0 && Number.isInteger(attention.cLevel + attention.chair + attention.director)) {
    return studyAttention(w, personId) + howMany(tally, 'cLevel') * attention.cLevel + howMany(tally, 'chair') * attention.chair + howMany(tally, 'director') * attention.director;
  }
  let points = studyAttention(w, personId) + lifeAttention(w, personId) + healthAttention(w, personId) + publicAttention(w, personId);
  for (const role of rolesOf(w, personId)) points += attentionCost(w, role);
  return points;
}

/** What the operative posts of the person are worth, 0..1: less beyond the limit, in proportion. */
export function focusOf(w: World, personId: Id): number {
  return Math.min(1, w.pack.params.team.attentionLimit / attentionOf(w, personId));
}

/** Whether taking the post keeps the person within the limit; always true for the player. */
export function canTake(w: World, personId: Id, kind: RoleKind, companyId: Id): boolean {
  // Whoever is not of age owns and votes, and somebody they send sits for them (R225): asked here, where every post is given.
  if (isMinor(w, personId)) return false;
  if (personId === w.playerId) return true;
  const { attention, attentionLimit } = w.pack.params.team;
  const more = attentionCost(w, { personId, companyId, kind });
  // Whoever comes to lead a company no longer pays for a plain seat on its board.
  const seat = kind === 'ceo' && rolesOf(w, personId).some((r) => isPost(r, companyId, 'director', null));
  const saved = seat && w.companies[companyId]?.ceoId !== personId ? attention.director : 0;
  return attentionOf(w, personId) + more - saved <= attentionLimit;
}
