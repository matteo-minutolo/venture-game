/**
 * How the parts of a world that repeat themselves the most are written in a save: the
 * accounts of a company by columns, instead of naming every figure of every month, and
 * people, families, the dead and the posts of a career as plain rows; and the cash of holdings with that of the others. In memory nothing changes: this is only for
 * `serialize` and `deserialize`, and what goes in comes out the same.
 */
import { addMonths } from './calendar';
import { isFarId } from './holdingIds';
import { ABILITIES, DEED_KINDS } from './types';
import type { Company, Day, Deed, Family, Id, MonthPoint, Past, PastPost, Person, World } from './types';

interface HistoryColumns {
  /** The first month; the others follow it one by one. */
  from: Day;
  revenue: number[];
  profit: number[];
  cash: number[];
  valuation: number[];
}

type PostRow = [companyId: number, companyName: string, kind: PastPost['kind'], area: PastPost['area'], from: Day, to: Day, major: 0 | 1,
  /** A pair is what binds the player, a number since when somebody chaired the board: a row has either, both in this order, or neither. */
  ...more: ([id: Id, until: Day] | Day)[]];

/** The first of the month after each first of the month asked about so far: the same few hundred for every company. */
const followers = new Map<Day, Day>();

function nextMonth(day: Day): Day {
  let next = followers.get(day);
  if (next === undefined) followers.set(day, next = addMonths(day, 1));
  return next;
}

/** Null for accounts that skip a month, or have none: they are written as they are. */
function toColumns(history: MonthPoint[]): HistoryColumns | null {
  const first = history[0];
  if (first === undefined) return null;
  const columns: HistoryColumns = { from: first.day, revenue: [], profit: [], cash: [], valuation: [] };
  let expected = first.day;
  for (const { day, revenue, profit, cash, valuation } of history) {
    if (day !== expected) return null;
    expected = nextMonth(day);
    columns.revenue.push(revenue);
    columns.profit.push(profit);
    columns.cash.push(cash);
    columns.valuation.push(valuation);
  }
  return columns;
}

function fromColumns({ from, revenue, profit, cash, valuation }: HistoryColumns): MonthPoint[] {
  const months = revenue.length;
  if (!Number.isSafeInteger(from) || [profit, cash, valuation].some((column) => column.length !== months)) {
    throw new Error('the columns of the accounts do not agree');
  }
  let day = from;
  return revenue.map((amount, i) => {
    const point = { day, revenue: amount, profit: profit[i]!, cash: cash[i]!, valuation: valuation[i]! };
    day = nextMonth(day);
    return point;
  });
}

function toRow({ companyId, companyName, kind, area, from, to, major, card, chairSince }: PastPost): PostRow {
  const row: PostRow = [companyId, companyName, kind, area, from, to, major ? 1 : 0];
  if (card !== undefined) row.push([card.id, card.until]);
  if (chairSince !== undefined) row.push(chairSince);
  return row;
}
const fromRow = ([companyId, companyName, kind, area, from, to, major, ...more]: PostRow): PastPost => {
  const chairSince = typeof more.at(-1) === 'number' ? more.pop() as Day : undefined;
  const [card] = more;
  return {
    companyId, companyName, kind, area, from, to, major: major === 1,
    // In the order in which a post is noted: what binds the player comes last (see `noteCareer`).
    ...(chairSince !== undefined && { chairSince }),
    // What is there and is no pair is left for the checks to refuse.
    ...(card !== undefined && { card: Array.isArray(card) ? { id: card[0], until: card[1] } : card as unknown as PastPost['card'] }),
  };
};

/** Deeds are written with the place of their kind in `DEED_KINDS`, where a new one goes at the end: there are thousands. */
const packDeeds = (deeds: Deed[]): unknown[] => deeds.map(([kind, ...what]) => [DEED_KINDS.indexOf(kind), ...what]);
/** What is no such thing is left for the checks to refuse. */
const unpackDeeds = (deeds: unknown): unknown => (Array.isArray(deeds)
  ? deeds.map((deed: unknown) => (Array.isArray(deed) ? [DEED_KINDS[deed[0] as number] ?? deed[0], ...(deed as unknown[]).slice(1)] : deed)) : deeds);

