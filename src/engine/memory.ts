/**
 * Who the world remembers. Everybody alive with a part in something is kept whole. Of the
 * others alive only as many stay as the companies may need, and the dead are forgotten,
 * but for those who mattered: a short record of them stays for ever (`Past`), and of
 * whoever is still named by something the player can read, for as long as it is named.
 * Runs each 1 January, and draws nothing at random.
 */
import { MAX_POSTS, meetThoseOf, mostImportant, postOf } from './careers';
import { companiesOf, stake } from './captable';
import { estimate, publicNetWorth } from './knowledge';
import { balance, transfer } from './ledger';
import { dropTombstone } from './lifecycle';
import { foldPlayerNews } from './news';
import { ESTATE_FOR_AN_HEIR } from './people';
import { rolesOf } from './roles';
import { WORLD } from './types';
import type { Estimate, Id, Past, PastPost, Tombstone, World } from './types';

/** Fame from which somebody is remembered: three stars. */
const FAMOUS = 0.5;
/** Of those who die in a year, one in this many is remembered for their wealth, as everybody could tell it. */
const RICH_ONE_IN = 100;
/** The least part of a listed company, 1 / this, for which its owner is remembered. */
const OWNER_PART = 10;
/** How long every ended company is remembered. */
const TOMBSTONE_DAYS = 3_653;
/** People alive with no part in anything, for each live company: enough to found others with. */
const IDLE_PER_COMPANY = 1.5;

export type Why = Past['why'][number];
type Wealth = Past['wealth'];

/** Whether somebody alive is of the family of the player: remembered for ever, however far. */
function isKin(w: World, personId: Id): boolean {
  const player = w.playerId === null ? undefined : w.persons[w.playerId];
  return player !== undefined && w.persons[personId]?.familyId === player.familyId;
}

/**
 * Why somebody would be remembered if they died today, before their estate is settled;
 * their wealth apart, which counts against that of the others who die in the same year.
 */
export function reasonsToRemember(w: World, personId: Id): Why[] {
  const person = w.persons[personId];
  if (person === undefined) return [];
  const why: Why[] = [];
  if (personId === w.playerId) why.push('player');
  else if (isKin(w, personId)) why.push('kin');
  if (w.player?.met[personId] !== undefined) why.push('met');
  if (postsUntilToday(w, personId).some(({ kind, major }) => major && (kind === 'ceo' || kind === 'chair'))) why.push('leader');
  if (companiesOf(w, personId).some((id) => w.companies[id]!.listed && stake(w, id, personId) * OWNER_PART >= 1)) why.push('owner');
  if (person.repIndustry >= FAMOUS) why.push('famous');
  return why;
}

/** What is told of the posts of somebody alive, those they hold included. */
function postsUntilToday(w: World, personId: Id): PastPost[] {
  const held = rolesOf(w, personId).flatMap((role) => {
    const company = w.companies[role.companyId];
    return company === undefined ? [] : [postOf(role, company, w.day)];
  });
  return [...(w.careers[personId] ?? []), ...held];
}

/** Writes the short record of somebody who has died; to be called while they still hold what they held. */
export function rememberDeath(w: World, personId: Id, wealth: Wealth, why: Why[], posts = postsUntilToday(w, personId)): Past {
  const { id, firstName, lastName, sex, birthDay, deathDay, familyId, repIndustry } = w.persons[personId]!;
  if (deathDay === null) throw new Error(`person ${personId} is alive`);
  const past: Past = {
    id, firstName, lastName, sex, birthDay, deathDay, familyId, parentIds: [], spouseIds: [], childIds: [],
    posts: mostImportant(posts), wealth, fame: Math.round(repIndustry * 100) / 100, why,
  };
  w.past[id] = past;
  return past;
}

/**
 * Remembers those who mattered among the people who have died today, before any of
 * their estates is settled. What they were worth is what everybody could tell: the
 * range the league tables give, never the truth.
 */
