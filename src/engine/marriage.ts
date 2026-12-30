/**
 * The heart of the player: whom they meet, court and marry, and how it ends. How close the two are is moved by what the player does for the two of them, by neglect, by how
 * their characters go together as far as the player knows them (R178) and by life cards; never by money. A wedding moves none either: each keeps what they have. If they separate,
 * a part of what the player has grown by goes to the other, and never anything to the player: to marry and to part is no way to gain.
 *
 * Whoever is new to the world is worked out by `hash01` and written in it only when chosen, with an id of the family (kinIds.ts): the rest of the world does not move.
 */
import { note, seenAffinity, tieWith } from './bonds';
import { syncBoard } from './board';
import { addMonths, monthsBetween, quarterStart, yearsBetween, ymd } from './calendar';
import { companiesOf } from './captable';
import { meet } from './careers';
import { setExtra } from './columns';
import { fameOf, fameStars } from './fame';
import { beginWedding, endCourtship, endWedding, livingCostM, tellFamily } from './household';
import { freeFirstName, isReal } from './identities';
import { introducedToPlayer, joinByWedding } from './houseTies';
import { incomeM } from './jobs';
import { isCloseKin, kinOf, relationOf, spouseOf, isMinor } from './kin';
import { MEETING_DRAW, isKinId } from './kinIds';
import { isHolding } from './holdings';
import { estimate, middle, throughEstimate } from './knowledge';
import { balance, transfer } from './ledger';
import { bornLook, lookOf } from './looks';
import { ADULT_AGE, bringKin } from './people';
import { toTakeBack } from './pending';
import { handOver, mayHandOver, playerEscrow, whollyTheirs } from './playerBooks';
import { knownStars, publicEvent } from './publicLife';
import { hash01 } from './rng';
import { attentionOf, rolesOf } from './roles';
import { countIn, discover, pairsToChoose, traitsSeen } from './traits';
import { MEETING_PLACES, WORLD } from './types';
import type { Cents, CommandResult, Company, Day, FamilyBlock, Id, MarriageCommand, MeetingPlace, Person, TraitId, World } from './types';
import { mulDiv } from './util';
import type { Closeness, PartnerOffer, SeparationTerms, WeddingAnswer, WeddingTerms } from './viewTypes';

const DAYS_PER_YEAR = 365.2425;
/** Which draw of a meeting is which. */
const SEX = 0, AGE = 1, FIRST = 3, LAST = 4, FACE = 5, TRAIT = 7, RANK = 20, ASKS = 21;
/** Somebody so many stars of fame above the player is not met by chance, but where everybody is. */
const STARS_ABOVE = 1.5;
/** How many traits are seen at once; and those of who one has married, which are all of them. */
const AT_FIRST_SIGHT = 1, ALL = 99;
/** What two characters that go together as well as they can add to what the two do, or take away if they go as badly. */
const AFFINITY_PART = 1 / 6;
/** How likely the other is to ask, each month in which they would say yes. */
const ASKS_CHANCE = 0.15;
/** What is taken from how close they are if a proposal is left without an answer. */
const UNANSWERED = 15;
/** Points by which home life brings two who are married back to where most marriages are, a month. */
const HOME_M = 1;
/** Months of living that are left to the player in cash, as long as there are shares to give instead. */
const LEFT_MONTHS = 6;
/** How many relatives of who the player marries keep it in mind. */
const MOST_RELATIVES = 6;

const DONE: CommandResult = { ok: true };
const refuse = (error: FamilyBlock | 'termsChanged' | 'insufficientCash' | 'enoughThisMonth' | 'notAllowed'): CommandResult => ({ ok: false, error });
const canPay = (w: World, cost: Cents): boolean => cost <= Math.max(0, balance(w, w.playerId!));

// ---- Whom one may meet

