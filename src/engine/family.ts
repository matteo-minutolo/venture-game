/**
 * The family the player comes from: their parents, and the people in business who have known them for years. Made once, with the player,
 * and never drawn from `world.rng`: always as many ids, whatever was chosen, so that the rest of the world goes on the same.
 */
import { averageAbility } from './abilities';
import { note } from './bonds';
import { isMajor, meet } from './careers';
import { setExtra } from './columns';
import { nameKey } from './identities';
import { bornLook, GENES, lookOf, readLook, withGene } from './looks';
import type { Look } from './looks';
import { bornRemembered } from './memory';
import { age, createPerson, KIN_DRAW } from './people';
import { hash01 } from './rng';
import { traitsOf } from './traits';
import type { Id, Person, World } from './types';

/** Which draw of the family is which; 0 is of who dies (see `stepPeopleYear`). */
const YEARS = 1, DAYS = 2, NAME = 3, GENE = 4, SKIN = 5, LIFE = 6, CONTACT = 7;
const DAYS_PER_YEAR = 365.2425;
/** The youngest that a parent who is already gone may have been. */
const GONE_FROM_AGE = 70;

/** So many whole years, and a part of another, in days. The margins absorb leap days. */
const daysOf = (years: number, u: number) => Math.ceil(years * DAYS_PER_YEAR) + 2 + Math.floor(u * 361);
const between = (least: number, most: number, u: number) => least + Math.floor(u * (most - least + 1));

/** The first name of a parent: not one that would make them a namesake of the player, or of a real person. */
function nameFor(w: World, { firstName, lastName }: Person, sex: 'm' | 'f', u: number): string {
  const all = sex === 'm' ? w.pack.names.male : w.pack.names.female;
  const taken = new Set(w.identities?.taken.people);
  const free = all.filter((name) => nameKey(name) !== nameKey(firstName) && !taken.has(`${name} ${lastName}`));
  const names = free.length === 0 ? all : free;
  return names[Math.floor(u * names.length)]!;
}

/**
 * The faces of the two parents, worked out from that of the child, which may have been chosen: each gene comes from one of the two, and
 * the other has their own. The skin of both is within a step of the child's.
 */
function parentLooks(w: World, child: Person, [mother, father]: readonly [Id, Id]): [Look, Look] {
  const { genes } = readLook(lookOf(w, child.id));
  const lookFor = (id: Id, isMother: boolean) => GENES.reduce((look, gene, i) => {
    const step = genes[i]!;
    if (hash01(w.seed, child.id, KIN_DRAW, GENE, i) < 0.5 === isMother) return withGene(look, gene.id, step);
    if (gene.id !== 'skin') return look;
    const near = step + between(-1, 1, hash01(w.seed, id, KIN_DRAW, SKIN));
    return withGene(look, gene.id, Math.min(gene.steps - 1, Math.max(0, near)));
  }, bornLook(w.seed, id, id));
  return [lookFor(mother, true), lookFor(father, false)];
}

/**
 * Gives the player a mother and a father as well known as their family is, who have nothing: no post, shares or money. Whoever would be
 * too old by now has died already, and is remembered.
 */
export function addParents(w: World, player: Person): void {
  const { olderBy: [least, most], rememberedFrom } = w.pack.params.creation.parents;
  const make = (sex: 'm' | 'f') => {
    // The id that they are about to have.
    const draw = (which: number) => hash01(w.seed, w.nextId, KIN_DRAW, which);
    return createPerson(w, {
      sex, firstName: nameFor(w, player, sex, draw(NAME)), lastName: player.lastName, familyId: player.familyId, flat: averageAbility(w),
      birthDay: player.birthDay - daysOf(between(least, most, draw(YEARS)), draw(DAYS)),
    });
  };
  const parents = [make('f'), make('m')] as const;
  const ids: [Id, Id] = [parents[0].id, parents[1].id];
  const looks = parentLooks(w, player, ids);
  setExtra(player, 'kin', { parents: ids, partners: [], children: [] });
  parents.forEach((parent, i) => {
    parent.repIndustry = player.repIndustry;
    setExtra(parent, 'look', looks[i]!);
    setExtra(parent, 'kin', { parents: [], partners: [ids[1 - i]!], children: [player.id] });
  });
  for (const parent of parents) {
    if (age(w, parent) < rememberedFrom) continue;
    const draw = (which: number) => hash01(w.seed, parent.id, KIN_DRAW, which);
    const lived = between(Math.min(GONE_FROM_AGE, rememberedFrom - 1), rememberedFrom - 1, draw(LIFE));
    bornRemembered(w, parent.id, parent.birthDay + daysOf(lived, draw(DAYS)));
  }
  // Nobody has to discover who their own parents are.
  for (const id of ids) {
    const n = traitsOf(w, id).length;
    if (w.persons[id] !== undefined && n > 0) w.player!.knownTraits[id] = n;
  }
}

/** The player's living parents are among those they know: from the first day, or from that on which what others think of the player begins to count. */
export function meetParents(w: World): void {
  const parents = w.playerId === null ? [] : w.persons[w.playerId]?.kin?.parents ?? [];
  for (const id of parents) if (w.persons[id]?.deathDay === null) meet(w, id);
}

/**
 * People with a post in a listed or established company who have known the family for years: from the first day the player has met them and
 * knows a trait of each. A larger circle holds a smaller one, so that no family finds better people than another. As many as there are, if
 * there are fewer. Never who leads or chairs a company or holds shares: those may bear the name of a real person (see `namePeople` in
 * overlay.ts), of whom nothing is to be invented, and with those names or without the player must know the same people.
 */
export function addContacts(w: World, playerId: Id, howMany: number): void {
  const [working, atTheTop] = [new Set<Id>(), new Set<Id>()];
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    atTheTop.add(c.ceoId);
    if (c.board?.chairId != null) atTheTop.add(c.board.chairId);
    if (!isMajor(c)) continue;
    for (const exec of Object.values(c.execs)) if (exec !== null) working.add(exec.personId);
    for (const { personId } of c.board?.seats ?? []) working.add(personId);
  }
  const contacts = [...working]
    .filter((id) => id !== playerId && w.persons[id]?.deathDay === null && !atTheTop.has(id) && w.holdings[id] === undefined)
    .map((id) => ({ id, draw: hash01(w.seed, id, KIN_DRAW, CONTACT) }))
    .sort((a, b) => a.draw - b.draw || a.id - b.id)
    .slice(0, howMany);
  for (const { id } of contacts) {
    note(w, id, playerId, 'familyFriend');
    if (traitsOf(w, id).length > 0) w.player!.knownTraits[id] = 1;
  }
}
