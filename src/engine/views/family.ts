/**
 * What the interface reads about the family of the player: who lives with them, what waits for a choice, what it costs, and the tree. Nothing hidden is in it: how close two are
 * and what a child is good at are words, an illness says what is felt and never how it ends. What may be asked, and on what terms, is for the module that answers it.
 */
import { mayFind, wouldEnd } from '../arrivals';
import { addMonths, isoFromDay, nextQuarterStart, quarterStart, ymd } from '../calendar';
import { adoptable, adoptionBlock, childBlock } from '../children';
import { greatDayOf, livesAtHome } from '../greatDays';
import { attentionTaken, isResting } from '../health';
import { familyAsks, familyGoesOn, livingCosts } from '../household';
import { incomeM } from '../jobs';
import { foundOf, householdOf, kinOf, relationOf, relativesOf, spouseOf } from '../kin';
import { balance } from '../ledger';
import { abilityView } from '../knowledge';
import { closenessOf, partnersFor, separationTerms, weddingTerms } from '../marriage';
import { age, whoIs } from '../people';
import { lookForPlaces, placingBlock } from '../placing';
import { rolesOf } from '../roles';
import { canBeTold, inCareOf, isWard, mentorBlock, mentorOffers, schoolOffers, studiesOffers, wishOf } from '../schooling';
import { realNameOf } from '../teamViews';
import { traitsSeen } from '../traits';
import type { Ability, Care, CourtGesture, Id, Ill, MeetingPlace, Relation, World } from '../types';
import { ABILITIES, COURT_GESTURES } from '../types';
import type {
  ArrivalsView, AdoptionView, ChildView, ChildWord, ConditionView, CourtGestureView, CourtshipView, CoupleView, FamilyAskView, FamilyView, GreatDayView, PartnersView, PlacesView, SpouseView, TreeNode, TreeView,
} from '../viewTypes';
import { stateOf } from './common';
import { publicWealth, weddingTieView } from './houses';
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
  return { person: lifePerson(w, withId)!, age: age(w, w.persons[withId]!), sinceIso: isoFromDay(since), closeness: closenessOf(w, warmth), gestures: gestureViews(w, lately), ...weddingTieView(w, withId) };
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
    ...coupleView(w, wed.to, wed.day, wed.warmth ?? 0, wed.lately ?? []), worth: publicWealth(w, wed.to),
    coldUntilIso: wed.coldSince === undefined ? null : isoFromDay(addMonths(wed.coldSince, w.pack.params.marriage.cold.months)),
    separation: { ...terms, esteem: w.pack.params.bonds.weights.left, hasChildren: kinOf(w, w.playerId!).children.some((id) => kinOf(w, wed.to).children.includes(id)), shares: shares.map((one) => ({ ...one, companyName: w.companies[one.companyId]?.name ?? '' })) },
  };
}

/** From this age it can be seen what a child likes. */
const LIKES_FROM = 4;
const LIKES: Record<Ability, ChildWord> = { lead: 'leader', finance: 'careful', operations: 'handy', commercial: 'sociable', product: 'curious' };

/** What they do for a living: at the head of something first, a seat last. */
const postOf = (w: World, id: Id): ChildView['post'] => {
  const role = rolesOf(w, id).find(({ kind }) => kind !== 'shareholder');
  return role === undefined ? null : { companyId: role.companyId, companyName: w.companies[role.companyId]?.name ?? '', kind: role.kind, area: role.area };
};

/** What a wedding has made of the two families, if they are allies since. */
function alliedBy(w: World, id: Id): Pick<GreatDayView, 'house' | 'allianceYears'> {
  const { house } = weddingTieView(w, id);
  return house?.tie === 'alliance' ? { house: { familyId: house.familyId, name: house.name }, allianceYears: house.allianceYears } : {};
}