/** Those of the world whom the player could meet in a place: grown, not married, no relative, neither a real person nor a relative of one, and of a like age. The only door into the player's family for who is not made up for it. */
function mayMeet(w: World, person: Person, quarter: Day): boolean {
  const { id, birthDay, deathDay, wed } = person;
  const me = w.persons[w.playerId!]!;
  return deathDay === null && id !== me.id && wed === undefined && yearsBetween(birthDay, quarter) >= ADULT_AGE
    && Math.abs(birthDay - me.birthDay) <= w.pack.params.marriage.yearsApart * DAYS_PER_YEAR
    && !isReal(w, id) && w.player!.parted?.[id] === undefined && tieWith(w, id)?.tie !== 'rival'
    && relationOf(w, me.id, id) === null && !isCloseKin(w, me.id, id);
}

/** Whether who is played may marry at all today; and whether that is somebody of the world whom they could meet and marry, if anybody made them known to each other. */
export const mayMarry = (w: World): boolean => { const me = w.persons[w.playerId!]; return me !== undefined && me.wed === undefined && !isMinor(w, me.id); };
export const couldMeet = (w: World, id: Id): boolean => mayMeet(w, w.persons[id]!, quarterStart(w.day));

/** Whether that is a place for them: friends of friends are known already, or `introduced` by a great family that is an ally of theirs or a partner; at work are those who have a post; at a charity there is everybody, elsewhere who is not too famous. */
function isThere(w: World, id: Id, place: MeetingPlace, introduced: ReadonlyMap<Id, unknown>): boolean {
  if (place === 'charity' || introduced.has(id)) return true;
  if (place === 'friends' && w.player!.met[id] === undefined) return false;
  if (place === 'work' && rolesOf(w, id).every(({ kind }) => kind === 'shareholder')) return false;
  return fameStars(fameOf(w, id)) <= fameStars(fameOf(w, w.playerId)) + STARS_ABOVE;
}

/** Traits of the pack for somebody new, none against another: as many as people have. */
function newTraits(w: World, draw: (which: number) => number): TraitId[] {
  if (!countIn(w)) return [];
  const pairs = pairsToChoose(w);
  const n = Math.min(pairs.length, 2 + Math.floor(3 * draw(TRAIT)));
  return Array.from({ length: n }, (_, i) => {
    const [pair] = pairs.splice(Math.floor(draw(TRAIT + 1 + 2 * i) * pairs.length), 1);
    return pair![draw(TRAIT + 2 + 2 * i) < 0.5 ? 0 : 1];
  });
}

/** Somebody the world does not know yet, all decided: the same whenever it is asked in that quarter. */
type Newcomer = Pick<Person, 'firstName' | 'lastName' | 'sex' | 'birthDay'> & { look: string; traits: TraitId[] };
function newcomer(w: World, place: MeetingPlace, quarter: Day, wanted: 'm' | 'f' | null, index: number): Newcomer {
  const me = w.persons[w.playerId!]!;
  const draw = (which: number) => hash01(w.seed, me.id, MEETING_DRAW, quarter, MEETING_PLACES.indexOf(place), wanted === null ? 2 : wanted === 'm' ? 0 : 1, index, which);
  const sex = wanted ?? (draw(SEX) < 0.5 ? 'm' : 'f');
  // Most are of about the same age.
  const apart = (draw(AGE) + draw(AGE + 1) - 1) * w.pack.params.marriage.yearsApart * DAYS_PER_YEAR;
  const birthDay = Math.min(me.birthDay + Math.round(apart), quarter - Math.ceil((ADULT_AGE + 1) * DAYS_PER_YEAR));
  const { names } = w.pack;
  const firstNames = sex === 'm' ? names.male : names.female;
  const lastName = names.last[Math.floor(draw(LAST) * names.last.length)]!;
  const firstName = freeFirstName(w, sex, firstNames[Math.floor(draw(FIRST) * firstNames.length)]!, lastName);
  const face = (which: number) => Math.floor(draw(which) * 2 ** 31);
  return { firstName, lastName, sex, birthDay, look: bornLook(w.seed, face(FACE), face(FACE + 1)), traits: newTraits(w, draw) };
}

