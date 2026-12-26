/**
 * Who has which traits, what each of them moves, and what others know of it. The catalogue is in the data pack (`TraitDef`),
 * its words in the interface. Of whoever has none written down they are worked out from the seed, their id and that of
 * their family, and take no room in a save. No trait is ever told that has not been discovered: neither here
 * nor by a refusal, an order or a figure that depends on it.
 */
/* eslint-disable @typescript-eslint/no-unused-vars -- until the stubs have their rules */
import type { Lever } from './characterPack';
import type { Id, TraitId, World } from './types';

/** Why life has given somebody a trait: a company of theirs failed; somebody they counted on let them down; somebody taught them. */
export type GainWhy = 'failure' | 'betrayal' | 'teacher';

/**
 * The traits of somebody, in the order in which others discover them; empty for nobody and for the dead. Hidden: a view asks `traitsSeen`.
 * STUB of Task 6: only what is written down.
 */
export function traitsOf(w: World, personId: Id): TraitId[] {
  return w.persons[personId]?.traits ?? [];
}

/**
 * How far that lever of theirs moves what it is about, in the units of `TraitParams.levers`: above zero one way, below it the other,
 * the same for both ways, and never more than once however many traits pull there. 0 for whoever has no such trait, for nobody, for a
 * fund or a company; and where traits do not count (`TraitParams.reach`), which is asked here and by no caller: `companyId` is the
 * company it is about, null for none. STUB of Task 6: always 0.
 */
export function leverOf(_w: World, _personId: Id, _lever: Lever, _companyId: Id | null): number {
  return 0;
}

/**
 * What the observer has discovered, in the order of `traitsOf`, and whether there is more to discover: of themself everything, of the
 * others what `TraitParams.seen` says and what the player already knew (`PlayerState.knownTraits`), which is never lost. Everybody (`WORLD`)
 * knows only what fame makes public. Asking changes nothing. STUB of Task 6: nothing of anybody else.
 */
export function traitsSeen(w: World, observerId: Id, personId: Id): { known: TraitId[]; more: boolean } {
  return { known: observerId === personId ? traitsOf(w, personId) : [], more: false };
}

/**
 * Life gives somebody that trait: it is written after those they had, changes what they can do once, and the player is told of their own
 * (`traitGained`). Whether it did: not beyond `TraitParams.gainsMost`, nor against its opposite. STUB of Task 6: never.
 */
export function gainTrait(_w: World, _personId: Id, _id: TraitId, _why: GainWhy): boolean {
  return false;
}
