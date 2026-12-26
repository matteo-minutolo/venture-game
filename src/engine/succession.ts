/**
 * Who is played becomes somebody else. `passOn` is the only place where `playerId` changes; what it does to every field there is, passage.ts says. A death takes the last hours of its day: who has died is
 * still `playerId` until all else is done, then what they had is divided (`buryDead`, tick.ts), and it waits for the player to say as whom they go on (`World.passing`).
 */
import type { Cents, CommandResult, EstatePart, Head, Id, PassageCommand, World } from './types';

/** Whether who is played has died today, and nothing has been done about it yet. */
export const isHeadDead = (w: World): boolean => w.playerId !== null && w.passing === null && w.dynasty?.ended === undefined && w.player?.gameOver === false && w.persons[w.playerId]!.deathDay !== null;

/** Whether that person has been played, or is. */
export const hasBeenPlayed = (w: World, id: Id): boolean => w.dynasty?.heads.some(({ personId }) => personId === id) ?? false;

/**
 * Who could be gone on as, the first offered first: whom the will says, the eldest child of age, the eldest child, who they were married to, brothers and sisters, nephews, any other relative who thinks no
 * ill of them; of those who have had something, if anybody has. STUB of Task 16.
 */
export function heirsToPlay(w: World, deadId: Id, parts: readonly EstatePart[]): Id[] {
  void [w, deadId, parts];
  return [];
}

/**
 * Before anything is divided: what waits for the dead, or for who retires, is closed in one message (`affairsClosed`), and money set aside is theirs again: listings, offers and bids, those through a holding too,
 * promises to rounds, life cards; shares that came with a post are no more to be given back; who had been chosen for a post is nobody's choice any more. Votes are closed by `closeMotionsOf` (governance.ts).
 * STUB of Task 16.
 */
export function closeAffairs(w: World, personId: Id): void {
  void [w, personId];
}

/** Their estate is settled: it is asked as whom to go on; or, with nobody left, the dynasty has ended (`endDynasty`, dynastyStory.ts). STUB of Task 16. */
export function openPassing(w: World, deadId: Id, parts: readonly EstatePart[]): void {
  void [w, deadId, parts];
  throw new Error('somebody who is played has died, and nobody can go on yet (Task 16)');
}

/**
 * From now on `heirId` is played: the heads, `playerId` and `isPlayer`, and field by field what passage.ts says, first of all what is worked out otherwise for who is played, written of both as it is today
 * (`ownStudies`, `giftsOf`, `traitsOf`, `startCareer`). The one before is let go, if dead (`letGoOfDead`), or goes on living as anybody else. STUB of Task 16.
 */
export function passOn(w: World, heirId: Id, why: Exclude<Head['why'], 'founded'>): void {
  void [w, heirId, why];
  throw new Error('nobody can go on as anybody yet (Task 16)');
}

/** The next day begins, and the player has not said: they go on as the first of those who may be. STUB of Task 16. */
export function goOnAsFirst(w: World): void {
  void w;
  throw new Error('nobody can go on as anybody yet (Task 16)');
}

/** STUB of Task 16, for all three: `chooseHeir` while `passing` waits; `retire`, which is a death without the death (the same division, the same tax, and the retired goes on living). */
export function carryOutPassage(w: World, playerId: Id, cmd: PassageCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** What the house costs a month from the second of those played on: a part of the cash above so much (`EstateParams.passage`). STUB of Task 16. */
export function houseCostM(w: World): Cents {
  void w;
  return 0;
}
