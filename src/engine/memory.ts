/**
 * Who the world remembers. Everybody alive with a part in something is kept whole. Of the
 * others alive only as many stay as the companies may need, and the dead are forgotten,
 * but for those who mattered: a short record of them stays for ever (`Past`), and of
 * whoever is still named by something the player can read, for as long as it is named.
 * Runs each 1 January, and draws nothing at random.
 */
import { everyPerson, personLeft } from './beside';
import { closeBondsOf } from './bonds';
import { everyCompany } from './holdings';
import { meetThoseOf, mostImportant, postOf } from './careers';
import { companiesOf, rememberFounder, stake } from './captable';
import { endWedding, namedByFamily } from './household';
import { tidyIdentities } from './identities';
import { isTold, kinOf, spouseOf } from './kin';
import { isFamilyKinId, isHouseKinId } from './kinIds';
import { namedByTalks } from './bargain';
import { namedByFaces } from './faces';
import { forgetOldHouses, houseOf } from './houses';
import { estimate, publicNetWorth } from './knowledge';
import { balance, closeAccount, transfer } from './ledger';
import { dropTombstone } from './lifecycle';
import { namedByLegacy } from './legacy';
import { forgetLifeOf, namedByLife } from './lifeEvents';
import { forgetMoments } from './moments';
import { foldPlayerNews } from './news';
import { ESTATE_FOR_AN_HEIR } from './people';
import { forgetDistant } from './relatives';
import { rolesOf } from './roles';
import { hasBeenPlayed } from './succession';
import { WORLD } from './types';
import type { Day, Estimate, Id, News, Past, PastPost, Tombstone, World } from './types';

/** Fame from which somebody is remembered: three stars. */
const FAMOUS = 0.5;
/** Of those who die in a year, one in this many is remembered for their wealth, as everybody could tell it. */
const RICH_ONE_IN = 100;
/** The richest people the league table shows. */
export const TABLE_LENGTH = 100;
/** The least part of a listed company, 1 / this, for which its owner is remembered. */
const OWNER_PART = 10;
/** How long every ended company is remembered. */
const TOMBSTONE_DAYS = 3_653;
/** People alive with no part in anything, for each live company: enough to found others with. */
const IDLE_PER_COMPANY = 1.5;

/** Of who is remembered only for being a relative. */
const POSTS_OF_KIN = 3;

export type Why = Past['why'][number];
type Wealth = Past['wealth'];

/**
 * Why somebody would be remembered if they died today, before their estate is settled;
 * their wealth apart, which counts against that of the others who die in the same year.
 */
export function reasonsToRemember(w: World, personId: Id): Why[] {
  const person = w.persons[personId];
  if (person === undefined) return [];
  const why: Why[] = [];
  if (personId === w.playerId || hasBeenPlayed(w, personId)) why.push('player');
  else if (isTold(w, personId)) why.push('kin');
  else if (houseOf(w, personId) !== null) why.push('house');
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
  const { id, firstName, lastName, sex, birthDay, deathDay, familyId, repIndustry, look, kin, deeds, studied, traits, origin } = w.persons[personId]!;
  // What they were like is told of who has been played, and is a secret of the others.
  const isOurs = hasBeenPlayed(w, personId);
  if (deathDay === null) throw new Error(`person ${personId} is alive`);
  const past: Past = {
    id, firstName, lastName, sex, birthDay, deathDay, familyId,
    parentIds: [...(kin?.parents ?? [])], spouseIds: [...(kin?.partners ?? [])], childIds: [...(kin?.children ?? [])],
    // Of who is only a relative a few say who they were.
    posts: why.length === 1 && why[0] === 'kin' ? mostImportant(posts).slice(0, POSTS_OF_KIN) : mostImportant(posts), wealth, fame: Math.round(repIndustry * 100) / 100, why,
    ...(look !== undefined && { look }),
    ...(deeds !== undefined && { deeds }),
    ...(studied !== undefined && { studied }),
    ...(kin?.former !== undefined && { formerIds: [...kin.former] }),
    ...(kin?.from !== undefined && { fromId: kin.from }),
    ...(isOurs && traits !== undefined && { traits: [...traits] }),
    ...(isOurs && origin !== undefined && { origin }),
  };
  w.past[id] = past;
  return past;
}

/** Somebody of the player's family who had died before the game began: a memory from the first day, and nothing more. */
export function bornRemembered(w: World, personId: Id, deathDay: Day): void {
  w.persons[personId]!.deathDay = deathDay;
  rememberDeath(w, personId, null, ['kin'], []);
  forget(w, personId);
}

