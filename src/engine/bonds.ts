/**
 * What people keep in mind of each other. A note is written where the thing happens, by one line that calls `note`; what comes of
 * them all, an opinion, is worked out when it is asked for. Kept only between people who are alive, and only
 * so much of it; nothing is stepped as time goes by. In a game begun before characters nobody keeps anything in mind until the
 * player has chosen one, as traits count for nobody until then (R160): asked here, and by no caller.
 */
import { quarterStart } from './calendar';
import { meet } from './careers';
import { fameOf, fameStars } from './fame';
import { addMonths } from './calendar';
import { houseLean } from './houseTies';
import { isMinor, kinOf, relationOf } from './kin';
import type { BondParams } from './lifeCatalogue';
import { FRIENDS_BY_TIME } from './migrations/search';
import { countIn, countedOf, foretelling, leverAmong, leverOf, matchOf, traitsOf } from './traits';
import type { Ability, Bond, Company, Day, Id, Note, NoteKind, Tie, TraitId, World } from './types';
import { addWorkNews } from './workIds';

/** How many people the player keeps in mind (how many keep the player is `BondParams.people`), and how much of each. */
export const MOST_BONDS = 300;
export const MOST_NOTES = 8;
/** The most that a note weighs either way, and an opinion. */
export const MOST_WEIGHT = 100;
const DAYS_A_YEAR = 365.2425;
/** Of what characters can do to an opinion, the part of each trait in common, or opposite. */
const A_TRAIT = 1 / 3;

const isThere = (w: World, id: Id) => w.persons[id]?.deathDay === null;

// ---- What is left of a note

/** What the character of the two makes of what one keeps in mind of the other: by the traits of each that are to be counted. */
interface Minds {
  theirs: readonly TraitId[];
  others: readonly TraitId[];
  /** How many times as long as for most a thing is kept in mind: longer by who does not forget, and of who is not forgotten. */
  lasting: number;
  /** Of a child and a parent, the day on which the child is of age: what they lived together before it is kept in mind for much longer. */
  childhood?: Day;
}

/** What `from` is to `to` by birth, adoption or marriage, one step away; null for nothing. */
function bornOrWed(w: World, from: Id, to: Id): 'child' | 'parent' | 'spouse' | null {
  const person = w.persons[from];
  if (person?.kin === undefined) return null;
  if (person.wed?.to === to) return 'spouse';
  const { parents, children } = kinOf(w, from);
  return parents.includes(to) ? 'child' : children.includes(to) ? 'parent' : null;
}
/** The day on which the child is of age, if one is a child of the other. */
function childhoodOf(w: World, from: Id, to: Id): Pick<Minds, 'childhood'> {
  const what = bornOrWed(w, from, to);
  const child = what === 'child' ? w.persons[from] : what === 'parent' ? w.persons[to] : undefined;
  return child === undefined ? {} : { childhood: addMonths(child.birthDay, 12 * 18) };
}
const minds = (w: World, theirs: readonly TraitId[], others: readonly TraitId[]): Minds =>
  ({ theirs, others, lasting: 2 ** ((leverAmong(w, theirs, 'fade') + leverAmong(w, others, 'fade')) / 2) });

/** What a note counts for today: less every day, in a straight line, down to nothing. */
const leftOf = (w: World, [kind, day, weight]: Note, { lasting, childhood = -Infinity }: Minds): number =>
  weight * Math.max(0, 1 - (w.day - day) / (w.pack.params.bonds.years[kind] * DAYS_A_YEAR * lasting * (day < childhood ? w.pack.params.bonds.childhood : 1)));

/** All that they are, whether the player has discovered it or not; but where something is foretold to the player only what they know (`foretelling`). */
const mindsOf = (w: World, from: Id, to: Id): Minds => ({ ...minds(w, countedOf(w, from), countedOf(w, to)), ...childhoodOf(w, from, to) });

/** What is written, and what is forgotten, never depends on what they are like: it is shown, and would tell what the player has not discovered. */
const plainMinds = (w: World, from: Id, to: Id): Minds => ({ ...plainOf(w, to), ...childhoodOf(w, from, to) });
const plainOf = (w: World, to: Id): Minds => minds(w, [], to === w.playerId ? traitsOf(w, to) : []);

const strengthOf = (w: World, { notes }: Bond, by: Minds): number => notes.reduce((sum, one) => sum + Math.abs(leftOf(w, one, by)), 0);

// ---- Writing

