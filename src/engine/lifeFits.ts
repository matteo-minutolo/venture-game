/**
 * Whom a life card may be about, and whether what it says would be true today: the kinds of people of `LifeWho` and the needs of `LifeNeed`,
 * asked of the world as it is. Nothing is drawn or changed here (see lifeEvents.ts). What the player could not know decides nothing, for a card
 * that comes would tell it: how good and how rich somebody is are what the player can see of it.
 */
import { talksOf } from './bargain';
import { everyPerson } from './beside';
import { isFamilyFriend, seenOpinion, tieWith } from './bonds';
import { addMonths, yearsBetween } from './calendar';
import { holdersOf } from './captable';
import { isTheirs } from './blocs';
import { isHoldingId } from './holdingIds';
import { houseOf, membersOf, playedHouse } from './houses';
import { tieBetween, tieTerms } from './houseTies';
import { holdingsById, workingOf } from './holdings';
import { offersFor, stillOffers } from './faces';
import { fameOf, fameStars } from './fame';
import { isReal } from './identities';
import { isMinor, isTold, kinOf, minorsOf, relationOf, relativesOf, spouseOf } from './kin';
import { abilityView, estimate, publicNetWorth } from './knowledge';
import { balance } from './ledger';
import { OLDEST, WITH_COMPANY } from './lifeCatalogue';
import type { InvitedMet, LifeCardDef, LifeNeed, LifeWho, Met } from './lifeCatalogue';
import { closenessOf } from './marriage';
import { EXEC_AREAS, operativePayM, salaryFor } from './pay';
import { ADULT_AGE, age } from './people';
import { seatFeeM } from './jobs';
import { popularityOf, popularityStars } from './publicLife';
import { attentionOf, directorsOf, rolesOf } from './roles';
import { annualRevenue } from './valuation';
import { ABILITIES } from './types';
import type { Ability, Cents, Company, Day, Head, Id, Pact, Tie, TraitId, World } from './types';

/** Whom and which company a card is about. */
export interface Subject { personId: Id | null; companyId: Id | null }

/** Years since when somebody is an old acquaintance; and for which shares that somebody has inherited are still a surprise. */
const OLD_YEARS = 5, HEIR_YEARS = 2;
/** Days at work in the same place, after which two people have worked together. */
const TOGETHER_DAYS = 180;
/** For how many years a holding has been there when nobody remembers what for. */
const FORGOTTEN_YEARS = 4;
/** For how many years a holding has paid nothing when somebody in it says so. */
const UNPAID_YEARS = 3;
/** For how many years two families have been at feud when somebody says that it goes on since long. */
const OLD_FEUD_YEARS = 3;
/** From this part of the limit of attention on, hardly any is left. */
const TIRED = 0.9;
/** Whoever could pay a better way of life for so many years lives simply because they like to, and shares no rent; and nor does who is paid so many times what it costs. */
const SIMPLY_YEARS = 2, SIMPLY_PAY = 1.5;
/** Whoever could pay the best way of life for so many years is rich. */
const RICH_YEARS = 15;
/** From so many stars of finance somebody goes to no evening course of it. */
const FINANCE_STARS = 3.5;
/** From this age on a child has something to say of their brothers and sisters. */
const TALKS_FROM = 4;
/** How far a relative may be, by steps, to want something of the family for themself. */
const KIN_STEPS = 4;
/** A mentor is at least as old as the player, or as this. */
const MENTOR_AGE = 45;

/** What has been worked out in this look at the world, by what it is and then by whom: null outside of one (see `inOneLook`). */
let found: Map<string, Map<unknown, unknown>> | null = null;

/**
 * Asks of every card whom it may be about without working anything out twice: the same few things are asked of everybody the player has ever met, for as many
 * cards as there are. Nothing of the world may change meanwhile, and nothing is remembered afterwards.
 */
export function inOneLook<T>(work: () => T): T {
  const before = found;
  found = new Map();
  try {
    return work();
  } finally {
    found = before;
  }
}

function once<K, T>(what: string, key: K, work: () => T): T {
  if (found === null) return work();
  let known = found.get(what);
  if (known === undefined) found.set(what, (known = new Map()));
  if (known.has(key)) return known.get(key) as T;
  const answer = work();
  known.set(key, answer);
  return answer;
}

/** Whether a card may be about them, or bring them: alive, of age but for a child of the player's, not the player, and not somebody with a real name, or a relative of theirs, of whom nothing is invented. One that is waiting already goes on (`isStillTrue`). */
const isFit = (w: World, id: Id): boolean => once('fit', id, () => {
  const person = w.persons[id];
  return person !== undefined && person.deathDay === null && id !== w.playerId && (age(w, person) >= ADULT_AGE || isMinorOfTheirs(w, id)) && !isReal(w, id);
});

