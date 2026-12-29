/**
 * Alliances and feuds between great families: how each begins, what keeps it alive, how it ends, whom one may meet by one, and the only thing that comes of it, how inclined one is towards the other
 * (`houseLean`), read by bonds.ts inside what everybody asks already. No action is there because of a tie: it tips what would have been decided anyway, and never against a clear interest.
 *
 * Whatever sets two of them against each other, or joins them, says so here by one line where it happens: a wedding and its end (household.ts), a company taken (mna.ts), somebody sent away (team.ts), an estate
 * (estate.ts), a market (houseMarkets.ts, asked here once a year). Between two of the world years as partners do it too, by `hash01` alone.
 */
import { blocOf, companiesDecidedBy, decidedBy, voiceOf, waysOf } from './blocs';
import { seenOpinion } from './bonds';
import { controllerOf } from './board';
import { addMonths, yearsBetween, ymd } from './calendar';
import { tellHouse } from './greatHouses';
import type { MarketTold } from './greatHouses';
import { isHolding } from './holdings';
import { fightsLost } from './houseMarkets';
import type { Fight } from './houseMarkets';
import { bornHouseOf, houseOf, isHouse, membersOf, playedHouse } from './houses';
import { isMinor, kinOf } from './kin';
import { HOUSE_DRAW } from './kinIds';
import { estimate, middle, publicNetWorth } from './knowledge';
import { balance, transfer } from './ledger';
import { bumpPrestige } from './prestige';
import { hash01 } from './rng';
import { characterPull } from './traits';
import { hasDirectors, seatOf } from './roles';
import { PUBLIC, WORLD } from './types';
import type { Cents, CommandResult, Company, Day, ErrorCode, Estimate, HouseCommand, HouseMarket, HouseReason, HouseTie, Id, Motion, World } from './types';
import { companyOf } from './util';

const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

export function tieBetween(w: World, one: Id, other: Id): HouseTie | null {
  const [a, b] = one < other ? [one, other] : [other, one];
  return w.houseTies.find((tie) => tie.a === a && tie.b === b) ?? null;
}

/** Those of a family, with the other of each. */
export const tiesWith = (w: World, familyId: Id): { withId: Id; tie: HouseTie }[] =>
  w.houseTies.flatMap((tie) => (tie.a === familyId ? [{ withId: tie.b, tie }] : tie.b === familyId ? [{ withId: tie.a, tie }] : []));

/**
 * What there is between their families adds to how inclined the first is towards the second: `HouseParams.ties.lean`, below zero for a feud; nothing if there is nothing, or if they are of the same. `thinks`: what
 * the first thinks of the second, where somebody keeps it: who thinks enough the other way has a mind of their own.
 */
export function houseLean(w: World, from: Id, to: Id, thinks = 0): number {
  // Of almost every world and almost everybody: asked many times a day.
  if (w.houseTies.length === 0) return 0;
  const one = houseOf(w, from), other = one === null ? null : houseOf(w, to);
  if (one === null || other === null || one === other) return 0;
  const tie = tieBetween(w, one, other);
  if (tie === null) return 0;
  const { lean, ownMind } = w.pack.params.houses.ties, way = tie.kind === 'alliance' ? 1 : -1;
  return thinks * way <= -ownMind ? 0 : way * lean;
}

// ---- One begins, and ends

/**
 * If the family has as many of that kind as it may, for another with that one, the oldest of them; null if there is room. That of who is played has room for more than the others (`HouseParams.ties.mostOurs`); and a tie
 * with it is counted by it alone: whoever is asked by who is played does not refuse for those they have with others, nor lets go of one (R261).
 */
function oldestIfFull(w: World, familyId: Id, withId: Id, kind: HouseTie['kind']): HouseTie | null {
  const { most, mostOurs } = w.pack.params.houses.ties, mine = playedHouse(w), isMine = familyId === mine;
  if (withId === mine && mine !== null) return null;
  const all = tiesWith(w, familyId).filter((one) => one.tie.kind === kind && (isMine || one.withId !== mine)).map(({ tie }) => tie);
  return all.length < (isMine ? mostOurs : most) ? null : all.sort((x, y) => x.since - y.since || x.a - y.a || x.b - y.b)[0]!;
}

