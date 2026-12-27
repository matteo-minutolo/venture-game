/**
 * Who is what to whom, and the three questions that hang on it: of whom the player is told, with whom a deal is one with themself, and who lives on their money.
 * It walks `Person.kin` and the ids kept in `Past`, and nothing else; it asks nobody's surname.
 */
import { personOf } from './beside';
import { yearsBetween } from './calendar';
import type { Id, Kin, Relation, World } from './types';

/** The kin that is written of somebody, alive or remembered; nothing for the others. */
export function kinOf(w: World, id: Id): Kin {
  const person = w.persons[id];
  if (person !== undefined) return person.kin ?? { parents: [], partners: [], children: [] };
  const past = w.past[id];
  return { parents: past?.parentIds ?? [], partners: past?.spouseIds ?? [], children: past?.childIds ?? [], ...(past?.formerIds !== undefined && { former: past.formerIds }), ...(past?.fromId !== undefined && { from: past.fromId }) };
}

/**
 * Whom they are married to today; null for nobody. The one place where it is said: of the parents of who begins a game no wedding is written (`addParents`, family.ts), but they are married as any other two are, by
 * their tree, as long as both are there and have not parted (R267). Who is played has always one written (`writeWedding`, household.ts).
 */
export function spouseOf(w: World, id: Id): Id | null {
  const person = w.persons[id];
  if (person?.wed !== undefined) return person.wed.to;
  if (person?.kin === undefined || person.deathDay !== null || person.kin.partners.length === 0) return null;
  return lastingPartners(w, id).find((other) => w.persons[other]?.deathDay === null && w.persons[other].wed === undefined) ?? null;
}

/** Who is married to them or was until death; never who they have separated from, by what either of the two says. */
export const lastingPartners = (w: World, id: Id): Id[] => {
  const { partners, former = [] } = kinOf(w, id);
  return partners.filter((other) => !former.includes(other) && kinOf(w, other).former?.includes(id) !== true);
};

/** How many steps up somebody is counted from whom they were found to come from (`Kin.from`): further than a grandchild, and nobody knows how much. */
const FAR_STEPS = 3;

/** Those somebody comes from, themself included, with how many steps up they are; as far as the world remembers. */
function ancestorsOf(w: World, id: Id): Map<Id, number> {
  const found = new Map([[id, 0]]);
  for (const [one, steps] of found) {
    const { parents, from } = kinOf(w, one);
    for (const parent of parents) if (!found.has(parent)) found.set(parent, steps + 1);
    if (from !== undefined && !found.has(from)) found.set(from, steps + FAR_STEPS);
  }
  return found;
}

/** From one to who both come from, `up`, and from there `down` to the other, by the shortest way. */
interface Blood { up: number; down: number }
function bloodBetween(w: World, id: Id, other: Id, mine = ancestorsOf(w, id)): Blood | null {
  let best: Blood | null = null;
  for (const [one, down] of ancestorsOf(w, other)) {
    const up = mine.get(one);
    if (up !== undefined && (best === null || up + down < best.up + best.down)) best = { up, down };
  }
  return best;
}

/** `blood` alone, or with a wedding at one end of it: the other has married who it leads to (`theirs`), or it starts from who one is married to (`mine`). */
type Path = Blood & { by: 'blood' | 'theirs' | 'mine' };
function pathBetween(w: World, id: Id, other: Id): Path | null {
  const mine = ancestorsOf(w, id);
  const blood = bloodBetween(w, id, other, mine);
  if (blood !== null) return { ...blood, by: 'blood' };
  const shortest = (all: (Blood | null)[]) => all.reduce<Blood | null>((best, one) => (one !== null && (best === null || one.up + one.down < best.up + best.down) ? one : best), null);
  const theirs = shortest(lastingPartners(w, other).map((partner) => bloodBetween(w, id, partner, mine)));
  if (theirs !== null) return { ...theirs, by: 'theirs' };
  const ofMine = shortest(lastingPartners(w, id).map((partner) => bloodBetween(w, partner, other)));
  return ofMine === null ? null : { ...ofMine, by: 'mine' };
}

