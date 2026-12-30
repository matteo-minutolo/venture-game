/**
 * The family of the player as one thing: the only door by which the rest of the engine reaches it. When its modules are stepped, what living costs all together, what waits
 * for a choice, who closes what somebody's death or the end of the game leaves open, what is told, and what must always hold. What each part does is in marriage.ts,
 * children.ts, schooling.ts, placing.ts and health.ts; who is whose relative in kin.ts.
 *
 * In a game begun before characters nothing of it counts until the player has chosen one (R160), like the rest of their life: asked here (`familyGoesOn`), and by the views.
 */
import { addMonths } from './calendar';
import { carryOutChild, childrenCostM, stepChildrenMonth } from './children';
import { setExtra } from './columns';
import { wouldEnd } from './arrivals';
import { careCostM, carryOutHealth, stepHealthMonth, waitsForCare } from './health';
import { setApart } from './houseTies';
import { isCloseKin, isMinor, isTold, kinOf, relationOf, spouseOf } from './kin';
import { isKinId } from './kinIds';
import { profileCostM } from './publicLife';
import { carryOutMarriage, spouseCostM, stepMarriageMonth } from './marriage';
import { boundPeople } from './memory';
import { carryOutPlacing } from './placing';
import { stepMomentsMonth } from './moments';
import { letGoOfFar, stepRelativesMonth } from './relatives';
import { asksStudies, carryOutSchooling, inCareOf, schoolingCostM, stepSchoolingMonth } from './schooling';
import { houseCostM } from './succession';
import { countIn } from './traits';
import type { Cents, CommandResult, Day, FamilyCommand, FamilyNews, Id, PlayerState, Wedding, World } from './types';
import { addWorkNews } from './workIds';

/** Whether the family of the player goes on: not once the game is over, nor where characters do not count yet. */
export const familyGoesOn = (w: World): boolean => w.player != null && !w.player.gameOver && countIn(w);

// ---- What the player asks

export function carryOutFamily(w: World, playerId: Id, cmd: FamilyCommand): CommandResult {
  if (!familyGoesOn(w)) return { ok: false, error: 'notAllowed' };
  switch (cmd.c) {
    case 'tryForChild':
    case 'adopt':
    case 'nameChild':
      return carryOutChild(w, playerId, cmd);
    case 'chooseSchool':
    case 'chooseStudies':
    case 'chooseMentor':
      return carryOutSchooling(w, playerId, cmd);
    case 'putToWork':
      return carryOutPlacing(w, playerId, cmd);
    case 'chooseCare':
      return carryOutHealth(w, playerId, cmd);
    case 'endCourtship':
      if (w.player!.courtship === null) return { ok: false, error: 'courtsNobody' };
      endCourtship(w, 'player');
      return { ok: true };
    default:
      return carryOutMarriage(w, playerId, cmd);
  }
}

// ---- When it is stepped

/**
 * Each first of the month, after the money of the month: the heart, the children, their school, the lives of grown relatives, and last the health of the household. Returns who dies today,
 * for the caller to bury (`buryToday`, tick.ts): it knows of estates and posts.
 */
export function stepFamilyMonth(w: World): Id[] {
  if (!familyGoesOn(w)) return [];
  stepMarriageMonth(w);
  stepChildrenMonth(w);
  stepSchoolingMonth(w);
  stepRelativesMonth(w);
  stepMomentsMonth(w);
  return stepHealthMonth(w);
}

/** Each 1 January, once the dead are buried and before anybody is let go: the furthest relatives leave the scene, if there are too many. */
export function stepFamilyYear(w: World): void {
  if (familyGoesOn(w)) letGoOfFar(w, boundPeople(w));
}

// ---- What it costs

/** What the family of the player costs them a month, and who sees to their profile, part by part: with that way of life, or the player's own of today. */
export function livingCosts(w: World, lifestyle = w.player?.lifestyle): { own: Cents; spouse: Cents; children: Cents; schools: Cents; care: Cents; house: Cents; profile: Cents } {
  const own = lifestyle === undefined ? 0 : w.pack.params.lifestyles[lifestyle];
  const profile = profileCostM(w);
  if (!familyGoesOn(w)) return { own, spouse: 0, children: 0, schools: 0, care: 0, house: 0, profile };
  return { own, spouse: spouseCostM(w, lifestyle), children: childrenCostM(w, lifestyle), schools: schoolingCostM(w), care: careCostM(w), house: houseCostM(w), profile };
}