/**
 * From today the two are allies, or at feud: in place of what there was between them, if it was something else. If they were allies already, for as long again; if they were at feud, it is a new offence, and all
 * begins again with that. Nothing between who is no great family. Of who has as many feuds as there may be the oldest is over; of who has as many alliances, there is no other, and only what was there is over.
 */
export function makeTie(w: World, one: Id, other: Id, kind: HouseTie['kind'], why: HouseReason, personIds: readonly Id[] = [], market?: HouseMarket): boolean {
  if (one === other || !isHouse(w, one) || !isHouse(w, other)) return false;
  const { allianceYears, feudYears } = w.pack.params.houses.ties, until = addMonths(w.day, 12 * (kind === 'alliance' ? allianceYears : feudYears));
  const before = tieBetween(w, one, other);
  if (before?.kind === kind && kind === 'alliance') {
    before.until = Math.max(before.until, until);
    delete before.worn;
    delete before.market;
    return true;
  }
  if (before?.kind !== kind && kind === 'alliance' && (oldestIfFull(w, one, other, kind) !== null || oldestIfFull(w, other, one, kind) !== null)) {
    // What there was is over all the same: nobody is at feud with their in-laws.
    if (before !== null) endTie(w, before, 'peace');
    return false;
  }
  if (before?.kind !== kind) {
    for (const [familyId, withId] of [[one, other], [other, one]] as const) {
      const oldest = oldestIfFull(w, familyId, withId, kind);
      if (oldest !== null) endTie(w, oldest, 'gone');
    }
  }
  const [a, b] = one < other ? [one, other] : [other, one];
  w.houseTies = [...w.houseTies.filter((tie) => tie !== before), { a, b, kind, since: w.day, until, why, personIds: [...personIds], ...(market !== undefined && { market }) }].sort((x, y) => x.a - y.a || x.b - y.b);
  tellHouse(w, kind === 'alliance' ? 'allianceMade' : 'feudBegun', a, { why, ...(before?.kind === 'feud' && { again: 1 as const }), ...(market !== undefined && marketTold(w, market)) }, { withId: b });
  return true;
}

/** What is told of a market two of them have fought for: with the names of the companies, for they may be forgotten. */
const marketTold = (w: World, { sectorId, companyId, lostId, isFirst }: HouseMarket): MarketTold =>
  ({ sectorId, takerId: companyId, taker: companyOf(w, companyId).name, loserId: lostId, loser: companyOf(w, lostId).name, ...(isFirst && { first: 1 as const }) });

/** There is nothing between the two any more. */
export function endTie(w: World, tie: HouseTie, how: 'time' | 'peace' | 'gone'): void {
  if (!w.houseTies.includes(tie)) return;
  w.houseTies = w.houseTies.filter((one) => one !== tie);
  tellHouse(w, 'houseTieOver', tie.a, { tie: tie.kind, how }, { withId: tie.b });
}

export function endTiesOf(w: World, familyId: Id): void {
  for (const { tie } of tiesWith(w, familyId)) endTie(w, tie, 'gone');
}

// ---- What sets them against each other, and what joins them

/** Two of two of them have married: their families are allies from today, whatever there was between them. */
export function joinByWedding(w: World, one: Id, other: Id): void {
  const [a, b] = [bornHouseOf(w, one), bornHouseOf(w, other)];
  if (a !== null && b !== null) makeTie(w, a, b, 'alliance', 'wedding', [one, other]);
}

/** Two of two of them have separated: it is a feud, and does no good to the name of either. */
export function setApart(w: World, one: Id, other: Id): void {
  const [a, b] = [bornHouseOf(w, one), bornHouseOf(w, other)];
  if (a === null || b === null || a === b) return;
  makeTie(w, a, b, 'feud', 'separation', [one, other]);
  for (const familyId of [a, b]) bumpPrestige(w, familyId, -w.pack.params.houses.prestige.quarrel);
}

