/**
 * Founding a company: what it costs, how good the idea is, who would lead it, how long the founder may not
 * sell, what the company counts for, and its end. All that is a founder's own is here; for the rest a founded
 * company lives by the rules of the others. Nothing here takes a number from the generator of the world.
 */
import { likingSeen } from './bonds';
import { abilityOf, averageAbility } from './abilities';
import { agreedWith, areTalksShut, signTalks } from './bargain';
import { syncBoard } from './board';
import { addMonths, monthsBetween, ymd } from './calendar';
import { companiesOf, issueShares, multiplyShares } from './captable';
import type { FounderParams, Sector } from './datapack';
import { monthlyBurn, monthlyCosts, runwayMonths, wantedStaff } from './financials';
import { dearestPaid, foundedOf, keepPowers } from './founded';
import { holdingCostsM, isHolding } from './holdings';
import { pendingMotions } from './governance';
import { isNameTaken } from './identities';
import { askersOf, isByIdea, putIn } from './ideaWorth';
import type { Asker } from './ideaWorth';
import { matchingInvestors } from './investors';
import type { JobPreview } from './jobs';
import { decidedBy, voiceOf } from './blocs';
import { abilityStars, estimate, eyesOn, middle, nameTarget, usualEstimate } from './knowledge';
import { onMoneyIn, onPurchase } from './books';
import { dearestEven } from './fairPrice';
import { balance, transfer } from './ledger';
import { bornCompany, endCompany } from './lifecycle';
import { isLogoShape } from './logoShape';
import { monthsPaid } from './moneyAhead';
import type { MoneyMonths } from './moneyAhead';
import { addNews } from './news';
import { EXEC_AREAS } from './pay';
import { cancelPendingOn } from './pending';
import { isTooEarly, putEarly } from './placing';
import { giveAway } from './playerBooks';
import { proposalBlock } from './proposals';
import { noteRescue } from './remembered';
import { hash01 } from './rng';
import { hasOpenRound, isRoundOpen, openRoundPrice, withdrawNeedless } from './rounds';
import { attentionOf, focusOf, rolesOf, weighsOn } from './roles';
import { studiedYears } from './study';
import { isInOwnHands } from './success';
import { leaveFor, noteWish, soughtProblem } from './sought';
import type { Place } from './sought';
import { appeal, giveFromPool, isOpenToPosts, leaveTalent, standingFor, withinReach } from './team';
import { publicLever } from './traits';
import { WORLD } from './types';
import type {
  AddMoneyBlock,
  Cents, CommandResult, Company, ErrorCode, FoundingCommand, Id, InvestorProfile, LeadOffer, SavedShape, Stage, World,
} from './types';

export { foundedOf, founderLock } from './founded';
export { askersOf, firstMoney, foundedValue, interestIn, noteBuyer, noteGrown, noteWork, offeredValue, putIn, valueOf } from './ideaWorth';

/** Keep what is drawn here apart from the other draws about the same person: the luck of the years, who is asked, what they lean to. */
const LUCK_DRAW = 26, LEADER_DRAW = 27, LEANING_DRAW = 28;
const DAYS_PER_YEAR = 365.25;

/** The numbers of who founds. */
export const founderRules = (w: World): FounderParams => w.pack.params.founder;

const sectorOf = (w: World, sectorId: string): Sector | undefined => w.pack.sectors.find(({ id }) => id === sectorId);

/** The least that may be put in to found a company of the sector. */
export function minCapital(w: World, sectorId: string): Cents {
  const [rules, sector] = [founderRules(w), sectorOf(w, sectorId)];
  if (sector === undefined) return 0;
  const { base, perIntensity, roundTo } = rules.minCapital;
  return Math.round((base * (1 + perIntensity * sector.capitalIntensity)) / roundTo) * roundTo;
}

const [NAME_SHORTEST, NAME_LONGEST] = [2, 32];

/** Why a company may not be called that; null if it may. The name is taken without the spaces around it. */
export function nameProblem(w: World, name: string): 'invalidName' | 'nameTaken' | null {
  if (typeof name !== 'string') return 'invalidName';
  const shown = name.trim();
  const { length } = [...shown];
  if (length < NAME_SHORTEST || length > NAME_LONGEST || !/[\p{L}\p{N}]/u.test(shown)) return 'invalidName';
  // What nobody sees would make two names out of one, or write a name backwards; accents without end would cover the lines around it.
  if (/\p{C}|\p{Default_Ignorable_Code_Point}|\p{M}{3}/u.test(shown)) return 'invalidName';
  return isNameTaken(w, shown) ? 'nameTaken' : null;
}

