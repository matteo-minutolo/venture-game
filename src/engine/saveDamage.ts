/**
 * What a save may hold that would show only while playing, or not at all: numbers that are not, words
 * nobody knows, lists that are none. `checkInvariants` then judges a world of the right shape.
 */
import { MOST_NOTES, MOST_WEIGHT } from './bonds';
import { ymd } from './calendar';
import { MAX_PLAYER_POSTS } from './careers';
import { EFFECT_BOUNDS } from './datapack';
import type { AbilityParams } from './datapack';
import { mostAsked } from './founded';
import { THRESHOLDS } from './governance';
import { identityProblems } from './identities';
import { REST_DAYS } from './jobs';
import { MOST_OF_PLAYER, PARTS } from './deeds';
import { WHOLE } from './legacy';
import { MOST_HEIRS } from './will';
import { HOLDING_FROM, HOLDING_TO, isHoldingId } from './holdingIds';
import { GREAT_FROM, GREAT_TO, isFamilyKinId, KIN_FROM, KIN_TO } from './kinIds';
import { TRAIT_WHATS } from './marks';
import { MOST_DEALS } from './ownDeals';
import { EXEC_AREAS } from './pay';
import { ABILITIES, ALLIANCE_REASONS, CONDITIONS, DEED_KINDS, FAMILY_KINDS, FEUD_REASONS, HEAD_WHYS, HOLDING_SECTOR, HOUSE_NEWS, MILESTONES, NOTE_KINDS, PRESENCES, PROFILE_CARES, PUBLIC_FACTS, SCHOOL_LEVELS, SCHOOLS, TIES } from './types';
import type { Cents, DeedKind, House, HouseTie, LeaveHow, MilestoneKind, Motion, PublicLife, News, RefusalWhy, RoleKind, RoundOver, VoidWhy, World, PublicFact } from './types';

export const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

const isFiniteField = (record: unknown, field: string) =>
  isRecord(record) && Number.isFinite(record[field]);

const AREAS = ['finance', 'operations', 'commercial', 'product'];
const SEAT_KINDS = ['stake', 'investor', 'independent'];

/** The same for who works in a company and who sits on its board, which the checks of the posts walk through. */
function teamDamage(
  what: string,
  company: Record<string, unknown>,
  problems: string[],
  numbers: (what: string, record: unknown, fields: string[]) => void,
): void {
  numbers(what, company, ['ceoSinceDay', 'ceoPayM', 'courseSinceDay']);
  if (company.ceoAsked !== undefined) numbers(what, company, ['ceoAsked']);
  const { execs, board, grants } = company;
  if (!Array.isArray(grants)) problems.push(`${what}.grants: not a list`);
  else grants.forEach((grant: unknown, i) => {
    const isOfSomebody = (grant as { to?: unknown } | null)?.to !== undefined;
    numbers(`${what}.grants.${i}`, grant, isOfSomebody ? ['day', 'shares', 'to'] : ['day', 'shares']);
  });
  if (!isRecord(execs)) problems.push(`${what}.execs: not a record`);
  else {
    for (const area of AREAS) {
      const exec = execs[area];
      if (exec === null) continue;
      if (!isRecord(exec)) problems.push(`${what}.execs.${area}: neither empty nor held`);
      else {
        numbers(`${what}.execs.${area}`, exec, ['personId', 'sinceDay', 'salaryM']);
        if (exec.chosen !== undefined && exec.chosen !== true) problems.push(`${what}.execs.${area}.chosen: not true`);
        if (exec.sought !== undefined && exec.sought !== true) problems.push(`${what}.execs.${area}.sought: not true`);
      }
    }
  }
  if (board === null) return;
  if (!isRecord(board)) {
    problems.push(`${what}.board: neither null nor a board`);
    return;
  }
  numbers(`${what}.board`, board, ['size']);
  if (board.chairId !== null && !Number.isFinite(board.chairId)) problems.push(`${what}.board.chairId: neither null nor a person`);
  if (board.chairSinceDay !== null && !Number.isSafeInteger(board.chairSinceDay)) problems.push(`${what}.board.chairSinceDay: neither null nor a day`);
  const lists = { seats: ['personId', 'sinceDay'], investorRights: ['holderId', 'roundId', 'shares', 'sinceDay'] };
  for (const [list, fields] of Object.entries(lists)) {
    const entries = board[list];
    if (!Array.isArray(entries)) problems.push(`${what}.board.${list}: not a list`);
    else entries.forEach((entry: unknown, i) => numbers(`${what}.board.${list}.${i}`, entry, fields));
  }
  if (!Array.isArray(board.seats)) return;
  board.seats.forEach((seat: unknown, i) => {
    if (!isRecord(seat)) return;
    if (!SEAT_KINDS.includes(seat.kind as string)) problems.push(`${what}.board.seats.${i}.kind: no such kind of seat`);
    if (seat.holderId !== null && !Number.isFinite(seat.holderId)) {
      problems.push(`${what}.board.seats.${i}.holderId: neither null nor a holder`);
    }
  });
}

/** What is coming for the customers of a company, if anything is: the month of the company reads it all. */
function challengeDamage(
  what: string, challenge: unknown, problems: string[], numbers: (what: string, record: unknown, fields: string[]) => void,
): void {
  numbers(what, challenge, ['sinceDay', 'fallsOn', 'endsOn', 'keep', 'answer']);
  if (!isRecord(challenge)) return;
  if (typeof challenge.fallen !== 'boolean') problems.push(`${what}.fallen: neither true nor false`);
  if (challenge.seen !== undefined) numbers(what, challenge, ['seen']);
  for (const field of ['keep', 'answer', 'seen']) {
    const part = challenge[field];
    if (typeof part === 'number' && (part < 0 || part > 1)) problems.push(`${what}.${field}: not a part of 1`);
  }
  const { effort } = challenge;
  if (effort !== undefined && effort !== 1 && effort !== 2) problems.push(`${what}.effort: not one of the two there are`);
}

type Numbers = (what: string, record: unknown, fields: string[]) => void;

/** A month to begin, and the longest that anything lasts. */
const MOST_EFFECT_DAYS = 31 * (EFFECT_BOUNDS.months + 1);

/** What setbacks have left behind in a company: the month reads it all. */
function effectsDamage(what: string, effects: unknown, today: number, problems: string[], numbers: Numbers): void {
  if (!Array.isArray(effects)) {
    problems.push(`${what}: not a list of something`);
    return;
  }
  effects.forEach((effect: unknown, i) => {
    numbers(`${what}.${i}`, effect, ['from', 'until']);
    if (!isRecord(effect)) return;
    for (const field of ['growthM', 'costs'] as const) {
      if (effect[field] === undefined) continue;
      numbers(`${what}.${i}`, effect, [field]);
      const [least, most] = EFFECT_BOUNDS[field];
      const figure = effect[field] as number;
      if (figure < least || figure > most) problems.push(`${what}.${i}.${field}: ${figure} is more than anything that happens does`);
    }
    if (effect.saidOf !== undefined) numbers(`${what}.${i}`, effect, ['saidOf']);
    // From the month after the choice, for a year at most; and forgotten in the month it ends.
    for (const field of ['from', 'until']) {
      const day = effect[field] as number;
      if (Math.abs(day - today) > MOST_EFFECT_DAYS) problems.push(`${what}.${i}.${field}: ${day} is too far from day ${today}`);
    }
  });
}

const LEFT_HOW: readonly LeaveHow[] = ['dismissed', 'laidOff', 'resigned', 'poached', 'retired', 'died'];
const REFUSALS: readonly (RefusalWhy | 'withdrawn')[] = ['betterCandidate', 'notHiring', 'withdrawn'];
/** Days for which an application may wait and then be remembered: a year for each. */
const MOST_APPLICATION_DAYS = 2 * REST_DAYS;

/** The most that any post pays a month at the figures of the pack: that of whoever has five stars. */
function mostPay({ pack: { params: { team: { ceoPayM, execSalaryM, salaryPerStar } } } }: World): number {
  return Math.max(...Object.values(ceoPayM), ...Object.values(execSalaryM)) * (1 + 5 * salaryPerStar);
}

/** Which post an offer or an application is about: an area for an executive, and for nobody else. */
function postRefDamage(what: string, post: Record<string, unknown>, problems: string[], numbers: Numbers): void {
  numbers(what, post, ['companyId']);
  if (!POSTS.includes(post.kind as RoleKind)) problems.push(`${what}.kind: not a post`);
  if (post.kind === 'cLevel' ? !AREAS.includes(post.area as string) : post.area !== null) problems.push(`${what}.area: not that of the post`);
}

/** The entries of a record kept by id, each with its own; what is not one is reported and left out. */
function entriesById(what: string, record: unknown, problems: string[]): [string, Record<string, unknown>][] {
  if (!isRecord(record)) {
    problems.push(`${what}: not a record`);
    return [];
  }
  return Object.entries(record).flatMap(([key, entry]) => {
    if (isRecord(entry) && entry.id === Number(key)) return [[`${what}.${key}`, entry]];
    problems.push(`${what}.${key}: not an entry with that id`);
    return [];
  });
}

