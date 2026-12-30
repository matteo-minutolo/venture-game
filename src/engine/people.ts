/** People: generation, ageing, death and succession. */
import { averageAbility } from './abilities';
import { personCame } from './beside';
import { addMonths, yearsBetween } from './calendar';
import { companiesOf, transferShares } from './captable';
import { setExtra } from './columns';
import { askThoseGiven, divide, settleEstate } from './estate';
import { estateRules, hadBy, passDues } from './estateTax';
import { initialFame } from './fame';
import { basisOf } from './basis';
import { takeWithCost } from './gifts';
import { sellEstate } from './holdingMoney';
import { freeFirstName } from './identities';
import { balance, newId, transfer } from './ledger';
import { ownsDeath } from './health';
import { isMinor, isTold, relationOf, relativesOf, sharesFamily, spendsAsPlayer } from './kin';
import { bornHouseOf, houseOf } from './houses';
import { isFamilyKinId, isKinId, newHouseKinId, newKinId } from './kinIds';
import { tellEstate, tellSpouseHeir } from './legacy';
import { payLoansOf } from './lifeEvents';
import { startingFame } from './prestige';
import { ramp } from './longRun';
import { chance, hash01, pick, randInt, randNormal } from './rng';
import { withdrawAll } from './rounds';
import { WORLD } from './types';
import type { Cents, Day, EstatePart, Family, Id, Past, Person, Relation, World } from './types';

export const ADULT_AGE = 18;
/** [youngest, oldest] age of a newly created person, and of a newly created heir. */
const NEW_ADULT_AGE = [22, 70] as const;
const NEW_HEIR_AGE = [25, 45] as const;
const DAYS_PER_YEAR = 365.2425;
/** Keep what is drawn of the player's relatives apart from the other draws that start from an id. */
export const KIN_DRAW = 34;
const DEATH = 0, HEIR = 8;
/** How many months before the day of who will die the signs of it are felt, for who lives apart from the player (see health.ts). */
export const SIGN_MONTHS = 6;
/** As far as a nephew: beyond, nobody is an heir. */
const HEIR_STEPS = 3;

/** A birthday that makes someone today between `min` and `max` years old. */
export function randomBirthDay(w: World, [min, max]: readonly [number, number]): number {
  const years = randInt(w, min, max);
  // The margins absorb leap days, so the completed years are exactly `years`.
  return w.day - Math.ceil(years * DAYS_PER_YEAR) - 2 - randInt(w, 0, 360);
}

/**
 * Whoever the id is of: somebody alive, or what is remembered of somebody dead; null for
 * an id that is nobody's, or of whom nothing is left. The only way a view asks who somebody is.
 */
export function whoIs(w: World, id: Id): Person | Past | null {
  return w.persons[id] ?? w.past[id] ?? null;
}

/** The full name of a person, alive or remembered; null otherwise. */
export function personName(w: World, id: Id): string | null {
  const p = whoIs(w, id);
  return p === null ? null : `${p.firstName} ${p.lastName}`;
}

function createFamily(w: World, name: string): Family {
  const family: Family = { id: newId(w), name, memberIds: [] };
  w.families[family.id] = family;
  return family;
}

/** Ascending also where the family has somebody who came into the world for one: their ids are higher than those of anybody the world has made since. */
function joinFamily({ memberIds }: Family, id: Id): void {
  memberIds.push(id);
  if ((memberIds.at(-2) ?? 0) > id) memberIds.sort((a, b) => a - b);
}