/**
 * Years, with their fractions, of the posts the player has and had in companies of the sector that the world still knows, and of courses about it.
 * A day counts once, however many posts it was spent at: seats collected side by side teach a sector no sooner.
 */
export function sectorYears(w: World, playerId: Id, sectorId: string): number {
  const isThere = (companyId: Id) => (w.companies[companyId] ?? w.tombstones[companyId])?.sectorId === sectorId;
  const spans = [
    ...rolesOf(w, playerId).map(({ companyId, sinceDay }) => ({ companyId, from: sinceDay, to: w.day })),
    ...(w.careers[playerId] ?? []),
  ].filter(({ companyId }) => isThere(companyId)).sort((a, b) => a.from - b.from);
  let [days, counted] = [0, -Infinity];
  for (const { from, to } of spans) {
    days += Math.max(0, to - Math.max(from, counted));
    counted = Math.max(counted, to);
  }
  return days / DAYS_PER_YEAR + studiedYears(w, playerId, sectorId);
}

/** The stages at which a company still takes from its founder what the next idea would need; not `lock.stages`, which say when they may sell and may be tuned apart. */
const YOUNG: readonly Stage[] = ['idea', 'seed'];

/**
 * How good the idea of a company founded today would be, 0..1. Hidden: it reaches no view before the company is there.
 * Nothing in it is worth trying twice: the luck is that of the years, not of the day, of the sector or of the company, and a
 * company founded within the same span weighs as a young one even if it is no more: closing it makes the next no better.
 */
export function ideaQuality(w: World, playerId: Id, sectorId: string): number {
  const rules = founderRules(w);
  const { mean, byAbility, perSectorYear, sectorYearsMost, luck, luckYears, perYoung, range: [least, most] } = rules.quality;
  const can = (abilityOf(w, playerId, 'lead').now + abilityOf(w, playerId, 'product').now) / 2;
  const years = Math.min(sectorYearsMost, sectorYears(w, playerId, sectorId));
  const period = Math.floor(ymd(w.day).y / luckYears);
  const young = Object.values(w.player?.founded ?? {}).filter(({ id, day }) => {
    const c = w.companies[id];
    return c === undefined ? w.day < addMonths(day, 12 * luckYears) : YOUNG.includes(c.stage);
  }).length;
  const quality = mean
    + byAbility * (can * focusOf(w, playerId) - averageAbility(w))
    + perSectorYear * years
    // Of the dynasty, and not of who is played now: a new head has no new luck.
    + luck * (2 * hash01(w.seed, w.dynasty?.founderId ?? playerId, LUCK_DRAW, period) - 1)
    - perYoung * young;
  return Math.min(most, Math.max(least, quality));
}

/** A company of the sector as it would be on its first day, led by somebody average: only to ask the rules about it, never put in the world. */
function newborn(w: World, sector: Sector): Company {
  return {
    id: WORLD, name: '', sectorId: sector.id, country: w.pack.country, currency: w.pack.currency,
    stage: 'idea', foundedDay: w.day, employees: 1, revenueM: 0, costsM: 0, debt: 0,
    quality: 0, polish: 0, nameFactor: 1, marketView: 1, maturity: 0, marketShare: 0,
    ceoId: WORLD, ceoSinceDay: w.day, ceoPayM: 0, course: w.pack.params.team.courseByStage.idea, courseSinceDay: w.day,
    grants: [], execs: { finance: null, operations: null, commercial: null, product: null }, board: null,
    shares: {}, sharesOutstanding: 0, listed: false, price: null, distressMonths: 0, badYears: 0,
    roundsClosed: 0, lastFailedRoundDay: null, seekingSaleUntil: null, pendingMotionIds: [], lastRoundId: null, history: [],
  };
}

/** Lets the made-up company take on this month's people, as `financials.ts` does, and says what the month then costs; `byFounder`: led by who founded it. */
function monthOf(w: World, c: Company, sector: Sector, byFounder: boolean): Cents {
  const missing = wantedStaff(w, c, sector) - c.employees;
  c.employees += Math.max(0, Math.ceil(missing * w.pack.params.model.hireRate));
  return monthlyCosts(w, c, sector, byFounder && c.stage === 'idea' ? founderRules(w).leanCosts : 1);
}