export function rememberThoseWhoDied(w: World, died: readonly Id[]): void {
  const values = new Map<Id, Estimate>();
  const valueOf = (companyId: Id) => {
    const value = values.get(companyId) ?? estimate(w, WORLD, w.companies[companyId]!, 'valuation');
    values.set(companyId, value);
    return value;
  };
  const worth = new Map(died.map((id) => [id, publicNetWorth(w, id, valueOf)]));
  const richest = [...worth].sort(([a, x], [b, y]) => y.rank - x.rank || a - b)
    .slice(0, Math.ceil(died.length / RICH_ONE_IN))
    .filter(([, { rank }]) => rank >= ESTATE_FOR_AN_HEIR);
  const rich = new Set(richest.map(([id]) => id));
  for (const id of died) {
    const why = reasonsToRemember(w, id);
    if (rich.has(id)) why.push('rich');
    if (why.length === 0) continue;
    const { low, high } = worth.get(id)!.value;
    rememberDeath(w, id, { low, high }, why);
  }
}

/** Everybody whom something in the save names: a story, the log, a vote, a round, a seat, an offer. */
function namedPeople(w: World): Set<Id> {
  const named = new Set<Id>();
  const name = (id: unknown) => {
    if (typeof id === 'number') named.add(id);
  };
  for (const key in w.stories) for (const { kind, ref } of w.stories[key]!) if (kind === 'ceo') name(ref);
  for (const { personId, data } of w.news) {
    name(personId);
    name(data.buyerId);
  }
  for (const id of w.motionIds) {
    const { proposerId, payload, votes, backers } = w.motions[id]!;
    name(proposerId);
    name(payload.personId);
    name(payload.ceoId);
    for (const voter in votes) named.add(Number(voter));
    backers.forEach(name);
  }
  for (const id of w.roundIds) for (const holderId in w.rounds[id]!.commitments) named.add(Number(holderId));
  for (const id of w.companyIds) {
    const { board } = w.companies[id]!;
    if (board === null) continue;
    for (const { personId, holderId } of board.seats) [personId, holderId].forEach(name);
    for (const { holderId } of board.investorRights) name(holderId);
  }
  for (const { sellerId } of Object.values(w.player?.offers ?? {})) name(sellerId);
  for (const { buyerId } of Object.values(w.player?.bids ?? {})) name(buyerId);
  return named;
}

/** Takes somebody out of the world: their name in the family, their account, what was noted of them. */
function forget(w: World, personId: Id): void {
  const { familyId } = w.persons[personId]!;
  const cash = balance(w, personId);
  if (cash !== 0) throw new Error(`person ${personId} goes with ${cash} to their name`);
  delete w.cash[personId];
  delete w.persons[personId];
  delete w.careers[personId];
  delete w.player?.met[personId];
  const family = w.families[familyId];
  if (family !== undefined && family.memberIds.includes(personId)) {
    family.memberIds = family.memberIds.filter((id) => id !== personId);
  }
}

/**
 * Somebody alive with no part in anything leaves the scene, and what they had goes back
 * to the world. Refuses whoever has a part: see `prunePeople` for who that is.
 */
export function leaveScene(w: World, personId: Id): void {
  if (personId === w.playerId || w.roles[personId] !== undefined || w.holdings[personId] !== undefined) {
    throw new Error(`person ${personId} has a part in the world`);
  }
  transfer(w, personId, WORLD, balance(w, personId), 'inheritance');
  forget(w, personId);
}

/** Every company whose name something in the save asks for: the log, a story, a vote, a round. */
function namedCompanies(w: World): Set<Id> {
  const named = new Set<Id>();
  const name = (id: unknown) => {
    if (typeof id === 'number') named.add(id);
  };
  for (const { companyId, data } of w.news) {
    name(companyId);
    name(data.acquirerId);
  }
  for (const key in w.stories) for (const { kind, ref } of w.stories[key]!) if (kind !== 'ceo') name(ref);
  for (const id of w.motionIds) {
    const { companyId, payload } = w.motions[id]!;
    for (const mentioned of [companyId, payload.acquirerId, payload.targetId]) name(mentioned);
  }
  for (const id of w.roundIds) name(w.rounds[id]!.companyId);
  return named;
}

/**
 * Drops the companies that ended more than `TOMBSTONE_DAYS` ago and that nobody will ask
 * about: not one that was listed or established, or that the player ever held, nor one
 * that something still names, be it only the page of another that it had bought.
 */
