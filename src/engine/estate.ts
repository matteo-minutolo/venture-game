/**
 * How what somebody leaves is divided, and the only road by which it moves (`settleEstate`): shares in whole numbers and money to the cent, the tax included. Of a group only the shares that the dead had
 * themself are divided: what is under them does not move. Called by people.ts once their loans are paid and what they had promised has come back.
 */
import { note } from './bonds';
import { addMonths, yearsBetween } from './calendar';
import { companiesOf, transferShares } from './captable';
import { duesOf, givenBy, hadBy, passDues, payAtOnce, shareOut, taxParts, worthForTax } from './estateTax';
import { basisOf } from './basis';
import { takeWithCost } from './gifts';
import { foundOf, isMinor, kinOf, relationOf, relativesOf, spouseOf } from './kin';
import { balance, transfer } from './ledger';
import { carriesOn, houseOf, playedHouse } from './houses';
import { slightHouses } from './houseTies';
import { tellEstate } from './legacy';
import type { EstateTold } from './legacy';
import { WORLD } from './types';
import type { Bequest, Cents, EstatePart, Id, Relation, World } from './types';
import { companyOf, mulDiv } from './util';

/** A part of the whole, exact: three children of three children have a ninth, and not nearly. */
interface Part { num: bigint; den: bigint }
/** Who has which part of something, in the order in which they come first. */
type Parts = Map<Id, Part>;

const ALL: Part = { num: 1n, den: 1n };
const times = (a: Part, b: Part): Part => ({ num: a.num * b.num, den: a.den * b.den });
const outOf = (num: number, den: number): Part => ({ num: BigInt(num), den: BigInt(den) });
function add(parts: Parts, id: Id, { num, den }: Part): void {
  if (num === 0n) return;
  const had = parts.get(id);
  parts.set(id, had === undefined ? { num, den } : { num: had.num * den + num * had.den, den: had.den * den });
}

const isAlive = (w: World, id: Id): boolean => w.persons[id]?.deathDay === null;

/**
 * Those who come from them: their children, and whoever was found to (`Kin.from`), alive or remembered. Of these the first alone where one is the parent of another: those who come from the parent stand in the
 * place of the parent, as in any family, and each by themself once nobody remembers the parent; so what each of them has does not change with what the world forgets.
 */
function childrenOf(w: World, id: Id): Id[] {
  const found = foundOf(w, id);
  return [...new Set([...kinOf(w, id).children, ...found.filter((one) => !kinOf(w, one).parents.some((parent) => found.includes(parent)))])];
}

/** Of those the grown before the others, then the eldest. */
const byAge = (w: World, ids: readonly Id[]): Id[] => {
  const bornOn = (id: Id) => (w.persons[id] ?? w.past[id])?.birthDay ?? 0;
  return [...ids].sort((a, b) => Number(isMinor(w, a)) - Number(isMinor(w, b)) || bornOn(a) - bornOn(b) || a - b);
};

/** Equal parts of `whole` among them, that of who has died among those who come from them; whoever has left nobody counts for nothing. */
function amongLines(w: World, ids: readonly Id[], whole: Part, into: Parts): void {
  const lines = byAge(w, ids).filter((id) => goesOn(w, id));
  for (const id of lines) {
    const part = times(whole, outOf(1, lines.length));
    if (isAlive(w, id)) add(into, id, part);
    else amongLines(w, childrenOf(w, id), part, into);
  }
}
const goesOn = (w: World, id: Id): boolean => isAlive(w, id) || childrenOf(w, id).some((child) => goesOn(w, child));

/** By blood, for certain: what is left to nobody nearer goes to one of these, and never to who has only married into the family. */
const FAR: readonly Relation[] = ['grandparent', 'uncle', 'cousin', 'ancestor', 'descendant'];
const FAR_STEPS = 5;

/** Of those by blood who are not their children, whoever comes first: the parents, but never the player, for money does not go up the generations; then brothers and sisters, the player too; then one more. */
function othersByBlood(w: World, deadId: Id, whole: Part, into: Parts): void {
  const { parents } = kinOf(w, deadId);
  const living = parents.filter((id) => isAlive(w, id) && id !== w.playerId);
  if (living.length > 0) return amongLines(w, living, whole, into);
  const siblings = [...new Set(parents.flatMap((id) => childrenOf(w, id)))].filter((id) => id !== deadId);
  if (siblings.some((id) => goesOn(w, id))) return amongLines(w, siblings, whole, into);
  const far = relativesOf(w, deadId, FAR_STEPS).filter((id) => isAlive(w, id) && id !== w.playerId)
    .flatMap((id) => {
      const rank = FAR.indexOf(relationOf(w, deadId, id)!);
      return rank === -1 ? [] : [{ id, rank }];
    }).sort((a, b) => a.rank - b.rank);
  const [first] = byAge(w, far.filter(({ rank }) => rank === far[0]!.rank).map(({ id }) => id));
  if (first !== undefined) add(into, first, whole);
}