/** What waits for the player, or was decided by them, about their work: read each day, and by the pages of their career. */
function workDamage(w: World, problems: string[], numbers: Numbers): void {
  const taken = [w.setbacks, w.player?.jobOffers, w.player?.applications].flatMap((record) => Object.keys(record ?? {}).map(Number));
  if (w.nextWorkId <= Math.max(0, ...taken)) problems.push(`the next work id is ${w.nextWorkId}, and one is taken from there on`);
  for (const [what, setback] of entriesById('setbacks', w.setbacks, problems)) {
    numbers(what, setback, ['companyId', 'openedDay', 'deadlineDay']);
    if ((setback.deadlineDay as number) - (setback.openedDay as number) > w.pack.params.setbacks.days) problems.push(`${what}.deadlineDay: later than it could be`);
    if (!w.pack.setbacks.some(({ id }) => id === setback.def)) problems.push(`${what}.def: no such setback`);
  }
  if (w.player === null) return;
  const { offerDays } = w.pack.params.jobs;
  const within = (what: string, record: Record<string, unknown>, field: string, least: number, most: number) => {
    const n = record[field] as number;
    if (!Number.isSafeInteger(n) || n < least || n > most) problems.push(`${what}.${field}: ${String(n)} is not a whole number from ${least} to ${most}`);
  };
  for (const [what, offer] of entriesById('player.jobOffers', w.player.jobOffers, problems)) {
    postRefDamage(what, offer, problems, numbers);
    numbers(what, offer, ['sharesPart']);
    within(what, offer, 'payM', 0, mostPay(w));
    within(what, offer, 'openedDay', w.day - offerDays, w.day);
    within(what, offer, 'expiresDay', w.day, w.day + offerDays);
    // After the issue: the whole of it would be an issue without end.
    if (!isPart(offer.sharesPart) || offer.sharesPart === 1) problems.push(`${what}.sharesPart: not a part of 1`);
    if (offer.why !== 'vacant' && !LEFT_HOW.includes(offer.why as LeaveHow)) problems.push(`${what}.why: not a reason`);
  }
  for (const [what, application] of entriesById('player.applications', w.player.applications, problems)) {
    postRefDamage(what, application, problems, numbers);
    within(what, application, 'sinceDay', w.day - MOST_APPLICATION_DAYS, w.day);
    within(what, application, 'answersDay', w.day - MOST_APPLICATION_DAYS, w.day + MOST_APPLICATION_DAYS);
    const { refused } = application;
    if (refused === undefined) continue;
    if (isRecord(refused)) within(`${what}.refused`, refused, 'day', w.day - REST_DAYS, w.day);
    else problems.push(`${what}.refused: not a record`);
    if (isRecord(refused) && !REFUSALS.includes(refused.why as RefusalWhy | 'withdrawn')) problems.push(`${what}.refused.why: not a reason`);
  }
  if (!isRecord(w.player.delegated)) problems.push('player.delegated: not a record');
  for (const [key, left] of Object.entries<unknown>(w.player.delegated ?? {})) {
    for (const what of ['hiring', 'funding']) {
      if (!isRecord(left) || typeof left[what] !== 'boolean') problems.push(`player.delegated.${key}.${what}: neither true nor false`);
    }
  }
}

/** A whole number that is not below nothing: of shares, or of cents. */
const isAmount = (x: unknown) => Number.isSafeInteger(x) && (x as number) >= 0;

/**
 * The companies the player has founded, and who has bought into them this year. Not the logos: one that is not
 * of the right shape is no reason to refuse a game, and is dropped on opening it (see `deserialize`).
 */
function foundingDamage(w: World, problems: string[]): void {
  if (w.player === null) return;
  const { worked }: { worked?: unknown } = w.player;
  const isStretch = (x: unknown) => Array.isArray(x) && x.length === 2 && x.every((day) => Number.isSafeInteger(day)) && x[0] <= x[1] && x[1] <= w.day;
  if (worked !== undefined && !(Array.isArray(worked) && worked.every(isStretch))) problems.push('player.worked: not stretches of days up to today');
  const { founded, earlyBuyers, inRed }: { founded?: unknown; earlyBuyers?: unknown; inRed?: unknown } = w.player;
  if (inRed !== undefined && !(Array.isArray(inRed) && inRed.every((id) => Number.isSafeInteger(id)))) problems.push('player.inRed: not a list of companies');
  if (founded !== undefined) {
    for (const [what, { day, sectorId, pool, lead, grown, roundPrice, payers, toldOfCash, lean, cost, ...money }] of entriesById('player.founded', founded, problems)) {
      if (!isPastDay(day, w.day)) problems.push(`${what}.day: not a day up to today`);
      if (!w.pack.sectors.some(({ id }) => id === sectorId)) problems.push(`${what}.sectorId: no such sector`);
      if (pool !== undefined && !isAmount(pool)) problems.push(`${what}.pool: not a number of shares`);
      if (lean !== undefined && lean !== true) problems.push(`${what}.lean: not true`);
      if (toldOfCash !== undefined && toldOfCash !== true) problems.push(`${what}.toldOfCash: not true`);
      if (payers !== undefined && !isRecord(payers)) problems.push(`${what}.payers: not a record`);
      for (const [holderId, had] of Object.entries(isRecord(payers) ? payers : {})) {
        if (!isRecord(had) || !isAmount(had.shares) || had.shares === 0 || !isAmount(had.paid)) problems.push(`${what}.payers.${holderId}: not shares and what they cost`);
      }
      if (roundPrice !== undefined && !isAmount(roundPrice)) problems.push(`${what}.roundPrice: not a sum of money`);
      if (cost !== undefined && !isAmount(cost)) problems.push(`${what}.cost: not a sum of money`);
      if (grown !== undefined && grown !== true) problems.push(`${what}.grown: not true`);
      for (const field of ['paidIn', 'own', 'taken', 'worked']) if (!isAmount(money[field])) problems.push(`${what}.${field}: not a sum of money`);
      if (lead === undefined) continue;
      const { personId, payM, sharesDue } = isRecord(lead) ? lead : {};
      if (!Number.isSafeInteger(personId)) problems.push(`${what}.lead.personId: not a person`);
      if (!isAmount(payM) || (payM as number) > mostAsked(w)) problems.push(`${what}.lead.payM: not what anybody asks`);
      if (sharesDue !== undefined && !isAmount(sharesDue)) problems.push(`${what}.lead.sharesDue: not a number of shares`);
    }
  }
  if (earlyBuyers === undefined) return;
  const { year, ids } = isRecord(earlyBuyers) ? earlyBuyers : {};
  if (!Number.isSafeInteger(year) || (year as number) > ymd(w.day).y) problems.push('player.earlyBuyers.year: not a year up to this one');
  // Each takes one of those still to come off the year. They may be no more, but there have been.
  const isHolder = (id: unknown) => Number.isSafeInteger(id) && (id as number) > 0 && ((id as number) < w.nextId || isFamilyKinId(id as number));
  if (!Array.isArray(ids) || !ids.every(isHolder) || new Set(ids).size < ids.length) problems.push('player.earlyBuyers.ids: not a list of holders');
}

const ROUND_OVERS: readonly RoundOver[] = ['amount', 'price', 'both'];

/** Whether a round offers a seat on the board, and who asks for it. */
function roundDamage(what: string, round: Record<string, unknown>, problems: string[]): void {
  const { seatOffered, seatRequests, askedBelow, over, unheard } = round;
  if (unheard !== undefined && unheard !== true) problems.push(`${what}.unheard: neither true nor absent`);
  if (over !== undefined && !ROUND_OVERS.includes(over as RoundOver)) problems.push(`${what}.over: not what a round may ask too much of`);
  if (askedBelow !== undefined && !Number.isSafeInteger(askedBelow)) problems.push(`${what}.askedBelow: not a person`);
  if (typeof seatOffered !== 'boolean') problems.push(`${what}.seatOffered: neither true nor false`);
  if (!Array.isArray(seatRequests)) problems.push(`${what}.seatRequests: not a list`);
  else {
    seatRequests.forEach((holderId: unknown, i) => {
      if (!Number.isFinite(holderId)) problems.push(`${what}.seatRequests.${i}: not a holder`);
    });
  }
}

const POSTS: readonly RoleKind[] = ['director', 'chair', 'cLevel', 'ceo'];

/** Whether it is a day that has come: long ago too, for who was at work before the game began. */
const isPastDay = (x: unknown, today: number) => Number.isSafeInteger(x) && (x as number) <= today;

/** The posts of a career, which the page of a person reads one by one. */
function postsDamage(
  what: string, posts: unknown, today: number, problems: string[], numbers: (what: string, record: unknown, fields: string[]) => void,
): void {
  if (!Array.isArray(posts)) {
    problems.push(`${what}: not a list`);
    return;
  }
  posts.forEach((post: unknown, i) => {
    numbers(`${what}.${i}`, post, ['companyId', 'from', 'to']);
    if (!isRecord(post)) return;
    if (!Number.isSafeInteger(post.companyId)) problems.push(`${what}.${i}.companyId: not a company`);
    for (const field of ['from', 'to']) if (!isPastDay(post[field], today)) problems.push(`${what}.${i}.${field}: not a day up to today`);
    if ((post.from as number) > (post.to as number)) problems.push(`${what}.${i}: ends before it begins`);
    if (typeof post.major !== 'boolean') problems.push(`${what}.${i}.major: neither true nor false`);
    if (typeof post.companyName !== 'string') problems.push(`${what}.${i}.companyName: not a name`);
    if (!POSTS.includes(post.kind as RoleKind)) problems.push(`${what}.${i}.kind: not a post`);
    if (post.area !== null && !AREAS.includes(post.area as string)) problems.push(`${what}.${i}.area: neither null nor an area`);
    if (post.card !== undefined) numbers(`${what}.${i}.card`, post.card, ['id', 'until']);
    if (post.chairSince !== undefined && !isPastDay(post.chairSince, today)) problems.push(`${what}.${i}.chairSince: not a day up to today`);
  });
}

