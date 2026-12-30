/**
 * Worlds in which some companies and people bear names from a file of the player's
 * (see overlay.ts). Names decide nothing, but one thing leans on them: the name of a
 * new company is drawn again when it is taken. So that the same world lives the same
 * life with those names and without, `drawnNames` keeps the name each company would
 * have, and that is the one which counts as taken.
 */
import { everyCompany } from './holdings';
import type { Company, Id, Identities, World } from './types';

/** Whether somebody the world still has bears the name of a real person, or only the surname, as a relative of one: nothing is made up about either, and they never come to be of the player's family. */
export const isReal = ({ identities, persons }: World, id: Id): boolean =>
  identities !== undefined && (identities.personIds.includes(id) || identities.familyIds.includes(persons[id]!.familyId));

/**
 * Whether they go by the whole name of a real person, and not by the surname alone, whose bearer is said to be made up (`PersonView.realName`): of them no page says what they are like, nor gives it as the reason of anything
 * (R310). How much they are inclined towards the player it may say, and what the player has done.
 */
export const hasRealName = ({ identities }: World, id: Id): boolean => identities?.personIds.includes(id) ?? false;

/** Whether the company goes by a real name: nothing is made up about it that is not of the game as it is for everybody. */
export const isRealCompany = ({ identities }: World, id: Id): boolean => identities?.companies[id] !== undefined;

/**
 * Whether somebody with a real name leads that company as a hired manager, whatever shares the world has given them: the file says so; or does not say, of a game begun before that was
 * written down, and then nobody is said to have what was there when it began.
 */
export function isHiredByName({ identities, startDay }: World, c: Company, id: Id): boolean {
  if (identities === undefined || c.foundedDay >= startDay || !identities.personIds.includes(id)) return false;
  return identities.hired?.includes(id) ?? true;
}

/** What companies are, at the end of their names: `Alfa S.p.A.` and `Alfa` are the same name. */
const LEGAL_FORMS = new Set([
  'spa', 'srl', 'sapa', 'scpa', 'scarl', 'inc', 'corp', 'corporation', 'co', 'company', 'ltd', 'limited', 'llc', 'plc',
  'nv', 'bv', 'sa', 'se', 'ag', 'kgaa', 'gmbh', 'ab', 'asa', 'as', 'oyj', 'holding', 'holdings', 'group', 'gruppo',
]);

/** A name as it is compared with others: whatever its accents, capitals and dots. */
export function nameKey(name: string): string {
  const words = name.normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  while (words.length > 1 && LEGAL_FORMS.has(words.at(-1)!)) words.pop();
  return words.join(' ');
}

/** Of the names compared of late: a world has tens of thousands, nearly always the same, and each new one is compared with all. */
const keys = new Map<string, string>();
const MOST_KEYS = 200_000;

/** The same, for names that are asked about again and again. */
function keptKey(name: string): string {
  let key = keys.get(name);
  if (key === undefined) {
    if (keys.size >= MOST_KEYS) keys.clear();
    keys.set(name, key = nameKey(name));
  }
  return key;
}

/** Whether a company the world knows, live or ended, is called the same (`nameKey`), or one of those whose names are kept for real ones. */
export function isNameTaken(w: World, name: string): boolean {
  const key = nameKey(name);
  for (const known of [w.companies, w.tombstones]) for (const id in known) if (keptKey(known[id]!.name) === key) return true;
  return w.identities?.taken.companies.some((other) => keptKey(other) === key) ?? false;
}

/** The name the game drew for a company, whatever it is called. */
export const drawnNameOf = (w: World, c: Pick<Company, 'id' | 'name'>): string => w.identities?.drawnNames[c.id] ?? c.name;

const clashes = ({ taken }: Identities, name: string) =>
  taken.companies.some((other) => name === other || name.startsWith(`${other} `));

/**
 * What to call a company for which that name was drawn: the same, unless it is that of a
 * real one or somebody has it already. Draws nothing.
 */
