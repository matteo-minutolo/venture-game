/** The page of a company, or what is left of it. */
import { isoFromDay, quarterStart } from '../calendar';
import { backFrom } from '../ownDeals';
import { isTheirs } from '../blocs';
import { knowsOfBidFor } from '../board';
import { booksOf, saleRate } from '../books';
import { holdersOf } from '../captable';
import { isByIdea } from '../ideaWorth';
import { paidBy } from '../founded';
import { evenBetween } from '../fairPrice';
import { canPropose, isDecidingExit, isSideOf, pendingMotions, weightOf } from '../governance';
import { mayOwn } from '../holdings';
import { holdsPost } from '../roles';
import { ifSeatLeft, insidePicture, mayTrade } from '../inside';
import { accessOf, employeesSeen, estimate, eyesOn, isInside, nameCounts, stars } from '../knowledge';
import { balance } from '../ledger';
import { tradableToday } from '../listed';
import { sharesForSale } from '../pending';
import { asksForNew } from '../through';
import { age } from '../people';
import { redView } from './red';
import { hash01 } from '../rng';
import { feudIfDismissed } from '../houseTies';
import { asksToRise, leadAsksPart, partThrough } from '../sought';
import { governanceView } from '../teamViews';
import { PUBLIC } from '../types';
import type { Cents, Company, Id, World } from '../types';
import type { ActingView, CompanyView, PositionView } from '../viewTypes';
import { acquirerOf, blockView, heldFor, holderOf, listingView, offerView, roundView, rowOf, stateOf, tradesLeftView } from './common';
import { pactOn } from './estate';
import { foundedView } from './founding';
import { holdingView, ownersOf, saleTaxView, viaOf } from './group';
import { feudView } from './houses';
import { mandateView, NO_MANDATE } from './mandate';
import { agendaViews, asCarriedOut, askedViews, motionView, proposalsView } from './motions';
import { companyNews, foundersOf } from './news';

/** A holder's valuation of a private company is about this much off, either way. */
const HISTORY_BLUR = 1.1;
/** Keeps the draw behind a blurred history apart from other draws with `hash01`. */
const HISTORY_SALT = 3;

/**
 * What the observer's valuation of today implies about the past: the true values
 * times this. It puts the last visible month with a value at today's estimate.
 */
function historyScale(w: World, obs: Id, c: Company, visible: Company['history']): number {
  // On the market everybody knows what it went for.
  if (c.listed) return 1;
  const { low, high } = estimate(w, obs, c, 'valuation');
  const today = Math.sqrt(low * high);
  const anchor = [...visible].reverse().find((p) => p.valuation > 0);
  if (today > 0 && anchor !== undefined) return today / anchor.valuation;
  // Nothing to anchor to: blur by as much as a holder's estimate is off.
  return HISTORY_BLUR ** (2 * hash01(w.seed, obs, c.id, HISTORY_SALT) - 1);
}

/**
 * The accounts of past months, for who is inside and for listed companies; the others see
 * them a quarter late. The true value of each month is never shown: of a listed company
 * it is the price it had, of a private one an estimate.
 */
function historyView(w: World, obs: Id, c: Company): CompanyView['history'] {
  const access = accessOf(w, obs, c);
  if (access === 'outsider') return null;
  const cutoff = isInside(access) ? w.day : quarterStart(w.day);
  const visible = c.history.filter((p) => p.day <= cutoff);
  const scale = historyScale(w, obs, c, visible);
  return visible.map((p) => ({
    dateIso: isoFromDay(p.day),
    revenue: p.revenue,
    profit: p.profit,
    valuation: c.listed && p.valuation === 0 ? null : Math.round(p.valuation * scale),
  }));
}

/** Between what prices a holding of the player may buy from who is on their side (`isHeldToEven`), and what these paid for a share if they do not sell for less (`sellerAccepts`). */
function evenFor(w: World, c: Company, sellerId: Id): { low: Cents; high: Cents; paid?: Cents } {
  const [low, high] = evenBetween(w, c), had = isByIdea(w, c) ? paidBy(w, c.id, sellerId) : null, paid = had === null ? 0 : Math.ceil(had.paid / had.shares);
  return { low, high, ...(paid > low && { paid }) };
}

