/** The tax on what somebody leaves or gives: what it is worth for it, how much it is, and how it is paid. Everything of it is read through `estateRules`, which one day will ask in which country they lived. */
import { basisOf, setBasis } from './basis';
import { heldBy } from './blocs';
import { addMonths, isoFromDay } from './calendar';
import { companiesOf } from './captable';
import type { EstateParams } from './estatePack';
import { publicWorth } from './fairPrice';
import { sellForCash } from './holdingMoney';
import { isHolding } from './holdings';
import { familyGoesOn, livingCostM } from './household';
import { houseOf } from './houses';
import { isReal } from './identities';
import { isMinor, isTold } from './kin';
import { isKinId } from './kinIds';
import { balance, transfer } from './ledger';
import { tellEstate } from './legacy';
import { promisedBy, toTakeBack } from './pending';
import { ADULT_AGE } from './people';
import { WORLD } from './types';
import type { Cents, CommandResult, Company, Day, EstatePart, Gift, Id, Person, TaxCommand, TaxDue, World } from './types';
import { companyOf, mulDiv } from './util';

export type EstateRules = Pick<EstateParams, 'tax' | 'split' | 'gifts' | 'slighted'>;

/**
 * By which rules what that person leaves is divided and taxed; null for whoever's goes to their nearest relative untaxed, as it always has. Who is played, and who is kin of theirs, as long as their family goes
 * on; and, once a game has begun and whether or not anybody plays it, who is of a great family, or everybody, as `estate.reach` says. Never who has the name of a real person, nor, of those who are
 * no kin of who is played, who has only their surname (R256).
 */
export function estateRules(w: World, { id }: Pick<Person, 'id'>): EstateRules | null {
  if (w.identities?.personIds.includes(id) === true) return null;
  const { estate } = w.pack.params;
  if (familyGoesOn(w) && (id === w.playerId || isKinId(id) || isTold(w, id))) return estate;
  // Not in the years before a game begins, when nobody knows yet who has a real name.
  if (estate.reach === 'player' || w.day <= w.startDay || isReal(w, id)) return null;
  return estate.reach === 'world' || houseOf(w, id) !== null ? estate : null;
}

/** So much, to the cent or to the share, in proportion to those weights; what does not divide goes to the first who has any. */
export function shareOut(total: number, weights: readonly bigint[]): number[] {
  const all = weights.reduce((sum, one) => sum + one, 0n);
  if (all === 0n) return weights.map((_, i) => (i === 0 ? total : 0));
  const parts = weights.map((one) => Number((BigInt(total) * one) / all));
  const first = weights.findIndex((one) => one > 0n);
  parts[first]! += total - parts.reduce((sum, one) => sum + one, 0);
  return parts;
}

/** What so many shares of the company are worth for the tax: by what everybody can tell and never the truth, or the tax would say it; a holding, what is under it with no discount (`publicWorth`, fairPrice.ts). */
export function worthForTax(w: World, companyId: Id, shares: number): Cents {
  const c = companyOf(w, companyId);
  return shares === 0 ? 0 : mulDiv(Math.max(0, publicWorth(w, c)), shares, c.sharesOutstanding).quotient;
}

/** What a part was worth before what the dead owed is taken off it. */
export const hadBy = (w: World, { cash, shares }: Pick<EstatePart, 'cash' | 'shares'>): Cents => cash + shares.reduce((sum, [id, n]) => sum + worthForTax(w, id, n), 0);

const MILLION = 1_000_000;
/** What of it goes untaxed: so much for each, but no more than they have, or a cent to a cousin would be worth as much as an heir; and so much in all. */
const exemptOf = ({ exemptEach, exemptMost }: EstateParams['tax'], had: readonly Cents[]): Cents => Math.min(exemptMost, had.reduce((sum, one) => sum + Math.min(exemptEach, one), 0));

/** The tax on an estate of which each has had so much: on the whole of it, or many heirs would each pay the low rates. Rounded once, to the nearest cent. */
export function taxOnEstate(rules: EstateParams['tax'], had: readonly Cents[]): Cents {
  const { brackets } = rules, taxed = had.reduce((sum, one) => sum + one, 0) - exemptOf(rules, had);
  const inMillionths = brackets.reduce((sum, [from, rate], i) => {
    const upTo = Math.min(taxed, brackets[i + 1]?.[0] ?? Infinity);
    return upTo <= from ? sum : sum + BigInt(upTo - from) * BigInt(Math.round(rate * MILLION));
  }, 0n);
  return Number((2n * inMillionths + BigInt(MILLION)) / BigInt(2 * MILLION));
}

