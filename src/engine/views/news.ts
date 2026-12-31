/** What is told of the log: which details, and to whom. */
import { isoFromDay } from '../calendar';
import { holdersOf, isFounder } from '../captable';
import { isRealCompany } from '../identities';
import { isOfPerson, readMarks } from '../marks';
import type { Mark } from '../marks';
import { houseOf, playedHouse } from '../houses';
import { tieBetween } from '../houseTies';
import { hasPartOf } from '../news';
import { personName, whoIs } from '../people';
import { ownFrom } from '../reigns';
import { holdsPost } from '../roles';
import { courseCounts, reasonsToTell } from '../teamViews';
import { ESTATE_NEWS, FAMILY_NEWS, HOLDING_NEWS, HOUSE_NEWS, PUBLIC_NEWS } from '../types';
import type { Ability, Company, Day, Id, Lean, News, NewsKind, World } from '../types';
import type { HolderRef, LeanView, LifeChange, NewsView, LifePerson, MarkView } from '../viewTypes';
import { acquirerOf, holderOf } from './common';

/** News shown on the page of a company. */
const COMPANY_NEWS = 10;
/**
 * The details of each kind of news that may be shown: `open` to anyone, `money`
 * only to who may read the company's amounts. Anything not listed is never shown.
 */
/** Which families an entry is about, with their names. */
const OF_HOUSES = ['houseId', 'house', 'withId', 'with'];
/** And over which market two of them have fought. */
const OF_MARKETS = ['sectorId', 'takerId', 'taker', 'loserId', 'loser', 'first'];
const NEWS_KEYS: Record<NewsKind, { open: string[]; money: string[] }> = {
  founded: { open: ['name'], money: [] },
  roundOpened: { open: ['name', 'roundId', 'label'], money: ['targetAmount'] },
  roundClosed: { open: ['name', 'roundId', 'label'], money: ['raised'] },
  roundFailed: { open: ['name', 'roundId', 'label', 'why', 'over'], money: ['targetAmount'] },
  acquired: { open: ['name', 'acquirerId'], money: ['price', 'pricePerShare'] },
  ipo: { open: ['shares'], money: ['price', 'raised'] },
  dividend: { open: [], money: ['total', 'perShare'] },
  bankrupt: { open: ['name', 'mine', 'lost'], money: [] },
  liquidated: { open: ['name', 'mine', 'paid', 'back', 'alone'], money: [] },
  ceoChanged: { open: ['name', 'how', 'proposed', 'leftId', 'leftName', 'toId', 'toName'], money: [] },
  motionOpened: { open: ['motionId', 'motion'], money: [] },
  motionResolved: { open: ['motionId', 'motion', 'outcome', 'body', 'dealId', 'dealName', 'isNew'], money: [] },
  death: { open: ['name'], money: [] },
  // The player's own doings, which nobody else reads about.
  playerTrade: { open: ['side', 'shares', 'pricePerShare', 'viaId'], money: [] },
  playerForcedSale: { open: ['shares', 'amount', 'covers'], money: [] },
  pendingCancelled: { open: ['what', 'reason', 'amount', 'shares'], money: [] },
  playerAllotment: {
    open: ['roundId', 'label', 'outcome', 'shares', 'paid', 'refunded'], money: [],
  },
  playerDividend: { open: ['gross', 'tax', 'net', 'forced'], money: [] },
  bidReceived: { open: ['bidId', 'buyerId', 'shares', 'pricePerShare', 'viaName'], money: [] },
  doubled: { open: ['name'], money: [] },
  sectorPhase: { open: ['sectorId', 'phase'], money: [] },
  execHired: { open: ['name', 'area'], money: [] },
  execLeft: { open: ['name', 'area', 'how', 'yours', 'toId', 'toName'], money: [] },
  courseChanged: { open: ['course'], money: [] },
  chairElected: { open: ['name'], money: [] },
  seatChanged: { open: ['change', 'seats'], money: [] },
  split: { open: ['name', 'ratio'], money: [] },
  challenged: { open: ['name'], money: [] },
  overtaken: { open: ['name'], money: [] },
  heldOff: { open: ['name'], money: [] },
  // About the working life of the player: nobody else has such news. `kind` and `area` say which post.
  jobOffered: { open: ['kind', 'area', 'payM', 'offerId'], money: [] },
  jobOfferClosed: { open: ['kind', 'area', 'reason'], money: [] },
  applicationAnswered: { open: ['kind', 'area', 'outcome', 'reason'], money: [] },
  postLost: { open: ['kind', 'area', 'how', 'why'], money: [] },
  capitalNotNeeded: { open: ['name'], money: ['targetAmount'] },
  shortOfCash: { open: ['holding', 'until', 'belowZero', 'delegated', 'founder', 'yourVote', 'nobody'], money: [] },
  purchaseEnded: { open: ['targetId', 'target', 'outcome', 'reason'], money: [] },
  // Of any company, told as widely as the comment on `NewsKind` says.
  setbackOpened: { open: ['def'], money: [] },
  setbackSettled: { open: ['def', 'option', 'result', 'by'], money: [] },
  courseEnded: { open: ['courseId', 'ability', 'sectorId', 'outcome', 'before', 'after', 'upTo', 'level'], money: [] },
  traitGained: { open: ['trait', 'why'], money: [] },
  lifeSettled: { open: ['def', 'option', 'result', 'by', 'spent', 'lent', 'metId', 'met', 'changed'], money: [] },
  lifeClosed: { open: ['def', 'why'], money: [] },
  loanEnded: { open: ['def', 'option', 'sum', 'back', 'why', 'result', 'changed'], money: [] },
  tieChanged: { open: ['tie', 'how', 'why'], money: [] },
  approached: { open: ['ask', 'result', 'ability', 'spent', 'viaId', 'via'], money: [] },
  // Of the family of the player: what each has is in `FamilyTold` (household.ts).
  courtshipEnded: { open: ['why'], money: [] },
  proposalReceived: { open: [], money: [] },
  married: { open: ['by', 'relation', 'otherId', 'other'], money: [] },
  parted: { open: ['by', 'paid', 'shares', 'otherId', 'other'], money: [] },
  marriageCold: { open: [], money: [] },
  childCame: { open: ['how', 'relation', 'otherId', 'other'], money: [] },
  cameOfAge: { open: [], money: [] },
  healthChanged: { open: ['condition', 'how', 'mine'], money: [] },
  relativeDied: { open: ['relation', 'age'], money: [] },
  studiesOver: { open: [], money: [] },
  // Of holdings: that one is there and who is under it everybody reads; what is paid within a group, or named between its holders, is for who may read its accounts.
  holdingFounded: { open: ['name'], money: [] },
  holdingEnded: { open: ['name', 'how', 'intoId'], money: [] },
  groupChanged: { open: ['name', 'fromId', 'toId', 'what'], money: ['shares'] },
  holdingBlocked: { open: ['name', 'on'], money: [] },
  othersJoined: { open: ['names', 'name', 'holdingId', 'theirs', 'mine', 'leads'], money: [] },
  buyoutNamed: { open: [], money: ['how', 'pricePerShare', 'otherId', 'mine', 'shares'] },
  holdingDividend: { open: [], money: ['gross', 'tax', 'net', 'fromId'] },
  traitFormed: { open: ['trait', 'why', 'def', 'otherId', 'other'], money: [] },
  // Of what somebody leaves: what each has is in `EstateTold` (legacy.ts), and all of it is of the player.
  willWritten: { open: ['how'], money: [] },
  willMended: { open: [], money: [] },
  giftMade: { open: ['cash', 'companies', 'tax'], money: [] },
  giftAnswers: { open: ['cash', 'companies', 'owed', 'n'], money: [] },
  headDied: { open: ['age', 'last'], money: [] },
  headRetired: { open: ['age'], money: [] },
  inherited: { open: ['cash', 'companies', 'debt', 'none'], money: [] },
  spouseInherited: { open: ['sum', 'fromId', 'from', 'fromSex', 'relation', 'companies', 'large'], money: [] },
  slighted: { open: [], money: [] },
  reconciled: { open: [], money: [] },
  seatsPassed: { open: ['n'], money: [] },
  seatsLeft: { open: ['n', 'voting'], money: [] },
  leaderless: { open: [], money: [] },
  affairsClosed: { open: ['sum'], money: [] },
  promiseCut: { open: [], money: [] },
  contactsPassed: { open: ['n'], money: [] },
  estateTax: { open: ['tax', 'n', 'part'], money: [] },
  taxPart: { open: ['part', 'left'], money: [] },
  taxOver: { open: [], money: [] },
  taxShort: { open: ['part', 'cash', 'date', 'none'], money: [] },
  taxWaits: { open: ['left'], money: [] },
  taxSale: { open: ['sum'], money: [] },
  estateSold: { open: ['companies'], money: [] },
  pactMade: { open: [], money: [] },
  pactRenewed: { open: ['n'], money: [] },
  pactLeft: { open: ['why'], money: [] },
  pactLed: { open: [], money: [] },
  pactOver: { open: [], money: [] },
  yearsAhead: { open: ['date'], money: [] },
  lineEnds: { open: ['minor'], money: [] },
  descendantsCame: { open: ['n', 'names'], money: [] },
  dynastyEnded: { open: [], money: [] },
  // Of the great families: what each has is in `HouseTold` (greatHouses.ts), and all of it is public.
  houseRose: { open: [...OF_HOUSES, 'why', 'ours', 'first'], money: [] },
  houseFell: { open: [...OF_HOUSES, 'why', 'ours'], money: [] },
  houseWedding: { open: [...OF_HOUSES, 'otherId', 'other'], money: [] },
  houseHead: { open: [...OF_HOUSES, 'how'], money: [] },
  houseDivided: { open: [...OF_HOUSES, 'n'], money: [] },
  allianceMade: { open: [...OF_HOUSES, 'why'], money: [] },
  feudBegun: { open: [...OF_HOUSES, 'why', 'again', ...OF_MARKETS], money: [] },
  allianceWorn: { open: [...OF_HOUSES, ...OF_MARKETS, 'over'], money: [] }, mayAlly: { open: [...OF_HOUSES, 'company'], money: [] },
  talksOver: { open: ['name', 'how', 'post'], money: [] },
  // Of public life everything is public but what is paid, which is for who is close to the company, or is paid.
  popularityChanged: { open: ['stars', 'way'], money: [] }, faceSigned: { open: ['name'], money: ['feeM'] }, faceCut: { open: ['name'], money: ['feeM'] }, faceOver: { open: ['name', 'how'], money: [] },
  publicTalk: { open: ['fact', 'name', 'company', 'beyond', 'who', 'def', 'face'], money: [] }, publicAnswer: { open: ['how', 'went'], money: [] }, publicPrize: { open: ['name'], money: [] },
  houseTieOver: { open: [...OF_HOUSES, 'tie', 'how'], money: [] },
  prestigeChanged: { open: [...OF_HOUSES, 'stars', 'way'], money: [] },
  playerYear: { open: ['year', 'net', 'tax', 'bought', 'sold', 'forced'], money: [] },
};


