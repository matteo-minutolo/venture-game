/** The groups of the world, in games begun with them (`holding.reach` is `world`): none of what they do may be found in a game begun before. Nothing here draws from the generator of the world, but to say who a child is. */
import { decidedBy, voiceOf } from './blocs';
import { controllerOf, syncBoard } from './board';
import { carryIn, onMoneyIn, onPurchase } from './books';
import { companiesOf, holdersOf, issueShares, transferShares } from './captable';
import { nameProblem } from './founding';
import { canGive, giveOn } from './gifts';
import { isClosing, isDecidingExit, openMotion } from './governance';
import { holdingCostsM, holdingsById, isHolding, levelsUnder, moneyPart, topHoldings } from './holdings';
import { isByIdea } from './ideaWorth';
import { isHoldingId } from './holdingIds';
import { isHouse } from './houses';
import { addNews } from './news';
import { leaveTalent } from './team';
import { yearsBetween, ymd } from './calendar';
import { isInHand, isMinor } from './kin';
import { ADULT_AGE, createPerson } from './people';
import { GROUP_DRAW } from './kinIds';
import { balance, transfer } from './ledger';
import { bornHolding } from './lifecycle';
import { mayList } from './partners';
import { openProposal, proposalBlock } from './proposals';
import { carryOutReshape, isAllTheirs, leastCapital, changeAtOnce, newContribution, termsOf, termsToday } from './reshape';
import { hash01 } from './rng';
import { isRaising } from './rounds';
import { sectorById } from './datapack';
import { PUBLIC, WORLD } from './types';
import type { Cents, Company, Day, Holding, Id, World } from './types';
import { companiesById, companyOf, mulDiv } from './util';
import { marketValue } from './valuation';

type HoldingCompany = Company & { holding: Holding };

/** Of each holding of the world, all of which are the owner's. */
const SHARES = 1_000_000;
/** The most levels that the world makes by itself: five are for the player. */
const MOST_LEVELS = 3;
/** The most who put what they have of one company in one holding; and how much more than the other one of two may have for them to go halves. */
const MOST_IN_PACT = 3, NEARLY_AS_MUCH = 2;
/** By how many years at least who is given a branch is younger than who gives it. */
const A_GENERATION = 18;
/** How old somebody was when a child was born of whom the world has not heard yet. */
const A_CHILD_AT = 30;
/** The age by which somebody had come to have a group. */
const OWNER_AGE = 30;

/** Among the draws of groups, those made here; 1 to 6 are taken (board.ts, team.ts, mna.ts, partners.ts, bids.ts). */
const AT_BIRTH = 7, EACH_YEAR = 8;
/** What each of the draws of a year is for. */
const FOR = { found: 0, branch: 1, list: 2, split: 3, pact: 4, which: 5, second: 6, fold: 7, end: 8, quarrel: 9, gift: 10 } as const;

/** A name that is nobody's for the next holding of that person: that of their family, with that of a sector if it is for the companies of one. */
function nameFor(w: World, ownerId: Id, sectorId?: string): string {
  const { lastName } = w.persons[ownerId]!;
  // The first word tells: «Moda» of «Moda e lusso».
  const sector = sectorId === undefined ? null : sectorById(w.pack, sectorId).name.split(' ')[0]!;
  const names = sector === null ? [`${lastName} Holding`, `Gruppo ${lastName}`, `Famiglia ${lastName}`] : [`${lastName} ${sector}`, `${lastName} ${sector} Holding`];
  const free = names.find((name) => nameProblem(w, name) === null);
  if (free !== undefined) return free;
  let n = 2;
  while (nameProblem(w, `${names[0]!} ${n}`) !== null) n++;
  return `${names[0]!} ${n}`;
}

