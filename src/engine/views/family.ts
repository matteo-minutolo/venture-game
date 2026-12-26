/**
 * What the interface reads about the family of the player: who lives with them, what waits for a choice, what it costs, and the tree. Nothing hidden is in it: how close two are
 * and what a child is good at are words, an illness says what is felt and never how it ends. What may be asked, and on what terms, is for the module that answers it.
 */
import { addMonths, isoFromDay, nextQuarterStart, quarterStart, ymd } from '../calendar';
import { adoptable, adoptionBlock, childBlock } from '../children';
import { attentionTaken, isResting } from '../health';
import { familyAsks, familyGoesOn, livingCosts } from '../household';
import { householdOf, kinOf, relationOf, relativesOf, spouseOf } from '../kin';
import { balance } from '../ledger';
import { closenessOf, partnersFor, separationTerms, weddingTerms } from '../marriage';
import { age, whoIs } from '../people';
import { lookForPlaces, placingBlock } from '../placing';
import { mentorOffers, schoolOffers, studiesOffers } from '../schooling';
import { realNameOf } from '../teamViews';
import type { Care, CourtGesture, Id, Ill, MeetingPlace, World } from '../types';
import { COURT_GESTURES } from '../types';
import type {
  AdoptionView, ChildView, ConditionView, CourtGestureView, CourtshipView, CoupleView, FamilyAskView, FamilyView, PartnersView, PlacesView, SpouseView, TreeNode, TreeView,
} from '../viewTypes';
import { stateOf } from './common';
import { lifePerson } from './news';

const isPlaying = (w: World, obs: Id): boolean => stateOf(w, obs) !== null && familyGoesOn(w);

function gestureViews(w: World, lately: readonly number[]): CourtGestureView[] {
  const { gestures, gesturesAMonth } = w.pack.params.marriage;
  const isEnough = lately.filter((day) => ymd(day).m === ymd(w.day).m && ymd(day).y === ymd(w.day).y).length >= gesturesAMonth;
  return COURT_GESTURES.map((gesture: CourtGesture) => {
    const cost = gestures[gesture].cost[w.player!.lifestyle];
    return { gesture, cost, attention: gestures[gesture].attention, block: isEnough ? 'enoughThisMonth' : cost > Math.max(0, balance(w, w.playerId!)) ? 'insufficientCash' : null };
  });
}

function coupleView(w: World, withId: Id, since: number, warmth: number, lately: readonly number[]): CoupleView {
  return { person: lifePerson(w, withId)!, age: age(w, w.persons[withId]!), sinceIso: isoFromDay(since), closeness: closenessOf(w, warmth), gestures: gestureViews(w, lately) };
}

function courtshipView(w: World): CourtshipView | null {
  const { courtship } = w.player!;
  if (courtship === null) return null;
  return {
    ...coupleView(w, courtship.withId, courtship.since, courtship.warmth, courtship.lately), hasProposed: courtship.proposed !== undefined,
    wedding: weddingTerms(w) ?? { cost: w.pack.params.marriage.wedding[w.player!.lifestyle], answer: 'no', block: 'notYet' },
  };
}

function spouseView(w: World, me: Id): SpouseView | null {
  const { wed } = w.persons[me]!;
  if (wed === undefined) return null;
  const { shares, ...terms } = separationTerms(w) ?? { grown: 0, settlement: 0, cash: 0, shares: [] };
  return {
    ...coupleView(w, wed.to, wed.day, wed.warmth ?? 0, wed.lately ?? []),
    coldUntilIso: wed.coldSince === undefined ? null : isoFromDay(addMonths(wed.coldSince, w.pack.params.marriage.cold.months)),
    separation: { ...terms, shares: shares.map((one) => ({ ...one, companyName: w.companies[one.companyId]?.name ?? '' })) },
  };
}

