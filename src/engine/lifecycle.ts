/** Birth, yearly dividends, distress and death of companies. */
import { companyCame, companyLeft, everyPerson, isAtWork, tallyOfPosts } from './beside';
import { isMajor } from './careers';
import { handDown, onPayOut, onProceeds } from './books';
import { cancelAllShares, holdersOf, issueShares } from './captable';
import { sectorById } from './datapack';
import { onCompanyEvent } from './fame';
import { foundedOf, keepNothing } from './founded';
import { isHoldingId, newHoldingId } from './holdingIds';
import { keptOf, mostToPayOut, reserveOf } from './holdingMoney';
import { everyCompany, isHolding, throughValue } from './holdings';
import { loosen, withRoom } from './loosen';
import { drawnNameOf, forgetIdentity, freeCompanyName, shownNames } from './identities';
import { openMotion, pendingMotions, voidMotionsOf } from './governance';
import { closeJobsOf } from './jobs';
import { isMinor, isTold, stepsFrom } from './kin';
import { isFamilyKinId, isKinId } from './kinIds';
import { nameTarget } from './knowledge';
import { balance, closeAccount, newId, transfer } from './ledger';
import { birthsFactor, ramp } from './longRun';
import { written } from './marks';
import { addNews, concernsPlayer } from './news';
import { cancelPendingOf, cancelPendingOn } from './pending';
import { createPerson } from './people';
import { noteFailure } from './remembered';
import { chance, pick, randInt, randNormal } from './rng';
import { addRole, clearCompanyRoles } from './roles';
import { onFailure } from './prestige';
import { tellOfferLost } from './purchases';
import { mineIs } from './red';
import { isSpared, noteSavingVote, voidRoundsOf } from './rounds';
import { closeLegacyOn } from './legacy';
import { closeLifeOf } from './lifeEvents';
import { closePublicOf, isPublic } from './publicLife';
import { closeTalksOf } from './bargain';
import { isAllTheirs } from './reshape';
import { closeSetbacksOf } from './setbacks';
import { forgetStory, recordStory } from './story';
import { onBankruptcy } from './success';
import { rejoinTalent, shedOverload } from './team';
import { gainTrait } from './traits';
import { HOLDING_SECTOR, WORLD } from './types';
import type { Cents, Company, Holding, Id, Motion, SavedShape, Tombstone, World } from './types';
import { companyOf, mulDiv } from './util';
import { annualProfit, marketValue } from './valuation';

export const MAX_FOUNDERS = 3;
/** Smallest part of a new company a founder holds: 1 / this. */
const MIN_FOUNDER_PART = 10;
/** Range of the random weights that split the founder shares. */
const MAX_WEIGHT = 1_000;
/** A founder never puts in more than 1 / this of their cash. */
const MAX_CASH_PART = 2;
/** Of who has no product: neither good nor bad. */
const AVERAGE_QUALITY = 0.5;
const QUALITY = { mean: 0.45, sd: 0.2, min: 0.02, max: 0.98 };
/** Names drawn before falling back to numbering one. */
const NAME_ATTEMPTS = 10;

/**
 * How many companies the world still knows, live or ended, were given each name by the game, kept beside the world and never saved:
 * comparing a new name with every company is too slow in a large world.
 */
interface NameCount {
  /** The list the count was made from and its length then: any other change is ours. */
  companyIds: Id[];
  companies: number;
  byName: Map<string, number>;
}

const nameCounts = new WeakMap<World, NameCount>();

const howMany = (w: World) => w.companyIds.length + w.holdingIds.length;

/** The count for the world, made anew if companies came or went without it knowing. */
function namesOf(w: World): Map<string, number> {
  const known = nameCounts.get(w);
  if (known?.companyIds === w.companyIds && known.companies === howMany(w)) {
    return known.byName;
  }
  const byName = new Map<string, number>();
  for (const c of everyCompany(w)) {
    const name = drawnNameOf(w, c);
    byName.set(name, (byName.get(name) ?? 0) + 1);
  }
  for (const key in w.tombstones) {
    const name = drawnNameOf(w, w.tombstones[key]!);
    byName.set(name, (byName.get(name) ?? 0) + 1);
  }
  nameCounts.set(w, { companyIds: w.companyIds, companies: howMany(w), byName });
  return byName;
}

