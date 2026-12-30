/**
 * The great families: which they are, who is of each, who decides for them, and how those of the world live. In a game begun before them there is that of who is played, and no other. The door by which the rest
 * of the engine reaches them is greatHouses.ts; what joins and parts them is in houseTies.ts, what their name is worth in prestige.ts, and what they leave goes by estate.ts, as for anybody.
 */
import { blocOf, companiesDecidedBy } from './blocs';
import { addMonths, yearsBetween, ymd } from './calendar';
import { fameOf, fameStars } from './fame';
import { tellHouse } from './greatHouses';
import { isHolding } from './holdings';
import { livePast, liveYear } from './houseLives';
import { isReal } from './identities';
import { endTiesOf } from './houseTies';
import { stepAside } from './houseWork';
import { isInHand, isMinor, kinOf, spouseOf, stepsFrom } from './kin';
import { HOUSE_DRAW } from './kinIds';
import { leaveScene } from './memory';
import { nameSoFar } from './prestige';
import { publicEvent } from './publicLife';
import { richestPersons } from './rankings';
import { mayLeave } from './relatives';
import { hash01 } from './rng';
import { PUBLIC } from './types';
import type { Company, Day, Id, Person, World } from './types';
import { companiesById, companyOf } from './util';

/** The month in which it is seen which are great families still, and which have come to be: once what a year has brought is in the accounts. */
const LOOKED_AT_IN = 4;
/** At about this age somebody could have made theirs a great family; and which draw says since when. */
const MADE_AT = 30, FROM = 20;

export const isHouse = (w: World, familyId: Id): boolean => w.houses[familyId] !== undefined;

/** The family that is played, if it still is; whatever the surname of who is played now. */
export const playedHouse = (w: World): Id | null => (w.dynasty !== null && isHouse(w, w.dynasty.familyId) ? w.dynasty.familyId : null);

/** Whether it is a great family: each of the world's; that of who is played only while it deserves it as they do. */
export const isGreat = (w: World, familyId: Id): boolean => {
  const house = w.houses[familyId];
  return house !== undefined && (familyId !== w.dynasty?.familyId || (house.great !== undefined && house.great.until === undefined));
};

const hasBeenPlayed = (w: World, id: Id): boolean => w.dynasty?.heads.some(({ personId }) => personId === id) ?? false;

/** Whether that parent has been played, and the child came to them then, by birth or adoption: whoever was born to another great family before that is of it, and stays. */
function cameToPlayed(w: World, { id, familyId, birthDay }: Pick<Person, 'id' | 'familyId' | 'birthDay'>, parentId: Id): boolean {
  const from = w.dynasty?.heads.find(({ personId }) => personId === parentId)?.from ?? (parentId === w.playerId ? w.day : null);
  return from !== null && (!isHouse(w, familyId) || familyId === w.dynasty?.familyId || birthDay >= from || w.persons[id]?.adopted === true);
}

/**
 * Whether somebody who has not the surname of the family that is played is of it all the same (R270): who came to somebody who has been played (`played`); and who was born to one of these (`through`), but for who has the surname of another great family from their other parent. Not who
 * has been played themself: from the day they retire they are of the family they were born to. In a game begun before the great families only who is played is, as it was.
 */
function byPlayed(w: World, one: Pick<Person, 'id' | 'familyId' | 'birthDay'>): 'played' | 'through' | null {
  if (w.pack.params.houses.reach !== 'world') return null;
  const { parents } = kinOf(w, one.id);
  if (parents.some((parentId) => cameToPlayed(w, one, parentId))) return 'played';
  return parents.some((parentId) => {
    const parent = w.persons[parentId] ?? w.past[parentId];
    return parent !== undefined && (!isHouse(w, one.familyId) || one.familyId === parent.familyId) && kinOf(w, parentId).parents.some((id) => cameToPlayed(w, parent, id));
  }) ? 'through' : null;
}

