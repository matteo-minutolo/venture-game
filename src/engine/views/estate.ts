/** What the player leaves and to whom, the day somebody dies, and the story of who has been played. Of nobody else is it said what they would leave, nor to whom. */
import { hasNobody } from '../arrivals';
import { decidedBy } from '../blocs';
import { addMonths, isoFromDay, yearsBetween } from '../calendar';
import { companiesOf } from '../captable';
import { mostImportant } from '../careers';
import { dayAfterChoosing, dayAfterRetiring, die, goOnAsFirst } from '../dayAfter';
import { dynastyStory } from '../dynastyStory';
import { taxNeedOf, worthForTax } from '../estateTax';
import { facedBy } from '../faces';
import { giftTerms, mayInherit } from '../gifts';
import { isHoldingId } from '../holdingIds';
import { isHolding } from '../holdings';
import { familyGoesOn, livingCosts } from '../household';
import { foundOf, isMinor, kinOf, lastingPartners, relationOf, spouseOf, stepsFrom } from '../kin';
import { balance } from '../ledger';
import { dividendOf, dividendPerShare } from '../lifecycle';
import { isTooYoungFor } from '../minors';
import { pactAgainOn, pactBlock, pactOf } from '../pacts';
import { age } from '../people';
import { taxOn } from '../playerBooks';
import { rolesOf } from '../roles';
import { isLeftOut, retirementBlock } from '../succession';
import { traitsOf } from '../traits';
import type { Cents, Company, Day, EstatePart, Id, Pact, Will, World } from '../types';
import { companyOf } from '../util';
import { whoDecides, willBlock, willPreview } from '../will';
import type { CashWay, CompanyRef, EstateNowView, EstateView, GiftTerms, GoneView, HeirDayView, HolderRef, LifePerson, PactOffer, PactView, PactWay, PassingView, RetirementView, StoryView, TaxNeedView } from '../viewTypes';
import { holderOf, stateOf } from './common';
import { playedTies } from './houses';
import { duesView } from './dues';
import { arrivalsView } from './family';
import { lifePerson } from './news';
import { momentView } from './life';
import { personView } from './person';
import { characterView, knownNetWorth } from './player';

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

/** `lastId`: whose death or leaving it is asked about: the tax on what they have left comes first. */
function needView(w: World, personId: Id, paid: ReadonlyMap<Id, Cents>, lastId: Id | null = null): TaxNeedView | null {
  const need = taxNeedOf(w, personId);
  if (need === null) return null;
  const dues = duesView(w, personId).sort((a, b) => Number(b.fromId === lastId) - Number(a.fromId === lastId));
  const { left, part, cash, shortFrom } = need, earned = companiesOf(w, personId).reduce((sum, id) => sum + (paid.get(id) ?? 0) * companyOf(w, id).shares[personId]!, 0);
  const parts = Math.max(...w.taxDue.filter((due) => due.personId === personId).map((due) => due.parts));
  return { dues, left, part, parts, cash, earnedY: afterTax(w, earned), shortIso: shortFrom === null ? null : isoFromDay(shortFrom) };
}

const MOST_WAYS = 3;
/** Only where they decide by themself, and of what they have there themself: what is under a holding pays the holding. */
const waysOf = (w: World, personId: Id): CashWay[] => companiesOf(w, personId).filter((id) => decidesAlone(w, id, personId)).map((id) => {
  const c = companyOf(w, id);
  return { company: refOf(w, id), most: afterTax(w, dividendPerShare(w, c, dividendOf(w, c, 1)) * c.shares[personId]!) };
}).filter(({ most }) => most > 0).sort((a, b) => b.most - a.most).slice(0, MOST_WAYS);

/** What takes no working out: what the pages of Eredità have but for the will. */
export function estateNowView(w: World, obs: Id): EstateNowView | null {
  if (stateOf(w, obs) === null || obs !== w.playerId || w.passing !== null || !familyGoesOn(w)) return null;
  const { estate } = w.pack.params, mine = w.wills[obs] ?? null;
  return {
    cash: Math.max(0, balance(w, obs)), relatives: relativesOfPlayer(w, obs), isOfAge: !isTooYoungFor(w, obs, { c: 'writeWill', will: null }),
    held: companiesOf(w, obs).map((id) => { const c = companyOf(w, id); return { company: refOf(w, id), isHolding: isHolding(c), part: c.shares[obs]! / c.sharesOutstanding, isMine: whoDecides(w, id) === obs }; }),
    will: mine === null ? null : { heirId: mine.heirId, shares: mine.shares, cash: mine.cash, rest: mine.rest, writtenIso: isoFromDay(mine.day) },
    retirement: { block: retirementBlock(w), fromAge: estate.retirement.fromAge }, taxRule: { exempt: estate.tax.exemptEach, rate: estate.tax.rate },
    gifts: {
      left: Math.max(0, estate.gifts.aYear - w.gifts.filter(({ from, day }) => from === obs && addMonths(day, 12) > w.day).length), countYears: estate.gifts.countYears, answerYears: estate.gifts.answerYears,
      made: w.gifts.filter(({ from }) => from === obs).map(({ to, day, companyId, value, tax: paid }) => ({ to: lifePerson(w, to), iso: isoFromDay(day), company: companyId === null ? null : refOf(w, companyId), value, tax: paid })).reverse(),
    },
    due: duesView(w, obs), need: w.taxDue.length === 0 ? null : needView(w, obs, paidLastYear(w)), ways: waysOf(w, obs), isLast: hasNobody(w),
    pacts: Object.values(w.pacts).filter(({ memberIds }) => memberIds.includes(obs)).map((pact) => agreedView(w, pact)),
    pactYears: estate.pact.years, arrivals: arrivalsView(w),
  };
}

