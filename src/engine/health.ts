/**
 * The health of the player and of who lives with them: what they feel, how they are looked after, and how it ends. And the signs that come before a relative who lives apart dies.
 *
 * The household does not take the draw of each 1 January (people.ts), or somebody would be taken from one day to the next. For each month there is a draw of its own, by `hash01`
 * from the seed, the id and the month, with the chance that the table of mortality gives to that age: whoever it falls on is seriously ill for some months before, then very ill for
 * some more, and dies in that month. So the table is that of everybody, no death comes without its signs, and a reload changes nothing. Now and then somebody is as ill
 * and heals: nobody can tell the two apart, and care decides for some of those who would have died: every month of it counts. To who is played, who may die as anybody once it is on
 * (`PLAYED`), it gives time too, and slowing down gives some for nothing: an illness that is over sooner, and if it is the last, more months very ill. For the last stretch nothing is sold (R196).
 */
import { isInGrace } from './arrivals';
import { addMonths, monthsBetween, yearsBetween, ymd } from './calendar';
import { setExtra } from './columns';
import { tellFamily } from './household';
import { householdOf, isMinor, isTold, kinOf, sharesFamily, spouseOf, stepsFrom } from './kin';
import { HEALTH_DRAW, isKinId } from './kinIds';
import { balance } from './ledger';
import { ADULT_AGE, diesInYear, SIGN_MONTHS, yearlyMortality } from './people';
import { hash01 } from './rng';
import { attentionOf } from './roles';
import { countIn } from './traits';
import type { Cents, CommandResult, ConditionId, Day, ErrorCode, HealthCommand, Id, Ill, World } from './types';

/** Whether who is played may die: the last thing of 4C to be switched on. While it is off they heal each time, however old. */
export const PLAYED = { mayDie: false };

const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** Which draw of somebody's health is which. */
const DIES = 0, LASTS = 1, SAVED = 2, HEALS = 3, MILD = 4, AILMENT = 5, FAR = 6;
/** A serious illness that heals is as common as death at that age, and more by what the pack says: up to this in a year. */
const MOST_SCARES = 0.3;
/** Nobody is seriously ill all the time: of who heals each time, no more than this chance in a year, however old they are. */
const MOST_OF_PLAYER = 0.2;
/** Of a relative who lives apart, how often somebody is as ill and heals, for each time that somebody dies. */
const HEALED_FOR_EACH = 0.8;
/** From how far a relative's illness is news: a parent, a child, a brother or sister, who they have married. */
const NEWS_STEPS = 2;
/** Days. */
const HALF_A_MONTH = 15;
/** The month in which the signs of who dies on the next 1 January are felt. Asked, and not kept: the two modules load each other. */
const signMonth = () => 13 - SIGN_MONTHS;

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
  if (drawOf(w, id, DIES, month) >= inAMonth(id === w.playerId && !PLAYED.mayDie ? Math.min(MOST_OF_PLAYER, yearly) : yearly)) return null;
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

function setIlls(w: World, id: Id, ills: readonly Ill[]): void {
  setExtra(w.persons[id]!, 'ills', ills.length === 0 ? undefined : [...ills]);
}
const tell = (w: World, id: Id, condition: ConditionId, how: 'began' | 'over'): void =>
  tellFamily(w, 'healthChanged', id, { condition, how, ...(id === w.playerId && { mine: 1 as const }) });

/** `isNews`: whether the player is told; the rest shows on their card. */
function begin(w: World, id: Id, which: ConditionId, months: number | null, isNews = true): void {
  setIlls(w, id, [...illsOf(w, id), { id: which, since: w.day, until: months === null ? null : addMonths(w.day, months), care: 0 }]);
  if (isNews) tell(w, id, which, 'began');
}
function end(w: World, id: Id, ill: Ill, isNews = true): void {
  setIlls(w, id, illsOf(w, id).filter((one) => one !== ill));
  if (isNews) tell(w, id, ill.id, 'over');
}

/** Puts another in the place of an illness. */
const replace = (w: World, id: Id, ill: Ill, by: Ill): void => setIlls(w, id, illsOf(w, id).map((one) => (one === ill ? by : one)));

/** What the player has to do, but for what illness takes of their time. */
const load = (w: World): number => attentionOf(w, w.playerId!) - healthAttention(w, w.playerId!);
/** Whether the player is slowing down: what heals them sooner for nothing. */
export const isResting = (w: World): boolean => w.playerId !== null && load(w) <= w.pack.params.health.rest.upTo;

