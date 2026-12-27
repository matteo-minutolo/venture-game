/** Groups: who has whom, from the person at the top down to the companies that work, and what the player may do with their holdings. */
import { blocOf, decidedBy, isHeadless, isTheirs, voiceOf } from '../blocs';
import { controllerOf } from '../board';
import { saleTaxOf } from '../books';
import { isoFromDay } from '../calendar';
import { companiesOf, holdersOf, stake } from '../captable';
import { publicWorth } from '../fairPrice';
import { addMoneyTerms } from '../founding';
import { copyOf, previewOf } from '../groupPreview';
import type { GroupChange } from '../groupPreview';
import { isHoldingId } from '../holdingIds';
import { payOutBlock } from '../holdingMoney';
import { discountParts, hasPrivateFor, holdingAttention, holdingsById, isHolding, levelsOver, levelsUnder, mayOwn, moneyPart, ownsPartOf, topHoldings } from '../holdings';
import { isByIdea } from '../ideaWorth';
import { accessOf, estimate, eyesOn, isInside, throughEstimate, worthEstimate } from '../knowledge';
import { isInHand, relativesOf } from '../kin';
import { balance } from '../ledger';
import { dividendOf, payDividend } from '../lifecycle';
import { powerBlock } from '../mandate';
import { askingBlock, mayList, sellsFrom } from '../partners';
import { mayHandOver } from '../playerBooks';
import { sharesForSale } from '../pending';
import { holdingRedOf, isPlayersHolding } from '../red';
import { backFrom, mergerFrom } from '../ownDeals';
import { chargeBlock, giveBlock, isAllTheirs, leastCapital } from '../reshape';
import { asksFrom } from '../through';
import { HOLDING_DEEDS } from '../types';
import type { Cents, Command, Company, Day, ErrorCode, Estimate, Holding, HoldingDeed, Id, World } from '../types';
import { companyOf } from '../util';
import type { DecisionsView, GroupLink, GroupNode, GroupPreview, GroupView, HolderRef, HoldingTermsView, HoldingView, JoinerView, OwnerPath, PayOutView, SaleTaxView, ViaOption } from '../viewTypes';
import { holderOf, stateOf } from './common';

const refOf = (w: World, id: Id): HolderRef => ({ id, ...holderOf(w, id) });
const DAYS_A_YEAR = 365;
const isoOf = (day: Day | null) => (day === null ? null : isoFromDay(day));

/** What a holding costs a year, for itself and for what is directly under it. */
const costOf = (w: World, id: Id): Cents => leastCapital(w, companiesOf(w, id).length);

/** The companies that have shares of it, those that work included. */
const companiesOver = (w: World, c: Company): Id[] => Object.keys(c.shares).map(Number).filter((id) => w.companies[id] !== undefined);

/** Works out something of a company of a group from the same of whoever is over it, each once; what goes round in a circle counts for nothing the second time. */
function fromAbove(work: (id: Id, of: (id: Id) => number) => number): (id: Id) => number {
  const known = new Map<Id, number>();
  const of = (id: Id): number => {
    if (!known.has(id)) {
      known.set(id, 0);
      known.set(id, work(id, of));
    }
    return known.get(id)!;
  };
  return of;
}

/** Of a euro that the company pays out, what is left to that person: each level keeps its tax on it, and they pay theirs. */
function arrivesTo(w: World, personId: Id): (id: Id) => number {
  const { taxRate, holding: { tax } } = w.pack.params;
  return fromAbove((id, of) => companiesOver(w, companyOf(w, id)).reduce(
    (sum, over) => sum + (isHoldingId(over) ? stake(w, id, over) * (1 - tax.dividend) * of(over) : 0), stake(w, id, personId) * (1 - taxRate),
  ));
}