/** Why somebody left a post, as everybody comes to know: the rest is known to who is close to the company. */
const PUBLIC_REASONS: readonly unknown[] = ['retired', 'died'];

/**
 * Amounts are public for listed companies and known to shareholders; who held
 * shares of an acquired company still knows what they were paid.
 */
function maySeeMoney(w: World, obs: Id, n: News): boolean {
  const company = n.companyId === null ? undefined : w.companies[n.companyId];
  if (company !== undefined && (company.listed || hasPartOf(w, obs, company.id))) return true;
  // What a holding is paid by one of its companies, or names between its holders, is told to the player of what was theirs.
  if ((HOLDING_NEWS as readonly NewsKind[]).includes(n.kind) && n.concernsPlayer && obs === w.playerId) return true;
  return n.kind === 'acquired' && n.concernsPlayer && obs === w.playerId;
}

/**
 * Whether the observer may know why somebody left their post in the company: its
 * shareholders are told, and a listed company says it to everybody; so is the player,
 * of what was news of theirs when it happened. Anybody knows of a retirement or a death.
 */
function mayKnowWhy(w: World, obs: Id, n: News): boolean {
  if (PUBLIC_REASONS.includes(n.data.how)) return true;
  const company = n.companyId === null ? undefined : w.companies[n.companyId];
  if (company !== undefined && (company.listed || hasPartOf(w, obs, company.id))) return true;
  return n.concernsPlayer && obs === w.playerId;
}