/**
 * Puts what somebody has of those companies under holdings of theirs, one over the other: nothing is sold and nobody pays, the shares and what they had cost go along (`carryIn`),
 * and no new share of the holding is made for them, for all of it is the owner's. `levels`: the companies of each, those of the lowest first. `cash`: what the owner puts in each to
 * keep it. `since`: as if they had been there from that day; but the boards beneath follow today, for who sits there may have come since, and nobody leaves a post before they had it. The holdings, the highest first.
 */
export function layGroup(w: World, ownerId: Id, levels: readonly (readonly Id[])[], { cash, since = w.day }: { cash: Cents; since?: Day }): Id[] {
  const line: Id[] = [], today = w.day;
  w.day = since;
  const bring = (h: Company, id: Id) => {
    const c = companyOf(w, id), shares = c.shares[ownerId] ?? 0;
    if (shares === 0) return;
    carryIn(w, ownerId, h.id, id, shares, mulDiv(marketValue(w, c), shares, c.sharesOutstanding).quotient, 0);
    transferShares(w, id, ownerId, h.id, shares);
  };
  levels.forEach((companyIds, level) => {
    const [first] = companyIds;
    const name = nameFor(w, ownerId, level === levels.length - 1 || first === undefined ? undefined : companyOf(w, first).sectorId);
    const h = bornHolding(w, { name, ceoId: ownerId });
    issueShares(w, h.id, ownerId, SHARES);
    if (cash > 0) {
      transfer(w, ownerId, h.id, cash, 'investment');
      onMoneyIn(w, h.id, cash);
      onPurchase(w, ownerId, h.id, cash, 0);
    }
    if (line[0] !== undefined) bring(h, line[0]);
    companyIds.forEach((id) => bring(h, id));
    line.unshift(h.id);
  });
  w.day = today;
  if (line[0] !== undefined) syncBoard(w, companyOf(w, line[0]));
  return line;
}

const isGrown = ({ stage }: Company): boolean => stage === 'growth' || stage === 'mature' || stage === 'decline';

/** Whether the name of somebody, or of their family, is that of a real person: no holding is made up for them (R203). */
const isRealOwner = ({ identities, persons }: World, personId: Id): boolean =>
  identities !== undefined && (identities.personIds.includes(personId) || identities.familyIds.includes(persons[personId]!.familyId));

/** Whether somebody may have a holding made for them by the world: a grown person whom the game runs, of no family of the player's, and with no real name. */
function mayHaveOne(w: World, personId: Id): boolean {
  const person = w.persons[personId];
  return person !== undefined && person.deathDay === null && personId !== w.playerId && !isMinor(w, personId) && !(w.playerId !== null && isInHand(w, personId)) && !isRealOwner(w, personId);
}

/** Who has a large part of the economy in their own hands: more than half of a listed company, or of two that have grown; each with those they have so. None is of who has a real name, nor is one. Ascending. */
function owners(w: World): { ownerId: Id; companies: Company[] }[] {
  const byOwner = new Map<Id, Company[]>();
  for (const c of companiesById(w)) {
    if (!isGrown(c) || w.identities?.companies[c.id] !== undefined || isByIdea(w, c)) continue;
    const ownerId = controllerOf(c.shares, c.sharesOutstanding);
    if (ownerId === null || !mayHaveOne(w, ownerId)) continue;
    const theirs = byOwner.get(ownerId);
    if (theirs === undefined) byOwner.set(ownerId, [c]);
    else theirs.push(c);
  }
  return [...byOwner].filter(([, companies]) => companies.length > 1 || companies[0]!.listed).map(([ownerId, companies]) => ({ ownerId, companies })).sort((a, b) => a.ownerId - b.ownerId);
}

/** The families that have a holding already: one each. */
const familiesWithOne = (w: World): Set<Id> => new Set(topHoldings(w).flatMap(({ id }) => {
  const person = w.persons[voiceOf(w, id) ?? 0];
  return person === undefined ? [] : [person.familyId];
}));

