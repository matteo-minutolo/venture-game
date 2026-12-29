/**
 * Who is played becomes somebody else. `passOn` is the only place where `playerId` changes; what it does to every field there is, passage.ts says. A death takes the last hours of its day: who has died is
 * still `playerId` until all else is done, then what they had is divided (`buryDead`, tick.ts), and it waits for the player to say as whom they go on (`World.passing`). Whoever retires leaves at once, to
 * the heir they have named, by the same roads and at the same price.
 */
import { giftsOf, ownStudies, startCareer } from './abilities';
import { forgetSeatNews, seatClaims, syncBoard } from './board';
import { handOnContacts, loosenTies, opinionsOfPlayer, slightedToday } from './bonds';
import { companiesOf } from './captable';
import { bindingPosts, meet, meetThoseOf, mostImportant } from './careers';
import { setExtra } from './columns';
import { endDynasty } from './dynastyStory';
import { divide, settleEstate, toldOf } from './estate';
import { duesOf, worthForTax } from './estateTax';
import { fameOf } from './fame';
import { asksOfThemself, promiseAgain, promisesOf, takeUpFounded } from './founded';
import { closeMotionsOf, isBoardVoting, pendingMotions } from './governance';
import { copyOf } from './groupPreview';
import { passSeats, sayAgain, saidByDead, speakAfterPassage } from './heirVotes';
import { everyCompany, isHolding } from './holdings';
import { livingCosts, writeWedding } from './household';
import { passHouse } from './houses';
import { discardOffers, giveBackAll } from './jobs';
import { isMinor, isTold, relationOf, stepsFrom } from './kin';
import { balance, transfer } from './ledger';
import { closeLegacyOf, tellEstate } from './legacy';
import { beginAsPlayer } from './marriage';
import { letGoOfDead } from './memory';
import { momentsOfALife } from './moments';
import { passDealsOn } from './ownDeals';
import { closeBuyoutsOf } from './partners';
import { age } from './people';
import { refundOffer } from './pending';
import { noteWithin } from './player';
import { playerEscrow } from './playerBooks';
import { fameOfName } from './prestige';
import { passPublic } from './publicLife';
import { rolesOf, seatOf } from './roles';
import { withdrawAll } from './rounds';
import { takeInCharge } from './schooling';
import { tidySetbacks } from './setbacks';
import { leaveAllPosts, leaveBeyondLimit, leaveTalent, rejoinTalent } from './team';
import { countIn, traitsOf } from './traits';
import { ESCROW } from './types';
import type { Cents, CommandResult, ErrorCode, EstatePart, Head, Id, PassageCommand, Person, World } from './types';

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** Whether who is played has died today, and nothing has been done about it yet. */
export const isHeadDead = (w: World): boolean => w.playerId !== null && w.passing === null && w.dynasty?.ended === undefined && w.player?.gameOver === false && w.persons[w.playerId]!.deathDay !== null;

/** Whether that person has been played, or is. */
export const hasBeenPlayed = (w: World, id: Id): boolean => w.dynasty?.heads.some(({ personId }) => personId === id) ?? false;

// ---- As whom one may go on

/** In which order they are offered; whoever is none of these comes last, and only if they think no ill of who has gone. */
function placeOf(w: World, leaverId: Id, id: Id): number {
  switch (relationOf(w, leaverId, id)) {
    case 'child':
      return isMinor(w, id) ? 2 : 1;
    case 'spouse':
      return 3;
    case 'grandchild':
    case 'descendant':
      return 4;
    case 'sibling':
      return 5;
    case 'nephew':
      return 6;
    default:
      return 7;
  }
}

/**
 * Who could be gone on as, the first offered first: whom the will says, the eldest child of age, the eldest child, who they were married to, who comes from their children, brothers and sisters, nephews, any
 * other relative who thinks no ill of them; of those who have had something, if anybody has. Never who has the name of a real person, nor who has been played before: once is enough for anybody. To be asked while who leaves is still played, and their will still there.
 */
