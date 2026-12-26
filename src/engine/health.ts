/**
 * The health of the player and of who lives with them: what they feel, how they are looked after, and how it ends. And the signs that come before a relative who lives apart dies.
 *
 * The household does not take the draw of each 1 January (people.ts), or somebody would be taken from one day to the next. For each month there is a draw of its own, by `hash01`
 * from the seed, the id and the month, with the chance that the table of mortality gives to that age: whoever it falls on is seriously ill for some months before, then very ill for
 * some more, and dies in that month. So the table is that of everybody, no death comes without its signs, and a reload changes nothing. Now and then somebody is as ill
 * and heals: nobody can tell the two apart, and care decides for some of those who would have died. In this delivery the player always heals: they may die once there are wills (4C).
 */
import { addMonths, yearsBetween, ymd } from './calendar';
import { setExtra } from './columns';
import { tellFamily } from './household';
import { householdOf, isMinor, isTold, sharesFamily, spouseOf, stepsFrom } from './kin';
import { HEALTH_DRAW, isKinId } from './kinIds';
import { balance } from './ledger';
import { diesInYear, yearlyMortality } from './people';
import { hash01 } from './rng';
import { attentionOf } from './roles';
import { countIn } from './traits';
import type { Cents, CommandResult, ConditionId, Day, ErrorCode, HealthCommand, Id, Ill, World } from './types';

const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** Which draw of somebody's health is which. */
const DIES = 0, LASTS = 1, SAVED = 2, HEALS = 3, MILD = 4, AILMENT = 5, FAR = 6;
/** A serious illness that heals is as common as death at that age, and more by what the pack says: up to this in a year. */
const MOST_SCARES = 0.3;
/** Nobody is seriously ill all the time: of the player, who heals each time, no more than this chance in a year, however old they are. */
const MOST_OF_PLAYER = 0.2;
/** Of a relative who lives apart, how often somebody is as ill and heals, for each time that somebody dies. */
const HEALED_FOR_EACH = 0.8;
/** From how far a relative's illness is news: a parent, a child, a brother or sister, who they have married. */
const NEWS_STEPS = 2;
/** The month in which the signs of who dies on the next 1 January are felt: half a year before. */
const SIGN_MONTH = 7;

const goesOn = (w: World): boolean => w.player != null && !w.player.gameOver && countIn(w);
/** Months are counted from the first of all, each with draws of its own. */
const monthOf = (day: Day): number => {
  const { y, m } = ymd(day);
  return 12 * y + m - 1;
};
const inAMonth = (yearly: number): number => 1 - (1 - Math.min(1, yearly)) ** (1 / 12);
const drawOf = (w: World, id: Id, ...which: number[]): number => hash01(w.seed, id, HEALTH_DRAW, ...which);
const within = ([least, most]: readonly [number, number], u: number): number => least + Math.floor(u * (most - least + 1));
const ageOn = (w: World, id: Id, day: Day): number => yearsBetween(w.persons[id]!.birthDay, day);

/** How much sooner illness comes to who has had more to do than anybody can for much of their life: nothing for the others. */
function strainOn(w: World, id: Id): number {
  const { months, most } = w.pack.params.health.strain;
  // Twenty times as long as it takes to be tired: all of it.
  return id !== w.playerId ? 1 : 1 + most * Math.min(1, (w.player?.strain?.inAll ?? 0) / (20 * months));
}

/** Whether the draw of the month that begins on that day falls on them; and then how many months they are seriously ill before, and very ill after that. */
export function endIn(w: World, id: Id, day: Day): { serious: number; last: number } | null {
  const { conditions, oldFrom, old } = w.pack.params.health;
  const age = ageOn(w, id, day), month = monthOf(day);
  const yearly = Math.min(1, yearlyMortality(w, age) * strainOn(w, id));
  if (drawOf(w, id, DIES, month) >= inAMonth(id === w.playerId ? Math.min(MOST_OF_PLAYER, yearly) : yearly)) return null;
  const { serious, lastStretch } = age >= oldFrom ? old : { serious: conditions.serious.months, lastStretch: conditions.lastStretch.months };
  return { serious: within(serious, drawOf(w, id, LASTS, month, 0)), last: within(lastStretch, drawOf(w, id, LASTS, month, 1)) };
}

/** How far ahead the months are to be looked at. */
function monthsAhead(w: World): number {
  const { conditions: { serious, lastStretch }, old } = w.pack.params.health;
  return Math.max(serious.months[1] + lastStretch.months[1], old.serious[1] + old.lastStretch[1]);
}

const illsOf = (w: World, id: Id): readonly Ill[] => w.persons[id]?.ills ?? [];
const has = (w: World, id: Id, which: ConditionId): Ill | undefined => illsOf(w, id).find((ill) => ill.id === which);
const isGrave = ({ id }: Pick<Ill, 'id'>): boolean => id === 'serious' || id === 'lastStretch';