/** What somebody has given in the years that still count. */
export const givenBy = (w: World, fromId: Id): Gift[] => w.gifts.filter(({ from, day }) => from === fromId && addMonths(day, 12 * w.pack.params.estate.gifts.countYears) > w.day);

/** What each has had of somebody, by what they leave and by what they had given, with the tax that was paid for it: it had left them too. */
function hadOf(w: World, fromId: Id, more: readonly Pick<EstatePart, 'personId' | 'value'>[]): Cents[] {
  const had = new Map<Id, Cents>();
  for (const { to, value, tax } of givenBy(w, fromId)) had.set(to, (had.get(to) ?? 0) + value + tax);
  for (const { personId, value } of more) had.set(personId, (had.get(personId) ?? 0) + value);
  return [...had.values()];
}

/** Up to what sum, gifts included, those who have those parts would pay nothing. */
export const untaxedOf = (w: World, deadId: Id, parts: readonly EstatePart[]): Cents => exemptOf(w.pack.params.estate.tax, hadOf(w, deadId, parts));

/**
 * The tax on something worth so much that somebody gives while alive: what their estate would pay for it, and for this tax itself, on top of all they have given in these years. So whoever gives today what
 * they would have left tomorrow leaves no more and no less.
 */
export function taxOnGift(w: World, fromId: Id, toId: Id, value: Cents): Cents {
  const paid = givenBy(w, fromId).reduce((sum, one) => sum + one.tax, 0);
  for (let tax = 0; ;) {
    // Each time a part of what was added the time before: it ends at the sum that pays for itself.
    const next = Math.max(tax, taxOnEstate(w.pack.params.estate.tax, hadOf(w, fromId, [{ personId: toId, value: value + tax }])) - paid);
    if (next === tax) return tax;
    tax = next;
  }
}

/**
 * Works out the tax on each part, and writes it there: on the whole of them, together with what the dead had given in the years before and the tax they had paid for it, less that tax: to give it away the day
 * before changes nothing. Shared in proportion to what each has now, and never more than that.
 */
export function taxParts(w: World, deadId: Id, parts: EstatePart[]): void {
  const left = parts.reduce((sum, { value }) => sum + value, 0), paid = givenBy(w, deadId).reduce((sum, one) => sum + one.tax, 0);
  const due = Math.min(left, Math.max(0, taxOnEstate(w.pack.params.estate.tax, hadOf(w, deadId, parts)) - paid));
  const each = shareOut(due, parts.map(({ value }) => BigInt(value)));
  parts.forEach((part, i) => (part.tax = Math.min(part.value, each[i]!)));
}

// ---- How it is paid

/** What they still owe of other taxes. */
export const duesOf = (w: World, personId: Id): Cents => w.taxDue.reduce((sum, due) => (due.personId === personId && due.held === undefined ? sum + due.left : sum), 0);

/** In how many yearly parts so much is paid by who has had so much. */
const partsFor = ({ years, long }: EstateParams['tax'], owed: Cents, had: Cents): number => (long !== undefined && owed > long.over * had ? long.years : years);
/** The most there may be. */
export const mostParts = (w: World): number => Math.max(w.pack.params.estate.tax.years, w.pack.params.estate.tax.long?.years ?? 0);
/** In how many what they owe on what that person left is still to be paid. */
export const partsNow = (w: World, personId: Id, fromId: Id): number => Math.max(1, ...w.taxDue.filter((due) => due.personId === personId && due.fromId === fromId && due.held === undefined).map(({ parts }) => parts));

// ---- What waits for who commands (`TaxVariants.relief`)

/** Whether they command the company by themself, with shares of their own and of their holdings: a pact is a word given, and does not count. */
const commandsAlone = (w: World, c: Company, personId: Id): boolean => 2 * heldBy(w, c, personId) > c.sharesOutstanding;
/** Money that a company has beyond a year of what it costs is not what it works with: or a fortune put in it before a death would be taxed as a company. */
const atWork = (w: World, c: Company): Cents => Math.max(0, publicWorth(w, c) - Math.max(0, balance(w, c.id) - 12 * c.costsM));