/** With the will as it is, or as it is being written: worked out by what would carry it out, on a copy (`willPreview`). Null where family does not count, and on the day of a death. */
export function estateView(w: World, obs: Id, will?: Omit<Will, 'day'> | null): EstateView | null {
  const now = estateNowView(w, obs);
  if (now === null) return null;
  const { estate } = w.pack.params, mine = w.wills[obs] ?? null;
  const block = !now.isOfAge ? 'notOfAge' as const : will == null ? null : willBlock(w, obs, will);
  const asked = block !== null || will === undefined ? mine : will;
  const { parts, total, tax, due, slights, needs, omitted, after: day } = willPreview(w, asked, die), paid = needs.length > 0 ? paidLastYear(w) : new Map<Id, Cents>();
  const theirs = needs.map(({ personId }) => ({ personId, ...needView(day, personId, paid, obs)! }));
  // Who decides is seen once all is done: somebody else leads what the player led, and may decide by that alone.
  const first = goOnAsFirst(day) ?? parts[0]?.personId ?? null;
  const hurt = new Set(slights.map(({ personId }) => personId)), most = Math.max(0, ...parts.map(({ value }) => value));
  const person = (id: Id) => lifePerson(w, id)!, held = new Set(companiesOf(w, obs));
  const partOf = (companyId: Id, shares: number) => shares / companyOf(w, companyId).sharesOutstanding;
  return {
    ...now, total, tax, taxYears: due.length > 0 ? estate.tax.years : 1,
    heirs: parts.map(({ personId, cash, shares, value, debt = 0, tax: theirs }) => ({
      person: person(personId), relation: relationOf(w, obs, personId) ?? 'relative', isMinor: isMinor(w, personId), part: total === 0 ? 0 : value / total, value, debt, tax: theirs, cash,
      shares: shares.map(([id, n]) => ({ ...refOf(w, id), shares: n, part: partOf(id, n) })), takes: hurt.has(personId) ? 'badly' : value < LESS * most ? 'less' : 'well',
    })),
    slighted: [...hurt],
    // What is under a holding goes with it, and is not divided.
    rules: [...held].map((companyId) => {
      const c = companyOf(w, companyId), shares = c.shares[obs]!, after = whoDecides(day, companyId);
      return {
        company: refOf(w, companyId), isHolding: isHolding(c), value: worthForTax(w, companyId, shares), part: partOf(companyId, shares), inside: isHolding(c) ? inside(w, companyId).size : 0,
        now: rulerOf(w, whoDecides(w, companyId)), after: rulerOf(w, after), isSure: after !== null && decidesAlone(day, companyId, after), isMine: after !== null && after === first,
      };
    }),
    block, needs: theirs, heirPacts: first === null || day.playerId !== first ? [] : pactWays(day, first), omitted: omitted === null ? null : lifePerson(w, omitted),
  };
}

export const giftView = (w: World, obs: Id, to: Id, companyId: Id | null, amount: number): GiftTerms => (obs === w.playerId && familyGoesOn(w) ? giftTerms(w, obs, to, companyId, amount) : { value: 0, tax: 0, block: 'notAllowed' });

/** Every relative of age with shares of it, those who have most first; and why one would not be in a pact on it. */
export function pactView(w: World, obs: Id, companyId: Id): PactOffer[] {
  const c = w.companies[companyId];
  if (c === undefined || obs !== w.playerId || !familyGoesOn(w)) return [];
  return Object.entries(c.shares).map(([key, shares]) => ({ id: Number(key), shares })).sort((one, other) => other.shares - one.shares || one.id - other.id).flatMap(({ id, shares }) => {
    const block = pactBlock(w, obs, companyId, id);
    return block === 'notAllowed' ? [] : [{ person: lifePerson(w, id)!, relation: relationOf(w, obs, id)!, part: shares / c.sharesOutstanding, block, ...(block === 'pactLately' && { againIso: isoFromDay(pactAgainOn(w, id)!) }) }];
  });
}

