/** What the player leaves and to whom, the day somebody dies, and the story of who has been played. Of nobody else is it said what they would leave, nor to whom. */
import { companiesDecidedBy, decidedBy } from '../blocs';
import { seenOpinion } from '../bonds';
import { addMonths, isoFromDay, yearsBetween } from '../calendar';
import { companiesOf } from '../captable';
import { mostImportant } from '../careers';
import { dynastyStory } from '../dynastyStory';
import { taxNeedOf, worthForTax } from '../estateTax';
import { giftTerms, mayInherit } from '../gifts';
import { isHoldingId } from '../holdingIds';
import { isHolding } from '../holdings';
import { familyGoesOn } from '../household';
import { isMinor, kinOf, relationOf, spouseOf, stepsFrom } from '../kin';
import { balance } from '../ledger';
import { dividendOf, dividendPerShare } from '../lifecycle';
import { isTooYoungFor } from '../minors';
import { pactBlock, pactOf } from '../pacts';
import { age } from '../people';
import { taxOn } from '../playerBooks';
import { retirementBlock, retirementTerms } from '../succession';
import { traitsOf } from '../traits';
import type { Cents, Company, Id, Pact, Will, World } from '../types';
import { companyOf } from '../util';
import { willBlock, willPreview } from '../will';
import type { CashWay, CompanyRef, EstateView, GiftTerms, HolderRef, PactOffer, PactView, PassingView, StoryView, TaxNeedView } from '../viewTypes';
import { holderOf, stateOf } from './common';
import { lifePerson } from './news';
import { personView } from './person';

const refOf = (w: World, id: Id): CompanyRef => ({ id, name: w.companies[id]?.name ?? w.tombstones[id]?.name ?? '' });

/** Those a will may name, and to whom something may be given: the nearest first, and of these the eldest. As many as a page can hold, and whoever is named already. */
const MOST_RELATIVES = 30, STEPS = 6;
function relativesOfPlayer(w: World, obs: Id): EstateView['relatives'] {
  const will = w.wills[obs], named = new Set(will === undefined ? [] : [will.heirId, ...[...Object.values(will.shares), will.cash, will.rest].flat().map(([id]) => id)]);
  const spouse = spouseOf(w, obs), steps = stepsFrom(w, obs, STEPS);
  const near = [...steps].filter(([id]) => mayInherit(w, obs, id)).map(([id, n]) => ({ id, n: id === spouse ? 0 : n, relation: relationOf(w, obs, id)!, born: w.persons[id]!.birthDay }))
    .sort((one, other) => one.n - other.n || Number(other.relation === 'child') - Number(one.relation === 'child') || one.born - other.born || one.id - other.id);
  return near.filter(({ id }, i) => i < MOST_RELATIVES || named.has(id)).flatMap(({ id, relation }) => {
    const person = lifePerson(w, id);
    return person === null ? [] : [{ person, relation, age: age(w, w.persons[id]!) }];
  });
}

/** From here down it is less than the others have, for who looks at it: under so much of what the first of them has. */
const LESS = 0.85;
const rulerOf = (w: World, id: Id | null): HolderRef | null => (id === null ? null : { id, ...holderOf(w, id) });
/** How many companies work under it, at every level, each once. */
function inside(w: World, holdingId: Id, seen = new Set<Id>()): Set<Id> {
  for (const id of companiesOf(w, holdingId)) {
    if (isHoldingId(id)) inside(w, id, seen);
    else seen.add(id);
  }
  return seen;
}

function agreedView(w: World, { id, companyId, leadId, memberIds, since, until }: Pact): PactView {
  const { shares, sharesOutstanding } = companyOf(w, companyId);
  const members = memberIds.map((one) => ({ ...lifePerson(w, one)!, part: (shares[one] ?? 0) / sharesOutstanding }));
  return { id, company: refOf(w, companyId), lead: lifePerson(w, leadId)!, members, sinceIso: isoFromDay(since), untilIso: isoFromDay(until), part: members.reduce((sum, one) => sum + one.part, 0) };
}