/**
 * Who has which part where no will says it (R224). Who they were married to and their children have equal parts, that of the first growing by the year unless they have children together; what it lacks goes to
 * the others by blood. The player has something from who came before them, and from a childless brother or sister; never from who they have married, nor from who comes from them.
 */
function byRule(w: World, deadId: Id): Parts {
  const parts: Parts = new Map(), children = childrenOf(w, deadId).filter((id) => goesOn(w, id));
  const spouseId = spouseOf(w, deadId);
  let left = ALL;
  if (spouseId !== null && spouseId !== w.playerId && isAlive(w, spouseId)) {
    const together = childrenOf(w, deadId).some((id) => kinOf(w, id).parents.includes(spouseId));
    const wed = w.persons[deadId]!.wed, years = wed === undefined ? 0 : yearsBetween(wed.day, w.day);
    // Of whom no wedding is written it was before the game began, and they have a child who began it.
    const whole = together || wed === undefined ? 1000 : Math.min(1000, Math.round(1000 * years * w.pack.params.estate.split.spouseY));
    const theirs = outOf(whole, 1000 * (children.length + 1));
    left = { num: theirs.den - theirs.num, den: theirs.den };
    const others: Parts = new Map();
    if (left.num > 0n) (children.length > 0 ? amongLines : othersByBloodOf)(w, children.length > 0 ? children : [deadId], left, others);
    // With nobody by blood all of it is theirs.
    if (others.size === 0) return new Map([[spouseId, ALL]]);
    for (const [id, part] of others) add(parts, id, part);
    add(parts, spouseId, theirs);
    return parts;
  }
  if (children.length > 0) amongLines(w, children, left, parts);
  else othersByBlood(w, deadId, left, parts);
  return parts;
}
const othersByBloodOf = (w: World, [deadId]: readonly Id[], whole: Part, into: Parts): void => othersByBlood(w, deadId!, whole, into);

/** The family of the world whose name goes on, or not, with the heirs of who has died: the great one they were of, or else that of their surname, which may have been one; or that of their children, where these have
 * another: whoever has gone into a family by a wedding leaves what they have in it. Null in a game begun before, and for that of who is played, who divides as they say. */
function nameOf(w: World, deadId: Id): Id | null {
  if (w.pack.params.houses.reach !== 'world') return null;
  const own = houseOf(w, deadId) ?? w.persons[deadId]!.familyId, children = kinOf(w, deadId).children.flatMap((id) => (w.persons[id] ?? w.past[id])?.familyId ?? []);
  const familyId = children.length === 0 || children.includes(own) ? own : children[0]!;
  return familyId === playedHouse(w) ? null : familyId;
}
/** Whether that heir goes on with the name; who was married to the dead does too, unless they are of another great family. */
const goesOnWith = (w: World, familyId: Id, deadId: Id, id: Id): boolean => carriesOn(w, familyId, id) || (id === spouseOf(w, deadId) && houseOf(w, id) === null);
/**
 * Of what the rule gives, the companies: a family leaves them to who goes on with its name, and to who has married into another a part of theirs (`HouseParams.ways.marriedOut`), or none; what they would have had is of
 * the others, each by their part. As the rule has it where nobody goes on with it.
 */
function ofCompanies(w: World, deadId: Id, rule: Parts, less = w.pack.params.houses.ways.marriedOut): Parts {
  const familyId = nameOf(w, deadId);
  if (familyId === null) return rule;
  const weights = new Map([...rule.keys()].map((id) => [id, goesOnWith(w, familyId, deadId, id) ? 1000 : Math.round(1000 * less)]));
  if (new Set(weights.values()).size === 1) return rule;
  const den = [...rule.values()].reduce((all, one) => all * one.den, 1n), partOf = (id: Id): bigint => ((rule.get(id)!.num * den) / rule.get(id)!.den) * BigInt(weights.get(id)!);
  const all = [...rule.keys()].reduce((sum, id) => sum + partOf(id), 0n), parts: Parts = new Map();
  for (const id of rule.keys()) add(parts, id, { num: partOf(id), den: all });
  return parts;
}