/** Of the end of a company, what the player had in it: theirs to know. */
const OF_THE_PLAYER = ['mine', 'lost', 'paid', 'back', 'alone'];

function newsDetails(w: World, obs: Id, n: News, isPlayers: boolean): News['data'] {
  // A loaded game may hold a kind this version has never heard of.
  if (!Object.hasOwn(NEWS_KEYS, n.kind)) return {};
  const { open, money } = NEWS_KEYS[n.kind];
  const allowed = maySeeMoney(w, obs, n) ? [...open, ...money] : open;
  const details = Object.fromEntries(Object.entries(n.data).filter(([key]) => allowed.includes(key)));
  // Of a great family why and how are public, and are no reason why somebody left a post.
  if ([...HOUSE_NEWS, ...PUBLIC_NEWS].includes(n.kind as never)) return details;
  if ((HOLDING_NEWS as readonly NewsKind[]).includes(n.kind)) {
    // Its `how` is no reason why somebody left a post: it is what there is to tell.
    for (const key of ['fromId', 'toId', 'intoId', 'otherId']) if (Number(details[key] ?? 0) > 0) {
      const { name, kind } = holderOf(w, Number(details[key]));
      Object.assign(details, { [key.replace('Id', 'Name')]: name, ...(key === 'otherId' && { otherKind: kind }) });
    }
    return details;
  }
  if (!isPlayers && (n.kind === 'bankrupt' || n.kind === 'liquidated')) for (const key of OF_THE_PLAYER) delete details[key];
  // By what the player thought of the company when they asked.
  if (!isPlayers) for (const key of ['over', 'yours']) delete details[key];
  if (details.how !== undefined && !mayKnowWhy(w, obs, n)) {
    delete details.how;
    delete details.why;
  }
  return details;
}

