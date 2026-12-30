/**
 * Who has which traits, what each of them moves, and what others know of it. The catalogue is in the data pack (`TraitDef`),
 * its words in the interface. Of whoever has none written down they are worked out from the seed, their id and that of
 * their family, and take no room in a save. No trait is ever told that has not been discovered: neither here
 * nor by a refusal, an order or a figure that depends on it.
 *
 * In a game begun before traits (`reach` is `player`) everybody has them, but they count for nobody until the player has chosen
 * their own, and then only in what regards the player; and nobody's abilities ever come from them. Asked here, and by no caller.
 */
import { shiftAbilities } from './abilities';
import { personOf } from './beside';
import { isFarId } from './holdingIds';
import { LEVERS } from './characterPack';
import type { Lever, TraitDef } from './characterPack';
import { setExtra } from './columns';
import { fameOf, fameStars } from './fame';
import { GIFT_DRAW } from './kinIds';
import { natureOf } from './looks';
import { hash01 } from './rng';
import { ABILITIES, WORLD } from './types';
import type { Ability, Id, Person, TraitId, World } from './types';
import { addWorkNews } from './workIds';

/** Why life has given somebody a trait: a company of theirs failed; somebody they counted on let them down; somebody taught them. */
export type GainWhy = 'failure' | 'betrayal' | 'teacher';

/** Keeps these draws apart from the others that start from an id. */
const TRAIT_DRAW = 31;
/** Which draw of a person is which; a family draws from its own id. */
const HOW_MANY = 0, FROM_FAMILY = 1, PLACE = 2, WHICH_OF_FAMILY = 3, PAIR = 4, SIDE = 5;
/** What the first of `howMany` stands for. */
const LEAST = 2;
/** From one star to five there are four: abilities go from 0 to 1. */
const STARS = 4;

type Pair = readonly [TraitDef, TraitDef];

/** What the catalogue is like, for who draws from it. */
interface Catalogue {
  pairs: readonly Pair[];
  /** The same without those that have nothing but abilities to act on. */
  withLevers: readonly Pair[];
  byId: ReadonlyMap<TraitId, TraitDef>;
  /** What the traits of somebody drawn add to each ability on average, 0..1, and how far apart people come to be by them (squared). */
  mean: readonly number[];
  variance: readonly number[];
}

/** The last one asked for: there is one a game, and every lever asks for it. */
let known: { traits: readonly TraitDef[]; howMany: readonly number[]; catalogue: Catalogue } | null = null;

const pull = (def: TraitDef, index: number) => (def.ability[ABILITIES[index]!] ?? 0) / STARS;

/** Without a function for each part: it is asked for every lever. */
function areSame(these: readonly number[], others: readonly number[]): boolean {
  for (let i = 0; i < these.length; i++) if (these[i] !== others[i]) return false;
  return true;
}

/** Worked out once for each pack: a catalogue never changes while a game goes on. */
function catalogueOf(traits: readonly TraitDef[], howMany: readonly number[]): Catalogue {
  if (known !== null && known.traits === traits && areSame(known.howMany, howMany)) return known.catalogue;
  const byId = new Map(traits.map((def) => [def.id, def]));
  const pairs = traits.flatMap((def, i): Pair[] => {
    const other = def.opposite === null ? undefined : byId.get(def.opposite);
    return other === undefined || traits.indexOf(other) < i ? [] : [[def, other]];
  });
  // Every pair is as likely as any other, and so is either side of it, in whatever way the family has a part.
  const size = pairs.length;
  const sizes = howMany.map((part, i) => [part, Math.min(size, LEAST + i)] as const);
  const one = sizes.reduce((sum, [part, n]) => sum + part * n, 0) / Math.max(1, size);
  const two = sizes.reduce((sum, [part, n]) => sum + part * n * (n - 1), 0) / Math.max(1, size * (size - 1));
  const mean = ABILITIES.map((_, k) => one * pairs.reduce((sum, [a, b]) => sum + (pull(a, k) + pull(b, k)) / 2, 0));
  const variance = ABILITIES.map((_, k) => {
    const middles = pairs.map(([a, b]) => (pull(a, k) + pull(b, k)) / 2);
    const total = middles.reduce((sum, x) => sum + x, 0);
    const alone = pairs.reduce((sum, [a, b]) => sum + (pull(a, k) ** 2 + pull(b, k) ** 2) / 2, 0);
    const squares = middles.reduce((sum, x) => sum + x * x, 0);
    return one * alone + two * (total ** 2 - squares) - mean[k]! ** 2;
  });
  const hasLever = ({ levers }: TraitDef) => LEVERS.some((lever) => levers[lever] !== undefined);
  const catalogue = { pairs, withLevers: pairs.filter((pair) => pair.every(hasLever)), byId, mean, variance };
  known = { traits, howMany: [...howMany], catalogue };
  return catalogue;
}

