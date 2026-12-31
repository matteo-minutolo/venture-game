/**
 * Who lends their face to a company, so that who sells to the public sells more. One contract (`FaceDeal`), whoever has asked for it and whoever is played; one worth, what it would bring to that company; and the price is agreed as any other (bargain.ts).
 * Found with the search there is (`SoughtPost` of kind `face`), or offered to the player by a company that wants to be known. Between companies and people with a real name the world makes nothing up by itself: those contracts are
 * only of the player.
 *
 * What a company of the player's pays to them, or to a relative, is never more than it is worth to that company, whatever was agreed: it is no other way to take money out of it. Where others have shares they vote on it.
 */
import { areTalksShut, bargainRules, isOnTable, shutOff, signTalks, talksOf } from './bargain';
import type { Matter } from './bargain';
import { companiesDecidedBy } from './blocs';
import { addMonths, ymd } from './calendar';
import { leftOfSales, yearOfGrowth } from './financials';
import { favourOf, isSideOf, openMotion, othersOf, pendingMotions } from './governance';
import { everyPerson } from './beside';
import { everyCompany, isHolding } from './holdings';
import { isMinor, relationOf } from './kin';
import { sectorById } from './datapack';
import { balance } from './ledger';
import { give } from './loosen';
import { personName } from './people';
import { rejectedLately } from './proposals';
import { isKnownByPlayer, beyond, drawnFlowM, followersAt, isPublic, isShown, popularityOf, popularityStars, popularityWith, pullOfAll, salesOf, sellsToPublic, tellPublic } from './publicLife';
import type { PublicTold } from './publicLife';
import { hash01 } from './rng';
import { rolesOf } from './roles';
import { esteemOf, searchRules } from './sought';
import { houseSeen, tieWith } from './bonds';
import type { Cents, CommandResult, Company, Day, ErrorCode, FaceDeal, Id, Motion, PublicCommand, SoughtPost, WhyNot, World } from './types';
import { annualProfit, annualRevenue } from './valuation';

const NOBODY: readonly FaceDeal[] = [];
export const facesOf = ({ faces }: Pick<Company, 'faces'>): readonly FaceDeal[] => faces ?? NOBODY;
/** The companies to which somebody lends their face, ascending. */
export const facedBy = (w: World, personId: Id): Company[] => everyCompany(w).filter((c) => facesOf(c).some((one) => one.personId === personId));

/** Tells what a company looks for in a season, and what somebody is worth to it, from the other draws about the two. */
const FACE_DRAW = 51;
/** What is paid goes by steps of so much, as pays do. */
const PAY_STEP = 50_00;
const upTo = (feeM: number): Cents => Math.ceil(feeM / PAY_STEP) * PAY_STEP;
const downTo = (feeM: number): Cents => Math.floor(feeM / PAY_STEP) * PAY_STEP;
const seasonOf = (w: World): number => { const { y, m } = ymd(w.day); return 4 * y + Math.floor((m - 1) / 3); };
const rules = (w: World) => w.pack.params.publicLife;

// ---- Whose company it is

/** Whether the player decides what the company pays, or one of theirs does: they lead it, or it is in the hands of their side (`isSideOf`). */
export const isOurs = (w: World, c: Company): boolean => w.playerId !== null && (c.ceoId === w.playerId || isSideOf(w, w.playerId, c.id));
/** Whether that is the player, or a relative of theirs by any road. */
export function isOfTheirs(w: World, personId: Id): boolean {
  if (w.playerId === null || personId === w.playerId) return personId === w.playerId;
  const relation = relationOf(w, w.playerId, personId);
  return (relation !== null && relation !== 'former') || isSideOf(w, w.playerId, personId);
}
const isWithin = (w: World, c: Company, personId: Id): boolean => isOurs(w, c) && isOfTheirs(w, personId);
/** Whether the other shareholders vote on it: the player pays themself, or a relative, out of a till that is not only theirs. */
export const isVoted = (w: World, c: Company, personId: Id): boolean => isWithin(w, c, personId) && Object.values(othersOf(w, c, [w.playerId!])).some((shares) => shares > 0);

// ---- What somebody brings

/** Where they work, or have worked, at the top; of a company that is no more, too. */
function sectorsOf(w: World, personId: Id): string[] {
  const posts = [...rolesOf(w, personId), ...(w.careers[personId] ?? [])];
  return posts.flatMap(({ kind, companyId }) => (kind === 'director' || kind === 'shareholder' ? [] : (w.companies[companyId] ?? w.tombstones[companyId])?.sectorId ?? []));
}