const packed = (key: string, value: unknown): unknown => (key === 'deeds' && Array.isArray(value) ? packDeeds(value as Deed[]) : value);
const unpacked = (key: string, value: unknown): unknown => (key === 'deeds' ? unpackDeeds(value) : value);

const mapped = <T, U>(record: Record<string, T>, f: (value: T) => U): Record<string, U> => {
  const out: Record<string, U> = {};
  for (const key in record) out[key] = f(record[key]!);
  return out;
};

/** What is written of a person, in this order. */
const PERSON_KEYS = [
  'id', 'firstName', 'lastName', 'sex', 'birthDay', 'deathDay', 'familyId', 'country', 'currency', 'repIndustry', 'repPublic', 'isPlayer',
] as const satisfies readonly (keyof Person)[];
/**
 * What only some have. Abilities follow as one text (see `toText`); then, for those who have any of the
 * others, one more value, a record of what there is. Version 8 had abilities in the record as well, as
 * the list they are, and so has a person whose abilities do not fit the text.
 */
export const EXTRA_KEYS = [
  'schooling', 'flat', 'abilities', 'raises', 'look', 'traits', 'kin', 'origin', 'study', 'studied', 'deeds', 'gifts', 'wed', 'upbringing', 'ills', 'placed', 'adopted', 'basis',
] as const satisfies readonly (keyof Person)[];
/**
 * Writes one of the fields that few people have, or takes it away: always through here once somebody is in the world, or the keys would be
 * in another order after a save, and the two worlds would no longer be the same text.
 */
export function setExtra<K extends (typeof EXTRA_KEYS)[number]>(person: Person, key: K, value: Person[K] | undefined): void {
  // Whoever comes into the world has a place for each already, in this order (`roomForAll`).
  if ((value !== undefined && person[key] !== undefined) || hasRoom(person)) {
    person[key] = value as Person[K];
    return;
  }
  const later: Partial<Person> = {};
  for (const other of EXTRA_KEYS.slice(EXTRA_KEYS.indexOf(key))) {
    if (person[other] !== undefined) Object.assign(later, { [other]: person[other] });
    delete person[other];
  }
  delete later[key];
  Object.assign(person, value === undefined ? {} : { [key]: value }, later);
}

/**
 * The same person with a place for whatever only some have, empty, in its order: nothing of it is written in a save. Browsers read quickly the records that all have the same fields, and slowly those of many kinds: those
 * born to a family, who have what the others have not, would have that for everybody.
 */
export const roomForAll = (p: Person): Person => ({
  id: p.id, firstName: p.firstName, lastName: p.lastName, sex: p.sex, birthDay: p.birthDay, deathDay: p.deathDay, familyId: p.familyId, country: p.country, currency: p.currency,
  repIndustry: p.repIndustry, repPublic: p.repPublic, isPlayer: p.isPlayer, schooling: p.schooling, flat: p.flat, abilities: p.abilities, raises: p.raises, look: p.look, traits: p.traits, kin: p.kin, origin: p.origin,
  study: p.study, studied: p.studied, deeds: p.deeds, gifts: p.gifts, wed: p.wed, upbringing: p.upbringing, ills: p.ills, placed: p.placed, adopted: p.adopted, basis: p.basis,
} as Person);

const hasRoom = (person: Person): boolean => EXTRA_KEYS[0] in person && EXTRA_KEYS.at(-1)! in person;

/** The rows of version 7, the only one before this that wrote people in rows. Frozen. */
const PERSON_KEYS_7 = [
  'id', 'firstName', 'lastName', 'sex', 'birthDay', 'deathDay', 'familyId', 'country', 'currency', 'skill', 'repIndustry', 'repPublic', 'isPlayer',
];
/**
 * The same of the dead who are remembered; relatives nobody has, the last three, are not written. What few of them have
 * follows in a record of what there is, as for people.
 */