/** Since when somebody, or a holding, has the shares of the company: the middle day of what they paid, where it is written; or one share of long ago would be enough. */
function sinceWhen(w: World, holderId: Id, companyId: Id): Day {
  const books = holderId === w.playerId ? w.player!.costDay : w.companies[holderId]?.holding?.books.costDay;
  return books?.[companyId] ?? w.heldSince[`${holderId}:${companyId}`] ?? w.day;
}
/** The companies that the dead had, by themself or under a holding, for as long as an heir must keep them: what is bought on the eve of a death is taxed as the money it was. To be asked before anything is moved. */
export function longHeld(w: World, holderId: Id, into = new Set<Id>()): Set<Id> {
  const { relief } = w.pack.params.estate.tax;
  if (relief === undefined) return into;
  for (const id of companiesOf(w, holderId)) {
    if (isHolding(companyOf(w, id))) longHeld(w, id, into);
    else if (addMonths(sinceWhen(w, holderId, id), 12 * relief.years) <= w.day) into.add(id);
  }
  return into;
}

/** Of those shares of a company, or of a holding, what is in companies that the heir commands, by company; of a holding nothing else: neither its cash nor the little it has of others. */
function commandedIn(w: World, heirId: Id, companyId: Id, part: number, old: ReadonlySet<Id>, into: Map<Id, number>): void {
  const c = companyOf(w, companyId);
  if (isHolding(c)) for (const id of companiesOf(w, companyId)) commandedIn(w, heirId, id, (part * companyOf(w, id).shares[companyId]!) / companyOf(w, id).sharesOutstanding, old, into);
  else if (old.has(companyId) && commandsAlone(w, c, heirId)) into.set(companyId, (into.get(companyId) ?? 0) + part * atWork(w, c));
}

/** Once the shares have moved: puts off a part of the tax on what they command from now on, and takes it off `EstatePart.tax`. */
export function putOffTax(w: World, part: EstatePart, fromId: Id, old: ReadonlySet<Id>): void {
  const { relief, years } = w.pack.params.estate.tax, had = hadBy(w, part), commanded = new Map<Id, number>();
  if (relief === undefined || part.tax === 0) return;
  for (const [id, shares] of part.shares) commandedIn(w, part.personId, id, shares / companyOf(w, id).sharesOutstanding, old, commanded);
  const { tax } = part;
  for (const [companyId, worth] of commanded) {
    const left = Math.min(part.tax, Math.floor(relief.part * tax * Math.min(1, worth / had)));
    if (left <= 0) continue;
    part.tax -= left;
    w.taxDue.push({ personId: part.personId, fromId, left, parts: years, nextDay: addMonths(w.day, 12), held: { companyId, until: addMonths(w.day, 12 * relief.years) } });
  }
}

/** Each month: what waited for who does not command any more, or has sold, is due from now on as any other; for who still does on the last day, and of a company that went bankrupt, it is owed no more. */
export function stepReliefs(w: World): void {
  for (const due of w.taxDue) {
    if (due.held === undefined) continue;
    const { companyId, until } = due.held, c = w.companies[companyId];
    if (c !== undefined && commandsAlone(w, c, due.personId)) {
      if (until <= w.day) due.left = 0;
    } else if (c === undefined && w.tombstones[companyId]?.fate === 'bankrupt') due.left = 0;
    else {
      delete due.held;
      due.nextDay = addMonths(w.day, 12);
    }
  }
  if (w.taxDue.some(({ left }) => left === 0)) w.taxDue = w.taxDue.filter(({ left }) => left > 0);
}

/** What the shares they have just had count as having cost, with `TaxVariants.addsToCost`: never more than they are worth, or there would be a loss that nobody has made. */
export function addTaxToCost(w: World, part: EstatePart): void {
  const { addsToCost } = w.pack.params.estate.tax, had = hadBy(w, part);
  if (addsToCost === undefined || had === 0) return;
  for (const [companyId, shares] of part.shares) {
    const before = basisOf(w, part.personId, companyId), worth = worthForTax(w, companyId, shares);
    if (before === null) continue;
    const cost = Math.max(before, Math.min(worthForTax(w, companyId, companyOf(w, companyId).shares[part.personId]!), addsToCost === 'worth' ? Infinity : before + Math.floor(part.tax * (worth / had))));
    if (part.personId === w.playerId) w.player!.costBasis[companyId] = cost;
    else setBasis(w, part.personId, companyId, cost);
  }
}