/** A child of the player's who is not of age: the only minor a card may be about, and only one that says so (`LifeWho`). */
const isMinorOfTheirs = (w: World, id: Id): boolean => kinOf(w, w.playerId!).children.includes(id) && isMinor(w, id);

/**
 * Whether they are of the family of the player by anything but having brought them up, were or are married to them, or are courted: what is said of somebody one has met, works with or is
 * a friend of would not be true of them. Parents may be in both.
 */
const isOfTheirs = (w: World, id: Id): boolean => once('theirs', id, () => {
  if (w.player!.courtship?.withId === id) return true;
  const relation = relationOf(w, w.playerId!, id);
  return relation !== null && relation !== 'parent';
});

/** What they think of the player, as far as the player may know it: a card that comes must not tell a trait they have not discovered (R178). */
export const thinksOf = (w: World, id: Id): number => once('thinks', id, () => seenOpinion(w, id)?.value ?? 0);
const tieOf = (w: World, id: Id): Tie | null => once('tie', id, () => tieWith(w, id)?.tie ?? null);
const hasTie = (w: World, tie: Tie): boolean => Object.keys(w.bonds).some((id) => tieOf(w, Number(id)) === tie);
const parentsOf = (w: World): Id[] => w.persons[w.playerId!]!.kin?.parents ?? [];
const execsOf = (c: Company): Id[] => EXEC_AREAS.flatMap((area) => c.execs[area]?.personId ?? []);

/** The companies that work where the player has one of those posts, each once. */
const withPostOf = (w: World, ...kinds: string[]): Company[] =>
  [...new Set(rolesOf(w, w.playerId!).flatMap(({ kind, companyId }) => (kinds.includes(kind) && !isHoldingId(companyId) ? [companyId] : [])))].flatMap((id) => w.companies[id] ?? []);
const ledBy = (w: World): Company[] => withPostOf(w, 'ceo');
/** Where the player is an executive under somebody else. */
const worksIn = (w: World): Company[] => withPostOf(w, 'cLevel').filter(({ ceoId }) => ceoId !== w.playerId);

/** The holdings for which the player decides, or of which they have a part and nobody decides any more. */
const myHoldings = (w: World): Company[] => once('holdings', null, () => holdingsById(w).filter((c) => isTheirs(w, w.playerId!, c.id) || (c.holding.blockedSince !== null && (c.shares[w.playerId!] ?? 0) > 0)));
/** The companies that work under the holdings for which they decide, each once. */
const myGroup = (w: World): Company[] => once('group', null, () => [...new Set(myHoldings(w).filter(({ id }) => isTheirs(w, w.playerId!, id)).flatMap(({ id }) => workingOf(w, id)))].map((id) => w.companies[id]!));

/** The holdings with a part of the company, or of the holding, for which the player decides. */
const mineOver = (w: World, { shares }: Company): Company[] => myHoldings(w).filter(({ id }) => shares[id] !== undefined && isTheirs(w, w.playerId!, id));
/** Who was played before the player; undefined for the first of them. */
const lastHead = (w: World): Head | undefined => w.dynasty?.heads.at(-2);
/** The day on which that head died; null if they live, or if it is not known any more. */
const diedOn = (w: World, { personId }: Head): Day | null => (w.persons[personId] ?? w.past[personId])?.deathDay ?? null;
/** Of the pacts that the player leads, each with its company. */
const myPacts = (w: World): Pact[] => Object.values(w.pacts).filter(({ leadId }) => leadId === w.playerId);
/** Whether they had something too, shares or only money, of what who was played before the player left. */
const isCoHeir = (w: World, id: Id): boolean => w.dynasty?.heads.at(-1)?.heirs?.includes(id) ?? false;
/** Whether they hold it against the player that they have had so much less. */
const isSlighted = (w: World, id: Id): boolean => w.bonds[id]?.some(({ to, notes }) => to === w.playerId && notes.some(([kind]) => kind === 'slighted')) ?? false;

/** What the great family they are of is to that of the player; null for who is of none, or of that. */
function kindOfHouse(w: World, id: Id): 'allyKin' | 'foeKin' | 'houseKin' | null {
  const mine = playedHouse(w), familyId = houseOf(w, id);
  if (mine === null || familyId === null || familyId === mine) return null;
  const tie = tieBetween(w, mine, familyId);
  return tie === null ? 'houseKin' : tie.kind === 'alliance' ? 'allyKin' : 'foeKin';
}

/** Whether there is a warmth between them and the player, and no opinion: they are married, or court each other. */
const isClose = (w: World, id: Id): boolean => spouseOf(w, w.playerId!) === id || w.player!.courtship?.withId === id;
/** Whether they are a relative of the player's, but for those. */
const isRelative = (w: World, id: Id): boolean => !isClose(w, id) && relationOf(w, w.playerId!, id) !== null;

/** The people with shares of it, but for the player. */
const peopleWithShares = (w: World, c: Company): Id[] =>
  holdersOf(w, c.id).map(({ holderId }) => holderId).filter((id) => id !== w.playerId && w.persons[id] !== undefined);

