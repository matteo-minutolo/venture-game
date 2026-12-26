/** The groups of the world, in games begun with them (`holding.reach` is `world`): none of what they do may be found in a game begun before. Nothing here draws from the generator of the world. */
import { decidedBy, voiceOf } from './blocs';
import { controllerOf, syncBoard } from './board';
import { carryIn, onMoneyIn, onPurchase } from './books';
import { companiesOf, holdersOf, issueShares, transferShares } from './captable';
import { nameProblem } from './founding';
import { isClosing, isDecidingExit, openMotion } from './governance';
import { holdingCostsM, holdingsById, isHolding, levelsUnder, topHoldings } from './holdings';
import { isByIdea } from './ideaWorth';
import { isInHand, isMinor } from './kin';
import { GROUP_DRAW } from './kinIds';
import { balance, transfer } from './ledger';
import { bornHolding } from './lifecycle';
import { mayList } from './partners';
import { openProposal, proposalBlock } from './proposals';
import { carryOutReshape, isAllTheirs, leastCapital, changeAtOnce, newContribution, termsOf, termsToday } from './reshape';
import { hash01 } from './rng';
import { isRaising } from './rounds';
import { sectorById } from './datapack';
import { PUBLIC } from './types';
import type { Cents, Company, Holding, Id, World } from './types';
import { companiesById, companyOf, mulDiv } from './util';
import { marketValue } from './valuation';

type HoldingCompany = Company & { holding: Holding };

/** Of each holding of the world, all of which are the owner's. */
const SHARES = 1_000_000;
/** The most levels that the world makes by itself: five are for the player. */
const MOST_LEVELS = 3;
/** The most who put what they have of one company in one holding. */
const MOST_IN_PACT = 3;
/** The age by which somebody had come to have a group. */
const OWNER_AGE = 30;

/** Among the draws of groups, those made here; 1 to 6 are taken (board.ts, team.ts, mna.ts, partners.ts, bids.ts). */
const AT_BIRTH = 7, EACH_YEAR = 8;
/** What each of the draws of a year is for. */
const FOR = { found: 0, branch: 1, list: 2, reshape: 3, pact: 4, which: 5, second: 6 } as const;

/** A name that is nobody's for the next holding of that person: that of their family, with that of a sector if it is for the companies of one. */
function nameFor(w: World, ownerId: Id, sectorId?: string): string {
  const { lastName } = w.persons[ownerId]!;
  // The first word tells: «Moda» of «Moda e lusso».
  const sector = sectorId === undefined ? null : sectorById(w.pack, sectorId).name.split(' ')[0]!;
  const names = sector === null ? [`${lastName} Holding`, `Gruppo ${lastName}`] : [`${lastName} ${sector}`, `${lastName} ${sector} Holding`];
  const free = names.find((name) => nameProblem(w, name) === null);
  if (free !== undefined) return free;
  let n = 2;
  while (nameProblem(w, `${names[0]!} ${n}`) !== null) n++;
  return `${names[0]!} ${n}`;
}

/**
 * Puts what somebody has of those companies under holdings of theirs, one over the other: nothing is sold and nobody pays, the shares and what they had cost go along (`carryIn`),
 * and no new share of the holding is made for them, for all of it is the owner's. `levels`: the companies of each, those of the lowest first. `cash`: what the owner puts in each to
 * keep it. The holdings, the highest first.
 */
export function layGroup(w: World, ownerId: Id, levels: readonly (readonly Id[])[], { cash }: { cash: Cents }): Id[] {
  const line: Id[] = [];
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

/** How many more holdings the world may make: those of the player's take nobody's place. */
const roomIn = (w: World): number => Math.ceil(w.pack.params.holding.groups.most * w.scale) - w.holdingIds.filter((id) => w.playerId === null || voiceOf(w, id) !== w.playerId).length;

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
    w.day = from + Math.floor(u(2) * (today - from));
    const line = layGroup(w, ownerId, levels.map((level) => level.map(({ id }) => id)), { cash });
    w.day = today;
    // They have paid what they had earned, as every year.
    for (const id of line) (companyOf(w, id) as HoldingCompany).holding.lastPaidOut = Math.max(companyOf(w, id).foundedDay, today - 1 - Math.floor(u(3) * 364));
    families.add(familyId);
  }
}