/** What a company of the sector would spend in its first month, without the pay of who leads it: it takes on people at once. `byFounder`: if the player leads it (`leanPart`). */
export function ideaCostsM(w: World, sectorId: string, byFounder = false): Cents {
  const sector = sectorOf(w, sectorId);
  return sector === undefined ? 0 : monthOf(w, newborn(w, sector), sector, byFounder);
}

/** The most months of money anybody is told: beyond them too much depends on how the company does. */
export const MONTHS_TOLD_MOST = 24;

/**
 * What such a company spends in each month from its birth, the pay of who leads it included: `payM` is that of who does, null if it is the
 * player. It costs more once it begins to sell, and its founder saves no more; no executive is hired.
 */
function costsFromBirth(w: World, sector: Sector, payM: Cents | null, months: number): Cents[] {
  const { model: { firstRevenueM, stageGates }, team: { ceoPayM } } = w.pack.params;
  const c = newborn(w, sector);
  return Array.from({ length: months }, (_, paid) => {
    if (paid === stageGates.seed.minAgeMonths) [c.stage, c.revenueM] = ['seed', firstRevenueM];
    return monthOf(w, c, sector, payM === null) + Math.max(payM ?? 0, ceoPayM[c.stage]);
  });
}

const summed = (costs: readonly Cents[]): Cents[] => {
  let spent = 0;
  return costs.map((cost) => (spent += cost));
};

/**
 * For about how many whole months what is put in would pay for the company, if nobody else put money in and it sold nothing: 0 to
 * `MONTHS_TOLD_MOST`. `capital` is all that is put in, what founding costs included; `payM` is that of who leads it, null if
 * the player does. Said to the player before they found; the first sales, which it leaves out, only make it longer.
 */
export function monthsOfMoney(w: World, sectorId: string, capital: Cents, payM: Cents | null = null): MoneyMonths {
  const [rules, sector] = [founderRules(w), sectorOf(w, sectorId)];
  if (sector === undefined || !(capital > 0)) return { months: 0, orMore: false };
  return monthsPaid(summed(costsFromBirth(w, sector, payM, MONTHS_TOLD_MOST)), capital - Math.round(capital * rules.cost));
}

/** What the company loses a month, by what its page tells the observer of its accounts; before its first month, what one like it spends in that. */
export function burnSeen(w: World, obs: Id, c: Company): Cents {
  const { low, high } = estimate(w, eyesOn(w, obs, c), c, 'profitY');
  if (isHolding(c) && low === 0 && high === 0) return holdingCostsM(w, companiesOf(w, c.id).length);
  if (low === 0 && high === 0 && c.revenueM === 0) return ideaCostsM(w, c.sectorId, foundedOf(w, c.id)?.lean) + c.ceoPayM;
  // Who sees its accounts sees the last months too.
  if (low === high && c.history.length > 0) return Math.round(monthlyBurn(c));
  return Math.max(0, Math.round(-(low + high) / 2 / 12));
}

/**
 * What a founded company will have spent in all at the end of each of the next months (`monthsPaid`), if it loses `burnM` a month today:
 * that, and for an idea the costs of when it begins to sell, by the same count as before founding. Empty if it loses nothing.
 */
export function costsAhead(w: World, c: Company, burnM: Cents): Cents[] {
  const sector = sectorOf(w, c.sectorId);
  if (burnM <= 0 || sector === undefined) return [];
  const months = 2 * MONTHS_TOLD_MOST;
  if (c.stage !== 'idea') return summed(Array.from({ length: months }, () => burnM));
  const { minAgeMonths } = w.pack.params.model.stageGates.seed;
  const lived = Math.min(minAgeMonths, monthsBetween(c.foundedDay, w.day));
  const born = costsFromBirth(w, sector, c.ceoId === w.playerId ? null : c.ceoPayM, lived + months);
  return summed(born.slice(lived).map((cost, i) => (lived + i < minAgeMonths ? burnM : Math.max(burnM, cost))));
}

