/**
 * The profile of a company, for its page: where it comes from, what it does and
 * what has happened to it in public. What it does and where it has its seat are
 * drawn with `hash01` from its id, so that they never change and nothing has to be
 * kept. Everything else is what any observer may know: nothing here reads the
 * accounts, and its size is that of the staff the observer can count.
 */
import { isoFromDay, yearsBetween, ymd } from './calendar';
import type { ProfileContent } from './datapack';
import { employeesSeen } from './knowledge';
import { hash01 } from './rng';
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

/** What is the same for a company alive or not. */
function lasting(w: World, c: Company | Tombstone, content: ProfileContent, upTo: Day) {
  return {
    id: c.id,
    name: c.name,
    sectorId: c.sectorId,
    foundedYear: yearOf(c.foundedDay),
    town: drawn(w, c.id, TOWN_SALT, content.towns) ?? '',
    line: drawn(w, c.id, LINE_SALT, content.lines[c.sectorId] ?? []),
    ageYears: yearsBetween(c.foundedDay, upTo),
    variant: Math.floor(hash01(w.seed, c.id, VARIANT_SALT) * VARIANTS),
  };
}

const founded = (c: Company | Tombstone): StoryItem =>
  ({ dateIso: isoFromDay(c.foundedDay), kind: 'founded', label: null, name: null, companyId: null });

/** An event of the story with the name of who it is about. */
function storyItem(w: World, { day, kind, ref, label }: StoryEvent): StoryItem {
  const item: StoryItem = { dateIso: isoFromDay(day), kind, label, name: null, companyId: null };
  if (ref === null) return item;
  if (kind === 'ceo') return { ...item, name: personName(w, ref) };
  const other = acquirerOf(w, ref);
  return { ...item, name: other?.name ?? null, companyId: other?.isCompany ? other.id : null };
}

function liveProfile(w: World, obs: Id, c: Company, content: ProfileContent): ProfileView {
  const story = w.stories[c.id] ?? [];
  const listing = story.find((e) => e.kind === 'ipo');
  const staff = employeesSeen(w, eyesOn(w, obs, c), c).count;
  return {
    ...lasting(w, c, content, w.day),
    status: 'live',
    founders: foundersOf(w, c),
    stage: c.stage,
    listed: c.listed,
    listedYear: c.listed && listing !== undefined ? yearOf(listing.day) : null,
    size: SIZES.find(([from]) => staff >= from)![1],
    fate: null,
    endedYear: null,
    acquirer: null,
    story: [founded(c), ...story.map((e) => storyItem(w, e))],
  };
}

function endedProfile(w: World, t: Tombstone, content: ProfileContent): ProfileView {
  const acquirer = acquirerOf(w, t.acquirerId);
  const end: StoryItem = {
    dateIso: isoFromDay(t.endedDay),
    kind: t.fate,
    label: null,
    name: acquirer?.name ?? null,
    companyId: acquirer?.isCompany ? acquirer.id : null,
  };
  return {
    ...lasting(w, t, content, t.endedDay),
    status: 'ended',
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