export function heirsToPlay(w: World, leaverId: Id, parts: readonly EstatePart[]): Id[] {
  const named = w.wills[leaverId]?.heirId ?? null;
  const isReal = (id: Id) => w.identities?.personIds.includes(id) ?? false;
  const near = [...stepsFrom(w, leaverId, Infinity).keys()].filter((id) => w.persons[id]?.deathDay === null && !isReal(id) && !hasBeenPlayed(w, id) && relationOf(w, leaverId, id) !== 'former');
  const had = new Set(parts.filter(({ cash, shares }) => cash > 0 || shares.length > 0).map(({ personId }) => personId));
  const mayBe = near.some((id) => had.has(id)) ? near.filter((id) => had.has(id)) : near;
  const thinksOf = opinionsOfPlayer(w);
  return mayBe.map((id) => ({ id, place: id === named ? 0 : placeOf(w, leaverId, id), born: w.persons[id]!.birthDay }))
    .filter(({ id, place }) => place < 7 || had.has(id) || (thinksOf.get(id) ?? 0) >= 0)
    .sort((a, b) => a.place - b.place || a.born - b.born || a.id - b.id).map(({ id }) => id);
}

// ---- What is closed before anything is divided

/**
 * Before anything is divided: what waits for who has died, or retires, is closed in one message, and money set aside is theirs again: listings, offers and bids, those through a holding too, prices named to a partner in one, promises to
 * rounds, posts offered and asked for, life cards, a courtship, a course. Shares that came with a post are given back as on resigning, by who chooses to go; the dead have chosen nothing. What was known in
 * their posts goes on keeping from trading whoever is played next (R225). Votes are closed by `closeMotionsOf` (governance.ts), and setbacks by who leads the companies from now on.
 */
export function closeAffairs(w: World, personId: Id): void {
  const state = w.player!, person = w.persons[personId]!;
  const before = balance(w, personId);
  const { offers, listings, bids, jobOffers, applications, lifeCards } = state;
  const inRounds = Object.values(w.rounds).filter(({ status, commitments }) => status === 'open' && commitments[personId] !== undefined).length;
  const waited = [offers, listings, bids, jobOffers, applications, lifeCards].reduce((sum, all) => sum + Object.keys(all).length, inRounds)
    + Number(state.courtship !== null) + Number(person.study !== undefined) + closeBuyoutsOf(w, personId);

  const bound = bindingPosts(w);
  if (bound.length > 0) state.bound = bound;
  else delete state.bound;
  // As whoever leaves the room of a board: what is on its table they go on knowing.
  for (const { companyId } of rolesOf(w, personId)) {
    const c = w.companies[companyId]!;
    if (seatOf(c, personId) !== null) for (const m of pendingMotions(w, companyId)) if (m.body === 'board') m.playerSaw = true;
    if (c.ceoId === personId && !isHolding(c)) tellEstate(w, 'leaderless', { personId, companyId }, {});
  }

  for (const offer of Object.values(offers)) refundOffer(w, offer);
  withdrawAll(w, personId);
  discardOffers(w);
  if (person.deathDay === null) giveBackAll(w, personId);
  Object.assign(state, { listings: {}, bids: {}, applications: {}, lifeCards: {}, lifeBusy: [], courtship: null });
  delete state.wantsChild;
  setExtra(person, 'study', undefined);
  for (const c of everyCompany(w)) {
    for (const grant of c.grants) if (grant.to === personId) delete grant.to;
    for (const exec of Object.values(c.execs)) if (exec !== null) delete exec.chosen;
  }
  const back = balance(w, personId) - before;
  if (waited > 0) tellEstate(w, 'affairsClosed', { personId }, back > 0 ? { sum: back } : {});
}

// ---- A death