/** The pact in which the player is on that company; null if none, and for anybody else: with whom somebody votes is for who votes. */
export function pactOn(w: World, obs: Id, c: Company): PactView | null {
  const pact = obs === w.playerId ? pactOf(w, c, obs) : null;
  return pact && agreedView(w, pact);
}

/** What a share of each company has paid in the last year. */
function paidLastYear(w: World): Map<Id, Cents> {
  const paid = new Map<Id, Cents>();
  for (let i = w.news.length - 1; i >= 0 && addMonths(w.news[i]!.day, 12) > w.day; i--) {
    const { kind, companyId, data } = w.news[i]!;
    if (kind === 'dividend' && companyId !== null) paid.set(companyId, (paid.get(companyId) ?? 0) + Number(data.perShare));
  }
  return paid;
}
const afterTax = (w: World, gross: Cents): Cents => gross - taxOn(w, gross);

function needView(w: World, personId: Id, paid: ReadonlyMap<Id, Cents>): TaxNeedView | null {
  const need = taxNeedOf(w, personId);
  if (need === null) return null;
  const { left, part, cash, shortFrom } = need, earned = companiesOf(w, personId).reduce((sum, id) => sum + (paid.get(id) ?? 0) * companyOf(w, id).shares[personId]!, 0);
  const parts = Math.max(...w.taxDue.filter((due) => due.personId === personId).map((due) => due.parts));
  return { left, part, parts, cash, earnedY: afterTax(w, earned), shortIso: shortFrom === null ? null : isoFromDay(shortFrom) };
}

const MOST_WAYS = 3;
/** Only where they decide by themself, and of what they have there themself: what is under a holding pays the holding. */
const waysOf = (w: World, personId: Id): CashWay[] => companiesOf(w, personId).filter((id) => decidesAlone(w, id, personId)).map((id) => {
  const c = companyOf(w, id);
  return { company: refOf(w, id), most: afterTax(w, dividendPerShare(w, c, dividendOf(w, c, 1)) * c.shares[personId]!) };
}).filter(({ most }) => most > 0).sort((a, b) => b.most - a.most).slice(0, MOST_WAYS);