// ---- Each year

/** Whoever has come to have as much founds one, by the road of the player: with their own money, and paying for it. */
function foundNew(w: World): void {
  const families = familiesWithOne(w);
  for (const { ownerId, companies } of owners(w)) {
    const { familyId } = w.persons[ownerId]!;
    if (roomIn(w) <= 0) return;
    if (hash01(w.seed, GROUP_DRAW, EACH_YEAR, w.day, ownerId, FOR.found) >= w.pack.params.holding.groups.found || families.has(familyId)) continue;
    const capital = putIn(w, ownerId, companies.length);
    if (capital === null) continue;
    const free = companies.filter(({ id }) => !isRaising(w, id) && !isDecidingExit(w, id));
    if (free.length === 0) continue;
    /** One over those, and says which it is; null if it cannot be. */
    const found = (name: string, ids: Id[]): Id | null => {
      const born = carryOutReshape(w, ownerId, { c: 'foundHolding', name, capital, shares: ids.map((id) => [id, companyOf(w, id).shares[ownerId]!]), logo: null });
      return born.ok ? born.companyId ?? null : null;
    };
    const isDeep = hash01(w.seed, GROUP_DRAW, EACH_YEAR, w.day, ownerId, FOR.second) < w.pack.params.holding.groups.second && roomIn(w) > 1 && balance(w, ownerId) > 3 * capital;
    // Where there is a second level the companies of one sector go under it, and the rest beside it.
    const [first, ...others] = isDeep ? bySector(free) : [];
    const sub = first === undefined ? null : found(nameFor(w, ownerId, first[0]!.sectorId), first.map(({ id }) => id));
    const top = found(nameFor(w, ownerId), sub === null ? free.map(({ id }) => id) : [...others.flat().map(({ id }) => id), sub]);
    if (sub !== null || top !== null) families.add(familyId);
  }
}

/**
 * Two or three who have the most of a large company, and more than half of it only together, put what they have in one holding, led by who has more: from then on the company is
 * theirs, as long as they agree. The first founds it by the road of the player, and the others bring theirs in at the same measure.
 */
function makePacts(w: World): void {
  const families = familiesWithOne(w);
  for (const c of companiesById(w)) {
    if (hash01(w.seed, GROUP_DRAW, EACH_YEAR, w.day, c.id, FOR.pact) >= w.pack.params.holding.groups.pact || !isGrown(c) || w.identities?.companies[c.id] !== undefined || isByIdea(w, c)) continue;
    if (controllerOf(c.shares, c.sharesOutstanding) !== null || isRaising(w, c.id) || isDecidingExit(w, c.id)) continue;
    const largest = holdersOf(w, c.id).filter(({ holderId }) => holderId !== PUBLIC).slice(0, MOST_IN_PACT);
    let together = 0;
    const members = largest.filter(({ shares }) => {
      const isNeeded = 2 * together <= c.sharesOutstanding;
      if (isNeeded) together += shares;
      return isNeeded;
    });
    const [first] = members, ids = members.map(({ holderId }) => holderId);
    if (first === undefined || 2 * together <= c.sharesOutstanding || roomIn(w) <= 0 || !ids.every((id) => mayHaveOne(w, id) && !families.has(w.persons[id]!.familyId))) continue;
    const capital = putIn(w, first.holderId, 1);
    if (capital === null) continue;
    const born = carryOutReshape(w, first.holderId, { c: 'foundHolding', name: nameFor(w, first.holderId), capital, shares: [[c.id, first.shares]], logo: null });
    if (!born.ok || born.companyId === undefined) continue;
    // All today, as they had agreed: with nobody else in it there is no vote to wait for.
    for (const { holderId, shares } of members.slice(1)) {
      const change = newContribution({ companyId: c.id, holdingId: born.companyId, shares, newShares: 0, fromId: holderId }), terms = termsToday(w, change);
      if (terms.ok) changeAtOnce(w, first.holderId, change, terms.newShares, 0);
    }
    ids.forEach((id) => families.add(w.persons[id]!.familyId));
  }
}

