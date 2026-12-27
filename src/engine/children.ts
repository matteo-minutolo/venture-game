/**
 * The children of the player, and of their relatives: how they come, what they are born with, and what forms as they grow. All of it is drawn by `hash01`: whoever plays without
 * a family has the same world. What they can do is hidden, from who has them too (see schooling.ts for from when it can be told).
 */
import { atAge, giftsAtBirth, giftsOf } from './abilities';
import { addMonths, yearsBetween, ymd } from './calendar';
import { meet } from './careers';
import { setExtra } from './columns';
import { tellFamily } from './household';
import type { FamilyTold } from './household';
import { isMinor, kinOf, minorsOf, relativesOf, spouseOf } from './kin';
import { BIRTH_DRAW, GIFT_DRAW, NAME_DRAW } from './kinIds';
import { balance, transfer } from './ledger';
import { bornLook, lookOf, mixLooks, natureOf, NATURES } from './looks';
import { bringKin } from './people';
import type { NewKin } from './people';
import { hash01 } from './rng';
import { broughtUpFrom } from './schooling';
import { discover, growInto, inheritedPull, inheritTraits, traitsOf, traitsSeen, traitThatForms } from './traits';
import { WORLD } from './types';
import type { Cents, ChildCommand, CommandResult, Day, ErrorCode, FamilyBlock, Id, Person, TraitId, World } from './types';
import type { ChildOffer } from './viewTypes';

/** The most characters of a first name (as `NAME_LENGTH` of creation.ts, which knows of no family). */
const NAME_LENGTH = 30;
/** Which draw of a birth is which: whether one comes, and who may be adopted; and of who is adopted. */
const COMES = 0, ADOPTED = 1, WHO = 2;
const SEX = 0, NAME = 1, BIRTHDAY = 2, FACE = 3;
/** Of what a child is born with, the only one that is not of a trait (see traits.ts). */
const BORN_SEX = 20;
/** Relatives of the player so near that who they are is followed as they grow: the children of a nephew are four steps away. */
const NEAR_STEPS = 4;
const OF_AGE = 18;

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** What somebody was born with for each ability, before what studies and traits add: what their children have from them. Never what they have become. */
export const bornOf = (w: World, id: Id): number[] => giftsOf(w, w.persons[id]);

// ---- Who they are

/** A first name for a child, by that draw: never one of `taken`, nor one that with that surname would be a real person's. */
function childName(w: World, sex: 'm' | 'f', lastName: string, taken: readonly string[], u: number): string {
  const names = sex === 'm' ? w.pack.names.male : w.pack.names.female;
  const real = w.identities?.taken.people ?? [];
  const from = Math.floor(u * names.length);
  const inOrder = names.map((_, i) => names[(from + i) % names.length]!);
  return inOrder.find((name) => !taken.includes(name) && !real.includes(`${name} ${lastName}`)) ?? inOrder[0]!;
}

/** Of the two, whose family a child is of, and whose surname they have: the player, or else who is of the family that is played, or else the first. */
function whoseFamily(w: World, parents: readonly Person[]): Person {
  const chosen = parents.find(({ id }) => id === w.playerId) ?? parents.find(({ familyId }) => familyId === w.dynasty?.familyId) ?? parents[0];
  if (chosen === undefined) throw new Error('a child of nobody the world knows');
  return chosen;
}

/** Writes that they are the child of those, on the parents too. */
function writeKin(w: World, childId: Id, parents: readonly Id[]): void {
  for (const id of parents) {
    const parent = w.persons[id];
    if (parent === undefined) continue;
    const kin = kinOf(w, id);
    setExtra(parent, 'kin', { ...kin, children: [...kin.children, childId] });
  }
}

/**
 * Who the next child of those two is, or of one of whom the other is not known: by who the two are, and by how many have been born to them. So whatever is done before, another
 * child adopted or the wish put off, it is the same one who comes.
 */
function natureOfNext(w: World, parents: readonly Id[]): number {
  const [one, other] = [Math.min(...parents), parents.length > 1 ? Math.max(...parents) : 0];
  const born = kinOf(w, one).children.filter((id) => (other === 0 || kinOf(w, other).children.includes(id)) && w.persons[id]?.adopted !== true).length;
  return Math.floor(hash01(w.seed, one, BIRTH_DRAW, WHO, other, born) * NATURES);
}