/** What each company has paid all its holders in the last year. */
function dividendsOf(w: World): Map<Id, Cents> {
  const paid = new Map<Id, Cents>();
  for (let i = w.news.length - 1; i >= 0; i--) {
    const { day, kind, companyId, data } = w.news[i]!;
    // Those that fold many into one keep their day, but are never of the last year.
    if (w.day - day >= DAYS_A_YEAR) break;
    if (kind === 'dividend' && companyId !== null) paid.set(companyId, (paid.get(companyId) ?? 0) + Number(data.total));
  }
  return paid;
}

/** Everything under a company, itself first, with the longest way down to each. */
function levelsFrom(w: World, rootId: Id): Map<Id, number> {
  const levels = new Map<Id, number>();
  const visit = (id: Id, level: number, over: readonly Id[]): void => {
    if (over.includes(id) || (levels.get(id) ?? -1) >= level) return;
    levels.set(id, level);
    for (const under of companiesOf(w, id)) visit(under, level + 1, [...over, id]);
  };
  visit(rootId, 0, []);
  return levels;
}

function drawGroup(w: World, obs: Id, rootId: Id, paid: Map<Id, Cents>, arrives: (id: Id) => number): GroupView {
  const levels = levelsFrom(w, rootId), voice = voiceOf(w, rootId);
  const nodes = [...levels].map(([id, level]): GroupNode => {
    const c = companyOf(w, id), eyes = eyesOn(w, obs, c);
    // Asked of who decides, and never worked out from what they have: one may lead without a share, and have half and decide nothing.
    const decides = isHolding(c) ? voiceOf(w, id) : controllerOf(blocOf(w, c), c.sharesOutstanding);
    const known = decides === null || isHoldingId(decides) ? null : decides;
    return {
      id, name: c.name, isHolding: isHolding(c), sectorId: isHolding(c) ? null : c.sectorId, level,
      votes: voice === null || c.sharesOutstanding === 0 ? 0 : decidedBy(w, c, voice) / c.sharesOutstanding, money: voice === null ? 0 : moneyPart(w, voice, id), mine: moneyPart(w, obs, id),
      decides: known === null ? null : refOf(w, known), isMine: known === obs,
      others: holdersOf(w, id).filter(({ holderId }) => !levels.has(holderId)).map(({ holderId, shares }) => ({ ...refOf(w, holderId), part: shares / c.sharesOutstanding })),
      value: estimate(w, eyes, c, 'valuation'), through: isHolding(c) ? throughEstimate(w, obs, c) : null, cash: estimate(w, eyes, c, 'cash'),
      dividendY: accessOf(w, obs, c) === 'outsider' ? null : paid.get(id) ?? 0, arrives: arrives(id),
      costY: isHolding(c) ? costOf(w, id) : null, listed: c.listed,
      blockedSinceIso: isHolding(c) && c.holding.blockedSince !== null ? isoFromDay(c.holding.blockedSince) : null,
    };
  }).sort((a, b) => a.level - b.level || a.id - b.id);
  const links = nodes.flatMap(({ id }) => companiesOf(w, id).map((companyId): GroupLink => ({ ownerId: id, companyId, shares: w.companies[companyId]!.shares[id]!, part: stake(w, companyId, id) })));
  links.sort((a, b) => a.ownerId - b.ownerId || a.companyId - b.companyId);
  return { voice: voice === null ? null : refOf(w, voice), meId: stateOf(w, obs) === null ? null : obs, rootId, nodes, links };
}

/** The highest holdings that lead down to it; itself, if it is one of them. */
function topsOver(w: World, companyId: Id): Id[] {
  if (w.companies[companyId] === undefined || w.holdingIds.length === 0) return [];
  return topHoldings(w).map(({ id }) => id).filter((id) => levelsFrom(w, id).has(companyId));
}

/** The group that company is of; null if it is of none, or no more. Of several, that in which the player has most, and then the largest. */
export function groupView(w: World, obs: Id, companyId: Id): GroupView | null {
  const tops = topsOver(w, companyId).sort((a, b) => moneyPart(w, obs, b) - moneyPart(w, obs, a) || levelsUnder(w, b) - levelsUnder(w, a) || a - b);
  return tops[0] === undefined ? null : drawGroup(w, obs, tops[0], dividendsOf(w), arrivesTo(w, obs));
}