export function freeCompanyName(w: World, drawn: string, shown: ReadonlySet<string>): string {
  const { identities } = w;
  if (identities === undefined || (!clashes(identities, drawn) && !shown.has(drawn))) return drawn;
  const { companyPrefix } = w.pack.names;
  const own = companyPrefix.filter((p) => drawn.startsWith(`${p} `)).sort((a, b) => b.length - a.length)[0];
  const rest = own === undefined ? drawn : drawn.slice(own.length + 1);
  const from = own === undefined ? 0 : companyPrefix.indexOf(own) + 1;
  const others = companyPrefix.map((_, i) => `${companyPrefix[(from + i) % companyPrefix.length]!} ${rest}`)
    .filter((name) => !clashes(identities, name));
  const free = others.find((name) => !shown.has(name));
  if (free !== undefined) return free;
  // Every word is taken: numbered, as the game does with its own.
  const base = others[0] ?? drawn;
  let n = 2;
  while (shown.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

/** The names of all companies the world knows, live or ended, as everybody reads them. */
export const shownNames = (w: World): Set<string> =>
  new Set([...everyCompany(w).map((c) => c.name), ...Object.values(w.tombstones).map((t) => t.name)]);

/** The first name drawn, or the next of the list if with that surname it would be a real person's. Draws nothing. */
export function freeFirstName(w: World, sex: 'm' | 'f', drawn: string, lastName: string): string {
  const people = w.identities?.taken.people;
  if (people === undefined || !people.includes(`${drawn} ${lastName}`)) return drawn;
  const list = sex === 'm' ? w.pack.names.male : w.pack.names.female;
  const from = list.indexOf(drawn) + 1;
  return list.map((_, i) => list[(from + i) % list.length]!).find((name) => !people.includes(`${name} ${lastName}`)) ?? drawn;
}

/** Forgets who a company was, once the world forgets that it ever was: until then its page tells it, and its name is taken. */
export function forgetIdentity(w: World, id: Id): void {
  if (w.identities === undefined) return;
  delete w.identities.companies[id];
  delete w.identities.drawnNames[id];
}

/** Drops from the identities whoever the world has let go: neither alive nor remembered; and the families that are no more. */
export function tidyIdentities(w: World): void {
  const { identities } = w;
  if (identities === undefined) return;
  identities.personIds = identities.personIds.filter((id) => w.persons[id] !== undefined || w.past[id] !== undefined);
  if (identities.hired !== undefined) identities.hired = identities.hired.filter((id) => identities.personIds.includes(id));
  identities.familyIds = identities.familyIds.filter((id) => w.families[id] !== undefined);
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isTextOrNull = (x: unknown) => x === null || typeof x === 'string';
const isListOf = (type: string, x: unknown) => Array.isArray(x) && x.every((entry) => typeof entry === type);

/** What is wrong with the identities of a save, whose other records have their shape; nothing if it has none. */
export function identityProblems(w: World): string[] {
  const raw: unknown = w.identities;
  if (raw === undefined) return [];
  if (!isRecord(raw)) return ['identities: not a record'];
  const { packId, title, companies, personIds, hired = [], familyIds, drawnNames, taken } = raw;
  const problems: string[] = [];
  if (typeof packId !== 'string' || typeof title !== 'string') problems.push('identities: no name of a pack');
  if (!isRecord(companies) || !Object.values(companies).every((c) => isRecord(c) && isTextOrNull(c.city) && isTextOrNull(c.logo))) {
    problems.push('identities.companies: not all are identities');
  }
  if (!isListOf('number', personIds)) problems.push('identities.personIds: not a list of ids');
  if (!isListOf('number', hired)) problems.push('identities.hired: not a list of ids');
  if (!isListOf('number', familyIds)) problems.push('identities.familyIds: not a list of ids');
  if (!isRecord(drawnNames) || !isListOf('string', Object.values(drawnNames))) problems.push('identities.drawnNames: not all are names');
  if (!isRecord(taken) || !isListOf('string', taken.companies) || !isListOf('string', taken.people)) {
    problems.push('identities.taken: not lists of names');
  }
  if (problems.length > 0) return problems;
  // Of the right shape: now that it speaks of who is there.
  const { companies: real, personIds: people, familyIds: families, drawnNames: drawn } = raw as unknown as Identities;
  const unknown = (what: string, ids: (string | number)[], isThere: (id: number) => boolean) => {
    const lost = ids.find((id) => !isThere(Number(id)));
    if (lost !== undefined) problems.push(`identities.${what}: nobody is ${lost}`);
  };
  const isCompany = (id: number) => w.companies[id] !== undefined || w.tombstones[id] !== undefined;
  unknown('companies', Object.keys(real), isCompany);
  unknown('personIds', people, (id) => w.persons[id] !== undefined || w.past[id] !== undefined);
  const managers = (hired as Id[]);
  if (managers.some((id, i) => !people.includes(id) || managers.indexOf(id) !== i)) problems.push('identities.hired: not each once, of who has a real name');
  unknown('familyIds', families, (id) => w.families[id] !== undefined);
  unknown('drawnNames', Object.keys(drawn), isCompany);
  // Without it the names drawn from here on would not be those of the same world.
  if (Object.keys(real).some((id) => drawn[Number(id)] === undefined)) {
    problems.push('identities.drawnNames: missing for a company with a real name');
  }
  return problems;
}
