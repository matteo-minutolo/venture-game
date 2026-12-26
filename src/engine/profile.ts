/**
 * The profile of a company, for its page: where it comes from, what it does and
 * what has happened to it in public. What it does and where it has its seat are
 * drawn with `hash01` from its id, so that they never change and nothing has to be
 * kept. Everything else is what any observer may know: nothing here reads the
 * accounts, and its size is that of the staff the observer can count.
 */
import { isoFromDay, yearsBetween, ymd } from './calendar';
import type { ProfileContent } from './datapack';
import type { BusinessLine } from './datapack';
import { employeesSeen, estimate } from './knowledge';
import { hash01 } from './rng';
import { roundOrdinal } from './rounds';
import type { Company, Day, Id, StoryEvent, Tombstone, World } from './types';
import type { ProfileView, SizeClass, StoryItem } from './viewTypes';
import { acquirerOf, eyesOn, foundersOf, personName } from './views';

/** Keep the draws of a profile apart from one another and from every other draw with `hash01`. */
const LINE_SALT = 71;
const TOWN_SALT = 72;
const VARIANT_SALT = 73;
/** Ways of saying the same thing that the interface may choose among. */
const VARIANTS = 2 ** 16;

/** From how many people on a company is of each size. */
const SIZES: [number, SizeClass][] = [[1000, 'group'], [250, 'large'], [50, 'medium'], [10, 'small'], [0, 'tiny']];

const yearOf = (day: Day) => ymd(day).y;

/** One of the list, always the same for the company. */
function drawn<T>(w: World, companyId: Id, salt: number, from: readonly T[]): T | null {
  return from.length === 0 ? null : from[Math.floor(hash01(w.seed, companyId, salt) * from.length)]!;
}

/** What the company does, always the same for it; null if the pack says nothing of its sector. */
const lineOf = (w: World, c: Company | Tombstone, content: ProfileContent): BusinessLine | null =>
  drawn(w, c.id, LINE_SALT, content.lines[c.sectorId] ?? []);

/** What is the same for a company alive or not. */
function lasting(w: World, c: Company | Tombstone, content: ProfileContent, upTo: Day) {
  // What the game would make up for the name does not hold for a company that exists.
  const real = w.identities?.companies[c.id];
  const line = real === undefined ? lineOf(w, c, content) : null;
  return {
    id: c.id,
    name: c.name,
    sectorId: c.sectorId,
    foundedYear: yearOf(c.foundedDay),
    // Among the towns where such a business can be, if it cannot be anywhere.
    town: real === undefined ? drawn(w, c.id, TOWN_SALT, line?.towns ?? content.towns) ?? '' : real.city ?? '',
    line: line === null ? null : { does: line.does, did: line.did, clients: line.clients, from: line.from },
    ageYears: yearsBetween(c.foundedDay, upTo),
    variant: Math.floor(hash01(w.seed, c.id, VARIANT_SALT) * VARIANTS),
  };
}

const founded = (c: Company | Tombstone): StoryItem =>
  ({ dateIso: isoFromDay(c.foundedDay), kind: 'founded', label: null, ordinal: null, name: null, companyId: null });

/**
 * Which one each funding round of the story is. The first five say it in their label;
 * the later ones are counted back from how many the company has closed, so that those
 * the story no longer holds do not shift the rest. A failed one has the number it would have had.
 */
function ordinalsOf(story: StoryEvent[], roundsClosed: number): (number | null)[] {
  const ordinals: (number | null)[] = story.map(() => null);
  let next = roundsClosed + 1;
  for (let i = story.length - 1; i >= 0; i--) {
    const { kind, label } = story[i]!;
    if (label === null || (kind !== 'round' && kind !== 'roundFailed')) continue;
    const own = roundOrdinal(label) ?? (kind === 'round' ? next - 1 : next);
    ordinals[i] = own;
    next = own;
  }
  return ordinals;
}

/** An event of the story with the name of who it is about. */
function storyItem(w: World, { day, kind, ref, label }: StoryEvent, ordinal: number | null): StoryItem {
  const item: StoryItem = { dateIso: isoFromDay(day), kind, label, ordinal, name: null, companyId: null };
  if (ref === null) return item;
  if (kind === 'ceo') return { ...item, name: personName(w, ref) };
  const other = acquirerOf(w, ref);
  return { ...item, name: other?.name ?? null, companyId: other?.isCompany ? other.id : null };
}

function liveProfile(w: World, obs: Id, c: Company, content: ProfileContent): ProfileView {
  const story = w.stories[c.id] ?? [];
  const listing = story.find((e) => e.kind === 'ipo');
  const eyes = eyesOn(w, obs, c);
  const staff = employeesSeen(w, eyes, c).count;
  const size = SIZES.find(([from]) => staff >= from)![1];
  // By the estimate everybody has: of a company that sells nothing it is nothing.
  const sells = estimate(w, eyes, c, 'revenueY').high > 0;
  const ordinals = ordinalsOf(story, c.roundsClosed);
  return {
    ...lasting(w, c, content, w.day),
    status: 'live',
    starting: c.stage === 'idea' || !sells || (size === 'tiny' && lineOf(w, c, content)?.heavy === true),
    founders: foundersOf(w, c).map(({ name }) => name),
    stage: c.stage,
    listed: c.listed,
    listedYear: c.listed && listing !== undefined ? yearOf(listing.day) : null,
    size,
    fate: null,
    endedYear: null,
    acquirer: null,
    story: [founded(c), ...story.map((e, i) => storyItem(w, e, ordinals[i]!))],
  };
}

function endedProfile(w: World, t: Tombstone, content: ProfileContent): ProfileView {
  const acquirer = acquirerOf(w, t.acquirerId);
  const end: StoryItem = {
    dateIso: isoFromDay(t.endedDay),
    kind: t.fate,
    label: null,
    ordinal: null,
    name: acquirer?.name ?? null,
    companyId: acquirer?.isCompany ? acquirer.id : null,
  };
  return {
    ...lasting(w, t, content, t.endedDay),
    status: 'ended',
    starting: false,
    founders: [],
    stage: null,
    listed: false,
    listedYear: null,
    size: null,
    fate: t.fate,
    endedYear: yearOf(t.endedDay),
    acquirer,
    story: [founded(t), end],
  };
}

/** The profile of a company, or of what is left of it; throws if there never was one. */
export function profileView(w: World, obs: Id, id: Id, content: ProfileContent): ProfileView {
  const company = w.companies[id];
  if (company !== undefined) return liveProfile(w, obs, company, content);
  const tombstone = w.tombstones[id];
  if (tombstone === undefined) throw new Error(`unknown company ${id}`);
  return endedProfile(w, tombstone, content);
}