/** For how many months the money of a company lasts: of one valued for its idea, the whole months it is told to last wherever it is told. Infinity if it loses nothing. */
export function monthsOfCash(w: World, c: Company): number {
  if (!isByIdea(w, c)) return runwayMonths(w, c);
  const ahead = costsAhead(w, c, c.history.length === 0 ? c.costsM : Math.round(monthlyBurn(c)));
  return ahead.length === 0 ? Infinity : monthsPaid(ahead, Math.max(0, balance(w, c.id))).months;
}

/** What leading a company founded today would change for the player, as `jobPreview` says it of a company there is: all its posts are empty. */
export function leadPreview(w: World, playerId: Id): JobPreview {
  const attention = weighsOn(w, playerId, attentionToLead(w));
  const after = attentionOf(w, playerId) + attention;
  // An idea pays its CEO nothing: whoever is paid a salary today keeps it.
  return { attention, after, focus: focusOf(w, playerId), focusAfter: Math.min(1, w.pack.params.team.attentionLimit / after), salaryLost: 0 };
}

/** The points of attention that leading a company with nobody else in it takes. */
function attentionToLead(w: World): number {
  const { attention, attentionPerVacantPost } = w.pack.params.team;
  return attention.ceo + attentionPerVacantPost * EXEC_AREAS.length;
}

const PAY_STEP = 50_00;

/**
 * What somebody who looks that good, 0..1, asks: the better they look, the more in all, and their own leaning, always
 * the same, says how much of it in pay and how much in shares; and more of both, or less, for who everybody knows to want it.
 * Made of nothing the player does not see.
 */
function asks(w: World, rules: FounderParams, personId: Id, looks: number): LeadOffer {
  const { payM: [payLeast, payMost], sharesPermille: [sharesLeast, sharesMost] } = rules.leaders;
  // Pay and shares, 0..1 each within what the pack allows, come to twice that.
  const [least, most] = [Math.max(0, 2 * looks - 1), Math.min(1, 2 * looks)];
  const pay = least + (most - least) * hash01(w.seed, personId, LEANING_DRAW);
  const wants = (1 + publicLever(w, personId, 'greed', null, true)) * (1 - w.pack.params.bonds.moves.pay * likingSeen(w, personId));
  const payM = Math.round((payLeast + pay * (payMost - payLeast)) * wants / PAY_STEP) * PAY_STEP;
  return {
    personId,
    payM: Math.min(payMost, Math.max(payLeast, payM)),
    sharesPermille: Math.min(sharesMost, Math.max(sharesLeast, Math.round((sharesLeast + (2 * looks - pay) * (sharesMost - sharesLeast)) * wants))),
  };
}

/** How good at leading somebody looks to the player, 0..1. */
function looksAs(w: World, playerId: Id, personId: Id): number {
  const { low, high } = abilityStars(w, playerId, personId, 'lead');
  return ((low + high) / 2 - 1) / 4;
}

/**
 * Who would come to lead a company of the sector founded this month, at most five, best looking first: the same all month.
 * As `candidatesFor` (team.ts) does for a company there is: each month and sector has its own order of the people of the
 * pool who have the attention for it, only the first few are asked, and who is too good for a new idea says no. Whoever dies
 * or takes a post in the meantime leaves their place to the next.
 */
export function leadersFor(w: World, playerId: Id, sectorId: string): LeadOffer[] {
  const [rules, sector] = [founderRules(w), sectorOf(w, sectorId)];
  if (sector === undefined) return [];
  const { candidatesPerSearch, attentionLimit } = w.pack.params.team;
  const { y, m } = ymd(w.day);
  const [index, room] = [w.pack.sectors.indexOf(sector), attentionLimit - attentionToLead(w)];
  const reach = withinReach(w, newborn(w, sector));
  return w.talent
    .filter((id) => isOpenToPosts(w, id) && attentionOf(w, id) <= room)
    .map((id) => ({ id, at: hash01(w.seed, LEADER_DRAW, index, 12 * y + m, id) }))
    .sort((a, b) => a.at - b.at || a.id - b.id)
    .slice(0, candidatesPerSearch)
    .filter(({ id }) => standingFor(w, id, 'ceo') <= reach + w.pack.params.bonds.moves.reach * likingSeen(w, id))
    .map(({ id }) => ({ id, looks: looksAs(w, playerId, id) }))
    .sort((a, b) => b.looks - a.looks || a.id - b.id)
    .map(({ id, looks }) => asks(w, rules, id, looks));
}