const MOTION_STATES: readonly Motion['status'][] = ['open', 'passed', 'rejected', 'void'];
const VOID_REASONS: readonly VoidWhy[] = ['companyEnded', 'ceoChanged', 'candidateGone', 'boardEmpty', 'notNeeded', 'raising', 'cashChanged', 'termsChanged', 'priceChanged', 'notInTime', 'partGone'];

/** That somebody was inclined towards the player, or against them; or, for their families, towards somebody else. */
const isLean = (lean: unknown): boolean => isRecord(lean) && Number.isSafeInteger(lean.who) && (lean.towards === undefined || (Number.isSafeInteger(lean.towards) && lean.why === 'house'))
  && ((lean.way === 'helped' && (lean.why === 'opinion' || lean.why === 'awe' || lean.why === 'house')) || (lean.way === 'hurt' && (lean.why === 'opinion' || lean.why === 'house')));

/** Which body votes a motion, from when, and what a Chair and the directors may have done to it. */
function motionDamage(
  what: string,
  motion: Record<string, unknown>,
  problems: string[],
  numbers: (what: string, record: unknown, fields: string[]) => void,
  mostPayM: Cents,
): void {
  const { body, deferredOnce, backers, votes, status, kind, payload, voidWhy, asked, playerKnows, playerSaw, swayed, leans, waitsSince } = motion;
  if (waitsSince !== undefined && !Number.isSafeInteger(waitsSince)) problems.push(`${what}.waitsSince: not a day`);
  if (leans !== undefined && !(Array.isArray(leans) && leans.length > 0 && leans.every(isLean))) problems.push(`${what}.leans: not who was inclined, and which way`);
  if (swayed !== undefined && !(isRecord(swayed) && Object.values(swayed).every((n) => Number.isSafeInteger(n)))) problems.push(`${what}.swayed: not votes by trait`);
  if (playerKnows !== undefined && playerKnows !== true) problems.push(`${what}.playerKnows: not true`);
  if (playerSaw !== undefined && playerSaw !== true) problems.push(`${what}.playerSaw: not true`);
  if (asked !== undefined) {
    if (!isRecord(asked)) problems.push(`${what}.asked: not a record`);
    else numbers(`${what}.asked`, asked, Object.keys(asked).length === 1 ? ['day'] : ['day', 'course']);
  }
  if (body !== 'assembly' && body !== 'board') problems.push(`${what}.body: neither the assembly nor the board`);
  if (typeof kind !== 'string' || !Object.hasOwn(THRESHOLDS, kind)) problems.push(`${what}.kind: not a kind of motion`);
  if (!MOTION_STATES.includes(status as Motion['status'])) problems.push(`${what}.status: not a state of a motion`);
  if (!isRecord(votes)) problems.push(`${what}.votes: not a record`);
  else {
    for (const [voter, vote] of Object.entries(votes)) {
      if (vote !== 'yes' && vote !== 'no') problems.push(`${what}.votes.${voter}: neither yes nor no`);
    }
  }
  if (!isRecord(payload)) problems.push(`${what}.payload: not a record`);
  else {
    numbers(`${what}.payload`, payload, Object.keys(payload));
    // What who is to lead the company has asked: it is paid, and given, as it stands.
    const { payM, sharesPermille } = kind === 'replaceCeo' ? payload : {};
    if (payM !== undefined && (!isAmount(payM) || (payM as number) > mostPayM)) problems.push(`${what}.payload.payM: not what anybody asks`);
    if (sharesPermille !== undefined && (!isAmount(sharesPermille) || (sharesPermille as number) > 1000)) problems.push(`${what}.payload.sharesPermille: not a part of a company`);
  }
  if (voidWhy !== undefined && !VOID_REASONS.includes(voidWhy as VoidWhy)) problems.push(`${what}.voidWhy: not a reason`);
  numbers(what, motion, ['votingFromDay', 'deadlineDay', 'order']);
  if (typeof deferredOnce !== 'boolean') problems.push(`${what}.deferredOnce: neither true nor false`);
  if (!Array.isArray(backers)) problems.push(`${what}.backers: not a list`);
  else {
    backers.forEach((personId: unknown, i) => {
      if (!Number.isFinite(personId)) problems.push(`${what}.backers.${i}: not a person`);
    });
  }
}

const isPart = (x: unknown) => typeof x === 'number' && x >= 0 && x <= 1;

/** Whether it is a list of that many numbers from 0 to 1. */
const areParts = (x: unknown, howMany: number): x is number[] => Array.isArray(x) && x.length === howMany && x.every(isPart);

/**
 * What somebody was born with. It is a part of 1 for nearly everybody, and a little less than nothing or more than all for one in seven hundred: what they can do is a part of 1 only once studies and
 * traits are added (`bornWith`), and that is written of whoever comes to be played, or is played no more, as it is.
 */
const areGifts = (x: unknown): boolean => Array.isArray(x) && x.length === ABILITIES.length && x.every((gift) => typeof gift === 'number' && gift >= -1 && gift <= 2);

/** The abilities of a person, however they are kept, and their schooling: only what is there. */
function abilityDamage(what: string, person: Record<string, unknown>, { success }: AbilityParams, problems: string[]): void {
  const { abilities, flat, raises, schooling } = person;
  const n = ABILITIES.length;
  if (flat !== undefined && !isPart(flat)) problems.push(`${what}.flat: not a part of 1`);
  if (abilities !== undefined) {
    if (!areParts(abilities, 2 * n)) problems.push(`${what}.abilities: not ${2 * n} parts of 1`);
    else if (abilities.slice(0, n).some((now, i) => now > abilities[n + i]!)) problems.push(`${what}.abilities: more than they may become`);
    // As they are always written, or the next step of a year would round them.
    else if (abilities.some((x) => Math.round(x * 10_000) / 10_000 !== x)) problems.push(`${what}.abilities: finer than a ten-thousandth`);
  }
  if (raises !== undefined) {
    const { n: times, day } = isRecord(raises) ? raises : {};
    if (!Number.isSafeInteger(times) || (times as number) < 1 || (times as number) > success.most) problems.push(`${what}.raises.n: not a number of raises`);
    if (!Number.isSafeInteger(day)) problems.push(`${what}.raises.day: not a day`);
  }
  if (schooling !== undefined) {
    const { level, field } = isRecord(schooling) ? schooling : {};
    if (!(SCHOOL_LEVELS as readonly unknown[]).includes(level)) problems.push(`${what}.schooling.level: no such level`);
    if (!(ABILITIES as readonly unknown[]).includes(field)) problems.push(`${what}.schooling.field: no such field`);
  }
}

/** The longest that any month is. */
const MONTH_DAYS = 31;

/** What makes a person themself, for the few who have it written down. Not the look: see `deserialize`. */
function characterDamage(what: string, person: Record<string, unknown>, w: World, problems: string[]): void {
  const { traits, kin, origin, study, studied } = person;
  const { creation, traits: { gainsMost } } = w.pack.params;
  if (traits !== undefined) {
    const defs = Array.isArray(traits) ? traits.map((id: unknown) => w.pack.traits.find((def) => def.id === id)) : [];
    if (!Array.isArray(traits)) problems.push(`${what}.traits: not a list`);
    else if (traits.length > creation.traits[1] + gainsMost) problems.push(`${what}.traits: more than anybody has`);
    if (defs.includes(undefined)) problems.push(`${what}.traits: no such trait`);
    if (new Set(defs).size < defs.length) problems.push(`${what}.traits: one is there twice`);
    if (defs.some((def) => def?.opposite && defs.some((other) => other?.id === def.opposite))) problems.push(`${what}.traits: opposites`);
  }
  if (kin !== undefined) {
    if (isRecord(kin) && kin.from !== undefined && (!Number.isSafeInteger(kin.from) || kin.from === person.id)) problems.push(`${what}.kin.from: not somebody else`);
    for (const [list, most] of [['parents', 2], ['partners', Infinity], ['children', Infinity]] as const) {
      const ids = isRecord(kin) ? kin[list] : undefined;
      const areOthers = Array.isArray(ids) && ids.length <= most && new Set(ids).size === ids.length
        && ids.every((id) => Number.isSafeInteger(id) && id !== person.id);
      if (!areOthers) problems.push(`${what}.kin.${list}: not a list of others`);
    }
    const { former, partners } = isRecord(kin) ? kin : {};
    if (former !== undefined && !(Array.isArray(former) && former.length > 0 && Array.isArray(partners) && former.every((id) => partners.includes(id)))) problems.push(`${what}.kin.former: not some of the partners`);
  }
  if (origin !== undefined) {
    const { family, trade, place, points } = isRecord(origin) ? origin : {};
    if (!(FAMILY_KINDS as readonly unknown[]).includes(family)) problems.push(`${what}.origin.family: no such family`);
    if (trade !== null && !(ABILITIES as readonly unknown[]).includes(trade)) problems.push(`${what}.origin.trade: neither null nor an ability`);
    if (!Number.isSafeInteger(place) || creation.places[place as number] === undefined) problems.push(`${what}.origin.place: no such place`);
    if (!Number.isFinite(points)) problems.push(`${what}.origin.points: not a number`);
  }
  const courseDamage = courseDamageIn(w, problems);
  if (study !== undefined) {
    const one = isRecord(study) ? study : {};
    const days = courseDamage(`${what}.study`, one);
    if (!isPastDay(one.from, w.day)) problems.push(`${what}.study.from: not a day up to today`);
    // One that should have ended by now is no damage: a game that is over goes no further, and has to open all the same.
    if (!Number.isSafeInteger(one.until) || (one.until as number) < (one.from as number) || (one.until as number) > (one.from as number) + days) {
      problems.push(`${what}.study.until: not a day as far from the first as the course lasts`);
    }
  }
  studiedDamage(what, studied, w, problems);
}