/** The great family somebody was born to, or is of for who is played (`byPlayed`): not that of who they have married. Alive or remembered. */
export function bornHouseOf(w: World, personId: Id): Id | null {
  const mine = playedHouse(w), person = w.persons[personId] ?? w.past[personId];
  if (personId === w.playerId) return mine;
  if (person === undefined) return null;
  if (mine !== null && person.familyId !== mine && byPlayed(w, person) !== null) return mine;
  return isHouse(w, person.familyId) ? person.familyId : null;
}

/** That of who they are married to, or were until death, as long as somebody of it comes from them; null for none. */
function weddedHouseOf(w: World, { id, kin }: Person): Id | null {
  if (kin === undefined) return null;
  const spouseId = spouseOf(w, id);
  if (spouseId !== null && w.persons[spouseId] !== undefined) return bornHouseOf(w, spouseId);
  // A widow, or a widower, is still of the family of their children: and has a part of what there is.
  const { partners, children, former } = kin, last = partners.at(-1), mine = playedHouse(w);
  if (last === undefined || former?.includes(last) === true || w.persons[last]?.deathDay === null) return null;
  const isTheirs = (other: Id) => (w.pack.params.houses.reach === 'world' && hasBeenPlayed(w, other)) || bornHouseOf(w, other) === mine;
  for (const childId of children) {
    const child = w.persons[childId];
    if (child?.deathDay !== null) continue;
    // Who is played may come from them, and is of the family of the dynasty for themself and not for their parents.
    if (mine !== null && bornHouseOf(w, childId) === mine && kinOf(w, childId).parents.some((other) => other !== id && isTheirs(other))) return mine;
    if (isHouse(w, child.familyId)) return child.familyId;
  }
  return null;
}

/**
 * The great family somebody is of: that they were born to, or are of for who is played, or else that of who they are married to; null for almost everybody. Whoever is of the family that is played only through a parent
 * goes, without its surname, into the great family they marry into.
 */
export function houseOf(w: World, personId: Id): Id | null {
  const born = bornHouseOf(w, personId), person = w.persons[personId];
  if (person === undefined) return null;
  if (born === null) return weddedHouseOf(w, person);
  return personId !== w.playerId && person.familyId !== born && byPlayed(w, person) === 'through' ? weddedHouseOf(w, person) ?? born : born;
}

/** The name by which it is told of: its surname, with that of its head where another has the same. That of who is played is always its surname alone. */
export function houseName(w: World, familyId: Id): string {
  const name = w.families[familyId]?.name ?? '';
  if (!isHouse(w, familyId) || familyId === w.dynasty?.familyId || !Object.keys(w.houses).some((key) => Number(key) !== familyId && w.families[Number(key)]?.name === name)) return name;
  const head = w.persons[w.houses[familyId]!.headId];
  return head === undefined ? name : `${name} di ${head.firstName}`;
}

/** Who may be born to that family: all who have its surname; and of that of who is played also those who come from who has been played (`byPlayed`). */
function whoMayBe(w: World, familyId: Id): Id[] {
  const born = w.families[familyId]?.memberIds ?? [];
  if (w.dynasty === null || familyId !== playedHouse(w)) return born;
  const played = [w.playerId!, ...w.dynasty.heads.map(({ personId }) => personId)], children = played.flatMap((id) => kinOf(w, id).children);
  return [...new Set([...born, w.playerId!, ...children, ...children.flatMap((id) => kinOf(w, id).children)])];
}

/**
 * Whether somebody goes on with the name of that family, a great one or not: born to it, or married into it if it is a great one, and not gone by a wedding into another, whose name their children have. Of a couple of two great
 * ones that is known once they have a child; whoever is married into the family that is played has gone into that from the first day.
 */
export function carriesOn(w: World, familyId: Id, id: Id): boolean {
  if (w.persons[id]!.familyId !== familyId) return houseOf(w, id) === familyId;
  if (bornHouseOf(w, id) !== null && houseOf(w, id) !== familyId) return false;
  const spouseId = spouseOf(w, id), mine = playedHouse(w), children = kinOf(w, id).children.map((one) => (w.persons[one] ?? w.past[one])?.familyId);
  if (mine !== null && mine !== familyId && ((spouseId !== null && bornHouseOf(w, spouseId) === mine) || children.includes(mine))) return false;
  return children.length === 0 || children.includes(familyId);
}