/** Adds an adult to the world; without `familyId`, the first of a new family. */
export function createPerson(
  w: World,
  opts: Partial<Pick<Person, 'firstName' | 'sex' | 'birthDay' | 'familyId' | 'flat' | 'lastName'>> = {},
): Person {
  const relatives = opts.familyId === undefined ? undefined : w.families[opts.familyId];
  if (opts.familyId !== undefined && relatives === undefined) {
    throw new Error(`unknown family ${opts.familyId}`);
  }
  const { names, country, currency } = w.pack;
  const sex = opts.sex ?? (chance(w, 0.5) ? 'm' : 'f');
  const drawn = opts.firstName ?? pick(w, sex === 'm' ? names.male : names.female);
  const lastName = opts.lastName ?? relatives?.name ?? pick(w, names.last);
  const firstName = opts.firstName ?? freeFirstName(w, sex, drawn, lastName);
  const birthDay = opts.birthDay ?? randomBirthDay(w, NEW_ADULT_AGE);
  // Where abilities do not grow each person has one, drawn. Elsewhere they come from who the person is (see abilities.ts).
  const flat = w.pack.params.abilities.grows ? undefined : opts.flat ?? Math.min(0.98, Math.max(0.02, randNormal(w, 0.5, 0.18)));
  const id = newId(w);
  const person: Person = {
    id,
    firstName,
    lastName,
    sex,
    birthDay,
    deathDay: null,
    familyId: (relatives ?? createFamily(w, lastName)).id,
    country,
    currency,
    repIndustry: initialFame(w, id),
    repPublic: 0,
    isPlayer: false,
    ...(flat !== undefined && { flat }),
  };
  w.persons[person.id] = person;
  personCame(w, person);
  joinFamily(w.families[person.familyId]!, person.id);
  return person;
}

/** Who comes into the world for the family of the player, with all that they are already decided: nothing here is drawn. */
export interface NewKin extends Pick<Person, 'firstName' | 'lastName' | 'sex' | 'birthDay' | 'look' | 'traits' | 'gifts' | 'kin' | 'adopted'> {
  /** Null for who has a family of their own that the world does not know. */
  familyId: Id | null;
  /** For which family they come: that of the player, if not said, or one of the great ones of the world, and then with an id of that range. */
  of?: 'player' | 'house';
}

/**
 * Adds to the world somebody born, adopted or met by the player, or for a great family (`of`): with an id of the range of either (kinIds.ts), and without a draw or an id of the world, which goes on as
 * it would have. They have nothing, and nobody has heard of them more than of anybody else.
 */
export function bringKin(w: World, { familyId, firstName, lastName, sex, birthDay, of = 'player', ...extras }: NewKin): Person {
  const newId = of === 'house' ? newHouseKinId : newKinId;
  const id = newId(w);
  let family = familyId === null ? undefined : w.families[familyId];
  if (familyId === null) {
    family = { id: newId(w), name: lastName, memberIds: [] };
    w.families[family.id] = family;
  }
  if (family === undefined) throw new Error(`unknown family ${familyId}`);
  const { country, currency } = w.pack;
  const person: Person = {
    id, firstName, lastName, sex, birthDay, deathDay: null, familyId: family.id, country, currency, repIndustry: 0, repPublic: 0, isPlayer: false,
    // Where abilities do not grow each has one for ever: as good as anybody.
    ...(!w.pack.params.abilities.grows && { flat: averageAbility(w) }),
  };
  for (const key of ['look', 'traits', 'kin', 'gifts', 'adopted'] as const) if (extras[key] !== undefined) setExtra(person, key, extras[key]);
  w.persons[id] = person;
  personCame(w, person);
  joinFamily(family, id);
  person.repIndustry = startingFame(w, id, bornHouseOf(w, id) ?? family.id);
  return person;
}

/** Completed years; for the dead, the age they died at. */
export function age(w: World, p: Pick<Person, 'birthDay' | 'deathDay'>): number {
  return yearsBetween(p.birthDay, p.deathDay ?? w.day);
}

/** Probability of dying within a year at the given age. */
export function yearlyMortality(w: World, years: number): number {
  let probability = 0;
  for (const band of w.pack.params.model.mortality) {
    if (band.fromAge > years) break;
    probability = band.probability;
  }
  return probability;
}

