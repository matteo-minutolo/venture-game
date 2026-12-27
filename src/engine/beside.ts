/**
 * Beside the tables of people and of their posts, the same things where they are quick to find: by id in a list, and everybody in order. Never saved, and nothing of the world is decided by it.
 *
 * One id far above the others, of somebody born to a family (kinIds.ts), and browsers keep the whole table as a dictionary: to read of anybody takes four times as long, and to go through all of them ten. It is
 * asked of somebody for every post of every company, every day. Whoever writes in the tables says so here: people.ts and memory.ts for who comes and who goes, roles.ts for the posts.
 */
import { isFarId } from './holdingIds';
import type { Id, Person, Role, World } from './types';

/** What is known of a table: what has been asked of it, by id, but for the ids far above the others. */
class Beside<T> {
  private byId: (T | undefined)[] = [];

  constructor(private readonly table: Record<Id, T>) {}

  get(id: Id): T | undefined {
    if (id < 0 || isFarId(id)) return this.table[id];
    const known = id < this.byId.length ? this.byId[id] : undefined;
    return known ?? this.ask(id);
  }

  private ask(id: Id): T | undefined {
    const one = this.table[id];
    if (one === undefined) return undefined;
    if (id >= this.byId.length) {
      // Made with room for more: a list that is written far beyond its end becomes a dictionary as well.
      const longer = new Array<T | undefined>(Math.max(1_024, 2 * id));
      for (let i = 0; i < this.byId.length; i++) longer[i] = this.byId[i];
      this.byId = longer;
    }
    this.byId[id] = one;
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

const posts = new WeakMap<World['roles'], Beside<Role[]>>();
let [askedPosts, lastPosts]: [World['roles'] | null, Beside<Role[]> | null] = [null, null];
function postsOf(w: World): Beside<Role[]> {
  if (askedPosts === w.roles) return lastPosts!;
  let known = posts.get(w.roles);
  if (known === undefined) posts.set(w.roles, known = new Beside(w.roles));
  [askedPosts, lastPosts] = [w.roles, known];
  return known;
}

/** The posts of somebody, as `w.roles[id]`; undefined for who has none. */
export const postsHeld = (w: World, id: Id): Role[] | undefined => postsOf(w).get(id);
/** The list of their posts is another, or there is none any more: `w.roles` says so already. */
export const postsChanged = (w: World, id: Id): void => postsOf(w).forget(id);
