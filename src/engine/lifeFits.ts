/**
 * Whom a life card may be about, and whether what it says would be true today: the kinds of people of `LifeWho` and the needs of `LifeNeed`,
 * asked of the world as it is. Nothing is drawn or changed here (see lifeEvents.ts). What the player could not know decides nothing, for a card
 * that comes would tell it: how good and how rich somebody is are what the player can see of it.
 */
import { isFamilyFriend, seenOpinion, tieWith } from './bonds';
import { yearsBetween } from './calendar';
import { companiesOf, holdersOf } from './captable';
import { fameOf, fameStars } from './fame';
import { abilityView, estimate, publicNetWorth } from './knowledge';
import { balance } from './ledger';
import { OLDEST, WITH_COMPANY } from './lifeCatalogue';
import type { LifeCardDef, LifeNeed, LifeWho } from './lifeCatalogue';
import { EXEC_AREAS, operativePayM, salaryFor } from './pay';
import { ADULT_AGE, age } from './people';
import { seatFeeM } from './jobs';
import { attentionOf, directorsOf, rolesOf } from './roles';
import { ABILITIES } from './types';
import type { Ability, Cents, Company, Day, Id, Tie, TraitId, World } from './types';

/** Whom and which company a card is about. */
export interface Subject { personId: Id | null; companyId: Id | null }

/** Years since when somebody is an old acquaintance; and for which shares that somebody has inherited are still a surprise. */
const OLD_YEARS = 5, HEIR_YEARS = 2;
/** Days at work in the same place, after which two people have worked together. */
const TOGETHER_DAYS = 180;
/** From this part of the limit of attention on, hardly any is left. */
const TIRED = 0.9;
/** Whoever could pay a better way of life for so many years lives simply because they like to, and shares no rent; and nor does who is paid so many times what it costs. */
const SIMPLY_YEARS = 2, SIMPLY_PAY = 1.5;
/** Whoever could pay the best way of life for so many years is rich. */
const RICH_YEARS = 15;
/** From so many stars of finance somebody goes to no evening course of it. */
const FINANCE_STARS = 3.5;
/** A mentor is at least as old as the player, or as this. */
const MENTOR_AGE = 45;

/** Whether a card may be about them, or bring them: alive, of age, not the player, and not somebody with a real name, of whom nothing is invented. */
function isFit(w: World, id: Id): boolean {
  const person = w.persons[id];
  return person !== undefined && person.deathDay === null && id !== w.playerId && age(w, person) >= ADULT_AGE && !(w.identities?.personIds.includes(id) ?? false);
}

/** What they think of the player, as far as the player may know it: a card that comes must not tell a trait they have not discovered (R178). */
export const thinksOf = (w: World, id: Id): number => seenOpinion(w, id)?.value ?? 0;
const tieOf = (w: World, id: Id): Tie | null => tieWith(w, id)?.tie ?? null;
const hasTie = (w: World, tie: Tie): boolean => Object.keys(w.bonds).some((id) => tieOf(w, Number(id)) === tie);
const parentsOf = (w: World): Id[] => w.persons[w.playerId!]!.kin?.parents ?? [];
const execsOf = (c: Company): Id[] => EXEC_AREAS.flatMap((area) => c.execs[area]?.personId ?? []);

/** The companies where the player has one of those posts, each once. */
const withPostOf = (w: World, ...kinds: string[]): Company[] =>
  [...new Set(rolesOf(w, w.playerId!).flatMap(({ kind, companyId }) => (kinds.includes(kind) ? [companyId] : [])))].flatMap((id) => w.companies[id] ?? []);