/**
 * Who has what a will does not say where nobody has it by the rule, for it would be of nobody (R236): whom it wants to go on, or else who is left most by it, by what all of it is worth for the tax, and of two
 * who are left as much the elder. Null where somebody has it by the rule, or the will names nobody who is alive.
 */
export function whoHasTheRest(w: World, deadId: Id): Id | null {
  const will = w.wills[deadId];
  if (will === undefined || byRule(w, deadId).size > 0) return null;
  const mayHave = (id: Id) => id !== deadId && isAlive(w, id);
  if (will.heirId !== null && mayHave(will.heirId)) return will.heirId;
  const left = new Map<Id, bigint>();
  const leave = (line: readonly Bequest[] | undefined, worth: Cents) => {
    for (const [id, part] of line !== undefined && line.length > 0 ? line : will.rest) if (mayHave(id)) left.set(id, (left.get(id) ?? 0n) + BigInt(worth) * BigInt(part));
  };
  leave(will.cash, Math.max(0, balance(w, deadId)));
  for (const companyId of companiesOf(w, deadId)) leave(will.shares[companyId], worthForTax(w, companyId, companyOf(w, companyId).shares[deadId]!));
  const all = [...left].sort(([a, one], [b, other]) => (one === other ? w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b : one > other ? -1 : 1));
  return all[0]?.[0] ?? null;
}

/** So much of a thing that cannot be cut further, to each their part; the remainder to whoever comes first of them, by `order`. */
function divideUp(total: number, parts: Parts, order: readonly Id[]): Map<Id, number> {
  const ids = [...parts.keys()].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const den = ids.reduce((all, id) => all * parts.get(id)!.den, 1n);
  const each = shareOut(total, ids.map((id) => (parts.get(id)!.num * den) / parts.get(id)!.den));
  return new Map(ids.map((id, i) => [id, each[i]!]));
}

/**
 * Who has what, before the tax: by the will; without one, or for what it does not say or cannot be, as `byRule` has it. The first is whoever the will says, or else who comes first by the rule: they have what
 * does not divide. Empty if there is nobody, or nothing. If they owed more than they had it is theirs all the same, with nothing left of its worth (R231). It moves nothing. `onlyId`: who has
 * all of it where the rule has nobody; to be said of whoever has no relatives written (`heirOf`, people.ts).
 */
export function divide(w: World, deadId: Id, onlyId: Id | null = whoHasTheRest(w, deadId)): EstatePart[] {
  const will = w.wills[deadId];
  const rule: Parts = onlyId === null ? byRule(w, deadId) : new Map([[onlyId, ALL]]);
  const companies = onlyId === null ? ofCompanies(w, deadId, rule) : rule, money = onlyId === null ? ofCompanies(w, deadId, rule, w.pack.params.houses.ways.marriedOutMoney) : rule;
  /** What a line of the will says, whoever is no more replaced by the rule. */
  const parted = (line: readonly Bequest[], rule: Parts): Parts => {
    if (line.length === 0) return rule;
    const parts: Parts = new Map();
    let lost = 0;
    for (const [id, part] of line) {
      if (isAlive(w, id) && id !== deadId) add(parts, id, outOf(part, 1000));
      else lost += part;
    }
    if (rule.size > 0) for (const [id, part] of rule) add(parts, id, times(part, outOf(lost, 1000)));
    return parts;
  };
  const sayOf = (line: readonly Bequest[] | undefined, rule: Parts): Parts => parted(line !== undefined && line.length > 0 ? line : will?.rest ?? [], rule);
  const named = will === undefined ? [] : [...(will.heirId === null ? [] : [will.heirId]), ...rule.keys(), ...[...Object.values(will.shares), will.cash, will.rest].flat().map(([id]) => id)];
  const order = [...new Set(will === undefined ? rule.keys() : named)];
  const parts = new Map<Id, EstatePart & { gross: Cents }>();
  const of = (personId: Id) => {
    if (!parts.has(personId)) parts.set(personId, { personId, cash: 0, shares: [], value: 0, tax: 0, gross: 0 });
    return parts.get(personId)!;
  };
  const cash = balance(w, deadId);
  if (cash > 0) {
    for (const [id, sum] of divideUp(cash, sayOf(will?.cash, money), order)) {
      if (sum === 0) continue;
      of(id).cash = sum;
      of(id).gross += sum;
    }
  }
  for (const companyId of companiesOf(w, deadId)) {
    const held = companyOf(w, companyId).shares[deadId]!;
    const had = [...divideUp(held, sayOf(will?.shares[companyId], companies), order)].filter(([, shares]) => shares > 0);
    // What all of them were worth is divided, and not worked out for each: together they have neither more nor less.
    const worth = shareOut(worthForTax(w, companyId, held), had.map(([, shares]) => BigInt(shares)));
    had.forEach(([id, shares], i) => {
      of(id).shares.push([companyId, shares]);
      of(id).gross += worth[i]!;
    });
  }
  const all = [...parts.values()].sort((a, b) => order.indexOf(a.personId) - order.indexOf(b.personId));
  const owed = Math.max(0, -cash) + duesOf(w, deadId), gross = all.reduce((sum, one) => sum + one.gross, 0);
  const debts = shareOut(Math.min(owed, gross), all.map((one) => BigInt(one.gross)));
  return all.map(({ gross: had, ...part }, i) => ({ ...part, value: Math.max(0, had - debts[i]!) }));
}