/** Their estate is settled: it is asked as whom to go on; or, with nobody left, the dynasty has ended. */
export function openPassing(w: World, deadId: Id, parts: readonly EstatePart[]): void {
  const playable = heirsToPlay(w, deadId, parts);
  if (playable.length === 0) {
    const told = w.news.filter(({ kind, day, personId }) => kind === 'headDied' && day === w.day && personId === deadId).at(-1);
    if (told !== undefined) told.data = { ...told.data, last: 1 };
    endDynasty(w);
  } else w.passing = { deadId, day: w.day, parts: [...parts], playable };
}

/** How the heir came to be who is played: by what they were left, or for being the nearest there was. */
const whyOf = (parts: readonly EstatePart[], id: Id): 'inherited' | 'chosen' => (parts.some(({ personId }) => personId === id) ? 'inherited' : 'chosen');

function chooseHeir(w: World, personId: Id): CommandResult {
  if (w.passing === null) return refuse('notAllowed');
  if (!w.passing.playable.includes(personId)) return refuse('notAnHeir');
  const { deadId, parts } = w.passing;
  passOn(w, personId, whyOf(parts, personId), parts);
  speakAfterPassage(w, parts);
  tellSeats(w, deadId, parts);
  return OK;
}

/** The next day begins, and the player has not said: they go on as the first of those who may be. */
export function goOnAsFirst(w: World): void {
  chooseHeir(w, w.passing!.playable[0]!);
}

// ---- The passage

/** Whether they are still brought up, and how far they get in their studies is not known yet. */
const isGrowing = (w: World, person: Person): boolean => isMinor(w, person.id) || person.upbringing !== undefined;

/**
 * Writes down of somebody what is worked out otherwise for who is played, as it is today: what they studied, what they were born with, what they are like, what they can do. So nobody becomes somebody else
 * for being played, or for being so no more; and character counts in the games of before too (`countIn`).
 */
function writeDown(w: World, person: Person): void {
  const { grows } = w.pack.params.abilities;
  const studies = person.schooling ?? ownStudies(w, person.id), gifts = giftsOf(w, person), traits = traitsOf(w, person.id);
  startCareer(w, person.id);
  if (grows) {
    setExtra(person, 'gifts', gifts.map((gift) => Math.round(gift * 10_000) / 10_000));
    setExtra(person, 'schooling', person.schooling ?? (isGrowing(w, person) ? { level: 'diploma', field: studies.field } : studies));
  }
  setExtra(person, 'traits', [...traits]);
}

/** The heir’s own fame, or that and a part of what the other had more, whichever is greater; the name alone takes nobody beyond so many stars. */
function inheritedFame(w: World, heirId: Id, theirs: number): number {
  const { famePart, fameStars } = w.pack.params.estate.passage;
  const own = fameOf(w, heirId);
  return Math.max(own, Math.min((fameStars - 1) / 4, own + famePart * Math.max(0, theirs - own)), fameOfName(w));
}

/** The costs of the shares the heir has: what they had cost whoever left or gave them (`Person.basis`), and since when; and what the others are worth today, for nobody has kept what those had cost. */
function takeUpCosts(w: World, heir: Person): void {
  const state = w.player!, { basis = {} } = heir, { costDay } = state;
  setExtra(heir, 'basis', undefined);
  [state.costBasis, state.costDay] = [{}, {}];
  for (const companyId of companiesOf(w, heir.id)) {
    const cost = basis[companyId] ?? worthForTax(w, companyId, w.companies[companyId]!.shares[heir.id]!);
    state.everHeld[companyId] ??= w.day;
    if (cost === 0) continue;
    state.costBasis[companyId] = cost;
    state.costDay[companyId] = basis[companyId] === undefined ? w.day : costDay[companyId] ?? w.day;
  }
  for (const key in state.received) if ((w.companies[Number(key)]?.shares[heir.id] ?? 0) === 0) delete state.received[Number(key)];
}