/**
 * Remembers those who mattered among the people who have died today, before any of
 * their estates is settled. What they were worth is what everybody could read: the
 * range the league table gave, for those who were in it, and nothing for the others.
 */
export function rememberThoseWhoDied(w: World, died: readonly Id[]): void {
  if (died.length === 0) return;
  const values = new Map<Id, Estimate>();
  const valueOf = (companyId: Id) => {
    const value = values.get(companyId) ?? estimate(w, WORLD, w.companies[companyId]!, 'valuation');
    values.set(companyId, value);
    return value;
  };
  const worthOf = (id: Id) => publicNetWorth(w, id, valueOf);
  const worth = new Map(died.map((id) => [id, worthOf(id)]));
  const richest = [...worth].sort(([a, x], [b, y]) => y.rank - x.rank || a - b)
    .slice(0, Math.ceil(died.length / RICH_ONE_IN))
    .filter(([, { rank }]) => rank >= ESTATE_FOR_AN_HEIR);
  const rich = new Set(richest.map(([id]) => id));
  const shown = tableOf(w, worthOf);
  for (const id of died) {
    for (const companyId of companiesOf(w, id)) rememberFounder(w, id, w.companies[companyId]!);
    const why = reasonsToRemember(w, id);
    if (rich.has(id)) why.push('rich');
    if (why.length === 0) {
      // Something may name them still, and `prunePeople` then writes their record: by that time they have left what they held.
      const posts = postsUntilToday(w, id).filter(({ companyId, major }) => major || w.player?.everHeld[companyId] !== undefined);
      if (posts.length > 0) w.careers[id] = mostImportant(posts);
      continue;
    }
    const { low, high } = worth.get(id)!.value;
    rememberDeath(w, id, shown.has(id) ? { low, high } : null, why);
  }
}

/** Who was in the league table of the richest that everybody can read, that very day and those who have just died included. */
function tableOf(w: World, worthOf: (id: Id) => { rank: number }): Set<Id> {
  const all: { id: Id; rank: number }[] = [];
  for (const { id } of everyPerson(w)) all.push({ id, rank: worthOf(id).rank });
  all.sort((a, b) => b.rank - a.rank || a.id - b.id);
  return new Set(all.slice(0, TABLE_LENGTH).map(({ id }) => id));
}

/**
 * Everybody whom something names that is still open, or owed, or to be carried out: a vote, a round, a seat, an offer, a post that is looked for, what waits in the life of the player, a tax, a will, a pact. Nobody of them may leave the
 * scene until it is over, or it would be about nobody, and the save would not open again: whoever lets people go asks here. A field that may name a person has its line in tests/engine/namedPeople.test.ts.
 */
export function boundPeople(w: World): Set<Id> {
  const named = new Set<Id>(w.talent.filter((id) => w.persons[id]?.deathDay === null));
  const name = (id: unknown) => {
    if (typeof id === 'number') named.add(id);
  };
  for (const id of w.motionIds) {
    const { proposerId, payload, votes, backers } = w.motions[id]!;
    name(proposerId);
    name(payload.personId);
    name(payload.ceoId);
    name(payload.successorId);
    // Of a deal of a holding, or a change of a group: who asked for it, and whose shares they are to be.
    for (const id of [payload.askedBy, payload.fromId, payload.toId, payload.otherId]) if (id !== undefined && w.persons[id]?.deathDay === null) named.add(id);
    for (const voter in votes) named.add(Number(voter));
    backers.forEach(name);
  }
  for (const id of w.roundIds) for (const holderId in w.rounds[id]!.commitments) named.add(Number(holderId));
  for (const { board } of everyCompany(w)) {
    if (board === null) continue;
    for (const { personId, holderId } of board.seats) [personId, holderId].forEach(name);
    for (const { holderId } of board.investorRights) name(holderId);
  }
  for (const { sellerId } of Object.values(w.player?.offers ?? {})) name(sellerId);
  for (const { buyerId } of Object.values(w.player?.bids ?? {})) name(buyerId);
  // What was given counts for years for who gave it and for who has it; and of who has been played the story of the family says who they were, as long as they live.
  for (const { from, to } of w.gifts) for (const id of [from, to]) if (w.persons[id]?.deathDay === null) named.add(id);
  for (const { personId } of w.dynasty?.heads ?? []) if (w.persons[personId]?.deathDay === null) named.add(personId);
  for (const { headId } of Object.values(w.houses)) if (w.persons[headId]?.deathDay === null) named.add(headId);
  // Who lends their face to a company, and whom the player is bargaining with.
  for (const id of [...namedByFaces(w), ...namedByTalks(w)]) if (w.persons[id]?.deathDay === null) named.add(id);
  for (const id of [...namedByLife(w).people, ...namedByFamily(w), ...namedByLegacy(w)]) named.add(id);
  return named;
}