/** The one of least weight, the oldest of many alike; -1 for none. */
function weakest<T>(all: readonly T[], weightOf: (one: T) => number): number {
  const weights = all.map(weightOf);
  return weights.reduce((least, weight, i) => (least === -1 || weight < weights[least]! ? i : least), -1);
}

/** Who has something in mind about that person, by ascending id. */
const whoKnows = (w: World, to: Id): { from: Id; bond: Bond }[] => Object.keys(w.bonds).map(Number)
  .flatMap((from) => w.bonds[from]!.flatMap((bond) => (bond.to === to ? [{ from, bond }] : [])));

/** Forgets the weakest without a tie of those bonds, to make room for one more; false if they all have one. */
function makeRoom(w: World, all: readonly { from: Id; bond: Bond }[]): boolean {
  const free = all.filter(({ bond }) => bond.tie === undefined);
  // Those about the player are all by what the same person is like: asked once.
  const byWhom = new Map<Id, Minds>();
  for (const { bond: { to } } of free) if (!byWhom.has(to)) byWhom.set(to, plainOf(w, to));
  const gone = free[weakest(free, ({ from, bond }) => strengthOf(w, bond, { ...byWhom.get(bond.to)!, ...childhoodOf(w, from, bond.to) }))];
  if (gone === undefined) return false;
  const left = w.bonds[gone.from]!.filter((bond) => bond !== gone.bond);
  if (left.length === 0) delete w.bonds[gone.from];
  else w.bonds[gone.from] = left;
  return true;
}

/** The bond that `from` has with `to`, made if there is none: in place of the weakest without a tie if there are too many; null if they all have one. */
function bondBetween(w: World, from: Id, to: Id): Bond | null {
  const known = w.bonds[from]?.find((one) => one.to === to);
  if (known !== undefined) return known;
  if ((w.bonds[from]?.length ?? 0) >= MOST_BONDS && !makeRoom(w, w.bonds[from]!.map((bond) => ({ from, bond })))) return null;
  if (to === w.playerId) {
    const all = whoKnows(w, to);
    if (all.length >= w.pack.params.bonds.people && !makeRoom(w, all)) return null;
  }
  const bond: Bond = { to, since: w.day, notes: [] };
  (w.bonds[from] ??= []).push(bond);
  return bond;
}

/** Two notes of one kind, both for or both against, as one that counts for as much every day until the older would have been over. */
function folded([kind, dayA, a, companyA, cardA]: Note, [, dayB, b, companyB, cardB]: Note): Note {
  const weight = Math.max(-MOST_WEIGHT, Math.min(MOST_WEIGHT, a + b));
  const day = Math.round((a * dayA + b * dayB) / (a + b));
  return [kind, day, weight, companyA === companyB ? companyA : null, ...(cardA !== undefined && cardA === cardB ? [cardA] : [])] as Note;
}

/** Brings them down to as many as are kept: what counts for nothing any more goes, then the two weakest of a kind become one, then the weakest goes. */
function tidyNotes(w: World, from: Id, bond: Bond): void {
  const plain = plainMinds(w, from, bond.to);
  const strength = (one: Note) => Math.abs(leftOf(w, one, plain));
  if (bond.notes.length > MOST_NOTES) bond.notes = bond.notes.filter((one) => strength(one) > 0);
  while (bond.notes.length > MOST_NOTES) {
    const { notes } = bond;
    const pairs = notes.flatMap((one, i) => notes.slice(i + 1).filter(([kind, , weight]) => kind === one[0] && Math.sign(weight) === Math.sign(one[2])).map((other) => [one, other] as const));
    const pair = pairs[weakest(pairs, ([one, other]) => strength(one) + strength(other))];
    if (pair === undefined) notes.splice(weakest(notes, strength), 1);
    else bond.notes = [...notes.filter((one) => !pair.includes(one)), folded(...pair)].sort((a, b) => a[1] - b[1]);
  }
}

/** Whether that person is a parent of the player: whatever happens, that is what they are to each other. */
export const isParent = (w: World, personId: Id): boolean => (w.playerId === null ? false : w.persons[w.playerId]?.kin?.parents.includes(personId) ?? false);

/** Whether that person and the player are married: they may part, but are no rivals. */
const isMarried = (w: World, personId: Id): boolean => w.playerId !== null && w.persons[w.playerId]?.wed?.to === personId;

/** Whether they could ever become a rival of the player: whatever they hold against them, a parent, who they are married to and a child who is not of age are what they are. */
export const mayTurn = (w: World, personId: Id): boolean => !isParent(w, personId) && !isMarried(w, personId) && !isMinor(w, personId);