/** Tells the count of names that a company was added to the list of the world, or left it for the ended ones, where it keeps its name. */
function countName(w: World, name: string, change: 1 | -1): void {
  const known = nameCounts.get(w);
  // Out of step already: it will be made anew when next asked for.
  if (known?.companyIds !== w.companyIds || known.companies !== howMany(w) - change) return;
  if (change === 1) known.byName.set(name, (known.byName.get(name) ?? 0) + 1);
  known.companies += change;
}

/** Forgets an ended company: its name is free again. */
export function dropTombstone(w: World, companyId: Id): void {
  const tombstone = w.tombstones[companyId];
  if (tombstone === undefined) return;
  const name = drawnNameOf(w, tombstone);
  delete w.tombstones[companyId];
  forgetIdentity(w, companyId);
  const names = nameCounts.get(w)?.byName;
  const left = (names?.get(name) ?? 0) - 1;
  if (left > 0) names?.set(name, left);
  else names?.delete(name);
}

/** A name the game has given to no company, as far as the world remembers: a link to an ended one leads to nobody else. */
function companyName(w: World): string {
  const { companyPrefix, companySuffix } = w.pack.names;
  const names = namesOf(w);
  const isTaken = (name: string) => names.has(name);
  const draw = () => `${pick(w, companyPrefix)} ${pick(w, companySuffix)}`;
  let name = draw();
  for (let i = 1; i < NAME_ATTEMPTS && isTaken(name); i++) name = draw();
  if (!isTaken(name)) return name;
  let n = 2;
  while (isTaken(`${name} ${n}`)) n++;
  return `${name} ${n}`;
}

/** Random parts of `total`, each at least a tenth of it, adding up to it exactly. */
function splitShares(w: World, total: number, parts: number): number[] {
  const least = Math.ceil(total / MIN_FOUNDER_PART);
  const free = total - parts * least;
  const weights = Array.from({ length: parts }, () => randInt(w, 1, MAX_WEIGHT));
  const sum = weights.reduce((a, b) => a + b, 0);
  const split = weights.map((weight) => least + mulDiv(free, weight, sum).quotient);
  split[0]! += total - split.reduce((a, b) => a + b, 0);
  return split;
}

/** What a company is on its first day, with nobody at its head yet. */
function blankCompany(
  w: World, id: Id, { sectorId, name, quality, ceoId, employees }: { sectorId: string; name: string; quality: number; ceoId: Id; employees: number },
): Company {
  const { country, currency, params } = w.pack;
  return withRoom(loosen<Company>({
    id,
    name,
    sectorId,
    country,
    currency,
    stage: 'idea',
    foundedDay: w.day,
    employees,
    revenueM: 0,
    costsM: 0,
    debt: 0,
    quality,
    polish: 0,
    nameFactor: 1,
    marketView: 1,
    maturity: 0,
    marketShare: 0,
    ceoId,
    ceoSinceDay: w.day,
    ceoPayM: 0,
    course: params.team.courseByStage.idea,
    courseSinceDay: w.day,
    grants: [],
    execs: { finance: null, operations: null, commercial: null, product: null },
    board: null,
    shares: {},
    sharesOutstanding: 0,
    listed: false,
    price: null,
    distressMonths: 0,
    badYears: 0,
    roundsClosed: 0,
    lastFailedRoundDay: null,
    seekingSaleUntil: null,
    pendingMotionIds: [],
    lastRoundId: null,
    history: [],
  }));
}

/** The company as it is on its first day, with a name of its own and somebody at its head; nobody has shares of it yet. */
export function bornCompany(
  w: World, { sectorId, name, drawn = name, quality, ceoId, employees = 1 }:
  { sectorId: string; name: string; drawn?: string; quality: number; ceoId: Id; employees?: number },
): Company {
  const company = blankCompany(w, newId(w), { sectorId, name, quality, ceoId, employees });
  w.companies[company.id] = company;
  companyCame(w, company.id);
  w.companyIds.push(company.id);
  if (name !== drawn) w.identities!.drawnNames[company.id] = drawn;
  countName(w, drawn, 1);
  addRole(w, { personId: ceoId, companyId: company.id, kind: 'ceo', area: null, sinceDay: w.day });
  // Leading a company alone takes all the attention there is: seats held elsewhere go.
  shedOverload(w, ceoId);
  return company;
}