/** Every group the player has a part of through a holding, or decides for: these first, and then by what is theirs. */
export function groupsView(w: World, obs: Id): GroupView[] {
  if (stateOf(w, obs) === null || w.holdingIds.length === 0) return [];
  const isIn = (id: Id) => isHoldingId(id) && ((w.companies[id]!.shares[obs] ?? 0) > 0 || voiceOf(w, id) === obs);
  const tops = topHoldings(w).filter(({ id }) => [...levelsFrom(w, id).keys()].some(isIn));
  if (tops.length === 0) return [];
  const paid = dividendsOf(w), arrives = arrivesTo(w, obs);
  const order = ({ rootId }: GroupView) => moneyPart(w, obs, rootId) * publicWorth(w, companyOf(w, rootId));
  const isMine = ({ voice }: GroupView) => Number(voice?.id === obs);
  return tops.map(({ id }) => drawGroup(w, obs, id, paid, arrives)).sort((a, b) => isMine(b) - isMine(a) || order(b) - order(a) || a.rootId - b.rootId);
}

/** The holdings in which the other half has named a price to the player, and waits for them; soonest to end first. */
export const buyoutsAwaiting = (w: World, obs: Id): (Company & { holding: Holding })[] =>
  (stateOf(w, obs)?.gameOver ?? true ? [] : holdingsById(w).filter(({ holding }) => holding.buyout?.toId === obs).sort((a, b) => a.holding.buyout!.until - b.holding.buyout!.until || a.id - b.id));

export const buyoutViews = (w: World, obs: Id): NonNullable<DecisionsView['buyouts']> => buyoutsAwaiting(w, obs).map(({ id, name, holding: { buyout } }) => ({
  companyId: id, companyName: name, by: refOf(w, buyout!.byId), pricePerShare: buyout!.pricePerShare, untilIso: isoFromDay(buyout!.until), daysLeft: buyout!.until - w.day,
}));

const isEmpty = (w: World, holdingId: Id): boolean => companiesOf(w, holdingId).length === 0;

/** Why the player may not do that with the holding now, as far as it does not depend on with what; null if they may. */
function deedBlock(w: World, obs: Id, c: Company & { holding: Holding }, deed: HoldingDeed): ErrorCode | null {
  const has = (c.shares[obs] ?? 0) > 0;
  switch (deed) {
    case 'contribute':
      return chargeBlock(w, obs, c.id);
    case 'handUp':
    case 'merge':
      return chargeBlock(w, obs, c.id) ?? (deed === 'handUp' && isEmpty(w, c.id) ? 'nothingInside' : null);
    case 'dissolve':
      return !has && voiceOf(w, c.id) !== obs ? 'notInCharge' : hasPrivateFor(w, c) ? 'hasPrivate' : null;
    case 'branch':
      return !has ? 'notInCharge' : c.shares[obs] === c.sharesOutstanding ? 'nobodyElse' : isEmpty(w, c.id) ? 'nothingInside' : null;
    case 'buyout':
      return !has ? 'notInCharge' : c.shares[obs] === c.sharesOutstanding ? 'nobodyElse' : c.holding.blockedSince === null ? 'inAgreement' : c.holding.buyout !== null ? 'alreadyOpen'
        : c.holding.lastBuyout !== null && w.day - c.holding.lastBuyout < w.pack.params.holding.buyout.everyDays ? 'namedLately' : null;
    case 'list':
      return chargeBlock(w, obs, c.id) ?? (c.listed ? null : mayList(w, c));
  }
}