/** How far these traits pull each lever, and which way: each trait counts, for what it gives and for what it costs. */
type Pulls = Record<Lever, number>;

const NO_PULLS = Object.fromEntries(LEVERS.map((lever) => [lever, 0])) as Pulls;

function pullsOf({ byId }: Pick<Catalogue, 'byId'>, traits: readonly TraitId[]): Pulls {
  const pulls = { ...NO_PULLS };
  for (const id of traits) {
    const levers = byId.get(id)?.levers;
    for (const lever in levers) pulls[lever as Lever] += levers[lever as Lever]!;
  }
  return pulls;
}

const catalogueIn = (w: World) => catalogueOf(w.pack.traits, w.pack.params.traits.howMany);
const countForAbilities = (w: World) => w.pack.params.traits.reach === 'world';

/** Whether abilities come from traits at all: not in a game begun before them. */
export const countsTraits = countForAbilities;

/** Whether abilities come from the traits of that person: not in a game begun before traits, nor of a player who has chosen none. */
export function makesAbilities(w: World, person: Person): boolean {
  return countForAbilities(w) && (!person.isPlayer || person.traits !== undefined);
}

/** What the traits of whoever is drawn add on average, and how far apart they put people (squared), for each ability from 0 to 1. */
export function traitMoments(w: World): Pick<Catalogue, 'mean' | 'variance'> {
  return catalogueIn(w);
}

/** What these traits add to that ability, the average not taken off: from 0 to 1, today and in how far somebody may go. */
export function pullOf(traits: readonly TraitDef[], ids: readonly TraitId[], index: number): number {
  return ids.reduce((sum, id) => {
    const def = traits.find((one) => one.id === id);
    return def === undefined ? sum : sum + pull(def, index);
  }, 0);
}

/** The traits of somebody and which way they pull, with all that they come from: worked out again if any of it is no longer the same. */
interface Character {
  person: Person;
  seed: number;
  familyId: Id;
  written: readonly TraitId[] | undefined;
  from: readonly Pair[];
  traits: readonly TraitId[];
  pulls: Pulls;
  /** What they add to each ability (see `pullOf`). */
  adds: readonly number[];
}

/** Twice as many people as there are in the largest world. */
const MOST_KEPT = 600_000;

/** Those of the world asked about last, by id: a month asks for them by the hundred thousand. */
let characters: { of: World; byId: (Character | undefined)[]; far: Map<Id, Character>; kept: number } | null = null;

/** The character of anybody, dead or alive. What nobody has written is always the same, and nothing of the world is drawn for it. */
function characterOf(w: World, person: Person): Character {
  const catalogue = catalogueIn(w);
  // Where abilities do not come from traits, one that has nothing else would be a word and no more.
  const from = countForAbilities(w) ? catalogue.pairs : catalogue.withLevers;
  const { seed } = w;
  const { id, familyId, traits: written } = person;
  // Most of those forgotten are never asked about again: now and then all of it is worked out anew.
  if (characters?.of !== w || characters.kept >= MOST_KEPT) characters = { of: w, byId: [], far: new Map(), kept: 0 };
  const isFar = isFarId(id), before = isFar ? characters.far.get(id) : id < characters.byId.length ? characters.byId[id] : undefined;
  if (before !== undefined && before.person === person && before.from === from && before.written === written && before.seed === seed && before.familyId === familyId) return before;
  const traits = written ?? (person.isPlayer ? [] : drawnTraits(w, person, from));
  const character = { person, seed, familyId, written, from, traits, pulls: pullsOf(catalogue, traits), adds: ABILITIES.map((_, k) => pullOf(w.pack.traits, traits, k)) };
  characters.kept += 1;
  if (isFar) characters.far.set(id, character);
  else {
    // Made with room for more: a list that is written far beyond its end is slow to read.
    if (id >= characters.byId.length) {
      const longer = new Array<Character | undefined>(Math.max(1_024, 2 * id));
      characters.byId.forEach((one, i) => (longer[i] = one));
      characters.byId = longer;
    }
    characters.byId[id] = character;
  }
  return character;
}

