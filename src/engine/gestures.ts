/** What the player may ask of somebody they know, or of somebody who knows whom they want to meet; what it takes; and what they answer. And when what came of it ends. */
import { familiarOpinion, familiarSeen, friendsByTime, hasMentor, isUnlike, note, opinionOf, seenOpinion, setTie, tiesOf, tieWith } from './bonds';
import { addMonths, isoFromDay, monthsBetween, yearsBetween } from './calendar';
import { meet } from './careers';
import { abilityStars } from './knowledge';
import type { StarRange } from './knowledge';
import { isMinor, relationOf } from './kin';
import { balance, transfer } from './ledger';
import { personName } from './people';
import { hash01 } from './rng';
import { rolesOf } from './roles';
import { countIn } from './traits';
import { ABILITIES, GESTURE_KINDS, WORLD } from './types';
import type { Ability, Cents, CommandResult, GestureBlock, GestureCommand, GestureKind, Id, World } from './types';
import { addWorkNews } from './workIds';

/** Keeps these draws apart from the others that start from an id. */
const GESTURE_DRAW = 32;
/** Among those draws, that of whether time together makes a friend: apart from those of who says yes (`GESTURE_KINDS`). */
const FRIEND_DRAW = 10;
/** How likely a yes is from who thinks nothing of the player, and how much more for each point of opinion. */
const YES: Record<GestureKind, number> = { time: 0.75, peace: 0.8, mentor: 0.3, introduction: 0.5 };
const A_POINT = 0.01;
/** Nobody is sure to say yes, nor to say no. */
const [LEAST, MOST] = [0.05, 0.95];
const LIKELY = 0.7, OPEN = 0.4;

/** `rare`: as `unlike`, of who has a real name, of whom it is not said for what (views/life.ts). */
export type Friendship = 'unlike' | 'rare' | 'distant' | 'recent' | 'possible' | 'spread' | 'near';

/** Something the player may ask of somebody today, or why not; said to them whole, but for how it is likely to end, in a word. */
export interface Gesture {
  how: GestureKind;
  /** As in `GestureCommand`. */
  ability: Ability | null;
  via: Id | null;
  cost: Cents;
  /** Points of attention, for so many months. */
  attention: number;
  months: number;
  likely: 'likely' | 'open' | 'risky';
  block: GestureBlock | 'insufficientCash' | null;
}

/** The chance of a yes from who thinks that of the player. Nobody takes as a pupil somebody they do not think well of. */
function chanceOf(w: World, how: GestureKind, opinion: number): number {
  if (how === 'mentor' && opinion < w.pack.params.bonds.ties.mentorFrom) return 0;
  return Math.max(LEAST, Math.min(MOST, YES[how] + A_POINT * opinion));
}

const seenBy = (w: World, personId: Id): number => seenOpinion(w, personId)?.value ?? 0;

/** Whether there is something to make peace about: they are rivals, or what the player has done weighs against them more than for them. */
const areAtOdds = (w: World, personId: Id): boolean => tieWith(w, personId)?.tie === 'rival'
  || (seenOpinion(w, personId)?.reasons ?? []).reduce((sum, { kind, value }) => sum + (kind === 'character' || kind === 'kin' ? 0 : value), 0) < 0;

/** Who may introduce the player to that person: somebody the player has met who works or sits with them, the one who seems to think best of the player among those not asked lately. */
function introducerTo(w: World, personId: Id): Id | null {
  const beside = new Set<Id>();
  for (const { companyId, kind } of rolesOf(w, personId)) {
    const c = w.companies[companyId];
    if (c === undefined || kind === 'shareholder') continue;
    beside.add(c.ceoId);
    for (const exec of Object.values(c.execs)) if (exec !== null) beside.add(exec.personId);
    for (const seat of c.board?.seats ?? []) beside.add(seat.personId);
  }
  const rank = (id: Id) => seenBy(w, id) - (askedLately(w, id) ? 1_000 : 0);
  return [...beside].filter((id) => id !== personId && w.player!.met[id] !== undefined && w.persons[id]?.deathDay === null)
    .sort((a, b) => rank(b) - rank(a) || a - b)[0] ?? null;
}

function askedLately(w: World, personId: Id): boolean {
  const last = w.player!.favours[personId];
  return last !== undefined && monthsBetween(last, w.day) < w.pack.params.bonds.gestures.restMonths;
}

const monthOf = (day: number) => isoFromDay(day).slice(0, 7);

function hasAskedEnough(w: World): boolean {
  const thisMonth = Object.values(w.player!.favours).filter((day) => monthOf(day) === monthOf(w.day));
  return thisMonth.length >= w.pack.params.bonds.gestures.aMonth;
}