function redHolding(w: World, obs: Id, c: Company): HoldingView['red'] {
  const red = obs === w.playerId && isPlayersHolding(w, c) ? holdingRedOf(w, c) : null;
  if (red === null) return null;
  const { day, ...rest } = red, payers = companiesOf(w, c.id).filter((id) => powerBlock(w, obs, id, 'dividend') === null);
  return { ...rest, dayIso: isoFromDay(day), dividendFrom: payers.map((companyId) => ({ companyId, name: companyOf(w, companyId).name })) };
}

/** What would change for the player on the day the holding were listed (`executeIpo`). */
function ifListedView(w: World, obs: Id, c: Company): HoldingView['ifListed'] {
  const { float } = w.pack.params.holding.listing, before = moneyPart(w, obs, c.id);
  return {
    float, before, after: before * (1 - float), hasPrivate: companiesOf(w, c.id).some((id) => !companyOf(w, id).listed),
    staysMine: voiceOf(w, c.id) === obs && 2 * decidedBy(w, c, obs) * (1 - float) > c.sharesOutstanding,
  };
}

/** What the page of a holding has besides; null for a company that works. */
export function holdingView(w: World, obs: Id, c: Company): HoldingView | null {
  if (!isHolding(c)) return null;
  const { books, paidIn, taxPaid, lastPaidOut, blockedSince, buyout } = c.holding, isIn = isInside(accessOf(w, obs, c));
  const { base, levels, minority, noDividend, total } = discountParts(w, c);
  const isParty = buyout !== null && (isIn || buyout.byId === obs || buyout.toId === obs);
  return {
    isMine: voiceOf(w, c.id) === obs, isHeadless: isHeadless(w, c), isAlone: isAllTheirs(w, obs, c.id), through: throughEstimate(w, obs, c), worthToMe: (c.shares[obs] ?? 0) > 0 ? worthEstimate(w, obs, obs, c) : null,
    discount: { base, levels, minority, noDividend, total },
    owned: companiesOf(w, c.id).map((companyId) => {
      const one = companyOf(w, companyId), part = stake(w, companyId, c.id), { low, high, exact } = estimate(w, eyesOn(w, obs, one), one, 'valuation');
      return {
        companyId, name: one.name, isHolding: isHolding(one), shares: one.shares[c.id]!, part, value: { low: Math.floor(part * low), high: Math.ceil(part * high), exact }, cost: isIn ? books.costBasis[companyId] ?? 0 : null,
      };
    }).sort((a, b) => Number(b.isHolding) - Number(a.isHolding) || b.value.low + b.value.high - a.value.low - a.value.high || a.companyId - b.companyId),
    costY: isIn ? costOf(w, c.id) : null, paidIn: isIn ? paidIn : null, taxPaid: isIn ? taxPaid : null, lastPaidOutIso: isIn ? isoOf(lastPaidOut) : null, blockedSinceIso: isoOf(blockedSince),
    buyout: !isParty ? null : {
      by: refOf(w, buyout.byId), to: refOf(w, buyout.toId), pricePerShare: buyout.pricePerShare, untilIso: isoFromDay(buyout.until), mine: buyout.byId === obs ? 'asked' : buyout.toId === obs ? 'answers' : null,
      sharesBy: c.shares[buyout.byId] ?? 0, sharesTo: c.shares[buyout.toId] ?? 0,
    },
    addMoney: (c.shares[obs] ?? 0) > 0 && obs === w.playerId ? addMoneyTerms(w, obs, c) : null,
    red: redHolding(w, obs, c), sellsFrom: sellsFrom(w, c),
    over: Object.keys(c.shares).map(Number).filter(isHoldingId).map((holdingId) => ({ holdingId, name: companyOf(w, holdingId).name })),
    mergeWith: holdingsById(w).filter(({ id }) => id !== c.id && chargeBlock(w, obs, id) === null && !ownsPartOf(w, id, c.id) && !ownsPartOf(w, c.id, id)).map(({ id, name }) => ({ holdingId: id, name })),
    ifListed: c.listed ? null : ifListedView(w, obs, c),
    deeds: Object.fromEntries(HOLDING_DEEDS.map((deed) => [deed, deedBlock(w, obs, c, deed)])) as HoldingView['deeds'],
  };
}