function drawnTraits(w: World, { id, familyId }: Person, from: readonly Pair[]): TraitId[] {
  const { howMany, family } = w.pack.params.traits;
  const left = [...from];
  let rank = hash01(w.seed, id, TRAIT_DRAW, HOW_MANY);
  const beyond = howMany.findIndex((part) => (rank -= part) < 0);
  const n = Math.min(left.length, LEAST + (beyond === -1 ? howMany.length - 1 : beyond));
  const take = (who: Id, draw: number): TraitId => {
    const [pair] = left.splice(Math.floor(hash01(w.seed, who, TRAIT_DRAW, PAIR, draw) * left.length), 1);
    return pair![hash01(w.seed, who, TRAIT_DRAW, SIDE, draw) < 0.5 ? 0 : 1].id;
  };
  const inherits = n > 0 && hash01(w.seed, id, TRAIT_DRAW, FROM_FAMILY) < family.chance;
  if (!inherits) return Array.from({ length: n }, (_, i) => take(id, i));
  // One of the few that run in the family; the others are their own, and it may be any of them to be discovered first.
  const which = Math.floor(hash01(w.seed, id, TRAIT_DRAW, WHICH_OF_FAMILY) * Math.min(family.pool, left.length));
  const all = [...left];
  let theirs = '';
  for (let i = 0; i <= which; i++) theirs = take(familyId, i);
  left.splice(0, left.length, ...all.filter((pair) => pair.every((def) => def.id !== theirs)));
  const own = Array.from({ length: n - 1 }, (_, i) => take(id, i));
  own.splice(Math.floor(hash01(w.seed, id, TRAIT_DRAW, PLACE) * n), 0, theirs);
  return own;
}

/** What the traits of that person, dead or alive, add to that ability. */
export const addedTo = (w: World, person: Person, index: number): number => characterOf(w, person).adds[index]!;

/**
 * The traits of somebody, in the order in which others discover them; empty for nobody, for the dead, and for a player who has chosen
 * none. Hidden: a view asks `traitsSeen`.
 */
export function traitsOf(w: World, personId: Id): TraitId[] {
  const person = personOf(w, personId);
  return person === undefined || person.deathDay !== null ? [] : [...characterOf(w, person).traits];
}

/** Whether traits count at all: in a game begun before them, not until the player has chosen their own (R160). */
export function countIn(w: World): boolean {
  return countForAbilities(w) || (w.playerId !== null && w.persons[w.playerId]?.traits !== undefined);
}

/** Whether traits count for one person and one decision: `companyId` is the company it is about, `withPlayer` says that it is about the player. */
function countHere(w: World, personId: Id, companyId: Id | null, withPlayer: boolean): boolean {
  if (!countIn(w)) return false;
  return countForAbilities(w) || withPlayer || personId === w.playerId || (companyId !== null && w.companies[companyId]?.ceoId === w.playerId);
}

/**
 * How far that lever of theirs moves what it is about, in the units of `TraitParams.levers`: above zero one way, below it the other,
 * the same for both ways, and once for each trait that pulls there. 0 for whoever has no such trait, for nobody, for a
 * fund or a company; and where traits do not count (`TraitParams.reach`), which is asked here and by no caller. `companyId` is the
 * company it is about, null for none; `withPlayer` says that it is a decision about the player: something the player proposed, sells, buys or asks for.
 */
export function leverOf(w: World, personId: Id, lever: Lever, companyId: Id | null, withPlayer = false): number {
  const person = personOf(w, personId);
  if (person === undefined || person.deathDay !== null || !countHere(w, personId, companyId, withPlayer)) return 0;
  const pulls = isWhole(w, personId) ? characterOf(w, person).pulls : pullsOf(catalogueIn(w), countedOf(w, personId));
  return pulls[lever] * w.pack.params.traits.levers[lever];
}

/** Which way, and how many times, all that somebody is like pulls that lever, for a choice of their own life: known or not to the player, and wherever traits count (`HouseParams.ways`). */
export const characterPull = (w: World, personId: Id, lever: Lever): number => pullsOf(catalogueIn(w), traitsOf(w, personId))[lever];

/**
 * The same by the traits that everybody knows, for a figure that everybody may read: what somebody is paid must not tell what nobody has
 * discovered, nor change with what the player has. 0 for the player, who asks for what they want.
 */