/** Where they do not decide by themself, and would with relatives who would agree: as few as it takes, those with most first. */
const pactWays = (w: World, personId: Id): PactWay[] => companiesOf(w, personId).filter((id) => !decidesAlone(w, id, personId)).flatMap((id) => {
  const c = companyOf(w, id), people: LifePerson[] = [];
  let votes = decidedBy(w, c, personId) / c.sharesOutstanding;
  for (const { person, part, block } of pactView(w, personId, id)) {
    if (votes > 0.5) break;
    if (block !== null) continue;
    people.push(person);
    votes += part;
  }
  return votes > 0.5 ? [{ company: refOf(w, id), people }] : [];
}).slice(0, MOST_WAYS);

function goneView(w: World, obs: Id, id: Id, day: Day): GoneView {
  const person = w.persons[id]!;
  return { person: lifePerson(w, id)!, bornIso: isoFromDay(person.birthDay), dayIso: isoFromDay(day), age: age(w, person), years: yearsBetween(w.dynasty!.heads.at(-1)!.from, day), life: personView(w, obs, id)?.life ?? [] };
}

/** A plain seat goes to who has the shares it came with; what they led or chaired they led themself. */
const postsLeft = (w: World, id: Id): HeirDayView['posts'] => (w.passing === null
  ? rolesOf(w, id).flatMap(({ companyId, kind, area }) => (kind === 'director' || kind === 'shareholder' ? [] : [{ ...refOf(w, companyId), kind, area }])).map(({ id: companyId, name: companyName, kind, area }) => ({ companyId, companyName, kind, area }))
  : mostImportant(w.past[id]?.posts ?? []).flatMap(({ companyId, companyName, kind, area, to }) => (to !== w.passing!.day || kind === 'director' ? [] : [{ companyId, companyName, kind, area }])));

/** What of being known goes on, as `passPublic` has it. The contracts of who has died today have ended with them: it is the log that says which. */
function knownLeft(w: World, id: Id, after: World): Pick<HeirDayView, 'known'> {
  const had = w.player!.publicLife.followers, { followers } = after.player!.publicLife, faceOf: Id[] = [];
  if (w.passing === null) faceOf.push(...facedBy(w, id).map((c) => c.id));
  else for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
    const { kind, personId, companyId, data } = w.news[i]!;
    if (kind === 'faceOver' && personId === id && data.how === 'gone' && companyId !== null) faceOf.unshift(companyId);
  }
  return had === 0 && faceOf.length === 0 ? {} : { known: { had, followers, faceOf: faceOf.map((companyId) => refOf(w, companyId)) } };
}

/** Null for who may not retire, or to nobody. `heirId`: whom to; null for the first who may go on. Its one copy of the world says all there is on that page. */
export function retirementView(w: World, obs: Id, heirId: Id | null = null): RetirementView | null {
  const left = stateOf(w, obs) === null || obs !== w.playerId || !familyGoesOn(w) ? null : dayAfterRetiring(w, heirId);
  return left && { keeps: left.keeps, tax: left.parts.reduce((sum, { tax }) => sum + tax, 0), heirs: left.heirs, day: dayOf(w, obs, left.heirId, left.after, left.parts) };
}

/** What that one finds when they go on, on the day of a death, or if the player retires to them. Null for whoever may not come after the player. */
export function heirDayView(w: World, obs: Id, heirId: Id): HeirDayView | null {
  if (w.passing === null) return retirementView(w, obs, heirId)?.day ?? null;
  if (stateOf(w, obs) === null || obs !== w.playerId || !familyGoesOn(w) || w.persons[heirId] === undefined) return null;
  const after = dayAfterChoosing(w, heirId);
  return after && dayOf(w, obs, heirId, after, w.passing.parts);
}