/** What somebody asks to lead a company founded today, as the player sees them. */
export function askedToLead(w: World, playerId: Id, personId: Id): Pick<LeadOffer, 'payM' | 'sharesPermille'> {
  const { payM, sharesPermille } = asks(w, founderRules(w), personId, looksAs(w, playerId, personId));
  return { payM, sharesPermille };
}

/** The head of a company of that sector to be founded by the player; null if there is no such sector. */
export function placeToFound(w: World, playerId: Id, sectorId: string): Place | null {
  const sector = sectorOf(w, sectorId);
  if (sector === undefined) return null;
  const c = newborn(w, sector), load = attentionToLead(w), reach = withinReach(w, c);
  const room = w.pack.params.team.attentionLimit - load;
  const few = new Set(leadersFor(w, playerId, sectorId).map(({ personId }) => personId));
  return {
    post: 'ceo', asked: { kind: 'founding', sectorId }, c: null, young: 1, key: -1 - w.pack.sectors.indexOf(sector), reach, leadReach: reach, appeal: appeal(w, c), load,
    few, monthly: few,
    // The same that is asked of the month's few.
    comesAnyway: (id, ability) => isOpenToPosts(w, id) && attentionOf(w, id) <= room && ability <= w.pack.params.bonds.moves.reach * likingSeen(w, id),
    usual: (id) => askedToLead(w, playerId, id),
  };
}

/** Why a company of the sector may not be founded today with that person at its head on those terms; null if it may, or if the player leads it. */
export function leadProblem(w: World, playerId: Id, sectorId: string, lead: LeadOffer | null): 'candidateGone' | 'termsChanged' | null {
  if (lead === null) return null;
  const today = leadersFor(w, playerId, sectorId).find(({ personId }) => personId === lead.personId);
  if (today === undefined) {
    // Not one of the month's few: found among everybody.
    const place = placeToFound(w, playerId, sectorId);
    return place === null ? 'candidateGone' : soughtProblem(w, place, lead.personId, lead.payM, lead.sharesPermille);
  }
  const post = { kind: 'founding', sectorId } as const;
  if (areTalksShut(w, post, lead.personId)) return 'candidateGone';
  const { payM, sharesPermille } = agreedWith(w, post, lead.personId) ?? today;
  return payM === lead.payM && sharesPermille === lead.sharesPermille ? null : 'termsChanged';
}

/** What must hold of the companies the player has founded: each is there or remembered, and what is to be given of it is theirs to give. */
export function checkFounded(w: World, report: (problem: string) => void): void {
  for (const { id, day, sectorId, grown, pool = 0, payers = {}, lead, lean, paidIn, own, worked } of Object.values(w.player?.founded ?? {})) {
    const c = w.companies[id];
    if (c === undefined && w.tombstones[id] === undefined) report(`founded company ${id}: neither there nor remembered`);
    // Without it, it would be forgotten some years after its end, and this record would speak of nothing.
    if (w.player!.everHeld[id] === undefined) report(`founded company ${id}: not among those the player has held`);
    const born = c ?? w.tombstones[id];
    if (born !== undefined && born.sectorId !== sectorId) report(`founded company ${id}: sectorId is ${sectorId}, and its own ${born.sectorId}`);
    if (born !== undefined && born.foundedDay !== day) report(`founded company ${id}: day is ${day}, and it was born on ${born.foundedDay}`);
    if (lean === true && (c?.stage !== 'idea' || c.ceoId !== w.playerId)) report(`founded company ${id}: lean, and no idea that the player leads`);
    if (grown === true && (c?.stage === 'idea' || c?.stage === 'seed')) report(`founded company ${id}: grown, and still ${c.stage}`);
    // Later they may have died, and been forgotten.
    if (lead?.sharesDue !== undefined && w.persons[lead.personId] === undefined) report(`founded company ${id}: shares are promised to a lead who is nobody`);
    const [toGive, held] = [pool + (lead?.sharesDue ?? 0), c?.shares[w.playerId!] ?? 0];
    // With the founder dead, until somebody goes on: then it is cut to what they have (`takeUpFounded`).
    if (toGive > held && w.passing === null) report(`founded company ${id}: ${toGive} shares are kept or promised, and the player has ${held}`);
    for (const [holderId, { shares }] of Object.entries(payers)) {
      const has = c?.shares[Number(holderId)] ?? 0;
      if (shares > has || Number(holderId) === w.playerId) report(`founded company ${id}: payers.${holderId} paid for ${shares} shares, and has ${has}`);
    }
    if (own > paidIn || worked > paidIn) report(`founded company ${id}: ${own} of the player's and ${worked} spent, more than was paid in (${paidIn})`);
  }
}