/** STUB of Task 8: no words yet of what a child is like, nor stars once they can be told. */
function childView(w: World, me: Id, id: Id): ChildView {
  const { upbringing } = w.persons[id]!;
  const other = kinOf(w, id).parents.find((parent) => parent !== me);
  const isOfAge = w.day >= (upbringing?.since ?? 0);
  return {
    person: lifePerson(w, id)!, age: age(w, w.persons[id]!), otherParent: other === undefined ? null : lifePerson(w, other), words: [], abilities: null,
    upbringing: upbringing === undefined ? null : {
      school: upbringing.school, sinceIso: isOfAge ? isoFromDay(upbringing.since) : null, mentor: upbringing.mentorId === null ? null : lifePerson(w, upbringing.mentorId),
      studies: upbringing.studies === undefined ? null : { level: upbringing.studies.level, field: upbringing.studies.field, untilIso: isoFromDay(upbringing.studies.until) },
      schools: schoolOffers(w, id), studiesOffers: studiesOffers(w, id),
      mentors: mentorOffers(w, id).flatMap((offer) => { const person = lifePerson(w, offer.mentorId); return person === null ? [] : [{ ...offer, person }]; }),
    },
  };
}

/** As far as an illness is news (health.ts). */
const ILL_STEPS = 2;

function conditionView(w: World, { id: condition, since, care }: Ill, isMine: boolean, isHome: boolean): ConditionView {
  const { care: levels, rest } = w.pack.params.health;
  const isSerious = condition === 'serious';
  const byLevel = <T>(of: (level: Care) => T): [T, T, T] => [of(0), of(1), of(2)];
  return {
    condition, sinceIso: isoFromDay(since), attention: isMine ? attentionTaken(w, { id: condition, care }) : 0,
    // Who lives apart sees to it by themself.
    care: isHome && isSerious ? {
      level: care, costsM: byLevel((level) => levels[level].costM), buys: isMine ? 'time' : 'odds', attention: isMine ? byLevel((level) => attentionTaken(w, { id: condition, care: level })) : null,
    } : null,
    rest: isMine && isSerious ? { upTo: rest.upTo, isResting: isResting(w) } : null,
  };
}

/** What waits for a choice about the family; nothing for any other observer. */
export const familyAskViews = (w: World, obs: Id): FamilyAskView[] => (!isPlaying(w, obs) ? [] : familyAsks(w).flatMap(({ kind, personId, since, until }) => {
  const person = lifePerson(w, personId);
  return person === null ? [] : [{ kind, person, sinceIso: isoFromDay(since), untilIso: isoFromDay(until) }];
}));

export function familyView(w: World, obs: Id): FamilyView | null {
  if (!isPlaying(w, obs)) return null;
  const costs = livingCosts(w), home = new Set(householdOf(w));
  const children = kinOf(w, obs).children.filter((id) => w.persons[id]?.deathDay === null).sort((a, b) => w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b);
  return {
    name: w.families[w.dynasty!.familyId]!.name, courtship: courtshipView(w), spouse: spouseView(w, obs), children: children.map((id) => childView(w, obs, id)),
    child: { wants: w.player!.wantsChild !== undefined, block: childBlock(w) },
    // Of who lives apart what is known of them: only something serious.
    health: [...new Set([...home, ...relativesOf(w, obs, ILL_STEPS)])].flatMap((id) => {
      const ills = w.persons[id]?.ills ?? [];
      return ills.length === 0 ? [] : [{ person: lifePerson(w, id)!, conditions: ills.map((ill) => conditionView(w, ill, id === obs, home.has(id))) }];
    }),
    costs: { ...costs, total: Object.values(costs).reduce((sum, part) => sum + part, 0) }, asks: familyAskViews(w, obs),
  };
}

