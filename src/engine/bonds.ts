/**
 * What people keep in mind of each other. A note is written where the thing happens, by one line that calls `note`; what comes of
 * them all, an opinion, is worked out when it is asked for. Kept only between people who are alive, and only
 * so much of it; nothing is stepped as time goes by. In a game begun before characters nobody keeps anything in mind until the
 * player has chosen one, as traits count for nobody until then (R160): asked here, and by no caller.
 */
/* eslint-disable @typescript-eslint/no-unused-vars -- until the stubs have their rules */
import { meet } from './careers';
import { countIn } from './traits';
import type { Ability, Bond, Cents, CommandResult, Day, GestureBlock, GestureCommand, GestureKind, Id, Note, NoteKind, Tie, World } from './types';
import { addWorkNews } from './workIds';

/** How many people somebody keeps in mind, and how much of each. */
export const MOST_BONDS = 300;
export const MOST_NOTES = 8;
/** The most that a note weighs either way. */
export const MOST_WEIGHT = 100;

const isThere = (w: World, id: Id) => w.persons[id]?.deathDay === null;

const strength = ({ notes }: Bond) => notes.reduce((sum, [, , weight]) => sum + Math.abs(weight), 0);

/** The one of least weight, the oldest of many alike; -1 for none. */
function weakest<T>(all: readonly T[], weightOf: (one: T) => number): number {
  return all.reduce((least, one, i) => (least === -1 || weightOf(one) < weightOf(all[least]!) ? i : least), -1);
}

/** The bond that `from` has with `to`, made if there is none: in place of the weakest without a tie if they have too many; null if they all have one. */
function bondBetween(w: World, from: Id, to: Id): Bond | null {
  const bonds = (w.bonds[from] ??= []);
  const known = bonds.find((one) => one.to === to);
  if (known !== undefined) return known;
  if (bonds.length >= MOST_BONDS) {
    const free = bonds.filter(({ tie }) => tie === undefined);
    const gone = free[weakest(free, strength)];
    if (gone === undefined) return null;
    bonds.splice(bonds.indexOf(gone), 1);
  }
  const bond: Bond = { to, since: w.day, notes: [] };
  bonds.push(bond);
  return bond;
}

/**
 * `from` keeps in mind something that `to` has done to them or for them today, in the company if there is one. Nothing if either is no
 * person of this world, or no longer alive. Whoever has it about the player, or of whom the player has it, has met them. An `event` weighs what the
 * life card it comes from says.
 */
export function note(w: World, from: Id, to: Id, kind: NoteKind, companyId?: Id, event?: { weight: number; cardId: string }): void {
  if (from === to || !isThere(w, from) || !isThere(w, to) || !countIn(w)) return;
  if (from === w.playerId) meet(w, to);
  if (to === w.playerId) meet(w, from);
  const bond = bondBetween(w, from, to);
  // With so many friends there is no room for somebody new.
  if (bond === null) return;
  const { notes } = bond;
  if (notes.length >= MOST_NOTES) notes.splice(weakest(notes, ([, , weight]) => Math.abs(weight)), 1);
  const weight = event?.weight ?? w.pack.params.bonds.weights[kind];
  notes.push([kind, w.day, weight, companyId ?? null, ...(event === undefined ? [] : [event.cardId])] as Note);
}

/** One of the reasons of an opinion; `character` and `fame` come from who they are and not from what has happened. */
export interface OpinionReason { kind: NoteKind | 'character' | 'fame'; value: number; day: Day | null; companyId: Id | null; /** Of an `event`, the life card. */ cardId: string | null }

/** What somebody thinks of somebody else, whole, from -100 to 100: the sum of `reasonsOf`. STUB of Task 16: nothing. */
export function opinionOf(_w: World, _from: Id, _to: Id): number {
  return 0;
}

/** Why, the weightiest first: how their characters go together, and each note for what is left of it today. STUB of Task 16: none. */
export function reasonsOf(_w: World, _from: Id, _to: Id): OpinionReason[] {
  return [];
}

/**
 * How inclined somebody is towards somebody else, -1..1: what they think of them, and how much more famous the other is. 0 for the opinion of who has
 * never met them, for a fund and a company but for awe, and where relations count for nothing. STUB of Task 16: 0; Task 19 asks for it.
 */
export function tiltOf(_w: World, _personId: Id, _towards: Id): number {
  return 0;
}

/** What is added to what somebody learns in that ability by having a mentor who teaches it, as a part of it: `learn` (abilities.ts) asks. STUB of Task 16: 0. */
export function mentorHelp(_w: World, _personId: Id, _ability: Ability): number {
  return 0;
}

/** Why a tie began or ended; `died`: with who had it. */
export type TieWhy = 'card' | 'gesture' | 'died';

/** What that person is to the player, since when, and what they teach them or learn; null for nothing. */
export function tieWith(w: World, personId: Id): { tie: Tie; since: Day; teaches?: Ability } | null {
  const bond = w.playerId === null ? undefined : w.bonds[personId]?.find(({ to }) => to === w.playerId);
  if (bond?.tie === undefined) return null;
  return { tie: bond.tie, since: bond.tieSince!, ...(bond.teaches !== undefined && { teaches: bond.teaches }) };
}