/** Whoever has come into the world by that very meeting, if the world still has them. */
const alreadyHere = (w: World, one: Newcomer): Person | undefined => Object.keys(w.persons).map((id) => w.persons[Number(id)]!)
  .find((person) => isKinId(person.id) && person.firstName === one.firstName && person.lastName === one.lastName && person.birthDay === one.birthDay && person.look === one.look);

const costOf = (w: World, place: MeetingPlace): Cents => w.pack.params.marriage.places[place].cost[w.player!.lifestyle];

function offerOf(w: World, person: Person, index: number, cost: Cents): PartnerOffer {
  const { id, firstName, lastName, sex, birthDay } = person;
  return { index, id, firstName, lastName, sex, birthDay, look: lookOf(w, id), traits: traitsSeen(w, w.playerId!, id).known, cost };
}

/**
 * Whom the player may meet in that place this quarter: `MarriageCommand.quarter` is its first day (`quarterStart`). `sex`: whom they would like to meet, null for either (R192).
 * Somebody new has the numbers from 0 on for `index`, who is of the world already their own id, so that a choice never falls on somebody else.
 */
export function partnersFor(w: World, place: MeetingPlace, sex: 'm' | 'f' | null): PartnerOffer[] {
  if (w.playerId === null || w.player == null || w.player.gameOver || !MEETING_PLACES.includes(place)) return [];
  const { offers, known } = w.pack.params.marriage;
  const quarter = quarterStart(w.day);
  const cost = costOf(w, place);
  const rank = (id: Id) => hash01(w.seed, id, MEETING_DRAW, quarter, MEETING_PLACES.indexOf(place), RANK);
  const introduced = place === 'friends' ? introducedToPlayer(w) : new Map<Id, 'near' | 'far'>();
  const here = Object.keys(w.persons).map((id) => w.persons[Number(id)]!)
    .filter((person) => (sex === null || person.sex === sex) && !isKinId(person.id) && isThere(w, person.id, place, introduced) && mayMeet(w, person, quarter))
    // Whom somebody introduces comes before whom one happens to know, and their own before the others.
    .map((person) => ({ person, rank: rank(person.id) - (introduced.get(person.id) === 'near' ? 2 : introduced.has(person.id) ? 1 : 0) })).sort((a, b) => a.rank - b.rank).slice(0, known)
    .map(({ person }) => offerOf(w, person, person.id, cost));
  const others = Array.from({ length: offers - here.length }, (_, index): PartnerOffer[] => {
    const one = newcomer(w, place, quarter, sex, index);
    const before = alreadyHere(w, one);
    // They have met already, and it did not last: the same person again, if they still may.
    if (before !== undefined) return mayMeet(w, before, quarter) ? [offerOf(w, before, index, cost)] : [];
    return [{ index, id: null, ...one, traits: one.traits.slice(0, AT_FIRST_SIGHT), cost }];
  });
  return [...others.flat(), ...here];
}

function meetSomebody(w: World, me: Id, cmd: Extract<MarriageCommand, { c: 'meetSomebody' }>): CommandResult {
  if (spouseOf(w, me) !== null) return refuse('alreadyWed');
  if (w.player!.courtship !== null) return refuse('courtsAlready');
  if (!MEETING_PLACES.includes(cmd.place) || (cmd.sex !== null && cmd.sex !== 'm' && cmd.sex !== 'f')) return refuse('notAllowed');
  const offer = partnersFor(w, cmd.place, cmd.sex).find(({ index }) => index === cmd.index);
  if (offer === undefined || cmd.quarter !== quarterStart(w.day) || cmd.cost !== offer.cost) return refuse('termsChanged');
  if (!canPay(w, offer.cost)) return refuse('insufficientCash');
  const withId = offer.id ?? bringKin(w, { ...newcomer(w, cmd.place, cmd.quarter, cmd.sex, cmd.index), familyId: null }).id;
  transfer(w, me, WORLD, offer.cost, 'life');
  meet(w, withId);
  discover(w, withId, AT_FIRST_SIGHT);
  const { warmth: { first } } = w.pack.params.marriage;
  // They have heard of who is known by everybody, and begin a little warmer: the rest is up to the two.
  w.player!.courtship = { withId, since: w.day, warmth: within(first + seenAffinity(w, withId) / 3 + w.pack.params.publicLife.doors.wedding * knownStars(w)), lately: [] };
  return DONE;
}