/** Whether the draw that a relative of the player has for themself, and not of the world, falls on them on that 1 January: it can be asked before the day comes. */
export const diesInYear = (w: World, id: Id, day: Day): boolean =>
  // Of who has married into the family since the signs of that year were felt, or was played until then, nobody would have had any.
  !(isKinId(id) && (w.persons[id]!.wed?.day ?? -Infinity) > addMonths(day, -SIGN_MONTHS)) && !(w.dynasty?.heads.some(({ personId, to }) => personId === id && to !== null && to > addMonths(day, -SIGN_MONTHS)) ?? false) && hash01(w.seed, id, KIN_DRAW, DEATH, day) < yearlyMortality(w, yearsBetween(w.persons[id]!.birthDay, day));

/**
 * Decides who dies this year and returns their ids, ascending. The caller
 * must then call `settleDeath` and `leaveAllPosts` for each. The player does not die. Their relatives have a draw of
 * their own: how many of them are left must not change who else dies. So has whoever came into the world for the family of the player; of who comes from
 * the world, has married into the family and whose death is for health.ts to decide, the draw is taken and thrown away. Who has come into it for a great family has a draw of their own too.
 */
export function stepPeopleYear(w: World): Id[] {
  const died: Id[] = [];
  const persons = Object.values(w.persons).sort((a, b) => a.id - b.id);
  for (const p of persons) {
    if (p.deathDay !== null || p.isPlayer) continue;
    const lives = isFamilyKinId(p.id) || sharesFamily(w, p.id) ? !diesInYear(w, p.id, w.day) : !chance(w, yearlyMortality(w, age(w, p)));
    // Of those who come into the world as children, nobody dies before they are of age.
    if (lives || ownsDeath(w, p.id) || (isFamilyKinId(p.id) && isMinor(w, p.id))) continue;
    p.deathDay = w.day;
    died.push(p.id);
  }
  return died;
}

/**
 * Each 1 January, once the first decades are over: what those with more than a comfortable
 * sum in cash spend of it, or leave in taxes. Never the player, who has a way of life, nor
 * who shares it (`spendsAsPlayer`).
 */
export function stepSpendingYear(w: World): void {
  const on = ramp(w);
  if (on === 0) return;
  const { spendFrom, spendY } = w.pack.params.model.long.money;
  for (const key in w.persons) {
    const { id, deathDay, isPlayer } = w.persons[key]!;
    if (deathDay !== null || isPlayer || spendsAsPlayer(w, id)) continue;
    const spare = balance(w, id) - spendFrom;
    if (spare > 0) transfer(w, id, WORLD, Math.floor(on * spendY * spare), 'living');
  }
}

/** The least cash that calls for an heir where there are no relatives, no shares and nobody who invests. */
export const ESTATE_FOR_AN_HEIR: Cents = 5_000_000_00;

/** Whether what the dead leaves must go to somebody, even if somebody has to be found. */
function callsForHeir(w: World, dead: Person): boolean {
  return w.holdings[dead.id] !== undefined || w.investorProfiles[dead.id] !== undefined
    || balance(w, dead.id) >= ESTATE_FOR_AN_HEIR;
}

/** In this order the relatives of who has died come first: who they were married to, those who come from them, those they come from, and the others by how far they are. */
const HEIRS: readonly Relation[] = ['spouse', 'child', 'grandchild', 'descendant', 'parent', 'sibling', 'nephew'];

/**
 * Of who is not under the rules of estates (`estateRules`), whoever is nearest by kin takes all they leave, the grown before the others and then the eldest: never the player. Undefined if there is nobody.
 */
