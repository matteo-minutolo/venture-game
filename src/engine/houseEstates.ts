/**
 * What the great families of the world leave, and what becomes of it among those who have it: the wills of some of their heads, heirs who agree to vote as one so as not to lose what they decide for, and those who
 * fall out and part, each with a company if there is one for each. How it is divided and taxed is for estate.ts, as for anybody. All by `hash01` (`HOUSE_DRAW`); nothing of it is of who has a real name (R203),
 * nor of who has to do with who is played; and nobody can tell that there is a will, or what it says.
 */
import { blocOf, byHand, voiceOf } from './blocs';
import { controllerOf } from './board';
import { yearsBetween, ymd } from './calendar';
import { companiesOf, holdersOf } from './captable';
import { holdingsById, isHolding } from './holdings';
import { livesByThemself } from './houseLives';
import { bornHouseOf, carriesOn, houseOf } from './houses';
import { tieBetween } from './houseTies';
import { isRealCompany } from './identities';
import { isMinor, kinOf, relationOf, spouseOf } from './kin';
import { HOUSE_DRAW } from './kinIds';
import { abilityStars } from './knowledge';
import { WHOLE } from './legacy';
import { agreeOn, endPact, pactOf } from './pacts';
import { bumpPrestige } from './prestige';
import { changeAtOnce, termsToday } from './reshape';
import { hash01 } from './rng';
import { leverOf } from './traits';
import { RESHAPES, WORLD } from './types';
import type { Bequest, Company, EstatePart, Id, Reshape, Will, World } from './types';
import { companyOf } from './util';

/** Which draw of somebody, or of a family, is which: apart from those of a year (houseLives.ts), which say the year. */
const WRITES = 30, TO_ONE = 31, AGREE = 32, FALL_OUT = 33;
/** Nobody younger thinks of what they will leave. */
const WILL_FROM = 50;
/** How much more, or less, somebody is of the kind to write one, or to leave all to one, by what they are like. */
const BY_CHARACTER = 0.25;

// ---- Wills

/** The more so the more somebody is like that; about `usual` of all of them, for there are as many one way as the other. */
const isTheirWay = (w: World, id: Id, usual: number, lean: number, which: number): boolean => hash01(w.seed, id, HOUSE_DRAW, which) < usual + BY_CHARACTER * Math.sign(lean);

const alive = (w: World, ids: readonly Id[]): Id[] => ids.filter((id) => w.persons[id]?.deathDay === null);

/** The same part each, in thousandths, and to the first what does not divide. */
function equalParts(ids: readonly Id[]): Bequest[] {
  const each = Math.floor(WHOLE / ids.length);
  return ids.map((id, i) => [id, each + (i === 0 ? WHOLE - each * ids.length : 0)]);
}

/**
 * The will they would have today; null for none. The patient write one, and those who hold to others let it be divided by the rule, naming only who is to decide after them: their eldest child of age. The others
 * leave every share to one, whom everybody thinks the best at leading, and the money to the rest.
 */
function willFor(w: World, headId: Id): Omit<Will, 'day'> | null {
  if (!livesByThemself(w, headId) || yearsBetween(w.persons[headId]!.birthDay, w.day) < WILL_FROM) return null;
  if (!isTheirWay(w, headId, w.pack.params.houses.ways.wills, leverOf(w, headId, 'patience', null), WRITES)) return null;
  const { familyId } = w.persons[headId]!, children = alive(w, kinOf(w, headId).children);
  const own = children.filter((id) => bornHouseOf(w, id) === familyId && !isMinor(w, id) && carriesOn(w, familyId, id)).sort((a, b) => w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b);
  const [eldest] = own;
  if (eldest === undefined) return null;
  if (!isTheirWay(w, headId, 0.5, -leverOf(w, headId, 'loyalty', null), TO_ONE)) return { heirId: eldest, shares: {}, cash: [], rest: [] };
  const starsOf = (id: Id) => { const { low, high } = abilityStars(w, WORLD, id, 'lead'); return low + high; };
  const best = own.reduce((most, id) => (starsOf(id) > starsOf(most) ? id : most));
  const spouseId = spouseOf(w, headId), others = [...(spouseId === null ? [] : alive(w, [spouseId])), ...children].filter((id) => id !== best);
  return { heirId: best, shares: {}, cash: others.length === 0 ? [] : equalParts(others), rest: [[best, WHOLE]] };
}

