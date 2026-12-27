/** What the name of a great family is worth: public, slow to rise and to fall. It opens doors and does no work: it gives who is born of it, or comes after its head, some fame to begin with, and moves no ability, price or vote. */
import { fameStars, initialFame } from './fame';
import { tellHouse } from './greatHouses';
import type { Id, World } from './types';

/** 0..1; 0 for who is no great family. */
export const prestigeOf = (w: World, familyId: Id): number => w.houses[familyId]?.prestige ?? 0;
/** As fame is shown, from one star to five by halves. */
export const prestigeStars = (w: World, familyId: Id): number => fameStars(prestigeOf(w, familyId));

/** By something that has happened to them; whoever is played is told when it makes a star more or less of theirs. */
export function bumpPrestige(w: World, familyId: Id, delta: number): void {
  const house = w.houses[familyId];
  if (house === undefined || delta === 0) return;
  const before = prestigeStars(w, familyId);
  house.prestige = Math.max(0, Math.min(1, house.prestige + delta));
  const after = prestigeStars(w, familyId);
  if (familyId === w.dynasty?.familyId && Math.floor(after) !== Math.floor(before)) tellHouse(w, 'prestigeChanged', familyId, { stars: after, way: after > before ? 'up' : 'down' });
}

/** STUB of Task 26. Each 1 January, before anybody's fame moves: what the companies they lead and have founded bring, and what goes of a name that nobody holds up. */
export function stepPrestigeYear(w: World): void {
  void w;
}

/** What somebody who comes into the world begins with. STUB of Task 26: as anybody; of a great family, more by its prestige (`childPart`, up to `childStars`). */
export const startingFame = (w: World, personId: Id, familyId: Id): number => {
  void familyId;
  return initialFame(w, personId);
};

/** The fame that the name alone gives to who comes after the head of the family that is played: the greater of this and of what passes from who came before (`inheritedFame`), never the two together. STUB of Task 26: none. */
export const fameOfName = (w: World, heirId: Id): number => {
  void [w, heirId];
  return 0;
};