/** Whether the observer hears of a setback: who was to choose, and who has shares or a post there today; the others only how it ended, on the market. */
function hearsOfSetback(w: World, obs: Id, n: News): boolean {
  if (n.concernsPlayer && obs === w.playerId) return true;
  const company = n.companyId === null ? undefined : w.companies[n.companyId];
  if (company !== undefined && (hasPartOf(w, obs, company.id) || holdsPost(w, obs, company.id))) return true;
  // One that was not the player's is in the log only if everybody was told.
  return n.kind === 'setbackSettled' && (!n.concernsPlayer || company?.listed === true);
}

/** Of the life of the player: told to them alone, and not on the page of a company, though it may be about one. */
const OF_LIFE: readonly NewsKind[] = ['lifeSettled', 'lifeClosed', 'loanEnded', 'tieChanged', 'approached', ...FAMILY_NEWS, ...ESTATE_NEWS, 'prestigeChanged', 'mayAlly', 'talksOver'];

/** Said to who did it, or to whom it happened: whoever comes after them is not told that it was they. */
const TO_ONE: readonly NewsKind[] = [
  'playerTrade', 'playerForcedSale', 'pendingCancelled', 'playerAllotment', 'playerDividend', 'playerYear', 'bidReceived', 'doubled', 'seatChanged', 'capitalNotNeeded', 'jobOffered', 'jobOfferClosed',
  'applicationAnswered', 'postLost', 'shortOfCash', 'purchaseEnded', 'courseEnded', 'traitGained', 'buyoutNamed', 'othersJoined', ...OF_LIFE,
];

