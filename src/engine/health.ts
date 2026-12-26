/** The health of the player and of who lives with them: what they feel, how they are looked after, and how it ends. STUBS of Task 6, but for what is read. */
import { householdOf } from './kin';
import type { Cents, CommandResult, HealthCommand, Id, World } from './types';

/**
 * Whether their death is for `stepHealthMonth` to decide, with a sign long before, and not for the draw of each 1 January (people.ts), which they take all the same if
 * they are of the world: how many people take it must not change who else dies. STUB of Task 6: of nobody.
 */
export function ownsDeath(w: World, id: Id): boolean {
  void [w, id];
  return false;
}

/** Each first of the month: what begins, what is over, and who dies today, ascending: the caller buries them (see tick.ts). STUB of Task 6: nothing, and nobody. */
export function stepHealthMonth(w: World): Id[] {
  void w;
  return [];
}

/** STUB of Task 6: nothing may be asked yet. */
export function carryOutHealth(w: World, playerId: Id, cmd: HealthCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** The points that illness takes of the attention of the player; of nobody else: who is run by the game would be left with more posts than time. */
export const healthAttention = (w: World, id: Id): number => (id !== w.playerId ? 0
  : w.persons[id]?.ills?.reduce((sum, ill) => sum + w.pack.params.health.conditions[ill.id].attention, 0) ?? 0);

/** What a month of care costs the player, for themself and for who lives with them. */
export const careCostM = (w: World): Cents => householdOf(w).reduce((sum, id) =>
  sum + (w.persons[id]?.ills ?? []).reduce((all, { care }) => all + w.pack.params.health.care[care].costM, 0), 0);