/** A holding as it is on its first day: it has nothing, and nobody has shares of it yet. It takes no id of the world, and draws nothing. */
export function bornHolding(w: World, { name, ceoId, logo }: { name: string; ceoId: Id; logo?: SavedShape }): Company & { holding: Holding } {
  const c: Company & { holding: Holding } = {
    ...blankCompany(w, newHoldingId(w), { sectorId: HOLDING_SECTOR, name, quality: AVERAGE_QUALITY, ceoId, employees: 0 }),
    // As large as what is under it, from the next month on (`stepHoldingsMonth`).
    stage: 'early',
    holding: {
      books: { costBasis: {}, costDay: {}, lossCarry: 0 }, paidIn: 0, taxPaid: 0, earnedM: 0, lastReceived: null, lastPaidOut: null, blockedSince: null, buyout: null, lastBuyout: null,
      ...(logo !== undefined && { logo }),
    },
  };
  w.companies[c.id] = c;
  w.holdingIds.push(c.id);
  countName(w, name, 1);
  addRole(w, { personId: ceoId, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day });
  shedOverload(w, ceoId);
  return c;
}

/** A new company of 1 to 3 living founders; the first one runs it. */
export function foundCompany(w: World, sectorId: string, founders: Id[]): Company {
  const sector = sectorById(w.pack, sectorId);
  if (founders.length < 1 || founders.length > MAX_FOUNDERS) {
    throw new Error(`a company has 1 to ${MAX_FOUNDERS} founders, not ${founders.length}`);
  }
  if (new Set(founders).size !== founders.length) throw new Error('repeated founder');
  for (const id of founders) {
    if (w.persons[id]?.deathDay !== null) throw new Error(`founder ${id} is not a living person`);
  }

  const { params } = w.pack;
  const drawn = companyName(w);
  const name = w.identities === undefined ? drawn : freeCompanyName(w, drawn, shownNames(w));
  const quality = Math.min(QUALITY.max, Math.max(QUALITY.min, randNormal(w, QUALITY.mean, QUALITY.sd)));
  const company = bornCompany(w, { sectorId: sector.id, name, drawn, quality, ceoId: founders[0]!, employees: founders.length });

  const total = params.founderShares;
  const seedCapital = randInt(w, ...params.model.founding.seedCapital);
  splitShares(w, total, founders.length).forEach((shares, i) => {
    const founder = founders[i]!;
    issueShares(w, company.id, founder, shares);
    const due = mulDiv(seedCapital, shares, total).quotient;
    const affordable = Math.max(0, Math.floor(balance(w, founder) / MAX_CASH_PART));
    transfer(w, founder, company.id, Math.min(due, affordable), 'investment');
  });

  company.nameFactor = nameTarget(w, company);

  addNews(w, { kind: 'founded', companyId: company.id, personId: null, data: { name } });
  return company;
}

/** Living people who may found again: not the player, their relatives or who has come into the world for them, no child of a great family, nobody who leads a company or works at the top of one. */
export function possibleFounders(w: World): Id[] {
  // Whoever is told of is kin of the player's or has their family: of the relatives of all the others, who are many, it need not be asked.
  const player = w.playerId === null ? undefined : w.persons[w.playerId], near = new Set(player === undefined ? [] : stepsFrom(w, player.id, Infinity).keys());
  const isTheirs = (id: Id, familyId: Id) => player !== undefined && (near.has(id) || familyId === player.familyId) && isTold(w, id);
  const found: Id[] = [];
  // By ascending id.
  for (const { id, familyId, deathDay, isPlayer } of everyPerson(w)) {
    if (deathDay === null && !isPlayer && id !== w.playerId && !isKinId(id) && !(isFamilyKinId(id) && isMinor(w, id)) && !isTheirs(id, familyId) && !isAtWork(tallyOfPosts(w, id))) found.push(id);
  }
  return found;
}

