/**
 * What goes by deals between a holding and who decides for it, relatives and companies of theirs included: when the same shares may go back, and what its partners keep in mind. They remember who dealt so with
 * them, and not in which holding: whoever has lost says no to the next in any that this person decides for, and in what comes of one that has gone into another (R223, R240).
 */
import { voiceOf } from './blocs';
import { yearsBetween } from './calendar';
import { companiesOf } from './captable';
import { FAIR_WITHIN, publicWorth } from './fairPrice';
import { isWithSide, othersOf } from './governance';
import { isHoldingId } from './holdingIds';
import { PUBLIC, WORLD } from './types';
import type { Cents, Company, Day, Holding, Id, OwnDeal, World } from './types';
import { companyOf } from './util';

/** For how long shares that have gone between a holding and who decides for it do not go back: with the estimate of one year and that of another it would pay (R211, R223). */
const DEALT_DAYS = 730;
/** For how many years whoever has lost by such a deal says no to the next. */
const REMEMBERED_YEARS = 5;
/** The most deals that a holding keeps in mind: the worst, and then the largest. */
export const MOST_DEALS = 8;

type HoldingCompany = Company & { holding: Holding };
const asHolding = (w: World, id: Id): HoldingCompany | null => (w.companies[id]?.holding === undefined ? null : w.companies[id] as HoldingCompany);

/** Who has a part of the holding, there or in one above it, and is not on the side of those. */
const partnersOf = (w: World, c: Company, sides: Id[]): Id[] => Object.keys(othersOf(w, c, sides)).map(Number).sort((a, b) => a - b);

/**
 * Whoever has a part of the holding, there or in one above it, but those: relatives too, each for themself, whoever they vote with. What is lost by a deal is theirs. Of a part that is in a holding of
 * somebody else's, that holding too: whoever decides for it one day has what it has lost (`isAmong`).
 */
function whoIsIn(w: World, c: Company, butNot: readonly (Id | null)[]): Id[] {
  const found = new Set<Id>();
  for (const key in c.shares) {
    const id = Number(key), voice = voiceOf(w, id), above = asHolding(w, id);
    if (voice === null || !butNot.includes(voice)) for (const one of [id, voice]) { if (one !== null) found.add(one); }
    else if (above !== null) for (const one of whoIsIn(w, above, butNot)) found.add(one);
  }
  return [...found].sort((a, b) => a - b);
}
/** Whether somebody is one of those, or decides today for a holding that is. */
const isAmong = (w: World, who: readonly Id[], personId: Id): boolean => who.some((id) => id === personId || (isHoldingId(id) && voiceOf(w, id) === personId));

/** What part of the holding is of each of them (`whoIsIn`), 0..1, by who decides for it: what they have there, and their part of what a holding above has. */
function partsIn(w: World, c: Company, butNot: readonly Id[], whole = 1, found = new Map<Id, number>()): Map<Id, number> {
  for (const key in c.shares) {
    const id = Number(key), voice = voiceOf(w, id), above = asHolding(w, id), part = (whole * c.shares[id]!) / c.sharesOutstanding;
    if (voice === null || !butNot.includes(voice)) found.set(voice ?? id, (found.get(voice ?? id) ?? 0) + part);
    else if (above !== null) partsIn(w, above, butNot, part, found);
  }
  return found;
}

// ---- When they may go back

/** The holdings that the same person decides for and in which there is one of the same partners, itself first. */
function sameHands(w: World, holdingId: Id): HoldingCompany[] {
  const c = asHolding(w, holdingId), voice = c === null ? null : voiceOf(w, holdingId);
  if (c === null) return [];
  const partners = voice === null ? [] : partnersOf(w, c, [voice]);
  const others = partners.length === 0 ? [] : w.holdingIds.filter((id) => id !== holdingId && voiceOf(w, id) === voice).map((id) => asHolding(w, id)!)
    .filter((one) => one.holding.dealt !== undefined && partnersOf(w, one, [voice!]).some((id) => partners.includes(id)));
  return [c, ...others];
}

