/** The world as somebody would find it the day they come after who is played: carried out on a copy, by the very functions that will do it, to be looked at and thrown away. */
import { applyCommand } from './commands';
import { mayInherit } from './gifts';
import { copyToDieIn } from './groupPreview';
import { isMinor } from './kin';
import { leaveTo, retirementBlock } from './succession';
import { passHead } from './tick';
import type { EstatePart, Id, World } from './types';

/** On the day of a death, if they go on as that heir; null if they may not. */
export function dayAfterChoosing(w: World, heirId: Id): World | null {
  const after = copyToDieIn(w);
  return applyCommand(after, { c: 'chooseHeir', personId: heirId }).ok ? after : null;
}

/** If who is played retires today to that heir; null if they may not. */
export function dayAfterRetiring(w: World, heirId: Id): { after: World; parts: EstatePart[] } | null {
  if (retirementBlock(w) !== null || !mayInherit(w, w.playerId!, heirId) || isMinor(w, heirId)) return null;
  const after = copyToDieIn(w);
  return { after, parts: leaveTo(after, after.playerId!, heirId) };
}

/** All that is done when who is played dies, in a copy in which they are dead: what each has had; empty with nobody left, for whom the story has ended there (`Dynasty.ended`). */
export function die(after: World): EstatePart[] {
  passHead(after);
  return after.passing?.parts ?? [];
}

/** And the first who may be is gone on as: whoever that is; null for nobody. */
export function goOnAsFirst(after: World): Id | null {
  const heirId = after.passing?.playable[0] ?? null;
  if (heirId !== null) applyCommand(after, { c: 'chooseHeir', personId: heirId });
  return heirId;
}