/** The names of each way, by steps up and down; any other is that of a relative. */
const NAMES: Record<Path['by'], Partial<Record<string, Relation>>> = {
  blood: { '1,0': 'parent', '2,0': 'grandparent', '0,1': 'child', '0,2': 'grandchild', '1,1': 'sibling', '2,1': 'uncle', '1,2': 'nephew', '2,2': 'cousin' },
  theirs: { '0,0': 'spouse', '0,1': 'childInLaw', '1,1': 'siblingInLaw', '1,0': 'stepParent' },
  mine: { '0,0': 'spouse', '1,0': 'parentInLaw', '1,1': 'siblingInLaw', '0,1': 'stepChild' },
};

/** Whether anything is written of who their relatives are: of almost nobody in the world, and nothing else needs to be asked of the others. */
const hasKin = (w: World, id: Id): boolean => (w.persons[id] !== undefined ? w.persons[id].kin !== undefined : w.past[id] !== undefined && (w.past[id].fromId !== undefined || [w.past[id].parentIds, w.past[id].spouseIds, w.past[id].childIds].some((ids) => ids.length > 0))) || foundOf(w, id).length > 0;
const familyOf = (w: World, id: Id): Id | undefined => (w.persons[id] ?? w.past[id])?.familyId;

/** What `other` is to `id`, alive or remembered; null for a stranger, and for themself. Of who has the same family and no more is written, a `relative`. */
export function relationOf(w: World, id: Id, other: Id): Relation | null {
  if (id === other) return null;
  const isOfFamily = familyOf(w, id) !== undefined && familyOf(w, id) === familyOf(w, other);
  if (!hasKin(w, id) || !hasKin(w, other)) return isOfFamily ? 'relative' : null;
  // Whoever has died married to them is still what they were.
  if (kinOf(w, id).partners.includes(other) && !lastingPartners(w, id).includes(other)) return 'former';
  const path = pathBetween(w, id, other);
  if (path === null) return isOfFamily ? 'relative' : null;
  const name = NAMES[path.by][`${path.up},${path.down}`];
  if (name !== undefined) return name;
  return path.by === 'blood' && path.down === 0 ? 'ancestor' : path.by === 'blood' && path.up === 0 ? 'descendant' : 'relative';
}

/** Whoever was found to come from somebody by some steps that nobody knows (`Kin.from`), of each world, kept beside it and never saved: they all come on one day (arrivals.ts), and it is asked many times a month. Ascending, so that it does not matter when it was looked for. */
const found = new WeakMap<World, Id[]>();
/** To be told when somebody else is found: they are looked for again. */
export const forgetFound = (w: World): void => void found.delete(w);

/** Those who were found to come from them, alive or remembered: of who has been played alone, and none in nearly every game. */
export function foundOf(w: World, id: Id): Id[] {
  if (w.dynasty?.heads.some(({ personId }) => personId === id) !== true) return [];
  let all = found.get(w);
  if (all === undefined) {
    all = [];
    for (const key in w.persons) if (w.persons[key]!.kin?.from !== undefined) all.push(Number(key));
    for (const key in w.past) if (w.persons[key] === undefined && w.past[key]!.fromId !== undefined) all.push(Number(key));
    all.sort((one, other) => one - other);
    found.set(w, all);
  }
  return all.filter((one) => kinOf(w, one).from === id);
}

/** Those within so many steps of them, with how many: up, down, or to who one is married to; whoever was found to come from somebody is one step away. Themself left out, the nearest first. Ids may be of nobody the world remembers. */
export function stepsFrom(w: World, id: Id, most: number): Map<Id, number> {
  const found = new Map([[id, 0]]);
  for (const [one, steps] of found) {
    if (steps >= most) continue;
    const { parents, children, from } = kinOf(w, one);
    for (const near of [...parents, ...(from === undefined ? [] : [from]), ...lastingPartners(w, one), ...children, ...foundOf(w, one)]) if (!found.has(near)) found.set(near, steps + 1);
  }
  found.delete(id);
  return found;
}

/** The same without the steps, ascending. */
export const relativesOf = (w: World, id: Id, steps: number): Id[] => [...stepsFrom(w, id, steps).keys()].sort((a, b) => a - b);

/** Two who are closer than this by blood do not marry: parents and children, grandparents, brothers and sisters, uncles and nephews. Cousins may (R192). */
const CLOSE_STEPS = 3;
/** Whether two are too close to marry: by who they both come from, never by the children they have together. */
export function isCloseKin(w: World, a: Id, b: Id): boolean {
  const blood = bloodBetween(w, a, b);
  return blood !== null && blood.up + blood.down <= CLOSE_STEPS;
}

