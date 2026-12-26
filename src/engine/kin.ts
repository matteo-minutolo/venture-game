/**
 * Who is what to whom, and the three questions that hang on it: of whom the player is told, with whom a deal is one with themself, and who lives on their money.
 * It walks `Person.kin` and the ids kept in `Past`, and nothing else; it asks nobody's surname.
 */
import { yearsBetween } from './calendar';
import type { Id, Kin, Relation, World } from './types';

/** The kin that is written of somebody, alive or remembered; nothing for the others. */
export function kinOf(w: World, id: Id): Kin {
  const person = w.persons[id];
  if (person !== undefined) return person.kin ?? { parents: [], partners: [], children: [] };
  const past = w.past[id];
  return { parents: past?.parentIds ?? [], partners: past?.spouseIds ?? [], children: past?.childIds ?? [], ...(past?.formerIds !== undefined && { former: past.formerIds }) };
}

/** Whom they are married to today; null for nobody. */
export const spouseOf = (w: World, id: Id): Id | null => w.persons[id]?.wed?.to ?? null;

/**
 * What `other` is to `id`; null for a stranger. STUB of Task 2: only who is one step away; siblings, those before and after them and who has married them are to come.
 */
export function relationOf(w: World, id: Id, other: Id): Relation | null {
  const { parents, partners, children, former } = kinOf(w, id);
  if (parents.includes(other)) return 'parent';
  if (children.includes(other)) return 'child';
  // Whoever has died married to them is still what they were.
  if (partners.includes(other)) return former?.includes(other) === true ? 'former' : 'spouse';
  return null;
}

/** Those within so many steps of them, themself left out, ascending. STUB of Task 2: one step, whatever is asked. */
export function relativesOf(w: World, id: Id, steps: number): Id[] {
  if (steps <= 0) return [];
  const { parents, partners, children } = kinOf(w, id);
  return [...new Set([...parents, ...partners, ...children])].filter((one) => one !== id).sort((a, b) => a - b);
}

/** Two who are closer than this by blood do not marry: parents and children, grandparents, brothers and sisters, uncles and nephews. Cousins may. */
const CLOSE_STEPS = 3;

/** Those before somebody, themself included, with how many steps up they are; as far as the world remembers. */
function ancestorsOf(w: World, id: Id): Map<Id, number> {
  const found = new Map([[id, 0]]);
  for (const [one, steps] of found) if (steps < CLOSE_STEPS) for (const parent of kinOf(w, one).parents) if (!found.has(parent)) found.set(parent, steps + 1);
  return found;
}

/** Whether two are too close to marry: by who they both come from, never by the children they have together. */
export function isCloseKin(w: World, a: Id, b: Id): boolean {
  const mine = ancestorsOf(w, a);
  return [...ancestorsOf(w, b)].some(([id, steps]) => (mine.get(id) ?? Infinity) + steps <= CLOSE_STEPS);
}

/** Whether they are alive and have the family of the player, the player included. */
const hasFamilyOfPlayer = (w: World, id: Id): boolean => {
  const player = w.playerId === null ? undefined : w.persons[w.playerId];
  return player !== undefined && w.persons[id]?.familyId === player.familyId;
};

/** Whether what happens to them is told to the player, and they are never forgotten; the player included. STUB of Task 2: it was so of who has the family of the player. */
export const isTold = (w: World, id: Id): boolean => hasFamilyOfPlayer(w, id);

/** Whether a deal of the player with them is one with themself, and counts for no success and no limit; the player included. STUB of Task 2, as above. */
export const isInHand = (w: World, id: Id): boolean => hasFamilyOfPlayer(w, id);

/** Whether they live as the player does, and spend nothing by themselves of what they have; the player included. STUB of Task 2, as above. */
export const spendsAsPlayer = (w: World, id: Id): boolean => hasFamilyOfPlayer(w, id);

/** From this age on somebody works, marries and studies as they choose. */
const OF_AGE = 18;
/** Whoever has lived more is of age for sure: hundreds of grown people are asked about each month. */
const DAYS_OF_AGE = 366 * OF_AGE;

/** Whether they are alive and not of age yet; a list of the world that is of grown people asks it of who was born while it went on. */
export function isMinor(w: World, id: Id): boolean {
  const person = w.persons[id];
  return person !== undefined && person.deathDay === null && w.day - person.birthDay < DAYS_OF_AGE && yearsBetween(person.birthDay, w.day) < OF_AGE;
}

/** The children of the player who are not of age yet, the eldest first. */
export const minorsOf = (w: World): Id[] => (w.playerId === null ? [] : kinOf(w, w.playerId).children.filter((id) => isMinor(w, id))
  .sort((a, b) => w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b));

/** Who lives together: the player, who they are married to, and their children until they are of age. */
export function householdOf(w: World): Id[] {
  if (w.playerId === null) return [];
  const spouse = spouseOf(w, w.playerId);
  return [w.playerId, ...(spouse === null ? [] : [spouse]), ...minorsOf(w)];
}

/**
 * Each 1 January, before anybody is let go: grown relatives of the player marry and have children by themselves, and the furthest leave the scene once there are
 * more than `DynastyParams.living`. STUB of Task 2: nothing happens.
 */
export function stepRelativesYear(w: World): void {
  void w;
}