export function pruneTombstones(w: World): void {
  const named = namedCompanies(w);
  const ended = Object.values(w.tombstones).sort((a, b) => a.endedDay - b.endedDay || a.id - b.id);
  const kept = (t: Tombstone) => w.day - t.endedDay < TOMBSTONE_DAYS || t.major === true
    || w.player?.everHeld[t.id] !== undefined || named.has(t.id);
  // Who bought it may have ended since, bought in its turn: again, until nobody else is named.
  for (let more = true; more;) {
    more = false;
    for (const t of ended) {
      if (t.acquirerId === undefined || named.has(t.acquirerId) || !kept(t)) continue;
      named.add(t.acquirerId);
      more = true;
    }
  }
  for (const t of ended) if (!kept(t)) dropTombstone(w, t.id);
}

/** What each 1 January the world lets go of: the log of the player first, for what it names goes with it. */
export function tidyMemory(w: World): void {
  foldPlayerNews(w);
  prunePeople(w);
  pruneTombstones(w);
}

/** A family stays while somebody of it is alive or remembered, or a fund bears its name. */
function pruneFamilies(w: World): void {
  const kept = new Set<Id>();
  for (const key in w.funds) kept.add(w.funds[key]!.familyId ?? -1);
  for (const key in w.past) kept.add(w.past[key]!.familyId);
  for (const key in w.families) {
    const { id, memberIds } = w.families[key]!;
    if (memberIds.length === 0 && !kept.has(id)) delete w.families[key];
  }
}

/**
 * Drops the dead nobody will ask about, and those alive with no part in anything who
 * are more than the companies may need: the ones who have been there longest go first.
 * Never the player or their family, whoever has had to do with them, works, sits, holds
 * shares, invests or has money in a round, is open to a post, rich, famous or named.
 */
export function prunePeople(w: World): void {
  const named = namedPeople(w);
  const open = new Set(w.talent);
  const idle: Id[] = [];
  // Keys that are ids are read in ascending order.
  for (const key in w.persons) {
    const id = Number(key);
    const person = w.persons[id]!;
    if (person.deathDay !== null) {
      if (w.past[id] === undefined && named.has(id)) rememberDeath(w, id, null, []);
      forget(w, id);
      continue;
    }
    const hasPart = person.isPlayer || w.roles[id] !== undefined || w.holdings[id] !== undefined
      || w.investorProfiles[id] !== undefined || open.has(id) || named.has(id) || w.careers[id] !== undefined
      || w.player?.met[id] !== undefined || person.repIndustry >= FAMOUS || balance(w, id) >= ESTATE_FOR_AN_HEIR || isKin(w, id);
    if (!hasPart) idle.push(id);
  }
  const extra = idle.length - Math.ceil(IDLE_PER_COMPANY * w.companyIds.length);
  for (const id of idle.slice(0, Math.max(0, extra))) leaveScene(w, id);
  // Those kept only because something named them.
  for (const key in w.past) {
    const id = Number(key);
    if (w.past[id]!.why.length === 0 && !named.has(id)) delete w.past[id];
  }
  pruneFamilies(w);
}

/**
 * For a game begun when the dead were all kept, once, on opening: a record of those who
 * mattered, as far as it can still be told. Their fame is as they left it and the
 * companies they led are in the stories of those that live on; what they were worth
 * nobody wrote down.
 */
export function recallTheDead(w: World): void {
  const led = new Map<Id, PastPost[]>();
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    const changes = (w.stories[id] ?? []).filter(({ kind }) => kind === 'ceo');
    changes.forEach(({ day, ref }, i) => {
      if (ref === null || w.persons[ref]?.deathDay == null) return;
      const post = postOf({ personId: ref, companyId: id, kind: 'ceo', area: null, sinceDay: day }, c, changes[i + 1]?.day ?? w.day);
      led.set(ref, [...(led.get(ref) ?? []), post].slice(-MAX_POSTS));
    });
  }
  // Whoever the log of the player's companies names has had to do with them.
  const met = new Set(w.news.filter((n) => n.concernsPlayer && n.personId !== null).map((n) => n.personId!));
  for (const key in w.persons) {
    const id = Number(key);
    if (w.persons[id]!.deathDay === null) continue;
    const why = reasonsToRemember(w, id);
    if (met.has(id) && !why.includes('met')) why.push('met');
    const posts = led.get(id) ?? [];
    if (posts.some(({ major }) => major)) why.push('leader');
    if (why.length > 0) rememberDeath(w, id, null, why, posts);
  }
  for (const id of companiesOf(w, w.playerId ?? WORLD)) meetThoseOf(w, w.companies[id]!);
}
