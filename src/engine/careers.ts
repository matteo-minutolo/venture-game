/**
 * What is worth telling of the posts people have held: `World.careers` for the living,
 * `Past.posts` for the dead. A post is noted when it ends, if the company was listed or
 * established, or one the player has held. Noting draws nothing at random, and only the
 * rules on who has just left a post read it: they are still bound by it (`mayTrade`, `seatBackFrom`).
 */
import { nextQuarterStart } from './calendar';
import { foundedOf } from './founded';
import { isHoldingId } from './holdingIds';
import type { Company, Day, Id, PastPost, Role, World } from './types';

/** Posts kept for each person: beyond them, the least important goes first. */
export const MAX_POSTS = 8;
/** For the player, those that have just ended are kept besides, however small: more than anybody has the attention for at once. */
export const MAX_PLAYER_POSTS = 40;
/** The longest quarter: a post binds whoever left it until the votes of the meeting that opens the next. */
const QUARTER_DAYS = 92;

/** A company everybody has heard of: listed, or established. */
export function isMajor(c: Company): boolean {
  return c.listed || c.stage === 'mature' || c.stage === 'decline';
}

const WEIGHT: Record<Role['kind'], number> = { ceo: 4, chair: 3, cLevel: 2, director: 1, shareholder: 0 };
/** Leading a small company comes before sitting on the board of a large one. */
const weightOf = ({ kind, major }: PastPost) => 2 * WEIGHT[kind] + (major && (kind === 'ceo' || kind === 'chair') ? 4 : major ? 1 : 0);

export function postOf({ personId, kind, area, sinceDay }: Role, c: Company, to: Day): PastPost {
  const chairSince = kind === 'chair' && c.board?.chairId === personId ? c.board.chairSinceDay : null;
  return { companyId: c.id, companyName: c.name, kind, area, from: sinceDay, to, major: isMajor(c), ...(chairSince !== null && { chairSince }) };
}

/** The most important first, the latest first among equals, never more than `MAX_POSTS`. */
export function mostImportant(posts: readonly PastPost[]): PastPost[] {
  return [...posts].sort((a, b) => weightOf(b) - weightOf(a) || b.to - a.to || a.companyId - b.companyId).slice(0, MAX_POSTS);
}

/**
 * Each post once, to its last day. Who is made Chair and goes back to a plain seat has
 * been a director since the same day twice: a single stretch, for who reads it.
 */
export function eachOnce(posts: readonly PastPost[]): PastPost[] {
  return posts.filter((post) => !posts.some((other) => other.to > post.to
    && other.companyId === post.companyId && other.kind === post.kind && other.area === post.area && other.from === post.from));
}

/** Whether a post there is noted when somebody leaves it, and so goes on binding them, even if no setback waited for them. */
export const isNoted = (w: World, c: Company): boolean => isMajor(c) || w.player?.everHeld[c.id] !== undefined;

/** Whether it is, or was to its end, an idea or a seed of the player's own: anybody can name themselves the head of one, for a day. */
export function isNewborn(w: World, companyId: Id): boolean {
  const founded = foundedOf(w, companyId);
  return founded !== null && founded.grown !== true;
}

/** Not to lead a holding, which anybody can found and name themselves the head of. */
const isWork = (w: World, { kind, companyId }: Pick<PastPost, 'kind' | 'companyId'>) => (kind === 'ceo' || kind === 'cLevel') && !isHoldingId(companyId) && !isNewborn(w, companyId);

/** The same days, each once, in order. */
function merged(stretches: readonly [Day, Day][]): [Day, Day][] {
  const all: [Day, Day][] = [];
  for (const [from, to] of [...stretches].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    const last = all.at(-1);
    if (last !== undefined && from <= last[1]) last[1] = Math.max(last[1], to);
    else all.push([from, to]);
  }
  return all;
}

/** In the posts of the player that have ended; of a game of before, those that their career remembers. */
const workedBefore = (w: World): [Day, Day][] =>
  w.player?.worked ?? merged((w.careers[w.playerId!] ?? []).filter((post) => isWork(w, post)).map(({ from, to }) => [from, to]));

/** For how many days in all the player has led a company, or an area of one, today's posts included. One they founded counts from when it has grown. */
export function daysWorked(w: World): number {
  if (w.playerId === null) return 0;
  const today = (w.roles[w.playerId] ?? []).filter((role) => isWork(w, role)).map(({ sinceDay }): [Day, Day] => [sinceDay, w.day]);
  return merged([...workedBefore(w), ...today]).reduce((sum, [from, to]) => sum + to - from, 0);
}