/** How the player may end a company they founded: at once if it is all theirs, by a vote if they may ask for one; null otherwise, as while a round is open. */
export function closingOf(w: World, playerId: Id, c: Company): 'now' | 'vote' | null {
  const held = c.shares[playerId] ?? 0;
  if (foundedOf(w, c.id) === null || held === 0) return null;
  if (isRoundOpen(w, c.id)) return null;
  if (held === c.sharesOutstanding) return 'now';
  return proposalBlock(w, c.id, playerId, 'liquidation') === null ? 'vote' : null;
}

/** Whether the player may change the logo of the company: they founded it, and lead it or hold more than half. */
export function mayChangeLogo(w: World, playerId: Id, c: Company): boolean {
  if (isHolding(c)) return voiceOf(w, c.id) === playerId;
  return foundedOf(w, c.id) !== null && (c.ceoId === playerId || 2 * (c.shares[playerId] ?? 0) > c.sharesOutstanding);
}

/**
 * The investors who look for companies like this one, without the player and whoever is in their hands: relatives, the
 * fund of the family, companies where one of them has a post or a share. Those who may buy, or pay into, what is valued for its idea.
 */
export function outsideInvestors(w: World, c: Company): InvestorProfile[] {
  const player = w.playerId;
  return matchingInvestors(w, c).filter(({ holderId }) => player === null || !isInOwnHands(w, player, holderId));
}

/**
 * Who asks this year for shares of the player's in a company valued for its idea (`askersOf`), when what they usually would give is so
 * much of what they think it goes for. The one list for those who bid and for those who look at what is for sale.
 */
export function buyersOfIdea(w: World, c: Company, partOfUsual: number): Asker[] {
  return askersOf(w, c, outsideInvestors(w, c), (holderId) => partOfUsual * middle(usualEstimate(w, holderId, c, 'valuation')));
}

const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

type Founding = Extract<FoundingCommand, { c: 'foundCompany' }>;

/** Why the player may not found that company today; null if they may. */
function foundingBlock(w: World, playerId: Id, { sectorId, name, capital, lead, poolPermille, logo }: Founding): ErrorCode | null {
  if (sectorOf(w, sectorId) === undefined) return 'notFound';
  const named = nameProblem(w, name);
  if (named !== null) return named;
  if (!Number.isSafeInteger(capital)) return 'invalidAmount';
  if (capital < minCapital(w, sectorId)) return 'belowMinCapital';
  if (capital > balance(w, playerId)) return 'insufficientCash';
  if (!Number.isInteger(poolPermille) || poolPermille < 0 || poolPermille > founderRules(w).poolMostPermille) return 'invalidAmount';
  if (logo !== null && !isLogoShape(logo)) return 'invalidLogo';
  return leadProblem(w, playerId, sectorId, lead);
}

/** The player puts the money in and has all the shares; a part of the money is what founding costs. */
function found(w: World, playerId: Id, cmd: Founding): CommandResult {
  const block = foundingBlock(w, playerId, cmd);
  if (block !== null) return refuse(block);
  const { sectorId, capital, lead, poolPermille, logo } = cmd;
  const rules = founderRules(w);
  const ceoId = lead?.personId ?? playerId;
  // Before it is there: a company is not judged as one more of those its founder has to follow.
  const quality = ideaQuality(w, playerId, sectorId);
  const settle = lead === null ? null : leaveFor(w, ceoId, { c: null, load: attentionToLead(w), post: 'ceo' });
  leaveTalent(w, ceoId);
  const c = bornCompany(w, { sectorId, name: cmd.name.trim(), quality, ceoId });
  settle?.(c);
  if (lead !== null) c.ceoPayM = lead.payM;

  const spent = Math.round(capital * rules.cost);
  const net = capital - spent;
  transfer(w, playerId, WORLD, spent, 'costs');
  transfer(w, playerId, c.id, net, 'investment');
  // What founding costs is lost, and is no part of what the shares were paid.
  onPurchase(w, playerId, c.id, net, rules.shares);
  issueShares(w, c.id, playerId, rules.shares);
  c.nameFactor = nameTarget(w, c);
  const [pool, sharesDue] = [poolPermille, lead?.sharesPermille ?? 0].map((part) => Math.floor((part * rules.shares) / 1000)) as [number, number];
  (w.player!.founded ??= {})[c.id] = {
    id: c.id, day: w.day, sectorId, paidIn: net, own: net, taken: 0, worked: 0, ...(spent > 0 && { cost: spent }),
    ...(logo !== null && { logo: structuredClone(logo) }),
    ...(pool > 0 && { pool }),
    ...(lead === null && { lean: true as const }),
    ...(lead !== null && { lead: { personId: ceoId, payM: lead.payM, ...(sharesDue > 0 && { sharesDue }) } }),
  };
  if (lead === null) keepPowers(w, c.id);
  else if (isTooEarly(w, c, ceoId, 'ceo')) putEarly(w, c, ceoId);
  if (lead !== null) {
    signTalks(w, { kind: 'founding', sectorId }, ceoId, c.id);
    noteWish(w, ceoId);
  }
  addNews(w, { kind: 'founded', companyId: c.id, personId: null, data: { name: c.name } });
  return { ok: true, companyId: c.id };
}