/** Those of a family who were born to it, or are of it for who is played (`bornHouseOf`), alive: not who has married into it. */
export const bornTo = (w: World, familyId: Id): Id[] => whoMayBe(w, familyId).filter((id) => w.persons[id]?.deathDay === null && (bornHouseOf(w, id) ?? familyId) === familyId);

/** Who is alive and of that family, by `houseOf`: born to it, or come from who is played, married to one of these, or left by one of them, unless they are of another great one; ascending. */
export function membersOf(w: World, familyId: Id): Id[] {
  const own = whoMayBe(w, familyId), others = own.flatMap((id) => [spouseOf(w, id) ?? [], kinOf(w, id).parents].flat());
  return [...new Set([...own, ...others])].filter((id) => w.persons[id]?.deathDay === null && houseOf(w, id) === familyId).sort((a, b) => a - b);
}

/** That of who is played has a page, a name and ties from the first day, great or not, with as much of a name as they come from. */
export function beginPlayedHouse(w: World): void {
  const { familyId } = w.dynasty!, { origin } = w.persons[w.playerId!]!;
  w.houses[familyId] = { headId: w.playerId!, since: w.day, prestige: w.pack.params.houses.prestige.start[origin?.family ?? 'unknown'] };
}

// ---- Which they are

/** Of who may lead a great family of the world: alive and of age, of none yet, with no real name, and nobody that who is played has to do with. */
const mayLead = (w: World, id: Id): boolean => {
  const person = w.persons[id];
  return person !== undefined && person.deathDay === null && id !== w.playerId && !isHouse(w, person.familyId) && person.familyId !== w.dynasty?.familyId && !isMinor(w, id) && !isReal(w, id) && !(w.playerId !== null && isInHand(w, id));
};

/** Whether the company is one that a family is great by: it has grown for good, or anybody may buy it. */
export const isEstablished = ({ stage, listed }: Company): boolean => stage === 'mature' || listed;

/** Whether it is one that makes a family great, or holds it up (R288): established, and of so much weight in its sector (`HouseParams.rise.weight`, `fall.weight`). */
export const isOfWeight = (w: World, c: Company, when: 'rise' | 'fall' = 'rise'): boolean => isEstablished(c) && c.marketShare >= w.pack.params.houses[when].weight;

/** Whether nobody has more votes in that company than those people have together, and theirs are enough to count (`HouseParams.rise.votes`): whoever has more than half always does. The public never votes as one. */
export function countsMost(w: World, c: Company, ids: readonly Id[]): boolean {
  const by = blocOf(w, c), theirs = ids.reduce((sum, id) => sum + (by[id] ?? 0), 0);
  return theirs > 0 && theirs >= w.pack.params.houses.rise.votes * c.sharesOutstanding && Object.keys(by).map(Number).every((id) => id === PUBLIC || ids.includes(id) || by[id]! <= theirs);
}

/**
 * Who could lead a great family today, the first to come first: who counts for more than anybody in a company of weight (`isOfWeight`), by themself or through holdings, and has a name of so many stars, or is among so many of the richest
 * (`HouseParams.rise`). One of a family, whoever has more.
 */
function worthy(w: World, rich: readonly Id[]): { headId: Id; why: 'rich' | 'name' }[] {
  const { stars } = w.pack.params.houses.rise;
  const deciding = new Set<Id>();
  for (const c of companiesById(w)) {
    if (!isOfWeight(w, c)) continue;
    for (const id of Object.keys(blocOf(w, c)).map(Number)) if (!deciding.has(id) && mayLead(w, id) && countsMost(w, c, [id])) deciding.add(id);
  }
  const families = new Set<Id>(), placeOf = new Map(rich.map((id, i) => [id, i]));
  return [...deciding].map((headId) => ({ headId, isNamed: fameStars(fameOf(w, headId)) >= stars, place: placeOf.get(headId) ?? Infinity }))
    .filter(({ isNamed, place }) => isNamed || place < Infinity)
    .sort((a, b) => a.place - b.place || Number(b.isNamed) - Number(a.isNamed) || a.headId - b.headId)
    .filter(({ headId }) => { const { familyId } = w.persons[headId]!; const isFirst = !families.has(familyId); families.add(familyId); return isFirst; })
    .map(({ headId, place }) => ({ headId, why: place < Infinity ? 'rich' : 'name' }));
}