/** Whether what somebody holds against the player is enough for a quarrel: something so serious that it would do alone, or more than one thing. */
function isQuarrel(w: World, { notes }: Bond, by: Minds): boolean {
  const against = notes.filter((one) => leftOf(w, one, by) < 0);
  return against.length > 1 || against.some(([, , weight]) => weight <= w.pack.params.bonds.ties.rivalAt);
}

/**
 * `from` keeps in mind something that `to` has done to them or for them today, in the company if there is one. Nothing if either is no
 * person of this world, or no longer alive. Whoever has it about the player, or of whom the player has it, has met them. The same thing done again
 * counts for less each time, for as long as they have the others in mind. An `event` weighs what the life card it comes from says, whole; `part` is how much of
 * the usual weight it has, 1 if not said. Whoever thinks very badly of the player becomes a rival, if it is for something serious or for more than one thing.
 */
export function note(w: World, from: Id, to: Id, kind: NoteKind, companyId?: Id, event?: { weight: number; cardId: string }, part = 1): void {
  const { weights, again } = w.pack.params.bonds;
  if ((event?.weight ?? weights[kind]) === 0 || from === to || !isThere(w, from) || !isThere(w, to) || !countIn(w)) return;
  if (from === w.playerId) meet(w, to);
  if (to === w.playerId) meet(w, from);
  const bond = bondBetween(w, from, to);
  // With so many friends there is no room for somebody new.
  if (bond === null) return;
  const plain = plainMinds(w, from, to);
  const had = bond.notes.reduce((sum, one) => sum + (one[0] === kind ? leftOf(w, one, plain) : 0), 0);
  // Each time a part of the one before: as much as is missing to what they would add up to for ever.
  const weight = event?.weight ?? Math.round(part * (weights[kind] - had * (1 - again)));
  if (weight === 0 || (event === undefined && Math.sign(weight) !== Math.sign(weights[kind]))) return;
  bond.notes.push([kind, w.day, weight, companyId ?? null, ...(event === undefined ? [] : [event.cardId])] as Note);
  tidyNotes(w, from, bond);
  if (to === w.playerId && weight < 0) fallOut(w, from, bond);
}

/** They have met the player where that life card has brought the two together, and it went well: they begin by thinking at least so much of them, as it is and as the player may know it, whatever their characters; and it is that evening that they have in mind. */
export function welcome(w: World, from: Id, cardId: string, least: number): void {
  const me = w.playerId!, thinks = () => Math.min(opinionOf(w, from, me), seenOpinion(w, from)?.value ?? 0), short = least - thinks();
  if (short <= 0) return;
  note(w, from, me, 'event', undefined, { weight: short, cardId });
  const last = w.bonds[from]?.find((bond) => bond.to === me)?.notes.at(-1);
  if (last?.[4] !== cardId) return;
  // Of who is not easy to like the good counts for less.
  while (thinks() < least && last[2] < MOST_WEIGHT) last[2] += 1;
}

/** Whoever holds enough against the player to be a rival is one from today; but not who is what they are whatever they hold (`mayTurn`). */
function fallOut(w: World, from: Id, bond: Bond): void {
  if (bond.tie !== 'rival' && mayTurn(w, from) && isQuarrel(w, bond, plainMinds(w, from, bond.to)) && opinionOf(w, from, bond.to) <= w.pack.params.bonds.ties.rivalAt) setTie(w, from, 'rival', 'affront');
}

/** Who feels left out today of what somebody has left, for the player has had the most: written before the player was who is played (`settleEstate`, estate.ts), they may be a rival only now. Ascending. */
export function slightedToday(w: World): Id[] {
  return whoKnows(w, w.playerId!).filter(({ bond }) => bond.notes.some(([kind, day]) => kind === 'slighted' && day === w.day)).map(({ from, bond }) => {
    fallOut(w, from, bond);
    return from;
  });
}

// ---- What comes of them

/** One of the reasons of an opinion; `character` comes from who they are and not from what has happened, and `kin` from what they are to each other: it never fades. */
export interface OpinionReason { kind: NoteKind | 'character' | 'fame' | 'kin'; value: number; day: Day | null; companyId: Id | null; /** Of an `event`, the life card. */ cardId: string | null }
export interface Opinion {
  /** From -100 to 100, whole: the sum of the reasons. */
  value: number;
  /** The weightiest first, none of 0: how their characters go together, and each note for what is left of it today. */
  reasons: OpinionReason[];
}