function close(w: World, playerId: Id, c: Company): CommandResult {
  if (closingOf(w, playerId, c) !== 'now') return refuse(isRoundOpen(w, c.id) ? 'raising' : 'notAllowed');
  endCompany(w, c.id, 'liquidated');
  return { ok: true };
}

function changeLogo(w: World, playerId: Id, c: Company, logo: SavedShape | null): CommandResult {
  if (!mayChangeLogo(w, playerId, c)) return refuse('notAllowed');
  if (logo !== null && !isLogoShape(logo)) return refuse('invalidLogo');
  // A holding keeps its own: it is of no founder (R127).
  const owner = c.holding ?? foundedOf(w, c.id)!;
  if (logo === null) delete owner.logo;
  else owner.logo = structuredClone(logo);
  return { ok: true };
}

/** On what terms a founder puts more money of their own in what they founded. */
export interface AddMoneyTerms {
  pricePerShare: Cents;
  /** Why they may not now; null if they may. */
  block: AddMoneyBlock | null;
}

/**
 * The same for a holding, whoever founded it: at any time, for who has more than half of it, by themself or through others (R209). A share costs the most that is still a fair
 * price between them (R211), and never less than in a round that is open: nobody has their part made smaller cheaply.
 */
function holdingMoneyTerms(w: World, playerId: Id, c: Company): AddMoneyTerms {
  const held = decidedBy(w, c, playerId);
  const pricePerShare = Math.max(dearestEven(w, c), openRoundPrice(w, c.id) ?? 0);
  const isVoting = held < c.sharesOutstanding && pendingMotions(w, c.id).some(({ body }) => body === 'assembly');
  return { pricePerShare, block: 2 * held <= c.sharesOutstanding ? 'notMajority' : isVoting ? 'voteOpen' : null };
}

/**
 * On what terms the player may put more money in a company they founded, in exchange for new shares, at once and whatever investors
 * think of it; null if they did not found it. A share costs the most that the company is worth as far as they can tell, which gives
 * nothing away and is never below what it is; and never less than its part of the till they see, than what was paid on average for each,
 * than in a round that is open, nor, while others have some, than in the last round and than any of them paid: nobody has their part made
 * smaller cheaply.
 */
export function addMoneyTerms(w: World, playerId: Id, c: Company): AddMoneyTerms | null {
  if (isHolding(c)) return holdingMoneyTerms(w, playerId, c);
  const founded = foundedOf(w, c.id);
  if (founded === null) return null;
  const held = c.shares[playerId] ?? 0;
  const isShared = held < c.sharesOutstanding;
  const eyes = eyesOn(w, playerId, c);
  const [worth, till] = [estimate(w, eyes, c, 'valuation').high, estimate(w, eyes, c, 'cash').high];
  const perShare = Math.max(
    Math.ceil(Math.max(1, worth, till, founded.paidIn) / Math.max(1, c.sharesOutstanding)),
    // Whoever is putting money in a round is to have the part they were told of, or as good.
    openRoundPrice(w, c.id) ?? 0,
  );
  const pricePerShare = isShared ? Math.max(perShare, founded.roundPrice ?? 0, dearestPaid(w, c.id)) : perShare;
  // New shares would weigh in a vote that has begun.
  const isVoting = isShared && pendingMotions(w, c.id).some(({ body }) => body === 'assembly');
  const block = !isByIdea(w, c) ? 'hasGrown' : 2 * held <= c.sharesOutstanding ? 'notMajority' : isVoting ? 'voteOpen' : null;
  return { pricePerShare, block };
}

