/**
 * The great families as one thing: the only door by which the rest of the engine reaches them. Who answers what the player asks, when their modules are stepped, who closes what a death or the end of the dynasty
 * leaves open, what is told, and what must always hold. What each part does is in houses.ts, houseEstates.ts, houseTies.ts and prestige.ts.
 */
import { addMonths, ymd } from './calendar';
import { familyGoesOn } from './household';
import { GREAT_FROM, isHouseKinId } from './kinIds';
import { agreeAmongHeirs, stepHouseEstatesMonth } from './houseEstates';
import { followHead, houseName, isGreat, playedHouse, stepHousesMonth } from './houses';
import { carryOutTie, stepTiesMonth, tieBetween } from './houseTies';
import { stepPrestigeYear } from './prestige';
import { HOUSE_NEWS } from './types';
import type { CommandResult, EstatePart, HouseCommand, HouseNews, HouseReason, HouseTie, Id, NewsKind, World } from './types';
import { addWorkNews } from './workIds';

// ---- What the player asks

export function carryOutHouse(w: World, playerId: Id, cmd: HouseCommand): CommandResult {
  return familyGoesOn(w) ? carryOutTie(w, playerId, cmd) : { ok: false, error: 'notAllowed' };
}

// ---- When they are stepped

/** Not in the years before a game begins, which are played as any others while the world is made: nobody knows yet who has a real name, and there are no great families (`foundHouses`). */
const haveBegun = (w: World): boolean => w.day > w.startDay;

/** Each first of the month, after what people leave and once who has died today is buried: how those of the world live, then what there is between them. */
export function stepGreatHousesMonth(w: World): void {
  if (!haveBegun(w)) return;
  stepHousesMonth(w);
  stepHouseEstatesMonth(w);
  stepTiesMonth(w);
}

/** Each 1 January, before anybody's fame moves: what their names are worth. */
export function stepGreatHousesYear(w: World): void {
  if (haveBegun(w)) stepPrestigeYear(w);
  // What the log has let go of them (`keepOfHouses`) is kept for so many years more.
  const from = addMonths(w.day, -12 * w.pack.params.houses.news.keptYears);
  if (w.houseNews.some(({ day }) => day < from)) w.houseNews = w.houseNews.filter(({ day }) => day >= from);
}

// ---- What is told

/** Of a market for which two of them have fought: the companies, by name; `first`: it was the first place. */
export interface MarketTold { sectorId: string; takerId: Id; taker: string; loserId: Id; loser: string; first?: 1 }

/** What each entry says besides which families it is about, and whom (`personId`). */
export interface HouseTold {
  /** What made it one: its wealth, or its name. `ours`: it is that of who is played; `first`: for the first time, and time stops for it (`greatDayOf`). */
  houseRose: { why: 'rich' | 'name'; ours?: 1; first?: 1 };
  houseFell: { why: 'faded' | 'died'; ours?: 1 };
  /** `personId` is who is of the first, `otherId` and `other` who they have married, of the second. */
  houseWedding: { otherId: Id; other: string };
  /** `left`: who decided for it is played now, and does for another. */
  houseHead: { how: 'died' | 'left' };
  /** Among how many heirs. */
  houseDivided: { n: number };
  allianceMade: { why: HouseReason };
  /** `again`: there was one already, and something new has happened. */
  feudBegun: { why: HouseReason; again?: 1 } & Partial<MarketTold>;
  /** A market has taken some years from it; `over`: the last. */
  allianceWorn: MarketTold & { over?: 1 };
  houseTieOver: { tie: HouseTie['kind']; how: 'time' | 'peace' | 'gone' };
  prestigeChanged: { stars: number; way: 'up' | 'down' };
  /** They have been partners in a company of who is played for as long as an alliance takes: it may be asked. */
  mayAlly: { company: string };
}

const isOfPlayer = (w: World, ...familyIds: (Id | undefined)[]): boolean => {
  const mine = playedHouse(w);
  return mine !== null && familyIds.some((id) => id !== undefined && (id === mine || tieBetween(w, id, mine) !== null));
};

/** Of those that are none of the player's business only the first are told of, by prestige. */
const isAmongTheFirst = (w: World, familyId: Id): boolean => {
  const theirs = w.houses[familyId]?.prestige ?? 0, { first } = w.pack.params.houses.news;
  return Object.values(w.houses).filter(({ prestige }) => prestige > theirs).length < first;
};

/** Which of them there are: told of all, for it is one every few years, and it takes nothing from what else is told in a year. */
const isOfList = (kind: NewsKind): boolean => kind === 'houseRose' || kind === 'houseFell';

