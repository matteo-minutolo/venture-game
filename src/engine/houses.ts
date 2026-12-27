/**
 * The great families: which they are, who is of each, who decides for them, and how those of the world live. In a game begun before them there is that of who is played, and no other. The door by which the rest
 * of the engine reaches them is greatHouses.ts; what joins and parts them is in houseTies.ts, what their name is worth in prestige.ts, and what they leave goes by estate.ts, as for anybody.
 */
import { tellHouse } from './greatHouses';
import { isMinor, kinOf, spouseOf } from './kin';
import { endTiesOf } from './houseTies';
import type { Id, World } from './types';

export const isHouse = (w: World, familyId: Id): boolean => w.houses[familyId] !== undefined;

/** The family that is played, if it still is; whatever the surname of who is played now. */
export const playedHouse = (w: World): Id | null => (w.dynasty !== null && isHouse(w, w.dynasty.familyId) ? w.dynasty.familyId : null);

/** The great family somebody is of: their own, or else that of who they are married to; null for almost everybody. Of who is played, that of the dynasty. */
export function houseOf(w: World, personId: Id): Id | null {
  if (personId === w.playerId) return playedHouse(w);
  const person = w.persons[personId];
  if (person === undefined) return null;
  if (isHouse(w, person.familyId)) return person.familyId;
  const spouse = person.wed === undefined ? undefined : w.persons[person.wed.to];
  return spouse !== undefined && isHouse(w, spouse.familyId) ? spouse.familyId : null;
}

/** Who is alive and of that family, and who they are married to unless these are of another great one; ascending. */
export function membersOf(w: World, familyId: Id): Id[] {
  const own = w.families[familyId]?.memberIds ?? [];
  const wed = own.flatMap((id) => spouseOf(w, id) ?? []).filter((id) => houseOf(w, id) === familyId);
  return [...new Set([...own, ...wed])].sort((a, b) => a - b);
}

/** That of who is played is one from the first day, with as much of a name as they come from. */
export function beginPlayedHouse(w: World): void {
  const { familyId } = w.dynasty!, { origin } = w.persons[w.playerId!]!;
  w.houses[familyId] = { headId: w.playerId!, since: w.day, prestige: w.pack.params.houses.prestige.start[origin?.family ?? 'unknown'] };
}

/**
 * STUB of Task 24. At the end of the making of a world, after its last draw and once it is known who is real (`foundGroups`): the most important families of it, by `HouseParams.rise`, as many as there may be;
 * with who their heads are married to and their children, as if since long ago, with ids of `newHouseKinId`, and nothing to their name. Nobody else is touched.
 */
export function foundHouses(w: World): void {
  void w;
}

/**
 * STUB of Task 24. Each first of the month, for a twelfth of them, so that no day has all the work: weddings, children, a will, a child put at the head of a company, who leaves the scene; once a year, which are
 * great families no more, and which have come to be. All by `hash01` (`HOUSE_DRAW`), and nothing for those of real people (R203) nor for that of who is played.
 */
export function stepHousesMonth(w: World): void {
  void w;
}

/** STUB of Task 24: who has died of one, long ago, and is remembered for that alone, is so no more (`Past.why`): unless they were its head, or parents of somebody alive in it. */
export function forgetOldHouses(w: World): void {
  void w;
}

/** Who decides for that family after them: whom their will says, if they are of the family; or else their eldest child of age, the eldest of the family who is, and with nobody of age the eldest; null if nobody is left. */
export function headAfter(w: World, familyId: Id, leaverId: Id): Id | null {
  const children = kinOf(w, leaverId).children, named = w.wills[leaverId]?.heirId;
  const rank = (id: Id) => (id === named ? 0 : isMinor(w, id) ? 3 : children.includes(id) ? 1 : 2);
  const own = (w.families[familyId]?.memberIds ?? []).filter((id) => id !== leaverId && w.persons[id]?.deathDay === null);
  return own.sort((a, b) => rank(a) - rank(b) || w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b)[0] ?? null;
}

/** It is a great family no more: with nobody left, with nothing that holds it up, or, of that of who is played, once the dynasty has ended. What joined it to others is over. */
export function endHouse(w: World, familyId: Id, why: 'faded' | 'died'): void {
  if (!isHouse(w, familyId)) return;
  if (familyId !== w.dynasty?.familyId) tellHouse(w, 'houseFell', familyId, { why });
  endTiesOf(w, familyId);
  delete w.houses[familyId];
}

/** Of who has died, once their estate is settled: another decides for the family, or it is no more. That of who is played waits for who goes on (`passHouse`). */
export function followHead(w: World, deadId: Id): void {
  if (deadId !== w.playerId) replaceHead(w, deadId, null, 'died');
}

/** Of every great family that they decide for, but that one, somebody else does from today; or it is no more. */
function replaceHead(w: World, leaverId: Id, but: Id | null, how: 'died' | 'left'): void {
  for (const key in w.houses) {
    const familyId = Number(key), house = w.houses[familyId]!;
    if (house.headId !== leaverId || familyId === but) continue;
    const headId = headAfter(w, familyId, leaverId);
    if (headId === null) {
      endHouse(w, familyId, 'died');
      continue;
    }
    house.headId = headId;
    tellHouse(w, 'houseHead', familyId, { how }, { personId: headId });
  }
}

/** Somebody else is played: they decide for the family, whatever their surname; and no more for another that they did, for nobody plays two. */
export function passHouse(w: World, heirId: Id): void {
  const familyId = playedHouse(w);
  if (familyId === null) return;
  w.houses[familyId]!.headId = heirId;
  replaceHead(w, heirId, familyId, 'left');
}