export function publicLever(w: World, personId: Id, lever: Lever, companyId: Id | null, withPlayer = false): number {
  // Of who is not famous nobody knows any: nearly everybody, and it is asked for every salary.
  if (personId === w.playerId || fameStars(fameOf(w, personId)) < w.pack.params.traits.seen.fameStars || !countHere(w, personId, companyId, withPlayer)) return 0;
  const { known } = traitsSeen(w, WORLD, personId);
  return known.length === 0 ? 0 : pullsOf(catalogueIn(w), known)[lever] * w.pack.params.traits.levers[lever];
}

/** The same of a list of traits, whoever has them: of those of somebody that the player has discovered, say. Where traits count is for who asks (`countIn`). */
export const leverAmong = (w: World, traits: readonly TraitId[], lever: Lever): number =>
  (traits.length === 0 ? 0 : pullsOf(catalogueIn(w), traits)[lever] * w.pack.params.traits.levers[lever]);

/** How many traits two lists have in common, less how many of one are the opposite of one of the other. */
export function matchOf(w: World, some: readonly TraitId[], others: readonly TraitId[]): number {
  const { byId } = catalogueIn(w);
  return some.reduce((sum, id) => {
    const opposite = byId.get(id)?.opposite ?? null;
    return sum + (others.includes(id) ? 1 : 0) - (opposite !== null && others.includes(opposite) ? 1 : 0);
  }, 0);
}

/** Whom something is being foretold to, if it is: see `foretelling`. */
let foretoldTo: Id | null = null;

/**
 * Works something out as that person can expect it: of the others only the traits they know count. For whatever tells beforehand what
 * somebody will do or what will come of it, and for a refusal by what others would say: worked out with what they are really like, it
 * would tell what nobody has discovered. What then happens may be otherwise.
 */
export function foretelling<T>(observerId: Id, work: () => T): T {
  const before = foretoldTo;
  foretoldTo = observerId;
  try {
    return work();
  } finally {
    foretoldTo = before;
  }
}

/** The trait of the player that does not count now, if any: see `settingAside`. */
let aside: TraitId | null = null;

/** Works something out as if the player did not have that trait: what it has moved is the difference (marks.ts). What they can do stays as it is. */
export function settingAside<T>(trait: TraitId, work: () => T): T {
  const before = aside;
  aside = trait;
  try {
    return work();
  } finally {
    aside = before;
  }
}

/** Whether the trait pulls any lever. */
export function hasLevers(w: World, trait: TraitId): boolean {
  const levers = catalogueIn(w).byId.get(trait)?.levers;
  return levers !== undefined && LEVERS.some((lever) => levers[lever] !== undefined);
}

/** Whether all that somebody is like counts now: always, but while something is foretold to somebody else, or a trait is set aside. */
const isWhole = (w: World, personId: Id): boolean =>
  (foretoldTo === null || personId === foretoldTo) && (aside === null || personId !== w.playerId);

/** Their traits that count now: see `foretelling` and `settingAside`. */
export function countedOf(w: World, personId: Id): readonly TraitId[] {
  if (isWhole(w, personId)) return traitsOf(w, personId);
  const known = foretoldTo === null || personId === foretoldTo ? traitsOf(w, personId) : traitsSeen(w, foretoldTo, personId).known;
  return aside !== null && personId === w.playerId ? known.filter((id) => id !== aside) : known;
}

/** What of that lever comes from traits that pull another one too: what somebody costs in the very thing they do. */
export function leverWith(w: World, personId: Id, lever: Lever, other: Lever, companyId: Id | null): number {
  if (leverOf(w, personId, other, companyId) === 0) return 0;
  const { byId } = catalogueIn(w);
  return pullsOf({ byId }, countedOf(w, personId).filter((id) => byId.get(id)?.levers[other] !== undefined))[lever] * w.pack.params.traits.levers[lever];
}

/** Whether the trait takes an ability of whoever has it further, or less far: there it must not count a second time as a lever. */
export function movesAbility(w: World, personId: Id, lever: Lever, ability: Ability): boolean {
  // Where abilities do not come from traits there is nothing to count twice.
  if (!countForAbilities(w)) return false;
  const { byId } = catalogueIn(w);
  return countedOf(w, personId).some((id) => {
    const def = byId.get(id);
    return def?.levers[lever] !== undefined && def.ability[ability] !== undefined;
  });
}