/** Puts more money of the player's in the company, for new shares at `addMoneyTerms`; or says why not. */
export function addMoney(w: World, playerId: Id, c: Company, amount: Cents): CommandResult {
  if (!Number.isSafeInteger(amount) || amount <= 0) return refuse('invalidAmount');
  const terms = addMoneyTerms(w, playerId, c);
  if (terms === null) return refuse('notAllowed');
  if (terms.block !== null) return refuse(terms.block);
  if (amount > balance(w, playerId)) return refuse('insufficientCash');
  const { pricePerShare } = terms;
  const shares = Math.floor(amount / pricePerShare);
  if (shares === 0) return refuse('belowMinTicket');
  const paid = shares * pricePerShare;
  transfer(w, playerId, c.id, paid, 'investment');
  onPurchase(w, playerId, c.id, paid, shares);
  onMoneyIn(w, c.id, paid);
  putIn(w, c.id, playerId, paid);
  noteRescue(w, c, paid);
  issueShares(w, c.id, playerId, shares);
  if (!isHolding(c)) withdrawNeedless(w, c);
  syncBoard(w, c);
  addNews(w, { kind: 'playerTrade', companyId: c.id, personId: null, data: { side: 'buy', shares, pricePerShare } }, true);
  return { ok: true };
}

/** Does what the player asks as a founder, or says why not and changes nothing. */
export function carryOutFounding(w: World, playerId: Id, cmd: FoundingCommand): CommandResult {
  if (cmd.c === 'foundCompany') return found(w, playerId, cmd);
  const c = w.companies[cmd.companyId];
  if (c === undefined) return refuse('notFound');
  if (cmd.c === 'addOwnMoney') return addMoney(w, playerId, c, cmd.amount);
  return cmd.c === 'closeCompany' ? close(w, playerId, c) : changeLogo(w, playerId, c, cmd.logo);
}

/**
 * Gives who leads a company founded yesterday the shares they were promised, and whoever was hired that day theirs: not on the first
 * day, or they would count as its founders. If who was to lead it no longer does, the shares stay where they are. And withdraws
 * the capital that a founded company was asking for and no longer needs.
 */
export function stepFoundingDay(w: World): void {
  for (const { id, day, lead } of Object.values(w.player?.founded ?? {})) {
    const c = w.companies[id];
    if (c === undefined) continue;
    if (withdrawNeedless(w, c)) syncBoard(w, c);
    if (w.day !== day + 1) continue;
    if (lead?.sharesDue !== undefined) {
      const shares = lead.sharesDue;
      delete lead.sharesDue;
      if (c.ceoId === lead.personId && w.persons[lead.personId]?.deathDay === null) giveAway(w, id, lead.personId, shares);
    }
    for (const exec of Object.values(c.execs)) if (exec !== null) giveFromPool(w, c, exec.personId);
    syncBoard(w, c);
  }
}

/** Each share of a founded company becomes so many once it is no longer a seed: it was born with few, so that one was worth more than some cents. */
const SPLIT_INTO = 100;

/** Whether others are deciding on a price for each share: a round, or a vote on one or on a sale. */
const hasAPrice = (w: World, c: Company): boolean =>
  hasOpenRound(w, c.id) || pendingMotions(w, c.id).some(({ payload }) => payload.pricePerShare !== undefined);

/**
 * Splits the shares of a founded company that has grown, in the first month in which nobody decides on the price of one. What the player
 * offers, sells or is offered at the old price is called off: it must not put this off for as long as they like.
 */
export function splitGrown(w: World, c: Company): void {
  if (foundedOf(w, c.id)?.grown !== true || c.listed || c.sharesOutstanding === 0) return;
  // Before, not even many rounds make it have as many; afterwards it never has fewer.
  if (c.sharesOutstanding >= SPLIT_INTO * founderRules(w).shares || hasAPrice(w, c)) return;
  cancelPendingOn(w, c.id);
  multiplyShares(w, c.id, SPLIT_INTO);
}