/** With the will as it is, or as it is being written: worked out by what would carry it out, on a copy (`willPreview`). Null where family does not count, and on the day of a death. */
export function estateView(w: World, obs: Id, will?: Omit<Will, 'day'> | null): EstateView | null {
  if (stateOf(w, obs) === null || obs !== w.playerId || w.passing !== null || !familyGoesOn(w)) return null;
  const { estate } = w.pack.params, mine = w.wills[obs] ?? null;
  const block = isTooYoungFor(w, obs, { c: 'writeWill', will: null }) ? 'notOfAge' as const : will == null ? null : willBlock(w, obs, will);
  const { parts, total, tax, untaxed, due, rules, slights, needs, after: next } = willPreview(w, block !== null || will === undefined ? mine : will);
  const hurt = new Set(slights.map(({ personId }) => personId)), most = Math.max(0, ...parts.map(({ value }) => value));
  const person = (id: Id) => lifePerson(w, id)!, held = new Set(companiesOf(w, obs));
  const paid = needs.length > 0 || w.taxDue.length > 0 ? paidLastYear(w) : new Map<Id, Cents>();
  const terms = will === undefined ? retirementTerms(w) : null, partOf = (companyId: Id, shares: number) => shares / companyOf(w, companyId).sharesOutstanding;
  return {
    total, cash: Math.max(0, balance(w, obs)), tax, taxYears: due.length > 0 ? estate.tax.years : 1, untaxed,
    heirs: parts.map(({ personId, cash, shares, value, tax: theirs }) => ({
      person: person(personId), relation: relationOf(w, obs, personId) ?? 'relative', isMinor: isMinor(w, personId), part: total === 0 ? 0 : value / total, value, tax: theirs, cash,
      shares: shares.map(([id, n]) => ({ ...refOf(w, id), shares: n, part: partOf(id, n) })), takes: hurt.has(personId) ? 'badly' : value < LESS * most ? 'less' : 'well',
    })),
    slighted: [...hurt],
    // What is under a holding goes with it, and is not divided.
    rules: rules.filter(({ companyId }) => held.has(companyId)).map(({ companyId, now, after }) => {
      const c = companyOf(w, companyId), shares = c.shares[obs]!;
      return {
        company: refOf(w, companyId), isHolding: isHolding(c), value: worthForTax(w, companyId, shares), part: partOf(companyId, shares), inside: isHolding(c) ? inside(w, companyId).size : 0,
        now: rulerOf(w, now), after: rulerOf(w, after), isMine: after !== null && after === parts[0]?.personId,
      };
    }),
    relatives: relativesOfPlayer(w, obs), block,
    will: mine === null ? null : { heirId: mine.heirId, shares: mine.shares, cash: mine.cash, rest: mine.rest, writtenIso: isoFromDay(mine.day) },
    retirement: { block: retirementBlock(w), fromAge: estate.retirement.fromAge, keeps: terms?.keeps ?? 0, tax: terms?.tax ?? 0, heirs: terms?.heirs ?? [] },
    gifts: {
      left: Math.max(0, estate.gifts.aYear - w.gifts.filter(({ from, day }) => from === obs && addMonths(day, 12) > w.day).length), countYears: estate.gifts.countYears, answerYears: estate.gifts.answerYears,
      made: w.gifts.filter(({ from }) => from === obs).map(({ to, day, companyId, value, tax: paid }) => ({ to: lifePerson(w, to), iso: isoFromDay(day), company: companyId === null ? null : refOf(w, companyId), value, tax: paid })).reverse(),
    },
    due: w.taxDue.filter(({ personId }) => personId === obs).map(({ fromId, left, parts: n, nextDay }) => ({ fromId, from: lifePerson(w, fromId), left, parts: n, nextIso: isoFromDay(nextDay) })),
    need: needView(w, obs, paid), needs: needs.map(({ personId }) => ({ personId, ...needView(next, personId, paid)! })), ways: waysOf(w, obs),
    pacts: Object.values(w.pacts).filter(({ memberIds }) => memberIds.includes(obs)).map((pact) => agreedView(w, pact)),
    pactYears: estate.pact.years,
    arrivals: w.dynasty?.grace === undefined || w.dynasty.grace.came === true ? null : { most: estate.grace.descendants, ages: estate.grace.ages },
  };
}

export const giftView = (w: World, obs: Id, to: Id, companyId: Id | null, amount: number): GiftTerms => (obs === w.playerId && familyGoesOn(w) ? giftTerms(w, obs, to, companyId, amount) : { value: 0, tax: 0, block: 'notAllowed' });

/** Every relative of age with shares of it, those who have most first; and why one would not be in a pact on it. */
export function pactView(w: World, obs: Id, companyId: Id): PactOffer[] {
  const c = w.companies[companyId];
  if (c === undefined || obs !== w.playerId || !familyGoesOn(w)) return [];
  return Object.entries(c.shares).map(([key, shares]) => ({ id: Number(key), shares })).filter(({ id, shares }) => shares > 0 && w.persons[id] !== undefined && mayInherit(w, obs, id) && !isMinor(w, id))
    .sort((one, other) => other.shares - one.shares || one.id - other.id)
    .flatMap(({ id, shares }) => {
      // As the command says it, but for what they think, which is what the player can tell. Whoever cannot be asked at all is not there.
      const block = pactBlock(w, obs, companyId, id, (one) => seenOpinion(w, one)?.value ?? 0);
      return block === 'notAllowed' ? [] : [{ person: lifePerson(w, id)!, relation: relationOf(w, obs, id)!, part: shares / c.sharesOutstanding, block }];
    });
}