/** Who feels left out of what somebody has left (`slightsOf`): between two families it is a feud, and within one a quarrel, that costs it some of its name, once. */
export function slightHouses(w: World, slights: readonly { personId: Id; against: Id }[]): void {
  const torn = new Set<Id>();
  for (const { personId, against } of slights) {
    const [one, other] = [houseOf(w, personId), houseOf(w, against)];
    if (one === null || other === null) continue;
    if (one === other) torn.add(one);
    else makeTie(w, one, other, 'feud', 'slight', [personId, against]);
  }
  for (const familyId of torn) bumpPrestige(w, familyId, -w.pack.params.houses.prestige.quarrel);
}

/** Who decides in the end for what that holder does, and of which great family: of a fund the family whose it is, of a company who has more than half of it. Null where nobody does, or they are of none. */
function rulerOf(w: World, holderId: Id): { personId: Id; familyId: Id } | null {
  const seen = new Set<Id>();
  for (let id: Id | null = holderId; id !== null && !seen.has(id);) {
    seen.add(id);
    const fund = w.funds[id], c: Company | undefined = w.companies[id];
    if (fund !== undefined) return fund.familyId !== null && isHouse(w, fund.familyId) ? { personId: w.houses[fund.familyId]!.headId, familyId: fund.familyId } : null;
    if (c === undefined) {
      const familyId = houseOf(w, id);
      return familyId === null ? null : { personId: id, familyId };
    }
    id = isHolding(c) ? voiceOf(w, id) : controllerOf(blocOf(w, c), c.sharesOutstanding);
  }
  return null;
}

/**
 * Who has voted against the sale of a company in which they have a part that counts, and is of a great family: asked before it changes hands. What is returned is for when it has: those families are at feud from that
 * day with that of who decides for the buyer.
 */
export function takenAgainst(w: World, { companyId, votes, payload }: Motion): () => void {
  const c = w.companies[companyId];
  if (c === undefined || Object.keys(w.houses).length === 0) return () => {};
  const buyer = rulerOf(w, payload.acquirerId!), least = w.pack.params.houses.ties.partnersPart * c.sharesOutstanding;
  const against = buyer === null ? [] : Object.keys(votes).map(Number).filter((id) => votes[id] === 'no' && decidedBy(w, c, id) >= least).flatMap((id) => rulerOf(w, id) ?? []);
  return () => { for (const { personId, familyId } of against) makeTie(w, familyId, buyer!.familyId, 'feud', 'takeover', [personId, buyer!.personId]); };
}

/** A feud that something would begin between the family of who is played and others, said before it is done: with whom; whether it is certain once it is done; and what there is between them today, if it is one. */
export interface FeudAhead { familyIds: Id[]; isSure: boolean; tie: HouseTie['kind'] | null }

function aheadWith(w: World, familyIds: readonly Id[], isSure: boolean): FeudAhead | null {
  const mine = playedHouse(w)!, others = [...new Set(familyIds)].filter((id) => id !== mine).sort((a, b) => a - b), [first] = others;
  return first === undefined ? null : { familyIds: others, isSure, tie: others.length > 1 ? null : tieBetween(w, mine, first)?.kind ?? null };
}

/**
 * If who leads the company were sent away (`headSentAway`): certain where it is the player who has more than half of it, or who would weigh the most of all who vote, if they are for it; possible where somebody else
 * weighs more, who may be against it. Null where it would be the doing of others, or of no matter to anybody.
 */