/** What the player spends a month to live, all together: whoever takes it, foresees it or shows it asks here. */
export const livingCostM = (w: World, lifestyle = w.player?.lifestyle): Cents => Object.values(livingCosts(w, lifestyle)).reduce((sum, part) => sum + part, 0);

// ---- What waits for a choice

/** The player has been asked to marry; who they are married to thinks of leaving; a child has just come and may be given another name; a school, or what to study, is to be chosen; somebody at home, the player included, is seriously ill, and how they are looked after is. */
export type FamilyAskKind = 'proposal' | 'cold' | 'name' | 'school' | 'studies' | 'care' | 'heirs';
/** `since`: the day it came up; `until`: the last day on which the answer counts, after which things go on as they are. Null where nobody can say: of `heirs`, that nobody would go on, there is time while they live. */
export interface FamilyAsk { kind: FamilyAskKind; personId: Id; since: Day; until: Day | null }

/** Oldest first. All of it is read off what is kept for other reasons: nothing waits by itself, and nothing has to be closed. */
export function familyAsks(w: World): FamilyAsk[] {
  if (!familyGoesOn(w)) return [];
  const { marriage, children: { nameDays }, upbringing: { answerDays } } = w.pack.params;
  const { courtship } = w.player!;
  const { wed } = w.persons[w.playerId!]!;
  const asks: FamilyAsk[] = [];
  // It stands for as long as they are courting; that they ask is told once.
  if (courtship?.proposed !== undefined) asks.push({ kind: 'proposal', personId: courtship.withId, since: courtship.proposed, until: addMonths(courtship.proposed, marriage.cold.months) });
  if (wed?.coldSince !== undefined) asks.push({ kind: 'cold', personId: wed.to, since: wed.coldSince, until: addMonths(wed.coldSince, marriage.cold.months) });
  for (const personId of inCareOf(w)) {
    const child = w.persons[personId]!;
    if (child.upbringing !== undefined && child.upbringing.named !== true && child.birthDay + nameDays > w.day) asks.push({ kind: 'name', personId, since: child.birthDay, until: child.birthDay + nameDays });
    const since = child.upbringing?.asks;
    if (since !== undefined) asks.push({ kind: asksStudies(w, personId) ? 'studies' : 'school', personId, since, until: since + answerDays });
  }
  for (const { id, ill } of waitsForCare(w)) asks.push({ kind: 'care', personId: id, since: ill.since, until: addMonths(ill.since, 1) });
  // Until the day on which it is told, which stops time, it is as if it had always been there.
  if (wouldEnd(w)) asks.push({ kind: 'heirs', personId: w.playerId!, since: w.dynasty!.grace!.told ?? w.startDay, until: null });
  return asks.sort((a, b) => a.since - b.since || a.personId - b.personId);
}

// ---- What is told

/** What each entry says besides whom it is about; `otherId` and `other`, the name, where there is somebody else in it. */
export type FamilyTold = {
  /** Why: the player, or the other, has ended it; one of the two has married somebody else, or has died; or the game is over, and then nobody is told. */
  courtshipEnded: { why: CourtshipEnd };
  proposalReceived: Record<string, never>;
  /** Of the player who they have married; of a relative, that they have married `other`: `by` says which. */
  married: { by: 'player' | 'relative'; relation?: string };
  /** `paid` in cash, `shares` of so many companies; both only of the player's. */
  parted: { by: 'player' | 'them' | 'relative'; paid?: Cents; shares?: number };
  marriageCold: Record<string, never>;
  /** `personId` is the child, `otherId` the other parent of a child of the player's, if there is one, or the relative whose child it is. */
  childCame: { how: 'born' | 'adopted' | 'relative'; relation?: string };
  cameOfAge: Record<string, never>;
  /** Of who has studied after coming of age, and has finished. */
  studiesOver: Record<string, never>;
  /** Of a child of the player's. `why`: like who lives with them, or who teaches them, who is `otherId`; by themself; or by what they have lived, the card `def`. */
  traitFormed: { trait: string; why: 'home' | 'mentor' | 'own' | 'card'; def?: string };
  /** `condition` is one of `CONDITIONS`; `mine`: of the player. */
  healthChanged: { condition: string; how: 'began' | 'over'; mine?: 1 };
  /** What they were to the player (`Relation`), and at what age. */
  relativeDied: { relation: string; age: number };
};
export type CourtshipEnd = 'player' | 'them' | 'married' | 'died';

