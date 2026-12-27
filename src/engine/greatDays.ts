/** The days of a family that one remembers: which of all that the log tells of it are such. They stop time as what happens in the life of the player does, and are told on their own (worker/alerts.ts). */
import { isMinor, kinOf } from './kin';
import type { Id, News, Relation, World } from './types';

export type GreatDayKind = 'death' | 'myWedding' | 'birth' | 'childWedding' | 'grandchild' | 'greatHouse';

/** Whose death is one: not that of an uncle, nor of who the player has parted from. */
const NEAR: readonly (Relation | string)[] = ['parent', 'child', 'spouse', 'sibling', 'grandparent', 'grandchild', 'stepChild', 'stepParent'];

/** Which kind of great day it is that the entry tells; null for none. What somebody is to the player is as it was that day. */
export function greatDayOf({ kind, data }: Pick<News, 'kind' | 'data'>): GreatDayKind | null {
  switch (kind) {
    case 'relativeDied':
      return NEAR.includes(String(data.relation)) ? 'death' : null;
    case 'courtshipEnded':
      return data.why === 'died' ? 'death' : null;
    case 'married':
      return data.by === 'player' ? 'myWedding' : data.relation === 'child' ? 'childWedding' : null;
    case 'childCame':
      return data.how !== 'relative' ? 'birth' : data.relation === 'grandchild' ? 'grandchild' : null;
    case 'houseRose':
      return data.first === 1 ? 'greatHouse' : null;
    default:
      return null;
  }
}

/** Whether a child of the player's lives with them: until they are of age, and then, unless they go to live by themselves, as long as they study and for some years unless they marry. */
export function livesAtHome(w: World, childId: Id): boolean {
  const child = w.persons[childId];
  if (w.player == null || child === undefined || child.deathDay !== null || !kinOf(w, w.playerId!).children.includes(childId)) return false;
  if (isMinor(w, childId)) return true;
  if (w.pack.lifeEvents.some(({ id, leavesHome }) => leavesHome === true && w.player!.lifeLast[`${id}:${childId}`] !== undefined)) return false;
  return child.upbringing !== undefined || (child.wed === undefined && w.day - child.birthDay < HOME_UNTIL * 365.2425);
}
/** At this age nobody lives with their parents any more, even if nothing was told of it. */
export const HOME_UNTIL = 28;