/** The nearest whole number, the same for and against, and never the negative zero. */
const whole = (x: number) => Math.sign(x) * Math.round(Math.abs(x)) + 0;

/** How two characters go together: a trait in common or an opposite, and how the other takes people; who has it takes to people more, or less, themself. */
function affinity(w: World, { theirs, others }: Minds): number {
  const { affinity: most } = w.pack.params.bonds;
  const traits = matchOf(w, theirs, others) + Math.sign(leverAmong(w, theirs, 'warmth'));
  return Math.max(-most, Math.min(most, whole(MOST_WEIGHT * leverAmong(w, others, 'warmth') + most * A_TRAIT * traits)));
}

/** How well the characters of somebody and of the player go together, as far as the player may know: what comes of it is shown (R178). */
export const seenAffinity = (w: World, personId: Id): number =>
  (w.playerId === null || !countIn(w) ? 0 : foretelling(w.playerId, () => affinity(w, mindsOf(w, personId, w.playerId!))));

/** What `from` thinks of `to`, with only those traits counted. */
function opinionWith(w: World, from: Id, to: Id, by: Minds): Opinion {
  const notes = w.bonds[from]?.find((bond) => bond.to === to)?.notes ?? [];
  // Of who is easy to like the good counts for more and the bad for less; of who is not, the other way round.
  const warmth = leverAmong(w, by.others, 'warmth');
  const own = to === w.playerId ? bornOrWed(w, from, to) : null;
  const reasons: OpinionReason[] = [
    { kind: 'kin', value: own === null ? 0 : w.pack.params.bonds.kin[own], day: null, companyId: null, cardId: null },
    { kind: 'character', value: affinity(w, by), day: null, companyId: null, cardId: null },
    ...notes.map((one): OpinionReason => {
      const left = leftOf(w, one, by);
      return { kind: one[0], value: whole(left * (1 + Math.sign(left) * warmth)), day: one[1], companyId: one[3], cardId: one[4] ?? null };
    }),
  ];
  // Peace makes up for what was done before it, as far as they still hold it against them, and no more: a quarrel is no way to be liked.
  let forgiven = 0;
  for (const peace of reasons.filter(({ kind }) => kind === 'madePeace')) {
    const against = reasons.reduce((sum, { day, value }) => sum + (day !== null && day <= peace.day! ? Math.max(0, -value) : 0), 0);
    peace.value = Math.min(peace.value, Math.max(0, against - forgiven));
    forgiven += peace.value;
  }
  const byWeight = (a: OpinionReason, b: OpinionReason) => Math.abs(b.value) - Math.abs(a.value) || (b.day ?? 0) - (a.day ?? 0);
  const shown = reasons.sort(byWeight);
  const sum = shown.reduce((total, { value }) => total + value, 0);
  // Nobody thinks better than the best, nor worse than the worst: what is beyond is taken off the lightest that pull that way.
  let beyond = sum - Math.max(-MOST_WEIGHT, Math.min(MOST_WEIGHT, sum));
  for (const reason of [...shown].reverse()) {
    if (Math.sign(reason.value) !== Math.sign(beyond)) continue;
    const off = Math.sign(beyond) * Math.min(Math.abs(beyond), Math.abs(reason.value));
    reason.value -= off;
    beyond -= off;
  }
  const left = shown.filter(({ value }) => value !== 0).sort(byWeight);
  return { value: left.reduce((total, { value }) => total + value, 0), reasons: left };
}

const haveMet = (w: World, personId: Id): boolean =>
  countIn(w) && w.player != null && personId !== w.playerId && isThere(w, personId) && (w.player.met[personId] !== undefined || bornOrWed(w, personId, w.playerId!) === 'child');

/**
 * What somebody thinks of the player, whole, from -100 to 100: what moves what they do. Never to be shown, not even in a word: it counts traits that the player has not
 * discovered (`seenOpinion` is for that, R178). 0 for who has never met them, and of anybody else.
 */
export const opinionOf = (w: World, from: Id, to: Id): number =>
  (to === w.playerId && haveMet(w, from) ? opinionWith(w, from, to, mindsOf(w, from, to)).value : 0);

/**
 * What they thought of the player when the quarter began, by all that had happened until the day before: for an answer that nothing done meanwhile is to change (R216). 0 for who had not
 * met them yet.
 */
export const opinionAtQuarter = (w: World, from: Id): number => opinionAsOf(w, from, quarterStart(w.day));