function heirByKin(w: World, dead: Person): Person | undefined {
  const rank = (id: Id): number => {
    const at = HEIRS.indexOf(relationOf(w, dead.id, id)!);
    return at === -1 ? HEIRS.length : at;
  };
  return relativesOf(w, dead.id, HEIR_STEPS)
    .flatMap((id) => (w.persons[id]?.deathDay === null && id !== w.playerId ? [{ p: w.persons[id], rank: rank(id), young: Number(isMinor(w, id)) }] : []))
    .sort((a, b) => a.rank - b.rank || a.young - b.young || a.p.birthDay - b.p.birthDay || a.p.id - b.p.id)[0]?.p;
}

/** For whose family somebody comes into the world on the day that person dies: that of who is played, or a great one. */
const sideOf = (w: World, dead: Person): 'player' | 'house' => (isKinId(dead.id) || isTold(w, dead.id) || sharesFamily(w, dead.id) ? 'player' : 'house');

/** Somebody of an age to have what others leave, whom the world had not heard of, of that family or of one of their own; without a draw of the world, or an id of it. */
function unheardOf(w: World, dead: Person, familyId: Id | null, lastName: string): Person {
  const u = (which: number) => hash01(w.seed, dead.id, KIN_DRAW, HEIR, which);
  const sex = u(0) < 0.5 ? 'm' : 'f';
  const names = sex === 'm' ? w.pack.names.male : w.pack.names.female;
  const [youngest, oldest] = NEW_HEIR_AGE;
  return bringKin(w, { of: sideOf(w, dead), familyId, lastName, sex, firstName: names[Math.floor(u(1) * names.length)]!, birthDay: w.day - Math.ceil((youngest + (oldest - youngest) * u(2)) * DAYS_PER_YEAR) });
}

/** Shares must be somebody's: where estates are not divided, for who has come into the world for the family of the player, or is of a great one, and leaves nobody, a relative of theirs. */
const unknownRelative = (w: World, dead: Person): Person => unheardOf(w, dead, dead.familyId, dead.lastName);

/** Whoever buys what nobody else has the cash for: of no family of anybody's. */
function newcomer(w: World, dead: Person): Person {
  const { last } = w.pack.names, at = Math.floor(hash01(w.seed, dead.id, KIN_DRAW, HEIR, 3) * last.length);
  return unheardOf(w, dead, null, last[at] === dead.lastName ? last[(at + 1) % last.length]! : last[at]!);
}

/**
 * The oldest living adult of the family, never the player; or else somebody new, if what
 * is left calls for it. Null if the line ends here. Of who has kin written, first of all whoever is nearest (`heirByKin`).
 */
function heirOf(w: World, dead: Person): Person | null {
  if (dead.kin !== undefined) {
    const nearest = heirByKin(w, dead);
    if (nearest !== undefined) return nearest;
    // No heir is made up for the money alone of a relative of the player.
    if (isFamilyKinId(dead.id) || isTold(w, dead.id) || houseOf(w, dead.id) !== null) return w.holdings[dead.id] === undefined ? null : unknownRelative(w, dead);
  }
  // Relatives who died on the same day may still be waiting for their own `settleDeath`.
  const [eldest] = w.families[dead.familyId]!.memberIds
    .map((id) => w.persons[id]!)
    .filter((p) => p.deathDay === null && !p.isPlayer && age(w, p) >= ADULT_AGE)
    .sort((a, b) => a.birthDay - b.birthDay || a.id - b.id);
  if (eldest !== undefined) return eldest;
  if (!callsForHeir(w, dead)) return null;
  return createPerson(w, { familyId: dead.familyId, birthDay: randomBirthDay(w, NEW_HEIR_AGE) });
}

/** An angel's heir takes over as investor, unless they already invest. */
function passInvestorProfile(w: World, dead: Person, heir: Person | undefined): void {
  const profile = w.investorProfiles[dead.id];
  if (profile === undefined) return;
  delete w.investorProfiles[dead.id];
  // Nobody who is not of age goes about looking for companies.
  if (heir === undefined || w.investorProfiles[heir.id] !== undefined || isMinor(w, heir.id)) return;
  w.investorProfiles[heir.id] = { ...profile, holderId: heir.id };
}

