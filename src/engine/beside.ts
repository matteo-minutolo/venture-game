/**
 * Beside the tables of people, of their posts and of companies, the same things where they are quick to find: by id in a list, and everybody in order. Never saved, and nothing of the world is decided by it.
 *
 * One id far above the others, of somebody born to a family (kinIds.ts), and browsers keep the whole table as a dictionary: to read of anybody takes four times as long, and to go through all of them ten. It is
 * asked of somebody for every post of every company, every day. Whoever writes in the tables says so here: people.ts and memory.ts for who comes and who goes, roles.ts for the posts, lifecycle.ts for companies.
 */
import { isFarId } from './holdingIds';
import type { Company, Id, Person, Role, RoleKind, World } from './types';

/** How long to make a list that has to hold that id: ids only grow, and after a century most of the places are of who is no more. */
export const roomFrom = (id: Id): number => Math.max(1_024, Math.ceil(1.25 * id));

/** What is known of a table: what has been asked of it, by id, but for the ids far above the others; also that there is nothing, which is asked of every fund that looks at a company. */
class Beside<T> {
  private byId: (T | null | undefined)[] = [];

  constructor(private readonly table: Record<Id, T>) {}

  get(id: Id): T | undefined {
    if (id < 0 || isFarId(id)) return this.table[id];
    const known = id < this.byId.length ? this.byId[id] : undefined;
    return known === undefined ? this.ask(id) : known ?? undefined;
  }

  private ask(id: Id): T | undefined {
    const one = this.table[id];
    if (id >= this.byId.length) {
      // Made with room for more: a list that is written far beyond its end becomes a dictionary as well.
      const longer = new Array<T | null | undefined>(roomFrom(id));
      for (let i = 0; i < this.byId.length; i++) longer[i] = this.byId[i];
      this.byId = longer;
    }
    this.byId[id] = one ?? null;
    return one;
  }

  forget(id: Id): void {
    if (id >= 0 && id < this.byId.length) this.byId[id] = undefined;
  }
}

class People extends Beside<Person> {
  /** Everybody there is, by ascending id; null if it has to be made anew. */
  all: Person[] | null = null;
  /** How many of them, the first, have an id of the world: whoever comes with one is after these. */
  private ofWorld = 0;

  everybody(w: World): readonly Person[] {
    if (this.all === null) {
      this.all = Object.values(w.persons);
      const far = this.all.findIndex(({ id }) => isFarId(id));
      this.ofWorld = far === -1 ? this.all.length : far;
    }
    return this.all;
  }

  /** Puts in its place who has just come, as nearly everybody does: with an id above those of all the others, or of all the others of the world. */
  add(person: Person): void {
    if (this.all === null) return;
    const { id } = person, far = isFarId(id), at = far ? this.all.length : this.ofWorld;
    if (at > 0 && this.all[at - 1]!.id >= id) this.all = null;
    else {
      if (at === this.all.length) this.all.push(person);
      else this.all.splice(at, 0, person);
      if (!far) this.ofWorld += 1;
    }
  }
}

const people = new WeakMap<World['persons'], People>();
let [askedPeople, lastPeople]: [World['persons'] | null, People | null] = [null, null];
function peopleOf(w: World): People {
  if (askedPeople === w.persons) return lastPeople!;
  let known = people.get(w.persons);
  if (known === undefined) people.set(w.persons, known = new People(w.persons));
  [askedPeople, lastPeople] = [w.persons, known];
  return known;
}

/** Somebody the world has, as `w.persons[id]`: for what is asked many times a day. */
export const personOf = (w: World, id: Id): Person | undefined => peopleOf(w).get(id);

/** Everybody the world has, the dead of today too, by ascending id. Not to be kept, nor gone through while somebody comes or goes: it is the very list that changes with them. */
export const everyPerson = (w: World): readonly Person[] => peopleOf(w).everybody(w);

/** Somebody has just come into the world: `w.persons` has them already. */
export function personCame(w: World, person: Person): void {
  const known = peopleOf(w);
  known.forget(person.id);
  known.add(person);
}
/** Somebody is no more in it: `w.persons` has them no longer. */
export function personLeft(w: World, id: Id): void {
  const known = peopleOf(w);
  known.forget(id);
  known.all = null;
}

