/** What the interface reads of public life (publicLife.ts, faces.ts): the profile of who is played, whom they lend their face to and who would pay for it, who lends theirs to a company they lead, and who is known by everybody. */
import { isOnTable } from '../bargain';
import { everyPerson } from '../beside';
import { isoFromDay } from '../calendar';
import { ifFaceLeft } from '../inside';
import { beliefOf, clashOf, facedBy, facesBlock, facesOf, isPaidByOthers, isVoted, faceMarket, leftFrom, moreFrom, nextFaceFrom, offersFor, ownMost, stillOffers } from '../faces';
import { yearOfGrowth } from '../financials';
import { isHolding } from '../holdings';
import { isRealCompany } from '../identities';
import { openLifeCards } from '../lifeEvents';
import { attentionFor, careFor, followersAt, isPublic, isShown, mayChangeFrom, partsOfMine, popularityOf, popularityStars, pullOfAll, sellsToPublic, towardsBy } from '../publicLife';
import { rolesOf } from '../roles';
import { mainPostOf, personRef } from '../teamViews';
import { PRESENCES } from '../types';
import type { Cents, Company, Day, FaceDeal, Id, Presence, World } from '../types';
import type { Belief, CompanyFacesView, FaceDealView, FaceOfferView, Fit, MoveWhy, PopularityMove, PopularPage, PublicLifeView } from '../viewTypes';
import { annualRevenue } from '../valuation';
import { stateOf, tradesLeftView } from './common';
import { saidOnCompany, talkView } from './talk';

/** Rows given at once; and how many companies are told that would listen to who proposes themself. */
const MOST_AT_ONCE = 100, MOST_LISTENING = 12;
/** From how much of 1 people believe somebody a good deal, or somewhat. */
const BELIEF: readonly [least: number, Belief][] = [[0.6, 'high'], [0.35, 'fair'], [0, 'low']];
export const beliefIn = (credit: number): Belief => BELIEF.find(([least]) => credit >= least)![1];

const companyIn = (w: World, companyId: Id) => { const { name, sectorId } = w.companies[companyId]!; return { companyId, companyName: name, sectorId, ...(isRealCompany(w, companyId) && { isReal: true as const }) }; };
export const faceDealView = (w: World, companyId: Id, { personId, feeM, nowM = feeM, paid, since, until, renews }: FaceDeal): FaceDealView =>
  ({ ...companyIn(w, companyId), person: personRef(w, personId), feeM: nowM, ...(nowM < feeM && { agreedM: feeM }), paid, sinceIso: isoFromDay(since), untilIso: isoFromDay(until), renews: renews === true });

/** What a company that is not theirs offers the player, at so much a month, until that day; and what they should know before they sign. */
export function faceOfferView(w: World, c: Company, payM: Cents, until: Day | null): FaceOfferView {
  const clash = clashOf(w, c);
  return {
    ...companyIn(w, c.id), payM, years: w.pack.params.publicLife.faces.years, untilIso: until === null ? null : isoFromDay(until),
    clash: clash === null ? null : { companyId: clash.id, companyName: clash.name }, beliefAfter: beliefIn(beliefOf(w, w.playerId!, c)),
  };
}

/** From how much of a star popularity is said to go up or down. */
const MOVES = 0.05;
/** Why popularity goes up, or down, as far as it can be told: what counts most first. */
function movesOf(w: World, { companyId, ...parts }: ReturnType<typeof partsOfMine>): PopularityMove[] {
  const all = Object.entries(parts) as [MoveWhy, number][], now = popularityOf(w, w.playerId);
  const goal = 1 - all.reduce((left, [, part]) => left * (1 - Math.min(1, part)), 1), { before, presence } = w.player!.publicLife, { shown } = w.pack.params.publicLife.known;
  const named = (why: MoveWhy) => (why === 'company' && companyId !== null ? { companyName: w.companies[companyId]!.name } : {});
  if (goal > now + MOVES) return all.filter(([, part]) => part >= MOVES).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([why]) => ({ why, way: 'up', ...named(why) }));
  if (goal >= now - MOVES) return [];
  // Of what they were nothing is kept, but for how much they showed themself: that they led a larger company, or were richer, would be a guess.
  return [{ why: before !== undefined && shown[before.presence] > shown[presence] ? 'shown' : 'time', way: 'down' }];
}