const PAST_KEYS = [
  'id', 'firstName', 'lastName', 'sex', 'birthDay', 'deathDay', 'familyId', 'posts', 'wealth', 'fame', 'why', 'parentIds', 'spouseIds', 'childIds',
] as const satisfies readonly (keyof Past)[];
const RELATIVES = 3;
/** What the few have, in the order in which the world has it: a new one goes at the end, and rows do not change. */
const PAST_EXTRA_KEYS = ['look', 'deeds', 'studied', 'formerIds', 'fromId', 'traits', 'origin'] as const satisfies readonly (keyof Past)[];

/** What an ability is written in: ten-thousandths, as three figures in base 36. */
const PARTS = 10_000;
const DIGITS = 3;
/** Today's, then what they may become. */
const HOW_MANY = 2 * ABILITIES.length;
const WRITTEN = new RegExp(`^[0-9a-z]{${HOW_MANY * DIGITS}}$`);

/** Abilities as one text, a third of the list; null for numbers that would not come back the same, which the checks refuse. */
function toText(abilities: unknown): string | null {
  if (!Array.isArray(abilities) || abilities.length !== HOW_MANY) return null;
  let text = '';
  for (const x of abilities as unknown[]) {
    const parts = typeof x === 'number' ? Math.round(x * PARTS) : NaN;
    if (!(parts >= 0 && parts <= PARTS) || !Object.is(parts / PARTS, x)) return null;
    text += parts.toString(36).padStart(DIGITS, '0');
  }
  return text;
}

/** Null for a text that says no abilities. */
function fromText(text: string): number[] | null {
  if (!WRITTEN.test(text)) return null;
  const abilities = Array.from({ length: HOW_MANY }, (_, i) => parseInt(text.slice(i * DIGITS, (i + 1) * DIGITS), 36) / PARTS);
  return abilities.every((x) => x <= 1) ? abilities : null;
}

function packPerson(person: Person): unknown[] {
  const row: unknown[] = PERSON_KEYS.map((key) => person[key]);
  const abilities = toText(person.abilities);
  if (abilities !== null) row.push(abilities);
  const extra = EXTRA_KEYS.filter((key) => person[key] !== undefined && (key !== 'abilities' || abilities === null));
  if (extra.length > 0) row.push(Object.fromEntries(extra.map((key) => [key, packed(key, person[key])])));
  return row;
}

/** The person of a row, with the keys in the order in which the world writes them; null if it is not written whole. */
function unpackPerson(row: unknown[], version: unknown): Record<string, unknown> | null {
  const keys: readonly string[] = typeof version === 'number' && version <= 7 ? PERSON_KEYS_7 : PERSON_KEYS;
  const person = Object.fromEntries(keys.map((key, i) => [key, row[i]]));
  if (row.length === keys.length) return person;
  if (keys !== PERSON_KEYS) return null;
  const rest = row.slice(keys.length);
  const text = typeof rest[0] === 'string' ? rest.shift() as string : null;
  const abilities = text === null ? null : fromText(text);
  if (text !== null && abilities === null) return null;
  if (rest.length === 0) return { ...person, abilities };
  const extra = rest[0];
  if (rest.length !== 1 || !isRecord(extra) || (abilities !== null && extra.abilities !== undefined)) return null;
  const known = EXTRA_KEYS.filter((key) => extra[key] !== undefined);
  if (known.length === 0 || known.length !== Object.keys(extra).length) return null;
  const all = abilities === null ? extra : { ...extra, abilities };
  return { ...person, ...Object.fromEntries(EXTRA_KEYS.filter((key) => all[key] !== undefined).map((key) => [key, unpacked(key, all[key])])) };
}

/** A family is its name and its members, under its id. Version 8 and before wrote it whole. */
const packFamily = ({ name, memberIds }: Family): unknown[] => [name, memberIds];

function packPast(past: Past): unknown[] {
  const row = PAST_KEYS.map((key) => (key === 'posts' ? past.posts.map(toRow) : past[key]));
  const whole = row.slice(-RELATIVES).every((list) => (list as Id[]).length === 0) ? row.slice(0, -RELATIVES) : row;
  const extra = PAST_EXTRA_KEYS.filter((key) => past[key] !== undefined);
  return extra.length === 0 ? whole : [...whole, Object.fromEntries(extra.map((key) => [key, packed(key, past[key])]))];
}