/** How many more holdings the world may make, which is far more than it does at the size it is played: how many there are comes of how they are born and end. Those of the player's take nobody's place. */
const roomIn = (w: World): number => w.pack.params.holding.groups.most - w.holdingIds.filter((id) => w.playerId === null || voiceOf(w, id) !== w.playerId).length;

/** What somebody puts in a holding of theirs: some years of what it costs, but a small part of what they have; null if they have not enough to keep one. */
function putIn(w: World, ownerId: Id, companies: number): Cents | null {
  const { years, partOfCash } = w.pack.params.holding.groups;
  const cash = Math.min(Math.round(12 * years * holdingCostsM(w, companies)), Math.floor(partOfCash * balance(w, ownerId)));
  return cash >= leastCapital(w, companies) ? cash : null;
}

/** The companies of each sector, the largest number first. */
function bySector(companies: readonly Company[]): Company[][] {
  const found = new Map<string, Company[]>();
  for (const c of companies) found.set(c.sectorId, [...(found.get(c.sectorId) ?? []), c]);
  return [...found.values()].sort((a, b) => b.length - a.length || a[0]!.id - b[0]!.id);
}

/**
 * At the end of the making of a world, after its last draw: some of who has a large company, or several, has them through a holding, as if since long ago; a few with a second level for
 * the companies of one sector. Every company is in the hands it was in, with the same board.
 */
export function foundGroups(w: World): void {
  const { reach, groups } = w.pack.params.holding;
  if (reach !== 'world') return;
  const today = w.day;
  const families = familiesWithOne(w);
  for (const { ownerId, companies } of owners(w)) {
    const u = (n: number) => hash01(w.seed, GROUP_DRAW, AT_BIRTH, ownerId, n);
    const { familyId, birthDay } = w.persons[ownerId]!;
    if (u(0) >= groups.chance || families.has(familyId)) continue;
    const sectors = bySector(companies);
    const levels = u(1) < groups.second ? [sectors[0]!, sectors.slice(1).flat()] : [companies];
    const cash = putIn(w, ownerId, companies.length);
    if (cash === null || levels.length > roomIn(w) || levels.length * cash > balance(w, ownerId)) continue;
    // Since some day of the years in which they had all of them.
    const from = Math.min(today - 1, Math.max(birthDay + OWNER_AGE * 365, ...companies.map(({ foundedDay }) => foundedDay)));
    const line = layGroup(w, ownerId, levels.map((level) => level.map(({ id }) => id)), { cash, since: from + Math.floor(u(2) * (today - from)) });
    // They have paid what they had earned, as every year.
    for (const id of line) (companyOf(w, id) as HoldingCompany).holding.lastPaidOut = Math.max(companyOf(w, id).foundedDay, today - 1 - Math.floor(u(3) * 364));
    families.add(familyId);
  }
}

// ---- Each month, a twelfth of them

const isFree = (w: World, { id }: Company): boolean => !isRaising(w, id) && !isDecidingExit(w, id);

/** Whoever has come to have as much founds one, by the road of the player: with their own money, and paying for it. */
function foundNew(w: World, families: Set<Id>, isTurnOf: (id: Id) => boolean): void {
  const { found: chance, second } = w.pack.params.holding.groups;
  for (const { ownerId, companies } of owners(w)) {
    const u = (n: number) => hash01(w.seed, GROUP_DRAW, EACH_YEAR, w.day, ownerId, n);
    const { familyId } = w.persons[ownerId]!;
    if (!isTurnOf(ownerId) || u(FOR.found) >= chance || families.has(familyId)) continue;
    const capital = putIn(w, ownerId, companies.length);
    const free = companies.filter((c) => isFree(w, c));
    if (capital === null || free.length === 0 || roomIn(w) <= 0) continue;
    // Where there is a second level the companies of one sector go under it, and the rest beside it.
    const isDeep = u(FOR.second) < second && balance(w, ownerId) > 3 * capital;
    const [first, ...others] = isDeep ? bySector(free) : [];
    const sub = first === undefined ? null : foundOver(w, ownerId, nameFor(w, ownerId, first[0]!.sectorId), capital, first.map(({ id }) => id));
    const top = foundOver(w, ownerId, nameFor(w, ownerId), capital, sub === null ? free.map(({ id }) => id) : [...others.flat().map(({ id }) => id), sub]);
    if (sub !== null || top !== null) families.add(familyId);
  }
}