/** How well they go with what is sold there: they have worked in the sector; or in one that sells to everybody, or in none; or only in others. */
export function fitOf(w: World, personId: Id, sectorId: string, sectors = sectorsOf(w, personId)): 'good' | 'fair' | 'little' {
  if (sectors.includes(sectorId)) return 'good';
  const { sectors: weights } = rules(w).clients;
  return sectors.length === 0 || sectors.some((one) => (weights[one] ?? 0) >= 0.5) ? 'fair' : 'little';
}

/** How much people believe them when they speak for a company, 0..1: less with every company beyond the first; and, of the player, with each of a sector in which there is a company of theirs. `also`: as it would be with that one too. */
export function beliefOf(w: World, personId: Id, also?: Company, lent = facedBy(w, personId), own = oursOf(w, personId)): number {
  const { start, each, clash } = rules(w).credit, isAlready = also === undefined || lent.includes(also), clashes = (c: Company) => Number(clashAmong(own, c) !== null);
  const n = lent.length + Number(!isAlready), inAll = own.length === 0 ? 0 : lent.reduce((sum, c) => sum + clashes(c), isAlready ? 0 : clashes(also));
  return Math.max(0, (personId === w.playerId && w.player !== null ? w.player.publicLife.credit : start) - each * Math.max(0, n - 1) - clash * inAll);
}
/** The companies that sell something and are the player's (`isOurs`), if it is of them that one asks. */
const oursOf = (w: World, personId: Id): Company[] => (personId !== w.playerId ? []
  : [...new Set([...companiesDecidedBy(w, personId), ...rolesOf(w, personId).map(({ companyId }) => companyId)])].flatMap((id) => w.companies[id] ?? []).filter((c) => !isHolding(c) && isOurs(w, c)));
const clashAmong = (own: readonly Company[], c: Company): Company | null => (own.includes(c) ? null : own.find((one) => one.sectorId === c.sectorId) ?? null);
/** The company of the player's that sells the same as one which is not; null for none. */
export const clashOf = (w: World, c: Company): Company | null => (isOurs(w, c) ? null : clashAmong(oursOf(w, w.playerId!), c));

/** What one could have to do with somebody known, worked out once for all the companies. `fits`: how well they go with each sector, once it has been asked. */
interface Face { id: Id; popularity: number; sectors: string[]; lent: Company[]; own: Company[]; fits: Map<string, number> }
const faceOf = (w: World, id: Id, lent = facedBy(w, id)): Face =>
  // Of who is played it counts who follows them: what they do with it is up to them.
  ({ id, popularity: id !== w.playerId ? popularityOf(w, id) : isShown(w) ? popularityWith(rules(w), w.player!.publicLife.followers) : 0, sectors: sectorsOf(w, id), lent, own: oursOf(w, id), fits: new Map() });

/** How much of the pull of all those who lend a company their face there is, the one who brings most first: the second and the third bring less. */
const together = (w: World, all: readonly number[]): number => [...all].sort((a, b) => b - a).reduce((sum, one, i) => sum + one * (rules(w).faces.again[i] ?? 0), 0);

/** Below the first of these few follow somebody, and nobody buys for that; from the second on it counts in full. */
const HEARD = [5_000, 10_000] as const;
/** How much of what they would bring to a company of the player's there is by how many follow them, 0..1: or a few nearly unknown, who ask for next to nothing, would be a sure gain. */
function heard(w: World, popularity: number): number {
  const [from, to] = HEARD;
  return Math.min(1, Math.max(0, (followersAt(rules(w), popularity) - from) / (to - from))) ** 2;
}

/** What somebody would add by themself to the monthly growth of the sales of a company: by how much better known they are than it is, how much they are believed and how well they go with it. Who leads it is known for that already: only a part. `isTheirs`: it is the player's (`isOurs`), where whoever is known by few brings nearly nothing (`heard`): not to the others, nor of who is played, or what these offer and what is asked would move. */
function pullOf(w: World, c: Company, { id, popularity, sectors, lent, own, fits }: Face, weight: number, byCompany: number, isTheirs: boolean): number {
  const { market: { fit }, faces } = rules(w), known = beyond(popularity, byCompany) * (isTheirs && id !== w.playerId ? heard(w, popularity) : 1);
  if (known === 0) return 0;
  let goes = fits.get(c.sectorId);
  if (goes === undefined) fits.set(c.sectorId, goes = fit[fitOf(w, id, c.sectorId, sectors)]);
  return (c.ceoId === id ? faces.own : 1) * weight * salesOf(w, known * beliefOf(w, id, c, lent, own) * goes);
}

/** What those who lend it their face add to the monthly growth of its sales (`publicSalesM`). */
export function facesSalesM(w: World, c: Company, weight: number, byCompany: number): number {
  const faces = facesOf(c);
  if (faces.length === 0) return 0;
  const isTheirs = isOurs(w, c);
  return together(w, faces.map(({ personId }) => pullOf(w, c, faceOf(w, personId), weight, byCompany, isTheirs)));
}