/** The world as it is written: the same but for the parts above. */
export function packColumns({ holdingCash, ...w }: World): object {
  return {
    ...w,
    cash: { ...w.cash, ...holdingCash },
    companies: mapped(w.companies, (c: Company) => {
      const columns = toColumns(c.history);
      return columns === null ? c : { ...c, history: columns };
    }),
    persons: mapped(w.persons, packPerson),
    families: mapped(w.families, packFamily),
    past: mapped(w.past, packPast),
    careers: mapped(w.careers, (posts) => posts.map(toRow)),
  };
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** Rows are lists; whatever else is there is left for the checks to judge. */
const unpackPosts = (posts: unknown) => (Array.isArray(posts)
  ? posts.map((post: unknown) => (Array.isArray(post) ? fromRow(post as PostRow) : post)) : posts);

/** The cash of holdings and of families goes apart (`World.holdingCash`), in tables made anew: one that has had their ids in it stays slow. A world that comes as it is in memory has it apart already. */
function partCash(raw: Record<string, unknown>): void {
  if (!isRecord(raw.cash) || !Object.keys(raw.cash).some((id) => isFarId(Number(id)))) return;
  const [cash, holdingCash]: Record<string, unknown>[] = [{}, isRecord(raw.holdingCash) ? raw.holdingCash : {}];
  for (const id in raw.cash) (isFarId(Number(id)) ? holdingCash : cash)![id] = raw.cash[id];
  [raw.cash, raw.holdingCash] = [cash, holdingCash];
}

/** The other way, in place, on the parsed text of a save; parts written plainly, as the versions before did, are left as they are. */
export function unpackColumns(raw: Record<string, unknown>): void {
  partCash(raw);
  if (isRecord(raw.companies)) {
    for (const c of Object.values(raw.companies)) {
      if (isRecord(c) && isRecord(c.history)) c.history = fromColumns(c.history as unknown as HistoryColumns);
    }
  }
  if (isRecord(raw.persons)) {
    for (const [id, row] of Object.entries(raw.persons)) {
      if (!Array.isArray(row)) continue;
      const person = unpackPerson(row, raw.version);
      if (person === null) throw new Error(`person ${id} is not written whole`);
      raw.persons[id] = roomForAll(person as unknown as Person);
    }
  }
  if (isRecord(raw.families)) {
    for (const [id, row] of Object.entries(raw.families)) {
      if (!Array.isArray(row)) continue;
      if (row.length !== 2) throw new Error(`family ${id} is not written whole`);
      raw.families[id] = { id: Number(id), name: row[0] as unknown, memberIds: row[1] as unknown };
    }
  }
  if (isRecord(raw.past)) {
    for (const [id, row] of Object.entries(raw.past)) {
      if (isRecord(row)) row.posts = unpackPosts(row.posts);
      if (!Array.isArray(row)) continue;
      const last: unknown = row.at(-1);
      const extra = isRecord(last) ? last : null;
      if (extra !== null) row.pop();
      const known = PAST_EXTRA_KEYS.filter((key) => extra?.[key] !== undefined);
      const missing = PAST_KEYS.length - row.length;
      const isWhole = (missing === 0 || missing === RELATIVES) && (extra === null || (known.length > 0 && known.length === Object.keys(extra).length));
      if (!isWhole) throw new Error(`the record of person ${id} is not written whole`);
      const whole = [...(row as unknown[]), ...Array.from({ length: missing }, () => [])];
      const written = Object.fromEntries(PAST_KEYS.map((key, i) => [key, whole[i]])) as Record<(typeof PAST_KEYS)[number], unknown>;
      const { posts, wealth, fame, why, ...who } = written;
      // In the order in which the world writes them: a save opened and saved again is the same text.
      raw.past[id] = { ...who, posts: unpackPosts(posts), wealth, fame, why, ...Object.fromEntries(known.map((key) => [key, unpacked(key, extra![key])])) };
    }
  }
  if (isRecord(raw.careers)) for (const id of Object.keys(raw.careers)) raw.careers[id] = unpackPosts(raw.careers[id]);
}