/** Notes a post that ends today. Of whoever has died everything was written down on their day (see memory.ts). */
export function noteCareer(w: World, role: Role, c: Company): void {
  if (w.persons[role.personId]?.deathDay !== null) return;
  if (role.personId === w.playerId && w.player !== null && isWork(w, role)) w.player.worked = merged([...workedBefore(w), [role.sinceDay, w.day]]);
  const post = postOf(role, c, w.day);
  // Setbacks wait for the player alone; the card is closed only after this (see `tidySetbacks`).
  const card = role.personId === w.playerId ? Object.values(w.setbacks).find(({ companyId }) => companyId === c.id) : undefined;
  // What keeps the player from trading is remembered of any company.
  if (card === undefined && !isNoted(w, c)) return;
  if (card !== undefined) post.card = { id: card.id, until: card.deadlineDay };
  const posts = [...(w.careers[role.personId] ?? []), post];
  const kept = mostImportant(posts);
  if (role.personId === w.playerId) {
    // Only the player is asked whether they may trade: of the others nothing more has to be remembered.
    const stillBinds = ({ to }: PastPost) => w.day - to <= QUARTER_DAYS + w.pack.params.motionDays;
    kept.push(...posts.filter((post) => !kept.includes(post) && stillBinds(post)).sort((a, b) => b.to - a.to));
  }
  w.careers[role.personId] = kept.slice(0, MAX_PLAYER_POSTS);
}

/** What binds somebody for posts they have left: their own, and of who is played those of who was before them too (`PlayerState.bound`). */
export const postsLeft = (w: World, personId: Id): PastPost[] =>
  [...(w.careers[personId] ?? []), ...(personId === w.playerId ? w.player?.bound ?? [] : [])];

/** The posts that will keep whoever is played next from trading once the player leaves them today, those they have left already included: noted by the rules of `noteCareer`. */
export function bindingPosts(w: World): PastPost[] {
  const me = w.playerId!;
  const today = (w.roles[me] ?? []).flatMap((role): PastPost[] => {
    const c = w.companies[role.companyId];
    const card = c === undefined || role.kind === 'shareholder' ? undefined : Object.values(w.setbacks).find(({ companyId }) => companyId === c.id);
    return c === undefined || role.kind === 'shareholder' || (card === undefined && !isNoted(w, c)) ? [] : [{ ...postOf(role, c, w.day), ...(card !== undefined && { card: { id: card.id, until: card.deadlineDay } }) }];
  });
  return [...today, ...postsLeft(w, me)].filter(({ to, companyId }) => w.day < boundUntil(w, to) && w.companies[companyId] !== undefined).slice(0, MAX_PLAYER_POSTS);
}

/** Each month: those of who was played before that bind nobody any more are forgotten. */
export function tidyBound(w: World): void {
  const player = w.player;
  if (player?.bound === undefined) return;
  player.bound = player.bound.filter(({ to, companyId }) => w.day < boundUntil(w, to) && w.companies[companyId] !== undefined);
  if (player.bound.length === 0) delete player.bound;
}

/** Whoever left a post on that day is bound by it no more from this one on: the votes of the next meeting are over. */
export const boundUntil = (w: World, left: Day): Day => nextQuarterStart(left) + w.pack.params.motionDays;

/**
 * The first day on which somebody who has left their place on the board of the company may take a seat
 * there back from who sits in their right: after the votes of the next meeting, and so at most once a
 * quarter. Null if nothing is remembered: they may at once.
 */
export function seatBackFrom(w: World, personId: Id, companyId: Id): Day | null {
  const left = (w.careers[personId] ?? [])
    .filter((post) => post.companyId === companyId && (post.kind === 'director' || post.kind === 'chair'))
    .map((post) => post.to);
  return left.length === 0 ? null : boundUntil(w, Math.max(...left));
}

/** Notes that the player and somebody have had to do with each other; the first day counts. */
export function meet(w: World, personId: Id): void {
  if (w.player === null || personId === w.playerId || w.persons[personId] === undefined) return;
  w.player.met[personId] ??= w.day;
}

/** The player has come into the company, as a shareholder or on its board: they meet whoever runs it. */
export function meetThoseOf(w: World, c: Company): void {
  if (w.player === null) return;
  meet(w, c.ceoId);
  for (const exec of Object.values(c.execs)) if (exec !== null) meet(w, exec.personId);
  for (const seat of c.board?.seats ?? []) meet(w, seat.personId);
}
