/**
 * Puts the names of a file of the player's on the companies and people of a world just
 * made. Only who they are changes: names, sex, seat and logo. Accounts, prices, shares,
 * ages, dates and the random generator are not touched, so that the world lives the same
 * life it would have lived with its own names (see identities.ts for the one catch).
 */
import { holdersOf } from './captable';
import { freeCompanyName, freeFirstName, nameKey, shownNames } from './identities';
import { whoIs } from './people';
import type { Company, Id, Identities, Past, Person, Stage, World } from './types';
import { trueValuation } from './valuation';

export type IdentityRole = 'owner' | 'founder' | 'ceo' | 'chair';

/** Who there is to name, as read from the file. */
export interface IdentitySource {
  packId: string;
  title: string;
  /** Largest first; `sectorId` is null, or unknown to the world, where the file does not say. */
  companies: { id: string; name: string; shortName: string; sectorId: string | null; city: string | null; logo: string | null }[];
  /** Best known first. */
  people: {
    id: string; firstName: string; lastName: string; sex: 'm' | 'f' | null;
    roles: { companyId: string; kind: IdentityRole }[];
  }[];
}

/** Stages of the companies that may take a real name: not those that are still little more than an idea. */
export const ROOMY_STAGES: readonly Stage[] = ['early', 'growth', 'mature', 'decline'];

type RealCompany = IdentitySource['companies'][number];
type RealPerson = IdentitySource['people'][number];

/** The living, and the dead who are remembered. */
const everybody = (w: World): (Person | Past)[] => [...Object.values(w.persons), ...Object.values(w.past)];

/** Changes of name, by id, for what has been written already. */
interface Renamed {
  companies: Map<Id, string>;
  persons: Map<Id, string>;
}

const fullName = (p: Pick<Person, 'firstName' | 'lastName'>) => `${p.firstName} ${p.lastName}`;

/** Which company takes which name: the first of each sector, then whoever is left. */
function matchCompanies(w: World, real: RealCompany[]): Map<RealCompany, Company> {
  const places = w.companyIds.map((id) => w.companies[id]!)
    .filter((c) => ROOMY_STAGES.includes(c.stage))
    .map((c) => ({ c, size: trueValuation(w, c) }))
    .sort((a, b) => Number(b.c.listed) - Number(a.c.listed) || b.size - a.size || a.c.id - b.c.id)
    .map(({ c }) => c);
  const bySector = new Map<string, Company[]>(w.pack.sectors.map((s) => [s.id, []]));
  for (const c of places) bySector.get(c.sectorId)!.push(c);

  const matched = new Map<RealCompany, Company>();
  const homeless: RealCompany[] = [];
  for (const r of real) {
    const own = r.sectorId === null ? undefined : bySector.get(r.sectorId);
    if (own === undefined) homeless.push(r);
    else if (own.length > 0) matched.set(r, own.shift()!);
  }
  const used = new Set(matched.values());
  const left = places.filter((c) => !used.has(c));
  homeless.slice(0, left.length).forEach((r, i) => matched.set(r, left[i]!));
  return matched;
}

/** The real companies that can be told from those before them, with the name each goes by. */
function namesFor(companies: RealCompany[]): Map<RealCompany, string> {
  const names = new Map<RealCompany, string>();
  const used = new Set<string>();
  for (const r of companies) {
    const name = [r.shortName, r.name].find((n) => n !== '' && !used.has(n.toLowerCase()));
    if (name === undefined) continue;
    used.add(name.toLowerCase());
    names.set(r, name);
  }
  return names;
}

function nameCompanies(w: World, identities: Identities, source: IdentitySource, renamed: Renamed): Map<string, Company> {
  const names = namesFor(source.companies);
  const matched = matchCompanies(w, [...names.keys()]);
  const byRealId = new Map<string, Company>();
  for (const [r, c] of matched) {
    identities.drawnNames[c.id] = c.name;
    identities.companies[c.id] = { city: r.city, logo: r.logo };
    renamed.companies.set(c.id, c.name);
    c.name = names.get(r)!;
    byRealId.set(r.id, c);
  }
  return byRealId;
}