/** Tells the player something of their family: takes no id of the world, and says the name of who else is in it, for they may be forgotten. */
export function tellFamily<K extends FamilyNews>(w: World, kind: K, personId: Id, data: FamilyTold[K], otherId?: Id): void {
  const other = otherId === undefined ? undefined : w.persons[otherId] ?? w.past[otherId];
  // What they are to the player on that day: they may be forgotten, or part.
  const relation = kind === 'married' || kind === 'childCame' ? relationOf(w, w.playerId!, personId) : null;
  addWorkNews(w, {
    kind, companyId: null, personId,
    data: { ...(data as Record<string, string | number>), ...(relation !== null && { relation }), ...(other !== undefined && { otherId: other.id, other: `${other.firstName} ${other.lastName}` }) },
  }, true);
}

// ---- Who closes what is open


/** The player courts them no more. */
export function endCourtship(w: World, why: CourtshipEnd): void {
  const { withId } = w.player!.courtship!;
  w.player!.courtship = null;
  tellFamily(w, 'courtshipEnded', withId, { why });
}

/**
 * Takes the wedding away from the two: `partners` goes on saying that there has been one, and `former` that they have separated, if it is not death that parts them.
 * Nothing is told, and nothing is divided; but if they are of two great families these are at feud from that day (houseTies.ts).
 */
export function endWedding(w: World, id: Id, how: 'parted' | 'died'): void {
  const person = w.persons[id];
  const other = w.persons[spouseOf(w, id) ?? -1];
  if (person === undefined || other === undefined) return;
  for (const [one, was] of [[person, other.id], [other, person.id]] as const) {
    setExtra(one, 'wed', undefined);
    // Whoever leaves the house is as ill as they were, and sees to it by themself (health.ts).
    if (how === 'parted' && one.id !== w.playerId && one.ills !== undefined) {
      setExtra(one, 'ills', one.ills.map(({ id: which, since, until, cared }) => ({ id: which, since, until, care: 0 as const, ...(cared !== undefined && { cared }) })));
    }
    if (how === 'parted') setExtra(one, 'kin', { ...kinOf(w, one.id), former: [...(one.kin?.former ?? []), was] });
  }
  if (w.player != null && (id === w.playerId || other.id === w.playerId)) delete w.player.wantsChild;
  if (how === 'parted') setApart(w, id, other.id);
}

/** From this age on, at the soonest, two of whom no wedding is written are said to have married. */
const WED_FROM = 20;

/**
 * Of two who are married and of whom no wedding is written, as the parents of who began the game (`spouseOf`), it is written now, as of a year before their first child: for who comes to be played, and has pages that
 * say since when. Nothing else changes for them.
 */
export function writeWedding(w: World, id: Id): void {
  const to = spouseOf(w, id), person = w.persons[id];
  if (to === null || person === undefined || person.wed !== undefined) return;
  const other = w.persons[to]!, ofAge = addMonths(Math.max(person.birthDay, other.birthDay), 12 * WED_FROM);
  const first = Math.min(w.day, ...kinOf(w, id).children.filter((child) => kinOf(w, to).children.includes(child)).map((child) => (w.persons[child] ?? w.past[child])?.birthDay ?? w.day));
  const day = Math.min(first, Math.max(ofAge, addMonths(first, -12)));
  setExtra(person, 'wed', { to, day });
  setExtra(other, 'wed', { to: id, day });
}