/** `asked`: who is to say yes or no, or null if there is nobody. */
function gesture(w: World, how: GestureKind, asked: Id | null, ability: Ability | null, why: GestureBlock | null): Gesture {
  const { lifestyle } = w.player!;
  const { cost: costs, attention, months } = w.pack.params.bonds.gestures.each[how];
  const cost = costs[lifestyle];
  const chance = asked === null ? 0 : chanceOf(w, how, seenBy(w, asked));
  const block = why ?? (asked !== null && askedLately(w, asked) ? 'askedLately' : hasAskedEnough(w) ? 'enoughThisMonth' : cost > balance(w, w.playerId!) ? 'insufficientCash' : null);
  return { how, ability, via: how === 'introduction' ? asked : null, cost, attention, months, likely: chance >= LIKELY ? 'likely' : chance >= OPEN ? 'open' : 'risky', block };
}

const mid = ({ low, high }: StarRange) => (low + high) / 2;
/** How many stars that person is above the player in that ability, as far as the player can see: never by what is not to be told. */
const starsOverPlayer = (w: World, personId: Id, ability: Ability): number =>
  mid(abilityStars(w, w.playerId!, personId, ability)) - mid(abilityStars(w, w.playerId!, w.playerId!, ability));

function lessons(w: World, personId: Id): Gesture[] {
  const { mentorStars } = w.pack.params.bonds.ties;
  const able = w.pack.params.abilities.grows ? ABILITIES.filter((ability) => starsOverPlayer(w, personId, ability) >= mentorStars) : [];
  if (able.length === 0) return [gesture(w, 'mentor', personId, null, 'nothingToTeach')];
  return able.map((ability) => gesture(w, 'mentor', personId, ability, hasMentor(w) ? 'hasMentor' : null));
}

/**
 * What the player may ask of that person, in the order of `GESTURE_KINDS`, a lesson for each ability they are good enough at; of somebody they have never met only that
 * others introduce them. None of the dead, of themself, of who is not of age, and where relations count for nothing.
 */
export function gesturesFor(w: World, personId: Id): Gesture[] {
  const { player } = w;
  if (player == null || player.gameOver || !countIn(w) || personId === w.playerId || w.persons[personId]?.deathDay !== null || isMinor(w, personId)) return [];
  const hasMet = player.met[personId] !== undefined;
  return GESTURE_KINDS.flatMap((how): Gesture[] => {
    if (how === 'introduction') {
      if (hasMet) return [];
      const via = introducerTo(w, personId);
      return [gesture(w, how, via, null, via === null ? 'noWay' : null)];
    }
    if (!hasMet) return [];
    if (how === 'mentor') return lessons(w, personId);
    return [gesture(w, how, personId, null, how === 'peace' && !areAtOdds(w, personId) ? 'noQuarrel' : null)];
  });
}

/** Whether they say yes: the same answer for the whole month, however many times the game is opened again. */
function saysYes(w: World, asked: Id, how: GestureKind): boolean {
  const month = monthsBetween(w.startDay, w.day);
  return hash01(w.seed, asked, GESTURE_DRAW, GESTURE_KINDS.indexOf(how), month) < chanceOf(w, how, opinionOf(w, asked, w.playerId!));
}

/** Whether they have known each other long enough, and think well enough of the player, to be friends. */
function becomesFriend(w: World, personId: Id): boolean {
  const { friendFrom, friendYears } = w.pack.params.bonds.ties;
  // Of their own family they are what they are, and that says more.
  const relation = relationOf(w, w.playerId!, personId);
  if (!(relation === null || relation === 'former') || yearsBetween(w.player!.met[personId]!, w.day) < friendYears) return false;
  if (opinionOf(w, personId, w.playerId!) >= friendFrom) return true;
  // Or for who has insisted: seeing one or two people often, and not everybody now and then.
  const { opinion: enough, chance } = friendsByTime(w);
  const part = Math.max(0, Math.min(1, familiarOpinion(w, personId) / enough));
  return hash01(w.seed, personId, GESTURE_DRAW, FRIEND_DRAW, monthsBetween(w.startDay, w.day)) < (chance * part ** 2) / seenThisYear(w);
}

/** With how many people the player has spent time in the last year, today's included; but for `butFor`. */
const seenThisYear = (w: World, butFor?: Id): number => Object.entries(w.bonds)
  .filter(([id, bonds]) => Number(id) !== butFor && bonds.some(({ to, notes }) => to === w.playerId && notes.some(([kind, day]) => kind === 'timeTogether' && w.day - day < 365))).length;