/** Whom the heir knows on their first day: who has them in mind, or whom they have; their relatives; whoever runs what they have a part of, or works there with them; and who taught or teaches them. */
function whoTheyKnow(w: World, heirId: Id): void {
  for (const key in w.bonds) for (const { to } of w.bonds[key]!) {
    if (to === heirId) meet(w, Number(key));
    else if (Number(key) === heirId) meet(w, to);
  }
  for (const id of stepsFrom(w, heirId, Infinity).keys()) if (w.persons[id]?.deathDay === null && isTold(w, id)) meet(w, id);
  for (const companyId of new Set([...companiesOf(w, heirId), ...rolesOf(w, heirId).map((role) => role.companyId)])) meetThoseOf(w, w.companies[companyId]!);
}

/** The first thing that is told of it, before anything is closed or divided: who dies, or retires. */
export const tellGone = (w: World, id: Id, how: 'headDied' | 'headRetired'): void => tellEstate(w, how, { personId: id }, { age: age(w, w.persons[id]!) });

/**
 * Whether whoever goes on has had nothing of what there was, for by the law and by the will it is not theirs: others have had it, or strangers have bought it, or who has retired keeps it. Not so where there was
 * nothing but debts. It is said before, and on the day: nobody goes on with nothing without a word of it (R267).
 */
export const isLeftOut = (w: World, beforeId: Id, heirId: Id, parts: readonly EstatePart[]): boolean => !parts.some(({ personId }) => personId === heirId)
  && (parts.length > 0 || w.persons[beforeId]?.deathDay === null || w.news.some(({ kind, day, personId }) => kind === 'estateSold' && day === w.day && personId === beforeId));

/** What the player reads of it on that day, in the order in which they will ask it; of their seats, last of all, `tellSeats`. */
function tellPassage(w: World, beforeId: Id, parts: readonly EstatePart[], contacts: number): void {
  const heirId = w.playerId!, part = parts.find(({ personId }) => personId === heirId);
  const left = w.taxDue.reduce((sum, due) => (due.personId === heirId && due.fromId === beforeId ? sum + due.left : sum), 0), { years } = w.pack.params.estate.tax;
  tellEstate(w, 'inherited', { personId: beforeId }, part === undefined ? { ...(isLeftOut(w, beforeId, heirId, parts) && { none: 1 as const }) } : toldOf(part));
  if (part !== undefined && part.tax > 0) tellEstate(w, 'estateTax', { personId: beforeId }, { tax: part.tax, ...(left > 0 && { n: years, part: Math.ceil(left / years) }) });
  if (contacts > 0) tellEstate(w, 'contactsPassed', { personId: beforeId }, { n: contacts });
  for (const personId of slightedToday(w)) tellEstate(w, 'slighted', { personId }, {});
}

/** Once the boards have followed the shares: where the seats of who came before are theirs now. It is all that is said of seats that day where those had shares: that they are gained, or lost, says nothing of the two. */
function tellSeats(w: World, beforeId: Id, parts: readonly EstatePart[]): void {
  const heirId = w.playerId!, theirs = parts.find(({ personId }) => personId === heirId)?.shares ?? [];
  forgetSeatNews(w, new Set(parts.flatMap(({ shares }) => shares.map(([id]) => id))));
  const seats = theirs.filter(([id]) => w.companies[id]?.board?.seats.some(({ holderId, sinceDay }) => holderId === heirId && sinceDay === w.day));
  if (seats.length > 0) tellEstate(w, 'seatsPassed', { personId: beforeId, companyId: seats.length === 1 ? seats[0]![0] : null }, { n: seats.length });
}

/**
 * From now on `heirId` is played: field by field what passage.ts says, first of all what is worked out otherwise for who is played. `parts`: how what the one before had was divided, already moved. The one
 * before is let go, if dead, or goes on living as anybody else.
 */