/**
 * Whether an entry of the log is told to the observer at all, by where it stands in it. Not a change of course in a game
 * where the course changes nothing (one begun before courses): it would be news of nothing.
 */
function isTold(w: World, obs: Id): (n: News, i: number) => boolean {
  const course = courseCounts(w), own = ownFrom(w);
  return (n, i) => {
    if (i < own && n.concernsPlayer && TO_ONE.includes(n.kind)) return false;
    if (OF_LIFE.includes(n.kind)) return n.concernsPlayer && obs === w.playerId;
    if (n.kind === 'setbackOpened' || n.kind === 'setbackSettled') return hearsOfSetback(w, obs, n);
    return course || n.kind !== 'courseChanged';
  };
}

/** Whom a life card or a loan is about, as its words need them; null for nobody, and for who is not even remembered. */
export function lifePerson(w: World, id: Id): LifePerson | null {
  const person = whoIs(w, id);
  return person === null ? null : { id, firstName: person.firstName, lastName: person.lastName, sex: person.sex };
}

/**
 * Whoever has been there since the beginning. A holding that is younger than the company was given their shares by who founded it, and it is them that are named; one that was
 * there already has founded it itself. `since`: the day it is about, also for those through whom it goes.
 */
export function foundersOf(w: World, c: Company, since = c.foundedDay): HolderRef[] {
  const ids = holdersOf(w, c.id).filter(({ holderId }) => isFounder(w, c, holderId)).flatMap(({ holderId }) => {
    const holding = w.companies[holderId];
    return holding === undefined || holding.foundedDay <= since ? [holderId] : foundersOf(w, holding, since).map(({ id }) => id);
  });
  return [...new Set(ids)].map((id) => ({ id, ...holderOf(w, id) }));
}

/** Of what they think of the player what weighs most that way, of all that had happened by that day: as they see it now, for the log does not keep it. */
const reasonOf = (w: World, { who, way, why }: Lean, day: Day): LeanView['reason'] => (why !== 'opinion' ? undefined
  : reasonsToTell(w, who).find(({ value, day: since }) => (value > 0) === (way === 'helped') && (since === null || since <= day))?.kind);

/** Since when there has been between the two families what counted that day; null if it is over, or something else has come in its place. */
function tieSince(w: World, { who, way, towards }: Lean, day: Day): string | null {
  const [one, other] = [houseOf(w, w.companies[who]?.ceoId ?? who), towards === undefined ? playedHouse(w) : houseOf(w, towards)];
  const tie = one === null || other === null ? null : tieBetween(w, one, other);
  return tie !== null && tie.since <= day && (tie.kind === 'alliance') === (way === 'helped') ? isoFromDay(tie.since) : null;
}

/** With their names, and why; nobody the world no longer knows. `day`: when it was. */
export const leanViews = (w: World, leans: readonly Lean[], day = w.day): LeanView[] => leans.flatMap((lean): LeanView[] => {
  const { who, way, why, towards } = lean, person = whoIs(w, who), other = towards === undefined ? null : personName(w, towards);
  const name = person === null ? w.funds[who]?.name ?? w.companies[who]?.name : personName(w, who) ?? undefined;
  if (name === undefined || (towards !== undefined && other === null)) return [];
  const sinceIso = why === 'house' ? tieSince(w, lean, day) : null;
  const reason = person === null ? undefined : reasonOf(w, lean, day);
  return [{ who: { id: who, name, isPerson: person !== null, ...(person !== null && { sex: person.sex }) }, way, why, ...(reason !== undefined && { reason }), ...(sinceIso !== null && { sinceIso }), ...(towards !== undefined && { towards: { id: towards, name: other! } }) }];
});