/** Has somebody found a holding over all that they have of those, by the road of the player; which it is, or null if it may not be. */
function foundOver(w: World, ownerId: Id, name: string, capital: Cents, companyIds: Id[]): Id | null {
  const born = carryOutReshape(w, ownerId, { c: 'foundHolding', name, capital, shares: companyIds.map((id) => [id, companyOf(w, id).shares[ownerId]!]), logo: null });
  return born.ok ? born.companyId ?? null : null;
}

/** Those who have the most of a company, as few as make more than half of it together; nobody if it takes more than may agree. */
function whoTogether(w: World, c: Company): { holderId: Id; shares: number }[] {
  const members: { holderId: Id; shares: number }[] = [];
  let together = 0;
  for (const one of holdersOf(w, c.id)) {
    if (one.holderId === PUBLIC) continue;
    if (2 * together > c.sharesOutstanding || members.length === MOST_IN_PACT) break;
    members.push(one);
    together += one.shares;
  }
  return 2 * together > c.sharesOutstanding ? members : [];
}

/**
 * Two or three who have the most of a large company, and more than half of it only together, put what they have in one holding, led by who has more: from then on the company is
 * theirs, as long as they agree. Two who have nearly as much go halves; otherwise the first founds it and the others bring theirs in, at the same measure.
 */
function makePacts(w: World, families: Set<Id>, isTurnOf: (id: Id) => boolean): void {
  const { pact } = w.pack.params.holding.groups;
  for (const c of companiesById(w)) {
    if (!isGrown(c) || !isTurnOf(c.id) || hash01(w.seed, GROUP_DRAW, EACH_YEAR, w.day, c.id, FOR.pact) >= pact) continue;
    if (w.identities?.companies[c.id] !== undefined || isByIdea(w, c) || controllerOf(c.shares, c.sharesOutstanding) !== null || !isFree(w, c)) continue;
    const members = whoTogether(w, c), [first, second] = members, ids = members.map(({ holderId }) => holderId);
    if (first === undefined || second === undefined || roomIn(w) <= 0 || !ids.every((id) => mayHaveOne(w, id) && !families.has(w.persons[id]!.familyId))) continue;
    const isOfTwo = members.length === 2 && first.shares <= NEARLY_AS_MUCH * second.shares;
    // What two put in is the same, and so what the one of them with less money can.
    const capital = Math.min(...(isOfTwo ? ids : [first.holderId]).map((id) => putIn(w, id, 1) ?? 0));
    if (capital === 0) continue;
    const holdingId = isOfTwo ? goHalves(w, [first.holderId, second.holderId], c, second.shares, capital) : joinFirst(w, c, members, capital);
    if (holdingId === null) continue;
    tellJoined(w, c, holdingId, ids);
    ids.forEach((id) => families.add(w.persons[id]!.familyId));
  }
}

/** Whoever leads that company, or has a part of it, and is the player is told that others have joined, if together they have come to have more than they do: who, how much, and what can be done is in the words. */
function tellJoined(w: World, c: Company, holdingId: Id, ids: readonly Id[]): void {
  const { playerId } = w;
  if (playerId === null) return;
  const mine = decidedBy(w, c, playerId);
  // What each has kept outside counts too: they decide together.
  const theirs = Object.keys(c.shares).map(Number).filter((id) => id === holdingId || ids.includes(voiceOf(w, id) ?? 0)).reduce((sum, id) => sum + c.shares[id]!, 0);
  if ((c.ceoId !== playerId && mine === 0 && moneyPart(w, playerId, c.id) === 0) || theirs <= mine) return;
  const names = ids.map((id) => `${w.persons[id]!.firstName} ${w.persons[id]!.lastName}`).join(', '), part = (shares: number) => Math.round((1000 * shares) / c.sharesOutstanding);
  addNews(w, { kind: 'othersJoined', companyId: c.id, personId: null, data: { names, holdingId, name: companyOf(w, holdingId).name, theirs: part(theirs), mine: part(mine), ...(c.ceoId === playerId && { leads: 1 }) } }, true);
}