/** The stretches in which somebody led a company, or an area of one; `now` for those that go on. */
const workOf = (w: World, id: Id): { companyId: Id; from: Day; to: Day; now: boolean }[] => [
  ...(w.careers[id] ?? []).flatMap(({ kind, companyId, from, to }) => (kind === 'ceo' || kind === 'cLevel' ? [{ companyId, from, to, now: false }] : [])),
  ...rolesOf(w, id).flatMap(({ kind, companyId, sinceDay }) => (kind === 'ceo' || kind === 'cLevel' ? [{ companyId, from: sinceDay, to: w.day, now: true }] : [])),
];

/** Whether they have led a company, or areas of one, together with the player, long enough, and do no more. */
function hasWorkedWith(w: World, id: Id): boolean {
  const mines = once('work', null, () => workOf(w, w.playerId!));
  if (mines.length === 0) return false;
  const theirs = workOf(w, id);
  const pairs = theirs.length === 0 ? [] : mines.flatMap((mine) => theirs.filter(({ companyId }) => companyId === mine.companyId).map((one) => [mine, one] as const));
  return !pairs.some(([mine, one]) => mine.now && one.now) && pairs.some(([mine, one]) => Math.min(mine.to, one.to) - Math.max(mine.from, one.from) >= TOGETHER_DAYS);
}

/** Whether their shares of it came to them when somebody of their family died, not long ago. */
function hasInherited(w: World, id: Id, companyId: Id): boolean {
  const since = w.heldSince[`${id}:${companyId}`];
  if (since === undefined || yearsBetween(since, w.day) >= HEIR_YEARS) return false;
  const { familyId } = w.persons[id]!;
  return Object.values(w.past).some((dead) => dead.deathDay === since && dead.familyId === familyId);
}

/** How many stars of an ability the player can tell that somebody has. */
const seen = (w: World, id: Id, ability: Ability): number => abilityView(w, w.playerId!, id, ability).at;

/** In which ability `teacher` is furthest above `pupil` for all the player can tell, if by as many stars as a mentor has to be; null if in none. */
export const lessonBetween = (w: World, teacher: Id, pupil: Id): Ability | null => once(teacher === w.playerId ? 'learns' : 'teaches', teacher === w.playerId ? pupil : teacher, () => {
  const gap = (ability: Ability) => seen(w, teacher, ability) - seen(w, pupil, ability);
  const best = ABILITIES.reduce((most, one) => (gap(one) > gap(most) ? one : most));
  return gap(best) >= w.pack.params.bonds.ties.mentorStars ? best : null;
});

/** What they are best at, for all the player can tell; what they teach the player, if they do. */
export const bestOf = (w: World, id: Id): Ability =>
  tieWith(w, id)?.teaches ?? ABILITIES.reduce((most, one) => (seen(w, id, one) > seen(w, id, most) ? one : most));

const isMet = (w: World, id: Id): boolean => w.player!.met[id] !== undefined;
/** Somebody the player has met, and no more: neither a tie nor a parent. */
const isContact = (w: World, id: Id): boolean => isMet(w, id) && tieOf(w, id) === null && !parentsOf(w).includes(id);