/** So little that it is none. */
const HARDLY_ANY = 1e-5;
/**
 * The companies have sold what they have this month: the customers have come, or gone, who buy because they know whoever is in the advertising, or who is played and leads it (`drawnFlowM`).
 */
function countDrawn(w: World, c: Company): void {
  const flow = drawnFlowM(w, c, pullOfAll(w, c));
  if (flow === 0 && c.drawn === undefined) return;
  const drawn = (c.drawn ?? 0) + flow;
  if (drawn > HARDLY_ANY) give(c, 'drawn', drawn);
  else c.drawn = undefined;
}

// ---- What it is worth

/** A company as whoever may lend it their face finds it. */
export interface Buyer {
  c: Company;
  /** Whether it is the player's (`isOurs`). */
  isTheirs: boolean;
  weight: number;
  byCompany: number;
  /** What each who is there already brings, by themself; and what there is still room for. */
  has: number[];
  left: number;
  /** What it would earn in a year for each hundredth a month more; and the most it would spend. */
  value: number;
  most: Cents;
}
export function buyerOf(w: World, c: Company, butNot?: Id, isTheirs = isOurs(w, c)): Buyer {
  const { market: { ofCash, ofSales } } = rules(w), { weight, byCompany, byLead, room } = pullOfAll(w, c), sales = annualRevenue(c);
  const has = facesOf(c).filter(({ personId }) => personId !== butNot).map(({ personId }) => pullOf(w, c, faceOf(w, personId), weight, byCompany, isTheirs));
  return {
    c, isTheirs, weight, byCompany, has, left: Math.max(0, room - byLead - together(w, has)), value: isHolding(c) ? 0 : yearOfGrowth(w, c) * sales * sectorById(w.pack, c.sectorId).margin,
    most: annualProfit(c) <= 0 ? 0 : Math.max(0, Math.min(ofCash * balance(w, c.id), ofSales * sales)),
  };
}
/** What they would add to the monthly growth of its sales, with who is there already. */
function addsTo(w: World, { c, isTheirs, weight, byCompany, has, left }: Buyer, face: Face): number {
  const adds = pullOf(w, c, face, weight, byCompany, isTheirs);
  return Math.min(left, has.length === 0 ? (rules(w).faces.again[0] ?? 0) * adds : together(w, [...has, adds]) - together(w, has));
}

/** What a year of customers more would bring to the company, in cents, by whoever is not its face yet, or without whom. */
export const gainOf = (w: World, c: Company, personId: Id): Cents => { const buyer = buyerOf(w, c, personId); return Math.round(buyer.value * addsTo(w, buyer, faceOf(w, personId))); };
/** The same as a part of what it sells in a year: what one may expect, within so much. */
export function moreFrom(w: World, c: Company, personId: Id, lent?: Company[], buyer = buyerOf(w, c, personId)): { low: number; high: number } {
  const part = yearOfGrowth(w, c) * addsTo(w, buyer, faceOf(w, personId, lent)), high = (1 + ABOUT) * part, steps = high >= 0.02 ? 100 : 1000;
  // By hundredths, and by tenths of these where there is little: a figure that nobody can know is not told as if it were known.
  return { low: Math.floor(steps * (1 - ABOUT) * part) / steps, high: Math.max(0, Math.ceil(steps * high - 1e-9)) / steps };
}
/** The same in what is left to the company of it in a year, before whoever brings it is paid (`leftOfSales`): two figures of it, for it is an estimate. */
export function leftFrom(w: World, c: Company, { low, high }: { low: number; high: number }): { low: Cents; high: Cents } {
  const left = annualRevenue(c) * leftOfSales(w, c), of = (part: number): Cents => { const sum = part * left; return sum < 1 ? 0 : Number(sum.toPrecision(2)); };
  return { low: Math.round(of(low)), high: Math.round(of(high)) };
}
/** How far what comes may be from what is told. */
const ABOUT = 0.3;

/** The most a company would pay them a month, 0 for nothing: a part of what they would bring, by how much it wants to be known and by what it makes of them this season. */
function paysM(w: World, buyer: Buyer, face: Face, season = seasonOf(w)): number {
  const { ofGain, want, spread, leastStars } = rules(w).market;
  if (buyer.most === 0 || buyer.value === 0 || popularityStars(face.popularity) < leastStars) return 0;
  const adds = addsTo(w, buyer, face);
  if (adds <= 0) return 0;
  const makes = 1 + spread * (2 * hash01(w.seed, buyer.c.id, FACE_DRAW, face.id, season) - 1);
  return Math.min(buyer.most, ofGain * want[buyer.c.stage] * makes * buyer.value * adds) / 12;
}
export const faceWorth = (w: World, c: Company, personId: Id): Cents => (isMinor(w, personId) ? 0 : downTo(paysM(w, buyerOf(w, c, personId), faceOf(w, personId))));