/** The first founds a holding with what they have of the company, and the others bring in theirs; which it is, or null if it was not founded. */
function joinFirst(w: World, c: Company, members: { holderId: Id; shares: number }[], capital: Cents): Id | null {
  const firstId = members[0]!.holderId;
  const holdingId = foundOver(w, firstId, nameFor(w, firstId), capital, [c.id]);
  if (holdingId === null) return null;
  // All today, as they had agreed: with nobody else in it there is no vote to wait for.
  for (const { holderId, shares } of members.slice(1)) {
    const change = newContribution({ companyId: c.id, holdingId, shares, newShares: 0, fromId: holderId }), terms = termsToday(w, change);
    if (terms.ok) changeAtOnce(w, firstId, change, terms.newShares, 0);
  }
  return holdingId;
}

/** Two found one together, with as many shares of the company and as much money each, and have half of it each: what the one had more of stays theirs. */
function goHalves(w: World, both: [Id, Id], c: Company, shares: number, capital: Cents): Id | null {
  const [firstId] = both, { foundingCost } = w.pack.params.holding;
  if (both.some((id) => balance(w, id) < capital + foundingCost)) return null;
  leaveTalent(w, firstId);
  const h = bornHolding(w, { name: nameFor(w, firstId), ceoId: firstId });
  const worth = mulDiv(marketValue(w, c), shares, c.sharesOutstanding).quotient;
  transfer(w, firstId, WORLD, foundingCost, 'costs');
  for (const id of both) {
    transfer(w, id, h.id, capital, 'investment');
    onMoneyIn(w, h.id, capital);
    issueShares(w, h.id, id, SHARES / 2);
  }
  for (const id of both) {
    carryIn(w, id, h.id, c.id, shares, worth, 0);
    transferShares(w, c.id, id, h.id, shares);
  }
  syncBoard(w, h);
  addNews(w, { kind: 'holdingFounded', companyId: h.id, personId: null, data: { name: h.name } });
  return h.id;
}

/** What there is directly under a holding that works. */
const worksOf = (w: World, c: Company): Company[] => companiesOf(w, c.id).map((id) => companyOf(w, id)).filter((one) => !isHolding(one));

/** The holding that has all of that one; null if it is not of one alone. */
const parentOf = (w: World, c: Company): Company | null => {
  const [only, ...others] = holdersOf(w, c.id);
  return only !== undefined && others.length === 0 && isHoldingId(only.holderId) ? companyOf(w, only.holderId) : null;
};

/** One level more: the companies of one sector go under a holding of their own, or, where there is but one thing, all of it under one of the family. */
function deepen(w: World, headId: Id, c: Company): void {
  if (levelsUnder(w, c.id) >= MOST_LEVELS || roomIn(w) <= 0) return;
  const sectors = bySector(worksOf(w, c)), moved = sectors[0] ?? [];
  const capital = putIn(w, headId, Math.max(1, moved.length));
  if (capital === null) return;
  // With all it has moved there would be nothing beside what is moved: the new one goes above it.
  if (moved.length === 0 || companiesOf(w, c.id).length === moved.length) {
    if (parentOf(w, c) === null) foundOver(w, headId, nameFor(w, headId), capital, [c.id]);
    return;
  }
  const sub = foundOver(w, headId, nameFor(w, headId, moved[0]!.sectorId), capital, []);
  if (sub === null) return;
  const bring = (holdingId: Id, companyId: Id, giverId: Id, via?: Id) => {
    const shares = companyOf(w, companyId).shares[giverId]!;
    carryOutReshape(w, headId, { c: 'contribute', holdingId, companyId, shares, newShares: termsOf(w, holdingId, companyId, shares, giverId), ...(via !== undefined && { via }) });
  };
  bring(c.id, sub, headId);
  if ((companyOf(w, sub).shares[c.id] ?? 0) > 0) for (const { id } of moved) bring(sub, id, c.id, c.id);
}