/** So many of the richest of the world, from the first down (`HouseParams.rise`): asked of everybody, so once, and only if it is needed. */
type Richest = () => readonly Id[];
function richestOf(w: World): Richest {
  let all: readonly Id[] | null = null;
  return () => (all ??= richestPersons(w, w.pack.params.houses.rise.richest).map(({ personId }) => personId));
}

/** How many more there may be: of that of who is played nobody takes the place, nor does it take that of another. */
function roomFor(w: World): number {
  const { perScale, most } = w.pack.params.houses;
  return Math.min(most, Math.round(perScale * w.scale)) - Object.keys(w.houses).filter((id) => Number(id) !== w.dynasty?.familyId).length;
}

/** Those who deserve it most, as many as there is room for, are great families from that day, with the relatives they would have by then (`livePast`). `isTold`: not on the first day of a world. */
function raise(w: World, rich: Richest, sinceOf: (headId: Id) => Day, isNews: boolean): void {
  const room = roomFor(w);
  if (room <= 0) return;
  // On the first day no two of one surname: the next in line takes the place. Later one is told from the other by its head (`houseName`).
  const names = new Set<string>(), isFresh = ({ headId }: { headId: Id }) => { const name = w.families[w.persons[headId]!.familyId]?.name ?? '', isNew = !names.has(name); names.add(name); return isNews || isNew; };
  for (const { headId, why } of worthy(w, rich()).filter(isFresh).slice(0, room)) {
    const { familyId } = w.persons[headId]!;
    const since = sinceOf(headId), house = { headId, since, prestige: 0 };
    w.houses[familyId] = house;
    livePast(w, headId);
    // By what they have done until then.
    house.prestige = nameSoFar(w, familyId, since);
    if (isNews) tellHouse(w, 'houseRose', familyId, { why });
  }
}

/**
 * At the end of the making of a world, after its last draw and once it is known who is real (`foundGroups`): the most important families of it, as many as there may be; with who their heads are married to
 * and their children, as if since long ago, with ids of `newHouseKinId`, and nothing to their name. Nobody else is touched.
 */
export function foundHouses(w: World): void {
  if (w.pack.params.houses.reach !== 'world') return;
  // Since some day of the years in which its head could have made it one.
  raise(w, richestOf(w), (id) => { const from = addMonths(w.persons[id]!.birthDay, 12 * MADE_AT); return Math.min(w.day, from + Math.floor(hash01(w.seed, id, HOUSE_DRAW, FROM) * Math.max(0, w.day - from))); }, false);
}

/**
 * The companies of weight in which somebody who is not there yet could come to count for more than anybody (`countsMost`), and with what part of the votes: a fifth, or more than whoever has the most. Not where somebody has
 * more than half, and nobody could.
 */
export function openToCount(w: World): { companyId: Id; part: number }[] {
  const { votes } = w.pack.params.houses.rise;
  return companiesById(w).flatMap((c) => {
    if (isHolding(c) || !isOfWeight(w, c)) return [];
    const by = blocOf(w, c), most = Object.keys(by).map(Number).reduce((x, id) => (id === PUBLIC || id === w.playerId ? x : Math.max(x, by[id]!)), 0) / c.sharesOutstanding;
    return most >= 0.5 ? [] : [{ companyId: c.id, part: Math.max(votes, most) }];
  });
}

// ---- As the years go by