function setIlls(w: World, id: Id, ills: readonly Ill[]): void {
  setExtra(w.persons[id]!, 'ills', ills.length === 0 ? undefined : [...ills]);
}
const tell = (w: World, id: Id, condition: ConditionId, how: 'began' | 'over'): void =>
  tellFamily(w, 'healthChanged', id, { condition, how, ...(id === w.playerId && { mine: 1 as const }) });

/** `isNews`: whether the player is told; the rest shows on their card. */
function begin(w: World, id: Id, which: ConditionId, months: number | null, care: Pick<Ill, 'care' | 'chosen'> = { care: 0 }, isNews = true): void {
  setIlls(w, id, [...illsOf(w, id), { id: which, since: w.day, until: months === null ? null : addMonths(w.day, months), ...care }]);
  if (isNews) tell(w, id, which, 'began');
}
function end(w: World, id: Id, ill: Ill, isNews = true): void {
  setIlls(w, id, illsOf(w, id).filter((one) => one !== ill));
  if (isNews) tell(w, id, ill.id, 'over');
}

/** So many months in a row with more to do than anybody can make the player tired, until they slow down. What illness itself takes of their time is not what they have to do. */
function stepStrain(w: World, me: Id): void {
  const player = w.player!;
  const isOver = attentionOf(w, me) - healthAttention(w, me) > w.pack.params.team.attentionLimit;
  if (isOver) player.strain = { inARow: (player.strain?.inARow ?? 0) + 1, inAll: (player.strain?.inAll ?? 0) + 1 };
  else if (player.strain !== undefined) player.strain.inARow = 0;
  const tired = has(w, me, 'tired');
  if (tired === undefined && (player.strain?.inARow ?? 0) >= w.pack.params.health.strain.months) begin(w, me, 'tired', null);
  else if (tired !== undefined && !isOver) end(w, me, tired);
}

/** What does not kill: a slight illness that always heals, and what comes with the years and stays. */
function stepSlight(w: World, id: Id): void {
  const { mild, ailment } = w.pack.params.health.conditions;
  const age = ageOn(w, id, w.day), month = monthOf(w.day);
  const ill = has(w, id, 'mild');
  if (ill !== undefined && ill.until! <= w.day) end(w, id, ill);
  else if (ill === undefined && age >= mild.fromAge && drawOf(w, id, MILD, month) < inAMonth(mild.perYear)) begin(w, id, 'mild', within(mild.months, drawOf(w, id, MILD, month, 1)));
  const ailments = illsOf(w, id).filter((one) => one.id === 'ailment').length;
  if (age >= ailment.fromAge && ailments < ailment.most && drawOf(w, id, AILMENT, month) < inAMonth(ailment.perYear)) begin(w, id, 'ailment', null);
}

/** The months are over: they heal; or, if the draw of a month to come falls on them and care has not saved them, they are very ill until then. */
function decide(w: World, id: Id, ill: Ill): void {
  for (let months = 1; months <= monthsAhead(w); months++) {
    if (endIn(w, id, addMonths(w.day, months))?.last !== months) continue;
    if (id === w.playerId || drawOf(w, id, SAVED, monthOf(w.day)) >= w.pack.params.health.care[ill.care].last) break;
    setIlls(w, id, illsOf(w, id).filter((one) => one !== ill));
    begin(w, id, 'lastStretch', months, { care: ill.care, ...(ill.chosen === true && { chosen: true as const }) });
    return;
  }
  end(w, id, ill);
}

/** A serious illness of who lives with the player, or of the player: when it begins, and how it ends. True if they die today. */
function stepSerious(w: World, id: Id): boolean {
  const { conditions: { serious }, old, oldFrom } = w.pack.params.health;
  const last = has(w, id, 'lastStretch');
  if (last !== undefined) return last.until! <= w.day;
  const ill = has(w, id, 'serious');
  if (ill !== undefined && ill.until! <= w.day) {
    decide(w, id, ill);
    return false;
  }
  let isComing = false;
  for (let months = monthsAhead(w); months > 0; months--) {
    const one = endIn(w, id, addMonths(w.day, months));
    if (one === null) continue;
    isComing = true;
    if (one.serious + one.last !== months) continue;
    // Whoever is ill already goes on being ill until then.
    if (ill !== undefined) setIlls(w, id, illsOf(w, id).map((other) => (other === ill ? { ...ill, until: addMonths(w.day, one.serious) } : other)));
    else begin(w, id, 'serious', one.serious);
    return false;
  }
  const age = ageOn(w, id, w.day), month = monthOf(w.day);
  if (ill !== undefined || isComing || age < serious.fromAge) return false;
  const yearly = Math.min(id === w.playerId ? MOST_OF_PLAYER : MOST_SCARES, serious.perYear + yearlyMortality(w, age));
  if (drawOf(w, id, HEALS, month) < inAMonth(yearly)) begin(w, id, 'serious', within(age >= oldFrom ? old.serious : serious.months, drawOf(w, id, HEALS, month, 1)));
  return false;
}