/** For so many days a great day is still fresh. */
const FRESH_DAYS = 7;
/** The great days of so many days, the newest first; nothing for any other observer. */
export function greatDayViews(w: World, obs: Id, days = FRESH_DAYS): GreatDayView[] {
  const found: GreatDayView[] = [];
  if (!isPlaying(w, obs)) return found;
  // Those of whoever was played before are not theirs: a wedding of a parent is not a wedding of the child's.
  const { heads } = w.dynasty!, since = Math.max(w.day - days, heads.length > 1 ? heads.at(-1)!.from : -Infinity);
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day > since; i--) {
    const { id: newsId, day, personId, data } = w.news[i]!, kind = greatDayOf(w.news[i]!);
    const person = kind === null || personId === null ? null : lifePerson(w, personId);
    if (kind === null || person === null) continue;
    const isDeath = kind === 'death';
    found.push({
      newsId, kind, dateIso: isoFromDay(day), person, other: typeof data.otherId === 'number' ? lifePerson(w, data.otherId) : null,
      relation: kind === 'greatHouse' ? 'self' : kind === 'myWedding' ? 'spouse' : kind === 'birth' ? 'child' : data.relation === undefined ? 'courted' : data.relation as Relation,
      age: !isDeath ? null : typeof data.age === 'number' ? data.age : age(w, whoIs(w, person.id)!), how: kind !== 'birth' ? null : data.how === 'adopted' ? 'adopted' : 'born',
      ...(kind === 'greatHouse' && { house: { familyId: Number(data.houseId), name: String(data.house) }, why: data.why === 'name' ? 'name' as const : 'rich' as const }),
      ...(kind === 'myWedding' ? alliedBy(w, person.id) : kind === 'childWedding' && typeof data.otherId === 'number' ? alliedBy(w, data.otherId) : {}),
    });
  }
  return found;
}

/** What they like, until there is more to tell of them, comes of nothing that is hidden (`wishOf`); what they are good at is told as anybody's, once it can be. */
function childView(w: World, me: Id, id: Id): ChildView {
  const { upbringing } = w.persons[id]!;
  // Of a child of theirs; of the others who they come from is on their own page.
  const other = kinOf(w, me).children.includes(id) ? kinOf(w, id).parents.find((parent) => parent !== me) : undefined;
  const isOfAge = w.day >= (upbringing?.since ?? 0);
  return {
    person: lifePerson(w, id)!, relation: id === me ? 'self' : relationOf(w, me, id) ?? 'relative', age: age(w, w.persons[id]!), otherParent: other === undefined ? null : lifePerson(w, other), words: age(w, w.persons[id]!) < LIKES_FROM || canBeTold(w, me, id) ? [] : [LIKES[wishOf(w, id).field]], traits: traitsSeen(w, me, id).known,
    isHome: livesAtHome(w, id), spouse: spouseOf(w, id) === null ? null : lifePerson(w, spouseOf(w, id)!), post: postOf(w, id),
    abilities: canBeTold(w, me, id) ? ABILITIES.map((ability) => abilityView(w, me, id, ability)) : null,
    upbringing: upbringing === undefined ? null : {
      school: upbringing.school, sinceIso: isOfAge ? isoFromDay(upbringing.since) : null,
      // Asked about on the first of the month before: until the next one it can be said what has been chosen.
      fromIso: !isOfAge && upbringing.since <= addMonths(w.day - ymd(w.day).d + 1, 1) ? isoFromDay(upbringing.since) : null,
      pays: isWard(w, id) && upbringing.helped !== true ? 'them' : 'you', mentor: upbringing.mentorId === null ? null : lifePerson(w, upbringing.mentorId),
      studies: upbringing.studies === undefined ? null : { level: upbringing.studies.level, field: upbringing.studies.field, untilIso: isoFromDay(upbringing.studies.until) },
      schools: schoolOffers(w, id), studiesOffers: studiesOffers(w, id),
      mentors: mentorOffers(w, id).flatMap((offer) => { const person = lifePerson(w, offer.mentorId); return person === null ? [] : [{ ...offer, person }]; }),
      mayHaveMentor: mentorBlock(w, w.persons[id]!) === null,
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
      level: care, costsM: byLevel((level) => levels[level].costM), buys: isMine ? 'both' : 'odds', attention: isMine ? byLevel((level) => attentionTaken(w, { id: condition, care: level })) : null,
    } : null,
    rest: isMine && isSerious ? { upTo: rest.upTo, isResting: isResting(w) } : null,
  };
}