/** Whether those people all together count for more than anybody in a company as it is asked to be, by themselves or through holdings. */
function countIn(w: World, members: readonly Id[], isOne: (c: Company) => boolean): boolean {
  const under = new Set(members.flatMap((id) => companiesDecidedBy(w, id)));
  for (const id of under) {
    const c = companyOf(w, id);
    if (!isHolding(c) && isOne(c) && countsMost(w, c, members)) return true;
  }
  return false;
}
/** In an established one: enough for a name not to fade (`stepPrestigeYear`). */
export const countsInGrown = (w: World, members: readonly Id[]): boolean => countIn(w, members, isEstablished);
/** In one of so much weight as it takes to rise, or not to fall (any that has grown, R291): what makes a great family, and alone holds it up. Stars and wealth say who may rise, and not who stays (R288). */
export const countsInWeighty = (w: World, members: readonly Id[], when: 'rise' | 'fall' = 'rise'): boolean => countIn(w, members, (c) => isOfWeight(w, c, when));

/** Once a year, whether a great family is one no more: nothing has held it up for so many years. */
function hasFaded(w: World, familyId: Id): boolean {
  const house = w.houses[familyId]!;
  if (countsInWeighty(w, membersOf(w, familyId), 'fall')) delete house.fadingSince;
  else house.fadingSince ??= w.day;
  return house.fadingSince !== undefined && addMonths(house.fadingSince, 12 * w.pack.params.houses.fall.years) <= w.day;
}

/** What the head of a family has of what makes one great (`worthy`): whether they count for more than anybody in a company of weight; and whether for their wealth, or else for their own name, they are known. */
export function meritsOf(w: World, headId: Id, rich: Richest = richestOf(w)): { counts: boolean; known: 'rich' | 'name' | null } {
  return { counts: countsInWeighty(w, [headId]), known: rich().includes(headId) ? 'rich' : fameStars(fameOf(w, headId)) >= w.pack.params.houses.rise.stars ? 'name' : null };
}

/**
 * That of who is played is great by the same measure as the others, but takes nobody's place: it is seen each month whether it has come to be one, and, as of the others, once a year whether it is one still. Of what
 * it has besides (its name, its ties, whom it marries) nothing changes with it.
 */
function lookAtPlayed(w: World, rich: Richest, isYearly: boolean): void {
  const familyId = playedHouse(w);
  if (familyId === null || w.persons[w.houses[familyId]!.headId]?.deathDay !== null) return;
  const house = w.houses[familyId]!;
  if (isGreat(w, familyId)) {
    if (!isYearly || !hasFaded(w, familyId)) return;
    delete house.fadingSince;
    house.great!.until = w.day;
    tellHouse(w, 'houseFell', familyId, { why: 'faded', ours: 1 });
    return;
  }
  // The wealth of everybody is asked only of who counts in some company.
  if (!countsInWeighty(w, [house.headId])) return;
  const { known } = meritsOf(w, house.headId, rich), isFirst = house.great === undefined;
  if (known === null) return;
  house.great = { since: w.day };
  if (isFirst) publicEvent(w, 'greatHouse');
  tellHouse(w, 'houseRose', familyId, { why: known, ours: 1, ...(isFirst && { first: 1 as const }) }, { personId: house.headId });
}

/**
 * Each first of the month, how those of the world live whose month it is, always the same of the year, so that no day has all the work (`liveYear`); and once a year, of all, whether they are great families still, and
 * who has come to be one. All drawn by `hash01` (`HOUSE_DRAW`), and nothing for those of real people (R203) nor for that of who is played.
 */
export function stepHousesMonth(w: World): void {
  const { reach } = w.pack.params.houses;
  if (reach !== 'world') return;
  const rich = richestOf(w), { m } = ymd(w.day);
  lookAtPlayed(w, rich, m === LOOKED_AT_IN);
  const theirs = Object.keys(w.houses).map(Number).filter((familyId) => familyId !== w.dynasty?.familyId);
  for (const familyId of theirs) {
    if (familyId % 12 !== m - 1) continue;
    liveYear(w, familyId);
    stepAside(w, w.houses[familyId]!.headId);
  }
  if (m !== LOOKED_AT_IN) return;
  for (const familyId of theirs) if (hasFaded(w, familyId)) endHouse(w, familyId, 'faded');
  raise(w, rich, () => w.day, true);
}