/** Someone starting out, with the savings they bring. */
function newFounder(w: World): Id {
  const { id } = createPerson(w);
  transfer(w, WORLD, id, randInt(w, ...w.pack.params.model.founding.founderCash), 'seed');
  return id;
}

/** This month's new companies of every sector, more of them when the market mood is good. */
export function stepFoundingMonth(w: World): void {
  const { founding: { sentimentOnFounding, existingFounderProbability }, cycle } = w.pack.params.model;
  const mood = 1 + sentimentOnFounding * w.macro.sentiment;
  // Each existing person founds at most once a month.
  const pool = possibleFounders(w);
  const founder = () => {
    if (pool.length === 0 || !chance(w, existingFounderProbability)) return newFounder(w);
    return pool.splice(randInt(w, 0, pool.length - 1), 1)[0]!;
  };

  for (const sector of w.pack.sectors) {
    const expected = Math.max(0, ((w.scale * sector.foundingRate) / 12) * mood * (1 + cycle.founding * w.markets[sector.id]!.mood) * birthsFactor(w, sector.id));
    const count = Math.floor(expected) + (chance(w, expected % 1) ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const founders = Array.from({ length: randInt(w, 1, MAX_FOUNDERS) }, founder);
      foundCompany(w, sector.id, founders);
    }
  }
}

/** The cash that a dividend must leave in the company: some months of its costs. */
export function dividendReserve(w: World, c: Company): Cents {
  if (isHolding(c)) return reserveOf(w, c);
  return Math.ceil(w.pack.params.model.dividendReserveMonths * c.costsM);
}

/** Cash beyond the reserve that a dividend must not touch. */
function spareCash(w: World, c: Company): Cents {
  return balance(w, c.id) - dividendReserve(w, c);
}

/** That part of last year's profit, as long as the reserve stays in the company; or 0. Of a holding, that part of all it may pay: what it has is there to be paid out, or not. */
export function dividendOf(w: World, c: Company, payout: number): Cents {
  if (isHolding(c)) return Math.floor(payout * mostToPayOut(w, c));
  return Math.max(0, Math.min(Math.floor(payout * annualProfit(c)), spareCash(w, c)));
}

/**
 * What is left to pay of a dividend being voted. A shareholder's proposal must
 * still leave the reserve in the company, however long the vote has taken.
 */
export function dividendDue(w: World, c: Company, m: Motion): Cents {
  const total = m.payload.total!;
  if (isHolding(c)) return Math.min(total, mostToPayOut(w, c));
  return m.proposerId === null ? total : Math.max(0, Math.min(total, spareCash(w, c)));
}

/** What each share gets if the company pays that dividend with the cash it has now. */
export function dividendPerShare(w: World, c: Company, total: Cents): Cents {
  const available = Math.min(total, Math.max(0, balance(w, c.id)));
  return c.sharesOutstanding > 0 ? Math.floor(available / c.sharesOutstanding) : 0;
}

/** What an established company pays out on top of `usual` because it has more cash than it can use; nothing in the first decades. */
export function idleCashDue(w: World, c: Company, usual: Cents): Cents {
  const on = ramp(w);
  if (on === 0) return 0;
  const { cashMonths, cashPart } = w.pack.params.model.long.money;
  const beyond = balance(w, c.id) - usual - Math.ceil(cashMonths * c.costsM);
  return Math.max(0, Math.floor(on * cashPart * beyond));
}

/**
 * Opens a motion to pay out part of the yearly profit of a mature company, as
 * long as the reserve of cash stays in it, and part of the cash it has no use for.
 */
export function maybeProposeDividend(w: World, c: Company): Motion | null {
  if (c.stage !== 'mature') return null;
  const usual = dividendOf(w, c, w.pack.params.model.dividendPayout);
  const total = usual + idleCashDue(w, c, usual);
  if (total === 0) return null;
  const pending = pendingMotions(w, c.id).some(
    (m) => m.kind === 'dividend' && m.status === 'open',
  );
  return pending ? null : openMotion(w, c.id, 'dividend', null, { total });
}