/** The companies that could want somebody for their advertising, and who is whose face already: asked once by whoever asks about many. */
export interface Market { buyers: Buyer[]; lent: ReadonlyMap<Id, Company[]>; season: number }
export function faceMarket(w: World): Market {
  const { clients: { others }, market: { want } } = rules(w), lent = new Map<Id, Company[]>(), buyers: Buyer[] = [];
  for (const c of everyCompany(w)) {
    for (const { personId } of facesOf(c)) lent.set(personId, [...(lent.get(personId) ?? []), c]);
    // What the player pays themself says nothing of what they are worth.
    if (isHolding(c) || sellsToPublic(w, c) <= others || want[c.stage] === 0 || annualProfit(c) <= 0 || balance(w, c.id) <= 0 || isOurs(w, c)) continue;
    buyers.push(buyerOf(w, c, undefined, false));
  }
  return { buyers, lent, season: seasonOf(w) };
}

/**
 * What they ask a company a month: a part of what the two that would pay them most would, of all those there are and of that one; a friend less. Who leads it, at the most a part of that. There is no price by followers. Of a relative
 * of the player, or of the player, in a company of theirs: no more than it is worth to it. Of who is
 * its face already, what they would ask if they were not.
 */
export function asksOf(w: World, personId: Id, c: Company, market = faceMarket(w), forIt = buyerOf(w, c, personId)): Cents {
  const { market: { asks }, faces: { own, friend } } = rules(w), face = faceOf(w, personId, (market.lent.get(personId) ?? []).filter((one) => one !== c)), here = paysM(w, forIt, face, market.season);
  let [best, next] = [here, 0];
  for (const buyer of market.buyers) {
    if (buyer.c.id === c.id) continue;
    const pays = paysM(w, buyer, face, market.season);
    if (pays > best) [best, next] = [pays, best];
    else if (pays > next) next = pays;
  }
  const isFriend = personId !== w.playerId && tieWith(w, personId)?.tie === 'friend';
  const asked = ((asks * (best + next)) / 2) * (c.ceoId === personId || personId === w.playerId ? own : 1) * (isFriend ? 1 - friend : 1);
  return isWithin(w, c, personId) ? downTo(Math.min(asked, here)) : Math.max(PAY_STEP, upTo(asked));
}

// ---- Who would, and why not

/** Why somebody would not lend their face to that company, whoever they are; null if nothing keeps them. `lent`: the companies to which they do. */
function keptBy(w: World, c: Company, personId: Id, lent: readonly Company[]): WhyNot | null {
  if (lent.includes(c)) return 'alreadyThere';
  const isRival = (other: Company | undefined) => other !== undefined && other.id !== c.id && other.sectorId === c.sectorId && !isHolding(other);
  if (rolesOf(w, personId).some(({ kind, companyId }) => kind !== 'director' && kind !== 'shareholder' && isRival(w.companies[companyId]) && !(personId === w.playerId && isOurs(w, w.companies[companyId]!)))) return 'worksForRival';
  if (lent.some(isRival)) return 'faceElsewhere';
  return lent.length >= rules(w).faces.most ? 'facesEnough' : null;
}

/** What somebody whom the player would have in the advertising of a company they lead says, and asks. */
export interface FaceAnswer { payM: Cents; why: WhyNot | null; isAgreed: boolean }
export function faceAnswer(w: World, c: Company, personId: Id, market = faceMarket(w), forIt = buyerOf(w, c, personId)): FaceAnswer {
  const post: SoughtPost = { kind: 'face', companyId: c.id }, talks = talksOf(w, post, personId), isAgreed = talks !== null && isOnTable(w, talks) && talks.rounds > 0;
  const payM = isAgreed ? talks.theirs.payM : asksOf(w, personId, c, market, forIt), kept = keptBy(w, c, personId, market.lent.get(personId) ?? []);
  if (kept !== null || areTalksShut(w, post, personId)) return { payM, why: kept ?? 'noDeal', isAgreed };
  if (tieWith(w, personId)?.tie === 'rival') return { payM, why: 'rival', isAgreed };
  const esteem = esteemOf(w, personId);
  if (esteem <= searchRules(w).dislike.never) return { payM, why: 'dislikes', isAgreed };
  return { payM, why: !isOfTheirs(w, personId) && houseSeen(w, personId, 100 * esteem) < 0 ? 'feud' : null, isAgreed };
}
/** Whether they are known enough to be in anybody's advertising: alive, of age, and not who is played. */
export const isKnownFace = (w: World, personId: Id): boolean =>
  personId !== w.playerId && w.persons[personId]?.deathDay === null && popularityStars(popularityOf(w, personId)) >= rules(w).market.leastStars && !isMinor(w, personId);