/** The same on another day of late: by all that had happened until the day before it. */
export function opinionAsOf(w: World, from: Id, day: Day): number {
  const { playerId } = w;
  if (playerId === null || (w.player?.met[from] ?? w.day) >= day) return 0;
  const bonds = (w.bonds[from] ?? []).map((bond) => ({ ...bond, notes: bond.notes.filter(([, noted]) => noted < day) }));
  return opinionOf({ ...w, day, bonds: { ...w.bonds, [from]: bonds } }, from, playerId);
}

/** What that person thinks of the player and why, as far as the player may know: the traits of theirs that the player has not discovered count for nothing here, and nothing says so. Null for who has never met them. */
export function seenOpinion(w: World, personId: Id): Opinion | null {
  if (!haveMet(w, personId)) return null;
  const me = w.playerId!;
  return foretelling(me, () => opinionWith(w, personId, me, mindsOf(w, personId, me)));
}

/** The same, whole, but for what they are to the player by birth or by marriage: what comes of what they have lived, and of what they are like. 0 for who has never met them. */
export const seenFeeling = (w: World, personId: Id): number => (seenOpinion(w, personId)?.reasons ?? []).reduce((sum, { kind, value }) => (kind === 'kin' ? sum : sum + value), 0);

/** Whether what others think of the player counts for nothing now: see `unmoved`. */
let isUnmoved = false;

/** Works something out as if nobody were inclined towards the player one way or the other, nor towards anybody for their families: what that has moved is the difference (sways.ts). */
export function unmoved<T>(work: () => T): T {
  const before = isUnmoved;
  isUnmoved = true;
  try {
    return work();
  } finally {
    isUnmoved = before;
  }
}

/** The parts of the inclination of somebody towards the player, the first two already weighed one against the other: what they think, awe, and what there is between their families (`houseLean`). */
export interface Tilt { opinion: number; awe: number; house: number }
function tiltWith(w: World, holderId: Id, thinks: number): Tilt {
  const { opinion, awe, aweStars } = w.pack.params.bonds.tilt;
  const who = w.companies[holderId]?.ceoId ?? holderId;
  const above = who === w.playerId ? 0 : fameStars(fameOf(w, w.playerId)) - fameStars(fameOf(w, who));
  return { opinion: opinion * thinks / MOST_WEIGHT, awe: awe * Math.max(0, Math.min(1, above / aweStars)), house: who === w.playerId ? 0 : houseLean(w, who, w.playerId!, thinks) };
}

/** The same as far as the player can tell; nothing where relations count for nothing. */
export const seenTilt = (w: World, holderId: Id): Tilt =>
  (countIn(w) ? tiltWith(w, holderId, seenOpinion(w, holderId)?.value ?? 0) : { opinion: 0, awe: 0, house: 0 });

/**
 * How inclined somebody is towards the player, -1..1: what they think of them, how much more famous the player is, and whether their families are allies or at feud. For who has never met them, for a company (by
 * who leads it) and for a fund not the first. 0 towards anybody else, and where relations count for nothing. Never to be shown.
 */
export function tiltOf(w: World, holderId: Id, towards: Id): number {
  const { playerId } = w;
  if (playerId === null || towards !== playerId || holderId === playerId || isUnmoved || !countIn(w)) return 0;
  const { opinion, awe, house } = tiltWith(w, holderId, opinionOf(w, holderId, playerId));
  return Math.max(-1, Math.min(1, opinion + awe + house));
}

/** What somebody thinks of the player as a part of the most, -1..1, with no awe; 0 for a fund or a company. Counts and is told as `tiltOf` is. */
export const likingOf = (w: World, personId: Id): number => (w.playerId === null || isUnmoved ? 0 : opinionOf(w, personId, w.playerId) / MOST_WEIGHT);

/** What there is between their family and that of the player, more than 0 for allies and less at feud: a part of `seenTilt`, for who knows already what they `think`. */
export const houseSeen = (w: World, personId: Id, thinks = 0): number => (countIn(w) ? houseLean(w, personId, w.playerId!, thinks) : 0);

/** Whether who comes to work there comes to the player: they lead the company, or founded it. */
export const isPlayersTeam = (w: World, c: Company): boolean => w.playerId !== null && (c.ceoId === w.playerId || w.player?.founded?.[c.id] !== undefined);

/** How inclined somebody is to work for the player, -1..1, as far as the player can tell: who would come, and for how much, is told beforehand. */
export const likingSeen = (w: World, personId: Id): number => (w.playerId === null ? 0 : foretelling(w.playerId, () => tiltOf(w, personId, w.playerId!)));