/** It is looked at again each year, and written anew only if it would say something else. */
function writeWill(w: World, headId: Id): void {
  const will = willFor(w, headId);
  if (will === null) {
    delete w.wills[headId];
    return;
  }
  const { day = w.day, ...before } = w.wills[headId] ?? {};
  w.wills[headId] = { day: JSON.stringify(before) === JSON.stringify(will) ? day : w.day, ...will };
}

// ---- What heirs do with it together

/** Whether one of those holds against another how something was left. */
const areAtOdds = (w: World, ids: readonly Id[]): boolean => ids.some((id) => (w.bonds[id] ?? []).some(({ to, notes }) => ids.includes(to) && notes.some(([kind]) => kind === 'slighted')));
/** Whether two of those are of two families at feud. */
function areAtFeud(w: World, ids: readonly Id[]): boolean {
  const families = [...new Set(ids.flatMap((id) => bornHouseOf(w, id) ?? []))];
  return families.some((a, i) => families.slice(i + 1).some((b) => tieBetween(w, a, b)?.kind === 'feud'));
}

/**
 * Somebody of a great family has died, and what they had is divided: where the heirs would lose what the family decides for, for none of them has more than half of it, they agree to vote as one, or they do not:
 * once for all of it. Nobody who is not of age does, nor where one holds it against another, nor in a company with a real name. Who leads is who decides for the family, or else who has the most.
 */
export function agreeAmongHeirs(w: World, deadId: Id, parts: readonly EstatePart[]): void {
  const familyId = houseOf(w, deadId) ?? w.persons[deadId]!.familyId, house = w.houses[familyId];
  if (house === undefined || familyId === w.dynasty?.familyId || w.pack.params.houses.reach !== 'world') return;
  const heirs = parts.map(({ personId }) => personId).filter((id) => livesByThemself(w, id));
  if (heirs.length < 2 || hash01(w.seed, deadId, HOUSE_DRAW, AGREE) >= w.pack.params.houses.ways.pacts || areAtOdds(w, heirs) || areAtFeud(w, heirs)) return;
  const divided = [...new Set(parts.flatMap(({ shares }) => shares.map(([companyId]) => companyId)))].sort((a, b) => a - b);
  for (const companyId of divided) {
    const c = w.companies[companyId];
    if (c === undefined || isRealCompany(w, companyId) || controllerOf(blocOf(w, c), c.sharesOutstanding) !== null) continue;
    const by = byHand(w, c), members = heirs.filter((id) => (c.shares[id] ?? 0) > 0 && pactOf(w, c, id) === null);
    if (members.length < 2 || 2 * members.reduce((sum, id) => sum + (by[id] ?? 0), 0) <= c.sharesOutstanding) continue;
    agreeOn(w, c, members.includes(house.headId) ? house.headId : members.reduce((most, id) => (by[id]! > by[most]! ? id : most)), members);
  }
}

/**
 * The holdings that somebody of the family has together with relatives, and with nobody else: who was married to one of them is as good as any, also once they are of the family no more. Those with who is nothing to
 * them are for partners.ts, and for who made them (groups.ts).
 */
const sharedBy = (w: World, familyId: Id): Company[] => holdingsById(w).filter((c) => {
  const holders = holdersOf(w, c.id).map(({ holderId }) => holderId);
  if (holders.length < 2 || !holders.every((id) => livesByThemself(w, id))) return false;
  const own = holders.find((id) => bornHouseOf(w, id) === familyId);
  return own !== undefined && holders.every((id) => id === own || relationOf(w, own, id) !== null);
});