/** What the dead still owed of a tax is owed by who has had something of theirs, in proportion, as it was to be paid, and no more than `most` in all; by nobody if there is nobody. Says how much each owes of it. */
export function passDues(w: World, deadId: Id, parts: readonly Pick<EstatePart, 'personId' | 'value'>[], most = Infinity): Map<Id, Cents> {
  const owed = new Map<Id, Cents>();
  if (!w.taxDue.some(({ personId }) => personId === deadId)) return owed;
  let room = most;
  w.taxDue = w.taxDue.flatMap((due) => {
    if (due.personId !== deadId) return [due];
    if (due.held !== undefined) {
      // It waits for the same day: whether they command now, each month says.
      const waits = shareOut(due.left, parts.map(({ value }) => BigInt(value)));
      return parts.flatMap(({ personId }, i) => (waits[i]! > 0 ? [{ ...due, personId, left: waits[i]! }] : []));
    }
    const left = Math.min(due.left, room), each = shareOut(left, parts.map(({ value }) => BigInt(value)));
    room -= left;
    return parts.flatMap(({ personId }, i): TaxDue[] => {
      if (each[i]! === 0) return [];
      owed.set(personId, (owed.get(personId) ?? 0) + each[i]!);
      return [{ ...due, personId, left: each[i]! }];
    });
  });
  return owed;
}

/** What somebody still has to pay of what they inherited, against the cash there is for it. */
export interface TaxNeed {
  /** All of it, and what of it is asked for within a year. */
  left: Cents;
  part: Cents;
  /** What they have in cash, the money promised to rounds and offers included: it can be taken back. */
  cash: Cents;
  /** The first day on which that cash is not enough, with every part paid on its day; null if there is enough for all of them. What they live on, and what they earn, is not counted. */
  shortFrom: Day | null;
}
/** Null for who owes nothing. It holds of who is played, of whom they could go on as while it is asked, and of the heirs of a will in the world as it would be (`willPreview`). */
export function taxNeedOf(w: World, personId: Id): TaxNeed | null {
  const theirs = w.taxDue.filter((due) => due.personId === personId && due.held === undefined);
  if (theirs.length === 0) return null;
  const asked = theirs.flatMap(({ left, parts, nextDay }) => Array.from({ length: parts }, (_, i) => ({ day: addMonths(nextDay, 12 * i), sum: Math.min(Math.ceil(left / parts), Math.max(0, left - i * Math.ceil(left / parts))) })))
    .sort((a, b) => a.day - b.day);
  const cash = Math.max(0, balance(w, personId)) + promisedBy(w, personId);
  let paid = 0;
  const short = asked.find(({ sum }) => (paid += sum) > cash);
  return { left: duesOf(w, personId), part: asked.reduce((sum, one) => (one.day <= addMonths(w.day, 12) ? sum + one.sum : sum), 0), cash, shortFrom: short?.day ?? null };
}

/** What they live on a month: of the player what it is, of the others the usual way of life. */
const spentM = (w: World, id: Id): Cents => (id === w.playerId ? livingCostM(w) : w.pack.params.lifestyles[1]);

/** They pay so much of the tax; of who is played it is kept count of. */
export function payTaxOf(w: World, id: Id, amount: Cents): void {
  transfer(w, id, WORLD, amount, 'tax');
  if (id === w.playerId && w.player !== null) w.player.taxPaidTotal += amount;
}

/** The day on which they are eighteen. */
const comesOfAge = (w: World, id: Id): Day => addMonths(w.persons[id]!.birthDay, 12 * ADULT_AGE);

/** What they may spend and still live for a while. */
const spareOf = (w: World, id: Id): Cents => Math.max(0, balance(w, id) - w.pack.params.estate.tax.keepMonths * spentM(w, id));

/**
 * An heir pays the tax on their part, and `debt`, their part of what the dead had below zero. At once if most of what they have had is in cash, for then there always is enough; and if it is a small sum, no more
 * than what they live on for a while. Or in equal yearly parts, the first a year from now: of who is played, or may be from today on, all of it, for them to pay sooner if they like (`payTaxDue`, R227); of
 * anybody else what the cash they have is not enough for.
 */
export function payAtOnce(w: World, part: EstatePart, fromId: Id, debt: Cents): void {
  const { personId, cash, tax } = part, { keepMonths, sharesPart } = w.pack.params.estate.tax;
  const owed = tax + debt, all = hadBy(w, part), years = partsFor(w.pack.params.estate.tax, owed, all), spare = spareOf(w, personId), isChoice = personId === w.playerId || fromId === w.playerId;
  const waits = all - cash >= sharesPart * all && (spare < owed || (isChoice && owed > keepMonths * spentM(w, personId)));
  const now = !waits ? Math.min(owed, Math.max(0, balance(w, personId))) : isChoice ? 0 : Math.min(owed, spare), left = owed - now;
  payTaxOf(w, personId, now);
  if (left > 0) w.taxDue.push({ personId, fromId, left, parts: years, nextDay: addMonths(w.day, 12) });
  if (personId === w.playerId && tax > 0) tellEstate(w, 'estateTax', { personId: fromId }, { tax, ...(left > 0 && { n: years, part: Math.ceil(left / years) }) });
}