/** No more ways than these are told, nor looked for: where everybody has a part of everybody there are thousands. */
const MOST_WAYS = 6, MOST_LOOKED = 400;

/** Who has the company through holdings, up to who is at the top: a person, a fund or the public, the largest part first. */
export function ownersOf(w: World, _obs: Id, c: Company): OwnerPath[] {
  if (w.holdingIds.length === 0) return [];
  const all: { ids: Id[]; part: number }[] = [];
  let looked = 0;
  const climb = (id: Id, below: Id[], part: number): void => {
    for (const { holderId, shares } of holdersOf(w, id)) {
      if (++looked > MOST_LOOKED || below.includes(holderId)) return;
      const theirs = part * (shares / companyOf(w, id).sharesOutstanding);
      if (w.companies[holderId] !== undefined) climb(holderId, [holderId, ...below], theirs);
      else if (below.some(isHoldingId)) all.push({ ids: [holderId, ...below], part: theirs });
    }
  };
  climb(c.id, [], 1);
  return all.sort((a, b) => b.part - a.part).slice(0, MOST_WAYS).map(({ ids, part }) => ({ path: ids.map((id) => refOf(w, id)), part }));
}

/** Why the holding would pay that much on a gain, if it sold shares of the company today. */
export function saleTaxView(w: World, holdingId: Id, companyId: Id): SaleTaxView {
  const { why, fromDay } = saleTaxOf(w, holdingId, companyId), { taxRate, holding: { tax } } = w.pack.params;
  return { why, fromIso: isoOf(fromDay), low: tax.sale, high: taxRate, leastPart: tax.leastPart };
}

/** What a holding would pay today, if it were asked for that part of all it may: done on a copy by who does it, and read there. */
export function payOutView(w: World, obs: Id, holdingId: Id, payout: number): PayOutView | null {
  const c = w.companies[holdingId];
  if (c === undefined || !isHolding(c) || stateOf(w, obs) === null || !isInside(accessOf(w, obs, c)) || payOutBlock(w, c) !== null) return null;
  const copy = copyOf(w), before = balance(w, c.id), those = holdersOf(w, c.id).map(({ holderId }) => holderId).filter((id) => id === obs || isTheirs(w, obs, id));
  const taxOf = (one: World, id: Id): Cents => (id === obs ? one.player!.taxPaidTotal : one.companies[id]!.holding!.taxPaid);
  if (payDividend(copy, c.id, dividendOf(copy, copy.companies[c.id]!, payout)) === 0) return null;
  const keeps = balance(copy, c.id);
  return {
    total: before - keeps, keeps,
    to: those.map((id) => {
      const net = balance(copy, id) - balance(w, id), tax = taxOf(copy, id) - taxOf(w, id);
      return { id, name: holderOf(w, id).name, isMe: id === obs, gross: net + tax, tax, net };
    }),
  };
}

/** The holdings through which the player may act, the highest first. */
export function viaView(w: World, obs: Id): ViaOption[] {
  if (stateOf(w, obs)?.gameOver ?? true) return [];
  return holdingsById(w).filter(({ id, holding }) => holding.blockedSince === null && isTheirs(w, obs, id)).sort((a, b) => levelsOver(w, a.id) - levelsOver(w, b.id) || a.id - b.id).map((c) => viaOf(w, obs, c));
}

export const viaOf = (w: World, obs: Id, c: Company): ViaOption => ({ holdingId: c.id, name: c.name, cash: balance(w, c.id), boardFrom: isAllTheirs(w, obs, c.id) ? null : asksFrom(w, c) });

/** As many as are worth choosing among. */
const MOST_JOINERS = 40;
/** Whoever answers to the player is not further than this. */
const KIN_STEPS = 6;