/** Everybody whom something in the save names: those, and whoever a story or the log tells of. */
function namedPeople(w: World): Set<Id> {
  const named = boundPeople(w);
  const name = (id: unknown) => {
    if (typeof id === 'number') named.add(id);
  };
  for (const key in w.stories) for (const { kind, ref } of w.stories[key]!) if (kind === 'ceo') name(ref);
  // What is kept of the great families for longer names them too.
  for (const { personId, data } of w.houseNews) {
    name(personId);
    name(data.otherId);
  }
  for (const { personId, data } of w.news) {
    name(personId);
    name(data.buyerId);
    name(data.otherId);
  }
  return named;
}

/** Of the dead remembered only for having met the player, and named by nothing, stay as many as those alive who may have them in mind (`BondParams.people`): the last to die. */
function forgetPassersby(w: World, named: ReadonlySet<Id>): void {
  const passersby = Object.values(w.past).filter(({ id, why }) => why.length === 1 && why[0] === 'met' && !named.has(id));
  const tooMany = passersby.length - w.pack.params.bonds.people;
  if (tooMany <= 0) return;
  for (const { id } of passersby.sort((a, b) => a.deathDay - b.deathDay || a.id - b.id).slice(0, tooMany)) delete w.past[id];
}

/** Takes somebody out of the world: their name in the family, their account, what was noted of them. */
function forget(w: World, personId: Id): void {
  const { familyId } = w.persons[personId]!;
  const cash = balance(w, personId);
  if (cash !== 0) throw new Error(`person ${personId} goes with ${cash} to their name`);
  closeAccount(w, personId);
  delete w.persons[personId];
  personLeft(w, personId);
  delete w.careers[personId];
  delete w.player?.met[personId];
  // Of who has died it has been carried out; of who only leaves the scene there is nothing left to leave.
  delete w.wills[personId];
  closeBondsOf(w, personId);
  forgetLifeOf(w, personId);
  const family = w.families[familyId];
  if (family !== undefined && family.memberIds.includes(personId)) {
    family.memberIds = family.memberIds.filter((id) => id !== personId);
  }
}

/**
 * Lets go of those who have died today, on a day that is not the first of the year: what is left of them is their record (`rememberThoseWhoDied`), made now for who has none
 * and is still named. To be called once they are buried.
 */
export function letGoOfDead(w: World, died: readonly Id[]): void {
  if (died.length === 0) return;
  const named = namedPeople(w);
  for (const id of died) {
    if (w.past[id] === undefined && named.has(id)) rememberDeath(w, id, null, []);
    forget(w, id);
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
  // Who stays is a widow or a widower: they would be married to nobody.
  endWedding(w, personId, 'died');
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
  for (const id of namedByLife(w).companies) named.add(id);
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
  forgetMoments(w);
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
  const hasPart = (id: Id): boolean => w.persons[id]!.isPlayer || w.roles[id] !== undefined || w.holdings[id] !== undefined
    || w.investorProfiles[id] !== undefined || open.has(id) || named.has(id) || w.careers[id] !== undefined
    || w.player?.met[id] !== undefined || w.persons[id]!.repIndustry >= FAMOUS || balance(w, id) >= ESTATE_FOR_AN_HEIR || isTold(w, id) || houseOf(w, id) !== null;
  // Of a great family that is one no more: nobody is left without a child, nor without who they are married to, while they are there themselves.
  const hasParent = (id: Id): boolean => kinOf(w, id).parents.some((parent) => w.persons[parent]?.deathDay === null);
  const isAlone = (id: Id): boolean => {
    const spouse = spouseOf(w, id);
    return !hasParent(id) && (spouse === null || (isHouseKinId(spouse) && !hasPart(spouse) && !hasParent(spouse)));
  };
  // Keys that are ids are read in ascending order.
  for (const key in w.persons) {
    const id = Number(key);
    const person = w.persons[id]!;
    if (person.deathDay !== null) {
      // The last who was played, with nobody left to go on as (`endDynasty`): the pages of the player are still theirs.
      if (id === w.playerId) continue;
      if (w.past[id] === undefined && named.has(id)) rememberDeath(w, id, null, []);
      forget(w, id);
      continue;
    }
    if (!hasPart(id)) {
      // Whoever has come into the world for a family, the player's or a great one, and is of it no more leaves by themself: how many they are must not change who else does.
      if (!isFamilyKinId(id)) idle.push(id);
      else if (!isHouseKinId(id) || isAlone(id)) leaveScene(w, id);
    }
  }
  const extra = idle.length - Math.ceil(IDLE_PER_COMPANY * w.companyIds.length);
  for (const id of idle.slice(0, Math.max(0, extra))) leaveScene(w, id);
  forgetDistant(w);
  forgetOldHouses(w, named);
  // Those kept only because something named them.
  for (const key in w.past) {
    const id = Number(key);
    if (w.past[id]!.why.length === 0 && !named.has(id)) delete w.past[id];
  }
  forgetPassersby(w, named);
  pruneFamilies(w);
  tidyIdentities(w);
}

/** Who has led the companies that live on, as their stories tell it: the posts that have ended, and when each began. */
function pastLeaders(w: World): Map<Id, PastPost[]> {
  const led = new Map<Id, PastPost[]>();
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    const changes = (w.stories[id] ?? []).filter(({ kind }) => kind === 'ceo');
    changes.forEach(({ day, ref }, i) => {
      const next = changes[i + 1];
      // Whoever leads it still has the post, not a past.
      if (ref === null || (next === undefined && c.ceoId === ref)) return;
      const post = postOf({ personId: ref, companyId: id, kind: 'ceo', area: null, sinceDay: day }, c, next?.day ?? w.day);
      led.set(ref, [...(led.get(ref) ?? []), post]);
    });
  }
  return led;
}