/**
 * To be asked before anything is moved: what the dead owe beyond all they have is owed by whoever they gave something to in the last years, when they retired too, each in proportion to what it was worth and
 * never beyond it, in yearly parts as a tax; or who gives everything away the day before they die would take their debts with them. As it is for who is about to lose the game (`callBackGifts`), but nobody
 * has to sell on that day.
 */
export function askThoseGiven(w: World, deadId: Id): void {
  const { gifts: { answerYears }, tax: { years } } = w.pack.params.estate;
  const beyond = Math.max(0, -balance(w, deadId)) + duesOf(w, deadId) - Math.max(0, balance(w, deadId)) - companiesOf(w, deadId).reduce((sum, id) => sum + worthForTax(w, id, companyOf(w, id).shares[deadId]!), 0);
  if (beyond <= 0) return;
  const had = new Map<Id, Cents>();
  for (const { from, to, day, value } of w.gifts) if (from === deadId && addMonths(day, 12 * answerYears) > w.day && isAlive(w, to)) had.set(to, (had.get(to) ?? 0) + value);
  const all = [...had.values()].reduce((sum, one) => sum + one, 0), asked = Math.min(beyond, all);
  if (asked === 0) return;
  // The few cents that do not divide are of the first who can still bear one: so nobody is asked for more than they had.
  const each = [...had].map(([to, value]) => ({ to, value, left: mulDiv(asked, value, all).quotient }));
  let rest = asked - each.reduce((sum, { left }) => sum + left, 0);
  for (const one of each) {
    if (rest > 0 && one.left < one.value) {
      one.left += 1;
      rest -= 1;
    }
    if (one.left === 0) continue;
    w.taxDue.push({ personId: one.to, fromId: deadId, left: one.left, parts: years, nextDay: addMonths(w.day, 12) });
    if (one.to === w.playerId) tellEstate(w, 'giftAnswers', { personId: deadId }, { owed: one.left, n: years });
  }
}

/**
 * Moves it: cash, then shares, then the tax from each; what the shares had cost goes along (`Person.basis`), the part of who is to be played included, for `passOn` to take from there. Returns the parts as
 * they came to be, the tax written in them. What the dead had below zero, and what they still owed of another tax, is owed by the heirs, each for their part and never for more than they have had: what
 * is beyond that is owed by nobody any more (R231), but for who was given something lately (`askThoseGiven`).
 */