/** What the player needs to know to trade shares of the company, by themself or through a holding of theirs (`via`). */
function positionView(w: World, obs: Id, c: Company, via?: Id): PositionView | null {
  const state = stateOf(w, obs);
  if (state === null || state.gameOver) return null;
  const holder = via ?? obs, books = booksOf(w, holder) ?? state;
  const shares = c.shares[holder] ?? 0;
  const tradable = c.listed ? tradableToday(w, holder, c) : 0;
  const isHere = (one: { companyId: Id; via?: Id }) => one.companyId === c.id && one.via === via;
  const canSell = (id: Id) => id !== obs && id !== holder && (w.persons[id] !== undefined || w.funds[id] !== undefined);
  return {
    cash: balance(w, holder),
    shares,
    cost: books.costBasis[c.id] ?? 0,
    ...heldFor(w, obs, state, c.id, via),
    lossCarry: books.lossCarry,
    forSale: sharesForSale(w, c.id, holder),
    buyableToday: Math.min(tradable, c.shares[PUBLIC] ?? 0),
    sellableToday: Math.min(tradable, shares),
    sellers: c.listed
      ? []
      : holdersOf(w, c.id)
          .filter(({ holderId }) => canSell(holderId))
          .map((h) => ({ holderId: h.holderId, name: holderOf(w, h.holderId).name, shares: h.shares, ...(w.persons[h.holderId] !== undefined && { isPerson: true }), ...(via !== undefined && isSideOf(w, obs, h.holderId) && { isNear: true as const, even: evenFor(w, c, h.holderId) }) })),
    offers: Object.values(state.offers).filter(isHere).map((o) => offerView(w, o)),
    listings: Object.values(state.listings).filter(isHere).map((l) => listingView(w, obs, l)),
  };
}

/** What there is to know to trade shares of the company with the money of that holding; null if the player does not decide for it. */
export function actingView(w: World, obs: Id, companyId: Id, holdingId: Id): ActingView | null {
  const c = w.companies[companyId], holding = w.companies[holdingId];
  if (c === undefined || holding === undefined || !isTheirs(w, obs, holdingId)) return null;
  const position = positionView(w, obs, c, holdingId);
  const back = (way: 'in' | 'out') => backFrom(w, holdingId, companyId, way), [backIn, backOut] = [back('in'), back('out')];
  return position && {
    ...(backIn !== null && { backIn: isoFromDay(backIn) }), ...(backOut !== null && { backOut: isoFromDay(backOut) }), ...(asksForNew(w, obs, holdingId, companyId) && { asksForNew: true as const }),
    via: viaOf(w, obs, holding), position, openRound: roundView(w, obs, c, holdingId), taxRate: saleRate(w, holdingId, companyId), saleTax: saleTaxView(w, holdingId, companyId), block: mayOwn(w, holdingId, companyId),
  };
}

/** What keeps the player from trading its shares now: the post they have or have just left there, or that they know who is about to offer for it. */
function tradingBlockOf(w: World, obs: Id, c: Company): CompanyView['tradingBlock'] {
  const state = stateOf(w, obs);
  if (state === null || state.gameOver) return null;
  const answer = mayTrade(w, obs, c);
  // What the board has open holds only who has a post there, and in a listed company: for anybody else, what is said of them over, that is the day.
  if (!answer.ok) return blockView(answer.why === 'talk' && !(c.listed && holdsPost(w, obs, c.id)) ? { ...answer, dayIs: 'exact' } : answer);
  return !c.listed && knowsOfBidFor(w, c.id) ? { why: 'purchase', left: false, dayIso: null, dayIs: null } : null;
}