/** Who may be asked to put their shares in that holding: relatives with whatever they have, and whoever has with the player a part of what is in it. */
export function joinersView(w: World, obs: Id, holdingId: Id): JoinerView[] {
  const holding = w.companies[holdingId];
  if (stateOf(w, obs) === null || holding === undefined || !isTheirs(w, obs, holdingId)) return [];
  const inside = [...levelsFrom(w, holdingId).keys()].filter((id) => id !== holdingId).flatMap((id) => holdersOf(w, id).map(({ holderId }) => [holderId, id] as const));
  const relatives = relativesOf(w, obs, KIN_STEPS).filter((id) => id !== obs && isInHand(w, id));
  const pairs = [...relatives.flatMap((id) => companiesOf(w, id).map((companyId) => [id, companyId] as const)), ...inside.filter(([id]) => w.persons[id] !== undefined && !relatives.includes(id))];
  return pairs.flatMap(([personId, companyId]): JoinerView[] => {
    const c = companyOf(w, companyId), shares = c.shares[personId]!;
    if (askingBlock(w, obs, { c: 'askToJoin', holdingId, personId, companyId, shares, newShares: 0 }) !== null || mayOwn(w, holdingId, companyId) !== null) return [];
    const part = shares / c.sharesOutstanding, { low, high, exact } = estimate(w, eyesOn(w, obs, c), c, 'valuation');
    return [{ person: { id: personId, name: holderOf(w, personId).name }, isRelative: relatives.includes(personId), companyId, companyName: c.name, shares, part, value: { low: Math.floor(part * low), high: Math.ceil(part * high), exact } }];
  }).sort((a, b) => Number(b.isRelative) - Number(a.isRelative) || b.value.high - a.value.high || a.companyId - b.companyId || a.person.id - b.person.id).slice(0, MOST_JOINERS);
}

/** What it takes to found one, on top or under that one; null for whoever does not play, or does not decide for that one. */
export function holdingTermsView(w: World, obs: Id, underId: Id | null = null): HoldingTermsView | null {
  const state = stateOf(w, obs);
  if (state === null || state.gameOver || (underId !== null && chargeBlock(w, obs, underId) !== null)) return null;
  const isShared = underId !== null && !isAllTheirs(w, obs, underId);
  const giver = underId ?? obs, { costBasis } = underId === null ? state : w.companies[underId]!.holding!.books, over = underId === null ? 0 : levelsOver(w, underId);
  const { foundingCost, costY, perCompanyY, attention, maxLevels, tax, discount } = w.pack.params.holding;
  const isLeading = holdingsById(w).some((c) => c.ceoId === obs && holdingAttention(w, obs, c) > 0);
  return {
    mother: underId === null ? null : { id: underId, name: companyOf(w, underId).name, isShared }, saleTax: tax.sale, leastPart: tax.leastPart, personTax: w.pack.params.taxRate,
    cost: foundingCost, costY, perCompanyY, leastCapital: leastCapital(w, 0), attention: isLeading ? 0 : attention, maxLevels, dividendTax: tax.dividend, cash: balance(w, obs),
    discount: { least: discount.base, most: discount.most },
    companies: (isShared ? [] : companiesOf(w, giver)).map((companyId) => {
      const c = companyOf(w, companyId), held = c.shares[giver]!, may = Math.max(0, (underId === null ? mayHandOver(w, c) : held) - sharesForSale(w, companyId, giver)), shares = may === 0 ? held : may;
      return {
        companyId, name: c.name, isHolding: isHolding(c), shares, part: shares / c.sharesOutstanding, perShare: Math.round(publicWorth(w, c) / c.sharesOutstanding), cost: Math.round(((costBasis[companyId] ?? 0) * shares) / held),
        block: giveBlock(w, giver, companyId, shares) ?? (isByIdea(w, c) ? 'stillAnIdea' : null) ?? (over + levelsUnder(w, companyId) >= maxLevels ? 'tooManyLevels' : null),
      };
    }).sort((a, b) => Number(b.isHolding) - Number(a.isHolding) || b.perShare * b.shares - a.perShare * a.shares || a.companyId - b.companyId),
  };
}