// ---- What the two do together

/** Within what is kept, whole. */
const within = (warmth: number): number => Math.max(0, Math.min(100, Math.round(warmth)));

/** What is kept of who the player courts, or is married to; null for nobody. */
function closeOne(w: World): { id: Id; kept: { warmth?: number; lately?: Day[] } } | null {
  if (w.player == null || w.playerId === null) return null;
  const { courtship } = w.player;
  if (courtship !== null) return { id: courtship.withId, kept: courtship };
  const wed = w.persons[w.playerId]?.wed;
  return wed === undefined ? null : { id: wed.to, kept: wed };
}

/** How close two are, in a word: the number is never told. */
export function closenessOf(w: World, warmth: number): Closeness {
  const { warmth: { yes }, cold } = w.pack.params.marriage;
  return warmth < cold.below ? 'cold' : warmth < yes / 2 ? 'distant' : warmth < yes ? 'close' : 'inLove';
}

/** So much closer, or less, to who the player courts or is married to, within 0 and 100: of a card, too. */
export function warm(w: World, by: number): void {
  const kept = closeOne(w)?.kept;
  if (kept?.warmth !== undefined) kept.warmth = within(kept.warmth + by);
}

const isThisMonth = (w: World, day: Day): boolean => ymd(day).m === ymd(w.day).m && ymd(day).y === ymd(w.day).y;

function court(w: World, me: Id, { gesture, cost }: Extract<MarriageCommand, { c: 'court' }>): CommandResult {
  const { gestures, gesturesAMonth } = w.pack.params.marriage;
  const other = closeOne(w);
  if (other === null) return refuse('courtsNobody');
  if (!Object.hasOwn(gestures, gesture)) return refuse('notAllowed');
  const { cost: costs, attention, warmth } = gestures[gesture];
  const lately = (other.kept.lately ?? []).filter((day) => isThisMonth(w, day));
  if (lately.length >= gesturesAMonth) return refuse('enoughThisMonth');
  if (cost !== costs[w.player!.lifestyle]) return refuse('termsChanged');
  if (!canPay(w, cost)) return refuse('insufficientCash');
  transfer(w, me, WORLD, cost, 'life');
  if (attention > 0) w.player!.lifeBusy.push({ points: attention, until: addMonths(w.day, 1), defId: null, personId: other.id });
  other.kept.lately = [...lately, w.day];
  // Who gets on well makes more of the same evening, and who does not less.
  warm(w, warmth * (1 + AFFINITY_PART * seenAffinity(w, other.id) / Math.max(1, w.pack.params.bonds.affinity)));
  return DONE;
}

// ---- The wedding

/** What they would say today; whoever has asked says yes. */
function answerOf(w: World): WeddingAnswer {
  const { since, warmth, proposed } = w.player!.courtship!;
  const { yes, leastMonths } = w.pack.params.marriage.warmth;
  if (proposed !== undefined || (warmth >= yes && monthsBetween(since, w.day) >= leastMonths)) return 'yes';
  return warmth >= yes / 2 ? 'soon' : 'no';
}