// ---- Who would pay the player

/** What a company that is not theirs first says to the player: less than it would come to, and that is never more than it is worth to it. */
const firstSaid = (w: World, pays: number): Cents => downTo(pays * Math.min(rules(w).market.asks, 1 / (1 + bargainRules(w).room.advert)));

/** From what day who is played may be in one more advertising, for which they are paid; today, if they may. Whether they are looked for or propose themself there is one more every so many months, so that asking around every month is worth no more than waiting. */
export function nextFaceFrom(w: World): Day {
  const since = facedBy(w, w.playerId!).flatMap((c) => (isOurs(w, c) ? [] : facesOf(c).filter(({ personId }) => personId === w.playerId).map((one) => one.since)));
  return since.length === 0 ? w.day : Math.max(w.day, addMonths(Math.max(...since), rules(w).cards.offerMonths));
}

export interface FaceOffer { c: Company; payM: Cents }
/** Who would pay who is played to lend it their face, the most first: the companies that look for somebody in this season, by what they would get from it themselves. None if nobody is interested. */
export function offersFor(w: World, personId: Id, market = faceMarket(w)): FaceOffer[] {
  if (personId !== w.playerId || !isShown(w) || isMinor(w, personId) || nextFaceFrom(w) > w.day) return [];
  const face = faceOf(w, personId), { now } = rules(w).market;
  return market.buyers.flatMap((buyer) => {
    const { c } = buyer;
    if (hash01(w.seed, c.id, FACE_DRAW, market.season) >= now) return [];
    const payM = firstSaid(w, paysM(w, buyer, face, market.season));
    return payM === 0 || !isFree(w, c, face) ? [] : [{ c, payM }];
  }).sort((a, b) => b.payM - a.payM || a.c.id - b.c.id);
}
const isFree = (w: World, c: Company, { id, lent }: Face): boolean =>
  facesOf(c).length < rules(w).faces.most && keptBy(w, c, id, lent) === null && !areTalksShut(w, { kind: 'face', companyId: c.id }, id);

/** Whether a company that has made the player an offer would still sign: it is not theirs, nothing keeps either of the two, and it has something to gain and to pay with. */
export function stillOffers(w: World, companyId: Id | null): boolean {
  const c = companyId === null ? undefined : w.companies[companyId], me = w.playerId!;
  if (c === undefined || isHolding(c) || !isPublic(w) || !isShown(w) || isOurs(w, c) || nextFaceFrom(w) > w.day) return false;
  const face = faceOf(w, me);
  return isFree(w, c, face) && paysM(w, buyerOf(w, c), face) > 0;
}

/** What there is to agree on about a face (bargain.ts): the player pays, out of a company they lead, or is paid by one that is not theirs. Null if there is nothing. */
export function faceMatter(w: World, post: Extract<SoughtPost, { kind: 'face' }>, personId: Id): Matter | null {
  const c = w.companies[post.companyId], talks = talksOf(w, post, personId), since = talks?.since ?? w.day;
  if (c === undefined || isHolding(c) || !isPublic(w)) return null;
  const about = (payM: Cents) => ({ kind: 'advert' as const, post, first: talks?.first ?? { payM, sharesPermille: 0 }, since });
  const worth = (first: Matter['first']): Matter['worth'] => ({ payM }) => (first.payM === 0 ? 1 : payM / first.payM);
  if (personId === w.playerId) {
    const payM = talks?.first.payM ?? offersFor(w, personId).find((one) => one.c === c)?.payM;
    if (payM === undefined || !stillOffers(w, c.id)) return null;
    const matter = about(payM), mine = popularityOf(w, personId), others = everyPerson(w).reduce((n, { id, deathDay, repPublic }) => n + Number(id !== personId && deathDay === null && repPublic >= mine), 0);
    // Whoever is as well known as the player could do as well for it.
    return { ...matter, otherId: c.ceoId, worth: worth(matter.first), others: others / (others + FEW), isPaid: true };
  }
  if (c.ceoId !== w.playerId || !isKnownFace(w, personId) || facesOf(c).length >= rules(w).faces.most) return null;
  const answer = faceAnswer(w, c, personId);
  if (answer.why !== null) return null;
  const matter = about(answer.payM);
  return { ...matter, otherId: personId, worth: worth(matter.first), others: popularityStars(popularityOf(w, personId)) / 5 };
}
/** With so many others as well known, a company has as many ways as not to do without the player. */
const FEW = 5;