export function feudIfDismissed(w: World, c: Company): FeudAhead | null {
  const mine = playedHouse(w), familyId = houseOf(w, c.ceoId);
  if (mine === null || familyId === null || familyId === mine || w.houses[familyId]!.headId !== c.ceoId) return null;
  const by = blocOf(w, c), controller = controllerOf(by, c.sharesOutstanding);
  if (controller !== null) return rulerOf(w, controller)?.familyId === mine ? aheadWith(w, [familyId], true) : null;
  const voters = hasDirectors(c) ? c.board!.seats.map(({ personId, holderId }) => holderId ?? personId) : Object.keys(by).map(Number).filter((id) => id !== PUBLIC);
  const rulers = [...new Set(voters)].sort((a, b) => decidedBy(w, c, b) - decidedBy(w, c, a) || a - b).map((id) => rulerOf(w, id));
  return rulers.some((ruler) => ruler?.familyId === mine) ? aheadWith(w, [familyId], rulers[0]?.personId === w.playerId) : null;
}

/** If that buyer took the company (`takenAgainst`), and it is who is played who decides for the buyer: the families with a part of it that counts, if they were against it. How they will vote nobody knows. */
export function feudsIfTaken(w: World, target: Company, buyerId: Id): FeudAhead | null {
  const mine = playedHouse(w), least = w.pack.params.houses.ties.partnersPart * target.sharesOutstanding, by = blocOf(w, target);
  if (mine === null || rulerOf(w, buyerId)?.familyId !== mine) return null;
  return aheadWith(w, Object.keys(by).map(Number).filter((id) => by[id]! >= least).flatMap((id) => rulerOf(w, id)?.familyId ?? []), false);
}

/** And if who is played, with a part of it that counts, votes against the sale of a company to somebody of another family, and it is sold all the same. */
export function feudIfAgainst(w: World, { companyId, payload }: Motion): FeudAhead | null {
  const c = w.companies[companyId], mine = playedHouse(w), buyer = rulerOf(w, payload.acquirerId!);
  if (c === undefined || mine === null || buyer === null || decidedBy(w, c, w.playerId!) < w.pack.params.houses.ties.partnersPart * c.sharesOutstanding) return null;
  return aheadWith(w, [buyer.familyId], true);
}

/** Whose doing it is that who leads the company goes: who has more than half of it, or else whoever weighed most among those who voted so. */
function whoSentAway(w: World, c: Company): Id | null {
  const controller = controllerOf(blocOf(w, c), c.sharesOutstanding);
  if (controller !== null) return controller;
  for (let i = w.motionIds.length - 1; i >= 0; i--) {
    const { kind, companyId, status, payload, votes } = w.motions[w.motionIds[i]!]!;
    if (kind !== 'replaceCeo' || companyId !== c.id || status !== 'passed' || payload.ceoId !== c.ceoId) continue;
    const yes = Object.keys(votes).map(Number).filter((id) => votes[id] === 'yes').map((id) => seatOf(c, id)?.holderId ?? id);
    return yes.sort((a, b) => decidedBy(w, c, b) - decidedBy(w, c, a) || a - b)[0] ?? null;
  }
  return null;
}

/** Who leads the company is about to go, sent away: if they decide for a great family, and it is the doing of another, it is a feud. */
export function headSentAway(w: World, c: Company): void {
  const familyId = houseOf(w, c.ceoId);
  if (familyId === null || w.houses[familyId]!.headId !== c.ceoId) return;
  const doer = whoSentAway(w, c), other = doer === null ? null : rulerOf(w, doer);
  if (other !== null) makeTie(w, familyId, other.familyId, 'feud', 'dismissal', [c.ceoId, other.personId]);
}

/**
 * What a life card about somebody of a great family leaves between it and that of who is played (`LifeEffect`): an alliance, or a feud; null, if they are at feud, that there is less of it left (`thaw`), and so that peace
 * costs less. Never peace itself: that has one price (`costOfPeace`), or time.
 */
export function tieByCard(w: World, personId: Id, kind: HouseTie['kind'] | null): void {
  const mine = playedHouse(w), theirs = houseOf(w, personId);
  if (mine === null || theirs === null) return;
  const tie = tieBetween(w, mine, theirs);
  if (kind !== null) makeTie(w, mine, theirs, kind, 'card', [w.playerId!, personId]);
  else if (tie?.kind === 'feud') tie.until = Math.max(w.day + 1, tie.until - Math.round(w.pack.params.houses.ties.thaw * (tie.until - w.day)));
}