const ledBy = (w: World): Company[] => withPostOf(w, 'ceo');
/** Where the player is an executive under somebody else. */
const worksIn = (w: World): Company[] => withPostOf(w, 'cLevel').filter(({ ceoId }) => ceoId !== w.playerId);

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
  const theirs = workOf(w, id);
  const pairs = theirs.length === 0 ? [] : workOf(w, w.playerId!).flatMap((mine) => theirs.filter(({ companyId }) => companyId === mine.companyId).map((one) => [mine, one] as const));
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
export function lessonBetween(w: World, teacher: Id, pupil: Id): Ability | null {
  const gap = (ability: Ability) => seen(w, teacher, ability) - seen(w, pupil, ability);
  const best = ABILITIES.reduce((most, one) => (gap(one) > gap(most) ? one : most));
  return gap(best) >= w.pack.params.bonds.ties.mentorStars ? best : null;
}

/** What they are best at, for all the player can tell; what they teach the player, if they do. */
export const bestOf = (w: World, id: Id): Ability =>
  tieWith(w, id)?.teaches ?? ABILITIES.reduce((most, one) => (seen(w, id, one) > seen(w, id, most) ? one : most));

const isMet = (w: World, id: Id): boolean => w.player!.met[id] !== undefined;
/** Somebody the player has met, and no more: neither a tie nor a parent. */
const isContact = (w: World, id: Id): boolean => isMet(w, id) && tieOf(w, id) === null && !parentsOf(w).includes(id);

/** Whether that person is of that kind to the player; what one can teach the other is looked at when a card comes, and not again. */
function isKind(w: World, who: LifeWho, id: Id, companyId: Id | null): boolean {
  const player = w.playerId!;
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

/** Where people of that kind are to be looked for. */
function lookFor(w: World, who: LifeWho): Subject[] {
  const inThem = (companies: Company[], people: (c: Company) => Id[]) => companies.flatMap((c) => people(c).map((personId) => ({ personId, companyId: c.id })));
  switch (who) {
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
      return inThem(companiesOf(w, w.playerId!).map((id) => w.companies[id]!), (c) => (c.listed ? [] : peopleWithShares(w, c)));
    case 'parent':
      return parentsOf(w).map((personId) => ({ personId, companyId: null }));
    default:
      return Object.keys(w.player!.met).map((id) => ({ personId: Number(id), companyId: null }));
  }
}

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

/** Whether they could be short of money, by their posts and by what they are worth. */
function couldNeed(w: World, id: Id): boolean {
  const month = theirMonth(w, id);
  return !isHead(w, id) && month <= w.pack.params.lifestyles[2] && worthOf(w, id, true).high < w.pack.params.lifeEvents.asked.worthMonths * month;
}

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
    case 'post':
      return rolesOf(w, player).length > 0;
    case 'noPost':
      return rolesOf(w, player).length === 0;
    case 'livesSimply':
      return w.player!.lifestyle === 0 && balance(w, player) < 12 * SIMPLY_YEARS * w.pack.params.lifestyles[1]
        && operativePayM(w, player) <= SIMPLY_PAY * w.pack.params.lifestyles[1];
    case 'notRich':
      return balance(w, player) < 12 * RICH_YEARS * w.pack.params.lifestyles[2];
    case 'rival':
      return hasTie(w, 'rival');
    case 'noMentor':
      return !hasTie(w, 'mentor');
    case 'noPupil':
      return !hasTie(w, 'pupil');
    case 'tired':
      return attentionOf(w, player) >= TIRED * w.pack.params.team.attentionLimit;
    default:
      return true;
  }
}

/** Whether they have less to live on than the player by what everybody can tell, whichever end of it is true. */
const isPoorer = (w: World, id: Id): boolean => worthOf(w, id, true).high < worthOf(w, w.playerId!, true).low;

