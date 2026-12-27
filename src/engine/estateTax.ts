/** The tax on what somebody leaves or gives: what it is worth for it, how much it is, and how it is paid. Everything of it is read through `estateRules`, which one day will ask in which country they lived. */
import { addMonths } from './calendar';
import { companiesOf } from './captable';
import type { EstateParams } from './estatePack';
import { publicWorth } from './fairPrice';
import { sellForCash } from './holdingMoney';
import { familyGoesOn, livingCostM } from './household';
import { isMinor, isTold } from './kin';
import { isKinId } from './kinIds';
import { balance, transfer } from './ledger';
import { tellEstate } from './legacy';
import { WORLD } from './types';
import type { Cents, EstatePart, Id, Person, TaxDue, World } from './types';
import { companyOf, mulDiv } from './util';

export type EstateRules = Pick<EstateParams, 'tax' | 'split' | 'gifts' | 'slighted'>;

/**
 * By which rules what that person leaves is divided and taxed; null for whoever's goes to their nearest relative untaxed, as it always has. Who is played, and who is kin of theirs, where `estate.reach` is
 * `player`; everybody where it is `world` (4D); never who has the name of a real person, nor in a game begun before characters without one.
 */
export function estateRules(w: World, { id }: Pick<Person, 'id'>): EstateRules | null {
  if (w.identities?.personIds.includes(id) === true || !familyGoesOn(w)) return null;
  const { estate } = w.pack.params;
  return estate.reach === 'world' || id === w.playerId || isKinId(id) || isTold(w, id) ? estate : null;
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
/** The tax on an estate worth so much that goes to so many: on the whole of it, or many heirs would each pay the low rates. Rounded once, to the nearest cent. */
export function taxOnEstate({ exemptEach, exemptMost, brackets }: EstateParams['tax'], worth: Cents, heirs: number): Cents {
  const taxed = Math.max(0, worth - Math.min(exemptMost, heirs * exemptEach));
  const inMillionths = brackets.reduce((sum, [from, rate], i) => {
    const upTo = Math.min(taxed, brackets[i + 1]?.[0] ?? Infinity);
    return upTo <= from ? sum : sum + BigInt(upTo - from) * BigInt(Math.round(rate * MILLION));
  }, 0n);
  return Number((2n * inMillionths + BigInt(MILLION)) / BigInt(2 * MILLION));
}

/**
 * Works out the tax on each part, and writes it there: on the whole of them, together with what the dead had given in the years before and the tax they had paid for it, less that tax: to give it away the day
 * before changes nothing. Shared in proportion to what each has now, and never more than that.
 */
export function taxParts(w: World, deadId: Id, parts: EstatePart[]): void {
  const { tax, gifts: { countYears } } = w.pack.params.estate;
  const given = w.gifts.filter(({ from, day }) => from === deadId && addMonths(day, 12 * countYears) > w.day);
  const left = parts.reduce((sum, { value }) => sum + value, 0), paid = given.reduce((sum, one) => sum + one.tax, 0);
  const all = left + paid + given.reduce((sum, { value }) => sum + value, 0);
  const heirs = new Set([...parts.filter(({ value }) => value > 0).map(({ personId }) => personId), ...given.map(({ to }) => to)]);
  const due = Math.min(left, Math.max(0, taxOnEstate(tax, all, heirs.size) - paid));
  const each = shareOut(due, parts.map(({ value }) => BigInt(value)));
  parts.forEach((part, i) => (part.tax = Math.min(part.value, each[i]!)));
}

// ---- How it is paid

/** What they still owe of other taxes. */
export const duesOf = (w: World, personId: Id): Cents => w.taxDue.reduce((sum, due) => (due.personId === personId ? sum + due.left : sum), 0);

/** What the dead still owed of a tax is owed by who has had something of theirs, in proportion, as it was to be paid; by nobody if there is nobody. */
export function passDues(w: World, deadId: Id, parts: readonly Pick<EstatePart, 'personId' | 'value'>[]): void {
  if (!w.taxDue.some(({ personId }) => personId === deadId)) return;
  w.taxDue = w.taxDue.flatMap((due) => {
    if (due.personId !== deadId) return [due];
    const each = shareOut(due.left, parts.map(({ value }) => BigInt(value)));
    return parts.flatMap(({ personId }, i): TaxDue[] => (each[i]! > 0 ? [{ ...due, personId, left: each[i]! }] : []));
  });
}

/** What they live on a month: of the player what it is, of the others the usual way of life. */
const spentM = (w: World, id: Id): Cents => (id === w.playerId ? livingCostM(w) : w.pack.params.lifestyles[1]);

/** They pay so much of the tax; of who is played it is kept count of. */
function pay(w: World, id: Id, amount: Cents): void {
  transfer(w, id, WORLD, amount, 'tax');
  if (id === w.playerId && w.player !== null) w.player.taxPaidTotal += amount;
}

/**
 * An heir pays the tax on their part, and `debt`, their part of what the dead had below zero: at once, if it leaves them enough to live on for a while; or, where most of what they have had is in shares, in
 * equal yearly parts from a year from now. Where it is in cash there always is enough.
 */
export function payAtOnce(w: World, part: EstatePart, fromId: Id, debt: Cents): void {
  const { personId, cash, tax } = part, { keepMonths, sharesPart, years } = w.pack.params.estate.tax;
  const owed = tax + debt, has = Math.max(0, balance(w, personId));
  const all = hadBy(w, part);
  const waits = has - keepMonths * spentM(w, personId) < owed && all - cash >= sharesPart * all;
  const now = waits ? 0 : Math.min(owed, has), left = owed - now;
  pay(w, personId, now);
  if (left > 0) w.taxDue.push({ personId, fromId, left, parts: years, nextDay: addMonths(w.day, 12) });
  if (personId === w.playerId && tax > 0) tellEstate(w, 'estateTax', { personId: fromId }, { tax, ...(left > 0 && { n: years, part: Math.ceil(left / years) }) });
}

/**
 * Each first of the month: whoever has a part of a tax due by now pays it. Who is played, and is of age, pays it whatever they have: if it is not there they are in the red, with the roads of insolvency.ts.
 * Anybody else sells for it what they have to, and pays what they can: the rest is asked for again the month after, and of who has nothing left to sell it is not asked any more.
 */
export function stepTaxDueMonth(w: World): void {
  for (const due of w.taxDue.filter(({ nextDay }) => nextDay <= w.day)) {
    const { personId } = due, isPlayer = personId === w.playerId, part = Math.ceil(due.left / due.parts);
    const mayOwe = isPlayer && !isMinor(w, personId);
    if (!mayOwe && balance(w, personId) < part) {
      sellForCash(w, personId, part, (companyId, sum) => isPlayer && tellEstate(w, 'taxSale', { companyId }, { sum }));
    }
    const paid = mayOwe ? part : Math.min(part, Math.max(0, balance(w, personId)));
    pay(w, personId, paid);
    due.left -= paid;
    if (paid === part) {
      due.parts -= 1;
      due.nextDay = addMonths(due.nextDay, 12);
    } else {
      due.nextDay = addMonths(w.day, 1);
      if (companiesOf(w, personId).length === 0) due.left = 0;
    }
    if (isPlayer) {
      if (due.left > 0) tellEstate(w, 'taxPart', {}, { part: paid, left: due.left });
      else tellEstate(w, 'taxOver', {}, {});
    }
  }
  if (w.taxDue.some(({ left }) => left === 0)) w.taxDue = w.taxDue.filter(({ left }) => left > 0);
}
