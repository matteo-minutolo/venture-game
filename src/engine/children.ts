/** The children of the player: how they come, what they are born with, and what forms as they grow. STUBS of Task 4. */
import { setExtra } from './columns';
import { kinOf } from './kin';
import { BIRTH_DRAW } from './kinIds';
import { bringKin } from './people';
import { hash01 } from './rng';
import type { Cents, ChildCommand, CommandResult, Day, FamilyBlock, Id, TraitId, World } from './types';
import type { ChildOffer } from './viewTypes';

/**
 * What somebody was born with for each ability, before what studies and traits add: what their children have from them. Never what they have become.
 * STUB of Task 4: what is written, or the average.
 */
export const bornOf = (w: World, id: Id): number[] => w.persons[id]?.gifts ?? Array.from({ length: 5 }, () => w.pack.params.abilities.birth.mean);

/**
 * Makes the child of those one or two people, of the player or of a relative: with what they are born with, their face, their character so far and their name, and written as theirs.
 * It tells nothing, and says nothing of how they are brought up. STUB of Task 4: somebody average, by the names of the pack.
 */
export function bearChild(w: World, parents: readonly Id[], birthDay: Day): Id {
  const u = (which: number) => hash01(w.seed, ...parents, BIRTH_DRAW, birthDay, which);
  const sex = u(0) < 0.5 ? 'm' : 'f';
  const [first] = parents.map((id) => w.persons[id]!);
  const names = sex === 'm' ? w.pack.names.male : w.pack.names.female;
  const { id } = bringKin(w, {
    familyId: first!.familyId, firstName: names[Math.floor(u(1) * names.length)]!, lastName: first!.lastName, sex, birthDay,
    traits: [], gifts: Array.from({ length: 5 }, () => w.pack.params.abilities.birth.mean), kin: { parents: [...parents], partners: [], children: [] },
  });
  for (const parent of parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
  return id;
}

/** Why the player may not have a child now with who they are married to; null if they may. STUB of Task 4. */
export function childBlock(w: World): FamilyBlock | null {
  return w.playerId !== null && w.persons[w.playerId]?.wed === undefined ? 'notWed' : 'onlyAdoption';
}

/** The children who may be adopted this year. STUB of Task 4: none. */
export function adoptable(w: World): ChildOffer[] {
  void w;
  return [];
}

/** STUB of Task 4: nothing may be asked yet. */
export function carryOutChild(w: World, playerId: Id, cmd: ChildCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** Each first of the month: who is born to the player, and who comes to the age of a trait or is eighteen. STUB of Task 4. */
export function stepChildrenMonth(w: World): void {
  void w;
}

/** Something that has happened forms the character of a child of the player's (of a card, too). STUB of Task 4: nothing. */
export function formTrait(w: World, childId: Id, trait: TraitId): void {
  void [w, childId, trait];
}

/** What the children who live with the player cost a month, but for their school. STUB of Task 4: nothing. */
export function childrenCostM(w: World): Cents {
  void w;
  return 0;
}