/** Whether that person is of that kind to the player; what one can teach the other is looked at when a card comes, and not again. */
function isKind(w: World, who: LifeWho, id: Id, companyId: Id | null): boolean {
  const player = w.playerId!;
  switch (who) {
    case 'courted':
      return w.player!.courtship?.withId === id;
    case 'spouse':
      return spouseOf(w, player) === id;
    case 'child':
      return isMinorOfTheirs(w, id);
    case 'grownChild':
      return relationOf(w, player, id) === 'child' && !isMinor(w, id);
    case 'childInLaw':
    case 'grandchild':
      return relationOf(w, player, id) === who && !isMinor(w, id);
    case 'groupPartner':
      return companyId !== null && !isClose(w, id) && (w.companies[companyId]?.shares[id] ?? 0) > 0 && myHoldings(w).some((one) => one.id === companyId);
    case 'groupKin':
      return isRelative(w, id) && isKind(w, 'groupPartner', id, companyId);
    case 'coHeir':
      return isRelative(w, id) && isCoHeir(w, id);
    case 'slighted':
      return isRelative(w, id) && isSlighted(w, id);
    case 'retired':
      return isRelative(w, id) && (w.dynasty?.heads ?? []).some(({ personId }, i, all) => personId === id && all[i + 1]?.why === 'retired');
    case 'pactKin':
      return isRelative(w, id) && myPacts(w).some((pact) => pact.companyId === companyId && pact.memberIds.includes(id));
    case 'allyKin':
    case 'foeKin':
    case 'houseKin':
      return !isClose(w, id) && relationOf(w, player, id) === null && kindOfHouse(w, id) === who;
    case 'groupLeader':
      return companyId !== null && !isClose(w, id) && myGroup(w).some((one) => one.id === companyId && one.ceoId === id);
    default:
      if (isOfTheirs(w, id)) return false;
      break;
  }
  const c = companyId === null ? undefined : w.companies[companyId];
  switch (who) {
    case 'friend':
    case 'rival':
    case 'mentor':
    case 'pupil':
      return tieOf(w, id) === who;
    case 'contact':
    case 'mentorToBe':
    case 'pupilToBe':
      return isContact(w, id);
    case 'oldContact':
      return isContact(w, id) && (yearsBetween(w.player!.met[id]!, w.day) >= OLD_YEARS || isFamilyFriend(w, id, player));
    case 'parent':
      return parentsOf(w).includes(id);
    case 'formerColleague':
      // Nobody asks a favour of who cannot stand them.
      return tieOf(w, id) !== 'rival' && hasWorkedWith(w, id);
    default:
      break;
  }
  if (c === undefined) return false;
  const worksHere = c.ceoId !== player && EXEC_AREAS.some((area) => c.execs[area]?.personId === player);
  switch (who) {
    case 'employee':
      return c.ceoId === player && execsOf(c).includes(id);
    case 'colleague':
      return worksHere && execsOf(c).includes(id);
    case 'boss':
      return worksHere && c.ceoId === id;
    case 'director':
      return directorsOf(c).includes(player) && directorsOf(c).includes(id);
    case 'investor':
      return c.ceoId === player && (c.shares[id] ?? 0) > 0;
    case 'partner':
      return !c.listed && (c.shares[player] ?? 0) > 0 && (c.shares[id] ?? 0) > 0;
    case 'heir':
      return !c.listed && (c.shares[player] ?? 0) > 0 && (c.shares[id] ?? 0) > 0 && hasInherited(w, id, c.id);
  }
}

/** Everybody the player has met of whom a card may tell; and of them those they know, and no more (`isContact`). */
const metBy = (w: World): Subject[] => once('met', null, () => Object.keys(w.player!.met).map((id) => ({ personId: Number(id), companyId: null })).filter(({ personId }) => isFit(w, personId)));
const contactsOf = (w: World): Subject[] => once('contacts', null, () => metBy(w).filter(({ personId }) => isContact(w, personId!)));

/** Where people of that kind are to be looked for. */
function lookFor(w: World, who: LifeWho): Subject[] {
  const inThem = (companies: Company[], people: (c: Company) => Id[]) => companies.flatMap((c) => people(c).map((personId) => ({ personId, companyId: c.id })));
  const all = (ids: readonly (Id | null | undefined)[]) => ids.flatMap((personId) => (personId == null ? [] : [{ personId, companyId: null }]));
  switch (who) {
    case 'courted':
      return all([w.player!.courtship?.withId]);
    case 'spouse':
      return all([spouseOf(w, w.playerId!)]);
    case 'child':
      return all(minorsOf(w));
    case 'grownChild':
      return all(kinOf(w, w.playerId!).children);
    case 'childInLaw':
    case 'grandchild':
      return all(relativesOf(w, w.playerId!, 2));
    case 'employee':
      return inThem(ledBy(w), execsOf);
    case 'colleague':
      return inThem(worksIn(w), execsOf);
    case 'boss':
      return inThem(worksIn(w), ({ ceoId }) => [ceoId]);
    case 'director':
      return inThem(withPostOf(w, 'director', 'chair'), directorsOf);
    case 'investor':
      return inThem(ledBy(w), (c) => peopleWithShares(w, c));
    case 'partner':
    case 'heir':
      return inThem(workingOf(w, w.playerId!).map((id) => w.companies[id]!), (c) => (c.listed ? [] : peopleWithShares(w, c)));
    case 'groupPartner':
    case 'groupKin':
      return inThem(myHoldings(w), (c) => peopleWithShares(w, c));
    case 'coHeir':
    case 'slighted':
      return all(relativesOf(w, w.playerId!, KIN_STEPS));
    case 'retired':
      return all((w.dynasty?.heads ?? []).slice(0, -1).map(({ personId }) => personId));
    case 'pactKin':
      return myPacts(w).flatMap(({ memberIds, companyId }) => memberIds.map((personId) => ({ personId, companyId })));
    case 'allyKin':
    case 'foeKin':
    case 'houseKin':
      return all(once('houses', null, () => (Object.keys(w.houses).length < 2 ? [] : Object.keys(w.houses).map(Number).filter((familyId) => familyId !== playedHouse(w)).flatMap((familyId) => membersOf(w, familyId)))));
    case 'groupLeader':
      return inThem(myGroup(w), ({ ceoId }) => [ceoId]);
    case 'parent':
      return parentsOf(w).map((personId) => ({ personId, companyId: null }));
    case 'contact':
    case 'oldContact':
    case 'mentorToBe':
    case 'pupilToBe':
      return contactsOf(w);
    default:
      return metBy(w);
  }
}