/** So many months in a row with more to do than anybody can make the player tired, until they slow down. What illness itself takes of their time is not what they have to do. */
function stepStrain(w: World, me: Id): void {
  const player = w.player!;
  const isOver = load(w) > w.pack.params.team.attentionLimit;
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

/** The month of care that has been paid today: each brings the player nearer to healing, by so many days, and counts for its part in how it ends for the others. */
function takeCare(w: World, id: Id, ill: Ill): Ill {
  const { care: levels, rest } = w.pack.params.health;
  let { until } = ill;
  if (id === w.playerId) {
    const quicker = levels[ill.care].quicker + (isResting(w) ? rest.quicker : 0);
    if (quicker > 0) {
      until = until! - Math.round(quicker * (w.day - addMonths(w.day, -1)));
      // On the first of the month that is nearest: or a part of a month gained would be lost.
      if (until - w.day <= HALF_A_MONTH) until = w.day;
    }
  }
  const [specialists, best] = ill.cared ?? [0, 0], counts = ill.care > 0 && (id !== w.playerId || PLAYED.mayDie);
  if (!counts && until === ill.until) return ill;
  const cared: Ill = { ...ill, until, ...(counts && { cared: ill.care === 1 ? [specialists + 1, best] : [specialists, best + 1] }) };
  replace(w, id, ill, cared);
  return cared;
}

/** How many times as likely as for who had none their illness is to be the last, for all the care they have had: the mean of its months. */
function lastFor(w: World, { since, cared: [specialists, best] = [0, 0] }: Ill): number {
  const { care: levels } = w.pack.params.health;
  const months = Math.max(1, monthsBetween(since, w.day), specialists + best);
  return 1 - (specialists * (1 - levels[1].last) + best * (1 - levels[2].last)) / months;
}

/** Whoever has been played: their illness may have been over sooner than drawn. */
const wasPlayed = (w: World, id: Id): boolean => w.dynasty?.heads.some(({ personId }) => personId === id) ?? false;

/** The months are over: they heal; or, if the draw of a month to come falls on them and care has not saved them, they are very ill until then. */
function decide(w: World, id: Id, ill: Ill, isNews: boolean): void {
  const isPlayed = wasPlayed(w, id), isFor = (months: number): boolean => {
    const one = endIn(w, id, addMonths(w.day, months));
    if (one === null || !isPlayed) return one?.last === months;
    // The signs of that month began with this illness, or while it lasted: it is of it that they die.
    const since = one.serious + one.last - months;
    return since >= 0 && since <= monthsBetween(ill.since, w.day);
  };
  const heals = id === w.playerId && (!PLAYED.mayDie || isInGrace(w, id));
  for (let months = 1; !heals && months <= monthsAhead(w); months++) {
    if (!isFor(months)) continue;
    // Of who is played by the month in which they would die, or by healing sooner they would draw again.
    if (drawOf(w, id, SAVED, monthOf(isPlayed ? addMonths(w.day, months) : w.day)) >= lastFor(w, ill)) break;
    setIlls(w, id, illsOf(w, id).filter((one) => one !== ill));
    begin(w, id, 'lastStretch', months, isNews);
    return;
  }
  end(w, id, ill, isNews);
}

/** A serious illness of who lives with the player, or of the player: when it begins, and how it ends. True if they die today. */
function stepSerious(w: World, id: Id): boolean {
  const { conditions: { serious }, old, oldFrom } = w.pack.params.health;
  const last = has(w, id, 'lastStretch');
  if (last !== undefined) return last.until! <= w.day;
  const found = has(w, id, 'serious');
  const ill = found === undefined ? undefined : takeCare(w, id, found);
  if (ill !== undefined && ill.until! <= w.day) {
    decide(w, id, ill, true);
    return false;
  }
  // Whoever has years promised is not seriously ill in them.
  if (isInGrace(w, id)) return false;
  const isOld = ageOn(w, id, w.day) >= oldFrom;
  const longest = (isOld ? old.serious : serious.months)[1];
  for (let months = monthsAhead(w); months > 0; months--) {
    const one = endIn(w, id, addMonths(w.day, months));
    if (one === null || one.serious + one.last !== months) continue;
    if (ill === undefined) begin(w, id, 'serious', one.serious);
    // Whoever is ill already is so until then: never longer than anybody who heals may be, or the months would tell.
    else if ((id !== w.playerId || PLAYED.mayDie) && monthsBetween(ill.since, w.day) + one.serious <= longest) replace(w, id, ill, { ...ill, until: addMonths(w.day, one.serious) });
    return false;
  }
  const age = ageOn(w, id, w.day), month = monthOf(w.day);
  if (ill !== undefined || age < serious.fromAge) return false;
  const yearly = Math.min(id === w.playerId && !PLAYED.mayDie ? MOST_OF_PLAYER : MOST_SCARES, serious.perYear + yearlyMortality(w, age));
  if (drawOf(w, id, HEALS, month) >= inAMonth(yearly)) return false;
  const lasts = within(isOld ? old.serious : serious.months, drawOf(w, id, HEALS, month, 1));
  // Not if the signs of the end would come before it is over: the one would run into the other, and be longer than any that heals.
  for (let months = 1; months <= lasts + monthsAhead(w); months++) {
    const one = endIn(w, id, addMonths(w.day, months));
    if (one === null) continue;
    const starts = months - one.serious - one.last;
    if (starts > 0 && starts <= lasts) return false;
  }
  begin(w, id, 'serious', lasts);
  return false;
}

/**
 * The relatives who live apart, whose year is drawn on each 1 January with a draw of their own (`stepPeopleYear`), which can be read before the day comes: half a year before,
 * who will die is seriously ill, and now and then somebody else who heals. In a game begun before families only who has come into the world since: the others go on as they did.
 */
function stepApart(w: World): void {
  const { m, y } = ymd(w.day);
  if (m !== signMonth() && m !== 1) return;
  const home = new Set([...householdOf(w), ...leftIll(w)]);
  for (const [id, steps] of stepsFrom(w, w.playerId!, Infinity)) {
    if (w.persons[id]?.deathDay !== null || home.has(id) || !isTold(w, id)) continue;
    if (!isKinId(id) && (!sharesFamily(w, id) || w.pack.params.dynasty.reach !== 'world')) continue;
    const ill = has(w, id, 'serious');
    if (m === 1) {
      // Today is the day: who does not die of it has healed.
      if (ill !== undefined && !diesInYear(w, id, w.day)) end(w, id, ill, steps <= NEWS_STEPS);
      continue;
    }
    const theDay = addMonths(w.day, SIGN_MONTHS);
    // Whoever will be of age by that day may die on it.
    if (ageOn(w, id, theDay) < ADULT_AGE) continue;
    const heals = drawOf(w, id, FAR, y) < HEALED_FOR_EACH * yearlyMortality(w, ageOn(w, id, theDay));
    if (ill === undefined && (heals || diesInYear(w, id, theDay))) begin(w, id, 'serious', SIGN_MONTHS, steps <= NEWS_STEPS);
  }
}

/**
 * Those of whom what had begun goes on to its end, with nobody of the house to see it: who was seriously ill when the player separated from them, or when they were played and left everything; and whoever
 * was very ill in the house of who was played before.
 */
function leftIll(w: World): Id[] {
  if (w.playerId === null) return [];
  const heads = w.dynasty?.heads ?? [], isThere = (id: Id) => id !== w.playerId && w.persons[id]?.deathDay === null;
  const left = new Set((kinOf(w, w.playerId).former ?? []).filter((id) => isThere(id) && has(w, id, 'serious') !== undefined));
  // What has begun since they left everything is of who lives apart (`stepApart`).
  for (const { personId, to } of heads) if (isThere(personId) && to !== null && (has(w, personId, 'serious')?.since ?? Infinity) <= to) left.add(personId);
  const near = [...left, ...kinOf(w, w.playerId).former ?? [], ...heads.flatMap(({ personId }) => [personId, ...kinOf(w, personId).partners])];
  const home = new Set(householdOf(w));
  for (const id of near) if (isThere(id) && !home.has(id) && has(w, id, 'lastStretch') !== undefined) left.add(id);
  return [...left].filter((id) => !home.has(id));
}

/**
 * Whether their death is for `stepHealthMonth` to decide, with a sign long before, and not for the draw of each 1 January (people.ts), which they take all the same if
 * they are of the world: how many people take it must not change who else dies. So it is of who the player is married to, and of who was so ill when they left the house, or left everything; children die of nothing until they are of age.
 */
export const ownsDeath = (w: World, id: Id): boolean => w.playerId !== null && goesOn(w) && (spouseOf(w, w.playerId) === id || leftIll(w).includes(id));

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
  for (const id of leftIll(w)) {
    const isNews = wasPlayed(w, id);
    const [ill, last] = [has(w, id, 'serious'), has(w, id, 'lastStretch')];
    if (last === undefined) {
      if (ill!.until! <= w.day) decide(w, id, ill!, isNews);
      continue;
    }
    if (last.until! > w.day) continue;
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
  const ill = has(w, personId, 'serious');
  if (ill === undefined) return refuse('notFound');
  if (costM !== w.pack.params.health.care[care].costM) return refuse('termsChanged');
  if (ill.care === care && ill.chosen === true) return refuse('alreadySo');
  if (costM > Math.max(0, balance(w, w.playerId!))) return refuse('insufficientCash');
  replace(w, personId, ill, { ...ill, care, chosen: true });
  return { ok: true };
}

/** What an illness of the player takes of their attention, with that care: with better care less of it. */
export const attentionTaken = (w: World, { id, care }: Pick<Ill, 'id' | 'care'>): number =>
  Math.round(w.pack.params.health.conditions[id].attention * (1 - w.pack.params.health.care[care].eases));

/** The points that illness takes of the attention of the player; of nobody else: who is run by the game would be left with more posts than time. */
export const healthAttention = (w: World, id: Id): number => (id !== w.playerId ? 0
  : illsOf(w, id).reduce((sum, ill) => sum + attentionTaken(w, ill), 0));

/** What a month of care costs the player, for themself and for who lives with them. */
export const careCostM = (w: World): Cents => householdOf(w).reduce((sum, id) => sum + illsOf(w, id).reduce((all, { care }) => all + w.pack.params.health.care[care].costM, 0), 0);