// ---- The contract

/** The two have signed: for a year, from today, at that price; it is paid on the first of each month, the last time on its last day. Nothing if they have already. Whoever calls it has seen to it that both may. */
export function signFace(w: World, companyId: Id, personId: Id, feeM: Cents): void {
  const c = w.companies[companyId], { faces } = rules(w);
  if (c === undefined || facesOf(c).length >= faces.most || facesOf(c).some((one) => one.personId === personId) || facedBy(w, personId).length >= faces.most) return;
  if (c.faces === undefined) give(c, 'faces', []);
  c.faces!.push({ personId, feeM, since: w.day, until: addMonths(w.day - ymd(w.day).d + 1, 12 * faces.years), paid: 0 });
  signTalks(w, { kind: 'face', companyId }, personId, null);
  tellPublic(w, 'faceSigned', { name: personName(w, personId) ?? '', feeM }, { personId, companyId, isOurs: isAboutPlayer(w, c, personId) });
}
const isAboutPlayer = (w: World, c: Company, personId: Id): boolean => personId === w.playerId || c.ceoId === w.playerId;

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** What the player may be paid at most a month by a company of theirs to lend it their face. */
export const ownMost = (w: World, c: Company, market = faceMarket(w)): Cents => asksOf(w, w.playerId!, c, market);

/** Why no other face may be looked for, or signed, for a company the player leads; null if one may. */
export const facesBlock = (w: World, c: Company): 'facesFull' | 'noCash' | null => (facesOf(c).length >= rules(w).faces.most ? 'facesFull' : balance(w, c.id) <= 0 ? 'noCash' : null);

const TAKEN: Partial<Record<WhyNot, ErrorCode>> = { alreadyThere: 'faceTaken', faceElsewhere: 'faceTaken', facesEnough: 'faceTaken', worksForRival: 'faceTaken', noDeal: 'talksShut' };

/** The player signs: with a company that pays them; or, for a company of theirs, with somebody else, or as its face themself. */
function sign(w: World, { companyId, personId, feeM }: Extract<PublicCommand, { c: 'signFace' }>): CommandResult {
  const c = w.companies[companyId], me = w.playerId!;
  if (c === undefined) return refuse('notFound');
  if (isHolding(c)) return refuse('notAllowed');
  if (!Number.isSafeInteger(feeM) || feeM < 0) return refuse('invalidAmount');
  if (personId === me && !isOurs(w, c)) {
    if (!isShown(w)) return refuse('noInterest');
    const matter = faceMatter(w, { kind: 'face', companyId }, me);
    if (matter === null) return refuse(isFree(w, c, faceOf(w, me)) ? 'noInterest' : 'faceTaken');
    const says = talksOf(w, { kind: 'face', companyId }, me)?.theirs ?? matter.first;
    if (says.payM !== feeM) return refuse('termsChanged');
  } else {
    if (personId !== me && c.ceoId !== me) return refuse('notAllowed');
    const block = facesBlock(w, c);
    if (block !== null && (block !== 'noCash' || feeM > 0)) return refuse(block);
    if (personId === me) {
      const kept = keptBy(w, c, me, facedBy(w, me));
      if (kept !== null || !isShown(w)) return refuse(kept === null ? 'noInterest' : 'faceTaken');
      if (feeM > ownMost(w, c)) return refuse('ownTooDear');
    } else {
      if (!isKnownFace(w, personId)) return refuse('candidateGone');
      const { payM, why } = faceAnswer(w, c, personId);
      if (why !== null) return refuse(TAKEN[why] ?? 'candidateGone');
      if (payM !== feeM) return refuse('termsChanged');
    }
    if (feeM > 0 && isVoted(w, c, personId)) {
      if (pendingMotions(w, c.id).some(({ kind, status }) => kind === 'face' && status !== 'rejected')) return refuse('alreadyOpen');
      if (rejectedLately(w, c.id, 'face')) return refuse('cooldown');
      signTalks(w, { kind: 'face', companyId }, personId, null);
      openMotion(w, c.id, 'face', me, { personId, feeM });
      return OK;
    }
  }
  signFace(w, companyId, personId, feeM);
  return OK;
}

/**
 * A contract of the world's own, between two that it has made up: that person signs with the one of those companies that would pay them most, for nearly as much as they are worth to it (`NEARLY`), if it is what they ask. It goes on for
 * as long as both want it, as any other. Whether anybody signed. `u`: what is drawn of the price, 0..1.
 */