/** Somebody, all who come from them, and who each of these is married to; alive. */
function branchOf(w: World, id: Id): Id[] {
  const all = new Set([id]);
  // Whoever is added while it is gone through is gone through too.
  for (const one of all) for (const other of [spouseOf(w, one), ...kinOf(w, one).children]) if (other !== null && w.persons[other]?.deathDay === null) all.add(other);
  return [...all];
}

/**
 * Each 1 January, as the world lets go of whom nobody asks about: beyond so many living (`HouseParams.members`) the branches furthest from the head leave the scene, whole, unless one of them has a part in something or a parent who stays; and who has died
 * of one, long ago, and is remembered for that alone, is so no more (`Past.why`), unless somebody alive comes from them.
 */
export function forgetOldHouses(w: World, named: ReadonlySet<Id> = new Set()): void {
  const { members: most, rememberedYears } = w.pack.params.houses;
  for (const key in w.houses) {
    const familyId = Number(key), { headId } = w.houses[familyId]!;
    if (familyId === w.dynasty?.familyId) continue;
    const members = membersOf(w, familyId);
    if (members.length <= most) continue;
    const steps = stepsFrom(w, headId, Infinity), isThere = new Set(members);
    let left = members.length;
    for (const id of members.sort((a, b) => (steps.get(b) ?? Infinity) - (steps.get(a) ?? Infinity) || w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b)) {
      if (left <= most) break;
      const home = isThere.has(id) ? branchOf(w, id) : [];
      // Whoever is married into another great family is kept for that, and all of their branch.
      if (home.length === 0 || home.includes(headId) || !home.every((one) => isThere.has(one) && mayLeave(w, one, named))) continue;
      // Nobody loses a child of theirs from their life: a branch goes once those it comes from are no more.
      if (home.some((one) => kinOf(w, one).parents.some((parent) => w.persons[parent]?.deathDay === null && !home.includes(parent)))) continue;
      for (const one of home) {
        leaveScene(w, one);
        isThere.delete(one);
      }
      left -= home.length;
    }
  }
  for (const key in w.past) {
    const past = w.past[key]!;
    if (!past.why.includes('house') || yearsBetween(past.deathDay, w.day) < rememberedYears || past.childIds.some((id) => w.persons[id]?.deathDay === null)) continue;
    past.why = past.why.filter((why) => why !== 'house');
  }
}

/** Who decides for that family after them: whom their will says, if they are of the family; or else their eldest child of age, the eldest of the family who is, and with nobody of age the eldest; null if nobody is left. Never who is played, who may be of it by birth: they decide for that of the dynasty, and nobody for two. */
export function headAfter(w: World, familyId: Id, leaverId: Id): Id | null {
  const children = kinOf(w, leaverId).children, named = w.wills[leaverId]?.heirId;
  const rank = (id: Id) => (id === named ? 0 : isMinor(w, id) ? 3 : children.includes(id) && carriesOn(w, familyId, id) ? 1 : 2);
  const own = bornTo(w, familyId).filter((id) => id !== leaverId && id !== w.playerId);
  return own.sort((a, b) => rank(a) - rank(b) || w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b)[0] ?? null;
}

/** It is a great family no more: with nobody left, with nothing that holds it up, or, of that of who is played, once the dynasty has ended. What joined it to others is over. */
export function endHouse(w: World, familyId: Id, why: 'faded' | 'died'): void {
  if (!isHouse(w, familyId)) return;
  if (familyId !== w.dynasty?.familyId) tellHouse(w, 'houseFell', familyId, { why });
  endTiesOf(w, familyId);
  delete w.houses[familyId];
}

/** Of who has died, once their estate is settled: another decides for the family, or it is no more. That of who is played waits for who goes on (`passHouse`), and no other does. */
export function followHead(w: World, deadId: Id): void {
  replaceHead(w, deadId, deadId === w.playerId ? playedHouse(w) : null, 'died');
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