/** Null but for the day of a death. */
export function passingView(w: World, obs: Id): PassingView | null {
  const { passing } = w;
  if (passing === null || stateOf(w, obs) === null) return null;
  const dead = w.persons[passing.deadId]!, paid = paidLastYear(w);
  return {
    dead: lifePerson(w, dead.id)!, bornIso: isoFromDay(dead.birthDay), dayIso: isoFromDay(passing.day), age: age(w, dead), life: personView(w, obs, dead.id)?.life ?? [],
    // A plain seat goes to who has the shares it came with; what they led or chaired they led themself.
    posts: mostImportant(w.past[dead.id]?.posts ?? []).flatMap(({ companyId, companyName, kind, area, to }) => (to !== passing.day || kind === 'director' ? [] : [{ companyId, companyName, kind, area }])),
    years: yearsBetween(w.dynasty!.heads.at(-1)!.from, passing.day),
    parts: passing.parts.flatMap(({ personId, cash, shares, value, tax }) => {
      const person = lifePerson(w, personId);
      const due = w.taxDue.find((one) => one.personId === personId && one.fromId === dead.id);
      return person === null ? [] : [{
        person, cash, shares: shares.map(([id, n]) => ({ ...refOf(w, id), shares: n })), value, tax, decides: companiesDecidedBy(w, personId).filter((id) => decidesAlone(w, id, personId)).map((id) => refOf(w, id)),
        seats: shares.flatMap(([id]) => (w.companies[id]?.board?.seats.some(({ holderId, sinceDay }) => holderId === personId && sinceDay === passing.day) === true ? [refOf(w, id)] : [])),
        need: needView(w, personId, paid), ways: waysOf(w, personId),
        due: due === undefined ? null : { left: due.left, parts: due.parts, nextIso: isoFromDay(due.nextDay) },
      }];
    }),
    choices: passing.playable.map((id) => ({ person: lifePerson(w, id)!, relation: relationOf(w, dead.id, id) ?? 'relative', age: age(w, w.persons[id]!), isMinor: isMinor(w, id) })),
  };
}

const decidesAlone = (w: World, companyId: Id, personId: Id): boolean => 2 * decidedBy(w, companyOf(w, companyId), personId) > companyOf(w, companyId).sharesOutstanding;

/** Null for who does not play. */
export function storyView(w: World, obs: Id): StoryView | null {
  if (w.dynasty === null || stateOf(w, obs) === null) return null;
  return {
    familyId: w.dynasty.familyId, family: w.families[w.dynasty.familyId]!.name, endedIso: w.dynasty.ended === undefined ? null : isoFromDay(w.dynasty.ended),
    chapters: dynastyStory(w).flatMap(({ personId, why, fromDay, toDay, worth, founded, led, lost }, i, all) => {
      const person = lifePerson(w, personId), who = w.persons[personId] ?? w.past[personId], before = all[i - 1];
      if (person === null || who === undefined) return [];
      const { birthDay, deathDay } = who;
      const refs = (ids: Id[]) => ids.map((id) => refOf(w, id));
      return [{
        person, why, fromIso: isoFromDay(fromDay), toIso: toDay === null ? null : isoFromDay(toDay), age: { from: yearsBetween(birthDay, fromDay), to: yearsBetween(birthDay, toDay ?? w.day) },
        relation: before === undefined ? null : relationOf(w, before.personId, personId), bornIso: isoFromDay(birthDay), diedIso: deathDay === null ? null : isoFromDay(deathDay),
        worth, founded: refs(founded), led: refs(led), lost: refs(lost), life: personView(w, obs, personId)?.life ?? [], traits: personId === w.playerId ? traitsOf(w, personId) : [...(w.past[personId]?.traits ?? [])],
        children: kinOf(w, personId).children.flatMap((id) => lifePerson(w, id) ?? []),
      }];
    }),
  };
}