export function passOn(w: World, heirId: Id, why: Exclude<Head['why'], 'founded'>, parts: readonly EstatePart[] = []): void {
  const beforeId = w.playerId!, state = w.player!;
  const [before, heir] = [w.persons[beforeId]!, w.persons[heirId]!];
  // While the one before is still played: what is asked of the player is asked of them.
  const opinions = opinionsOfPlayer(w), fame = inheritedFame(w, heirId, fameOf(w, beforeId)), { knownTraits } = state;
  writeDown(w, before);
  writeDown(w, heir);

  w.passing = null;
  w.playerId = heirId;
  [before.isPlayer, heir.isPlayer] = [false, true];
  passHouse(w, heirId);
  const heads = w.dynasty!.heads;
  const past = heads.at(-1)!, lived = momentsOfALife(w);
  past.to = w.day;
  if (lived !== null) past.moments = lived;
  delete state.moments;
  const others = parts.filter(({ personId, cash, shares }) => personId !== heirId && (cash > 0 || shares.length > 0)).map(({ personId }) => personId);
  heads.push({ personId: heirId, from: w.day, to: null, why, ...(others.length > 0 && { heirs: others }) });
  delete w.dynasty!.grace;
  delete w.dynasty!.alone;
  delete w.wills[beforeId];

  heir.repIndustry = fame;
  leaveTalent(w, heirId);
  // What the one before had promised them, to have them come, nobody owes to themself.
  for (const { companyId, kind } of rolesOf(w, heirId)) if (kind === 'ceo') delete w.companies[companyId]!.ceoAsked;
  asksOfThemself(w);
  delete w.investorProfiles[heirId];
  passPublic(w);
  // Nobody waits for the answer of who was there before.
  Object.assign(state, { talks: [], talksShut: {} });
  for (const key of ['worked', 'inRed', 'lifeSince', 'traitYears', 'wantsChild', 'parted', 'pactsLeft', 'strain'] as const) delete state[key];
  Object.assign(state, {
    salaryM: w.pack.params.starts.modest.salary, lossCarry: 0, negativeMonths: 0, insiderSince: {}, met: {}, delegated: {}, knownTraits: {}, lifeLast: {}, favours: {}, lifeBusy: [], courtship: null,
  });
  if (countIn(w)) state.lifeSince = w.day;
  takeUpCosts(w, heir);
  takeUpFounded(w, (personId, companyId) => tellEstate(w, 'promiseCut', { personId, companyId }, {}));
  for (const round of Object.values(w.rounds)) if (round.askedBelow === beforeId) round.askedBelow = heirId;
  for (const key in w.tradedToday) {
    const [holderId, companyId] = key.split(':');
    if (Number(holderId) !== beforeId) continue;
    w.tradedToday[`${heirId}:${companyId}`] = (w.tradedToday[`${heirId}:${companyId}`] ?? 0) + w.tradedToday[key]!;
    delete w.tradedToday[key];
  }
  // Who has lost by a deal of the one before with a holding says no to the heir who comes to decide for it, too (R223).
  passDealsOn(w, beforeId, heirId);
  // What the heir owed them is owed to nobody.
  for (const loan of Object.values(state.lifeLoans)) if (loan.personId === heirId) delete state.lifeLoans[loan.id];

  whoTheyKnow(w, heirId);
  const contacts = handOnContacts(w, beforeId, opinions);
  for (const key in knownTraits) if (state.met[Number(key)] !== undefined) state.knownTraits[Number(key)] = knownTraits[Number(key)]!;
  takeInCharge(w, beforeId);
  writeWedding(w, heirId);
  beginAsPlayer(w);
  noteWithin(w, { id: heirId, state });
  const part = parts.find(({ personId }) => personId === heirId);
  // What they paid of it that day they paid as who is played: it was theirs to be.
  if (part !== undefined) state.taxPaidTotal += Math.max(0, part.tax - w.taxDue.reduce((sum, due) => (due.personId === heirId && due.fromId === beforeId ? sum + due.left : sum), 0));
  tellPassage(w, beforeId, parts, contacts);
  if (before.deathDay !== null) letGoOfDead(w, [beforeId]);
  else goOnUnplayed(w, before);
}