const REVERSE: Record<Tie, Tie> = { friend: 'friend', rival: 'rival', mentor: 'pupil', pupil: 'mentor' };

/** The ties of anybody, seen from them, by ascending id of the other: all of them are with the player. */
export function tiesOf(w: World, personId: Id): { personId: Id; tie: Tie }[] {
  if (personId !== w.playerId) {
    const theirs = tieWith(w, personId);
    return theirs === null || w.playerId === null ? [] : [{ personId: w.playerId, tie: REVERSE[theirs.tie] }];
  }
  return Object.keys(w.bonds).map(Number).flatMap((id) => {
    const theirs = tieWith(w, id);
    return theirs === null ? [] : [{ personId: id, tie: theirs.tie }];
  });
}

const tellTie = (w: World, personId: Id, tie: Tie, how: 'made' | 'ended', why: TieWhy): void =>
  addWorkNews(w, { kind: 'tieChanged', companyId: null, personId, data: { tie, how, why } }, true);

/**
 * That person becomes something to the player, or nothing any more if `tie` is null, and the player is told. Only one mentor at a time. Whether it
 * did; whether they may, by what they think of each other, is for who asks (`params.bonds.ties`).
 */
export function setTie(w: World, personId: Id, tie: Tie | null, why: TieWhy, teaches?: Ability): boolean {
  const { playerId } = w;
  if (playerId === null || personId === playerId || !isThere(w, personId) || !countIn(w)) return false;
  const before = tieWith(w, personId);
  if (before?.tie === (tie ?? undefined) || (tie === 'mentor' && tiesOf(w, playerId).some((one) => one.tie === 'mentor'))) return false;
  const bond = bondBetween(w, personId, playerId);
  if (bond === null) return false;
  if (before !== null) {
    delete bond.tie;
    delete bond.tieSince;
    delete bond.teaches;
    tellTie(w, personId, before.tie, 'ended', why);
  }
  if (tie === null) return true;
  Object.assign(bond, { tie, tieSince: w.day, ...((tie === 'mentor' || tie === 'pupil') && teaches !== undefined && { teaches }) });
  meet(w, personId);
  tellTie(w, personId, tie, 'made', why);
  return true;
}

/** Something the player may ask of somebody today, or why not; said to them whole, but for how it is likely to end, in a word. */
export interface Gesture {
  how: GestureKind;
  /** As in `GestureCommand`. */
  ability: Ability | null;
  via: Id | null;
  cost: Cents;
  /** Points of attention, for so many months. */
  attention: number;
  months: number;
  likely: 'likely' | 'open' | 'risky';
  block: GestureBlock | 'insufficientCash' | null;
}

/** What the player may ask of that person, in the order of `GESTURE_KINDS`; none of the dead, of themself, and where relations count for nothing. STUB of Task 16: none. */
export function gesturesFor(_w: World, _personId: Id): Gesture[] {
  return [];
}

/** Asks it. What they answer is drawn once for the day and told by the news (`approached`). STUB of Task 16: refuses. */
export function carryOutGesture(_w: World, _playerId: Id, _cmd: GestureCommand): CommandResult {
  return { ok: false, error: 'notAllowed' };
}

/** Who has known the family of that person for years, by ascending id: the only thing of what others keep in mind that they are told. */
export const familyFriendsOf = (w: World, personId: Id): Id[] =>
  Object.keys(w.bonds).map(Number).filter((from) => isFamilyFriend(w, from, personId));

export const isFamilyFriend = (w: World, from: Id, to: Id): boolean =>
  w.bonds[from]?.some((bond) => bond.to === to && bond.notes.some(([kind]) => kind === 'familyFriend')) ?? false;

/** Somebody has died, or is no longer in the world: nobody keeps them in mind, nor do they anybody, and what the player had discovered of them goes. */
export function closeBondsOf(w: World, personId: Id): void {
  const lost = tieWith(w, personId);
  if (lost !== null && !w.player!.gameOver) tellTie(w, personId, lost.tie, 'ended', 'died');
  delete w.bonds[personId];
  delete w.player?.knownTraits[personId];
  for (const key in w.bonds) {
    const from = Number(key);
    const left = w.bonds[from]!.filter(({ to }) => to !== personId);
    if (left.length === 0) delete w.bonds[from];
    else if (left.length < w.bonds[from]!.length) w.bonds[from] = left;
  }
}

/** What must hold of them: only between people who are alive, each once. And the same of those whose traits the player knows. */
export function checkBonds(w: World, report: (problem: string) => void): void {
  for (const [key, bonds] of Object.entries(w.bonds)) {
    if (!isThere(w, Number(key))) report(`bonds of person ${key}: dead or missing`);
    if (bonds.length === 0 || bonds.length > MOST_BONDS) report(`bonds of person ${key}: ${bonds.length} of them`);
    if (new Set(bonds.map(({ to }) => to)).size < bonds.length) report(`bonds of person ${key}: two with the same person`);
    for (const { to } of bonds) if (to === Number(key) || !isThere(w, to)) report(`bond of person ${key} with ${to}: with themself, or dead or missing`);
  }
  for (const key in w.player?.knownTraits) {
    if (Number(key) === w.playerId || !isThere(w, Number(key))) report(`knownTraits of person ${key}: the player, or dead or missing`);
  }
}