/**
 * Passes everything a dead person holds to an heir, or, where the line ends, their
 * savings to the world: there is nothing else then. The posts they held are not
 * touched here: the caller then calls `leaveAllPosts` (team.ts) for them. Of who is under the rules of estates (`estateRules`) it is divided and taxed instead, by estate.ts; returns
 * what each has had of it, and nothing of the others.
 */
export function settleDeath(w: World, personId: Id): EstatePart[] {
  const dead = w.persons[personId];
  if (dead === undefined) throw new Error(`unknown person ${personId}`);
  if (dead.deathDay === null) throw new Error(`person ${personId} is alive`);

  const family = w.families[dead.familyId]!;
  family.memberIds = family.memberIds.filter((id) => id !== dead.id);
  // The dead subscribe to nothing: what they had in escrow is inherited as cash.
  withdrawAll(w, dead.id);
  payLoansOf(w, dead.id);
  // Of whose family nothing is written, but that they have one, it goes to the eldest of it as in all the others.
  if (estateRules(w, dead) !== null && dead.kin !== undefined) {
    askThoseGiven(w, dead.id);
    const parts = divide(w, dead.id);
    if (parts.length === 0) return leaveToNobody(w, dead);
    passInvestorProfile(w, dead, parts.map((part) => w.persons[part.personId]!).find(({ id }) => id !== w.playerId && !isMinor(w, id)));
    return settleEstate(w, dead.id, parts);
  }
  const heir = heirOf(w, dead);
  // Where everybody is under the rules, whoever it is has all of it as before, and is taxed as anybody.
  if (heir !== null && estateRules(w, dead) !== null && w.pack.params.estate.reach === 'world') {
    passInvestorProfile(w, dead, heir);
    return settleEstate(w, dead.id, divide(w, dead.id, heir.id));
  }
  passDues(w, dead.id, heir === null ? [] : [{ personId: heir.id, value: 1 }]);
  if (heir === null) {
    payOff(w, dead.id);
    return [];
  }
  passInvestorProfile(w, dead, heir);
  const cash = balance(w, dead.id);
  tellSpouseHeir(w, dead.id, heir.id, () => { const shares = companiesOf(w, dead.id).map((id): [Id, number] => [id, w.companies[id]!.shares[dead.id]!]); return { sum: hadBy(w, { cash, shares }), companies: shares.length }; });
  if (cash >= 0) transfer(w, dead.id, heir.id, cash, 'inheritance');
  else transfer(w, heir.id, dead.id, -cash, 'inheritance');
  passShares(w, dead.id, heir.id);
  return [];
}

/** What is left goes back to the world; or what is missing comes from it: only the player can owe money. */
function payOff(w: World, deadId: Id): void {
  const left = balance(w, deadId);
  if (left >= 0) transfer(w, deadId, WORLD, left, 'inheritance');
  else transfer(w, WORLD, deadId, -left, 'inheritance');
}

function passShares(w: World, deadId: Id, heirId: Id): void {
  for (const companyId of companiesOf(w, deadId)) {
    const shares = w.companies[companyId]!.shares[deadId]!;
    takeWithCost(w, heirId, companyId, shares, basisOf(w, deadId, companyId));
    transferShares(w, companyId, deadId, heirId, shares);
  }
}

/** Nobody is there to have it: the shares are sold (R231), and the money, and what they owed, are the world's. */
function leaveToNobody(w: World, dead: Person): EstatePart[] {
  passInvestorProfile(w, dead, undefined);
  passDues(w, dead.id, []);
  const companies = sellEstate(w, dead.id, () => newcomer(w, dead).id);
  if (companies > 0 && isTold(w, dead.id)) tellEstate(w, 'estateSold', { personId: dead.id }, { companies });
  payOff(w, dead.id);
  return [];
}

// What a person is worth is worked out with the rankings; kept here for those who ask people.ts for it.
export { netWorth } from './rankings';