/**
 * Pays the same whole number of cents on every share; the remainder, and any
 * part of `total` the company no longer has, stays in it. Returns the amount per share.
 */
export function payDividend(w: World, companyId: Id, total: Cents, o: { isForced?: true } = {}): Cents {
  const company = companyOf(w, companyId);
  if (!Number.isSafeInteger(total) || total < 0) {
    throw new RangeError(`invalid dividend ${total}`);
  }
  const perShare = dividendPerShare(w, company, total);
  if (perShare === 0) return 0;
  if (isHolding(company)) payFromHolding(w, company, perShare, o);
  else for (const { holderId, shares } of holdersOf(w, companyId)) {
    transfer(w, companyId, holderId, shares * perShare, 'dividend');
    onProceeds(w, holderId, companyId, 'dividend', shares * perShare, 0);
  }
  addNews(w, {
    kind: 'dividend',
    companyId,
    personId: null,
    data: { total: perShare * company.sharesOutstanding, perShare },
  });
  return perShare;
}

/**
 * A holding pays first of what it has earned, which is taxed, and then of what was put in it. It counts as a dividend for who judges it (`discount.noDividend`) only if it is a part
 * of what it has that anybody would notice: a cent every few years is none.
 */
function payFromHolding(w: World, c: Company & { holding: Holding }, perShare: Cents, o: { isForced?: true }): void {
  const total = perShare * c.sharesOutstanding, profit = Math.min(total, Math.max(0, keptOf(w, c)));
  const { leastPaid } = w.pack.params.holding.discount;
  if (total >= leastPaid * throughValue(w, c.id, (one) => marketValue(w, one))) c.holding.lastPaidOut = w.day;
  let ofProfit = 0;
  for (const { holderId, shares } of holdersOf(w, c.id)) {
    const amount = shares * perShare, taxed = mulDiv(amount, profit, total).quotient;
    transfer(w, c.id, holderId, amount, 'dividend');
    ofProfit += taxed;
    onPayOut(w, holderId, c.id, taxed, amount - taxed, o.isForced === true ? { forced: 1 } : {});
  }
  c.holding.paidIn = Math.max(0, c.holding.paidIn - (total - ofProfit));
}

/** Leaves the company's balance at exactly zero: to the holders, or written off. Says how much of it went to the player. */
function settleCash(w: World, companyId: Id): Cents {
  let back = 0;
  const cash = balance(w, companyId);
  if (cash < 0) transfer(w, WORLD, companyId, -cash, 'liquidation');
  const toShare = Math.max(0, cash);
  const { sharesOutstanding } = companyOf(w, companyId);
  for (const { holderId, shares } of holdersOf(w, companyId)) {
    const part = mulDiv(toShare, shares, sharesOutstanding).quotient;
    transfer(w, companyId, holderId, part, 'liquidation');
    // With nothing to share, what they paid is lost.
    onProceeds(w, holderId, companyId, 'liquidation', part, shares);
    if (holderId === w.playerId) back = part;
  }
  transfer(w, companyId, WORLD, balance(w, companyId), 'liquidation');
  closeAccount(w, companyId);
  return back;
}

/** How long somebody has led a company for its failure to change them. */
const LED_DAYS = 365;

/** A failure that weighs changes whoever had led the company for a year at least: of one that had come beyond an idea and its first sales. */
function markFailure(w: World, { ceoId, ceoSinceDay, stage }: Company): void {
  if (stage !== 'idea' && stage !== 'seed' && w.day - ceoSinceDay >= LED_DAYS) gainTrait(w, ceoId, 'temprato', 'failure');
}