export function partnersView(w: World, obs: Id, place: MeetingPlace, sex: 'm' | 'f' | null): PartnersView {
  const quarter = quarterStart(w.day);
  const none: PartnersView = { quarter, untilIso: isoFromDay(nextQuarterStart(w.day) - 1), offers: [] };
  if (!isPlaying(w, obs)) return none;
  const block = spouseOf(w, obs) !== null ? 'alreadyWed' : w.player!.courtship !== null ? 'courtsAlready' : null;
  return {
    ...none,
    offers: partnersFor(w, place, sex).map((offer) => ({
      ...offer, age: age(w, { birthDay: offer.birthDay, deathDay: null }), block: block ?? (offer.cost > Math.max(0, balance(w, obs)) ? 'insufficientCash' : null),
    })),
  };
}

export function adoptionView(w: World, obs: Id): AdoptionView {
  const { y: year } = ymd(w.day);
  if (!isPlaying(w, obs)) return { year, block: null, offers: [] };
  const offers = adoptable(w).map((offer) => ({ ...offer, age: age(w, { birthDay: offer.birthDay, deathDay: null }) }));
  const isShort = offers.length > 0 && offers.every(({ cost }) => cost > Math.max(0, balance(w, obs)));
  return { year, block: adoptionBlock(w) ?? (isShort ? 'insufficientCash' : null), offers };
}

export function placesView(w: World, obs: Id, personId: Id): PlacesView | null {
  const person = lifePerson(w, personId);
  if (!isPlaying(w, obs) || person === null || w.persons[personId] === undefined || personId === obs) return null;
  const block = placingBlock(w, personId);
  const nameOf = (id: Id) => w.companies[id]?.name ?? '';
  const { offers, tooGoodFor } = lookForPlaces(w, personId);
  return {
    person, block, offers: offers.map((offer) => ({ ...offer, companyName: nameOf(offer.post.companyId) })), tooGoodFor: tooGoodFor.map((companyId) => ({ companyId, companyName: nameOf(companyId) })),
  };
}

/** The most generations that are given at once, up and down together. */
export const MOST_GENERATIONS = 4;

/**
 * The tree around somebody, as far as so many generations: theirs, their parents' and children's, and so on; with whom each had children or was married to. STUB of Task 8:
 * who is one step away, whatever is asked.
 */
export function treeView(w: World, obs: Id, rootId: Id, generations: number): TreeView | null {
  const root = whoIs(w, rootId);
  if (root === null) return null;
  // Of who has the name of a real person nothing is told of any kin, and they are told as nobody's.
  const isReal = (id: Id) => { const one = whoIs(w, id); return one === null || realNameOf(w, one) === 'whole'; };
  const { parents, partners, children } = isReal(rootId) || Math.min(MOST_GENERATIONS, Math.trunc(generations)) < 1 ? { parents: [], partners: [], children: [] } : kinOf(w, rootId);
  const known = (ids: readonly Id[]) => ids.filter((id) => !isReal(id));
  const node = (id: Id, generation: number): TreeNode[] => {
    const one = whoIs(w, id);
    if (one === null) return [];
    const kin = isReal(id) ? { parents: [], partners: [], children: [] } : kinOf(w, id);
    const near = known([...kin.parents, ...kin.partners, ...kin.children]);
    return [{
      id, name: `${one.firstName} ${one.lastName}`, sex: one.sex, bornYear: isReal(id) ? null : ymd(one.birthDay).y, diedYear: one.deathDay === null ? null : ymd(one.deathDay).y,
      relation: id === obs ? 'self' : stateOf(w, obs) === null ? null : relationOf(w, obs, id), generation, parents: known(kin.parents), partners: known(kin.partners),
      hasMore: near.some((other) => !shown.has(other)),
    }];
  };
  const shown = new Set([rootId, ...known(parents), ...known(partners), ...known(children)]);
  return { rootId, nodes: [...known(parents).flatMap((id) => node(id, 1)), ...node(rootId, 0), ...known(partners).flatMap((id) => node(id, 0)), ...known(children).flatMap((id) => node(id, -1))] };
}
