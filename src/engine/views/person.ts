/**
 * The card of a person and the faces of many: what `teamViews.ts` tells of anybody, with whom they come from, what they own, what
 * they are thought to be worth and the story of their life. The world keeps no such story: it is put together from what it keeps for
 * other reasons, and what cannot be known is left out, never guessed.
 */
import { ymd } from '../calendar';
import { companiesOf, isFounder, stake } from '../captable';
import { eachOnce } from '../careers';
import { fameStars } from '../fame';
import { publicNetWorth } from '../knowledge';
import { lookOf } from '../looks';
import { age, whoIs } from '../people';
import { rolesOf } from '../roles';
import { traitsSeen } from '../traits';
import { heldSince, personFacts, realNameOf } from '../teamViews';
import type { Company, Day, Id, Past, Person, Role, World } from '../types';
import type { FacesView, KinTie, LifeKind, LifeLine, PersonView } from '../viewTypes';
import { byItalian, publicValue, waitingCash } from './common';
import { knownNetWorth } from './player';

export const MAX_FACES = 200;
export const MAX_LIFE = 40;

export function facesView(w: World, ids: readonly Id[]): FacesView {
  return ids.slice(0, MAX_FACES).flatMap((id): FacesView => {
    const person = whoIs(w, id);
    if (person === null) return [];
    const look = realNameOf(w, person) === 'whole' ? null : lookOf(w, id);
    return [[id, look, person.sex, person.birthDay, person.deathDay]];
  });
}

export function personView(w: World, obs: Id, id: Id): PersonView | null {
  const person = whoIs(w, id);
  const facts = personFacts(w, obs, id);
  if (person === null || facts === null) return null;
  const isTold = person.deathDay === null && realNameOf(w, person) !== 'whole';
  const { known, more } = isTold ? traitsSeen(w, obs, id) : { known: [], more: false };
  return {
    ...facts, family: familyOf(w, person), owns: ownsOf(w, person), wealth: wealthOf(w, obs, person), life: lifeOf(w, obs, person),
    traits: known, moreTraits: more, origin: originOf(w, person),
  };
}

function originOf(w: World, person: Person | Past): PersonView['origin'] {
  if (!('origin' in person) || person.origin === undefined) return null;
  const { family, trade, place } = person.origin;
  return { family, trade, place: w.pack.params.creation.places[place]! };
}

/** The living first, then those who are remembered; by name. */
function familyOf(w: World, person: Person | Past): PersonView['family'] {
  const { id: familyId, name } = w.families[person.familyId] ?? { id: person.familyId, name: person.lastName };
  if (realNameOf(w, person) === 'whole') return { id: familyId, name, relatives: [] };
  const living = (w.families[familyId]?.memberIds ?? []).flatMap((id) => w.persons[id] ?? []);
  const { parents, partners, children } = 'posts' in person
    ? { parents: person.parentIds, partners: person.spouseIds, children: person.childIds } : person.kin ?? { parents: [], partners: [], children: [] };
  const tieTo = (id: Id): KinTie => (parents.includes(id) ? 'parent' : partners.includes(id) ? 'partner' : children.includes(id) ? 'child' : 'relative');
  const relatives = [...living.filter((other) => other.deathDay === null), ...Object.values(w.past).filter((other) => other.familyId === familyId)]
    .filter((other) => other.id !== person.id && realNameOf(w, other) !== 'whole')
    .map((other) => ({
      id: other.id, name: `${other.firstName} ${other.lastName}`, tie: tieTo(other.id), ...(other.deathDay !== null && { isDead: true as const }),
    }));
  relatives.sort((a, b) => Number('isDead' in a) - Number('isDead' in b) || byItalian(a.name, b.name) || a.id - b.id);
  return { id: familyId, name, relatives };
}

/** Whoever has died leaves everything to others on that day. */
function ownsOf(w: World, person: Person | Past): PersonView['owns'] {
  if (person.deathDay !== null) return [];
  return companiesOf(w, person.id)
    .map((companyId) => ({ companyId, companyName: w.companies[companyId]!.name, stake: stake(w, companyId, person.id) }))
    .sort((a, b) => b.stake - a.stake || a.companyId - b.companyId);
}

