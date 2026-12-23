/** People: generation, ageing, death, succession and personal wealth. */
import { yearsBetween } from './calendar';
import { companiesOf, stake, transferShares } from './captable';
import { initialFame } from './fame';
import { balance, newId, transfer } from './ledger';
import { chance, pick, randInt, randNormal } from './rng';
import { addRole, removeRole, rolesOf } from './roles';
import { withdrawAll } from './rounds';
import { recordStory } from './story';
import type { Cents, Company, Family, Id, Person, World } from './types';
import { trueValuation } from './valuation';

const ADULT_AGE = 18;
/** [youngest, oldest] age of a newly created person, and of a newly created heir. */
const NEW_ADULT_AGE = [22, 70] as const;
const NEW_HEIR_AGE = [25, 45] as const;
const DAYS_PER_YEAR = 365.2425;

/** A birthday that makes someone today between `min` and `max` years old. */
export function randomBirthDay(w: World, [min, max]: readonly [number, number]): number {
  const years = randInt(w, min, max);
  // The margins absorb leap days, so the completed years are exactly `years`.
  return w.day - Math.ceil(years * DAYS_PER_YEAR) - 2 - randInt(w, 0, 360);
}

function createFamily(w: World, name: string): Family {
  const family: Family = { id: newId(w), name, memberIds: [] };
  w.families[family.id] = family;
  return family;
}

/** Adds an adult to the world; without `familyId`, the first of a new family. */
export function createPerson(
  w: World,
  opts: Partial<Pick<Person, 'firstName' | 'sex' | 'birthDay' | 'familyId' | 'skill' | 'lastName'>> = {},
): Person {
  const relatives = opts.familyId === undefined ? undefined : w.families[opts.familyId];
  if (opts.familyId !== undefined && relatives === undefined) {
    throw new Error(`unknown family ${opts.familyId}`);
  }
  const { names, country, currency } = w.pack;
  const sex = opts.sex ?? (chance(w, 0.5) ? 'm' : 'f');
  const firstName = opts.firstName ?? pick(w, sex === 'm' ? names.male : names.female);
  const lastName = opts.lastName ?? relatives?.name ?? pick(w, names.last);
  const birthDay = opts.birthDay ?? randomBirthDay(w, NEW_ADULT_AGE);
  const skill = opts.skill ?? Math.min(0.98, Math.max(0.02, randNormal(w, 0.5, 0.18)));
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
    skill,
    repIndustry: initialFame(w, id),
    repPublic: 0,
    isPlayer: false,
  };
  w.persons[person.id] = person;
  w.families[person.familyId]!.memberIds.push(person.id);
  return person;
}

/** Completed years; for the dead, the age they died at. */
export function age(w: World, p: Person): number {
  return yearsBetween(p.birthDay, p.deathDay ?? w.day);
}

/** Probability of dying within a year at the given age. */
function yearlyMortality(w: World, years: number): number {
  let probability = 0;
  for (const band of w.pack.params.model.mortality) {
    if (band.fromAge > years) break;
    probability = band.probability;
  }
  return probability;
}

/**
 * Decides who dies this year and returns their ids, ascending. The caller
 * must then call `settleDeath` for each. The player does not die.
 */
export function stepPeopleYear(w: World): Id[] {
  const died: Id[] = [];
  const persons = Object.values(w.persons).sort((a, b) => a.id - b.id);
  for (const p of persons) {
    if (p.deathDay !== null || p.isPlayer) continue;
    if (!chance(w, yearlyMortality(w, age(w, p)))) continue;
    p.deathDay = w.day;
    died.push(p.id);
  }
  return died;
}

/** The oldest living adult of the family, or else a new one; never the player. */
function heirOf(w: World, dead: Person): Person {
  // Relatives who died on the same day may still be waiting for their own `settleDeath`.
  const [eldest] = w.families[dead.familyId]!.memberIds
    .map((id) => w.persons[id]!)
    .filter((p) => p.deathDay === null && !p.isPlayer && age(w, p) >= ADULT_AGE)
    .sort((a, b) => a.birthDay - b.birthDay || a.id - b.id);
  return (
    eldest ??
    createPerson(w, { familyId: dead.familyId, birthDay: randomBirthDay(w, NEW_HEIR_AGE) })
  );
}

/** An angel's heir takes over as investor, unless they already invest. */
function passInvestorProfile(w: World, dead: Person, heir: Person): void {
  const profile = w.investorProfiles[dead.id];
  if (profile === undefined) return;
  delete w.investorProfiles[dead.id];
  if (w.investorProfiles[heir.id] !== undefined) return;
  w.investorProfiles[heir.id] = { ...profile, holderId: heir.id };
}

/** Puts someone new to the world at the head of the company, in place of whoever leads it. */
export function appointNewCeo(w: World, company: Company): Person {
  const ceo = createPerson(w);
  // Whoever led it may have gone already, with all their posts.
  if (rolesOf(w, company.ceoId).some((r) => r.companyId === company.id && r.kind === 'ceo')) {
    removeRole(w, company.ceoId, company.id, 'ceo');
  }
  addRole(w, { personId: ceo.id, companyId: company.id, kind: 'ceo', area: null, sinceDay: w.day });
  company.ceoId = ceo.id;
  company.ceoSinceDay = w.day;
  recordStory(w, company.id, 'ceo', { ref: ceo.id });
  return ceo;
}

/** Passes everything a dead person holds to an heir and fills the posts they held. */
export function settleDeath(w: World, personId: Id): void {
  const dead = w.persons[personId];
  if (dead === undefined) throw new Error(`unknown person ${personId}`);
  if (dead.deathDay === null) throw new Error(`person ${personId} is alive`);

  const family = w.families[dead.familyId]!;
  family.memberIds = family.memberIds.filter((id) => id !== dead.id);
  const heir = heirOf(w, dead);
  passInvestorProfile(w, dead, heir);
  // The dead subscribe to nothing: what they had in escrow is inherited as cash.
  withdrawAll(w, dead.id);
  const cash = balance(w, dead.id);
  if (cash >= 0) transfer(w, dead.id, heir.id, cash, 'inheritance');
  else transfer(w, heir.id, dead.id, -cash, 'inheritance');
  for (const companyId of companiesOf(w, dead.id)) {
    transferShares(w, companyId, dead.id, heir.id, w.companies[companyId]!.shares[dead.id]!);
  }

  for (const role of [...rolesOf(w, dead.id)]) removeRole(w, dead.id, role.companyId, role.kind, role.area);
  // By ascending id; nothing here adds or removes a company.
  for (const id of w.companyIds) {
    const company = w.companies[id]!;
    if (company.ceoId === dead.id) appointNewCeo(w, company);
  }
}

/** Cash plus holdings: listed shares at market price, private stakes at true value. */
export function netWorth(w: World, holderId: Id): Cents {
  return companiesOf(w, holderId).reduce((total, companyId) => {
    const c = w.companies[companyId]!;
    const value =
      c.listed && c.price !== null
        ? (c.shares[holderId] ?? 0) * c.price
        : Math.round(stake(w, companyId, holderId) * trueValuation(w, c));
    return total + value;
  }, balance(w, holderId));
}