/**
 * Who of the family of the head may be given a branch: the eldest of those who are of age and a generation younger. The world knows few relatives of anybody before they matter: with
 * none, one of the age to be a child of theirs is heard of now, as an heir is on the day of a death. Null if the head is too young for that.
 */
function heirTo(w: World, headId: Id): Id | null {
  const head = w.persons[headId]!;
  const [eldest] = w.families[head.familyId]!.memberIds
    .filter((id) => id !== headId && mayHaveOne(w, id) && yearsBetween(head.birthDay, w.persons[id]!.birthDay) >= A_GENERATION)
    .sort((a, b) => w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b);
  if (eldest !== undefined) return eldest;
  // Of a great family everybody is known: with no child there is nobody to give it to.
  if (isHouse(w, head.familyId) || yearsBetween(head.birthDay, w.day) < A_CHILD_AT + ADULT_AGE) return null;
  return createPerson(w, { familyId: head.familyId, birthDay: head.birthDay + Math.round(A_CHILD_AT * 365.25) }).id;
}

/** Hands a company of the group up to the head, who has all of it, and gives it to somebody of the next generation; whether it was. */
function giveBranch(w: World, headId: Id, c: Company, u: number): boolean {
  const works = worksOf(w, c).filter((one) => isFree(w, one));
  if (works.length === 0 || companiesOf(w, c.id).length < 2 || c.shares[headId] !== c.sharesOutstanding) return false;
  const heirId = heirTo(w, headId);
  if (heirId === null) return false;
  const given = works[Math.floor(u * works.length)]!, shares = given.shares[c.id]!;
  // Before anything moves: what they cannot pay the tax on they keep.
  if (!canGive(w, headId, heirId, given.id, shares) || !carryOutReshape(w, headId, { c: 'handUp', holdingId: c.id, companyId: given.id, shares }).ok) return false;
  giveOn(w, headId, heirId, given.id, shares);
  return true;
}

/** Puts a company up for sale, one that others can spare: a branch in trouble before any other. */
function sellBranch(w: World, headId: Id, c: Company, u: number): void {
  // Of one of which they have less than two thirds the others would have to agree, and nobody asks them for that.
  const theirs = worksOf(w, c).filter((one) => 3 * decidedBy(w, one, headId) >= 2 * one.sharesOutstanding && !one.listed && one.seekingSaleUntil === null && proposalBlock(w, one.id, headId, 'seekSale') === null);
  // Not the last: a holding is to have something.
  if (companiesOf(w, c.id).length < 2 || theirs.length === 0) return;
  const inTrouble = theirs.filter(({ stage, distressMonths }) => stage === 'decline' || distressMonths > 0);
  const from = inTrouble.length > 0 ? inTrouble : theirs;
  openProposal(w, from[Math.floor(u * from.length)]!.id, headId, 'seekSale');
}

/** Of a holding of two halves the one who does not lead it asks to do so: the other says no, and from then on nobody decides (partners.ts), until one buys, or they divide it. */
function quarrel(w: World, c: Company): boolean {
  const [one, other, ...more] = holdersOf(w, c.id);
  if (one === undefined || other === undefined || more.length > 0 || one.shares !== other.shares) return false;
  const askerId = one.holderId === c.ceoId ? other.holderId : one.holderId;
  if (![one.holderId, other.holderId].includes(c.ceoId) || !mayHaveOne(w, askerId) || proposalBlock(w, c.id, askerId, 'replaceCeo') !== null) return false;
  openProposal(w, c.id, askerId, 'replaceCeo', { successorId: askerId });
  return true;
}