/** The first day on which shares of the company may go that way between the holding and who decides for it, if they went the other lately, there or in another of the same hands; null if they may today. */
export function backFrom(w: World, holdingId: Id, companyId: Id, way: 'in' | 'out'): Day | null {
  const last = Math.max(...sameHands(w, holdingId).map(({ holding }) => holding.dealt?.[companyId]?.[way === 'in' ? 'out' : 'in'] ?? -Infinity));
  return w.day - last < DEALT_DAYS ? last + DEALT_DAYS : null;
}
export const dealtLately = (w: World, holdingId: Id, companyId: Id, way: 'in' | 'out'): boolean => backFrom(w, holdingId, companyId, way) !== null;

// ---- What is kept

/** Whether that one is on the side of who decides for the holding. */
export function isOwnSide(w: World, holdingId: Id, otherId: Id): boolean {
  const voice = voiceOf(w, holdingId);
  return voice !== null && isWithSide(w, voice, otherId);
}

/**
 * Notes that shares of the company have gone into the holding from `dealerId`, or out of it to them; what is of more than two years ago, or of a company that is no more, is forgotten. `value`: what they were
 * counted for. Where there are partners in it and it was with who decides for it, these keep it in mind.
 */
export function noteDealt(w: World, holdingId: Id, companyId: Id, way: 'in' | 'out', dealerId: Id, shares: number, value: Cents): void {
  const holding = w.companies[holdingId]?.holding;
  if (holding === undefined) return;
  noteDay(w, holding, companyId, way);
  keepInMind(w, holdingId, companyId, way, dealerId, shares, value);
}

function noteDay(w: World, holding: Holding, companyId: Id, way: 'in' | 'out'): void {
  const kept = Object.entries(holding.dealt ?? {}).filter(([id, { in: into, out }]) => w.companies[Number(id)] !== undefined && w.day - Math.max(into ?? 0, out ?? 0) < DEALT_DAYS);
  const all: NonNullable<Holding['dealt']> = Object.fromEntries(kept);
  holding.dealt = { ...all, [companyId]: { ...all[companyId], [way]: w.day } };
}

/** The same but for when they may go back: of new shares, which were nobody's before. */
export function keepInMind(w: World, holdingId: Id, companyId: Id, way: 'in' | 'out', dealerId: Id, shares: number, value: Cents): void {
  const c = asHolding(w, holdingId), withId = c === null ? null : voiceOf(w, holdingId);
  if (c === null || withId === null || shares === 0 || !isWithSide(w, withId, dealerId)) return;
  // Who dealt has only themself to blame.
  const who = whoIsIn(w, c, [withId, dealerId, voiceOf(w, dealerId)]);
  if (who.length > 0) c.holding.deals = tidy(w, [...c.holding.deals ?? [], { companyId, way, shares, value, day: w.day, withId, who }]);
}

/** By how much it has gone badly for the holding by today, in cents: what went by it is worth less if it came in, or more if it went out, by the same measure and beyond what any price may be off; 0 if it has not. */
function lossBy(w: World, { companyId, way, shares, value }: OwnDeal): number {
  const c = w.companies[companyId];
  // One that has failed is worth nothing; of one that others have bought, or that was closed, nobody can say.
  if (c === undefined) return way === 'in' && w.tombstones[companyId]?.fate === 'bankrupt' ? Math.max(1, value) : 0;
  const now = (publicWorth(w, c) * shares) / c.sharesOutstanding;
  if (way === 'in' ? now >= value * (1 - FAIR_WITHIN) : now <= value * (1 + FAIR_WITHIN)) return 0;
  return Math.abs(now - value);
}

const isFresh = (w: World, { day }: OwnDeal): boolean => yearsBetween(day, w.day) < REMEMBERED_YEARS;