/**
 * The child of those one or two people, born that day, with all that they are: name, face, traits and gifts. Written as each other's; nobody is told, and how they are brought
 * up is for who asked (`broughtUpFrom`, of a child of the player). `of`: for which family they come, see `NewKin`.
 */
export function bearChild(w: World, parents: readonly Id[], birthDay: Day, of: NewKin['of'] = 'player'): Id {
  const known = parents.flatMap((id) => w.persons[id] ?? []);
  const { familyId, lastName } = whoseFamily(w, known);
  const nature = natureOfNext(w, parents);
  const sex = hash01(w.seed, nature, GIFT_DRAW, BORN_SEX) < 0.5 ? 'm' : 'f';
  const taken = [...parents, ...parents.flatMap((parent) => kinOf(w, parent).children)].flatMap((one) => w.persons[one]?.firstName ?? []);
  // Of a parent whom nobody knows, a face as of anybody.
  const looks = [0, 1].map((i) => (known[i] === undefined ? bornLook(w.seed, nature, nature) : lookOf(w, known[i].id))) as [string, string];
  const ids = known.map((parent) => parent.id);
  const gifts = [0, 1].map((i) => (known[i] === undefined ? null : giftsOf(w, known[i]))) as [number[] | null, number[] | null];
  const child = bringKin(w, {
    of, familyId, lastName, sex, birthDay, firstName: childName(w, sex, lastName, taken, hash01(w.seed, nature, NAME_DRAW)),
    look: mixLooks(w.seed, ...looks, nature), traits: inheritTraits(w, nature, ids), kin: { parents: [...parents], partners: [], children: [] },
    ...(w.pack.params.abilities.grows && { gifts: giftsAtBirth(w, nature, gifts, inheritedPull(w, ids)) }),
  });
  writeKin(w, child.id, parents);
  return child.id;
}

// ---- Whether there may be one

const livingChildren = (w: World): Person[] => (w.playerId === null ? [] : kinOf(w, w.playerId).children.flatMap((id) => {
  const child = w.persons[id];
  return child === undefined || child.deathDay !== null ? [] : [child];
}));

/** Why the player may not adopt now, but for the money; null if they may. Whoever they are married to, or if to nobody. */
export const adoptionBlock = (w: World): 'enoughChildren' | null => (livingChildren(w).length >= w.pack.params.children.most ? 'enoughChildren' : null);

/** The mother and the father, if the player and who they are married to are one of each. */
function coupleOf(w: World): { mother: Person; father: Person } | null {
  const spouseId = w.playerId === null ? null : spouseOf(w, w.playerId);
  if (spouseId === null) return null;
  const two = [w.persons[w.playerId!]!, w.persons[spouseId]!];
  const [mother, father] = [two.find(({ sex }) => sex === 'f'), two.find(({ sex }) => sex === 'm')];
  return mother === undefined || father === undefined ? null : { mother, father };
}

/** How likely a child is in a year, by the age of the mother. */
const chanceOf = (w: World, mother: Person): number => atAge(w.pack.params.children.chance, yearsBetween(mother.birthDay, w.day));

/** Why the player may not have a child now with who they are married to; null if they may. */
export function childBlock(w: World): FamilyBlock | null {
  if (w.playerId === null || spouseOf(w, w.playerId) === null) return 'notWed';
  if (adoptionBlock(w) !== null) return 'enoughChildren';
  const couple = coupleOf(w);
  return couple === null || chanceOf(w, couple.mother) === 0 ? 'onlyAdoption' : null;
}

// ---- Adopting

const firstOfYear = (w: World, back: number): Day => {
  const { m, d } = ymd(w.day);
  // The first of this month is there in every year; from it, back to January.
  return addMonths(w.day - d + 1, 1 - m - 12 * back);
};

/** The children who may be adopted this year: as many as there are, the same until it ends, but for those who have come home with the player. */
export function adoptable(w: World): ChildOffer[] {
  const { playerId: me } = w;
  if (me === null) return [];
  const { aYear, ages: [youngest, oldest], cost } = w.pack.params.children.adoption;
  const { y: year } = ymd(w.day);
  const { lastName } = w.persons[me]!;
  // Of those ages all year long.
  const [from, to] = [firstOfYear(w, oldest), firstOfYear(w, youngest)];
  const mine = livingChildren(w);
  return Array.from({ length: aYear }, (_, index): ChildOffer => {
    const u = (which: number) => hash01(w.seed, me, BIRTH_DRAW, ADOPTED, year, index, which);
    const sex = u(SEX) < 0.5 ? 'm' : 'f';
    const face = Math.floor(u(FACE) * 2 ** 31);
    return { index, firstName: childName(w, sex, lastName, [], u(NAME)), sex, birthDay: from + Math.floor(u(BIRTHDAY) * (to - from + 1)), look: bornLook(w.seed, face, face), cost };
  }).filter((offer) => !mine.some(({ birthDay, look }) => birthDay === offer.birthDay && look === offer.look));
}