function toldThisYear(w: World): number {
  const { y } = ymd(w.day);
  let told = 0;
  for (let i = w.news.length - 1; i >= 0 && ymd(w.news[i]!.day).y === y; i--) if ((HOUSE_NEWS as readonly string[]).includes(w.news[i]!.kind) && !isOfList(w.news[i]!.kind)) told++;
  return told;
}

/** Tells something of a great family, with its name, for it may be forgotten: to who plays, if it is about theirs or one tied to it, always; and of all, that they have become one or are one no more; of the first of the others, so many a year at most; of the rest nothing. Takes no id of the world. */
export function tellHouse<K extends HouseNews>(w: World, kind: K, familyId: Id, data: HouseTold[K], { withId, personId = null }: { withId?: Id; personId?: Id | null } = {}): void {
  const isOurs = isOfPlayer(w, familyId, withId);
  if (!isOurs && !isOfList(kind) && (!(isAmongTheFirst(w, familyId) || (withId !== undefined && isAmongTheFirst(w, withId))) || toldThisYear(w) >= w.pack.params.houses.news.aYear)) return;
  addWorkNews(w, {
    kind, companyId: null, personId,
    data: { ...(data as unknown as Record<string, string | number>), houseId: familyId, house: houseName(w, familyId), ...(withId !== undefined && { withId, with: houseName(w, withId) }) },
  }, isOurs);
}

// ---- Who closes what is open

/** Of who has died, once their estate is settled and before their will is let go, for it may say who comes after them. */
export function closeHousesOf(w: World, personId: Id, parts: readonly EstatePart[] = []): void {
  if (personId !== w.playerId && parts.length > 0) for (const key in w.houses) if (w.houses[key]!.headId === personId) tellHouse(w, 'houseDivided', Number(key), { n: parts.length });
  followHead(w, personId);
}

/** The last thing about who has died, once the boards have followed the shares: what those who have come to have something together do about it. */
export const settleHeirsOf = (w: World, personId: Id, parts: readonly EstatePart[]): void => agreeAmongHeirs(w, personId, parts);

// ---- What must hold

/** Each a family there is, led by somebody alive of it, who leads no other; that of who is played, led by them, for as long as the dynasty goes on; ties of two of them, one a pair, in order, and with an end. */
export function checkHouses(w: World, report: (problem: string) => void): void {
  const { dynasty, playerId, passing } = w;
  const isPlayed = (familyId: Id) => familyId === dynasty?.familyId, leading = new Set<Id>();
  for (const key in w.houses) {
    const familyId = Number(key), { headId, fadingSince, great } = w.houses[familyId]!, head = w.persons[headId];
    if (w.families[familyId] === undefined) report(`house ${key}: of a family that is not there`);
    if (head === undefined || (head.deathDay !== null && !(isPlayed(familyId) && passing?.deadId === headId))) report(`house ${key}: led by ${headId}, dead or missing`);
    if (isPlayed(familyId) ? headId !== playerId : head?.familyId !== familyId) report(`house ${key}: led by ${headId}, who is not of it`);
    if (leading.has(headId)) report(`house ${key}: led by ${headId}, who leads two`);
    leading.add(headId);
    if (isPlayed(familyId) && fadingSince !== undefined && !isGreat(w, familyId)) report(`house ${key}: that of who is played, fading and not great`);
    if (!isPlayed(familyId) && great !== undefined) report(`house ${key}: not that of who is played, and great besides`);
  }
  if (dynasty !== null && (w.houses[dynasty.familyId] === undefined) !== (dynasty.ended !== undefined)) report('the family of who is played has a name and ties for as long as the dynasty goes on');
  w.houseTies.forEach(({ a, b, since, until }, i) => {
    const what = `tie between houses ${a} and ${b}`, before = w.houseTies[i - 1];
    if (a >= b || w.houses[a] === undefined || w.houses[b] === undefined) report(`${what}: not two of them`);
    if (until <= since) report(`${what}: until ${until}, since ${since}`);
    if (before !== undefined && (before.a > a || (before.a === a && before.b >= b))) report(`${what}: out of order, or there twice`);
  });
  let last = GREAT_FROM - 1;
  for (const record of [w.persons, w.past, w.families]) for (const key in record) if (isHouseKinId(Number(key))) last = Math.max(last, Number(key));
  if (w.nextHouseKinId <= last) report(`the next id of the great families is ${w.nextHouseKinId}, and ${last} is taken`);
}