/**
 * The levers that both give a player something and cost them something. Not `greed`, for the player asks for what they want; nor `loyalty`
 * and `warmth`, which alone are only good or only bad: a pair with nothing else is no choice. `fade` is among them, for both the good and the bad
 * they have done are kept in mind for longer, or for less.
 */
const FOR_PLAYER: readonly Lever[] = ['risk', 'patience', 'bargain', 'learning', 'fameUp', 'fameDown', 'youngGrowth', 'costs', 'product', 'team', 'attention', 'fade'];

/**
 * The pairs a player may choose from, in the order of the catalogue: in a game begun before traits, only those that would do something for
 * them; and where abilities do not grow at all, none that says how fast somebody learns.
 */
export function pairsToChoose(w: World): [TraitId, TraitId][] {
  const isOld = !countForAbilities(w);
  const { grows } = w.pack.params.abilities;
  const doesSomething = ({ levers }: TraitDef) =>
    FOR_PLAYER.some((lever) => levers[lever] !== undefined) && (grows || levers.learning === undefined);
  return catalogueIn(w).pairs.filter((pair) => !isOld || pair.every(doesSomething)).map(([one, other]) => [one.id, other.id]);
}

/** From this age on it shows what a child is like. */
export const SHOWS_FROM = 4;

/**
 * What the observer has discovered, in the order of `traitsOf`, and whether there is more to discover: of themself everything, of the
 * others the one that everybody knows of the famous (`TraitParams.seen`) or what the player already knew (`PlayerState.knownTraits`),
 * whichever is more. Everybody (`WORLD`) knows only what fame makes public. Asking changes nothing.
 */
export function traitsSeen(w: World, observerId: Id, personId: Id): { known: TraitId[]; more: boolean } {
  const all = traitsOf(w, personId);
  if (observerId === personId) return { known: all, more: false };
  // Nobody can tell yet what somebody so small is like.
  const born = w.persons[personId]?.birthDay;
  if (born !== undefined && w.day - born < SHOWS_FROM * 365.2425) return { known: [], more: false };
  // As long as they count for nothing there is nothing to tell.
  if (!countIn(w)) return { known: [], more: false };
  const isFamous = all.length > 0 && fameStars(fameOf(w, personId)) >= w.pack.params.traits.seen.fameStars;
  const discovered = observerId === w.playerId ? w.player?.knownTraits[personId] ?? 0 : 0;
  const n = Math.max(isFamous ? 1 : 0, discovered);
  return { known: all.slice(0, n), more: n < all.length };
}

/** The player now knows at least so many of their traits, the first ones, and never forgets them. Nothing of the player, of the dead and of nobody. */
export function discover(w: World, personId: Id, howMany: number): void {
  if (w.player === null || personId === w.playerId) return;
  const n = Math.min(howMany, traitsOf(w, personId).length);
  if (n > (w.player.knownTraits[personId] ?? 0)) w.player.knownTraits[personId] = n;
}

/**
 * Life gives somebody that trait: it is written after those they had, changes what they can do once, and the player is told of their own
 * (`traitGained`). Whether it did: only one of those that nobody is born with or chooses (`opposite` is null), which is how the save
 * tells how many life has given; not beyond `TraitParams.gainsMost`, nor twice; and in a game begun before traits not until the
 * player has chosen theirs, or that choice would be taken from them.
 */
export function gainTrait(w: World, personId: Id, id: TraitId, why: GainWhy): boolean {
  const person = w.persons[personId];
  const { byId } = catalogueIn(w);
  const def = byId.get(id);
  if (person === undefined || person.deathDay !== null || def === undefined || def.opposite !== null || !countIn(w)) return false;
  const had = traitsOf(w, personId);
  const gained = had.filter((one) => byId.get(one)?.opposite === null);
  if (gained.includes(id) || gained.length >= w.pack.params.traits.gainsMost) return false;
  // Written down first: from now on they change by what is written, and not again by the trait.
  if (countForAbilities(w)) shiftAbilities(w, personId, ABILITIES.map((_, index) => pull(def, index)));
  setExtra(person, 'traits', [...had, id]);
  if (person.isPlayer) addWorkNews(w, { kind: 'traitGained', companyId: null, personId, data: { trait: id, why } });
  return true;
}

// ---- Of who is born in a family

/** Which draw of a child is which. */
const WHOSE = 0, WHICH = 1, OWN_PAIR = 2, OWN_SIDE = 3, FIRST = 4, FORMS = 5, FORMED_PAIR = 6, FORMED_SIDE = 7;