/** Those of the last years, in the order of the days: of too many the worst, and then the largest, so that small ones do not push out the one that counts. */
function tidy(w: World, deals: readonly OwnDeal[]): OwnDeal[] {
  const fresh = deals.filter((deal) => isFresh(w, deal));
  if (fresh.length <= MOST_DEALS) return fresh;
  const ranked = fresh.map((deal, i) => ({ i, loss: lossBy(w, deal), value: deal.value })).sort((a, b) => b.loss - a.loss || b.value - a.value || b.i - a.i);
  const kept = new Set(ranked.slice(0, MOST_DEALS).map(({ i }) => i));
  return fresh.filter((_, i) => kept.has(i));
}

/** One holding goes into another: what its partners had in mind goes along, and so do the days. */
export function carryDeals(w: World, from: Holding, into: Holding): void {
  if (from.dealt !== undefined) {
    const all: NonNullable<Holding['dealt']> = { ...into.dealt };
    for (const [key, days] of Object.entries(from.dealt)) {
      const had = all[Number(key)] ?? {}, last = { ...had };
      for (const way of ['in', 'out'] as const) if (days[way] !== undefined) last[way] = Math.max(days[way], had[way] ?? 0);
      all[Number(key)] = last;
    }
    into.dealt = all;
  }
  if (from.deals !== undefined) into.deals = tidy(w, [...into.deals ?? [], ...from.deals].sort((a, b) => a.day - b.day));
}

/** Who is played is somebody else from today: those who have lost by a deal with the one before say no to the heir too, and what the one before had lost it is now the heir's to remember. */
export function passDealsOn(w: World, beforeId: Id, heirId: Id): void {
  for (const id of w.holdingIds) {
    const holding = w.companies[id]!.holding!;
    if (holding.deals === undefined) continue;
    const deals = holding.deals.flatMap((deal) => {
      const withId = deal.withId === beforeId ? heirId : deal.withId;
      const who = [...new Set(deal.who.map((one) => (one === beforeId ? heirId : one)))].filter((one) => one !== withId).sort((a, b) => a - b);
      // Nobody is left to remember it but who has come to answer for it.
      return who.length === 0 ? [] : [{ ...deal, withId, who }];
    });
    if (deals.length > 0) holding.deals = deals;
    else delete holding.deals;
  }
}

// ---- Two holdings that become one

/** Who decides for the two, if it is one person, or one side; null if not, or if one of them is no holding. */
function rulersOf(w: World, fromId: Id, intoId: Id): [Id, Id] | null {
  if (asHolding(w, fromId) === null || asHolding(w, intoId) === null) return null;
  const [theirs, voice] = [voiceOf(w, fromId), voiceOf(w, intoId)];
  return theirs !== null && voice !== null && isWithSide(w, voice, fromId) ? [voice, theirs] : null;
}

/**
 * Whether to put the one into the other is a deal of who decides for both with whoever else is in them (R247): it is, but where each of these has as much of both, for then nothing changes for anybody. Otherwise what
 * the one has comes to who had less of it, as if it had been brought in.
 */
export function isUnevenMerger(w: World, fromId: Id, intoId: Id): boolean {
  const rulers = rulersOf(w, fromId, intoId);
  if (rulers === null) return false;
  const [one, other] = [partsIn(w, companyOf(w, fromId), rulers), partsIn(w, companyOf(w, intoId), rulers)];
  return [...new Set([...one.keys(), ...other.keys()])].some((id) => { const [a, b] = [one.get(id) ?? 0, other.get(id) ?? 0]; return Math.abs(a - b) > FAIR_WITHIN * Math.max(a, b); });
}

/** Of each of the two that has others in it, these, and what comes to them of the other: a company under it, and how many shares. */
function broughtBy(w: World, fromId: Id, intoId: Id): { sideId: Id; who: Id[]; companyId: Id; shares: number }[] {
  if (!isUnevenMerger(w, fromId, intoId)) return [];
  const rulers = rulersOf(w, fromId, intoId)!;
  return ([[intoId, fromId], [fromId, intoId]] as const).flatMap(([sideId, otherId]) => {
    const who = whoIsIn(w, companyOf(w, sideId), rulers);
    return who.length === 0 ? [] : companiesOf(w, otherId).filter((id) => id !== sideId).map((companyId) => ({ sideId, who, companyId, shares: companyOf(w, companyId).shares[otherId]! }));
  });
}