/** Somebody a card may be about, with what every card asks of them. */
interface Someone extends Subject { personId: Id; years: number; stars: number; thinks: number }

/** Those of that kind whom a card may be about today. */
const peopleOf = (w: World, who: LifeWho): Someone[] => once('of', who, () => lookFor(w, who).flatMap(({ personId, companyId }) => {
  if (personId === null || !isFit(w, personId) || !isKind(w, who, personId, companyId)) return [];
  return [{ personId, companyId, years: yearsOf(w, personId), stars: starsOf(w, personId), thinks: thinksOf(w, personId) }];
}));

/** The companies that everybody would call grown: who leads or chairs one is somebody. */
const isGrown = ({ stage, listed }: Company): boolean => listed || stage === 'growth' || stage === 'mature';

/** Whether they lead or chair one of those. */
const isHead = (w: World, id: Id): boolean => rolesOf(w, id).some(({ kind, companyId }) => (kind === 'ceo' || kind === 'chair') && w.companies[companyId] !== undefined && isGrown(w.companies[companyId]!));

/** What their posts are known to pay them a month, or what the usual way of life costs if that is more: nobody lives on nothing. */
export function theirMonth(w: World, id: Id): Cents {
  const pay = rolesOf(w, id).reduce((sum, { kind, area, companyId }) => {
    const c = w.companies[companyId];
    if (c === undefined) return sum;
    return sum + (kind === 'ceo' ? salaryFor(w, c, id, 'ceo') : kind === 'cLevel' ? salaryFor(w, c, id, area!) : seatFeeM(w, c, id));
  }, 0);
  return Math.max(w.pack.params.lifestyles[1], pay);
}

/** What they are worth for all the player can tell; `atHand`: without their shares of young companies, which nobody can live on. */
const worthOf = (w: World, id: Id, atHand = false) => publicNetWorth(w, id, (companyId) => {
  const c = w.companies[companyId]!;
  return atHand && !isGrown(c) && c.stage !== 'decline' ? { low: 0, high: 0, exact: false } : estimate(w, w.playerId!, c, 'valuation');
}).value;

/**
 * Whether things have gone wrong for them of late: they lead a company that cannot pay its way, or lost their post less than a year ago and have none now, too
 * young to have retired. Then money may be short whatever they hold (R195).
 */
export const isInStraits = (w: World, id: Id): boolean => once('straits', id, () => {
  const work = workOf(w, id);
  if (rolesOf(w, id).some(({ kind, companyId }) => kind === 'ceo' && (w.companies[companyId]?.distressMonths ?? 0) > 0)) return true;
  return age(w, w.persons[id]!) < w.pack.params.team.retireAge && work.length > 0 && work.every(({ now }) => !now) && work.some(({ to }) => yearsBetween(to, w.day) < 1);
});

/** Whether they could be short of money, by their posts and by what they are worth. */
const couldNeed = (w: World, id: Id): boolean => once('needs', id, () => {
  const month = theirMonth(w, id);
  return !isHead(w, id) && month <= w.pack.params.lifestyles[2] && worthOf(w, id, true).high < w.pack.params.lifeEvents.asked.worthMonths * month;
});

/** Whether one has something to teach the other, for the two kinds that say so. */
function mayTeach(w: World, who: LifeWho, id: Id): boolean {
  const player = w.playerId!;
  if (who === 'mentorToBe') return age(w, w.persons[id]!) >= Math.min(MENTOR_AGE, age(w, w.persons[player]!)) && lessonBetween(w, id, player) !== null;
  if (who !== 'pupilToBe') return true;
  return yearsBetween(w.persons[player]!.birthDay, w.persons[id]!.birthDay) >= w.pack.params.bonds.ties.pupilYears && lessonBetween(w, player, id) !== null;
}