/** What a wedding with who they court would cost today, and what they would answer; null if they court nobody. */
export function weddingTerms(w: World): WeddingTerms | null {
  if (w.player?.courtship == null) return null;
  const { withId } = w.player.courtship;
  const answer = answerOf(w);
  const block: FamilyBlock | null = isCloseKin(w, w.playerId!, withId) ? 'closeKin' : spouseOf(w, withId) !== null ? 'alreadyWed'
    : w.player.parted?.[withId] !== undefined ? 'partedLately' : answer === 'yes' ? null : 'notYet';
  return { cost: w.pack.params.marriage.wedding[w.player.lifestyle], answer, block };
}

/** The closest of who they have married, as the world knows them: of their blood, and then of the same family. */
function theirRelatives(w: World, id: Id): Id[] {
  const { parents, children } = kinOf(w, id);
  const siblings = parents.flatMap((parent) => kinOf(w, parent).children);
  const all = new Set([...parents, ...siblings, ...children, ...(w.families[w.persons[id]!.familyId]?.memberIds ?? [])]);
  return [...all].filter((one) => one !== id && one !== w.playerId && w.persons[one]?.deathDay === null && yearsBetween(w.persons[one].birthDay, w.day) >= ADULT_AGE).slice(0, MOST_RELATIVES);
}

function marry(w: World, me: Id, cost: Cents): CommandResult {
  const terms = weddingTerms(w);
  if (terms === null) return refuse('courtsNobody');
  if (terms.block !== null) return refuse(terms.block);
  if (cost !== terms.cost) return refuse('termsChanged');
  if (!canPay(w, cost)) return refuse('insufficientCash');
  const { withId, warmth, lately } = w.player!.courtship!;
  transfer(w, me, WORLD, cost, 'life');
  // It ends in the best way: nobody is told that it has ended.
  w.player!.courtship = null;
  beginWedding(w, me, withId, { ownWorth: ownWorth(w, me), warmth, lately });
  discover(w, withId, ALL);
  tellFamily(w, 'married', withId, { by: 'player' });
  publicEvent(w, 'wedding');
  joinByWedding(w, me, withId);
  for (const id of theirRelatives(w, withId)) note(w, id, me, 'marriedIn');
  return DONE;
}

// ---- What each has, and how it is divided

/**
 * What one share of the company goes for, for all the player can tell; not rounded. Of a holding always what is under it: by its discount, giving away the few shares that
 * leave less than two thirds would make what they have grown by disappear.
 */
const shareValue = (w: World, c: Company): number => Math.max(0, middle(isHolding(c) ? throughEstimate(w, w.playerId!, c) : estimate(w, w.playerId!, c, 'valuation'))) / c.sharesOutstanding;

/**
 * What the player is worth for all they can tell: their cash; all that has left it and may come back, promised to offers and rounds or lent; and their shares, those
 * promised to who leads a company of theirs too, but not those they may still have to give back. Only of them: what the other has, or has grown by, does not enter (R199).
 */
function ownWorth(w: World, me: Id): Cents {
  // What is still to be paid on what they have inherited is not theirs: or paying it would hide what they have grown by.
  const due = w.taxDue.reduce((sum, { personId, left }) => (personId === me ? sum + left : sum), 0);
  const lent = Object.values(w.player!.lifeLoans).reduce((sum, loan) => sum + loan.sum, 0);
  return balance(w, me) + playerEscrow(w, { isWhole: true }) + lent + companiesOf(w, me).reduce((sum, companyId) => {
    const c = w.companies[companyId]!;
    return sum + Math.round(whollyTheirs(w, c) * shareValue(w, c));
  }, 0) - due;
}

/** The marriage of who has just come to be played, if there is one, has from today what only the player's has: it is a happy one, and what they are worth on this day is no growth of the two. */
export function beginAsPlayer(w: World): void {
  const heir = w.persons[w.playerId!]!, { wed } = heir;
  if (wed === undefined) return;
  setExtra(heir, 'wed', { to: wed.to, day: wed.day, ownWorth: ownWorth(w, heir.id), warmth: within(w.pack.params.marriage.warmth.yes + seenAffinity(w, wed.to) / 3), lately: [] });
}