/** What waits for a choice about the family; nothing for any other observer. */
export const familyAskViews = (w: World, obs: Id): FamilyAskView[] => (!isPlaying(w, obs) ? [] : familyAsks(w).flatMap(({ kind, personId, since, until }) => {
  const person = lifePerson(w, personId);
  return person === null ? [] : [{ kind, person, sinceIso: isoFromDay(since), untilIso: until === null ? null : isoFromDay(until), ...(personId === obs && { mine: true as const }) }];
}));

/** Null where there is nobody to find. */
export function arrivalsView(w: World): ArrivalsView | null {
  const { descendants: most, ages } = w.pack.params.estate.grace;
  return mayFind(w) ? { most, ages, wouldEnd: wouldEnd(w) } : null;
}

export function familyView(w: World, obs: Id): FamilyView | null {
  if (!isPlaying(w, obs)) return null;
  const { net, generic } = incomeM(w, obs);
  const costs = livingCosts(w), home = new Set(householdOf(w));
  const children = kinOf(w, obs).children.filter((id) => w.persons[id]?.deathDay === null).sort((a, b) => w.persons[a]!.birthDay - w.persons[b]!.birthDay || a - b);
  return {
    name: w.families[w.dynasty!.familyId]!.name, courtship: courtshipView(w), spouse: spouseView(w, obs), children: children.map((id) => childView(w, obs, id)),
    wards: inCareOf(w).filter((id) => !children.includes(id)).map((id) => childView(w, obs, id)),
    found: foundOf(w, obs).filter((id) => w.persons[id]?.deathDay === null).map((id) => childView(w, obs, id)),
    child: { wants: w.player!.wantsChild !== undefined, wishedIso: w.player!.wantsChild === undefined ? null : isoFromDay(w.player!.wantsChild), block: childBlock(w) },
    // Of who lives apart what is known of them: only something serious.
    health: [...new Set([...home, ...relativesOf(w, obs, ILL_STEPS)])].flatMap((id) => {
      const ills = w.persons[id]?.ills ?? [];
      return ills.length === 0 ? [] : [{ person: lifePerson(w, id)!, relation: id === obs ? null : relationOf(w, obs, id), conditions: ills.map((ill) => conditionView(w, ill, id === obs, home.has(id))) }];
    }),
    costs: { ...costs, total: Object.values(costs).reduce((sum, part) => sum + part, 0) }, incomeM: net + (generic ?? 0), asks: familyAskViews(w, obs), greatDays: greatDayViews(w, obs), arrivals: arrivalsView(w),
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
      ...offer, ...(offer.id !== null && weddingTieView(w, offer.id)), age: age(w, { birthDay: offer.birthDay, deathDay: null }), block: block ?? (offer.cost > Math.max(0, balance(w, obs)) ? 'insufficientCash' : null),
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
    person, block, offers: offers.map((offer) => ({ ...offer, companyName: nameOf(offer.post.companyId) })), tooGoodFor: tooGoodFor.map((post) => ({ post, companyName: nameOf(post.companyId) })),
  };
}

/** The most generations that are given at once, up and down together. */
export const MOST_GENERATIONS = 4;

/** The most people that are given at once: whoever is further away comes with a branch of their own. */
const MOST_IN_TREE = 60;