/** Of the player alone, and so the same whoever the card is about; true for a need that is not about them. */
function isTrueOfPlayer(w: World, need: LifeNeed): boolean {
  const player = w.playerId!;
  switch (need) {
    case 'noWill':
      return w.wills[player] === undefined;
    case 'hasWill':
      return w.wills[player] !== undefined;
    case 'afterADeath': {
      const last = lastHead(w), day = last === undefined ? null : diedOn(w, last);
      return day !== null && yearsBetween(day, w.day) < 1;
    }
    case 'post':
      return rolesOf(w, player).length > 0;
    case 'noPost':
      return rolesOf(w, player).length === 0;
    case 'livesSimply':
      return w.player!.lifestyle === 0 && balance(w, player) < 12 * SIMPLY_YEARS * w.pack.params.lifestyles[1]
        && operativePayM(w, player) <= SIMPLY_PAY * w.pack.params.lifestyles[1];
    case 'notRich':
      return balance(w, player) < 12 * RICH_YEARS * w.pack.params.lifestyles[2];
    case 'holds':
      return workingOf(w, player).length > 0;
    case 'works':
      return rolesOf(w, player).some(({ kind }) => kind === 'ceo' || kind === 'cLevel');
    case 'holdsOthers':
      return workingOf(w, player).some((id) => w.companies[id]!.ceoId !== player);
    case 'rival':
      return hasTie(w, 'rival');
    case 'noMentor':
      return !hasTie(w, 'mentor');
    case 'noPupil':
      return !hasTie(w, 'pupil');
    case 'known':
      return popularityStars(popularityOf(w, player)) >= 1;
    // Such a card comes with what is said, and never by itself (talk.ts).
    case 'talkedAbout':
      return false;
    case 'wed':
      return spouseOf(w, player) !== null;
    case 'courts':
      return w.player!.courtship !== null;
    case 'group':
      return myGroup(w).length >= 2;
    case 'holdingInLine':
      return myHoldings(w).some((c) => yearsBetween(c.foundedDay, w.day) >= FORGOTTEN_YEARS && mineOver(w, c).length > 0);
    case 'childToMatch':
      return kinOf(w, player).children.some((id) => w.persons[id]?.deathDay === null && !isMinor(w, id) && spouseOf(w, id) === null);
    case 'tired':
      return attentionOf(w, player) >= TIRED * w.pack.params.team.attentionLimit;
    default:
      return true;
  }
}

/** Whether they have less to live on than the player by what everybody can tell, whichever end of it is true. */
const isPoorer = (w: World, id: Id): boolean => once('poorer', id, () => worthOf(w, id, true).high < once('mine', null, () => worthOf(w, w.playerId!, true).low));

/** Those of whom an event of the player's life has been, or with whom they have spent some time. */
const talkedTo = (w: World): Set<Id> => once('talked', null, () => new Set([
  ...Object.keys(w.player!.lifeLast).flatMap((key) => (key.includes(':') ? [Number(key.slice(key.indexOf(':') + 1))] : [])),
  ...Object.entries(w.bonds).flatMap(([id, bonds]) => (bonds.some(({ to, notes }) => to === w.playerId && notes.some(([kind]) => kind === 'timeTogether' || kind === 'event')) ? [Number(id)] : [])),
]));

/** Whether a child who is not of age lives with the player: not who is at a school abroad. */
const livesHere = (w: World, id: Id): boolean => isMinor(w, id) && w.persons[id]!.upbringing?.school !== 'abroad';

/** Of whom, or of which company, the card is about; true for a need that is not about them. */
function isTrueOf(w: World, need: LifeNeed, { personId, companyId }: Subject): boolean {
  const c = companyId === null ? undefined : w.companies[companyId];
  switch (need) {
    case 'leads':
      return c?.ceoId === w.playerId;
    case 'team':
      return c !== undefined && execsOf(c).filter((id) => id !== w.playerId).length >= 2;
    case 'ledByTheLast': {
      const last = lastHead(w);
      return last !== undefined && (w.past[last.personId]?.posts ?? w.careers[last.personId] ?? []).some((post) => post.kind === 'ceo' && post.companyId === companyId && post.to === last.to);
    }
    case 'gaveToAnother': {
      const given = w.gifts.filter(({ from }) => from === w.playerId);
      return given.length > 0 && !given.some(({ to }) => to === personId);
    }
    case 'theyAreIdle':
      return rolesOf(w, personId!).length === 0 && age(w, w.persons[personId!]!) < w.pack.params.team.retireAge;
    case 'theyArePoorer':
      return isPoorer(w, personId!);
    case 'theyCouldNeed':
      return couldNeed(w, personId!);
    case 'theyMayBorrow':
      return isInStraits(w, personId!) || couldNeed(w, personId!);
    case 'theyAreNoHead':
      return !isHead(w, personId!);
    case 'theyAreNewToFinance':
      return seen(w, personId!, 'finance') < FINANCE_STARS && !rolesOf(w, personId!).some(({ area }) => area === 'finance');
    case 'knownForYears':
      return isMet(w, personId!) && yearsBetween(w.player!.met[personId!]!, w.day) >= w.pack.params.bonds.ties.friendYears;
    case 'neverTalked':
      return !talkedTo(w).has(personId!);
    case 'otherKin':
      return relativesOf(w, w.playerId!, KIN_STEPS).some((id) => id !== personId && id !== spouseOf(w, w.playerId!) && w.persons[id]?.deathDay === null && !isMinor(w, id) && isTold(w, id));
    case 'theyLiveHere':
      return livesHere(w, personId!);
    case 'twoAtHome':
      return minorsOf(w).some((id) => id !== personId && livesHere(w, id) && yearsOf(w, id) >= TALKS_FROM);
    case 'theyAreNotWed':
      return spouseOf(w, personId!) === null;
    case 'theyStudyNoMore':
      return w.persons[personId!]!.upbringing === undefined;
    case 'theyAreWedLong': {
      const { wed } = w.persons[personId!]!;
      return wed !== undefined && yearsBetween(wed.day, w.day) >= 1;
    }
    case 'theyWorkForMe':
      return c !== undefined && execsOf(c).includes(personId!);
    case 'groupUnpaid':
      return c?.holding !== undefined && yearsBetween(c.holding.lastPaidOut ?? c.foundedDay, w.day) >= UNPAID_YEARS;
    case 'namedPrice':
      return c?.holding?.buyout?.byId === personId && c.holding.buyout.toId === w.playerId;
    case 'otherLeader':
      return myGroup(w).some(({ ceoId }) => ceoId !== personId && ceoId !== w.playerId);
    case 'underTwoHoldings':
      return c !== undefined && mineOver(w, c).some((one) => mineOver(w, one).length > 0);
    case 'childrenLead': {
      const isChild = (id: Id) => relationOf(w, w.playerId!, id) === 'child';
      return isChild(personId!) && myGroup(w).some(({ id, ceoId }) => id !== companyId && ceoId !== personId && isChild(ceoId));
    }
    case 'kinTogether':
      return c !== undefined && peopleWithShares(w, c).some((id) => id !== personId && isFit(w, id) && isRelative(w, id));
    case 'mayAlly':
      return once('mayAlly', houseOf(w, personId!), () => tieTerms(w, w.playerId!, houseOf(w, personId!)!).alliance === null);
    case 'oldFeud': {
      const tie = tieBetween(w, playedHouse(w)!, houseOf(w, personId!)!);
      return tie !== null && yearsBetween(tie.since, w.day) >= OLD_FEUD_YEARS;
    }
    case 'offerWaits':
      return stillOffers(w, companyId);
    case 'hasCustomers':
      return c !== undefined && c.stage !== 'idea';
    case 'thirdPartner':
      return c !== undefined && peopleWithShares(w, c).some((id) => id !== personId);
    default:
      return true;
  }
}