/**
 * What that inclination adds to one of the things it moves (`BondParams.moves`), in the company. Towards anybody but the player nobody's opinion is kept: there who is
 * easy to get on with, or is not, stands for it (`warmth`), as it does for the player in what is thought of them; and what there is between their families counts among them too.
 */
export const leansTowards = (w: World, holderId: Id, towards: Id, what: 'vote' | 'resign', companyId: Id): number =>
  (towards === w.playerId ? w.pack.params.bonds.moves[what] * tiltOf(w, holderId, towards) : leverOf(w, towards, 'warmth', companyId) + (isUnmoved ? 0 : w.pack.params.bonds.moves[what] * houseLean(w, holderId, towards)));

// ---- Ties

/** How time together makes friends; those of a game begun before it did are not in its pack. */
export const friendsByTime = (w: World): { opinion: number; chance: number; cold: number } => w.pack.params.bonds.ties.byTime ?? FRIENDS_BY_TIME;

/** What somebody thinks of the player as whoever sees them often does: what their characters take away counts for a part (`cold`). With an opinion as the player sees it, what they see. */
const asOneSeen = (w: World, { value, reasons }: Opinion): number => {
  const { value: character } = reasons.find(({ kind }) => kind === 'character') ?? { value: 0 };
  return value - Math.min(0, character) * (1 - friendsByTime(w).cold);
};
/** The same of what they really think: what makes a friend by time, and keeps one. */
export const familiarOpinion = (w: World, personId: Id): number =>
  (haveMet(w, personId) ? asOneSeen(w, opinionWith(w, personId, w.playerId!, mindsOf(w, personId, w.playerId!))) : 0);
export const familiarSeen = (w: World, personId: Id): number => {
  const opinion = seenOpinion(w, personId);
  return opinion === null ? 0 : asOneSeen(w, opinion);
};

/** The most that time together comes to, for who sees the player as often as may be asked, one time after the other. */
const mostByTime = ({ years, weights, again }: BondParams, restMonths: number): number => {
  const times: [at: number, weight: number][] = [];
  let most = 0;
  for (let at = 0; at < 2 * years.timeTogether; at += restMonths / 12) {
    const had = times.reduce((sum, [then, weight]) => sum + weight * Math.max(0, 1 - (at - then) / years.timeTogether), 0);
    const weight = Math.max(0, Math.round(weights.timeTogether - had * (1 - again)));
    times.push([at, weight]);
    most = Math.max(most, had + weight);
  }
  return most;
};
/** Below such a part of the opinion that is enough, time together seldom makes a friend: one time in two at the most, of when it is enough. */
const SELDOM = 0.7;

/**
 * Whether time together would seldom make a friend of that person, for how the two are: what it may come to at best, with all else there is between them today, is far from enough, and it is
 * their characters that take it away. As far as the player may know: the traits of theirs that the player has not discovered count for nothing, and nothing says so.
 */
export function isUnlike(w: World, personId: Id): boolean {
  if (w.playerId === null || !countIn(w)) return false;
  const { cold, opinion } = friendsByTime(w), against = seenAffinity(w, personId);
  if (against >= 0) return false;
  const warmth = leverAmong(w, traitsOf(w, w.playerId), 'warmth');
  const others = (seenOpinion(w, personId)?.reasons ?? []).reduce((sum, { kind, value }) => (kind === 'character' || kind === 'timeTogether' ? sum : sum + value), 0);
  const { bonds } = w.pack.params;
  return others + cold * against + mostByTime(bonds, bonds.gestures.restMonths) * (1 + warmth) < SELDOM * opinion;
}

/**
 * Why a tie began or ended; `died`: with who had it; `affront`: something the player did against them; `cooled`: they no longer think well of the player;
 * `learnt`: there is nothing left to teach.
 */
export type TieWhy = 'card' | 'gesture' | 'died' | 'affront' | 'cooled' | 'learnt';

const bondWithPlayer = (w: World, personId: Id): Bond | undefined =>
  (w.playerId === null ? undefined : w.bonds[personId]?.find(({ to }) => to === w.playerId));

/** What that person is to the player, since when, and what they teach them or learn; null for nothing. */
export function tieWith(w: World, personId: Id): { tie: Tie; since: Day; teaches?: Ability } | null {
  const bond = bondWithPlayer(w, personId);
  if (bond?.tie === undefined) return null;
  return { tie: bond.tie, since: bond.tieSince!, ...(bond.teaches !== undefined && { teaches: bond.teaches }) };
}