/** Of a course, and what it is about: returns how long it lasts. */
const courseDamageIn = (w: World, problems: string[]) => (where: string, one: Record<string, unknown>): number => {
  const course = w.pack.params.study.courses.find(({ id }) => id === one.courseId);
  if (course === undefined) problems.push(`${where}.courseId: no such course`);
  const about = course?.teaches === 'sector' ? [null, 'a sector'] : ['an ability', null];
  if ((one.ability === null) !== (about[0] === null) || (one.sectorId === null) !== (about[1] === null)) problems.push(`${where}: of neither one ability nor one sector, as the course asks`);
  if (one.ability !== null && !(ABILITIES as readonly unknown[]).includes(one.ability)) problems.push(`${where}.ability: no such ability`);
  if (one.sectorId !== null && !w.pack.sectors.some(({ id }) => id === one.sectorId)) problems.push(`${where}.sectorId: no such sector`);
  return (course?.months ?? 0) * MONTH_DAYS;
};

/** The courses that somebody has finished, living or dead. */
function studiedDamage(what: string, studied: unknown, w: World, problems: string[]): void {
  if (studied === undefined) return;
  const { courses, parts } = w.pack.params.study;
  const courseDamage = courseDamageIn(w, problems);
  if (!Array.isArray(studied)) {
    problems.push(`${what}.studied: not a list`);
    return;
  }
  // The same course about the same thing only as many times as it teaches something.
  if (studied.length > parts.length * courses.length * Math.max(ABILITIES.length, w.pack.sectors.length)) problems.push(`${what}.studied: more than there is to learn`);
  studied.forEach((done: unknown, i) => {
    const one = isRecord(done) ? done : {};
    courseDamage(`${what}.studied.${i}`, one);
    if (!isPastDay(one.day, w.day)) problems.push(`${what}.studied.${i}.day: not a day up to today`);
  });
}

/** Of a wedding, of who is brought up, of an illness, and of a post that came too early; who the others are is for `checkFamily`. */
function kinDamage(what: string, person: Record<string, unknown>, w: World, problems: string[]): void {
  const { gifts, adopted, wed, upbringing, ills, placed } = person;
  const { health } = w.pack.params;
  if (gifts !== undefined && !areGifts(gifts)) problems.push(`${what}.gifts: not ${ABILITIES.length} gifts`);
  if (adopted !== undefined && adopted !== true) problems.push(`${what}.adopted: not true`);
  if (wed !== undefined) {
    const { to, day, ownWorth, warmth, lately, coldSince } = isRecord(wed) ? wed : {};
    if (!Number.isSafeInteger(to) || to === person.id) problems.push(`${what}.wed.to: not somebody else`);
    if (!isPastDay(day, w.day)) problems.push(`${what}.wed.day: not a day up to today`);
    if (ownWorth !== undefined && !Number.isSafeInteger(ownWorth)) problems.push(`${what}.wed.ownWorth: not a sum of money`);
    if (warmth !== undefined && !isWarmth(warmth)) problems.push(`${what}.wed.warmth: not from 0 to 100`);
    if (lately !== undefined && !areLately(lately, w)) problems.push(`${what}.wed.lately: not the days of a month`);
    if (coldSince !== undefined && !isPastDay(coldSince, w.day)) problems.push(`${what}.wed.coldSince: not a day up to today`);
  }
  if (upbringing !== undefined) upbringingDamage(`${what}.upbringing`, upbringing, w, problems);
  if (ills !== undefined) {
    const all = Array.isArray(ills) ? ills as unknown[] : [];
    if (all.length === 0) problems.push(`${what}.ills: not a list of something`);
    all.forEach((ill, i) => {
      const { id, since, until, care, chosen, cared } = isRecord(ill) ? ill : {};
      if (cared !== undefined && !(id === 'serious' && Array.isArray(cared) && cared.length === 2 && cared.every(isAmount))) problems.push(`${what}.ills.${i}.cared: not months of care`);
      if (id !== 'serious' && care !== 0) problems.push(`${what}.ills.${i}.care: of what nobody pays for`);
      if (chosen !== undefined && chosen !== true) problems.push(`${what}.ills.${i}.chosen: not true`);
      if (!(CONDITIONS as readonly unknown[]).includes(id)) problems.push(`${what}.ills.${i}.id: no such condition`);
      if (!isPastDay(since, w.day)) problems.push(`${what}.ills.${i}.since: not a day up to today`);
      const isEnd = until === null || (Number.isSafeInteger(until) && (until as number) >= (since as number) && (until as number) <= (since as number) + MOST_ILL_DAYS);
      if (!isEnd) problems.push(`${what}.ills.${i}.until: neither null nor a day near enough`);
      if (care !== 0 && care !== 1 && care !== 2) problems.push(`${what}.ills.${i}.care: not one of the three there are`);
    });
    for (const id of CONDITIONS) if (all.filter((ill) => isRecord(ill) && ill.id === id).length > health.conditions[id].most) problems.push(`${what}.ills: more of ${id} than anybody has`);
  }
  if (placed !== undefined) {
    const { companyId, until } = isRecord(placed) ? placed : {};
    if (!Number.isSafeInteger(companyId) || !Number.isSafeInteger(until) || (until as number) > w.day + 366 * w.pack.params.placing.years) problems.push(`${what}.placed: not a company and a day near enough`);
  }
}

function upbringingDamage(what: string, upbringing: unknown, w: World, problems: string[]): void {
  const { school, since, named, mentorId, years, asks, studies, helped } = isRecord(upbringing) ? upbringing : {};
  if (!(SCHOOLS as readonly unknown[]).includes(school)) problems.push(`${what}.school: no such school`);
  // Of who is of no age for one, the day it will begin.
  if (!Number.isSafeInteger(since) || (since as number) > w.day + MOST_CHILD_DAYS) problems.push(`${what}.since: not a day near enough`);
  if (named !== undefined && named !== true) problems.push(`${what}.named: not true`);
  if (helped !== undefined && helped !== true) problems.push(`${what}.helped: not true`);
  if (mentorId !== null && !Number.isSafeInteger(mentorId)) problems.push(`${what}.mentorId: neither null nor a person`);
  if (!Array.isArray(years) || years.length !== SCHOOLS.length || !years.every((n) => Number.isFinite(n) && n >= 0 && n <= MOST_SCHOOL_YEARS)) problems.push(`${what}.years: not years in each kind of school`);
  if (asks !== undefined && !isPastDay(asks, w.day)) problems.push(`${what}.asks: not a day up to today`);
  if (studies === undefined) return;
  const { level, field, until } = isRecord(studies) ? studies : {};
  if (!(SCHOOL_LEVELS as readonly unknown[]).includes(level) || !(ABILITIES as readonly unknown[]).includes(field)) problems.push(`${what}.studies: no such studies`);
  if (!Number.isSafeInteger(until) || (until as number) > w.day + MOST_CHILD_DAYS) problems.push(`${what}.studies.until: not a day near enough`);
}

/** Until somebody has grown up; at school, in a kind of it; the longest that an illness with an end lasts. */
const MOST_CHILD_DAYS = 30 * 366, MOST_SCHOOL_YEARS = 20, MOST_ILL_DAYS = 10 * 366;
/** No more than there may be in a month, whatever the pack says. */
const MOST_LATELY = 31;
const areLately = (x: unknown, w: World): boolean => Array.isArray(x) && x.length <= MOST_LATELY && x.every((day) => isPastDay(day, w.day));
const isWarmth = (x: unknown): boolean => Number.isFinite(x) && (x as number) >= 0 && (x as number) <= 100;