/**
 * One of those who have a holding together goes with a company of it, for all their shares, at the measure of everybody (`branch`, reshape.ts): that of which they come to have more than half, if there is one, for
 * else neither would decide for anything. Whoever leads the holding stays; of the others the one with the most goes. Whether anybody did: not on the days on which who deals may not trade, nor without the cash
 * for what no share makes up.
 */
function part(w: World, h: Company): boolean {
  const lead = voiceOf(w, h.id) ?? h.ceoId, [leaver] = holdersOf(w, h.id).filter(({ holderId }) => holderId !== lead);
  // Of one that has a single company one of the two would be left with nothing.
  if (leaver === undefined || companiesOf(w, h.id).length < 2) return false;
  const { holderId, shares } = leaver;
  const ways = companiesOf(w, h.id).flatMap((companyId) => {
    const change: Reshape = { what: RESHAPES.indexOf('branch'), companyId, otherId: holderId, fromId: h.id, shares, newShares: 0 }, terms = termsToday(w, change);
    if (!terms.ok) return [];
    const c = companyOf(w, companyId);
    return [{ change, terms, decides: 2 * ((c.shares[holderId] ?? 0) + terms.newShares) > c.sharesOutstanding }];
  });
  const way = ways.filter(({ decides }) => decides).sort((a, b) => (a.terms.cash ?? 0) - (b.terms.cash ?? 0) || a.change.companyId - b.change.companyId)[0];
  if (way === undefined) return false;
  changeAtOnce(w, holderId, way.change, way.terms.newShares, way.terms.cash ?? 0);
  return true;
}

/**
 * Now and then those who have something together fall out, and always where their families are at feud or nobody decides any more for a holding of theirs: they part with a company each, if they can, and vote
 * each for themself. It does their name no good.
 */
function fallOut(w: World, familyId: Id): void {
  const pacts = Object.values(w.pacts).filter(({ memberIds }) => memberIds.every((id) => livesByThemself(w, id)) && memberIds.some((id) => bornHouseOf(w, id) === familyId));
  const shared = sharedBy(w, familyId);
  if (pacts.length === 0 && shared.length === 0) return;
  const { houses: { ways: { quarrelY }, prestige: { quarrel } } } = w.pack.params;
  const isTheYear = hash01(w.seed, familyId, HOUSE_DRAW, ymd(w.day).y, FALL_OUT) < quarrelY;
  let have = false;
  for (const h of shared) if ((isTheYear || h.holding!.blockedSince !== null || areAtFeud(w, holdersOf(w, h.id).map(({ holderId }) => holderId))) && part(w, h)) have = true;
  for (const pact of pacts) {
    if (w.pacts[pact.id] !== pact || !(isTheYear || areAtFeud(w, pact.memberIds))) continue;
    // Those on a holding that they could not part today stay: a pact ended there would only leave it with nobody who decides.
    if (isHolding(companyOf(w, pact.companyId)) && !areAtFeud(w, pact.memberIds)) continue;
    endPact(w, pact);
    have = true;
  }
  if (have) bumpPrestige(w, familyId, -quarrel);
}

// ---- As the years go by

/** What that family does in a year about what it has, and will leave. */
export function stepHouseEstatesOf(w: World, familyId: Id): void {
  const house = w.houses[familyId];
  if (house === undefined || familyId === w.dynasty?.familyId) return;
  fallOut(w, familyId);
  writeWill(w, house.headId);
}

/** Each first of the month, for the families whose month it is, the same in which they live their year (`stepHousesMonth`): no day has all the work. */
export function stepHouseEstatesMonth(w: World): void {
  if (w.pack.params.houses.reach !== 'world') return;
  const { m } = ymd(w.day);
  for (const familyId of Object.keys(w.houses).map(Number)) if (familyId % 12 === m - 1) stepHouseEstatesOf(w, familyId);
}