function adopt(w: World, me: Id, { year, index, cost }: Extract<ChildCommand, { c: 'adopt' }>): CommandResult {
  if (year !== ymd(w.day).y) return refuse('termsChanged');
  const offer = adoptable(w).find((one) => one.index === index);
  if (offer === undefined) return refuse('notFound');
  const block = adoptionBlock(w);
  if (block !== null) return refuse(block);
  if (cost !== offer.cost) return refuse('termsChanged');
  if (cost > balance(w, me)) return refuse('insufficientCash');
  transfer(w, me, WORLD, cost, 'living');
  const { familyId, lastName } = w.persons[me]!;
  const spouse = spouseOf(w, me);
  const parents = spouse === null ? [me] : [me, spouse];
  const { firstName, sex, birthDay, look } = offer;
  const nature = natureOf({ id: 0, look });
  const { id } = bringKin(w, {
    familyId, firstName, lastName, sex, birthDay, look, traits: inheritTraits(w, nature, []), kin: { parents, partners: [], children: [] },
    ...(w.pack.params.abilities.grows && { gifts: giftsAtBirth(w, nature, [null, null], inheritedPull(w, [])) }),
  });
  setExtra(w.persons[id]!, 'adopted', true);
  writeKin(w, id, parents);
  formBefore(w, id);
  setExtra(w.persons[id]!, 'upbringing', { ...broughtUpFrom(w, birthDay), named: true });
  welcome(w, id);
  tellFamily(w, 'childCame', id, { how: 'adopted' }, spouse ?? undefined);
  return OK;
}

/** Nobody has to discover what their own children are like. */
const welcome = (w: World, childId: Id): void => discover(w, childId, traitsOf(w, childId).length);

// ---- What the player asks

function nameChild(w: World, me: Id, { personId, firstName }: Extract<ChildCommand, { c: 'nameChild' }>): CommandResult {
  const child = w.persons[personId];
  if (child?.upbringing === undefined || !kinOf(w, me).children.includes(personId)) return refuse('notYours');
  if (child.upbringing.named === true) return refuse('alreadySo');
  if (w.day >= child.birthDay + w.pack.params.children.nameDays) return refuse('tooLate');
  const name = typeof firstName === 'string' ? firstName.trim() : '';
  if (name === '' || name.length > NAME_LENGTH) return refuse('invalidName');
  if (w.identities?.taken.people.includes(`${name} ${child.lastName}`)) return refuse('nameTaken');
  child.firstName = name;
  setExtra(child, 'upbringing', { ...child.upbringing, named: true });
  return OK;
}

export function carryOutChild(w: World, playerId: Id, cmd: ChildCommand): CommandResult {
  const player = w.player!;
  switch (cmd.c) {
    case 'adopt':
      return adopt(w, playerId, cmd);
    case 'nameChild':
      return nameChild(w, playerId, cmd);
    case 'tryForChild': {
      if (cmd.on === (player.wantsChild !== undefined)) return refuse('alreadySo');
      if (!cmd.on) {
        delete player.wantsChild;
        return OK;
      }
      const block = childBlock(w);
      if (block !== null) return refuse(block);
      player.wantsChild = w.day;
      return OK;
    }
  }
}

// ---- As time goes by

/** Whether a child wanted since that day comes this month, nine months after it, or after the last of the mother's, at the soonest. */
function comesToday(w: World, { mother, father }: { mother: Person; father: Person }, wanted: Day): boolean {
  const last = kinOf(w, mother.id).children.reduce((day, id) => (w.persons[id]?.adopted === true ? day : Math.max(day, w.persons[id]?.birthDay ?? 0)), wanted);
  if (w.day < addMonths(last, w.pack.params.children.waitMonths)) return false;
  const inAMonth = 1 - (1 - chanceOf(w, mother)) ** (1 / 12);
  return hash01(w.seed, mother.id, BIRTH_DRAW, COMES, father.id, w.day) < inAMonth;
}