/** What being known brings to the largest of the companies they lead that sell to the public. */
function clientsOf(w: World): PublicLifeView['clients'] {
  const led = rolesOf(w, w.playerId!).flatMap(({ kind, companyId }) => (kind === 'ceo' ? w.companies[companyId] ?? [] : []))
    .filter((c) => !isHolding(c) && sellsToPublic(w, c) > w.pack.params.publicLife.clients.others).sort((a, b) => annualRevenue(b) - annualRevenue(a) || a.id - b.id)[0];
  if (led === undefined) return null;
  const { byLead, room } = pullOfAll(w, led), partY = Math.round(1000 * yearOfGrowth(w, led) * Math.min(byLead, room)) / 1000;
  return partY <= 0 ? null : { companyId: led.id, companyName: led.name, partY };
}

/** What they know of the company would bind them still once the contract is ended: told before it is, and left out where there is nothing. */
function tradesIfLeft(w: World, obs: Id, c: Company): Pick<FaceDealView, 'trades'> {
  const trades = tradesLeftView(ifFaceLeft(w, obs, c));
  return trades === null ? {} : { trades };
}

/** Of who is played, and not of who came before them: what these have earned is still counted, but nobody has offered them anything for that. */
function hasHadOffers(w: World): boolean {
  const { lifeLast, publicLife: { earned }, talks = [] } = w.player!, me = w.playerId!;
  return w.pack.lifeEvents.some(({ id, needs }) => needs.includes('offerWaits') && lifeLast[id] !== undefined) || talks.some(({ post, personId }) => post.kind === 'face' && personId === me)
    || facedBy(w, me).some((c) => facesOf(c).some((deal) => deal.personId === me && isPaidByOthers(w, c, deal))) || (earned > 0 && (w.dynasty?.heads.length ?? 1) === 1);
}

/** Null for who is not played. */
export function publicLifeView(w: World, obs: Id): PublicLifeView | null {
  const state = stateOf(w, obs);
  if (state === null) return null;
  const { presence, care, followers, earned, years } = state.publicLife, popularity = popularityOf(w, obs), isOpen = isPublic(w) && !state.gameOver;
  const parts = isOpen ? partsOfMine(w) : null, free = mayChangeFrom(w), onTable = (state.talks ?? []).flatMap((one) => (one.post.kind === 'face' && one.personId === obs && isOnTable(w, one) && isOpen && stillOffers(w, one.post.companyId) ? [{ c: w.companies[one.post.companyId]!, ...one }] : []));
  // An offer that has come as a card of their life waits as much as one that is talked about.
  const onCards = openLifeCards(w).flatMap(({ id, companyId, feeM, deadlineDay }) => (feeM === undefined || companyId === null || w.companies[companyId] === undefined || !isOpen ? [] : [{ ...faceOfferView(w, w.companies[companyId]!, feeM, deadlineDay), cardId: id }]));
  const listening = isOpen ? offersFor(w, obs).filter(({ c }) => !onTable.some((one) => one.c === c) && !onCards.some((one) => one.companyId === c.id)).slice(0, MOST_LISTENING) : [];
  return {
    isOpen: isPublic(w), popularity: popularityStars(popularity), followers, years: years.map(({ day, popularity: then, followers: had }) => ({ iso: isoFromDay(day), popularity: popularityStars(then), followers: had })),
    presence, care, changesIso: free <= w.day ? null : isoFromDay(free),
    choices: PRESENCES.map((one) => ({ presence: one, attention: attentionFor(w, one, 'self'), attentionPaid: attentionFor(w, one, 'paid'), costM: careFor(w, one) })),
    belief: beliefIn(beliefOf(w, obs)),
    deals: facedBy(w, obs).flatMap((c) => facesOf(c).filter(({ personId }) => personId === obs).map((deal) => ({ ...faceDealView(w, c.id, deal), ...(isPaidByOthers(w, c, deal) && { isRepriced: true as const }), ...tradesIfLeft(w, obs, c) }))),
    earned, moves: parts === null ? [] : movesOf(w, parts), towards: Object.fromEntries(PRESENCES.map((one) => [one, parts === null ? 0 : towardsBy(w, one, parts)])) as Record<Presence, number>, restMonths: w.pack.params.publicLife.restMonths, hasHadOffers: hasHadOffers(w), ...(w.pack.params.publicLife.reach === 'player' && { isAdded: true as const }),
    listensIso: isOpen && nextFaceFrom(w) > w.day ? isoFromDay(nextFaceFrom(w)) : null, offers: [...onTable.map(({ c, theirs, until }) => faceOfferView(w, c, theirs.payM, until)), ...onCards], listening: listening.map(({ c, payM }) => faceOfferView(w, c, payM, null)), clients: isOpen ? clientsOf(w) : null, talk: isOpen ? talkView(w, obs) : null,
  };
}