/** Who was played lives on as anybody else, without what only who is played has. */
function goOnUnplayed(w: World, person: Person): void {
  loosenTies(w, person.id);
  const { wed, ills } = person, posts = w.careers[person.id];
  if (wed !== undefined) setExtra(person, 'wed', { to: wed.to, day: wed.day });
  // They see to it by themself.
  if (ills !== undefined) setExtra(person, 'ills', ills.map(({ id, since, until, cared }) => ({ id, since, until, care: 0 as const, ...(cared !== undefined && { cared }) })));
  if (posts === undefined) return;
  w.careers[person.id] = mostImportant(posts);
  // What still keeps from trading keeps who is played now (`bound`).
  for (const post of w.careers[person.id]!) delete post.card;
}

// ---- Retiring

/** What retiring today would come to: what each would have and the tax; what who retires keeps; and who may be named, all of age. */
export interface RetirementTerms { parts: EstatePart[]; tax: Cents; keeps: Cents; heirs: Id[] }

/** Why who is played may not retire now; null if they may, to somebody. */
export function retirementBlock(w: World): ErrorCode | null {
  const me = w.persons[w.playerId ?? -1];
  if (me === undefined || w.player?.gameOver !== false || w.passing !== null) return 'notAllowed';
  if (age(w, me) < w.pack.params.estate.retirement.fromAge) return 'notOldEnough';
  // Nobody leaves their debts behind by leaving.
  return balance(w, me.id) < 0 || ownOf(w, me.id) < 0 ? 'insufficientCash' : null;
}

/** All they have, by what it is worth for the tax, less what they still owe of other taxes. */
const ownOf = (w: World, me: Id): Cents => balance(w, me) + playerEscrow(w) + companiesOf(w, me).reduce((sum, id) => sum + worthForTax(w, id, w.companies[id]!.shares[me]!), 0) - duesOf(w, me);

/** So many years of what living has cost them, and no more than they have; nor any of what is owed. */
const keptBy = (w: World, me: Id): Cents => Math.min(balance(w, me), Math.max(0, ownOf(w, me)), 12 * w.pack.params.estate.retirement.keepYears * livingCosts(w).own);

/** All that is done of a retirement before somebody else is played: their affairs are closed, and what they do not keep is divided and taxed as if they had died today. */
function layDown(w: World, me: Id): { parts: EstatePart[]; keeps: Cents } {
  closeAffairs(w, me);
  const keeps = keptBy(w, me);
  // Set aside, for it is no part of what is divided.
  transfer(w, me, ESCROW, keeps, 'inheritance');
  const promised = promisesOf(w), { deeds } = w.persons[me]!;
  const parts = settleEstate(w, me, divide(w, me));
  // They live on, and leave what they keep to the same people: for the tax it is all one (R271).
  for (const { personId, value, tax } of parts) if (value > 0) w.gifts.push({ from: me, to: personId, day: w.day, companyId: null, shares: 0, value: value - tax, tax });
  // They have sold nothing, and what they had promised is for the heir to keep (`takeUpFounded`).
  promiseAgain(w, promised);
  setExtra(w.persons[me]!, 'deeds', deeds);
  transfer(w, ESCROW, me, keeps, 'inheritance');
  return { parts, keeps };
}

/** To whom one may retire: of those who may go on, whoever is of age and a relative, as whoever is named in a will is; not at the end of a long chain of weddings. */
const heirsOfAge = (w: World, me: Id, parts: readonly EstatePart[]): Id[] => heirsToPlay(w, me, parts).filter((id) => !isMinor(w, id) && relationOf(w, me, id) !== null);

