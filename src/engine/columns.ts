/**
 * How the parts of a world that repeat themselves the most are written in a save: the
 * accounts of a company by columns, instead of naming every figure of every month, and
 * people, the dead and the posts of a career as plain rows. In memory nothing changes: this is only for
 * `serialize` and `deserialize`, and what goes in comes out the same.
 */
import { addMonths } from './calendar';
import type { Company, Day, Id, MonthPoint, Past, PastPost, Person, World } from './types';

interface HistoryColumns {
  /** The first month; the others follow it one by one. */
  from: Day;
  revenue: number[];
  profit: number[];
  cash: number[];
  valuation: number[];
}

type PostRow = [companyId: number, companyName: string, kind: PastPost['kind'], area: PastPost['area'], from: Day, to: Day, major: 0 | 1];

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

const toRow = ({ companyId, companyName, kind, area, from, to, major }: PastPost): PostRow =>
  [companyId, companyName, kind, area, from, to, major ? 1 : 0];
const fromRow = ([companyId, companyName, kind, area, from, to, major]: PostRow): PastPost =>
  ({ companyId, companyName, kind, area, from, to, major: major === 1 });

const mapped = <T, U>(record: Record<string, T>, f: (value: T) => U): Record<string, U> => {
  const out: Record<string, U> = {};
  for (const key in record) out[key] = f(record[key]!);
  return out;
};

/** What is written of a person, in this order. */
const PERSON_KEYS = [
  'id', 'firstName', 'lastName', 'sex', 'birthDay', 'deathDay', 'familyId', 'country', 'currency', 'skill', 'repIndustry', 'repPublic', 'isPlayer',
] as const satisfies readonly (keyof Person)[];
/** The same of the dead who are remembered; relatives nobody has, the last three, are not written. */
const PAST_KEYS = [
  'id', 'firstName', 'lastName', 'sex', 'birthDay', 'deathDay', 'familyId', 'posts', 'wealth', 'fame', 'why', 'parentIds', 'spouseIds', 'childIds',
] as const satisfies readonly (keyof Past)[];
const RELATIVES = 3;

const packPerson = (person: Person) => PERSON_KEYS.map((key) => person[key]);

function packPast(past: Past): unknown[] {
  const row = PAST_KEYS.map((key) => (key === 'posts' ? past.posts.map(toRow) : past[key]));
  return row.slice(-RELATIVES).every((list) => (list as Id[]).length === 0) ? row.slice(0, -RELATIVES) : row;
}

/** The world as it is written: the same but for the parts above. */
export function packColumns(w: World): object {
  return {
    ...w,
    companies: mapped(w.companies, (c: Company) => {
      const columns = toColumns(c.history);
      return columns === null ? c : { ...c, history: columns };
    }),
    persons: mapped(w.persons, packPerson),
    past: mapped(w.past, packPast),
    careers: mapped(w.careers, (posts) => posts.map(toRow)),
  };
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** Rows are lists; whatever else is there is left for the checks to judge. */
const unpackPosts = (posts: unknown) => (Array.isArray(posts)
  ? posts.map((post: unknown) => (Array.isArray(post) ? fromRow(post as PostRow) : post)) : posts);

/** The other way, in place, on the parsed text of a save; parts written plainly, as the versions before did, are left as they are. */
export function unpackColumns(raw: Record<string, unknown>): void {
  if (isRecord(raw.companies)) {
    for (const c of Object.values(raw.companies)) {
      if (isRecord(c) && isRecord(c.history)) c.history = fromColumns(c.history as unknown as HistoryColumns);
    }
  }
  if (isRecord(raw.persons)) {
    for (const [id, row] of Object.entries(raw.persons)) {
      if (!Array.isArray(row)) continue;
      if (row.length !== PERSON_KEYS.length) throw new Error(`person ${id} is not written whole`);
      raw.persons[id] = Object.fromEntries(PERSON_KEYS.map((key, i) => [key, row[i]]));
    }
  }
  if (isRecord(raw.past)) {
    for (const [id, row] of Object.entries(raw.past)) {
      if (isRecord(row)) row.posts = unpackPosts(row.posts);
      if (!Array.isArray(row)) continue;
      const missing = PAST_KEYS.length - row.length;
      if (missing !== 0 && missing !== RELATIVES) throw new Error(`the record of person ${id} is not written whole`);
      const whole = [...(row as unknown[]), ...Array.from({ length: missing }, () => [])];
      const written = Object.fromEntries(PAST_KEYS.map((key, i) => [key, whole[i]])) as Record<(typeof PAST_KEYS)[number], unknown>;
      const { posts, wealth, fame, why, ...who } = written;
      // In the order in which the world writes them: a save opened and saved again is the same text.
      raw.past[id] = { ...who, posts: unpackPosts(posts), wealth, fame, why };
    }
  }
  if (isRecord(raw.careers)) for (const id of Object.keys(raw.careers)) raw.careers[id] = unpackPosts(raw.careers[id]);
}