/** Marks as the pages read them: of the character of the player as they are, of what somebody thinks of them with their name. */
export const markViews = (w: World, marks: readonly Mark[], day = w.day): MarkView[] =>
  marks.flatMap((mark): MarkView[] => (isOfPerson(mark) ? leanViews(w, [mark], day).map((view) => ({ ...view, what: mark.what })) : [mark]));

/** What an entry about the life of the player says it has changed (`changed`, lifeEvents.ts); nothing for one of an earlier version. */
function changesOf({ data: { changed } }: News): LifeChange[] {
  if (typeof changed !== 'string') return [];
  return changed.split(',').flatMap((one): LifeChange[] => {
    const [what, first, second] = one.split(':');
    if (what === 'full') return [{ what }];
    if (what === 'esteem' || what === 'fame' || what === 'close' || what === 'followers' || what === 'known' || what === 'belief') return [{ what, by: Number(first) }];
    if (what === 'learn') return [{ what, ability: first as Ability, by: Number(second) }];
    return what === 'trait' ? [{ what, trait: first! }] : [];
  });
}

/** Of what there is between that of the player and another great family, the other, if it is one still. */
function otherHouse(w: World, { kind, data: { houseId, withId } }: News): Pick<NewsView, 'otherHouse'> {
  const mine = playedHouse(w), all = [houseId, withId].map(Number);
  if (mine === null || withId === undefined || !(HOUSE_NEWS as readonly NewsKind[]).includes(kind) || !all.includes(mine)) return {};
  const other = all.find((id) => id !== mine);
  return other === undefined || w.houses[other] === undefined ? {} : { otherHouse: other };
}

/** Those whose words may give a reason of a company's: not of one with a real name. */
const WITH_REASONS: readonly NewsKind[] = [...PUBLIC_NEWS, 'lifeSettled', 'lifeClosed'];
/** One entry, as the observer reads it; whether they do is for `newsView`. `isOwn`: it is of the days of who is played now, and not of somebody before them. */
export function newsItem(w: World, obs: Id, n: News, isOwn = true): NewsView {
  const isPlayers = isOwn && obs === w.playerId;
  const id = n.companyId;
  const company = id === null ? undefined : (w.companies[id] ?? w.tombstones[id]);
  // About the player's own character, and what others think of them: nobody else reads of it.
  const marks = isPlayers ? markViews(w, readMarks(n), n.day) : [];
  const changed = isPlayers ? changesOf(n) : [];
  return {
    id: n.id,
    dateIso: isoFromDay(n.day),
    kind: n.kind,
    companyId: id,
    companyName: company?.name ?? null,
    ...(id !== null && isRealCompany(w, id) && WITH_REASONS.includes(n.kind) && { isReal: true as const }),
    personId: n.personId !== null && whoIs(w, n.personId) !== null ? n.personId : null,
    personName: n.personId === null ? null : personName(w, n.personId),
    founders: n.kind === 'founded' && id !== null && w.companies[id] !== undefined
      ? foundersOf(w, w.companies[id])
      : [],
    acquirer: n.kind === 'acquired' ? acquirerOf(w, n.data.acquirerId) : null,
    data: newsDetails(w, obs, n, isPlayers), ...otherHouse(w, n),
    ...((OF_LIFE.includes(n.kind) || (HOUSE_NEWS as readonly NewsKind[]).includes(n.kind)) && { about: n.personId === null ? null : lifePerson(w, n.personId) }),
    ...(typeof n.data.met === 'string' && n.data.met !== '' && { met: { id: whoIs(w, Number(n.data.metId)) === null ? null : Number(n.data.metId), name: n.data.met } }),
    ...(changed.length > 0 && { changed }),
    concernsPlayer: n.concernsPlayer && isOwn,
    ...(marks.length > 0 && { marks }),
  };
}