/** What who decides for a holding does with it this year, if anything: one thing alone. */
function live(w: World, c: HoldingCompany, headId: Id): void {
  const { groups } = w.pack.params.holding;
  const u = (n: number) => hash01(w.seed, GROUP_DRAW, EACH_YEAR, w.day, c.id, n);
  if (companiesOf(w, c.id).length === 0) {
    carryOutReshape(w, headId, { c: 'dissolveHolding', holdingId: c.id });
    return;
  }
  if (!isFree(w, c) || isClosing(w, c.id)) return;
  if (u(FOR.quarrel) < groups.quarrel && quarrel(w, c)) return;
  // Each has its own again; whoever is in it with others asks them first.
  if (!c.listed && parentOf(w, c) === null && u(FOR.end) < groups.end && carryOutReshape(w, headId, { c: 'dissolveHolding', holdingId: c.id }).ok) return;
  if (isAllTheirs(w, headId, c.id)) {
    const parent = parentOf(w, c);
    // One person with two groups, as who has inherited one, or with a level that is of no more use, makes them one.
    const into = parent ?? topHoldings(w).find(({ id }) => id < c.id && voiceOf(w, id) === headId && isAllTheirs(w, headId, id)) ?? null;
    if (into !== null && u(FOR.fold) < groups.fold && carryOutReshape(w, headId, { c: 'mergeHoldings', fromId: c.id, intoId: into.id }).ok) return;
    if (u(FOR.split) < groups.split) {
      deepen(w, headId, c);
      return;
    }
    if (u(FOR.gift) < groups.gift && giveBranch(w, headId, c, u(FOR.which))) return;
  } else if ((c.shares[headId] ?? 0) > 0 && levelsUnder(w, c.id) < MOST_LEVELS && roomIn(w) > 0 && u(FOR.split) < groups.split) {
    // Of one that they have with others somebody puts their own part under a holding of their family.
    const capital = putIn(w, headId, 1);
    if (capital !== null) foundOver(w, headId, nameFor(w, headId), capital, [c.id]);
    return;
  }
  // The market has room for few of them: each that is there makes the next less likely.
  const appetite = () => groups.list / (1 + holdingsById(w).filter(({ listed }) => listed).length) ** 2;
  if (w.macro.sentiment > 0 && !c.listed && u(FOR.list) < groups.list && u(FOR.list) < appetite() && mayList(w, c) === null) {
    openMotion(w, c.id, 'ipo', null);
    return;
  }
  if (u(FOR.branch) < groups.branch) sellBranch(w, headId, c, u(FOR.which));
}

/** The month of the year in which that owner, company or holding has its turn: another one each year, for what may be done depends on the days of the quarter. */
const hasTurn = (w: World) => {
  const { y, m } = ymd(w.day);
  return (id: Id) => (id + y) % 12 === m - 1;
};

/**
 * Each month, for a twelfth of them, so that no day of the year has all the work: some of who has come to have several large companies puts them in a holding; and those there are
 * grow a level or lose one, sell, pass on or list what they have, quarrel, and end. The chances are those of a year.
 */
export function stepGroupsMonth(w: World, isTurnOf: (id: Id) => boolean = hasTurn(w)): void {
  // Not in the years before a game begins, when nobody knows yet who has a real name.
  if (w.pack.params.holding.reach !== 'world' || w.day <= w.startDay) return;
  for (const c of holdingsById(w)) {
    if (w.companies[c.id] !== c || !isTurnOf(c.id)) continue;
    const headId = voiceOf(w, c.id);
    // Nobody acts for the player or for theirs, nor where who decides is no person.
    if (headId !== null && mayHaveOne(w, headId)) live(w, c, headId);
  }
  const families = familiesWithOne(w);
  foundNew(w, families, isTurnOf);
  makePacts(w, families, isTurnOf);
}