/** Worked out on a copy: nothing of the world changes. Null if they may not retire. */
export function retirementTerms(w: World): RetirementTerms | null {
  if (retirementBlock(w) !== null) return null;
  const copy = copyOf(w), me = w.playerId!;
  const { parts, keeps } = layDown(copy, me);
  return { parts, keeps, tax: parts.reduce((sum, part) => sum + part.tax, 0), heirs: heirsOfAge(copy, me, parts) };
}

function retire(w: World, me: Id, { heirId, tax }: Extract<PassageCommand, { c: 'retire' }>): CommandResult {
  const block = retirementBlock(w);
  if (block !== null) return refuse(block);
  const terms = retirementTerms(w)!;
  if (!terms.heirs.includes(heirId)) return refuse('notAnHeir');
  if (tax !== terms.tax) return refuse('termsChanged');
  leaveTo(w, me, heirId);
  return OK;
}

/**
 * All of a retirement, once it is known that it may be, as on the day of a death: first what they leave is divided and somebody comes to all their posts, chosen as if nobody were to be played next, and only then
 * somebody else is played. So whoever would lead after a death leads after this. To `heirId`, or, for null, to the first of those who may go on. What each has had, what is kept, and who might have gone on.
 */
export function leaveTo(w: World, me: Id, heirId: Id | null): { parts: EstatePart[]; keeps: Cents; heirs: Id[]; heirId: Id | null } {
  const concerned = [...new Set([...companiesOf(w, me), ...rolesOf(w, me).map(({ companyId }) => companyId)])].sort((a, b) => a - b);
  tellGone(w, me, 'headRetired');
  closeMotionsOf(w, me);
  const said = saidByDead(w, me);
  for (const { companyId } of said) if (!concerned.includes(companyId)) concerned.push(companyId);
  const seated = rolesOf(w, me).filter(({ kind }) => kind === 'director' || kind === 'chair').map(({ companyId }) => companyId);
  const { parts, keeps } = layDown(w, me), heirs = heirsOfAge(w, me, parts), next = heirId ?? heirs[0] ?? null;
  if (next === null) return { parts, keeps, heirs, heirId: null };
  passSeats(w, me, 'retired', said, parts);
  leaveAllPosts(w, me, 'retired');
  tidySetbacks(w);
  for (const id of concerned) if (w.companies[id] !== undefined) syncBoard(w, w.companies[id]);
  sayAgain(w, me, said, parts);
  passOn(w, next, 'retired', parts);
  // Now that they are nobody's player: with as much to do as anybody may, and open to a post as anybody else.
  const n = leaveBeyondLimit(w, me);
  if (n > 0) tellEstate(w, 'seatsLeft', { personId: me }, { n });
  // On a board that is voting nobody takes a seat, not even one that is theirs by right.
  const voting = seated.filter((id) => { const c = w.companies[id]; return c !== undefined && isBoardVoting(w, c) && seatOf(c, me) === null && seatClaims(w, c).some(({ holderId }) => holderId === me); }).length;
  if (voting > 0) tellEstate(w, 'seatsLeft', { personId: me }, { n: voting, voting: 1 });
  rejoinTalent(w, me);
  closeLegacyOf(w, me);
  speakAfterPassage(w, parts);
  tellSeats(w, me, parts);
  return { parts, keeps, heirs, heirId: next };
}

// ---- What the player asks

export function carryOutPassage(w: World, playerId: Id, cmd: PassageCommand): CommandResult {
  switch (cmd.c) {
    case 'retire':
      return retire(w, playerId, cmd);
    case 'chooseHeir':
      return chooseHeir(w, cmd.personId);
    default:
      return refuse('notAllowed');
  }
}

/** What the house costs a month from the second of those played on, besides the way of life: a part of the cash above so much, so that a fortune left in the bank shrinks. */
export function houseCostM(w: World): Cents {
  const { houseFrom, houseY } = w.pack.params.estate.passage;
  if (w.playerId === null || (w.dynasty?.heads.length ?? 0) < 2) return 0;
  return Math.round(houseY / 12 * Math.max(0, balance(w, w.playerId) - houseFrom));
}