// ---- Markets

/** Which of the draws of a year of two families says whether one bears the other a grudge for a market. */
const FIGHTS = 31;

/**
 * A family has lost a market to another in the year (`fightsLost`). Not each time does it matter: more to heads who are hard to get on with, half as much for each trait that makes the two easy, and the same whenever
 * it is asked. Between allies it takes some years from the alliance, for good, and with none left it is over; between others it is a feud, or feeds the one there is.
 */
function fightOver(w: World, familyId: Id, { withId, ...market }: Fight): void {
  const { chance, wear } = w.pack.params.houses.market, [loser, taker] = [w.houses[familyId]!.headId, w.houses[withId]!.headId];
  const warmth = characterPull(w, loser, 'warmth') + characterPull(w, taker, 'warmth');
  if (hash01(w.seed, familyId, withId, HOUSE_DRAW, ymd(w.day).y, FIGHTS) >= chance * 2 ** (-warmth / 2)) return;
  const tie = tieBetween(w, familyId, withId);
  if (tie?.kind !== 'alliance') {
    makeTie(w, familyId, withId, 'feud', 'market', [loser, taker], market);
    return;
  }
  tie.worn = (tie.worn ?? 0) + wear;
  tie.market = market;
  tie.until = addMonths(tie.until, -12 * wear);
  const isOver = tie.until <= w.day;
  tellHouse(w, 'allianceWorn', tie.a, { ...marketTold(w, market), ...(isOver && { over: 1 as const }) }, { withId: tie.b });
  if (isOver) w.houseTies = w.houseTies.filter((one) => one !== tie);
}

// ---- Partners

/** Since when somebody has had a part of the company, by themself or through what they decide for: the longest of their ways. */
const partSince = (w: World, c: Company, personId: Id): Day => Math.min(...waysOf(w, c, personId).map(({ holderId }) => w.heldSince[`${holderId}:${c.id}`] ?? w.day), w.day);

/** The other great families who have, as this one, a part that counts of the same company (`HouseParams.ties.partnersPart`), with that in which both have had it for longest; by ascending family. */
export function housePartnersOf(w: World, familyId: Id): { withId: Id; companyId: Id; since: Day }[] {
  const { partnersPart } = w.pack.params.houses.ties, best = new Map<Id, { withId: Id; companyId: Id; since: Day }>();
  const members = membersOf(w, familyId);
  for (const companyId of new Set(members.flatMap((id) => companiesDecidedBy(w, id)))) {
    const c = companyOf(w, companyId);
    if (isHolding(c)) continue;
    const by = blocOf(w, c), least = partnersPart * c.sharesOutstanding, parts = new Map<Id, { shares: number; since: Day }>();
    for (const key in by) {
      const id = Number(key), theirs = houseOf(w, id);
      if (theirs === null) continue;
      const had = parts.get(theirs) ?? { shares: 0, since: w.day };
      parts.set(theirs, { shares: had.shares + by[id]!, since: Math.min(had.since, partSince(w, c, id)) });
    }
    const own = parts.get(familyId);
    if (own === undefined || own.shares < least) continue;
    for (const [withId, { shares, since }] of parts) {
      if (withId === familyId || shares < least) continue;
      const both = Math.max(since, own.since), known = best.get(withId);
      if (known === undefined || both < known.since) best.set(withId, { withId, companyId, since: both });
    }
  }
  return [...best.values()].sort((a, b) => a.withId - b.withId);
}

/** Whether they have been partners for as long as it takes to become more than that. */
const forLongAt = (day: Day, w: World, since: Day): boolean => addMonths(since, 12 * w.pack.params.houses.ties.partnersYears) <= day;
const forLong = (w: World, since: Day): boolean => forLongAt(w.day, w, since);