/** The dynasty, and what of the family only the player has. */
function familyDamage(w: World, problems: string[]): void {
  if (w.dynasty !== null) {
    const { familyId, founderId, nextKinId, heads }: Record<'familyId' | 'founderId' | 'nextKinId' | 'heads', unknown> = w.dynasty;
    for (const [field, id] of Object.entries({ familyId, founderId })) if (!Number.isSafeInteger(id)) problems.push(`dynasty.${field}: not an id`);
    if (!Number.isSafeInteger(nextKinId) || (nextKinId as number) < KIN_FROM || (nextKinId as number) > KIN_TO) problems.push('dynasty.nextKinId: not an id of the family');
    if (!Array.isArray(heads) || heads.length === 0) problems.push('dynasty.heads: not a list of somebody');
    else heads.forEach((head: unknown, i) => {
      const { personId, from, to, why, heirs, moments } = isRecord(head) ? head : {};
      if (!Number.isSafeInteger(personId)) problems.push(`dynasty.heads.${i}.personId: not a person`);
      if (!isPastDay(from, w.day) || (to !== null && (!isPastDay(to, w.day) || (to as number) < (from as number)))) problems.push(`dynasty.heads.${i}: not days up to today`);
      if (!(HEAD_WHYS as readonly unknown[]).includes(why)) problems.push(`dynasty.heads.${i}.why: no such reason`);
      if (heirs !== undefined && !(Array.isArray(heirs) && heirs.length > 0 && heirs.every(Number.isSafeInteger))) problems.push(`dynasty.heads.${i}.heirs: not a list of people`);
      if (moments !== undefined) momentsDamage(`dynasty.heads.${i}.moments`, moments, w, problems);
    });
  }
  if (w.player === null) return;
  const { courtship, wantsChild, parted, pactsLeft, strain, talks }: { courtship: unknown; wantsChild?: unknown; parted?: unknown; pactsLeft?: unknown; strain?: unknown; talks?: unknown } = w.player;
  if (courtship !== null) {
    const { withId, since, warmth, lately, proposed } = isRecord(courtship) ? courtship : {};
    if (!Number.isSafeInteger(withId)) problems.push('player.courtship.withId: not a person');
    if (!isPastDay(since, w.day)) problems.push('player.courtship.since: not a day up to today');
    if (!isWarmth(warmth)) problems.push('player.courtship.warmth: not from 0 to 100');
    if (!areLately(lately, w)) problems.push('player.courtship.lately: not the days of a month');
    if (proposed !== undefined && !isPastDay(proposed, w.day)) problems.push('player.courtship.proposed: not a day up to today');
  }
  if (wantsChild !== undefined && !isPastDay(wantsChild, w.day)) problems.push('player.wantsChild: not a day up to today');
  if (parted !== undefined) {
    if (!isRecord(parted)) problems.push('player.parted: not a record');
    for (const [key, day] of Object.entries(isRecord(parted) ? parted : {})) if (!Number.isSafeInteger(Number(key)) || !isPastDay(day, w.day)) problems.push(`player.parted.${key}: not a day up to today`);
  }
  if (pactsLeft !== undefined) {
    if (!isRecord(pactsLeft)) problems.push('player.pactsLeft: not a record');
    for (const [key, day] of Object.entries(isRecord(pactsLeft) ? pactsLeft : {})) if (!Number.isSafeInteger(Number(key)) || !isPastDay(day, w.day)) problems.push(`player.pactsLeft.${key}: not a day up to today`);
  }
  const areTerms = (one: unknown) => isRecord(one) && isAmount(one.payM) && isAmount(one.sharesPermille) && (one.sharesPermille as number) <= 1000;
  const isPost = (one: unknown) => isRecord(one) && (one.kind === 'founding' ? w.pack.sectors.some(({ id }) => id === one.sectorId)
    : Number.isSafeInteger(one.companyId) && (one.kind === 'ceo' || one.kind === 'face' || (one.kind === 'cLevel' && (EXEC_AREAS as readonly unknown[]).includes(one.area))));
  // That those they name are there, and in order, is for `checkTalks`.
  const isTalk = (one: unknown) => isRecord(one) && isPost(one.post) && Number.isSafeInteger(one.personId) && areTerms(one.first) && areTerms(one.theirs) && (one.mine === undefined || areTerms(one.mine)) && isAmount(one.rounds)
    && isPastDay(one.since, w.day) && Number.isSafeInteger(one.until) && (one.isPushed === undefined || one.isPushed === true) && (one.how === undefined || one.how === 'over' || one.how === 'signed');
  if (talks !== undefined && !(Array.isArray(talks) && talks.every(isTalk))) problems.push('player.talks: not what is being bargained about');
  if (strain !== undefined) {
    const { inARow, inAll } = isRecord(strain) ? strain : {};
    if (!isAmount(inARow) || !isAmount(inAll) || (inARow as number) > (inAll as number)) problems.push('player.strain: not months in a row and in all');
  }
}

/** What is kept of the life of somebody, living or dead. */
function deedsDamage(what: string, deeds: unknown, today: number, problems: string[]): void {
  if (deeds === undefined) return;
  const isSound = (deed: unknown) => Array.isArray(deed) && (DEED_KINDS as readonly unknown[]).includes(deed[0]) && isPastDay(deed[1], today)
    && deed.length === 2 + PARTS[deed[0] as DeedKind] && (deed.length < 3 || Number.isSafeInteger(deed[2])) && (deed.length < 4 || typeof deed[3] === 'string');
  if (!Array.isArray(deeds) || deeds.length > MOST_OF_PLAYER || !deeds.every(isSound)) problems.push(`${what}.deeds: not a list of what they have done`);
}

/** What people keep in mind of each other, and how many traits of others the player has discovered. That they are alive is for `checkBonds`. */
function bondDamage(w: World, problems: string[]): void {
  for (const [key, bonds] of Object.entries<unknown>(w.bonds)) {
    if (!Array.isArray(bonds)) {
      problems.push(`bonds.${key}: not a list`);
      continue;
    }
    bonds.forEach((bond: unknown, i) => {
      const what = `bonds.${key}.${i}`;
      const { to, since, tie, tieSince, teaches, friendSince, notes } = isRecord(bond) ? bond : {};
      if (!Number.isSafeInteger(to)) problems.push(`${what}.to: not a person`);
      if (!isPastDay(since, w.day)) problems.push(`${what}.since: not a day up to today`);
      if (tie === undefined ? tieSince !== undefined : !(TIES as readonly unknown[]).includes(tie) || !isPastDay(tieSince, w.day)) problems.push(`${what}.tie: not a tie with its day`);
      const isTaught = (tie === 'mentor' || tie === 'pupil') && (ABILITIES as readonly unknown[]).includes(teaches);
      if (teaches !== undefined && !isTaught) problems.push(`${what}.teaches: not an ability that one teaches the other`);
      if (friendSince !== undefined && !((tie === 'mentor' || tie === 'pupil') && isPastDay(friendSince, w.day))) problems.push(`${what}.friendSince: not a day of who teaches or learns`);
      if (!Array.isArray(notes) || notes.length > MOST_NOTES) problems.push(`${what}.notes: not a list of as many as are kept`);
      else {
        notes.forEach((entry: unknown, n) => {
          const [kind, day, weight, companyId] = Array.isArray(entry) && (entry.length === 4 || (entry.length === 5 && entry[0] === 'event' && typeof entry[4] === 'string')) ? entry as unknown[] : [];
          const isSound = (NOTE_KINDS as readonly unknown[]).includes(kind) && isPastDay(day, w.day) && Number.isSafeInteger(weight) && Math.abs(weight as number) <= MOST_WEIGHT
            && (companyId === null || Number.isSafeInteger(companyId));
          if (!isSound) problems.push(`${what}.notes.${n}: not a note`);
        });
      }
    });
  }
  if (w.player === null) return;
  const { knownTraits }: { knownTraits?: unknown } = w.player;
  if (!isRecord(knownTraits)) problems.push('player.knownTraits: not a record');
  const most = w.pack.params.creation.traits[1] + w.pack.params.traits.gainsMost;
  for (const [key, n] of Object.entries(isRecord(knownTraits) ? knownTraits : {})) {
    if (!Number.isSafeInteger(n) || (n as number) < 1 || (n as number) > most) problems.push(`player.knownTraits.${key}: not a number of traits`);
  }
  const { traitYears }: { traitYears?: unknown } = w.player;
  if (traitYears === undefined) return;
  if (!Array.isArray(traitYears) || traitYears.length === 0 || traitYears.length > 2) problems.push('player.traitYears: not one or two years');
  else traitYears.forEach((entry: unknown, i) => traitYearDamage(w, `player.traitYears.${i}`, entry, problems));
}

/** What the traits of the player have moved in a year: how much, above zero, by `trait.what.way`. */
function traitYearDamage(w: World, what: string, entry: unknown, problems: string[]): void {
  const { year, personId, sums } = isRecord(entry) ? entry : {};
  if (!Number.isSafeInteger(year) || (year as number) > ymd(w.day).y) problems.push(`${what}.year: not a year up to this one`);
  if (!Number.isSafeInteger(personId)) problems.push(`${what}.personId: not a person`);
  if (!isRecord(sums)) problems.push(`${what}.sums: not a record`);
  for (const [key, amount] of Object.entries(isRecord(sums) ? sums : {})) {
    const [trait, moved, way, ...more] = key.split('.');
    const isKnown = w.pack.traits.some(({ id }) => id === trait) && (TRAIT_WHATS as readonly unknown[]).concat('setbackCents').includes(moved)
      && (way === 'helped' || way === 'hurt') && more.length === 0;
    if (!isKnown || !Number.isSafeInteger(amount) || (amount as number) <= 0) problems.push(`${what}.sums.${key}: not what a trait has moved`);
  }
}

