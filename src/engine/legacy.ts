/**
 * What people leave to who comes after them, as one thing: the only door by which the rest of the engine reaches it. Who answers each command, when its modules are stepped, who closes what somebody's
 * death, the end of a company or the end of the game leaves open, whom it keeps from being forgotten, what is told, and what must always hold. What each part does is in will.ts, gifts.ts, estate.ts,
 * estateTax.ts, pacts.ts, heirVotes.ts, succession.ts, arrivals.ts and dynastyStory.ts; what becomes of every field there is on the day of a passage, in passage.ts.
 */
import { carryOutArrival, stepArrivalsMonth } from './arrivals';
import { carryOutTax, stepTaxDueMonth } from './estateTax';
import { carryOutGift, stepGiftsMonth } from './gifts';
import { familyGoesOn } from './household';
import { isTold, relationOf, spouseOf } from './kin';
import { isKinId } from './kinIds';
import { carryOutPact, endPact, endPactsOn, leavePactsOf, pactsOn, stepPactsMonth, tidyPacts } from './pacts';
import { addNews } from './news';
import { personName } from './people';
import { carryOutPassage } from './succession';
import type { Cents, Command, CommandResult, EstateCommand, EstateNews, Id, World } from './types';
import { carryOutWill } from './will';
import { addWorkNews } from './workIds';

// ---- What the player asks

/** What may be asked while somebody has died and it is not said who goes on: that alone (see commands.ts). */
export const isChoosing = (w: World): boolean => w.passing !== null;
export const mayWhileChoosing = (cmd: Command): boolean => cmd.c === 'chooseHeir';

export function carryOutEstate(w: World, playerId: Id, cmd: EstateCommand): CommandResult {
  // In a game begun before characters nothing of the family counts until there is one (R160).
  if (!familyGoesOn(w)) return { ok: false, error: 'notAllowed' };
  switch (cmd.c) {
    case 'writeWill':
      return carryOutWill(w, playerId, cmd);
    case 'give':
      return carryOutGift(w, playerId, cmd);
    case 'payTaxDue':
      return carryOutTax(w, playerId, cmd);
    case 'offerPact':
    case 'leavePact':
      return carryOutPact(w, playerId, cmd);
    case 'recogniseHeirs':
      return carryOutArrival(w, playerId, cmd);
    default:
      return carryOutPassage(w, playerId, cmd);
  }
}

// ---- When it is stepped

/** Each first of the month, after the family and before anybody who has died today is buried: what is due, what is given back, who leaves a pact, and the years that are certain in an old game. */
export function stepLegacyMonth(w: World): void {
  stepTaxDueMonth(w);
  stepGiftsMonth(w);
  stepPactsMonth(w);
  stepArrivalsMonth(w);
}

// ---- What is told

/** What each entry says besides whom and which company it is about; `cash` in cents, `companies` of how many there are shares. */
export interface EstateTold {
  willWritten: { how: 'first' | 'changed' };
  willMended: Record<string, never>;
  giftMade: { cash?: number; companies?: number; tax?: number };
  /** What comes back to who gave; or, `owed`, what who was given has to pay, in `n` years, of the debts of who gave and has died. */
  giftAnswers: { cash?: number; companies?: number; owed?: number; n?: number };
  /** `last`: with nobody to go on as. */
  headDied: { age: number; last?: 1 };
  headRetired: { age: number };
  /** Nothing of the first two: they owed more than they had. `debt`: what is owed with it. */
  /** `none`: it was not theirs to have (`isLeftOut`, succession.ts). */
  inherited: { cash?: number; companies?: number; debt?: number; none?: 1 };
  /** Of `personId`, who is played is married to: what is theirs once tax and debts are off it, from whom, and what that one was to them; `companies`: of how many there are shares in it; `large`: it is told in their lives, too, and for ever. */
  spouseInherited: { sum: number; fromId: Id; from: string; fromSex: 'm' | 'f'; relation?: string; companies?: number; large?: 1 };
  slighted: Record<string, never>;
  reconciled: Record<string, never>;
  /** With one, `companyId` says where. */
  seatsPassed: { n: number };
  /** Of who has retired and had more seats than anybody but the player may keep: how many they have left. `voting`: those which are still theirs by right, on boards that were voting: they may have them again. */
  seatsLeft: { n: number; voting?: 1 };
  leaderless: Record<string, never>;
  affairsClosed: { sum?: number };
  promiseCut: Record<string, never>;
  contactsPassed: { n: number };
  /** `n`: in how many parts, if more than one, and then what the first is. */
  estateTax: { tax: number; n?: number; part?: number };
  /** Some months before a part of it is asked for: what will be asked, what there is, and the day, as an ISO date. */
  /** `none`: they have no shares that could be sold for it. */
  taxShort: { part: number; cash: number; date: string; none?: 1 };
  taxPart: { part: number; left: number };
  taxOver: Record<string, never>;
  /** Who is played is under age and has nothing more: it is owed, and not asked for until later. */
  taxWaits: { left: number };
  taxSale: { sum: number };
  /** Somebody has left shares and nobody to have them: they are sold to others. */
  estateSold: { companies: number };
  pactMade: Record<string, never>;
  pactRenewed: { n: number };
  pactLeft: { why: PactLeft };
  /** `personId` null if it is the player. */
  pactLed: Record<string, never>;
  pactOver: Record<string, never>;
  /** An ISO date, which the interface writes as people do. */
  yearsAhead: { date: string };
  /** With nobody to go on as, and nobody to be found. */
  lineEnds: { minor?: 1 };
  descendantsCame: { n: number; names: string };
  dynastyEnded: Record<string, never>;
}
export type PactLeft = 'chose' | 'esteem' | 'sold' | 'parted' | 'died';