/** Whether somebody of the one is married to somebody of the other: looked for among those of both, for who is played may be of theirs with the surname of another. */
const isJoined = (w: World, one: Id, other: Id): boolean => ([[one, other], [other, one]] as const).some(([a, b]) => (w.families[a]?.memberIds ?? []).some((id) => {
  const spouse = bornHouseOf(w, id) === a ? w.persons[id]?.wed?.to : undefined;
  return spouse !== undefined && bornHouseOf(w, spouse) === b;
}));

/** Which of the draws of a year of a family says whether it has come to be the ally of a partner. */
const ALLIES = 30;

/**
 * Each first of the month: an alliance goes on for as long as two of the two families are married, and for its years after that; what has come to its end is over; and of the families of the world whose month it is
 * (as in `stepHousesMonth`) and that of who is played what markets they have lost to another; and of those of the world one that has been for many years a partner of another, with nothing between them, now and then becomes its ally.
 */
export function stepTiesMonth(w: World): void {
  const { allianceYears, partnersY } = w.pack.params.houses.ties;
  for (const tie of w.houseTies) {
    if (tie.kind === 'alliance' && isJoined(w, tie.a, tie.b)) tie.until = Math.max(tie.until, addMonths(w.day, 12 * (allianceYears - (tie.worn ?? 0))));
    if (tie.until <= w.day) endTie(w, tie, 'time');
  }
  if (w.pack.params.houses.reach !== 'world') return;
  const { y, m } = ymd(w.day), mine = playedHouse(w);
  // The month in which they have been partners of the player's for as long as it takes.
  for (const { withId, companyId, since } of partnersOfPlayed(w)) {
    if (forLong(w, since) && !forLongAt(addMonths(w.day, -1), w, since) && tieBetween(w, mine!, withId) === null) tellHouse(w, 'mayAlly', withId, { company: companyOf(w, companyId).name }, { withId: mine! });
  }
  for (const familyId of Object.keys(w.houses).map(Number)) {
    if (familyId % 12 !== m - 1) continue;
    for (const fight of fightsLost(w, familyId)) fightOver(w, familyId, fight);
    if (familyId === mine) continue;
    for (const { withId, since } of housePartnersOf(w, familyId)) {
      // Each pair once a year; that of who is played is for them to ask.
      if (withId < familyId || withId === mine || !forLong(w, since) || tieBetween(w, familyId, withId) !== null || hash01(w.seed, familyId, withId, HOUSE_DRAW, y, ALLIES) >= partnersY) continue;
      makeTie(w, familyId, withId, 'alliance', 'partners', [w.houses[familyId]!.headId, w.houses[withId]!.headId]);
    }
  }
}

// ---- Whom one may meet by them

/**
 * Whom the great families that who is played has to do with introduce to them, friends of friends: an ally, or a partner in a company, their own people (`near`); and an ally those of all the others too, whom they know
 * for being one, but for who is at feud with that of the player.
 */
export function introducedToPlayer(w: World): Map<Id, 'near' | 'far'> {
  const mine = playedHouse(w), known = new Map<Id, 'near' | 'far'>();
  if (mine === null || Object.keys(w.houses).length < 2) return known;
  const allies = tiesWith(w, mine).flatMap(({ withId, tie }) => (tie.kind === 'alliance' ? [withId] : []));
  const near = new Set([...allies, ...housePartnersOf(w, mine).map(({ withId }) => withId)]);
  for (const familyId of allies.length > 0 ? Object.keys(w.houses).map(Number) : near) {
    if (familyId === mine || (!near.has(familyId) && tieBetween(w, mine, familyId)?.kind === 'feud')) continue;
    for (const id of membersOf(w, familyId)) known.set(id, near.has(familyId) ? 'near' : known.get(id) ?? 'far');
  }
  return known;
}

// ---- What the player asks

/** What may be asked of a family today, and why not; `peace` is null where there is no feud. It is what the page says and what is answered: by what the player can tell of who answers for them (R178). */
export interface TieTerms { alliance: ErrorCode | null; peace: { cost: Cents; block: ErrorCode | null } | null }