/** What is open in the life of the player. That those it is about are there is for `checkLife`. */
function lifeDamage(w: World, problems: string[]): void {
  if (w.player === null) return;
  const { lifeCards, lifeLast, favours, lifeLoans, lifeBusy }: Record<'lifeCards' | 'lifeLast' | 'favours' | 'lifeLoans' | 'lifeBusy', unknown> = w.player;
  const isOwn = (key: string, id: unknown) => Number.isSafeInteger(id) && Number(key) === id;
  const isId = (id: unknown) => id === null || Number.isSafeInteger(id);
  const isMoney = (x: unknown) => Number.isSafeInteger(x) && (x as number) >= 0;
  const defOf = (id: unknown) => w.pack.lifeEvents.find((def) => def.id === id);
  const each = (name: string, record: unknown, isSound: (key: string, one: Record<string, unknown>) => boolean): void => {
    if (!isRecord(record)) problems.push(`player.${name}: not a record`);
    else for (const [key, one] of Object.entries(record)) if (!isRecord(one) || !isSound(key, one)) problems.push(`player.${name}.${key}: not whole`);
  };
  const isText = (x: unknown) => typeof x === 'string' && x !== '';
  const isSaid = (x: unknown): x is PublicFact => isRecord(x) && (PUBLIC_FACTS as readonly unknown[]).includes(x.kind) && isPastDay(x.day, w.day) && isMoney(x.aboutId) && isText(x.name) && (x.company === undefined || isText(x.company)) && (x.isBeyond === undefined || x.isBeyond === true);
  each('lifeCards', lifeCards, (key, { id, defId, personId, companyId, openedDay, deadlineDay, cash, theirM, feeM, fact }) => isOwn(key, id) && defOf(defId) !== undefined && isId(companyId)
    // With nobody to name, the words of one about somebody would have a gap.
    && isId(personId) && (personId === null) === (defOf(defId)!.who.length === 0) && isPastDay(openedDay, w.day) && Number.isSafeInteger(deadlineDay) && (deadlineDay as number) >= (openedDay as number) && (deadlineDay as number) <= (openedDay as number) + w.pack.params.lifeEvents.answerDays && isMoney(cash) && (theirM === undefined || isMoney(theirM))
    // An offer says how much, and nothing else does.
    && (defOf(defId)!.needs.includes('offerWaits') ? isMoney(feeM) && companyId !== null : feeM === undefined)
    // And what is said, what it is about.
    && (defOf(defId)!.facts === undefined ? fact === undefined : isSaid(fact) && defOf(defId)!.facts!.includes(fact.kind)));
  each('lifeLoans', lifeLoans, (key, { id, defId, option, personId, companyId, sum, openedDay, endDay }) => {
    const loan = defOf(defId)?.options[option as number]?.always.find((effect) => effect.k === 'loan');
    return isOwn(key, id) && loan !== undefined && isId(personId) && (personId === null) === (defOf(defId)!.who.length === 0) && isId(companyId) && isMoney(sum) && isPastDay(openedDay, w.day)
      && Number.isSafeInteger(endDay) && (endDay as number) >= (openedDay as number) && (endDay as number) <= (openedDay as number) + loan.months * MONTH_DAYS;
  });
  for (const [name, record] of [['lifeLast', lifeLast], ['favours', favours]] as const) {
    if (!isRecord(record)) {
      problems.push(`player.${name}: not a record`);
      continue;
    }
    for (const [key, day] of Object.entries(record)) {
      const isKey = name === 'favours' ? Number.isSafeInteger(Number(key)) : defOf(key.split(':')[0]) !== undefined && /^[^:]+(:\d+)?$/.test(key);
      if (!isKey || !isPastDay(day, w.day)) problems.push(`player.${name}.${key}: not a day up to today`);
    }
  }
  const { moments }: { moments?: unknown } = w.player;
  if (moments !== undefined) momentsDamage('player.moments', moments, w, problems);
  const { lifeSince }: { lifeSince?: unknown } = w.player;
  if (lifeSince !== undefined && !isPastDay(lifeSince, w.day)) problems.push('player.lifeSince: not a day up to today');
  const isBusy = (one: unknown) => isRecord(one) && Number.isSafeInteger(one.points) && (one.points as number) >= 0 && (one.points as number) <= MOST_POINTS && Number.isSafeInteger(one.until)
    && (one.until as number) <= w.day + MOST_BUSY_DAYS && (one.defId === null || defOf(one.defId) !== undefined) && isId(one.personId);
  if (!Array.isArray(lifeBusy) || lifeBusy.length > MOST_BUSY || !lifeBusy.every(isBusy)) problems.push('player.lifeBusy: not a list of what takes their time');
}

/** What there is of holdings. That they hold together, and own nothing in a circle, is for `checkHoldings`. */
function holdingDamage(w: World, problems: string[]): void {
  const { nextHoldingId }: { nextHoldingId: unknown } = w;
  if (!Number.isSafeInteger(nextHoldingId) || (nextHoldingId as number) < HOLDING_FROM || (nextHoldingId as number) > HOLDING_TO) problems.push('nextHoldingId: not an id of a holding');
  if (!(w.holdingIds as unknown[]).every((id) => Number.isSafeInteger(id))) problems.push('holdingIds: not a list of companies');
  const isDayOrNull = (x: unknown) => x === null || isPastDay(x, w.day);
  for (const [key, company] of Object.entries<unknown>(w.companies)) {
    if (!isRecord(company) || company.holding === undefined) continue;
    const what = `companies.${key}.holding`;
    const { books, paidIn, taxPaid, earnedM, lastReceived, lastPaidOut, blockedSince, buyout, lastBuyout, listedOn, dealt, deals, votedIn } = isRecord(company.holding) ? company.holding : {};
    for (const [name, sum] of Object.entries({ paidIn, taxPaid })) if (!isAmount(sum)) problems.push(`${what}.${name}: not a sum of money`);
    for (const [name, day] of Object.entries({ lastReceived, lastPaidOut, blockedSince, lastBuyout })) if (!isDayOrNull(day)) problems.push(`${what}.${name}: neither null nor a day up to today`);
    if (!Number.isSafeInteger(earnedM)) problems.push(`${what}.earnedM: not a sum of money`);
    if (listedOn !== undefined && !isPastDay(listedOn, w.day)) problems.push(`${what}.listedOn: not a day up to today`);
    if (votedIn !== undefined && votedIn !== company.ceoId) problems.push(`${what}.votedIn: not who leads it`);
    const isDealt = (x: unknown) => isRecord(x) && Object.entries(x).every(([way, day]) => (way === 'in' || way === 'out') && isPastDay(day, w.day));
    if (dealt !== undefined && !(isRecord(dealt) && Object.values(dealt).every(isDealt))) problems.push(`${what}.dealt: not when shares went in or out`);
    const isDeal = (x: unknown) => isRecord(x) && [x.companyId, x.withId].every((id) => Number.isSafeInteger(id)) && (x.way === 'in' || x.way === 'out') && isAmount(x.shares) && isAmount(x.value)
      && isPastDay(x.day, w.day) && Array.isArray(x.who) && x.who.length > 0 && x.who.every((id) => Number.isSafeInteger(id)) && (x.felt === undefined || x.felt === true);
    if (deals !== undefined && !(Array.isArray(deals) && deals.length > 0 && deals.length <= MOST_DEALS && deals.every(isDeal))) problems.push(`${what}.deals: not a few deals with who decides for it`);
    const { costBasis, costDay, lossCarry } = isRecord(books) ? books : {};
    if (!isAmount(lossCarry)) problems.push(`${what}.books.lossCarry: not a sum of money`);
    for (const [name, record, isSound] of [['costBasis', costBasis, isAmount], ['costDay', costDay, (x: unknown) => isPastDay(x, w.day)]] as const) {
      if (!isRecord(record)) problems.push(`${what}.books.${name}: not a record`);
      else for (const [id, value] of Object.entries(record)) if (!Number.isSafeInteger(Number(id)) || !isSound(value)) problems.push(`${what}.books.${name}.${id}: not what shares have cost, or when`);
    }
    if (buyout === null) continue;
    const { byId, toId, pricePerShare, openedDay, until } = isRecord(buyout) ? buyout : {};
    const isWhole = [byId, toId, pricePerShare, until].every((x) => Number.isSafeInteger(x)) && isPastDay(openedDay, w.day) && (pricePerShare as number) > 0 && (until as number) > (openedDay as number);
    if (!isWhole) problems.push(`${what}.buyout: not a price between two`);
  }
  for (const list of ['listings', 'offers', 'bids'] as const) {
    for (const [key, one] of Object.entries<unknown>(w.player?.[list] ?? {})) {
      if (isRecord(one) && one.via !== undefined && !(Number.isSafeInteger(one.via) && isHoldingId(one.via as number))) problems.push(`player.${list}.${key}.via: not a holding`);
    }
  }
}

/** Whether they are whole lists of parts; that they come to the whole is for `checkLegacy`. */
const areBequests = (x: unknown): boolean => Array.isArray(x) && x.length <= MOST_HEIRS
  && x.every((one: unknown) => Array.isArray(one) && one.length === 2 && Number.isSafeInteger(one[0]) && Number.isSafeInteger(one[1]) && one[1] > 0 && one[1] <= WHOLE);
/** A year or two beyond the time for which each is kept, for whoever is a month late. */
const LATE_DAYS = 2 * 366;

/** Until when a tie may last, whatever the pack says. */
const MOST_TIE_YEARS = 100;