/** Tells the player something of what is left, or was: takes no id of the world. */
export function tellEstate<K extends EstateNews>(w: World, kind: K, { personId = null, companyId = null }: { personId?: Id | null; companyId?: Id | null }, data: EstateTold[K]): void {
  addWorkNews(w, { kind, companyId, personId, data: { ...(data as Record<string, string | number>) } }, true);
}

/** Keeps the ids of these entries apart from the others that take none of the world's (workIds.ts), by who has died. */
const HEIR_NEWS = 2 ** 52 + 2 ** 51 + 2 ** 50 + 2 ** 49;
/**
 * Tells the player what who they are married to has had of somebody, if there is something. It has an id of its own: the next of their work (`newWorkId`) is what a good deal of what comes to them is drawn from, and nothing may go
 * another way for having been told.
 */
export function tellSpouseHeir(w: World, deadId: Id, heirId: Id, had: () => { sum: Cents; companies: number }): void {
  if (w.playerId === null || deadId === w.playerId || heirId === w.playerId || spouseOf(w, w.playerId) !== heirId) return;
  const { sum, companies } = had();
  if (sum <= 0) return;
  const relation = relationOf(w, heirId, deadId);
  const data: EstateTold['spouseInherited'] = { sum, fromId: deadId, from: personName(w, deadId) ?? '', fromSex: w.persons[deadId]!.sex, ...(relation !== null && { relation }), ...(companies > 0 && { companies }), ...(sum >= w.pack.params.estate.tax.exemptEach && { large: 1 }) };
  addNews(w, { kind: 'spouseInherited', companyId: null, personId: heirId, data: { ...data } as Record<string, string | number> }, true, -(HEIR_NEWS + deadId));
}

// ---- Who closes what is open

/** Of who has died, once their estate is settled (see `buryDead`): their will has been carried out, and their pacts go on without them. What they still owed of a tax has passed with the estate (estateTax.ts). */
export function closeLegacyOf(w: World, personId: Id): void {
  // That of who is played says who is offered first, and goes with them (`passOn`).
  if (personId !== w.playerId) delete w.wills[personId];
  leavePactsOf(w, personId, w.persons[personId]?.deathDay === null ? 'sold' : 'died');
}

/** Of a company that is no more: its pacts. A will may go on naming it: that line counts for nothing. */
export const closeLegacyOn = (w: World, companyId: Id): void => endPactsOn(w, companyId);

/** After each command and each day: nobody without shares is in a pact; and once the game is over nobody of theirs writes, owes or agrees anything any more. */
export function tidyLegacy(w: World): void {
  tidyPacts(w);
  if (w.player?.gameOver !== true) return;
  // Of who is played and of theirs: what is of the others in the world goes on.
  const isOver = (id: Id) => id === w.playerId || isKinId(id) || isTold(w, id);
  for (const key in w.wills) if (isOver(Number(key))) delete w.wills[key];
  for (const pact of Object.values(w.pacts)) if (pact.memberIds.some(isOver)) endPact(w, pact);
  if (w.gifts.some(({ from }) => isOver(from))) w.gifts = w.gifts.filter(({ from }) => !isOver(from));
  if (w.taxDue.some(({ personId }) => isOver(personId))) w.taxDue = w.taxDue.filter(({ personId }) => !isOver(personId));
}