/**
 * The tree around somebody: as many generations as asked, up and down together, and there who they come from with their brothers and sisters, whoever comes from all these, and who each has
 * had children with or married. The nearest first, up to `MOST_IN_TREE`; `hasMore` says of whom there are others. Of who has married into it the own family is left for later.
 */
export function treeView(w: World, obs: Id, rootId: Id, generations: number): TreeView | null {
  if (whoIs(w, rootId) === null) return null;
  // Of who has the name of a real person nothing is told of any kin, and they are told as nobody's.
  const isReal = (id: Id) => { const one = whoIs(w, id); return one === null || realNameOf(w, one) === 'whole'; };
  const known = new Map<Id, { parents: Id[]; partners: Id[]; children: Id[] }>();
  const near = (id: Id) => {
    let own = known.get(id);
    if (own === undefined) {
      const { parents, partners, children, from } = isReal(id) ? { parents: [], partners: [], children: [], from: undefined } : kinOf(w, id);
      // Of who was found to come from somebody nobody knows by how many steps: the first of them stands under who it was, and so do the others through them.
      const above = parents.length === 0 && from !== undefined ? [from] : parents, found = foundOf(w, id), below = [...children, ...found.filter((one) => kinOf(w, one).parents.length === 0)];
      const told = (ids: readonly Id[]) => ids.filter((one) => !isReal(one));
      known.set(id, own = { parents: told(above), partners: told(partners), children: told(below) });
    }
    return own;
  };
  const [least, most] = rowsAround(rootId, Math.max(1, Math.min(MOST_GENERATIONS, Math.trunc(generations) || 1)), near);
  /** In which generation each is, in the order in which they are found. Who has married into the family leads no further. */
  const shown = new Map<Id, number>([[rootId, 0]]);
  const line: { id: Id; isAbove: boolean }[] = [{ id: rootId, isAbove: true }];
  const add = (id: Id, generation: number, next: { isAbove: boolean } | null) => {
    if (shown.has(id) || generation < least || generation > most || shown.size >= MOST_IN_TREE) return;
    shown.set(id, generation);
    if (next !== null) line.push({ id, ...next });
  };
  for (const { id, isAbove } of line) {
    const generation = shown.get(id)!, { parents, partners, children } = near(id);
    for (const one of partners) add(one, generation, null);
    if (isAbove) for (const one of parents) add(one, generation + 1, { isAbove: true });
    for (const one of children) add(one, generation - 1, { isAbove: false });
  }
  const isPlayer = stateOf(w, obs) !== null;
  const nodes = [...shown].map(([id, generation]): TreeNode => {
    const one = whoIs(w, id)!, { parents, partners, children } = near(id);
    return {
      id, name: `${one.firstName} ${one.lastName}`, sex: one.sex, bornYear: isReal(id) ? null : ymd(one.birthDay).y, diedYear: one.deathDay === null ? null : ymd(one.deathDay).y,
      relation: id === obs ? 'self' : isPlayer ? relationOf(w, obs, id) : null, generation, parents, partners, hasMore: [...parents, ...partners, ...children].some((other) => !shown.has(other)),
    };
  });
  return { rootId, nodes };
}

/** The lowest generation to show and the highest, so many in all: one up and one down in turn, as long as there is somebody there. */
function rowsAround(rootId: Id, count: number, near: (id: Id) => { parents: Id[]; children: Id[] }): [least: number, most: number] {
  let above = [rootId], below = [rootId], [least, most] = [0, 0], isUp = true;
  for (let left = count - 1, idle = 0; left > 0 && idle < 2; isUp = !isUp) {
    const next: Id[] = isUp ? above.flatMap((id) => near(id).parents) : below.flatMap((id) => near(id).children);
    if (isUp) above = next;
    else below = next;
    if (next.length === 0) { idle++; continue; }
    idle = 0;
    left--;
    if (isUp) most++;
    else least--;
  }
  return [least, most];
}