/** Whether they are of the player's own: their line up and down, brothers and sisters, uncles and nephews, and who any of these has married; and who comes with who the player has married. */
const isNear = ({ by, up, down }: Path): boolean => (by === 'mine' ? up + down <= 2 : up === 0 || down === 0 || up + down <= 3);

/**
 * Whether what happens to them is told to the player, and they are never forgotten; the player included. Not cousins, nor who they have separated from. Asked of everybody each
 * month: of who has no kin written only the family counts.
 */
export function isTold(w: World, id: Id): boolean {
  const player = w.playerId === null ? undefined : w.persons[w.playerId];
  const person = w.persons[id];
  if (player === undefined || person === undefined) return false;
  const isOfFamily = person.familyId === player.familyId;
  if (id === player.id || person.kin === undefined || player.kin === undefined) return isOfFamily;
  if (relationOf(w, player.id, id) === 'former') return false;
  const path = pathBetween(w, player.id, id);
  return path === null ? isOfFamily : isNear(path);
}

/**
 * Whether a deal of the player with them is one with themself, and counts for no success and no limit; the player included. All of their kin however far, who they are courting,
 * and for ever who they were married to: or a wedding, or the end of it, would be a way to sell to oneself.
 */
export function isInHand(w: World, id: Id): boolean {
  if (w.playerId === null || w.persons[w.playerId] === undefined) return false;
  if (id === w.playerId || w.player?.courtship?.withId === id || relationOf(w, w.playerId, id) !== null) return true;
  // Of the families of the world no kin is written: whoever has the same as somebody the player has married, today or once, is a relative of theirs.
  const theirs = familyOf(w, id);
  return theirs !== undefined && kinOf(w, w.playerId).partners.some((partner) => familyOf(w, partner) === theirs);
}

/** Whether they live as the player does, and spend nothing by themselves of what they have: the player, who they are married to, and their children until they are of age. */
export const spendsAsPlayer = (w: World, id: Id): boolean =>
  id === w.playerId || (w.persons[id]?.kin !== undefined && w.playerId !== null && (spouseOf(w, w.playerId) === id || (isMinor(w, id) && kinOf(w, w.playerId).children.includes(id))));

/** Whether they have the family of the player, the player included: only of these the year asks a draw of their own and not one of the world (`stepPeopleYear`), whoever else has come to be a relative. */
export const sharesFamily = (w: World, id: Id): boolean => {
  const player = w.playerId === null ? undefined : w.persons[w.playerId];
  const familyId = w.persons[id]?.familyId;
  // That of who began the dynasty too: who takes a draw of the world must not change with who is played.
  return player !== undefined && (familyId === player.familyId || (w.dynasty !== null && familyId === w.dynasty.familyId));
};

/** The line of the player: those they come from, those who come from them, and who has been played before; and all who are one step from any of these. Alive or remembered. */
export function nearTheLine(w: World): Set<Id> {
  const heads = [...(w.dynasty?.heads.map(({ personId }) => personId) ?? []), ...(w.playerId === null ? [] : [w.playerId])];
  const line = new Set(heads.flatMap((id) => [...ancestorsOf(w, id).keys()]));
  const below = new Set(heads);
  for (const id of below) for (const child of [...kinOf(w, id).children, ...foundOf(w, id)]) below.add(child);
  for (const id of below) line.add(id);
  // And the dead by whom alone somebody alive is a relative: who inherits must not change because they are forgotten.
  if (w.playerId !== null) for (const id of stepsFrom(w, w.playerId, Infinity).keys()) {
    if (w.persons[id]?.deathDay !== null) continue;
    for (const between of ancestorsOf(w, id).keys()) if ([...ancestorsOf(w, between).keys()].some((one) => line.has(one))) line.add(between);
  }
  return new Set([...line].flatMap((id) => {
    const { parents, partners, children } = kinOf(w, id);
    return [id, ...parents, ...partners, ...children];
  }));
}

/** From this age on somebody works, marries and studies as they choose. */
const OF_AGE = 18;
/** Whoever has lived more is of age for sure: hundreds of grown people are asked about each month. */
const DAYS_OF_AGE = 366 * OF_AGE;

/** Whether they are alive and not of age yet; a list of the world that is of grown people asks it of who was born while it went on. */
export function isMinor(w: World, id: Id): boolean {
  const person = personOf(w, id);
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