/** The pairs that are drawn from in this game (see `characterOf`). */
const drawnFrom = (w: World): readonly Pair[] => (countForAbilities(w) ? catalogueIn(w).pairs : catalogueIn(w).withLevers);
/** Those of somebody that they were born with or chose: what life has given goes to no child. */
const ownTraits = (w: World, personId: Id): TraitId[] => traitsOf(w, personId).filter((id) => drawnFrom(w).some((pair) => pair.some((def) => def.id === id)));

/**
 * The two traits that a child is born with, in the order in which others discover them: one from one of the parents, one of their own. Of a parent who is
 * not known, or has none, it is as of anybody. By their `nature` (looks.ts).
 */
export function inheritTraits(w: World, nature: number, parents: readonly Id[]): TraitId[] {
  const u = (which: number) => hash01(w.seed, nature, GIFT_DRAW, which);
  const pairs = drawnFrom(w);
  const take = (from: readonly Pair[], pair: number, side: number): TraitId | undefined => from[Math.floor(u(pair) * from.length)]?.[u(side) < 0.5 ? 0 : 1].id;
  const parent = parents[Math.floor(u(WHOSE) * 2)];
  const theirs = parent === undefined ? [] : ownTraits(w, parent);
  const inherited = theirs[Math.floor(u(WHICH) * theirs.length)] ?? take(pairs, FORMED_PAIR, FORMED_SIDE);
  const own = take(pairs.filter((pair) => pair.every((def) => def.id !== inherited)), OWN_PAIR, OWN_SIDE);
  return (u(FIRST) < 0.5 ? [inherited, own] : [own, inherited]).filter((id) => id !== undefined);
}

/** What the trait that a child has from their parents adds to each ability on average, above what one of anybody would. */
export function inheritedPull(w: World, parents: readonly Id[]): number[] {
  const pairs = drawnFrom(w);
  return ABILITIES.map((_, k) => {
    if (!countForAbilities(w) || pairs.length === 0) return 0;
    const usual = pairs.reduce((sum, [a, b]) => sum + (pull(a, k) + pull(b, k)) / 2, 0) / pairs.length;
    return parents.reduce((sum, id) => {
      const theirs = ownTraits(w, id);
      return theirs.length === 0 ? sum : sum + (pullOf(w.pack.traits, theirs, k) / theirs.length - usual) / 2;
    }, 0);
  });
}

/** The most traits that somebody may have who has chosen them, or has come to have them while growing up. */
const mostGrownInto = (w: World): number => w.pack.params.creation.traits[1];

/**
 * A trait forms in somebody who is growing up: written after those they have. Not one that only life gives, nor the opposite of what they are, nor more than anybody may
 * choose. Whether it did.
 */
export function growInto(w: World, personId: Id, id: TraitId): boolean {
  const person = w.persons[personId];
  const def = catalogueIn(w).byId.get(id);
  if (person === undefined || person.deathDay !== null || def === undefined || def.opposite === null) return false;
  const had = traitsOf(w, personId);
  if (had.includes(id) || had.includes(def.opposite) || ownTraits(w, personId).length >= mostGrownInto(w)) return false;
  // Of who has a career abilities are written: they change by it once, as with what life gives.
  if (person.abilities !== undefined && countForAbilities(w)) shiftAbilities(w, personId, ABILITIES.map((_, index) => pull(def, index)));
  setExtra(person, 'traits', [...had, id]);
  return true;
}

/**
 * The trait that forms in them at that age, if any does: as likely of any pair they have none of; of the two in it, more easily that of whoever is `near` them, once for each.
 * What comes of it is `growInto`.
 */
export function traitThatForms(w: World, childId: Id, at: number, chance: number, near: readonly Id[]): TraitId | null {
  const child = w.persons[childId]!;
  const u = (which: number) => hash01(w.seed, natureOf(child), GIFT_DRAW, which, at);
  if (u(FORMS) >= chance) return null;
  const had = traitsOf(w, childId);
  const free = drawnFrom(w).filter((pair) => pair.every((def) => !had.includes(def.id)));
  const pair = free[Math.floor(u(FORMED_PAIR) * free.length)];
  if (pair === undefined) return null;
  const [one, other] = pair.map((def) => 1 + near.filter((id) => traitsOf(w, id).includes(def.id)).length) as [number, number];
  return pair[u(FORMED_SIDE) * (one + other) < one ? 0 : 1].id;
}