/** From how much of what a sector sells it is said that it sells to the public. */
const SELLS = 0.8;
/** Who is in the advertising of a company that the player leads; null for any other. */
export function companyFacesView(w: World, obs: Id, companyId: Id): CompanyFacesView | null {
  const c = w.companies[companyId], state = stateOf(w, obs);
  if (state === null || state.gameOver || c === undefined || c.ceoId !== obs || isHolding(c) || !isPublic(w)) return null;
  const { faces: { most, years }, clients: { others } } = w.pack.params.publicLife, sold = sellsToPublic(w, c), block = facesBlock(w, c), lent = facedBy(w, obs);
  const sells: Fit = sold >= SELLS ? 'good' : sold > others ? 'fair' : 'little', mayBe = isShown(w) && block !== 'facesFull' && !lent.includes(c) && lent.length < most && !lent.some((one) => one.sectorId === c.sectorId), mine = moreFrom(w, c, obs);
  return {
    sells, most, years, block, deals: facesOf(c).map((deal) => ({ ...faceDealView(w, companyId, deal), more: moreFrom(w, c, deal.personId) })), drawn: Math.round((1000 * (c.drawn ?? 0) * yearOfGrowth(w, c)) / 12) / 1000, said: saidOnCompany(w, obs, c),
    own: mayBe ? { most: ownMost(w, c, faceMarket(w)), more: mine, left: leftFrom(w, c, mine), isVoted: isVoted(w, c, obs) } : null,
    ...(annualRevenue(c) === 0 && { isUnsold: true as const }),
  };
}

/** Those with half a star at least. */
export function popularView(w: World, _obs: Id, offset = 0, limit = MOST_AT_ONCE): PopularPage {
  if (!isPublic(w)) return { total: 0, rows: [], mine: null };
  const all = everyPerson(w).filter(({ deathDay, repPublic }) => deathDay === null && popularityStars(repPublic) > 0).sort((a, b) => b.repPublic - a.repPublic || a.id - b.id);
  const from = Math.max(0, Math.trunc(offset) || 0), rows = all.slice(from, from + Math.min(MOST_AT_ONCE, Math.max(0, Math.trunc(limit) || 0))), mine = all.findIndex(({ id }) => id === w.playerId);
  return {
    total: all.length, mine: mine === -1 ? null : mine + 1,
    rows: rows.map(({ id, repPublic }) => ({ person: personRef(w, id), popularity: popularityStars(repPublic), followers: followersOf(w, id), post: mainPostOf(w, id) })),
  };
}
/** As anybody could count them; of who is played, as many as there are. */
export const followersOf = (w: World, id: Id): number => (id === w.playerId ? w.player!.publicLife.followers : followersAt(w.pack.params.publicLife, popularityOf(w, id)));