/** Whether life may still give the player that trait (see `gainTrait`). */
function mayGain(w: World, trait: TraitId): boolean {
  const gained = (w.persons[w.playerId!]!.traits ?? []).filter((id) => w.pack.traits.find((def) => def.id === id)?.opposite === null);
  return !gained.includes(trait) && gained.length < w.pack.params.traits.gainsMost;
}
const givesWhatItMay = (w: World, { options }: LifeCardDef): boolean =>
  options.every(({ always, good, bad }) => [...always, ...good, ...bad].every((e) => e.k !== 'trait' || mayGain(w, e.trait)));

/** Their age, as far as a card tells it. */
const yearsOf = (w: World, id: Id): number => once('years', id, () => Math.min(OLDEST, age(w, w.persons[id]!)));
const starsOf = (w: World, id: Id): number => once('fame', id, () => fameStars(fameOf(w, id)));
const isWithin = (x: number, range: readonly [number, number] | undefined) => range === undefined || (x >= range[0] && x <= range[1]);

/** How the player and who they court or are married to are, and what either of the two is ill with, where the card says something of it; and of the couple and of a child, that neither is seriously ill where it does not. */
function isWell(w: World, { who, myCondition, theirCondition }: LifeCardDef, personId: Id | null): boolean {
  const has = (id: Id | null, some: LifeCardDef['myCondition']) => (id === null ? [] : w.persons[id]?.ills ?? []).some((ill) => (some ?? SERIOUS).includes(ill.id));
  if (myCondition !== undefined && !has(w.playerId, myCondition)) return false;
  if (theirCondition !== undefined) return has(personId, theirCondition);
  if (!who.some((one) => AT_HOME.includes(one))) return true;
  return !has(personId, undefined) && (myCondition !== undefined || !has(w.playerId, undefined));
}
const SERIOUS: NonNullable<LifeCardDef['myCondition']> = ['serious', 'lastStretch'];
const AT_HOME: readonly LifeWho[] = ['courted', 'spouse', 'child'];

/** How close the two are, in a word: what the player knows of it. */
const isAsClose = (w: World, { closeness }: LifeCardDef): boolean => {
  const warmth = w.player!.courtship?.warmth ?? w.persons[w.playerId!]!.wed?.warmth;
  return closeness === undefined || (warmth !== undefined && closeness.includes(closenessOf(w, warmth)));
};

/** The companies that would pay the player for their face, and may say so today: one makes an offer only some months after another has (`PublicParams.cards`), whatever the words. The one that would pay most, but for those the player is already talking with: what the others say is for who proposes themself. */
const offering = (w: World) => once('offers', null, () => {
  const { cards: { offerMonths } } = w.pack.params.publicLife, last = w.player!.lifeLast;
  const isFresh = w.pack.lifeEvents.some(({ id, needs }) => needs.includes('offerWaits') && last[id] !== undefined && w.day < addMonths(last[id], offerMonths));
  return isFresh ? [] : offersFor(w, w.playerId!).filter(({ c }) => talksOf(w, { kind: 'face', companyId: c.id }, w.playerId!) === null).slice(0, 1);
});