const REVERSE: Record<Tie, Tie> = { friend: 'friend', rival: 'rival', mentor: 'pupil', pupil: 'mentor' };

/** The ties of anybody, seen from them, by ascending id of the other: all of them are with the player. */
export function tiesOf(w: World, personId: Id): { personId: Id; tie: Tie }[] {
  if (personId !== w.playerId) {
    const theirs = tieWith(w, personId);
    return theirs === null || w.playerId === null ? [] : [{ personId: w.playerId, tie: REVERSE[theirs.tie] }];
  }
  return Object.keys(w.bonds).map(Number).flatMap((id) => {
    const theirs = tieWith(w, id);
    return theirs === null ? [] : [{ personId: id, tie: theirs.tie }];
  });
}

export const hasMentor = (w: World): boolean => w.playerId !== null && tiesOf(w, w.playerId).some(({ tie }) => tie === 'mentor');

const tellTie = (w: World, personId: Id, tie: Tie, how: 'made' | 'ended', why: TieWhy): void =>
  addWorkNews(w, { kind: 'tieChanged', companyId: null, personId, data: { tie, how, why } }, true);

const isLesson = (tie: Tie | null | undefined): boolean => tie === 'mentor' || tie === 'pupil';

/**
 * That person becomes something to the player, or nothing any more if `tie` is null, and the player is told. Only one mentor at a time. A friend who
 * teaches the player, or learns from them, is a friend all the while: that is not told as an end, and is what they are again afterwards, unless they fell out. Whether it
 * did; whether they may, by what they think of each other, is for who asks (`params.bonds.ties`).
 */
export function setTie(w: World, personId: Id, tie: Tie | null, why: TieWhy, teaches?: Ability): boolean {
  const { playerId } = w;
  if (playerId === null || personId === playerId || !isThere(w, personId) || !countIn(w)) return false;
  const before = tieWith(w, personId);
  if (before?.tie === (tie ?? undefined) || (tie === 'mentor' && hasMentor(w))) return false;
  const bond = bondBetween(w, personId, playerId);
  if (bond === null) return false;
  if (tie === 'friend' && isLesson(before?.tie)) {
    if (bond.friendSince !== undefined) return false;
    bond.friendSince = w.day;
    tellTie(w, personId, 'friend', 'made', why);
    return true;
  }
  const friendSince = before?.tie === 'friend' ? before.since : bond.friendSince;
  delete bond.tie;
  delete bond.tieSince;
  delete bond.teaches;
  delete bond.friendSince;
  const staysFriend = friendSince !== undefined && isLesson(tie);
  if (before !== null && !(staysFriend && before.tie === 'friend')) tellTie(w, personId, before.tie, 'ended', why);
  if (tie === null) {
    if (friendSince !== undefined && isLesson(before?.tie) && why !== 'cooled') Object.assign(bond, { tie: 'friend', tieSince: friendSince });
    return true;
  }
  Object.assign(bond, { tie, tieSince: w.day, ...(isLesson(tie) && teaches !== undefined && { teaches }), ...(staysFriend && { friendSince }) });
  meet(w, personId);
  tellTie(w, personId, tie, 'made', why);
  return true;
}

/** What is added to what somebody learns in that ability by having somebody who teaches it, as a part of it: `learn` (abilities.ts) asks. Of the player their mentor, of a pupil the player. */
export function mentorHelp(w: World, personId: Id, ability: Ability): number {
  if (w.playerId === null || !countIn(w)) return 0;
  const isHelped = personId === w.playerId
    ? tiesOf(w, personId).some((one) => one.tie === 'mentor' && tieWith(w, one.personId)!.teaches === ability)
    : bondWithPlayer(w, personId)?.tie === 'pupil' && bondWithPlayer(w, personId)!.teaches === ability;
  return isHelped ? w.pack.params.bonds.ties.mentorHelp : 0;
}

/** Who has known the family of that person for years, by ascending id: the only thing of what others keep in mind that they are told. */
export const familyFriendsOf = (w: World, personId: Id): Id[] =>
  Object.keys(w.bonds).map(Number).filter((from) => isFamilyFriend(w, from, personId));

export const isFamilyFriend = (w: World, from: Id, to: Id): boolean =>
  w.bonds[from]?.some((bond) => bond.to === to && bond.notes.some(([kind]) => kind === 'familyFriend')) ?? false;