/** Those of the player's companies, the ones they have named first; the others by what the player has in them, the least first: a company they decide for goes last. */
function inOrder(w: World, me: Id, first: readonly Id[]): Id[] {
  const mine = companiesOf(w, me);
  const size = (id: Id) => (w.companies[id]!.shares[me] ?? 0) / w.companies[id]!.sharesOutstanding;
  const named = [...new Set(first)].filter((id) => mine.includes(id));
  return [...named, ...mine.filter((id) => !named.includes(id)).sort((a, b) => size(a) - size(b) || a - b)];
}

/** What the player has to spare in cash: beyond what they live on for a while. */
const toSpare = (w: World, cash: Cents): Cents => Math.max(0, cash - LEFT_MONTHS * livingCostM(w));

/**
 * What it would take to separate today; null for who is not married. To the other goes a quarter of what the player has grown by since the wedding, and no more than half of what they
 * have: nothing if there is less than there was. In cash as long as the player is left enough to live on for a while, money promised to offers and rounds taken back first if it takes
 * it; then in shares; and in cash again if there are none left. `first`: the companies whose shares go first.
 */
export function separationTerms(w: World, first: readonly Id[] = []): SeparationTerms | null {
  const me = w.playerId;
  const wed = me === null ? undefined : w.persons[me]?.wed;
  if (me === null || wed === undefined) return null;
  const { settlement: { part, most } } = w.pack.params.marriage;
  const mine = ownWorth(w, me);
  const grown = Math.max(0, mine - (wed.ownWorth ?? mine));
  const due = Math.min(Math.floor(part * grown), Math.floor(most * Math.max(0, mine)));
  const released = due === 0 ? 0 : toTakeBack(w, me, due + LEFT_MONTHS * livingCostM(w) - balance(w, me), 'separation').reduce((sum, { amount }) => sum + amount, 0);
  const hand = Math.max(0, balance(w, me) + released);
  let cash = Math.min(due, toSpare(w, hand));
  const shares: SeparationTerms['shares'] = [];
  let left = due - cash;
  for (const companyId of inOrder(w, me, first)) {
    const c = w.companies[companyId]!;
    const each = shareValue(w, c);
    const n = each <= 0 ? 0 : Math.min(mayHandOver(w, c), Math.floor(left / each));
    if (n === 0) continue;
    const value = Math.min(left, Math.round(n * each));
    shares.push({ companyId, shares: n, value });
    left -= value;
  }
  // What is less than a share, or what no share can make up.
  const more = Math.min(left, hand - cash);
  cash += more;
  return { grown, settlement: due - (left - more), cash, ...(released > 0 && { released }), shares };
}

/** The two are no more together: what is due passes to the other, and nothing to the player. */
function part(w: World, me: Id, by: 'player' | 'them', terms: SeparationTerms): void {
  const { to } = w.persons[me]!.wed!;
  for (const { takeBack } of toTakeBack(w, me, terms.released ?? 0, 'separation')) takeBack();
  transfer(w, me, to, terms.cash, 'settlement');
  for (const { companyId, shares } of terms.shares) {
    handOver(w, companyId, to, shares);
    syncBoard(w, w.companies[companyId]!);
  }
  endWedding(w, me, 'parted');
  (w.player!.parted ??= {})[to] = w.day;
  tellFamily(w, 'parted', to, { by, paid: terms.cash, shares: terms.shares.length });
  if (by === 'player') note(w, to, me, 'left');
}

/** How much more than what they have been shown the player may be asked for, as a part of all of it, while they think it over: what they have moves every day. */
const LEEWAY = 0.05;