/** In a game saved before, whoever has come to be played after a child of theirs may be married with no wedding written: it is written once, on opening it; whom they were courting hears that they are not free. */
export function mendWedding(w: World): void {
  const { playerId, player } = w;
  if (playerId === null || player == null || player.gameOver || w.persons[playerId]?.deathDay !== null || w.persons[playerId].wed !== undefined || spouseOf(w, playerId) === null) return;
  if (player.courtship !== null) endCourtship(w, 'married');
  writeWedding(w, playerId);
}

/** The two are married from today: each has the other, and says so for ever; `mine` only of the player's. */
export function beginWedding(w: World, a: Id, b: Id, mine: Pick<Wedding, 'ownWorth' | 'warmth' | 'lately'> = {}): void {
  for (const [id, to] of [[a, b], [b, a]] as const) {
    const person = w.persons[id]!;
    // Whoever else they come from stays written: by it alone they may be somebody's heir.
    const { former = [], ...kin } = kinOf(w, id);
    const others = former.filter((one) => one !== to);
    setExtra(person, 'kin', { ...kin, partners: kin.partners.includes(to) ? kin.partners : [...kin.partners, to], ...(others.length > 0 && { former: others }) });
    setExtra(person, 'wed', { to, day: w.day, ...(id === w.playerId && { lately: [], ...mine }) });
  }
}

/**
 * Of who has died, once their estate is settled and while the world still has them (see `buryDead`): whoever was married to them no longer is, nobody courts them, nobody is
 * taught by them, and what was kept of their own is no more. The player is told of a relative, and of nobody else.
 */
export function closeFamilyOf(w: World, personId: Id): void {
  if (w.player == null) {
    // In a world that nobody plays the great families marry too.
    endWedding(w, personId, 'died');
    return;
  }
  const { player } = w;
  const goesOn = familyGoesOn(w);
  const relation = w.playerId === null || personId === w.playerId ? null : relationOf(w, w.playerId, personId);
  if (goesOn && player.courtship?.withId === personId) endCourtship(w, 'died');
  endWedding(w, personId, 'died');
  delete player.parted?.[personId];
  for (const childId of inCareOf(w)) {
    const upbringing = w.persons[childId]!.upbringing!;
    if (upbringing.mentorId === personId) upbringing.mentorId = null;
  }
  const dead = w.persons[personId]!;
  for (const key of ['upbringing', 'ills', 'placed'] as const) if (dead[key] !== undefined) setExtra(dead, key, undefined);
  // In a game begun before families only of who has come into it since: of the others it told nothing, and goes on as it did.
  const isNew = w.pack.params.dynasty.reach === 'world' || isKinId(personId) || relation === 'spouse' || relation === 'child';
  // Of who was played it is told as what it is: the passage (`headDied`, succession.ts).
  if (goesOn && isNew && personId !== w.playerId && (relation !== null || isTold(w, personId))) {
    tellFamily(w, 'relativeDied', personId, { relation: relation ?? 'relative', age: Math.floor((w.day - dead.birthDay) / 365.2425) });
  }
}

const closeAll = (w: World, player: PlayerState): void => {
  player.courtship = null;
  delete player.wantsChild;
  delete player.parted;
  // Nobody brings them up any more: they would come of age with something still to choose.
  for (const id of inCareOf(w)) setExtra(w.persons[id]!, 'upbringing', undefined);
};

/**
 * After each command and each day. Once the game is over nothing waits any more, and nobody is told. Otherwise a courtship ends if one of the two has married somebody else, and
 * who the player separated from long ago need not be kept in mind.
 */
export function tidyFamily(w: World): void {
  const { player } = w;
  if (player == null) return;
  if (player.gameOver) {
    closeAll(w, player);
    return;
  }
  const { courtship, parted } = player;
  if (courtship !== null && (w.persons[courtship.withId]?.wed !== undefined || w.persons[w.playerId!]!.wed !== undefined)) endCourtship(w, 'married');
  for (const key in parted) if (addMonths(parted[Number(key)]!, 12 * w.pack.params.marriage.againYears) <= w.day) delete parted[Number(key)];
  if (parted !== undefined && Object.keys(parted).length === 0) delete player.parted;
}