/** What all that the player has is worth to them, but for debts: as they would read it on the page of what they own. */
function worthOfAll(w: World, obs: Id): Estimate {
  const cash = balance(w, obs);
  let [low, high] = [cash, cash], exact = true;
  for (const id of companiesOf(w, obs)) {
    const c = companyOf(w, id), theirs = worthEstimate(w, obs, obs, c), part = stake(w, id, obs);
    low += part * theirs.low;
    high += part * theirs.high;
    exact &&= theirs.exact;
  }
  return { low: Math.round(low), high: Math.round(high), exact };
}

/** Of which companies the player has more or fewer shares in person than before. */
function handsOf(w: World, after: World, obs: Id): GroupPreview['hands'] {
  const ids = [...new Set([...companiesOf(w, obs), ...companiesOf(after, obs)])], held = (one: World, id: Id) => one.companies[id]?.shares[obs] ?? 0;
  return ids.filter((id) => held(w, id) !== held(after, id)).map((companyId) => {
    const [was, will] = [w.companies[companyId], after.companies[companyId]];
    return { companyId, name: (will ?? was)!.name, before: held(w, companyId), after: held(after, companyId), whole: was?.sharesOutstanding ?? 0, wholeAfter: will?.sharesOutstanding ?? 0 };
  });
}

/** The holdings that are the player's alone, and would not be any more. */
const openedOf = (w: World, after: World, obs: Id): GroupPreview['opened'] => w.holdingIds.filter((id) => after.companies[id] !== undefined && isAllTheirs(w, obs, id) && !isAllTheirs(after, obs, id))
  .map((holdingId) => ({ holdingId, name: companyOf(w, holdingId).name, hasBoard: after.companies[holdingId]!.board !== null }));

const CHANGES: readonly Command['c'][] = ['foundHolding', 'contribute', 'handUp', 'mergeHoldings', 'dissolveHolding', 'takeBranch', 'askToJoin'];

/** From which day the shares of that command may go back where they came from. */
function backIsoOf(w: World, cmd: Command): { backIso?: string } {
  const day = cmd.c === 'contribute' ? backFrom(w, cmd.holdingId, cmd.companyId, 'in') : cmd.c === 'takeBranch' ? backFrom(w, cmd.holdingId, cmd.subId, 'out') : cmd.c === 'mergeHoldings' ? mergerFrom(w, cmd.fromId, cmd.intoId) : null;
  return day === null ? {} : { backIso: isoFromDay(day) };
}

/** What that command would make of the group; null for whoever does not play, or if it changes none. */
export function groupPreviewView(w: World, obs: Id, cmd: Command): GroupPreview | null {
  const state = stateOf(w, obs);
  if (state === null || state.gameOver || !CHANGES.includes(cmd.c)) return null;
  const { block, newShares, cash, fees, topUp, tax, taxPutOff, asks, dealDay, after } = previewOf(w, obs, cmd as GroupChange);
  const worthBefore = worthOfAll(w, obs);
  return {
    refusal: block, before: groupsView(w, obs), after: after === null ? null : groupsView(after, obs), newShares: after === null ? null : newShares, cash, fees, topUp: topUp && { ...topUp, name: companyOf(w, topUp.holdingId).name }, tax, taxPutOff,
    ...(dealDay !== null && { dealDay: { fromIso: isoOf(dealDay.day), fromIs: dealDay.dayIs, lastIso: isoOf(dealDay.lastDay), untilIso: null } }),
    ...(block === 'dealtLately' && backIsoOf(w, cmd)),
    hands: after === null ? [] : handsOf(w, after, obs), opened: after === null ? [] : openedOf(w, after, obs),
    worthBefore, worthAfter: after === null ? worthBefore : worthOfAll(after, obs), asks: asks.map(({ holdingId, rule }) => ({ holdingId, name: companyOf(w, holdingId).name, rule })),
  };
}