export function signOfWorld(w: World, personId: Id, companies: readonly Company[], u: number): boolean {
  const market = faceMarket(w), face = faceOf(w, personId, market.lent.get(personId) ?? []);
  if (face.lent.length > 0) return false;
  let best: { c: Company; pays: number } | null = null;
  for (const buyer of market.buyers) {
    const { c } = buyer;
    if (!companies.includes(c) || c.ceoId === personId || keptBy(w, c, personId, face.lent) !== null) continue;
    const pays = paysM(w, buyer, face, market.season);
    if (pays > (best?.pays ?? 0)) best = { c, pays };
  }
  if (best === null) return false;
  const { c, pays } = best, feeM = downTo(Math.max(asksOf(w, personId, c, market), pays * (1 - NEARLY * u)));
  if (feeM === 0 || feeM > pays) return false;
  signFace(w, c.id, personId, feeM);
  facesOf(c).find((one) => one.personId === personId)!.renews = true;
  return true;
}
/** At most so much less than they are worth. */
const NEARLY = 0.2;

/** The deal, if it is there and the player is one of the two. */
const dealWith = (w: World, companyId: Id, personId: Id): { c: Company; deal: FaceDeal } | null => {
  const c = w.companies[companyId], deal = c === undefined ? undefined : facesOf(c).find((one) => one.personId === personId);
  return deal === undefined || !(personId === w.playerId || c!.ceoId === w.playerId) ? null : { c: c!, deal };
};

export function carryOutFaces(w: World, cmd: Exclude<PublicCommand, { c: 'setProfile' }>): CommandResult {
  if (cmd.c === 'signFace') return sign(w, cmd);
  const found = dealWith(w, cmd.companyId, cmd.personId);
  if (found === null) return refuse('notFound');
  const { c, deal } = found;
  if (cmd.c === 'keepFace') {
    if (cmd.renews === true) deal.renews = true;
    else delete deal.renews;
    return OK;
  }
  end(w, c, deal, 'left');
  // Whoever has been left does not begin again the day after, at another price.
  if (deal.personId !== w.playerId || !isOurs(w, c)) shutOff(w, { kind: 'face', companyId: c.id }, deal.personId);
  return OK;
}

// ---- The vote of the others

/** Whether somebody with shares of the company agrees that it pays the player, or a relative of theirs, so much: it brings more than it costs, as any company would reckon it, and a little more or less for the sake of the player. */
export function suitsOthers(w: World, c: Company, m: Pick<Motion, 'kind' | 'payload' | 'proposerId'>, holderId: Id): boolean {
  const { personId, feeM } = m.payload as { personId: Id; feeM: Cents };
  return w.persons[personId] !== undefined && 12 * feeM <= rules(w).market.ofGain * (1 + w.pack.params.bonds.moves.vote * favourOf(w, c, m, holderId)) * gainOf(w, c, personId);
}
/** Whether more than half of the shares of the others would say yes today. */
function othersWould(w: World, c: Company, personId: Id, feeM: Cents): boolean {
  if (feeM === 0 || !isVoted(w, c, personId)) return true;
  const others = Object.entries(othersOf(w, c, [w.playerId!])), m = { kind: 'face' as const, payload: { personId, feeM }, proposerId: w.playerId };
  const [yes, all] = others.reduce(([y, a], [id, shares]) => [y + (suitsOthers(w, c, m, Number(id)) ? shares : 0), a + shares], [0, 0]);
  return 2 * yes > all;
}

/** Signs what the others have voted; why it cannot be done any more, or null. */
export function signVoted(w: World, m: Motion): 'candidateGone' | 'ceoChanged' | null {
  const { personId, feeM } = m.payload as { personId: Id; feeM: Cents }, c = w.companies[m.companyId]!;
  if (m.proposerId !== w.playerId || !isOurs(w, c)) return 'ceoChanged';
  if (w.persons[personId]?.deathDay !== null || isMinor(w, personId) || facesOf(c).length >= rules(w).faces.most || keptBy(w, c, personId, facedBy(w, personId)) !== null) return 'candidateGone';
  signFace(w, c.id, personId, feeM);
  return null;
}

// ---- What becomes of it

function end(w: World, c: Company, deal: FaceDeal, how: PublicTold['faceOver']['how']): void {
  c.faces = facesOf(c).filter((one) => one !== deal);
  // Between two others that it is over is no news: of the world only so much is told (worldPublic.ts).
  if (isAboutPlayer(w, c, deal.personId)) tellPublic(w, 'faceOver', { name: personName(w, deal.personId) ?? '', how }, { personId: deal.personId, companyId: c.id });
}