/** Below such a part of the opinion that is enough, a friendship is said to be far: a quarter as likely each time, or less. */
const HARDLY = 0.5;
/** Whoever sees so many others is said to see many: a friendship is then a third as likely, or less. */
const MANY_OTHERS = 2;
/**
 * How near time together is to make a friend of somebody (`becomesFriend`), as far as the player can tell: for how the two are it seldom would (`isUnlike`); they do not think well enough of the player; have known them for too short a while; may
 * become one each time, or as well, but the player sees many; or a yes is enough. Null of who is one already, of a rival, and of who can be none.
 */
export function friendshipSeen(w: World, personId: Id): Friendship | null {
  const met = w.player?.met[personId], tie = tieWith(w, personId)?.tie;
  const relation = relationOf(w, w.playerId!, personId);
  if (met === undefined || tie === 'friend' || tie === 'rival' || (relation !== null && relation !== 'former')) return null;
  const { friendFrom, friendYears } = w.pack.params.bonds.ties, opinion = seenBy(w, personId);
  if (isUnlike(w, personId)) return 'unlike';
  if (familiarSeen(w, personId) < HARDLY * friendsByTime(w).opinion) return 'distant';
  if (yearsBetween(met, w.day) < friendYears) return 'recent';
  if (opinion >= friendFrom) return 'near';
  return seenThisYear(w, personId) >= MANY_OTHERS ? 'spread' : 'possible';
}

/** Asks it, and tells the player what they answer (`approached`). A no costs neither money nor time, but they are not to be asked again for a while. */
export function carryOutGesture(w: World, playerId: Id, cmd: GestureCommand): CommandResult {
  const { personId, how, ability, via } = cmd;
  if (w.persons[personId]?.deathDay !== null) return { ok: false, error: 'notFound' };
  const chosen = gesturesFor(w, personId).find((one) => one.how === how && one.ability === ability && (one.via === via || one.block === 'noWay'));
  if (chosen === undefined) {
    if (how === 'introduction') return { ok: false, error: w.player!.met[personId] !== undefined ? 'noWay' : 'termsChanged' };
    return { ok: false, error: how === 'mentor' ? 'nothingToTeach' : 'notAllowed' };
  }
  const { block, cost, attention, months } = chosen;
  if (block !== null) return { ok: false, error: block };
  if (cost !== cmd.cost) return { ok: false, error: 'termsChanged' };
  const player = w.player!;
  const asked = via ?? personId;
  const yes = saysYes(w, asked, how);
  player.favours[asked] = w.day;
  addWorkNews(w, {
    kind: 'approached', companyId: null, personId,
    data: { ask: how, result: yes ? 'yes' : 'no', ...(ability !== null && { ability }), ...(yes && cost > 0 && { spent: cost }), ...(via !== null && { viaId: via, via: personName(w, via) ?? '' }) },
  }, true);
  if (!yes) return { ok: true };
  transfer(w, playerId, WORLD, cost, 'life');
  player.lifeBusy.push({ points: attention, until: addMonths(w.day, months), defId: null, personId });
  if (how === 'introduction') meet(w, personId);
  if (how === 'mentor') setTie(w, personId, 'mentor', 'gesture', ability!);
  if (how === 'peace') {
    note(w, personId, playerId, 'madePeace');
    if (tieWith(w, personId)?.tie === 'rival') setTie(w, personId, null, 'gesture');
  }
  if (how === 'time') {
    note(w, personId, playerId, 'timeTogether');
    if (tieWith(w, personId)?.tie !== 'rival' && becomesFriend(w, personId)) setTie(w, personId, 'friend', 'gesture');
  }
  return { ok: true };
}

/** On the first of each month: who no longer thinks well of the player is a friend no more, nor teaches them, nor learns from them; and lessons end once there is nothing left to teach. */
export function stepTies(w: World): void {
  if (w.playerId === null || w.player === null || w.player.gameOver || !countIn(w)) return;
  for (const { personId, tie } of tiesOf(w, w.playerId)) {
    if (tie === 'rival') continue;
    const teaches = tieWith(w, personId)!.teaches;
    if ((tie === 'friend' ? familiarOpinion(w, personId) : opinionOf(w, personId, w.playerId)) < 0) setTie(w, personId, null, 'cooled');
    else if (teaches !== undefined && (tie === 'mentor' ? 1 : -1) * starsOverPlayer(w, personId, teaches) <= 0) setTie(w, personId, null, 'learnt');
  }
}