/** The years that are left of it, the one begun included: the same for a year, so that a price does not change from one day to the next. */
function yearsLeft(w: World, { until }: HouseTie): number {
  const whole = Math.max(0, yearsBetween(w.day, until));
  return whole + (addMonths(w.day, 12 * whole) < until ? 1 : 0);
}

/** What peace costs: a part of what everybody would say all of them are worth, by how many of the years of a feud there would still be, the one begun included (all of them, for one that is not there yet), and never next to nothing. */
function costOfPeace(w: World, familyId: Id, tie?: HouseTie): Cents {
  const { peacePart, peaceLeast, feudYears } = w.pack.params.houses.ties, left = tie === undefined ? 1 : Math.min(1, yearsLeft(w, tie) / feudYears), known = new Map<Id, Estimate>();
  const valueOf = (id: Id): Estimate => known.get(id) ?? known.set(id, estimate(w, WORLD, companyOf(w, id), 'valuation')).get(id)!;
  const worth = membersOf(w, familyId).reduce((sum, id) => sum + middle(publicNetWorth(w, id, valueOf).value), 0);
  return Math.max(peaceLeast, rounded(peacePart * left * worth));
}

/** To three figures, and to the euro: the sum that is said is the one that is paid. */
function rounded(sum: Cents): Cents {
  const step = Math.max(100, 10 ** (String(Math.round(sum)).length - 3));
  return Math.round(sum / step) * step;
}

/**
 * Who answers for the family: who decides for it, or, while they are under age, who looks after them, a parent who is left or else the eldest of the family who is of age. Null if there is nobody. Never who is
 * played, who does not answer themself.
 */
export function speakerOf(w: World, familyId: Id): Id | null {
  const { headId } = w.houses[familyId]!, isGrown = (id: Id) => id !== w.playerId && w.persons[id]?.deathDay === null && !isMinor(w, id);
  if (!isMinor(w, headId)) return headId;
  return kinOf(w, headId).parents.find(isGrown) ?? membersOf(w, familyId).filter(isGrown).sort((a, b) => w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b)[0] ?? null;
}

export function tieTerms(w: World, playerId: Id, familyId: Id): TieTerms {
  const mine = houseOf(w, playerId);
  if (mine === null || familyId === mine || !isHouse(w, familyId)) return { alliance: 'notAHouse', peace: null };
  const { ownMind, restMonths } = w.pack.params.houses.ties, speakerId = speakerOf(w, familyId), tie = tieBetween(w, mine, familyId);
  const thinks = speakerId === null ? 0 : seenOpinion(w, speakerId)?.value ?? 0;
  if (tie !== null) {
    const block = speakerId === null ? 'nobodyAnswers' : addMonths(tie.since, restMonths) > w.day ? 'feudFresh' : thinks <= -ownMind ? 'houseBitter' : null;
    return { alliance: 'houseTied', peace: tie.kind === 'feud' ? { cost: costOfPeace(w, familyId, tie), block } : null };
  }
  const isNear = isJoined(w, mine, familyId) || housePartnersOf(w, mine).some(({ withId, since }) => withId === familyId && forLong(w, since));
  if (!isNear) return { alliance: 'nothingInCommon', peace: null };
  return { alliance: oldestIfFull(w, mine, familyId, 'alliance') !== null ? 'alliesFull' : speakerId === null ? 'nobodyAnswers' : thinks < 0 ? 'houseUnsure' : null, peace: null };
}