/** What is paid from today: of what was agreed no more than it is worth to a company of the player's, if it goes to them or to a relative. The player is told the first time. */
function cut(w: World, c: Company, deal: FaceDeal): void {
  const now = isWithin(w, c, deal.personId) ? Math.min(deal.feeM, faceWorth(w, c, deal.personId)) : deal.feeM, isFirst = deal.nowM === undefined;
  if (now === (deal.nowM ?? deal.feeM)) return;
  deal.nowM = now;
  if (isFirst) tellPublic(w, 'faceCut', { name: personName(w, deal.personId) ?? '', feeM: now }, { personId: deal.personId, companyId: c.id });
}

/** Whether it is a company of the world that pays who is played: it goes on at another price (`ofToday`). */
export const isPaidByOthers = (w: World, c: Company, { personId }: Pick<FaceDeal, 'personId'>): boolean => personId === w.playerId && !isOurs(w, c);
/** For another year a company of the world pays who is played what it would offer them today, and never less than it did as long as that is not beyond what it is worth to it: whoever is better known than a year ago need not sign anew for that. */
function ofToday(w: World, c: Company, deal: FaceDeal): void {
  const worth = faceWorth(w, c, deal.personId), feeM = Math.max(firstSaid(w, worth), Math.min(deal.feeM, worth));
  if (feeM === deal.feeM) return;
  deal.feeM = feeM;
  tellPublic(w, 'faceSigned', { name: personName(w, deal.personId) ?? '', feeM }, { personId: deal.personId, companyId: c.id });
}

/** Whether both would go on for another year at that price: the company if it is worth it, whoever leads it but the player, who has said so; and the other if it is not less than they would come for. Of who is played, in a company of the world, the price is that of today (`ofToday`): only whether there is any. */
function goesOn(w: World, c: Company, { personId, feeM }: FaceDeal): boolean {
  const others = facedBy(w, personId).filter((one) => one !== c), isMe = personId === w.playerId;
  if (keptBy(w, c, personId, others) !== null || (isMe && !isShown(w))) return false;
  const asks = asksOf(w, personId, c);
  if (isWithin(w, c, personId) && (feeM > asks || !othersWould(w, c, personId, feeM))) return false;
  if (isMe && !isOurs(w, c)) return faceWorth(w, c, personId) > 0;
  if (c.ceoId !== w.playerId && faceWorth(w, c, personId) < feeM) return false;
  return isMe || asks * (1 - bargainRules(w).room.advert) <= feeM;
}

/**
 * The first of each month, after everybody has been paid: a company below zero pays nobody for this any more; a year that is over is over, or goes on if both want it; and a company of the player's gives them, or a relative, no more than
 * it is worth to it today, whatever was agreed and whoever it was of then (`cut`).
 */
export function stepFaces(w: World): void {
  for (const c of everyCompany(w)) {
    if (c.drawn !== undefined || facesOf(c).length > 0 || isKnownByPlayer(w, c)) countDrawn(w, c);
    if (c.faces === undefined || c.faces.length === 0) continue;
    for (const deal of [...c.faces]) {
      if (deal.feeM > 0 && balance(w, c.id) < 0) end(w, c, deal, 'unpaid');
      else if (deal.until <= w.day) {
        if (deal.renews !== true || !goesOn(w, c, deal)) end(w, c, deal, 'over');
        else {
          deal.until = addMonths(w.day, 12 * rules(w).faces.years);
          if (isPaidByOthers(w, c, deal)) ofToday(w, c, deal);
        }
      } else if (deal.feeM > 0) cut(w, c, deal);
    }
  }
}

/** Of a company that is not of the player's, once whoever is its face has been talked about badly: if it has less to gain from it than it pays, it ends the contract. */
export function endBySaid(w: World, c: Company, personId = w.playerId!): void {
  const deal = facesOf(c).find((one) => one.personId === personId);
  if (deal !== undefined && faceWorth(w, c, deal.personId) < deal.feeM) end(w, c, deal, 'scandal');
}

/** Whom the contracts there are need to find. */
export const namedByFaces = (w: World): Id[] => everyCompany(w).flatMap((c) => facesOf(c).map(({ personId }) => personId));

/** Whoever has died is the face of nobody: the player is told, if it was a company of theirs or them, for who goes on. Once empty the list stays, as that of `Company.effects`. */
export function closeFacesOf(w: World, personId: Id): void {
  for (const c of everyCompany(w)) {
    const deal = c.faces?.find((one) => one.personId === personId);
    if (deal === undefined) continue;
    if (isAboutPlayer(w, c, personId)) end(w, c, deal, 'gone');
    else c.faces = c.faces!.filter((one) => one !== deal);
  }
}

/** A company is about to be no more, closed, broke or bought: the player is told, if they were the face of it. */
export function endFacesAt(w: World, companyId: Id): void {
  const c = w.companies[companyId];
  if (c?.faces === undefined) return;
  for (const deal of c.faces) if (deal.personId === w.playerId) end(w, c, deal, 'gone');
}