/** The first day on which the one may go into the other, if something would come back by it that has gone out to who decides for them lately; null if it may today. */
export function mergerFrom(w: World, fromId: Id, intoId: Id): Day | null {
  const days = broughtBy(w, fromId, intoId).flatMap(({ sideId, companyId }) => backFrom(w, sideId, companyId, 'in') ?? []);
  return days.length === 0 ? null : Math.max(...days);
}

/** Before the one goes into the other (`merge`, reshape.ts); what is returned is for when it has: what has come to who had less of it is in mind and on its day, as after any deal. */
export function mergerInMind(w: World, fromId: Id, intoId: Id): () => void {
  const withId = voiceOf(w, intoId), { holding } = companyOf(w, intoId);
  const brought = broughtBy(w, fromId, intoId).map(({ who, companyId, shares }): OwnDeal => {
    const c = companyOf(w, companyId);
    return { companyId, way: 'in', shares, value: Math.round((publicWorth(w, c) * shares) / c.sharesOutstanding), day: w.day, withId: withId!, who };
  });
  return () => {
    if (brought.length === 0) return;
    for (const { companyId } of brought) noteDay(w, holding!, companyId, 'in');
    holding!.deals = tidy(w, [...holding!.deals ?? [], ...brought]);
  };
}

/** Each share of the company is as many times more: so are those of any deal. */
export function multiplyDeals(w: World, companyId: Id, ratio: number): void {
  for (const id of w.holdingIds) for (const deal of w.companies[id]?.holding?.deals ?? []) if (deal.companyId === companyId) deal.shares *= ratio;
}

// ---- What comes of it

/**
 * What part of what the holdings are worth that one has seen lost by the deals of these years between these and that person, all together: of each holding what has gone badly there, out of what it is worth today.
 * `isNew`: only by those that they do not hold against them yet.
 */
function lostWith(w: World, withId: Id, personId: Id, isNew = false): number {
  return w.holdingIds.reduce((sum, id) => {
    const c = companyOf(w, id);
    const lost = (c.holding!.deals ?? []).reduce((all, deal) => (deal.withId === withId && (!isNew || deal.felt !== true) && isAmong(w, deal.who, personId) && isFresh(w, deal) ? all + lossBy(w, deal) : all), 0);
    return lost === 0 ? sum : sum + lost / Math.max(1, publicWorth(w, c));
  }, 0);
}

/** Whether that holder has lost enough (`HoldingParams.lossPart`) by the deals of these years between holdings and who decides for this one today: they say no to another, whatever its price (R223, R247). */
export function lostByDeals(w: World, c: Company, voterId: Id): boolean {
  const withId = voiceOf(w, c.id);
  // The public judges as whoever only watches (governance.ts).
  return withId !== null && lostWith(w, withId, voterId === WORLD ? PUBLIC : voterId) >= w.pack.params.holding.lossPart;
}

/** Whoever is in the holding and has lost as much by deals of the player's that they did not hold against them yet; `told` hears of each, once for all of these. */
export function resentments(w: World, c: Company, told: (personId: Id) => void): void {
  const { playerId } = w;
  const fresh = playerId === null ? [] : w.holdingIds.flatMap((id) => companyOf(w, id).holding!.deals ?? []).filter((deal) => deal.withId === playerId && deal.felt !== true);
  if (fresh.length === 0) return;
  const hurt = whoIsIn(w, c, [playerId]).filter((id) => w.persons[id] !== undefined && lostWith(w, playerId!, id, true) >= w.pack.params.holding.lossPart);
  for (const deal of fresh) if (hurt.some((id) => isAmong(w, deal.who, id)) && isFresh(w, deal) && lossBy(w, deal) > 0) deal.felt = true;
  hurt.forEach(told);
}