/** Whom what is open names: they must not be forgotten while it is (see memory.ts). Not those of an old gift, of which the sum alone counts. */
export function namedByLegacy(w: World): Id[] {
  return [
    ...Object.values(w.wills).flatMap(({ heirId, shares, cash, rest }) => [heirId ?? [], ...[...Object.values(shares), cash, rest].flat().map(([to]) => to)].flat()),
    ...w.taxDue.flatMap(({ personId, fromId }) => [personId, fromId]), ...Object.values(w.pacts).flatMap(({ memberIds }) => memberIds),
    ...(w.passing === null ? [] : [w.passing.deadId, ...w.passing.playable, ...w.passing.parts.map(({ personId }) => personId)]),
  ];
}

// ---- What must hold

/** Wills whole and of the living; the tax owed by who is alive; pacts of two at least, each with shares, and one for each in a company; who has died and is to be succeeded still there, and only until tomorrow. */
export function checkLegacy(w: World, report: (problem: string) => void): void {
  const isThere = (id: Id) => w.persons[id]?.deathDay === null;
  const { passing, dynasty, playerId } = w;
  for (const [key, { shares, cash, rest }] of Object.entries(w.wills)) {
    if (!isThere(Number(key)) && passing?.deadId !== Number(key)) report(`will of ${key}: dead or missing`);
    for (const parts of [...Object.values(shares), cash, rest]) {
      if (parts.length > 0 && parts.reduce((sum, [, part]) => sum + part, 0) !== WHOLE) report(`will of ${key}: parts that do not come to the whole`);
      if (new Set(parts.map(([to]) => to)).size < parts.length || parts.some(([to]) => to === Number(key))) report(`will of ${key}: somebody twice, or themself`);
    }
  }
  w.gifts.forEach(({ from, to, day }, i) => {
    if (from === to) report(`gift ${i}: from ${from} to themself`);
    if (i > 0 && day < w.gifts[i - 1]!.day) report(`gift ${i}: before the one it follows`);
  });
  for (const { personId, left, parts } of w.taxDue) {
    if (!isThere(personId)) report(`tax due of ${personId}: dead or missing`);
    if (left <= 0 || parts > w.pack.params.estate.tax.years) report(`tax due of ${personId}: ${left} in ${parts} parts`);
  }
  const agreed = new Set<string>();
  for (const [key, { id, companyId, leadId, memberIds, since, until }] of Object.entries(w.pacts)) {
    if (id !== Number(key) || w.nextWorkId <= id) report(`pact ${key}: with another id, or one still to come`);
    if (memberIds.length < 2 || !memberIds.includes(leadId) || memberIds.some((one, i) => i > 0 && one <= memberIds[i - 1]!)) report(`pact ${key}: of ${memberIds.length}, led by ${leadId}`);
    if (until <= since) report(`pact ${key}: until ${until}, since ${since}`);
    if (!pactsOn(w, companyId).includes(w.pacts[Number(key)]!)) report(`pact ${key}: not among those on company ${companyId}`);
    for (const personId of memberIds) {
      if (!isThere(personId) || (w.companies[companyId]?.shares[personId] ?? 0) === 0) report(`pact ${key}: ${personId} has no shares of company ${companyId}, or is no more`);
      if (agreed.has(`${personId}:${companyId}`)) report(`pact ${key}: ${personId} is in another on company ${companyId}`);
      agreed.add(`${personId}:${companyId}`);
    }
  }
  for (const key in w.persons) {
    const { id, basis, deathDay } = w.persons[key]!;
    if (basis === undefined) continue;
    if (id === playerId || deathDay !== null) report(`person ${id} keeps what their shares had cost: the player, or dead`);
    for (const companyId in basis) if ((w.companies[Number(companyId)]?.shares[id] ?? 0) === 0) report(`person ${id}: what shares of company ${companyId} had cost, and none`);
  }
  if (passing !== null) {
    if (passing.deadId !== playerId || w.persons[passing.deadId]?.deathDay !== passing.day || passing.day !== w.day || w.player?.gameOver !== false) report(`a choice is waited for of who goes on after ${passing.deadId}`);
    if (passing.playable.length === 0 || !passing.playable.every(isThere)) report('nobody to go on as, or somebody dead or missing');
  }
  if (dynasty?.ended !== undefined && (w.player?.gameOver !== true || isThere(playerId!))) report('the dynasty has ended, and somebody is played');
}
/** The parts of a will are thousandths. */
export const WHOLE = 1000;