/** What marrying somebody of a great family does between it and that of who is played, and what parting from them does, by today's terms (`joinByWedding`, `setApart`). Null for who is of none. */
export interface WeddingTie {
  familyId: Id;
  /** What there is between the two today. */
  tie: HouseTie['kind'] | null;
  /** The family of who is played has as many alliances as it may: a wedding ends a feud, and makes nothing. */
  isFull: boolean;
  allianceYears: number;
  feudYears: number;
  /** For how many months nobody would hear of peace, and what it would cost today. */
  restMonths: number;
  peace: Cents;
}
export function weddingTieOf(w: World, personId: Id): WeddingTie | null {
  const mine = playedHouse(w), theirs = bornHouseOf(w, personId);
  if (mine === null || theirs === null || mine === theirs) return null;
  const { allianceYears, feudYears, restMonths } = w.pack.params.houses.ties, tie = tieBetween(w, mine, theirs)?.kind ?? null;
  return { familyId: theirs, tie, isFull: tie !== 'alliance' && oldestIfFull(w, mine, theirs, 'alliance') !== null, allianceYears, feudYears, restMonths, peace: costOfPeace(w, theirs) };
}

/** Those of the family of who is played: asked once for many families. */
export const partnersOfPlayed = (w: World): ReturnType<typeof housePartnersOf> => { const mine = playedHouse(w); return mine === null ? [] : housePartnersOf(w, mine); };

/** Those with which who is played may be allies today, for having been their partners for long enough: they have only to ask (`tieTerms`). */
export const mayAllyNow = (w: World): Id[] => partnersOfPlayed(w).filter(({ withId, since }) => forLong(w, since) && tieBetween(w, playedHouse(w)!, withId) === null && tieTerms(w, w.playerId!, withId).alliance === null).map(({ withId }) => withId);

/**
 * How one comes to know them without a wedding: a part of a company in which they have one (`housePartnersOf`). `companies`: those in which they have one that counts and who is played has not, first where
 * it costs least by what everybody can tell: on the exchange, or from a holder who sells; `partner`: the company in which the two have been for longest, and from when it is a reason for an alliance.
 */
export function wayInto(w: World, familyId: Id, partners = partnersOfPlayed(w)): { companies: { companyId: Id; cost: Cents; isListed: boolean }[]; partner: { companyId: Id; since: Day; allyFrom: Day } | null } {
  const { partnersPart, partnersYears } = w.pack.params.houses.ties, members = membersOf(w, familyId);
  const known = partners.find(({ withId }) => withId === familyId);
  const companies = [...new Set(members.flatMap((id) => companiesDecidedBy(w, id)))].flatMap((companyId) => {
    const c = companyOf(w, companyId);
    if (isHolding(c)) return [];
    const by = blocOf(w, c), least = partnersPart * c.sharesOutstanding;
    return members.reduce((sum, id) => sum + (by[id] ?? 0), 0) < least ? [] : [{ companyId, isListed: c.listed, cost: Math.round(c.listed && c.price !== null ? least * c.price : partnersPart * middle(estimate(w, WORLD, c, 'valuation'))) }];
  });
  return {
    companies: known === undefined ? companies.sort((a, b) => a.cost - b.cost || a.companyId - b.companyId) : [],
    partner: known === undefined ? null : { companyId: known.companyId, since: known.since, allyFrom: addMonths(known.since, 12 * partnersYears) },
  };
}

export function carryOutTie(w: World, playerId: Id, cmd: HouseCommand): CommandResult {
  const mine = houseOf(w, playerId), { familyId } = cmd, { alliance, peace } = tieTerms(w, playerId, familyId);
  if (mine === null || alliance === 'notAHouse') return refuse('notAHouse');
  const { headId } = w.houses[familyId]!;
  if (cmd.c === 'proposeAlliance') {
    if (alliance !== null) return refuse(alliance);
    makeTie(w, mine, familyId, 'alliance', 'asked', [playerId, speakerOf(w, familyId)!]);
    return { ok: true };
  }
  if (peace === null) return refuse('noFeud');
  if (peace.block !== null) return refuse(peace.block);
  if (cmd.cost !== peace.cost) return refuse('termsChanged');
  if (peace.cost > Math.max(0, balance(w, playerId))) return refuse('insufficientCash');
  transfer(w, playerId, headId, peace.cost, 'settlement');
  endTie(w, tieBetween(w, mine, familyId)!, 'peace');
  return { ok: true };
}