function separate(w: World, me: Id, { settlement, cash, shares }: Extract<MarriageCommand, { c: 'separate' }>): CommandResult {
  if (!Array.isArray(shares) || !Number.isSafeInteger(settlement) || (cash !== undefined && !Number.isSafeInteger(cash))) return refuse('notAllowed');
  const terms = separationTerms(w, shares);
  if (terms === null) return refuse('notWed');
  // Nor much more of it in cash than was said, though the whole is the same.
  if (terms.settlement > settlement * (1 + LEEWAY) || (cash !== undefined && terms.cash > cash + settlement * LEEWAY)) return refuse('termsChanged');
  part(w, me, 'player', terms);
  return DONE;
}

// ---- What the player asks, and what a month brings

/** What the player may ask for their heart. */
export function carryOutMarriage(w: World, playerId: Id, cmd: MarriageCommand): CommandResult {
  switch (cmd.c) {
    case 'meetSomebody':
      return meetSomebody(w, playerId, cmd);
    case 'court':
      return court(w, playerId, cmd);
    case 'marry':
      return marry(w, playerId, cmd.cost);
    case 'separate':
      return separate(w, playerId, cmd);
    default:
      return refuse('notAllowed');
  }
}

function stepCourtship(w: World): void {
  const { warmth: { fadeM }, cold } = w.pack.params.marriage;
  const { courtship } = w.player!;
  if (courtship === null) return;
  warm(w, -fadeM);
  if (courtship.warmth === 0) {
    endCourtship(w, 'them');
    return;
  }
  if (courtship.proposed !== undefined) {
    if (addMonths(courtship.proposed, cold.months) > w.day) return;
    delete courtship.proposed;
    warm(w, -UNANSWERED);
  } else if (weddingTerms(w)!.block === null && hash01(w.seed, courtship.withId, MEETING_DRAW, w.day, ASKS) < ASKS_CHANCE) {
    courtship.proposed = w.day;
    tellFamily(w, 'proposalReceived', courtship.withId, {});
  }
}

function stepWedding(w: World, me: Id): void {
  const { wed } = w.persons[me]!;
  if (wed?.warmth === undefined) return;
  const { warmth: { yes, fadeM }, cold } = w.pack.params.marriage;
  const isNeglected = attentionOf(w, me) > w.pack.params.team.attentionLimit;
  const home = (cold.below + yes) / 2 + seenAffinity(w, wed.to) / 2;
  if (isNeglected) warm(w, -fadeM);
  // It holds by itself, but does not mend by itself once they think of leaving.
  else if (wed.warmth >= cold.below) warm(w, Math.sign(Math.round(home) - wed.warmth) * HOME_M);
  if (wed.warmth >= cold.below) {
    delete wed.coldSince;
    return;
  }
  if (wed.coldSince === undefined) {
    wed.coldSince = w.day;
    tellFamily(w, 'marriageCold', wed.to, {});
  } else if (addMonths(wed.coldSince, cold.months) <= w.day) part(w, me, 'them', separationTerms(w)!);
}

/** Each first of the month: warmth fades, the other may propose, say that they think of leaving, or leave. */
export function stepMarriageMonth(w: World): void {
  const other = closeOne(w);
  if (other === null) return;
  if (other.kept.lately !== undefined) other.kept.lately = other.kept.lately.filter((day) => isThisMonth(w, day));
  if (w.player!.courtship !== null) stepCourtship(w);
  else stepWedding(w, w.playerId!);
}

/** What who they are married to adds to their living costs in a month: nothing if a post of theirs pays them. */
export function spouseCostM(w: World, lifestyle = w.player?.lifestyle): Cents {
  const spouse = w.playerId === null ? null : spouseOf(w, w.playerId);
  if (spouse === null || lifestyle === undefined || incomeM(w, spouse).gross > 0) return 0;
  const { spouseLiving } = w.pack.params.marriage;
  return mulDiv(w.pack.params.lifestyles[lifestyle], Math.round(spouseLiving * 1000), 1000).quotient;
}
