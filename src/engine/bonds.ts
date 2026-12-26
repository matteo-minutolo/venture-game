/**
 * What people keep in mind of each other. A note is written where the thing happens, by one line that calls `note`; what comes of
 * them all, an opinion, is worked out when it is asked for, and nobody asks yet. Kept only between people who are alive, and only
 * so much of it; nothing is stepped as time goes by.
 */
import { meet } from './careers';
import type { Bond, Id, Note, NoteKind, World } from './types';

/** How many people somebody keeps in mind, and how much of each. */
export const MOST_BONDS = 300;
export const MOST_NOTES = 8;
/** The most that a note weighs either way. */
export const MOST_WEIGHT = 100;

/** What each counts for on the day, for or against. Provisional: they are tuned when opinions begin to count. */
const WEIGHTS: Record<NoteKind, number> = {
  familyFriend: 25, votedWith: 6, votedAgainst: -6, savedCompany: 30, hired: 20, dismissed: -35, gaveShares: 25,
  fairDeal: 8, hardDeal: -12, pushedOut: -50, madeRich: 30, lostMoney: -25, keptWord: 15, brokeWord: -30, timeTogether: 8, event: 10,
};
export const NOTE_KINDS = Object.keys(WEIGHTS) as NoteKind[];

const isThere = (w: World, id: Id) => w.persons[id]?.deathDay === null;

const strength = ({ notes }: Bond) => notes.reduce((sum, [, , weight]) => sum + Math.abs(weight), 0);

/** The one of least weight, the oldest of many alike; -1 for none. */
function weakest<T>(all: readonly T[], weightOf: (one: T) => number): number {
  return all.reduce((least, one, i) => (least === -1 || weightOf(one) < weightOf(all[least]!) ? i : least), -1);
}

/**
 * `from` keeps in mind something that `to` has done to them or for them today, in the company if there is one. Nothing if either is no
 * person of this world, or no longer alive. Whoever has it about the player, or of whom the player has it, has met them.
 */
export function note(w: World, from: Id, to: Id, kind: NoteKind, companyId?: Id): void {
  if (from === to || !isThere(w, from) || !isThere(w, to)) return;
  if (from === w.playerId) meet(w, to);
  if (to === w.playerId) meet(w, from);
  const bonds = (w.bonds[from] ??= []);
  let bond = bonds.find((one) => one.to === to);
  if (bond === undefined) {
    if (bonds.length >= MOST_BONDS) {
      const free = bonds.filter(({ tie }) => tie === undefined);
      const [gone] = free.splice(weakest(free, strength), 1);
      // With so many friends there is no room for somebody new.
      if (gone === undefined) return;
      bonds.splice(bonds.indexOf(gone), 1);
    }
    bond = { to, since: w.day, notes: [] };
    bonds.push(bond);
  }
  const { notes } = bond;
  if (notes.length >= MOST_NOTES) notes.splice(weakest(notes, ([, , weight]) => Math.abs(weight)), 1);
  notes.push([kind, w.day, WEIGHTS[kind], companyId ?? null] satisfies Note);
}

/** Who has known the family of that person for years, by ascending id: the only thing of what others keep in mind that they are told. */
export const familyFriendsOf = (w: World, personId: Id): Id[] =>
  Object.keys(w.bonds).map(Number).filter((from) => isFamilyFriend(w, from, personId));

export const isFamilyFriend = (w: World, from: Id, to: Id): boolean =>
  w.bonds[from]?.some((bond) => bond.to === to && bond.notes.some(([kind]) => kind === 'familyFriend')) ?? false;

/** Somebody has died, or is no longer in the world: nobody keeps them in mind, nor do they anybody, and what the player had discovered of them goes. */
export function closeBondsOf(w: World, personId: Id): void {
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