/** Whom what is open in the family names: they must not be forgotten while it is (see memory.ts). Relatives are kept for being so (`isTold`). */
export function namedByFamily(w: World): Id[] {
  if (w.player == null || w.playerId === null) return [];
  const { parents, partners, children } = kinOf(w, w.playerId);
  return [
    ...(w.player.courtship === null ? [] : [w.player.courtship.withId]), ...Object.keys(w.player.parted ?? {}).map(Number),
    ...parents, ...partners, ...children, ...inCareOf(w).flatMap((id) => w.persons[id]!.upbringing!.mentorId ?? []),
  ];
}

// ---- What must hold

/** A family for who is played and only then; weddings of two; nobody courted who is not free; schools of who is of an age for them; illness of the living. */
export function checkFamily(w: World, report: (problem: string) => void): void {
  const { dynasty, playerId } = w;
  if ((dynasty === null) !== (w.player == null)) report(dynasty === null ? 'there is a player, and no dynasty' : 'there is a dynasty, and no player');
  if (dynasty !== null) {
    const last = dynasty.heads.at(-1);
    // Until somebody goes on after who has died today, they are still the last.
    if (last?.personId !== playerId || (last.to !== null) !== (dynasty.ended !== undefined)) report(`the head of the dynasty is ${last?.personId}, and the player is ${playerId}`);
    if (dynasty.heads[0]?.personId !== dynasty.founderId) report('the dynasty was not founded by its first head');
    if (dynasty.heads.slice(0, -1).some(({ to }) => to === null)) report('two heads of the dynasty at once');
    if (w.families[dynasty.familyId] === undefined) report(`the dynasty is of family ${dynasty.familyId}, which is not there`);
  }
  const isThere = (id: Id) => w.persons[id]?.deathDay === null;
  for (const key in w.persons) {
    const person = w.persons[key]!;
    const { id, wed, upbringing, deathDay } = person;
    if (wed === undefined && upbringing === undefined && person.ills === undefined) continue;
    if (deathDay !== null) report(`person ${id} is dead, and married, at school or ill`);
    if (wed !== undefined) {
      if (!isThere(wed.to) || w.persons[wed.to]!.wed?.to !== id || w.persons[wed.to]!.wed!.day !== wed.day) report(`person ${id} is married to ${wed.to}, who is not to them`);
      if (!kinOf(w, id).partners.includes(wed.to)) report(`person ${id} is married to ${wed.to}, who is not among their partners`);
      if (isMinor(w, id)) report(`person ${id} is married and not of age`);
      if (id < wed.to && isCloseKin(w, id, wed.to)) report(`persons ${id} and ${wed.to} are married, and close relatives`);
      if (id !== playerId && (wed.warmth !== undefined || wed.ownWorth !== undefined || wed.lately !== undefined || wed.coldSince !== undefined)) report(`person ${id} keeps of their marriage what only the player does`);
    }
    if (upbringing !== undefined) {
      if (!isMinor(w, id) && upbringing.studies === undefined && upbringing.asks === undefined) report(`person ${id} is brought up at an age that is not for it`);
      if (upbringing.mentorId !== null && (!isThere(upbringing.mentorId) || upbringing.mentorId === id)) report(`person ${id} is taught by ${upbringing.mentorId}: themself, or dead or missing`);
    }
  }
  const me = playerId === null ? undefined : w.persons[playerId];
  if (w.player == null || me === undefined) return;
  const { courtship, wantsChild, gameOver } = w.player;
  const { wed } = me;
  if (courtship !== null) {
    const { withId } = courtship;
    if (gameOver) report('the game is over, and the player is courting');
    if (wed !== undefined) report('the player is married, and courts somebody');
    if (!isThere(withId) || withId === playerId || isMinor(w, withId) || w.persons[withId]!.wed !== undefined) report(`the player courts ${withId}: themself, or somebody dead, missing, married or not of age`);
  }
  if (wantsChild !== undefined && wed === undefined) report('the player wants a child, and is married to nobody');
}