/** How many posts of each kind somebody has, in one number: up to 127 of each, and nobody has the attention for twenty. */
const EACH: Record<RoleKind, number> = { ceo: 1, cLevel: 2 ** 7, chair: 2 ** 14, director: 2 ** 21, shareholder: 0 };
export const howMany = (tally: number, kind: Exclude<RoleKind, 'shareholder'>): number => Math.floor(tally / EACH[kind]) % 128;
/** Of who works at the head of a company, or in one of its areas. */
export const isAtWork = (tally: number): boolean => tally % 2 ** 14 > 0;

class Posts extends Beside<Role[]> {
  /** Of who has been asked about, by id: one more than the number above; 0 for who has not. */
  private tallies = new Int32Array(1_024);

  tally(id: Id): number {
    const isKept = id >= 0 && !isFarId(id), known = isKept && id < this.tallies.length ? this.tallies[id]! : 0;
    if (known > 0) return known - 1;
    let sum = 0;
    for (const { kind } of this.get(id) ?? []) sum += EACH[kind];
    if (!isKept) return sum;
    if (id >= this.tallies.length) {
      const longer = new Int32Array(roomFrom(id));
      longer.set(this.tallies);
      this.tallies = longer;
    }
    this.tallies[id] = sum + 1;
    return sum;
  }

  override forget(id: Id): void {
    super.forget(id);
    if (id >= 0 && id < this.tallies.length) this.tallies[id] = 0;
  }
}

const posts = new WeakMap<World['roles'], Posts>();
let [askedPosts, lastPosts]: [World['roles'] | null, Posts | null] = [null, null];
function postsOf(w: World): Posts {
  if (askedPosts === w.roles) return lastPosts!;
  let known = posts.get(w.roles);
  if (known === undefined) posts.set(w.roles, known = new Posts(w.roles));
  [askedPosts, lastPosts] = [w.roles, known];
  return known;
}

/** The posts of somebody, as `w.roles[id]`; undefined for who has none. */
export const postsHeld = (w: World, id: Id): Role[] | undefined => postsOf(w).get(id);
/** How many of each kind they have: see `howMany` and `isAtWork`. */
export const tallyOfPosts = (w: World, id: Id): number => postsOf(w).tally(id);
/** They have a post more, or one less: `w.roles` says so already. */
export const postsChanged = (w: World, id: Id): void => postsOf(w).forget(id);

/** The companies that work, by id, and in order: asked about a thousand times a year for each of them. */
class Companies extends Beside<Company> {
  private all: Company[] = [];

  /** All of them, by ascending id: made anew if they are not those of the list of the world. */
  inOrder({ companies, companyIds }: World): readonly Company[] {
    const { all } = this, { length } = companyIds;
    if (all.length !== length || (length > 0 && all[length - 1]!.id !== companyIds[length - 1])) this.all = companyIds.map((id) => companies[id]!);
    return this.all;
  }

  leave(id: Id): void {
    this.forget(id);
    this.all = [];
  }
}

const companies = new WeakMap<World['companies'], Companies>();
let [askedCompanies, lastCompanies]: [World['companies'] | null, Companies | null] = [null, null];
function companiesOf(w: World): Companies {
  if (askedCompanies === w.companies) return lastCompanies!;
  let known = companies.get(w.companies);
  if (known === undefined) companies.set(w.companies, known = new Companies(w.companies));
  [askedCompanies, lastCompanies] = [w.companies, known];
  return known;
}

/** The company, as `w.companies[id]`. */
export const companyAt = (w: World, id: Id): Company | undefined => companiesOf(w).get(id);
/** Every company that works, by ascending id. Not to be kept, nor gone through while any comes or goes. */
export const companiesInOrder = (w: World): readonly Company[] => companiesOf(w).inOrder(w);
/** A company has just come into the world: `w.companies` has it already. */
export const companyCame = (w: World, id: Id): void => companiesOf(w).forget(id);
/** A company is no more in it: `w.companies` has it no longer. */
export const companyLeft = (w: World, id: Id): void => companiesOf(w).leave(id);