function liveView(w: World, obs: Id, c: Company): CompanyView {
  const holding = holdingView(w, obs, c), owners = ownersOf(w, obs, c);
  const ceo = w.persons[c.ceoId];
  const access = accessOf(w, obs, c);
  const eyes = eyesOn(w, obs, c);
  const employees = employeesSeen(w, eyes, c);
  const row = rowOf(w, obs, c);
  const dismissFeud = obs === w.playerId ? feudView(w, feudIfDismissed(w, c)) : null;
  const red = redView(w, obs, c), pact = pactOn(w, obs, c);
  return {
    status: 'live',
    row,
    growthTrend: row.growthTrend,
    tombstone: null,
    acquirer: null,
    ceo:
      ceo === undefined
        ? null
        : {
            id: ceo.id,
            name: `${ceo.firstName} ${ceo.lastName}`,
            age: age(w, ceo),
          },
    qualityStars: stars(w, eyes, c, 'quality'),
    nameCounts: nameCounts(w, eyes, c),
    insiderStake: w.pack.params.knowledge.holderStarsMinStake,
    access,
    profitY: estimate(w, eyes, c, 'profitY'),
    cash: estimate(w, eyes, c, 'cash'),
    employees: employees.count,
    employeesExact: employees.exact,
    price: c.listed ? c.price : null,
    history: historyView(w, obs, c),
    holders: holdersOf(w, c.id).map(({ holderId, shares }) => ({
      holderId,
      ...holderOf(w, holderId),
      stake: shares / c.sharesOutstanding,
    })),
    founders: foundersOf(w, c),
    openRound: roundView(w, obs, c),
    // Terms of a decision are the business of the shareholders and of who works there.
    openMotions:
      !isInside(access)
        ? []
        : pendingMotions(w, c.id)
            // A board is a room: its open items are for who sits there.
            .filter((m) => m.status === 'open' && (m.body === 'assembly' || weightOf(w, m, obs) > 0))
            .sort(asCarriedOut)
            .map((m) => motionView(w, obs, m)),
    agenda: agendaViews(w, obs, [c.id]),
    dealFrozen: isDecidingExit(w, c.id),
    canPropose: obs === w.playerId && canPropose(w, c.id, obs),
    proposals: proposalsView(w, obs, c.id),
    news: companyNews(w, obs, c.id),
    sharesOutstanding: c.sharesOutstanding,
    position: positionView(w, obs, c),
    governance: governanceView(w, obs, c),
    inside: insidePicture(w, obs, c),
    tradingBlock: tradingBlockOf(w, obs, c),
    ifSeatLeft: tradesLeftView(obs === w.playerId ? ifSeatLeft(w, obs, c) : null),
    asked: askedViews(w, obs, [c.id]),
    ...mandateView(w, obs, c),
    founded: foundedView(w, obs, c),
    ...(dismissFeud !== null && { dismissFeud }),
    ...(obs === w.playerId && leadAsksPart(w, c) && { leadAsksPart: true as const, ...(partThrough(w, c) > 0 && { partThrough: partThrough(w, c) }), ...(Object.values(c.execs).some((exec) => exec !== null && asksToRise(w, c, exec.personId)) && { someAskPart: true as const }) }),
    ...(red !== null && { red }),
    ...(holding !== null && { holding }),
    ...(pact !== null && { pact }),
    ...(owners.length > 0 && { owners }),
  };
}

/** The page of a company, or what is left of it; throws if there never was one. */
export function companyView(w: World, obs: Id, id: Id): CompanyView {
  const company = w.companies[id];
  if (company !== undefined) return liveView(w, obs, company);
  const tombstone = w.tombstones[id];
  if (tombstone === undefined) throw new Error(`unknown company ${id}`);
  return {
    status: 'ended',
    row: null,
    tombstone: { ...tombstone },
    acquirer: acquirerOf(w, tombstone.acquirerId),
    ceo: null,
    qualityStars: null,
    nameCounts: false,
    insiderStake: 0,
    growthTrend: null,
    access: 'outsider',
    profitY: null,
    cash: null,
    employees: 0,
    employeesExact: true,
    price: null,
    history: null,
    holders: [],
    founders: [],
    openRound: null,
    openMotions: [],
    agenda: [],
    dealFrozen: false,
    canPropose: false,
    proposals: proposalsView(w, obs, id),
    news: companyNews(w, obs, id),
    sharesOutstanding: 0,
    position: null,
    governance: null,
    inside: null,
    tradingBlock: null,
    ifSeatLeft: null,
    asked: [],
    ...NO_MANDATE,
    founded: null,
  };
}