/** Whom, and which company, the card may be about today; empty if it may not come. One that is about nobody has a single entry, of nobody. */
export function subjectsOf(w: World, def: LifeCardDef): Subject[] {
  const player = w.playerId!;
  if (!isWithin(yearsOf(w, player), def.age) || starsOf(w, player) < (def.fame ?? 1) || popularityStars(popularityOf(w, player)) < (def.popular ?? 0)) return [];
  if (!def.needs.every((need) => isTrueOfPlayer(w, need)) || !givesWhatItMay(w, def) || !isAsClose(w, def)) return [];
  const isRight = ({ personId, years, stars, thinks }: Someone, who: LifeWho) => isWithin(years, def.theirAge) && isWithin(years, def.childAge) && isWell(w, def, personId) && isWithin(stars, def.theirFame)
    && isWithin(thinks, def.opinion) && mayTeach(w, who, personId);
  const people: Subject[] = def.who.length === 0 ? [{ personId: null, companyId: null }]
    : def.who.flatMap((who) => peopleOf(w, who).filter((one) => isRight(one, who)));
  // Of a company that the player leads, unless there is one in common already.
  const all = def.needs.includes('leads') && !def.who.some((who) => WITH_COMPANY.includes(who))
    ? people.flatMap(({ personId }) => ledBy(w).map(({ id: companyId }) => ({ personId, companyId })))
    : def.needs.includes('offerWaits') ? people.flatMap(({ personId }) => offering(w).map(({ c }) => ({ personId, companyId: c.id })))
    : people;
  return all.filter((one) => def.needs.every((need) => isTrueOf(w, need, one)));
}

/** What changes from a day to the next, and makes no card false. */
const PASSING: readonly LifeNeed[] = ['tired', 'theyArePoorer', 'theyCouldNeed', 'theyMayBorrow', 'theyAreNewToFinance', 'livesSimply', 'notRich', 'knownForYears', 'neverTalked', 'talkedAbout'];

/** Whether an open card still says the truth: they are to the player what they were, where they were, and it may still give what it promises. */
export function isStillTrue(w: World, def: LifeCardDef, { personId, companyId }: Subject): boolean {
  return (personId === null || def.who.some((who) => isKind(w, who, personId, companyId))) && givesWhatItMay(w, def) && isWell(w, def, personId)
    && def.needs.every((need) => PASSING.includes(need) || (isTrueOfPlayer(w, need) && isTrueOf(w, need, { personId, companyId })));
}

/**
 * Whom the player may meet at an evening to which they are invited for being known: whoever leads a company that sells so much, somebody of a great family that is neither theirs nor at feud with it, or who is known by everybody
 * (`PublicParams.doors`). Of all that there are, whoever they are: somebody with a real name too (R294), but not who has only the surname of one, and is made up; nobody under age, and no relative.
 */
const guests = (w: World, who: InvitedMet): Id[] => {
  const { sales, stars } = w.pack.params.publicLife.doors, mine = playedHouse(w);
  const all = who === 'greatLeader' ? w.companyIds.flatMap((id) => (annualRevenue(w.companies[id]!) >= sales ? [w.companies[id]!.ceoId] : []))
    : who === 'greatHouse' ? Object.keys(w.houses).map(Number).filter((id) => id !== mine && (mine === null || tieBetween(w, mine, id)?.kind !== 'feud')).flatMap((id) => membersOf(w, id))
    : everyPerson(w).flatMap(({ id, repPublic }) => (popularityStars(repPublic) >= stars ? [id] : []));
  return all.filter((id) => {
    const person = w.persons[id];
    return person !== undefined && person.deathDay === null && id !== w.playerId && !isMinor(w, id) && (!isReal(w, id) || w.identities!.personIds.includes(id)) && relationOf(w, w.playerId!, id) === null;
  });
};

/** Whom the player has never met, of those who lead a company, invest by profession, or direct an area of a company, or are met at an evening for who is known; each once, ascending. */
export const strangers = (w: World, who: Met): Id[] => once('strangers', who, () => {
  const isNew = (id: Id) => !isMet(w, id) && !parentsOf(w).includes(id);
  if (who === 'greatLeader' || who === 'greatHouse' || who === 'known') return [...new Set(guests(w, who))].filter(isNew).sort((a, b) => a - b);
  const all = who === 'investor' ? Object.keys(w.investorProfiles).map(Number)
    : w.companyIds.flatMap((id) => (who === 'leader' ? [w.companies[id]!.ceoId] : execsOf(w.companies[id]!)));
  return [...new Set(all)].filter((id) => isFit(w, id) && isNew(id)).sort((a, b) => a - b);
});