/** Of whom, or of which company, the card is about; true for a need that is not about them. */
function isTrueOf(w: World, need: LifeNeed, { personId, companyId }: Subject): boolean {
  const c = companyId === null ? undefined : w.companies[companyId];
  switch (need) {
    case 'leads':
      return c?.ceoId === w.playerId;
    case 'team':
      return c !== undefined && execsOf(c).filter((id) => id !== w.playerId).length >= 2;
    case 'theyAreIdle':
      return rolesOf(w, personId!).length === 0 && age(w, w.persons[personId!]!) < w.pack.params.team.retireAge;
    case 'theyArePoorer':
      return isPoorer(w, personId!);
    case 'theyCouldNeed':
      return couldNeed(w, personId!);
    case 'theyAreNoHead':
      return !isHead(w, personId!);
    case 'theyAreNewToFinance':
      return seen(w, personId!, 'finance') < FINANCE_STARS && !rolesOf(w, personId!).some(({ area }) => area === 'finance');
    case 'knownForYears':
      return isMet(w, personId!) && yearsBetween(w.player!.met[personId!]!, w.day) >= w.pack.params.bonds.ties.friendYears;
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
const yearsOf = (w: World, id: Id): number => Math.min(OLDEST, age(w, w.persons[id]!));
const isWithin = (x: number, range: readonly [number, number] | undefined) => range === undefined || (x >= range[0] && x <= range[1]);

/** Whom, and which company, the card may be about today; empty if it may not come. One that is about nobody has a single entry, of nobody. */
export function subjectsOf(w: World, def: LifeCardDef): Subject[] {
  const player = w.playerId!;
  if (!isWithin(yearsOf(w, player), def.age) || fameStars(fameOf(w, player)) < (def.fame ?? 1)) return [];
  if (!def.needs.every((need) => isTrueOfPlayer(w, need)) || !givesWhatItMay(w, def)) return [];
  const isRight = ({ personId }: Subject, who: LifeWho) => isFit(w, personId!) && isWithin(yearsOf(w, personId!), def.theirAge) && isWithin(fameStars(fameOf(w, personId!)), def.theirFame)
    && (def.opinion === undefined || isWithin(thinksOf(w, personId!), def.opinion)) && mayTeach(w, who, personId!);
  const people = def.who.length === 0 ? [{ personId: null, companyId: null }]
    : def.who.flatMap((who) => lookFor(w, who).filter((one) => isKind(w, who, one.personId!, one.companyId) && isRight(one, who)));
  // Of a company that the player leads, unless there is one in common already.
  const all = def.needs.includes('leads') && !def.who.some((who) => WITH_COMPANY.includes(who))
    ? people.flatMap(({ personId }) => ledBy(w).map(({ id: companyId }) => ({ personId, companyId })))
    : people;
  return all.filter((one) => def.needs.every((need) => isTrueOf(w, need, one)));
}

/** What changes from a day to the next, and makes no card false. */
const PASSING: readonly LifeNeed[] = ['tired', 'theyArePoorer', 'theyCouldNeed', 'theyAreNewToFinance', 'livesSimply', 'notRich', 'knownForYears'];

/** Whether an open card still says the truth: they are to the player what they were, where they were, and it may still give what it promises. */
export function isStillTrue(w: World, def: LifeCardDef, { personId, companyId }: Subject): boolean {
  return (personId === null || def.who.some((who) => isKind(w, who, personId, companyId))) && givesWhatItMay(w, def)
    && def.needs.every((need) => PASSING.includes(need) || (isTrueOfPlayer(w, need) && isTrueOf(w, need, { personId, companyId })));
}

/** Whom the player has never met, of those who lead a company, invest by profession, or direct an area of a company; each once, ascending. */
export function strangers(w: World, who: 'leader' | 'investor' | 'executive'): Id[] {
  const all = who === 'investor' ? Object.keys(w.investorProfiles).map(Number)
    : w.companyIds.flatMap((id) => (who === 'leader' ? [w.companies[id]!.ceoId] : execsOf(w.companies[id]!)));
  return [...new Set(all)].filter((id) => isFit(w, id) && !isMet(w, id) && !parentsOf(w).includes(id)).sort((a, b) => a - b);
}