/** What there is directly under a holding that works. */
const worksOf = (w: World, c: Company): Company[] => companiesOf(w, c.id).map((id) => companyOf(w, id)).filter((one) => !isHolding(one));

/** Puts the companies of one sector, where there are others too, under a holding of their own; whether it was begun. */
function splitBySector(w: World, headId: Id, top: Company): boolean {
  if (levelsUnder(w, top.id) >= MOST_LEVELS || !isAllTheirs(w, headId, top.id) || roomIn(w) <= 0) return false;
  const sectors = bySector(worksOf(w, top)), moved = sectors[0] ?? [];
  if (sectors.length < 2 || moved.length < 2) return false;
  const capital = putIn(w, headId, moved.length);
  if (capital === null) return false;
  const born = carryOutReshape(w, headId, { c: 'foundHolding', name: nameFor(w, headId, moved[0]!.sectorId), capital, shares: [], logo: null });
  if (!born.ok || born.companyId === undefined) return false;
  const sub = born.companyId;
  const bring = (holdingId: Id, companyId: Id, giverId: Id, via?: Id) => {
    const shares = companyOf(w, companyId).shares[giverId]!;
    carryOutReshape(w, headId, { c: 'contribute', holdingId, companyId, shares, newShares: termsOf(w, holdingId, companyId, shares), ...(via !== undefined && { via }) });
  };
  bring(top.id, sub, headId);
  if ((companyOf(w, sub).shares[top.id] ?? 0) > 0) for (const { id } of moved) bring(sub, id, top.id, top.id);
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

/** What who decides for a holding does with it this year, if anything: one thing alone. */
function live(w: World, c: HoldingCompany, headId: Id): void {
  const { groups } = w.pack.params.holding;
  const u = (n: number) => hash01(w.seed, GROUP_DRAW, EACH_YEAR, w.day, c.id, n);
  if (companiesOf(w, c.id).length === 0) {
    carryOutReshape(w, headId, { c: 'dissolveHolding', holdingId: c.id });
    return;
  }
  const isBusy = isDecidingExit(w, c.id) || isClosing(w, c.id) || isRaising(w, c.id);
  if (isBusy) return;
  if (u(FOR.reshape) < groups.reshape) {
    // One person with two of them, as who has inherited one, has no use for both.
    const other = topHoldings(w).find(({ id }) => id > c.id && voiceOf(w, id) === headId && isAllTheirs(w, headId, id) && isAllTheirs(w, headId, c.id));
    if (other !== undefined && carryOutReshape(w, headId, { c: 'mergeHoldings', fromId: other.id, intoId: c.id }).ok) return;
    if (splitBySector(w, headId, c)) return;
  }
  if (w.macro.sentiment > 0 && !c.listed && u(FOR.list) < groups.list && mayList(w, c) === null) {
    openMotion(w, c.id, 'ipo', null);
    return;
  }
  if (u(FOR.branch) < groups.branch) sellBranch(w, headId, c, u(FOR.which));
}

/** Each year: some of who has come to have several large companies puts them in a holding; and those there are change, sell or go to the market, or are closed if nothing is left under them. */
export function stepGroupsYear(w: World): void {
  // Not in the years before a game begins, when nobody knows yet who has a real name.
  if (w.pack.params.holding.reach !== 'world' || w.day <= w.startDay) return;
  for (const c of holdingsById(w)) {
    if (w.companies[c.id] !== c) continue;
    const headId = voiceOf(w, c.id);
    // Nobody acts for the player or for theirs, nor where who decides is no person.
    if (headId !== null && mayHaveOne(w, headId)) live(w, c, headId);
  }
  foundNew(w);
  makePacts(w);
}