/** Removes a company for good, settling everything tied to it; only a tombstone stays. */
export function endCompany(
  w: World,
  companyId: Id,
  fate: Tombstone['fate'],
  acquirerId?: Id,
): void {
  const company = companyOf(w, companyId);
  const { name, sectorId, foundedDay } = company;
  // Asked now: the shares are about to be cancelled.
  const mine = mineIs(w, company);
  const aboutPlayer = concernsPlayer(w, companyId, null) || mine !== null;
  // With what founding it cost, if they did: all they have put in and not had back by selling.
  /** Somebody else had paid for shares they still have: with it goes what they had put in. Not the player through a holding that is all theirs. Written only where it may be talked about. */
  const others = fate === 'bankrupt' && isPublic(w) && Object.keys(foundedOf(w, companyId)?.payers ?? {}).map(Number).some((id) => id !== w.playerId && !(isHoldingId(id) && w.companies[id] !== undefined && isAllTheirs(w, w.playerId!, id)));
  const paid = (w.player?.costBasis[companyId] ?? 0) + (foundedOf(w, companyId)?.cost ?? 0);
  const isAlone = w.playerId !== null && company.shares[w.playerId] === company.sharesOutstanding;

  // While the company still says who was at its top.
  // To close a holding is no fall: what it had goes on in other hands.
  const marks = fate === 'bankrupt' || (fate === 'liquidated' && !isHolding(company)) ? onCompanyEvent(w, company, fate) : [];
  if (fate === 'bankrupt') {
    onBankruptcy(w, company);
    onFailure(w, company);
    markFailure(w, company);
    noteFailure(w, company);
  }
  // First of all what it has open with others, while it can still be given back its own.
  if (isHoldingId(companyId)) cancelPendingOf(w, companyId);
  closeJobsOf(w, { companyId, fate });
  closeSetbacksOf(w, { companyId });
  closeLifeOf(w, { companyId });
  closePublicOf(w, { companyId });
  closeTalksOf(w, { companyId });
  closeLegacyOn(w, companyId);
  cancelPendingOn(w, companyId);
  tellOfferLost(w, companyId);
  voidMotionsOf(w, companyId);
  voidRoundsOf(w, companyId);
  // What it has of others is its holders', before its shares are nothing.
  handDown(w, companyId);
  const back = settleCash(w, companyId);
  cancelAllShares(w, companyId);
  keepNothing(w, companyId);
  clearCompanyRoles(w, company);
  // Those who worked at its top are open to a post elsewhere.
  rejoinTalent(w, company.ceoId);
  for (const exec of Object.values(company.execs)) if (exec !== null) rejoinTalent(w, exec.personId);

  const acquirer: { acquirerId?: Id } = {};
  if (acquirerId !== undefined) acquirer.acquirerId = acquirerId;
  w.tombstones[companyId] = {
    id: companyId, name, sectorId, foundedDay, endedDay: w.day, fate, ...acquirer, ...(isMajor(company) && { major: true as const }),
  };
  delete w.companies[companyId];
  companyLeft(w, companyId);
  forgetStory(w, companyId);
  // A company that buys another goes on: it is part of its story.
  if (acquirerId !== undefined && w.companies[acquirerId] !== undefined) {
    recordStory(w, acquirerId, 'bought', { ref: companyId });
  }
  const ids = isHoldingId(companyId) ? w.holdingIds : w.companyIds;
  ids.splice(ids.indexOf(companyId), 1);
  countName(w, drawnNameOf(w, company), -1);
  const data: Record<string, number | string> = { name };
  if (acquirerId !== undefined) data.acquirerId = acquirerId;
  if (mine !== null && fate === 'bankrupt') Object.assign(data, { mine, lost: paid });
  if (mine !== null && fate === 'liquidated') Object.assign(data, { mine, paid, back, ...(isAlone && { alone: 1 }) });
  if (others) data.others = 1;
  addNews(w, { kind: fate, companyId, personId: null, data: { ...data, ...written(marks) } }, aboutPlayer);
}

/**
 * Counts the months in a row with negative cash; after the grace period the
 * company goes bankrupt, unless new capital may still come (`isSpared`). The months are counted all the same.
 */
export function stepDistressMonth(w: World, c: Company): void {
  if (balance(w, c.id) >= 0) {
    c.distressMonths = 0;
    delete c.savedByVote;
    return;
  }
  c.distressMonths += 1;
  noteSavingVote(w, c);
  if (c.distressMonths < w.pack.params.distressGraceMonths || isSpared(w, c)) return;
  endCompany(w, c.id, 'bankrupt');
}