/** Of the names the game may draw for a company, those of a real one, and the first words that are one by themselves. */
function drawableCompanies(w: World, { companies }: IdentitySource): string[] {
  const real = new Set(companies.flatMap((r) => [nameKey(r.name), nameKey(r.shortName)]));
  const { companyPrefix, companySuffix } = w.pack.names;
  const taken = companyPrefix.filter((p) => real.has(nameKey(p)));
  const heads = new Set([...real].map((key) => key.split(' ')[0]!));
  for (const p of companyPrefix) {
    // Most first words begin no real name: the rest need not be tried.
    if (taken.includes(p) || !heads.has(nameKey(p).split(' ')[0]!)) continue;
    for (const s of companySuffix) if (real.has(nameKey(`${p} ${s}`))) taken.push(`${p} ${s}`);
  }
  return taken;
}

/** Of the names that somebody invented may come to have, those of a real person. */
function drawablePeople(w: World, { people }: IdentitySource): string[] {
  const { male, female, last } = w.pack.names;
  const byKey = (names: Iterable<string>) => new Map([...names].map((name) => [nameKey(name), name]));
  const firsts = byKey([...male, ...female]);
  const lasts = byKey([...last, ...Object.values(w.families).map((f) => f.name)]);
  return people.flatMap((p) => {
    const [first, surname] = [firsts.get(nameKey(p.firstName)), lasts.get(nameKey(p.lastName))];
    return first === undefined || surname === undefined ? [] : [`${first} ${surname}`];
  });
}

/** Who can take a name for a post in a company, the most suitable first. */
function charactersFor(w: World, c: Company, kind: IdentityRole): Id[] {
  if (kind === 'ceo') return [c.ceoId];
  if (kind === 'chair') return c.board?.chairId == null ? [] : [c.board.chairId];
  return holdersOf(w, c.id).map((h) => h.holderId).filter((id) => w.persons[id] !== undefined);
}

function namePeople(
  w: World, identities: Identities, { people, companies: ranked }: IdentitySource, companies: Map<string, Company>, renamed: Renamed,
): void {
  const relatives = new Map<Id, (Person | Past)[]>();
  for (const p of everybody(w)) {
    const family = relatives.get(p.familyId);
    if (family === undefined) relatives.set(p.familyId, [p]);
    else family.push(p);
  }
  const sizes = new Map(ranked.map((r, i) => [r.id, i]));
  const placed = new Set<RealPerson>();
  const taken = new Set<Id>();
  const hired: Id[] = [];
  /** By family, once somebody real is in it. */
  const surnames = new Map<Id, string>();
  const before = (p: Person | Past) => {
    if (!renamed.persons.has(p.id)) renamed.persons.set(p.id, fullName(p));
  };

  const place = (real: RealPerson, id: Id): boolean => {
    const person = w.persons[id];
    if (person === undefined || person.deathDay !== null || person.isPlayer || taken.has(id)) return false;
    const family = w.families[person.familyId]!;
    // A family has one name: somebody else's would undo it.
    if ((surnames.get(family.id) ?? real.lastName) !== real.lastName) return false;
    if (!surnames.has(family.id)) {
      surnames.set(family.id, real.lastName);
      for (const member of relatives.get(family.id)!) {
        before(member);
        member.lastName = real.lastName;
      }
      family.name = real.lastName;
    }
    person.firstName = real.firstName;
    if (real.sex !== null) person.sex = real.sex;
    taken.add(id);
    placed.add(real);
    return true;
  };

  // Whoever leads a company first, or its owners could take their place.
  for (const kinds of [['ceo'], ['chair'], ['owner', 'founder']] as const) {
    for (const real of people) {
      if (placed.has(real)) continue;
      const posts = real.roles
        .filter(({ kind, companyId }) => (kinds as readonly string[]).includes(kind) && companies.has(companyId))
        .sort((a, b) => sizes.get(a.companyId)! - sizes.get(b.companyId)!);
      posts.some(({ companyId, kind }) => charactersFor(w, companies.get(companyId)!, kind).some((id) => {
        if (!place(real, id)) return false;
        if (kind === 'ceo' && !real.roles.some((role) => role.companyId === companyId && (role.kind === 'owner' || role.kind === 'founder'))) hired.push(id);
        return true;
      }));
    }
  }
  identities.personIds = [...taken].sort((a, b) => a - b);
  identities.hired = hired.sort((a, b) => a - b);
  identities.familyIds = [...surnames.keys()].sort((a, b) => a - b);
}