/** `after`: the world in which they are the one played. */
function dayOf(w: World, obs: Id, heirId: Id, after: World, parts: readonly EstatePart[]): HeirDayView {
  const own = parts.find(({ personId }) => personId === heirId), { cashLasts, salaryM, livingM } = characterView(after, heirId)!, ties = playedTies(after);
  const held = companiesOf(after, heirId).map((id) => ({ id, worth: worthForTax(after, id, companyOf(after, id).shares[heirId]!) })).sort((a, b) => b.worth - a.worth || a.id - b.id);
  return {
    person: lifePerson(after, heirId)!, relation: relationOf(w, obs, heirId) ?? 'relative', age: age(after, after.persons[heirId]!), isMinor: isMinor(after, heirId), worth: knownNetWorth(after, heirId), cash: balance(after, heirId),
    held: held.map(({ id }) => {
      const c = companyOf(after, id);
      return { company: refOf(after, id), isHolding: isHolding(c), inside: isHolding(c) ? inside(after, id).size : 0, part: c.shares[heirId]! / c.sharesOutstanding, ruler: rulerOf(after, whoDecides(after, id)), leader: rulerOf(after, after.persons[c.ceoId] === undefined ? null : c.ceoId) };
    }),
    seats: held.flatMap(({ id }) => (after.companies[id]!.board?.seats.some(({ holderId, sinceDay }) => holderId === heirId && sinceDay === w.day) === true ? [refOf(after, id)] : [])),
    need: needView(after, heirId, paidLastYear(after), obs), ways: waysOf(after, heirId), pacts: pactWays(after, heirId), houseM: livingCosts(after).house,
    isLeftOut: isLeftOut(after, obs, heirId, parts), value: own?.value ?? 0, tax: own?.tax ?? 0, firstMonth: cashLasts?.months === 0 && cashLasts.tax === undefined ? { comesIn: salaryM, goesOut: livingM } : null,
    others: parts.filter(({ personId }) => personId !== heirId).flatMap(({ personId, value, tax }) => { const person = lifePerson(w, personId); return person === null ? [] : [{ person, value, tax }]; }),
    ...(ties.length > 0 && { ties }), posts: postsLeft(w, obs), ...knownLeft(w, obs, after), gone: goneView(w, obs, obs, w.day),
  };
}

/** Null but for the day of a death. */
export function passingView(w: World, obs: Id): PassingView | null {
  const { passing } = w;
  if (passing === null || stateOf(w, obs) === null) return null;
  const dead = w.persons[passing.deadId]!;
  return {
    dead: lifePerson(w, dead.id)!, bornIso: isoFromDay(dead.birthDay), dayIso: isoFromDay(passing.day), age: age(w, dead), life: personView(w, obs, dead.id)?.life ?? [],
    years: yearsBetween(w.dynasty!.heads.at(-1)!.from, passing.day),
    parts: passing.parts.flatMap(({ personId, value, tax }) => { const person = lifePerson(w, personId); return person === null ? [] : [{ person, value, tax }]; }),
    leaves: [...new Set([...lastingPartners(w, dead.id), ...kinOf(w, dead.id).children, ...foundOf(w, dead.id), ...passing.parts.map(({ personId }) => personId)])].filter((id) => w.persons[id]?.deathDay === null).map((id) => lifePerson(w, id)!),
    choices: passing.playable.map((id) => ({ person: lifePerson(w, id)!, relation: relationOf(w, dead.id, id) ?? 'relative', age: age(w, w.persons[id]!), isMinor: isMinor(w, id) })),
  };
}

const decidesAlone = (w: World, companyId: Id, personId: Id): boolean => 2 * decidedBy(w, companyOf(w, companyId), personId) > companyOf(w, companyId).sharesOutstanding;

/** Null for who does not play. */
export function storyView(w: World, obs: Id): StoryView | null {
  if (w.dynasty === null || stateOf(w, obs) === null) return null;
  return {
    familyId: w.dynasty.familyId, family: w.families[w.dynasty.familyId]!.name, endedIso: w.dynasty.ended === undefined ? null : isoFromDay(w.dynasty.ended),
    chapters: dynastyStory(w).flatMap(({ personId, why, fromDay, toDay, worth, founded, led, lost, lived }, i, all) => {
      const person = lifePerson(w, personId), who = w.persons[personId] ?? w.past[personId], before = all[i - 1];
      if (person === null || who === undefined) return [];
      const { birthDay, deathDay } = who;
      const refs = (ids: Id[]) => ids.map((id) => refOf(w, id));
      return [{
        person, why, fromIso: isoFromDay(fromDay), toIso: toDay === null ? null : isoFromDay(toDay), age: { from: yearsBetween(birthDay, fromDay), to: yearsBetween(birthDay, toDay ?? w.day) },
        relation: before === undefined ? null : relationOf(w, before.personId, personId), bornIso: isoFromDay(birthDay), diedIso: deathDay === null ? null : isoFromDay(deathDay),
        worth, founded: refs(founded), led: refs(led), lost: refs(lost), life: personView(w, obs, personId)?.life ?? [], traits: personId === w.playerId ? traitsOf(w, personId) : [...(w.past[personId]?.traits ?? [])],
        children: kinOf(w, personId).children.flatMap((id) => lifePerson(w, id) ?? []),
        lived: lived.flatMap(({ personId: withId, moment }) => { const other = lifePerson(w, withId); return other === null ? [] : [{ person: other, moment: momentView(w, moment) }]; }),
      }];
    }),
  };
}