/** Who is played pays at once all they still owe on what that person left. */
export function carryOutTax(w: World, playerId: Id, { fromId }: TaxCommand): CommandResult {
  const theirs = w.taxDue.filter((due) => due.personId === playerId && due.fromId === fromId && due.held === undefined), left = theirs.reduce((sum, due) => sum + due.left, 0);
  if (left === 0) return { ok: false, error: 'notFound' };
  if (balance(w, playerId) < left) return { ok: false, error: 'insufficientCash' };
  payTaxOf(w, playerId, left);
  w.taxDue = w.taxDue.filter((due) => !theirs.includes(due));
  tellEstate(w, 'taxOver', {}, {});
  return { ok: true };
}

/** How many months before a part of it is due the player is told that there is not enough for it. */
const WARNED_MONTHS = 3;
/** Once for each part, when it is so many months away. Of a minor with nothing to sell it waits by itself: there is nothing for them to do. */
function warnOfDue(w: World): void {
  const isAhead = ({ personId, nextDay, held }: TaxDue) => personId === w.playerId && held === undefined && nextDay > addMonths(w.day, WARNED_MONTHS - 1) && nextDay <= addMonths(w.day, WARNED_MONTHS);
  const ahead = w.taxDue.filter(isAhead).sort((a, b) => a.nextDay - b.nextDay);
  if (ahead.length === 0) return;
  const part = ahead.reduce((sum, { left, parts }) => sum + Math.ceil(left / parts), 0), cash = Math.max(0, balance(w, w.playerId!)) + promisedBy(w, w.playerId!);
  const hasNothing = companiesOf(w, w.playerId!).length === 0;
  if (cash < part && !(hasNothing && isMinor(w, w.playerId!))) tellEstate(w, 'taxShort', {}, { part, cash, date: isoFromDay(ahead[0]!.nextDay), ...(hasNothing && { none: 1 as const }) });
}

/**
 * Each first of the month: a relative pays ahead with the cash they can do without; then whoever has a part of a tax due by now pays it, with money they have promised elsewhere too, for it is still theirs
 * (R231). Who is played, and is of age, pays it whatever they have: if it is not there they are in the red, with all that follows. Anybody else sells for it what they have to, and pays what they can: the
 * rest is asked for again the month after. A relative who has nothing left is asked no more; who is played goes on owing it: under age they are only asked again a year later, or as soon as they are eighteen.
 */
export function stepTaxDueMonth(w: World): void {
  stepReliefs(w);
  warnOfDue(w);
  for (const due of w.taxDue) {
    if (due.personId === w.playerId || due.held !== undefined) continue;
    const ahead = Math.min(due.left, spareOf(w, due.personId));
    payTaxOf(w, due.personId, ahead);
    due.left -= ahead;
  }
  for (const due of w.taxDue.filter(({ nextDay, left, held }) => nextDay <= w.day && left > 0 && held === undefined)) {
    const { personId } = due, isPlayer = personId === w.playerId, part = Math.ceil(due.left / due.parts);
    const mayOwe = isPlayer && !isMinor(w, personId);
    for (const { takeBack } of toTakeBack(w, personId, part - balance(w, personId), 'tax')) takeBack();
    if (!mayOwe && balance(w, personId) < part) {
      sellForCash(w, personId, part, (companyId, sum) => isPlayer && tellEstate(w, 'taxSale', { companyId }, { sum }));
    }
    const paid = mayOwe ? part : Math.min(part, Math.max(0, balance(w, personId)));
    payTaxOf(w, personId, paid);
    due.left -= paid;
    if (paid === part) {
      due.parts -= 1;
      due.nextDay = addMonths(due.nextDay, 12);
    } else {
      const hasNoMore = companiesOf(w, personId).length === 0;
      if (hasNoMore && !isPlayer) due.left = 0;
      due.nextDay = hasNoMore ? Math.min(addMonths(w.day, 12), comesOfAge(w, personId)) : addMonths(w.day, 1);
    }
    if (!isPlayer) continue;
    if (due.left === 0) tellEstate(w, 'taxOver', {}, {});
    else if (paid > 0) tellEstate(w, 'taxPart', {}, { part: paid, left: due.left });
    if (paid < part && due.nextDay > addMonths(w.day, 1)) tellEstate(w, 'taxWaits', {}, { left: due.left });
  }
  if (w.taxDue.some(({ left }) => left === 0)) w.taxDue = w.taxDue.filter(({ left }) => left > 0);
}