/**
 * What was said of the player, the card of their life that asked for an answer, and the answer: of one day it is one thing, told once, by the last of them. Those that say no more than another there is among the kinds asked for are left
 * out; and by the answer, what was said, if it was on the same day.
 */
function saidOnce(w: World, obs: Id, kinds: readonly NewsKind[]): { left: ReadonlySet<Id>; talks: ReadonlyMap<Id, News> } {
  const left = new Set<Id>(), talks = new Map<Id, News>();
  if (obs !== w.playerId || (kinds.length > 0 && !kinds.includes('publicAnswer'))) return { left, talks };
  for (let i = w.news.length - 1; i >= 0; i--) {
    const { id, kind, day, personId } = w.news[i]!;
    if (kind !== 'publicAnswer' || personId !== obs) continue;
    for (let j = i - 1; j >= 0 && w.news[j]!.day === day; j--) {
      const one = w.news[j]!;
      if (one.kind === 'publicTalk' && one.personId === obs && one.data.face !== 1) talks.set(id, one);
      else if (one.kind !== 'lifeSettled' || !one.concernsPlayer || w.pack.lifeEvents.find((def) => def.id === one.data.def)?.facts === undefined) continue;
      left.add(one.id);
    }
  }
  return { left, talks };
}

/** Newest first; of the given kinds only, or of all if there are none. */
export function newsView(
  w: World,
  obs: Id,
  offset: number,
  limit: number,
  onlyMine: boolean,
  kinds: NewsKind[] = [],
): { total: number; rows: NewsView[] } {
  const told = isTold(w, obs), own = ownFrom(w), { left, talks } = saidOnce(w, obs, kinds);
  const found = w.news
    .flatMap((n, i) => (!left.has(n.id) && (!onlyMine || (n.concernsPlayer && i >= own)) && (!kinds.length || kinds.includes(n.kind)) && told(n, i) ? [{ n, i }] : []))
    .reverse();
  // Who asks for the great families alone reads also what the log has let go of them since: older than all the rest, but for what is of the player.
  const isOfHouses = kinds.length > 0 && kinds.every((kind) => (HOUSE_NEWS as readonly NewsKind[]).includes(kind)), since = w.dynasty?.heads.at(-1)?.from ?? 0;
  const old = !isOfHouses ? [] : w.houseNews.filter(({ kind, day, concernsPlayer }) => kinds.includes(kind) && (!onlyMine || (concernsPlayer && day >= since)) && (!OF_LIFE.includes(kind) || (concernsPlayer && day >= since && obs === w.playerId)))
    .map((n) => ({ n, isOwn: n.day >= since }));
  let all = found.map(({ n, i }) => ({ n, isOwn: i >= own }));
  if (old.length > 0) all = [...all, ...old.reverse()].sort((a, b) => b.n.day - a.n.day);
  const from = Math.max(0, offset);
  const page = all.slice(from, from + Math.max(0, limit));
  return { total: all.length, rows: page.map(({ n, isOwn }) => ({ ...newsItem(w, obs, n, isOwn), ...(talks.has(n.id) && { talk: { ...talks.get(n.id)!.data } }) })) };
}

export function companyNews(w: World, obs: Id, companyId: Id): NewsView[] {
  const found: NewsView[] = [];
  const told = isTold(w, obs), own = ownFrom(w);
  for (let i = w.news.length - 1; i >= 0 && found.length < COMPANY_NEWS; i--) {
    const n = w.news[i]!;
    // Also what a holding has bought and sold: it is of the company that changed hands, and of the holding too.
    if ((n.companyId === companyId || n.data.viaId === companyId) && !OF_LIFE.includes(n.kind) && told(n, i)) found.push(newsItem(w, obs, n, i >= own));
  }
  return found;
}