/** A child is what was wished for: another is to be wished for again. */
function stepBirth(w: World): void {
  const { wantsChild } = w.player!;
  if (wantsChild === undefined) return;
  const couple = childBlock(w) === null ? coupleOf(w) : null;
  if (couple !== null && !comesToday(w, couple, wantsChild)) return;
  delete w.player!.wantsChild;
  if (couple === null) return;
  const me = w.playerId!;
  const spouse = spouseOf(w, me)!;
  const id = bearChild(w, [me, spouse], w.day);
  setExtra(w.persons[id]!, 'upbringing', broughtUpFrom(w, w.day));
  welcome(w, id);
  tellFamily(w, 'childCame', id, { how: 'born' }, spouse);
}

const isMine = (w: World, childId: Id): boolean => w.playerId !== null && kinOf(w, w.playerId).children.includes(childId);

/** What had formed in somebody who comes grown, or half so, at each age they have lived: of whoever was near them nobody knows. */
export function formBefore(w: World, personId: Id): void {
  for (const { at, chance } of w.pack.params.children.traits) if (yearsBetween(w.persons[personId]!.birthDay, w.day) >= at) formAt(w, personId, at, chance, []);
}

/** What forms at that age, by who is near them. */
function formAt(w: World, childId: Id, at: number, chance: number, near: readonly Id[]): void {
  const trait = traitThatForms(w, childId, at, chance, near);
  if (trait === null) return;
  const { mentorId } = w.persons[childId]!.upbringing ?? {};
  // Only of a trait of theirs that the player has discovered: it would tell the others.
  const like = near.find((id) => (id === w.playerId ? traitsOf(w, id) : traitsSeen(w, w.playerId!, id).known).includes(trait));
  formTrait(w, childId, trait, like === undefined ? { why: 'own' } : { why: like === mentorId ? 'mentor' : 'home', like });
}

/** Who they grow up beside: their parents, unless they are at a school far from home, and who teaches them. */
function whoIsNear(w: World, child: Person): Id[] {
  const { school, since, mentorId } = child.upbringing ?? {};
  const isAway = school === 'abroad' && since !== undefined && since <= w.day;
  return [...(isAway ? [] : kinOf(w, child.id).parents), ...(mentorId == null ? [] : [mentorId])];
}

/** Whether they have had that birthday since the first of last month. */
const hasJustTurned = (w: World, { birthDay }: Person, years: number): boolean =>
  yearsBetween(birthDay, w.day) >= years && yearsBetween(birthDay, addMonths(w.day, -1)) < years;

/** Each first of the month: who is born to the player, and who comes to the age of a trait or is eighteen; of the children of relatives nothing is told. */
export function stepChildrenMonth(w: World): void {
  stepBirth(w);
  const me = w.playerId!;
  for (const child of livingChildren(w)) {
    if (!hasJustTurned(w, child, OF_AGE)) continue;
    // From now on they are somebody the player knows, as anybody they may work with.
    meet(w, child.id);
    tellFamily(w, 'cameOfAge', child.id, {});
  }
  const near = new Set([...minorsOf(w), ...relativesOf(w, me, NEAR_STEPS).filter((id) => isMinor(w, id))]);
  for (const id of near) {
    const child = w.persons[id]!;
    for (const { at, chance } of w.pack.params.children.traits) if (hasJustTurned(w, child, at)) formAt(w, id, at, chance, whoIsNear(w, child));
  }
}

/** Something that has happened forms the character of somebody who is growing up (of a card, too): nothing if they are the opposite of it, or are already all that one may be. */
export function formTrait(w: World, childId: Id, trait: TraitId, from?: { why: FamilyTold['traitFormed']['why']; like?: Id; def?: string }): void {
  if (!growInto(w, childId, trait) || !isMine(w, childId)) return;
  welcome(w, childId);
  // What had formed before they came is no news.
  if (from !== undefined && w.persons[childId]!.upbringing !== undefined) tellFamily(w, 'traitFormed', childId, { trait, why: from.why, ...(from.def !== undefined && { def: from.def }) }, from.like);
}

/** What the children who live with the player cost a month, but for their school: with that way of life, or the one they have. */
export function childrenCostM(w: World, lifestyle = w.player?.lifestyle): Cents {
  return lifestyle === undefined ? 0 : minorsOf(w).length * w.pack.params.children.livingM[lifestyle];
}