/** Somebody has died, or is no longer in the world: nobody keeps them in mind, nor do they anybody, and what the player had discovered of them goes. */
export function closeBondsOf(w: World, personId: Id): void {
  // Of who is played, only once somebody else is: what was thought of them says who will know their heir (`handOnContacts`).
  if (personId === w.playerId) return;
  const lost = tieWith(w, personId);
  if (lost !== null && !w.player!.gameOver) tellTie(w, personId, lost.tie, 'ended', 'died');
  delete w.bonds[personId];
  delete w.player?.knownTraits[personId];
  for (const key in w.bonds) {
    const from = Number(key);
    if (!w.bonds[from]!.some(({ to }) => to === personId)) continue;
    const left = w.bonds[from]!.filter(({ to }) => to !== personId);
    if (left.length === 0) delete w.bonds[from];
    else w.bonds[from] = left;
  }
}

/** What each of those who have met the player thinks of them, as far as the player may know. */
export const opinionsOfPlayer = (w: World): Map<Id, number> =>
  new Map(Object.keys(w.player?.met ?? {}).map(Number).flatMap((id) => { const value = seenOpinion(w, id)?.value; return value === undefined ? [] : [[id, value] as const]; }));

/**
 * Who thought well enough of who was played before, or was as much against them, knows the heir from today, and has a part of that in mind (`heirOf`): no more people than may have the player in mind, those
 * who thought most of it first, and none in the place of who the heir knew already. Not their relatives, who know them well enough. Returns how many they are.
 */
export function handOnContacts(w: World, beforeId: Id, opinions: ReadonlyMap<Id, number>): number {
  const { contactsFrom, contactsPart, contactsMost } = w.pack.params.estate.passage;
  const me = w.playerId!;
  if (!countIn(w)) return 0;
  const known = new Set(whoKnows(w, me).map(({ from }) => from));
  const mayCome = [...opinions].filter(([id, value]) => Math.abs(value) >= contactsFrom && id !== me && id !== beforeId && isThere(w, id) && relationOf(w, me, id) === null)
    .sort(([a, x], [b, y]) => Math.abs(y) - Math.abs(x) || a - b);
  let passed = 0;
  for (const [id, value] of mayCome) {
    if (!known.has(id) && known.size >= w.pack.params.bonds.people) break;
    const bond = bondBetween(w, id, me);
    const weight = Math.sign(value) * Math.min(contactsMost, Math.round(Math.abs(value) * contactsPart));
    if (bond === null || weight === 0) continue;
    known.add(id);
    meet(w, id);
    bond.notes.push(['heirOf', w.day, weight, null]);
    tidyNotes(w, id, bond);
    passed += 1;
  }
  return passed;
}

/** Whoever was something to that person, who is played no more, is so no longer: ties are of who is played alone. What they think of them stays. */
export function loosenTies(w: World, personId: Id): void {
  for (const key in w.bonds) for (const bond of w.bonds[key]!) {
    if (bond.to !== personId) continue;
    for (const field of ['tie', 'tieSince', 'teaches', 'friendSince'] as const) delete bond[field];
  }
}

/** What must hold of them: only between people who are alive, each once. And the same of those whose traits the player knows. */
export function checkBonds(w: World, report: (problem: string) => void): void {
  for (const [key, bonds] of Object.entries(w.bonds)) {
    // Who is played may be dead for some hours, or for good with nobody left (`World.passing`, `Dynasty.ended`).
    if (!isThere(w, Number(key)) && Number(key) !== w.playerId) report(`bonds of person ${key}: dead or missing`);
    if (bonds.length === 0 || bonds.length > MOST_BONDS) report(`bonds of person ${key}: ${bonds.length} of them`);
    if (new Set(bonds.map(({ to }) => to)).size < bonds.length) report(`bonds of person ${key}: two with the same person`);
    if (Number(key) === w.playerId && bonds.some(({ tie }) => tie !== undefined)) report('bonds of the player: a tie, which only the others keep');
    for (const { to } of bonds) if (to === Number(key) || (!isThere(w, to) && to !== w.playerId)) report(`bond of person ${key} with ${to}: with themself, or dead or missing`);
  }
  if (w.playerId !== null) {
    const about = whoKnows(w, w.playerId);
    if (about.length > w.pack.params.bonds.people) report(`${about.length} people keep the player in mind`);
    if (about.filter(({ bond }) => bond.tie === 'mentor').length > 1) report('the player has more than one mentor');
  }
  for (const key in w.player?.knownTraits) {
    if (Number(key) === w.playerId || !isThere(w, Number(key))) report(`knownTraits of person ${key}: the player, or dead or missing`);
  }
}