function wealthOf(w: World, obs: Id, person: Person | Past): PersonView['wealth'] {
  if (person.deathDay !== null) return null;
  if (person.id === obs) return knownNetWorth(w, obs);
  return publicNetWorth(w, person.id, (companyId) => publicValue(w, w.companies[companyId]!), waitingCash(w)(person.id)).value;
}

const LINE_OF: Record<Role['kind'], LifeKind | null> = { ceo: 'ceo', chair: 'chair', cLevel: 'exec', director: 'director', shareholder: null };
/** What stays when there is too much to tell, and in which order things of one day are told. */
const WEIGHT: Record<LifeKind, number> = {
  born: 9, died: 9, founded: 7, listed: 6, ceo: 5, chair: 4, bankrupt: 4, exec: 3, fame: 3, director: 2, left: 1, bought: 0, sold: 0,
};
const IN_A_DAY: LifeKind[] = ['born', 'founded', 'bought', 'ceo', 'chair', 'director', 'exec', 'listed', 'fame', 'bankrupt', 'sold', 'left', 'died'];

interface Fact { day: Day; kind: LifeKind; companyId?: Id; name?: string; n?: number }
/** A time in a post, until today if `to` is null. */
interface Stretch { companyId: Id; companyName: string; kind: Role['kind']; from: Day; to: Day | null }

/** The times in which they led a company that the companies themselves tell, for whoever led none worth noting among the posts. */
function ledByStory(w: World, id: Id, known: readonly Stretch[]): Stretch[] {
  return Object.entries(w.stories).flatMap(([key, story]) => {
    const company = w.companies[Number(key)];
    if (company === undefined || !story.some(({ kind, ref }) => kind === 'ceo' && ref === id)) return [];
    const changes = story.filter(({ kind }) => kind === 'ceo');
    return changes.flatMap(({ day, ref }, i): Stretch[] => {
      const isTold = known.some(({ companyId, kind, from, to }) => companyId === company.id && kind === 'ceo' && from <= day && (to === null || day <= to));
      if (ref !== id || isTold) return [];
      return [{ companyId: company.id, companyName: company.name, kind: 'ceo', from: day, to: changes[i + 1]?.day ?? w.day }];
    });
  });
}

function stretchesOf(w: World, person: Person | Past): Stretch[] {
  const past = 'posts' in person ? person.posts : w.careers[person.id] ?? [];
  const held = rolesOf(w, person.id).flatMap((role): Stretch[] => {
    const company = w.companies[role.companyId];
    return company === undefined ? [] : [{ companyId: company.id, companyName: company.name, kind: role.kind, from: heldSince(w, role), to: null }];
  });
  const known = [...eachOnce(past), ...held];
  return [...known, ...ledByStory(w, person.id, known)];
}

/** How they came to each post and left it, and what became of the company while they led it. */
function ofWork(w: World, person: Person | Past): Fact[] {
  const stretches = stretchesOf(w, person);
  const facts: Fact[] = [];
  for (const { companyId, companyName: name, kind, from, to } of stretches) {
    const line = LINE_OF[kind];
    if (line === null) continue;
    // Who chairs a board from the year they came to it has come to it once.
    const chairs = kind === 'director' && stretches.some((other) =>
      other.kind === 'chair' && other.companyId === companyId && ymd(other.from).y <= ymd(from).y && (other.to === null || other.to >= from));
    if (!chairs) facts.push({ day: from, kind: line, companyId, name });
    if (kind === 'ceo') {
      const listed = w.stories[companyId]?.find((event) => event.kind === 'ipo' && event.day >= from && (to === null || event.day <= to));
      if (listed !== undefined) facts.push({ day: listed.day, kind: 'listed', companyId, name });
    }
    // Whoever dies leaves nothing, and whoever goes on there in another post has not left.
    if (to === null || to === person.deathDay) continue;
    if (stretches.some((other) => other.companyId === companyId && other.from <= to && (other.to === null || other.to > to))) continue;
    const end = w.tombstones[companyId];
    facts.push({ day: to, kind: end?.fate === 'bankrupt' && end.endedDay === to ? 'bankrupt' : 'left', companyId, name });
  }
  return facts;
}