export function settleEstate(w: World, deadId: Id, parts: EstatePart[]): EstatePart[] {
  if (isMended(w, deadId, new Set(companiesOf(w, deadId)))) tellEstate(w, 'willMended', { personId: deadId }, {});
  const slights = slightsOf(w, deadId, parts);
  taxParts(w, deadId, parts);
  const hole = Math.max(0, -balance(w, deadId));
  // By what each has had, and not by what is left of it: where that is next to nothing, some would owe more than they have had.
  const had = parts.map((part) => ({ personId: part.personId, value: hadBy(w, part) }));
  const all = had.reduce((sum, { value }) => sum + value, 0), theirs = Math.min(hole, all);
  const debts = shareOut(theirs, had.map(({ value }) => BigInt(value)));
  transfer(w, WORLD, deadId, hole, 'inheritance');
  const costs = new Map(companiesOf(w, deadId).map((id) => {
    const each = parts.map(({ shares }) => BigInt(shares.find(([one]) => one === id)?.[1] ?? 0));
    const cost = basisOf(w, deadId, id);
    return [id, cost === null ? null : shareOut(cost, each)] as const;
  }));
  parts.forEach(({ personId, cash, shares }, i) => {
    transfer(w, deadId, personId, cash, 'inheritance');
    for (const [companyId, n] of shares) {
      takeWithCost(w, personId, companyId, n, costs.get(companyId)?.[i] ?? null);
      transferShares(w, companyId, deadId, personId, n);
    }
  });
  const dues = passDues(w, deadId, had, all - theirs);
  parts.forEach((part, i) => {
    const debt = debts[i]! + (dues.get(part.personId) ?? 0);
    if (debt > 0) part.debt = debt;
    if (part.personId === w.playerId) tellPlayer(w, deadId, part);
    payAtOnce(w, part, deadId, debts[i]!);
  });
  // The weight of the kind is that of who has just less than enough: a part of it, and three times it for nothing at all.
  for (const { personId, against, weight } of slights) note(w, personId, against, 'slighted', undefined, undefined, weight / w.pack.params.bonds.weights.slighted);
  slightHouses(w, slights);
  return parts;
}

/** `personId` holds it against `against`, who has the most, that they have had less than half of what would have been theirs; `weight`: how much, in points of opinion. */
export interface Slight { personId: Id; against: Id; weight: number }

/**
 * Who feels left out by those parts: by what each would have had without a will, what they were given in these years included, or it would be enough to give it all away before; but for what was divided when
 * they retired, that was reckoned on that day. Not a small child, who does not reckon; and nobody where nothing is.
 */
export function slightsOf(w: World, deadId: Id, parts: readonly EstatePart[]): Slight[] {
  const { slighted: { below, most } } = w.pack.params.estate, least = w.pack.params.bonds.weights.slighted;
  const had = new Map<Id, Cents>(), retired = w.dynasty?.heads.find(({ personId }) => personId === deadId)?.to ?? null;
  for (const { to, value, day } of givenBy(w, deadId)) if (retired === null || day > retired) had.set(to, (had.get(to) ?? 0) + value);
  for (const { personId, value } of parts) had.set(personId, (had.get(personId) ?? 0) + value);
  const all = [...had.values()].reduce((sum, one) => sum + one, 0);
  const against = [...had].reduce<[Id, Cents] | null>((first, one) => (first === null || one[1] > first[1] ? one : first), null)?.[0];
  if (against === undefined || all === 0) return [];
  const familyId = nameOf(w, deadId), cash = parts.reduce((sum, part) => sum + part.cash, 0);
  return [...byRule(w, deadId)].flatMap(([personId, { num, den }]): Slight[] => {
    // Whoever has married into another family knows that the companies stay with the name: theirs is a part of the money.
    const whole = familyId !== null && !goesOnWith(w, familyId, deadId, personId) ? cash * w.pack.params.houses.ways.marriedOutMoney : all;
    const enough = below * Number((BigInt(Math.floor(whole)) * num) / den), theirs = had.get(personId) ?? 0;
    if (theirs >= enough || personId === against || isMinor(w, personId)) return [];
    return [{ personId, against, weight: Math.round(least + (most - least) * (1 - theirs / enough)) }];
  });
}

/** Whether the will names somebody, or something, that is no more. */
function isMended(w: World, deadId: Id, held: ReadonlySet<Id>): boolean {
  const will = w.wills[deadId];
  if (will === undefined) return false;
  const lines = [...Object.values(will.shares), will.cash, will.rest];
  return Object.keys(will.shares).some((id) => !held.has(Number(id))) || lines.flat().some(([id]) => !isAlive(w, id));
}

/** What is told of a part to who has had it. */
export const toldOf = ({ cash, shares, debt }: EstatePart): EstateTold['inherited'] => ({ ...(cash > 0 && { cash }), ...(shares.length > 0 && { companies: shares.length }), ...(debt !== undefined && { debt }) });

/** Who is played has had something: they are told; and it is no growth of theirs since they married (R199). */
function tellPlayer(w: World, deadId: Id, part: EstatePart): void {
  const { personId, value, tax } = part;
  tellEstate(w, 'inherited', { personId: deadId }, toldOf(part));
  const wed = w.persons[personId]!.wed;
  if (wed?.ownWorth !== undefined) wed.ownWorth += value - tax;
}
