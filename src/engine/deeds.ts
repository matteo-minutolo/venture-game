/**
 * The few things of a life that posts do not tell and the world would forget: never changed or dropped once written, so that whoever
 * reads them finds the same while somebody lives and after. Nothing in the world reads them. As few as can be, for there are twenty
 * thousand people: who founded a company is written only when their shares no longer say it (see captable.ts and memory.ts).
 */
import { setExtra } from './columns';
import type { Company, Day, Deed, DeedKind, Id, World } from './types';

/** How many are kept of anybody, and of the player: the first ones, for a line that has been told must not go. */
export const MOST_DEEDS = 8;
export const MOST_OF_PLAYER = 60;

/** Of the player alone: what the others did is told by their posts. */
const OF_PLAYER: readonly DeedKind[] = ['hired', 'soldOut'];
/** Of everybody but the player, of whom their own news and `PlayerState.founded` tell it. */
const OF_OTHERS: readonly DeedKind[] = ['founded', 'led'];
/** Told once for each company. */
const ONCE: readonly DeedKind[] = ['founded', 'soldOut'];
/** What comes after the kind and the day. A small company and its name are forgotten some years after it ends: of `led` only the day is kept, and of the few of the player the name too. */
export const PARTS: Record<DeedKind, 0 | 1 | 2> = { founded: 1, led: 0, listed: 1, hired: 2, soldOut: 1 };

/** Somebody has done that, today unless told; nothing if it is not kept of them. */
export function noteDeed(w: World, personId: Id, kind: DeedKind, { id, name }: Company, day: Day = w.day): void {
  const person = w.persons[personId];
  if (person === undefined || (person.isPlayer ? OF_OTHERS : OF_PLAYER).includes(kind)) return;
  const deeds = person.deeds ?? [];
  if (deeds.length >= (person.isPlayer ? MOST_OF_PLAYER : MOST_DEEDS)) return;
  // How they began: the first company they led, unless they are known to have founded one.
  if (kind === 'led' && deeds.some(([one]) => one === 'founded' || one === 'led')) return;
  if (ONCE.includes(kind) && deeds.some(([one, , company]) => one === kind && company === id)) return;
  setExtra(person, 'deeds', [...deeds, [kind, day, ...[id, name].slice(0, PARTS[kind])] as Deed]);
}