/** Gives another name to whoever, invented, has a real one, and to the funds of a family that has changed its own. */
function clearClashes(w: World, identities: Identities, source: IdentitySource, renamed: Renamed): void {
  const all = w.companyIds.map((id) => w.companies[id]!);
  const isReal = (c: Company) => identities.companies[c.id] !== undefined;
  const realNames = new Set(all.filter(isReal).map((c) => c.name));
  const shown = shownNames(w);
  for (const c of all) {
    // Among themselves the invented names are all different already.
    if (isReal(c) || freeCompanyName(w, c.name, realNames) === c.name) continue;
    const name = freeCompanyName(w, c.name, shown);
    shown.add(name);
    identities.drawnNames[c.id] = c.name;
    renamed.companies.set(c.id, c.name);
    c.name = name;
  }
  for (const t of Object.values(w.tombstones)) {
    if (freeCompanyName(w, t.name, realNames) === t.name) continue;
    const name = freeCompanyName(w, t.name, shown);
    shown.add(name);
    identities.drawnNames[t.id] = t.name;
    renamed.companies.set(t.id, t.name);
    t.name = name;
  }
  const real = new Set(identities.personIds);
  for (const p of everybody(w)) {
    if (real.has(p.id) || p.id === w.playerId) continue;
    const firstName = freeFirstName(w, p.sex, p.firstName, p.lastName);
    if (firstName === p.firstName) continue;
    if (!renamed.persons.has(p.id)) renamed.persons.set(p.id, fullName(p));
    p.firstName = firstName;
  }

  const realKeys = new Set(source.companies.flatMap((r) => [nameKey(r.name), nameKey(r.shortName)]));
  const { fund: words, companyPrefix } = w.pack.names;
  for (const fund of Object.values(w.funds)) {
    const word = words[fund.kind].filter((s) => fund.name.endsWith(` ${s}`)).sort((a, b) => b.length - a.length)[0];
    if (word === undefined) continue;
    const head = fund.familyId === null ? fund.name.slice(0, -word.length - 1) : w.families[fund.familyId]!.name;
    const isFree = (name: string) => !realKeys.has(nameKey(name));
    const others = fund.familyId === null
      ? companyPrefix.map((_, i) => `${companyPrefix[(companyPrefix.indexOf(head) + i) % companyPrefix.length]!} ${word}`)
      : words[fund.kind].map((s) => `${head} ${s}`);
    fund.name = [`${head} ${word}`, ...others].find(isFree) ?? `${head} ${word}`;
  }
}

/** The log and the posts people have held keep names of their own, for when there is nobody left to ask. */
function rewriteNames(w: World, { companies, persons }: Renamed): void {
  for (const { companyId, personId, data } of w.news) {
    if (companyId !== null && data.name === companies.get(companyId)) {
      data.name = (w.companies[companyId] ?? w.tombstones[companyId])!.name;
    } else if (personId !== null && data.name === persons.get(personId)) data.name = fullName(whoIs(w, personId)!);
  }
  for (const posts of [...Object.values(w.careers), ...Object.values(w.past).map((p) => p.posts)]) {
    for (const post of posts) {
      if (companies.has(post.companyId)) post.companyName = (w.companies[post.companyId] ?? w.tombstones[post.companyId])!.name;
    }
  }
}

/** To be called on a world just made, before the player comes into it. */
export function overlayIdentities(w: World, source: IdentitySource): void {
  if (w.identities !== undefined) throw new Error('the world has its identities already');
  const identities: Identities = {
    packId: source.packId, title: source.title, companies: {}, personIds: [], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] },
  };
  const renamed: Renamed = { companies: new Map(), persons: new Map() };
  const byRealId = nameCompanies(w, identities, source, renamed);
  namePeople(w, identities, source, byRealId, renamed);
  identities.taken = { companies: drawableCompanies(w, source), people: drawablePeople(w, source) };
  w.identities = identities;
  clearClashes(w, identities, source, renamed);
  rewriteNames(w, renamed);
}