/** The years a contract may last, whatever the pack says. */
const MOST_CONTRACT_YEARS = 10;
/** Who lends their face to a company, and the profile of who is played. That those they name are there, and in order, is for `checkPublic`. */
function publicDamage(w: World, problems: string[]): void {
  const isSoon = (day: unknown) => Number.isSafeInteger(day) && (day as number) >= 0 && (day as number) <= w.day + MOST_CONTRACT_YEARS * 366;
  const isDeal = (one: unknown) => isRecord(one) && Number.isSafeInteger(one.personId) && isAmount(one.feeM) && isAmount(one.paid) && (one.nowM === undefined || (isAmount(one.nowM) && (one.nowM as number) <= (one.feeM as number))) && isPastDay(one.since, w.day) && isSoon(one.until) && (one.renews === undefined || one.renews === true);
  for (const [key, company] of Object.entries<unknown>(w.companies)) {
    const { faces, drawn } = isRecord(company) ? company : {};
    if (drawn !== undefined && !(Number.isFinite(drawn) && (drawn as number) > 0)) problems.push(`companies.${key}.drawn: not the customers that somebody known has brought`);
    if (faces !== undefined && !(Array.isArray(faces) && faces.every(isDeal))) problems.push(`companies.${key}.faces: not who lends their face to it`);
  }
  if (w.player === null) return;
  const kept: unknown = w.player.publicLife;
  const isOf = (record: unknown, keyIs: (key: string) => boolean, dayIs: (day: unknown) => boolean) => isRecord(record) && Object.entries(record).every(([key, day]) => keyIs(key) && dayIs(day));
  if (!isRecord(kept)) {
    problems.push('player.publicLife: not a record');
    return;
  }
  const { presence, care, since, before, followers, credit, earned, years, told }: Partial<Record<keyof PublicLife, unknown>> = kept;
  const isPresence = (x: unknown) => (PRESENCES as readonly unknown[]).includes(x);
  const wrong: [keyof PublicLife, boolean, string][] = [
    ['presence', !isPresence(presence), 'no such presence'], ['care', !(PROFILE_CARES as readonly unknown[]).includes(care), 'nobody who sees to it'], ['since', since !== undefined && !isPastDay(since, w.day), 'not a day up to today'],
    ['before', before !== undefined && !(isRecord(before) && isPresence(before.presence) && isSoon(before.until)), 'not a presence, until a day'], ['followers', !isAmount(followers), 'not so many people'], ['credit', !isPart(credit), 'not a part of 1'],
    ['earned', !isAmount(earned), 'not a sum of money'],
    ['years', !(Array.isArray(years) && years.every((one) => isRecord(one) && isPastDay(one.day, w.day) && Number.isSafeInteger(one.personId) && isPart(one.popularity) && isAmount(one.followers))), 'not how it went by the year'],
    ['told', !isOf(told, (key) => /^\w+:\d+$/.test(key) && (PUBLIC_FACTS as readonly string[]).includes(key.slice(0, key.indexOf(':'))), (day) => isPastDay(day, w.day)), 'not what has been said'],
  ];
  for (const [field, isWrong, what] of wrong) if (isWrong) problems.push(`player.publicLife.${field}: ${what}`);
}

/** The great families, and what there is between them. That those they name are there is for `checkHouses`. */
function housesDamage(w: World, problems: string[]): void {
  for (const [key, house] of Object.entries<unknown>(w.houses)) {
    const { headId, since, prestige, fadingSince, great }: Partial<Record<keyof House, unknown>> = isRecord(house) ? house : {};
    if (!Number.isSafeInteger(headId) || !isPastDay(since, w.day) || !isPart(prestige) || (fadingSince !== undefined && !isPastDay(fadingSince, w.day))
      || (great !== undefined && !(isRecord(great) && isPastDay(great.since, w.day) && (great.until === undefined || (isPastDay(great.until, w.day) && (great.until as number) >= (great.since as number)))))) problems.push(`houses.${key}: not a great family`);
  }
  w.houseTies.forEach((tie: unknown, i) => {
    const { a, b, kind, since, until, why, personIds, market, worn }: Partial<Record<keyof HouseTie, unknown>> = isRecord(tie) ? tie : {};
    const reasons: readonly unknown[] = kind === 'alliance' ? ALLIANCE_REASONS : kind === 'feud' ? FEUD_REASONS : [];
    const isWhole = Number.isSafeInteger(a) && Number.isSafeInteger(b) && isPastDay(since, w.day) && Number.isSafeInteger(until) && (until as number) <= w.day + MOST_TIE_YEARS * 366
      && reasons.includes(why) && Array.isArray(personIds) && personIds.every((id) => Number.isSafeInteger(id))
      && (market === undefined ? why !== 'market' : isRecord(market) && typeof market.sectorId === 'string' && Number.isSafeInteger(market.companyId) && Number.isSafeInteger(market.lostId) && typeof market.isFirst === 'boolean')
      && (worn === undefined || (kind === 'alliance' && Number.isSafeInteger(worn) && (worn as number) > 0 && (worn as number) < MOST_TIE_YEARS));
    if (!isWhole) problems.push(`houseTies.${i}: not a tie between two of them`);
  });
  w.houseNews.forEach((entry: unknown, i) => {
    const { id, day, kind, data, concernsPlayer }: Partial<Record<keyof News, unknown>> = isRecord(entry) ? entry : {};
    if (!Number.isSafeInteger(id) || !isPastDay(day, w.day) || !(HOUSE_NEWS as readonly unknown[]).includes(kind) || !isRecord(data) || typeof concernsPlayer !== 'boolean') problems.push(`houseNews.${i}: no entry about the great families`);
  });
  if (!Number.isSafeInteger(w.nextHouseKinId) || w.nextHouseKinId < GREAT_FROM || w.nextHouseKinId > GREAT_TO) problems.push('nextHouseKinId: not an id of the great families');
}

/** Wills, gifts, taxes still to be paid, pacts, and who is to be gone on as. That those they name are there, or may be missing, is for `checkLegacy`. */
function legacyDamage(w: World, problems: string[]): void {
  const { tax, gifts: { countYears }, pact } = w.pack.params.estate;
  const isId = (x: unknown) => Number.isSafeInteger(x) && (x as number) > 0;
  const isSoon = (x: unknown, years: number) => Number.isSafeInteger(x) && (x as number) <= w.day + years * 366 + LATE_DAYS;
  for (const [key, will] of Object.entries<unknown>(w.wills)) {
    const { day, heirId, shares, cash, rest } = isRecord(will) ? will : {};
    const isWhole = Number.isSafeInteger(Number(key)) && isPastDay(day, w.day) && (heirId === null || isId(heirId)) && areBequests(cash) && areBequests(rest)
      && isRecord(shares) && Object.entries(shares).every(([id, parts]) => isId(Number(id)) && areBequests(parts));
    if (!isWhole) problems.push(`wills.${key}: not a will`);
  }
  w.gifts.forEach((gift: unknown, i) => {
    const { from, to, day, companyId, shares, value, tax: paid } = isRecord(gift) ? gift : {};
    const isWhole = isId(from) && isId(to) && isPastDay(day, w.day) && (day as number) >= w.day - countYears * 366 - LATE_DAYS && isAmount(shares) && (companyId === null ? shares === 0 : isId(companyId)) && isAmount(value) && isAmount(paid);
    if (!isWhole) problems.push(`gifts.${i}: not a gift of the last years`);
  });
  w.taxDue.forEach((due: unknown, i) => {
    const { personId, fromId, left, parts, nextDay } = isRecord(due) ? due : {};
    if (!(isId(personId) && isId(fromId) && isAmount(left) && isAmount(parts) && (parts as number) >= 1 && isSoon(nextDay, tax.years))) problems.push(`taxDue.${i}: not a tax in so many parts`);
  });
  for (const [key, one] of Object.entries<unknown>(w.pacts)) {
    const { id, companyId, leadId, memberIds, since, until } = isRecord(one) ? one : {};
    const isWhole = isId(id) && isId(companyId) && isId(leadId) && Array.isArray(memberIds) && memberIds.every(isId) && isPastDay(since, w.day) && isSoon(until, pact.years);
    if (!isWhole) problems.push(`pacts.${key}: not a pact`);
  }
  for (const [key, person] of Object.entries<unknown>(w.persons)) {
    const basis = isRecord(person) ? person.basis : undefined;
    if (basis !== undefined && !(isRecord(basis) && Object.entries(basis).every(([id, cost]) => isId(Number(id)) && isAmount(cost)))) problems.push(`persons.${key}.basis: not what shares had cost`);
  }
  const { ended, alone, grace }: { ended?: unknown; alone?: unknown; grace?: unknown } = w.dynasty ?? {};
  if (alone !== undefined && !isPastDay(alone, w.day)) problems.push('dynasty.alone: not a day up to today');
  if (ended !== undefined && !isPastDay(ended, w.day)) problems.push('dynasty.ended: not a day up to today');
  if (grace !== undefined) {
    const { until, came, told, ...more } = isRecord(grace) ? grace : { until: null };
    if ((until !== undefined && !isSoon(until, w.pack.params.estate.grace.years)) || (came !== undefined && came !== true) || (told !== undefined && !isPastDay(told, w.day)) || Object.keys(more).length > 0) problems.push('dynasty.grace: not years that are certain');
  }
  if (w.passing === null) return;
  const { deadId, day, parts, playable }: Record<'deadId' | 'day' | 'parts' | 'playable', unknown> = w.passing;
  const isPartOf = (part: unknown) => isRecord(part) && isId(part.personId) && isAmount(part.cash) && isAmount(part.value) && isAmount(part.tax)
    && Array.isArray(part.shares) && part.shares.every((one: unknown) => Array.isArray(one) && one.length === 2 && isId(one[0]) && isAmount(one[1]));
  if (!(isId(deadId) && Number.isSafeInteger(day) && Array.isArray(parts) && parts.every(isPartOf) && Array.isArray(playable) && playable.every(isId))) problems.push('passing: not somebody to be succeeded');
}