/**
 * Whoever has had to do with the player, as far as the log and the stories tell, and since
 * when: people named by what concerned the player, investors whose bid they took, and those
 * who have led a company of theirs since they first held it, even if they have sold it
 * since: how long they held it nobody can tell any more.
 */
function metBefore(w: World, led: ReadonlyMap<Id, readonly PastPost[]>): Map<Id, Day> {
  const met = new Map<Id, Day>();
  const note = (id: Id, day: Day) => met.set(id, Math.min(day, met.get(id) ?? day));
  if (w.player === null) return met;
  const { days } = w.pack.params.model.bids;
  const bids: News[] = [];
  for (const n of w.news) {
    if (!n.concernsPlayer) continue;
    if (n.personId !== null) note(n.personId, n.day);
    if (n.kind === 'bidReceived') bids.push(n);
    if (n.kind !== 'playerTrade' || n.data.side !== 'sell') continue;
    // Sold at that very price while the bid stood: to who had made it.
    for (const bid of bids) {
      const same = bid.companyId === n.companyId && bid.data.pricePerShare === n.data.pricePerShare && n.day - bid.day <= days;
      if (same && typeof bid.data.buyerId === 'number') note(bid.data.buyerId, n.day);
    }
  }
  const { everHeld } = w.player;
  for (const [id, posts] of led) {
    for (const { companyId, from, to } of posts) {
      const since = everHeld[companyId];
      if (since !== undefined && to > since) note(id, Math.max(from, since));
    }
  }
  for (const key in everHeld) {
    const c = w.companies[Number(key)];
    if (c !== undefined) note(c.ceoId, Math.max(c.ceoSinceDay, everHeld[key]!));
  }
  return met;
}

/**
 * For a game begun when the dead were all kept, once, on opening, before anybody is let
 * go: what the save can still tell of whoever mattered. Of the dead, a record: their fame
 * is as they left it, and what they were worth nobody wrote down. Of the living, that they
 * have had to do with the player, and the companies they once led. What is dropped after
 * this cannot be told again, so in doubt somebody is remembered.
 */
export function recallThePast(w: World): void {
  const led = pastLeaders(w);
  const met = metBefore(w, led);
  for (const key in w.persons) {
    const id = Number(key);
    const posts = led.get(id) ?? [];
    const since = met.get(id);
    if (w.persons[id]!.deathDay === null) {
      if (since !== undefined && w.player !== null && id !== w.playerId) w.player.met[id] ??= since;
      const worth = posts.filter(({ companyId, major }) => major || w.player?.everHeld[companyId] !== undefined);
      if (worth.length > 0) w.careers[id] = mostImportant([...(w.careers[id] ?? []), ...worth]);
      continue;
    }
    const why = reasonsToRemember(w, id);
    if (since !== undefined && !why.includes('met')) why.push('met');
    if (posts.some(({ major }) => major) && !why.includes('leader')) why.push('leader');
    if (why.length > 0) rememberDeath(w, id, null, why, posts);
  }
  for (const id of companiesOf(w, w.playerId ?? WORLD)) meetThoseOf(w, w.companies[id]!);
}