/**
 * The relatives who live apart, whose year is drawn on each 1 January with a draw of their own (`stepPeopleYear`), which can be read before the day comes: half a year before,
 * who will die is seriously ill, and now and then somebody else who heals. In a game begun before families only who has come into the world since: the others go on as they did.
 */
function stepApart(w: World): void {
  const { m, y } = ymd(w.day);
  if (m !== SIGN_MONTH && m !== 1) return;
  const home = new Set(householdOf(w));
  for (const [id, steps] of stepsFrom(w, w.playerId!, Infinity)) {
    if (w.persons[id]?.deathDay !== null || home.has(id) || isMinor(w, id) || !isTold(w, id)) continue;
    if (!isKinId(id) && (!sharesFamily(w, id) || w.pack.params.dynasty.reach !== 'world')) continue;
    const ill = has(w, id, 'serious');
    if (m === 1) {
      // Today is the day: who does not die of it has healed.
      if (ill !== undefined && !diesInYear(w, id, w.day)) end(w, id, ill, steps <= NEWS_STEPS);
      continue;
    }
    const months = 13 - SIGN_MONTH, theDay = addMonths(w.day, months);
    const heals = drawOf(w, id, FAR, y) < HEALED_FOR_EACH * yearlyMortality(w, ageOn(w, id, theDay));
    if (ill === undefined && (heals || diesInYear(w, id, theDay))) begin(w, id, 'serious', months, undefined, steps <= NEWS_STEPS);
  }
}

/**
 * Whether their death is for `stepHealthMonth` to decide, with a sign long before, and not for the draw of each 1 January (people.ts), which they take all the same if
 * they are of the world: how many people take it must not change who else dies. So it is of who the player is married to; children die of nothing until they are of age.
 */
export const ownsDeath = (w: World, id: Id): boolean => w.playerId !== null && spouseOf(w, w.playerId) === id && goesOn(w);

/** Each first of the month: what begins, what is over, and who dies today, ascending: the caller buries them (see tick.ts). */
export function stepHealthMonth(w: World): Id[] {
  stepStrain(w, w.playerId!);
  const died: Id[] = [];
  for (const id of householdOf(w)) {
    if (isMinor(w, id)) continue;
    stepSlight(w, id);
    if (!stepSerious(w, id)) continue;
    w.persons[id]!.deathDay = w.day;
    died.push(id);
  }
  stepApart(w);
  return died.sort((a, b) => a - b);
}

/** Who of the household is so ill that there is a choice of care, and for whom nobody has made it yet: it is asked for a month, and without an answer the care is the ordinary one. */
export const waitsForCare = (w: World): { id: Id; ill: Ill }[] => householdOf(w).flatMap((id) =>
  illsOf(w, id).flatMap((ill) => (ill.id === 'serious' && ill.chosen !== true && addMonths(ill.since, 1) > w.day ? [{ id, ill }] : [])));

export function carryOutHealth(w: World, _playerId: Id, { personId, care, costM }: HealthCommand): CommandResult {
  if (care !== 0 && care !== 1 && care !== 2) return refuse('notAllowed');
  if (!householdOf(w).includes(personId)) return refuse('notYours');
  const ill = illsOf(w, personId).find(isGrave);
  if (ill === undefined) return refuse('notFound');
  if (costM !== w.pack.params.health.care[care].costM) return refuse('termsChanged');
  if (ill.care === care && ill.chosen === true) return refuse('alreadySo');
  if (costM > Math.max(0, balance(w, w.playerId!))) return refuse('insufficientCash');
  setIlls(w, personId, illsOf(w, personId).map((one) => (one === ill ? { ...ill, care, chosen: true } : one)));
  return { ok: true };
}

/** The points that illness takes of the attention of the player; of nobody else: who is run by the game would be left with more posts than time. */
export const healthAttention = (w: World, id: Id): number => (id !== w.playerId ? 0
  : illsOf(w, id).reduce((sum, ill) => sum + w.pack.params.health.conditions[ill.id].attention, 0));

/** What a month of care costs the player, for themself and for who lives with them. */
export const careCostM = (w: World): Cents => householdOf(w).reduce((sum, id) => sum + illsOf(w, id).reduce((all, { care }) => all + w.pack.params.health.care[care].costM, 0), 0);