const studies = (detail: string): boolean => {
  const [level, field, ...more] = detail.split(' ');
  return more.length === 0 && (SCHOOL_LEVELS as readonly string[]).includes(level!) && (ABILITIES as readonly string[]).includes(field ?? '');
};
/** What each of the days of a child may say of itself (`DayMoment`). */
const DETAILS: Record<MilestoneKind, (detail: string) => boolean> = {
  school: (detail) => ['first', 'next'].some((when) => SCHOOLS.some((school) => detail === `${when} ${school}`)),
  studies, studiesOver: studies,
  teacher: (detail) => (ABILITIES as readonly string[]).includes(detail),
  firstJob: (detail) => detail === 'ceo' || (EXEC_AREAS as readonly string[]).includes(detail),
  ownHome: (detail) => detail === '', wedding: (detail) => detail === '', firstChild: (detail) => detail === '',
};
const isDayDetail = (kind: unknown, detail: string): boolean => (MILESTONES as readonly unknown[]).includes(kind) && DETAILS[kind as MilestoneKind](detail);

/** As many as are kept of what the player has lived with somebody (moments.ts). */
const MOST_MOMENTS = 12;
/** What who is played has lived with others, or who was (`Head.moments`): by person, in the order of the days. */
function momentsDamage(what: string, moments: unknown, w: World, problems: string[]): void {
  const optionOf = (id: unknown, option: unknown) => w.pack.lifeEvents.find((def) => def.id === id)?.options[option as number];
  const isMoment = (one: unknown, i: number, all: unknown[]) => Array.isArray(one) && one.length === 7 && isPastDay(one[0], w.day) && (i === 0 || (one[0] as number) >= (all[i - 1] as number[])[0]!)
    && (typeof one[2] === 'string' ? isDayDetail(one[1], one[2]) : optionOf(one[1], one[2]) !== undefined) && [one[3], one[4]].every((x) => x === 0 || x === 1) && isAmount(one[5]) && (one[6] === null || Number.isSafeInteger(one[6]));
  if (!isRecord(moments)) problems.push(`${what}: not a record`);
  for (const [key, all] of Object.entries(isRecord(moments) ? moments : {})) {
    if (!Number.isSafeInteger(Number(key)) || !Array.isArray(all) || all.length === 0 || all.length > MOST_MOMENTS || !all.every(isMoment)) problems.push(`${what}.${key}: not what two people have lived`);
  }
}
/** More than any player can have at once: points of one thing, how many of them, and for how long. */
const MOST_POINTS = 100, MOST_BUSY = 60, MOST_BUSY_DAYS = 2 * 366;

/**
 * Damage inside the fields that `checkInvariants` does not look for, and that
 * would otherwise show only while playing, or not at all. `raw` has the shape of
 * `SHAPE` and a valid pack.
 */
export function damageIn(w: World): string[] {
  const problems = identityProblems(w);
  const numbers = (what: string, record: unknown, fields: string[]) => {
    for (const field of fields) {
      if (!isFiniteField(record, field)) problems.push(`${what}.${field}: not a number`);
    }
  };
  numbers('rng', w.rng, ['a', 'b', 'c', 'd']);
  for (const field of ['a', 'b', 'c', 'd'] as const) {
    if (Number.isFinite(w.rng[field]) && !Number.isInteger(w.rng[field])) {
      problems.push(`rng.${field}: not an integer`);
    }
  }
  numbers('macro', w.macro, ['sentiment', 'growth', 'rate']);
  for (const { id } of w.pack.sectors) {
    numbers(`markets.${id}`, w.markets[id], ['size', 'growth', 'heat', 'mood']);
    if (isRecord(w.markets[id]) && w.markets[id].sold !== undefined) {
      numbers(`markets.${id}`, w.markets[id], ['sold']);
      if (w.markets[id].sold < 0) problems.push(`markets.${id}.sold: less than nothing`);
    }
  }
  for (const [key, posts] of Object.entries<unknown>(w.roles)) {
    if (!Array.isArray(posts)) problems.push(`roles.${key}: not a list`);
    else posts.forEach((role: unknown, i) => numbers(`roles.${key}.${i}`, role, ['personId', 'companyId', 'sinceDay']));
  }
  for (const [key, company] of Object.entries<unknown>(w.companies)) {
    if (!isRecord(company)) continue;
    teamDamage(`companies.${key}`, company, problems, numbers);
    if (company.challenge !== undefined) challengeDamage(`companies.${key}.challenge`, company.challenge, problems, numbers);
    if (company.effects !== undefined) effectsDamage(`companies.${key}.effects`, company.effects, w.day, problems, numbers);
  }
  for (const [key, round] of Object.entries<unknown>(w.rounds)) {
    if (isRecord(round)) roundDamage(`rounds.${key}`, round, problems);
  }
  for (const [key, motion] of Object.entries<unknown>(w.motions)) {
    if (isRecord(motion)) motionDamage(`motions.${key}`, motion, problems, numbers, mostAsked(w));
  }
  // Read by the page of a person, and each 1 January by who is remembered.
  for (const [key, past] of Object.entries<unknown>(w.past)) {
    numbers(`past.${key}`, past, ['birthDay', 'deathDay', 'familyId', 'fame']);
    if (!isRecord(past)) continue;
    for (const list of ['why', 'parentIds', 'spouseIds', 'childIds']) if (!Array.isArray(past[list])) problems.push(`past.${key}.${list}: not a list`);
    if (past.wealth !== null) numbers(`past.${key}.wealth`, past.wealth, ['low', 'high']);
    if (isRecord(past.wealth) && (past.wealth.low as number) > (past.wealth.high as number)) problems.push(`past.${key}.wealth: the least above the most`);
    if ((past.fame as number) < 0 || (past.fame as number) > 1) problems.push(`past.${key}.fame: not a part of 1`);
    postsDamage(`past.${key}.posts`, past.posts, w.day, problems, numbers);
    deedsDamage(`past.${key}`, past.deeds, w.day, problems);
    characterDamage(`past.${key}`, past, w, problems);
    if (past.fromId !== undefined && !Number.isSafeInteger(past.fromId)) problems.push(`past.${key}.fromId: not a person`);
    if (past.formerIds !== undefined && !(Array.isArray(past.formerIds) && past.formerIds.every((id) => Number.isSafeInteger(id)))) problems.push(`past.${key}.formerIds: not a list of people`);
  }
  for (const [key, posts] of Object.entries<unknown>(w.careers)) postsDamage(`careers.${key}`, posts, w.day, problems, numbers);
  if (w.player?.bound !== undefined) postsDamage('player.bound', w.player.bound, w.day, problems, numbers);
  if (Array.isArray(w.player?.bound) && (w.player.bound.length === 0 || w.player.bound.length > MAX_PLAYER_POSTS)) problems.push('player.bound: none, or more than anybody has');
  workDamage(w, problems, numbers);
  foundingDamage(w, problems);
  bondDamage(w, problems);
  lifeDamage(w, problems);
  familyDamage(w, problems);
  holdingDamage(w, problems);
  legacyDamage(w, problems);
  housesDamage(w, problems);
  publicDamage(w, problems);
  for (const list of ['met', 'everHeld', 'received'] as const) {
    if (w.player === null) continue;
    if (!isRecord(w.player[list])) problems.push(`player.${list}: not a record`);
    else if (list !== 'received') {
      // By person, or by company, the day it began.
      for (const [key, day] of Object.entries<unknown>(w.player[list])) {
        if (!Number.isSafeInteger(Number(key)) || !isPastDay(day, w.day)) problems.push(`player.${list}.${key}: not a day up to today`);
      }
    }
  }
  if (w.player !== null && !Array.isArray(w.player.longWorth)) problems.push('player.longWorth: not a list');
  else w.player?.longWorth.forEach((point: unknown, i) => numbers(`player.longWorth.${i}`, point, ['day', 'value']));
  // Written to every 1 January (see `stepFameYear`).
  const career: unknown = w.player?.careerHistory;
  if (w.player !== null && !Array.isArray(career)) problems.push('player.careerHistory: not a list');
  else if (Array.isArray(career)) {
    career.forEach((year: unknown, i) => numbers(`player.careerHistory.${i}`, year, ['day', 'personId', 'fame']));
    career.forEach((year: unknown, i) => {
      if (isRecord(year) && !areParts(year.abilities, ABILITIES.length)) problems.push(`player.careerHistory.${i}.abilities: not ${ABILITIES.length} parts of 1`);
    });
  }
  for (const name of ['persons', 'past', 'companies', 'funds'] as const) {
    for (const [key, entry] of Object.entries<unknown>(w[name])) {
      if (!isRecord(entry) || entry.id !== Number(key)) {
        problems.push(`${name}.${key}: not an entry with that id`);
      }
    }
  }
  for (const [key, person] of Object.entries(w.persons)) {
    if (!isRecord(person)) continue;
    const { deathDay } = person;
    abilityDamage(`persons.${key}`, person, w.pack.params.abilities, problems);
    characterDamage(`persons.${key}`, person, w, problems);
    kinDamage(`persons.${key}`, person, w, problems);
    deedsDamage(`persons.${key}`, person.deeds, w.day, problems);
    // Not in what has been read, where it would be null: the dead would be alive again.
    if (typeof deathDay === 'number' && !Number.isFinite(deathDay)) problems.push(`persons.${key}.deathDay: not a day`);
  }
  const sectors = new Set([...w.pack.sectors.map((s) => s.id), HOLDING_SECTOR]);
  for (const [key, company] of Object.entries<unknown>(w.companies)) {
    if (isRecord(company) && !sectors.has(company.sectorId as string)) {
      problems.push(`companies.${key}.sectorId: no such sector`);
    }
  }
  return problems;
}