/** The live companies they have been in since the beginning, as the page of each of them says. */
const foundedBy = (w: World, id: Id): Company[] => companiesOf(w, id).map((companyId) => w.companies[companyId]!).filter((c) => isFounder(w, c, id));

/** What only the player knows of their own life: from what they founded, from their news, and from their fame each year. */
function ofThePlayer(w: World, id: Id): Fact[] {
  const { founded = {}, careerHistory = [] } = w.player ?? {};
  const nameOf = (companyId: Id) => w.companies[companyId]?.name ?? w.tombstones[companyId]?.name;
  const facts: Fact[] = Object.values(founded).map((company) => ({ day: company.day, kind: 'founded', companyId: company.id, name: nameOf(company.id) }));
  const bought = new Set<Id>(facts.map(({ companyId }) => companyId!));
  const lastSold = new Map<Id, Day>();
  for (const { day, kind, companyId, data, concernsPlayer } of w.news) {
    if (!concernsPlayer || companyId === null) continue;
    const about = { day, companyId, name: nameOf(companyId) ?? (typeof data.name === 'string' ? data.name : undefined) };
    if (((kind === 'playerTrade' && data.side === 'buy') || (kind === 'playerAllotment' && Number(data.shares) > 0)) && !bought.has(companyId)) {
      bought.add(companyId);
      facts.push({ ...about, kind: 'bought' });
    }
    if ((kind === 'playerTrade' && data.side === 'sell') || kind === 'playerForcedSale' || (kind === 'playerYear' && (data.sold ?? data.forced) !== undefined)) lastSold.set(companyId, day);
    if (kind === 'acquired') facts.push({ ...about, kind: 'sold' });
    if (kind === 'bankrupt') facts.push({ ...about, kind: 'bankrupt' });
  }
  for (const [companyId, day] of lastSold) {
    const company = w.companies[companyId];
    if (company !== undefined && company.shares[id] === undefined) facts.push({ day, kind: 'sold', companyId, name: company.name });
  }
  const mine = careerHistory.filter(({ personId }) => personId === id).map(({ day, fame }) => ({ day, stars: Math.floor(fameStars(fame)) }));
  let most = mine[0]?.stars ?? 0;
  for (const { day, stars } of mine) {
    if (stars > most) facts.push({ day, kind: 'fame', n: stars });
    most = Math.max(most, stars);
  }
  return facts;
}

function lifeOf(w: World, obs: Id, person: Person | Past): LifeLine[] {
  const { id, birthDay, deathDay } = person;
  const facts: Fact[] = [
    { day: birthDay, kind: 'born' },
    ...ofWork(w, person),
    ...(id === w.playerId && id === obs ? ofThePlayer(w, id) : foundedBy(w, id).map((c): Fact => ({ day: c.foundedDay, kind: 'founded', companyId: c.id, name: c.name }))),
    ...(deathDay === null ? [] : [{ day: deathDay, kind: 'died' as const, n: age(w, person) }]),
  ];
  const lines = facts
    .sort((a, b) => a.day - b.day || IN_A_DAY.indexOf(a.kind) - IN_A_DAY.indexOf(b.kind) || (a.companyId ?? 0) - (b.companyId ?? 0))
    // A company they led and held shares of fails once.
    .filter((fact, i, all) => !all.slice(0, i).some((other) => other.day === fact.day && other.kind === fact.kind && other.companyId === fact.companyId));
  // The latest of what matters most; then all of it in its order again.
  const kept = new Set([...lines.keys()].sort((a, b) => WEIGHT[lines[b]!.kind] - WEIGHT[lines[a]!.kind] || b - a).slice(0, MAX_LIFE));
  return lines.filter((_, i) => kept.has(i)).map(({ day, kind, companyId = null, name = null, n }) => ({
    year: ymd(day).y, kind,
    companyId: companyId !== null && (w.companies[companyId] !== undefined || w.tombstones[companyId] !== undefined) ? companyId : null,
    name, ...(n !== undefined && { n }),
  }));
}
