/**
 * A stretch of a saved game, played by a player who does a little of everything, always the same:
 * what two engines make of the same save can then be compared. It asks everything of the engine it is
 * given, so that it can run with one that was published before.
 */
import { createHash } from 'node:crypto';
import { isHoldingId } from '../../src/engine/holdingIds';
import { answerOf, placeIn } from '../../src/engine/sought';
import type { Command, CommandResult, World } from '../../src/engine/types';

export interface AnyEngine {
  deserialize: (text: string) => World;
  serialize: (w: World) => string;
  advanceDays: (w: World, days: number) => unknown;
  applyCommand: (w: World, command: Command) => CommandResult;
}

/** What each version has added to a world and to its player: left out, for it to be compared with one of before. */
const ADDED: Record<number, { world: string[]; player: string[] }> = {
  9: { world: ['nextWorkId', 'setbacks'], player: ['jobOffers', 'applications', 'delegated'] },
  10: { world: [], player: ['worked'] },
  11: { world: ['bonds'], player: ['knownTraits'] },
  12: { world: [], player: ['lifeCards', 'lifeSince', 'lifeLast', 'favours', 'lifeLoans', 'lifeBusy'] },
  13: { world: ['dynasty'], player: ['courtship', 'wantsChild', 'parted', 'strain', 'moments'] },
  14: { world: ['holdingIds', 'nextHoldingId', 'holdingCash'], player: [] },
  15: { world: ['wills', 'gifts', 'taxDue', 'pacts', 'passing'], player: [] },
  16: { world: ['houses', 'houseTies', 'houseNews', 'nextHouseKinId'], player: [] },
  17: { world: [], player: ['talks', 'talksShut', 'publicLife'] },
};

/**
 * For `JSON.stringify`: leaves out what version 11 keeps of a life, on people, on the dead and on posts, which nothing in the world reads.
 */
export const withoutLives = (key: string, value: unknown): unknown => (key === 'deeds' || key === 'chairSince' ? undefined : value);

/**
 * The same, and leaves out the posts of the dead who are remembered only because something names them: since version 11 the one they held on
 * their last day is there too. The fingerprints compared with it were taken again with the engine of before (b803518).
 */
export function withoutLastPosts(key: string, value: unknown): unknown {
  const isOnlyNamed = typeof value === 'object' && value !== null && 'why' in value && Array.isArray(value.why) && value.why.length === 0;
  return isOnlyNamed ? { ...value, posts: [] } : withoutLives(key, value);
}

/** The world with nobody known by everybody, as every game was before version 17: opened again they are as popular as what they are makes them, which is shown, and moves nothing for who stays private. */
export const unknownToAll = (w: World): World => ({ ...w, persons: Object.fromEntries(Object.entries(w.persons).map(([id, person]) => [id, { ...person, repPublic: 0 }])) });

/** And that others had paid for the shares of a company of the player's that has failed, which the log keeps since then for whoever may come to be talked about: nothing else reads it. */
const withoutOthers = ({ news }: World): Pick<World, 'news'> => ({ news: news.map((one) => { if (one.kind !== 'bankrupt' || !('others' in one.data)) return one; const { others, ...data } = one.data; void others; return { ...one, data }; }) });

/** Everything there is in the world but its data pack, the number of its version, and what came after that version. */
function fingerprintOf(version: number, w: World): string {
  const added = Object.entries(ADDED).filter(([since]) => Number(since) > version).map(([, fields]) => fields);
  const without = (record: object, fields: string[]) => Object.fromEntries(Object.entries(record).filter(([key]) => !fields.includes(key)));
  const player = w.player === null ? null : without(w.player, added.flatMap((fields) => fields.player));
  // Where the cash of who has come into the world for a family is kept is nothing of the game: here with that of the others, as when these were taken.
  const all = Object.entries({ ...w.cash, ...w.holdingCash }), ofHoldings = ([id]: [string, number]) => isHoldingId(Number(id));
  w = { ...(version < 17 ? { ...unknownToAll(w), ...withoutOthers(w) } : version < 18 ? { ...w, ...withoutOthers(w) } : w), cash: Object.fromEntries(all.filter((one) => !ofHoldings(one))), holdingCash: Object.fromEntries(all.filter(ofHoldings)) };
  return createHash('sha256').update(JSON.stringify({ ...without(w, added.flatMap((fields) => fields.world)), pack: null, version: 0, player }, version < 11 ? withoutLives : undefined)).digest('hex');
}
export const fingerprintOf8 = (w: World): string => fingerprintOf(8, w);
export const fingerprintOf9 = (w: World): string => fingerprintOf(9, w);
/** Of founded companies, too, and of the posts they have ended, the player has a record only once there is one. */
export const fingerprintOf10 = (w: World): string => fingerprintOf(10, w);

export const fingerprintOf11 = (w: World): string => fingerprintOf(11, w);
export const fingerprintOf12 = (w: World): string => fingerprintOf(12, w);
export const fingerprintOf13 = (w: World): string => fingerprintOf(13, w);
export const fingerprintOf14 = (w: World): string => fingerprintOf(14, w);
export const fingerprintOf15 = (w: World): string => fingerprintOf(15, w);
export const fingerprintOf16 = (w: World): string => fingerprintOf(16, w);
export const fingerprintOf17 = (w: World): string => fingerprintOf(17, w);

/** What the player does on the nth day; the answers are part of what is compared. */
export function movesOf(w: World, n: number): Command[] {
  const moves: Command[] = [];
  const me = w.playerId!;
  for (const motionId of w.attention.motionIds) moves.push({ c: 'castVote', motionId, vote: motionId % 3 === 0 ? 'no' : 'yes' });
  const mine = w.companyIds.filter((id) => (w.companies[id]!.shares[me] ?? 0) > 0);
  const seated = w.companyIds.filter((id) => w.companies[id]!.board?.seats.some(({ personId }) => personId === me));
  const listed = w.companyIds.filter((id) => w.companies[id]!.listed);
  if (n % 30 === 5 && listed.length > 0) {
    moves.push({ c: 'tradeListed', companyId: listed[n % listed.length]!, side: 'buy', shares: 5 });
    for (const companyId of mine) moves.push({ c: 'tradeListed', companyId, side: 'sell', shares: 2 });
  }
  for (const bidId of w.attention.bidIds) moves.push(bidId % 2 === 0 ? { c: 'refuseBid', bidId } : { c: 'acceptBid', bidId, shares: 1 });
  if (n % 90 === 20) for (const companyId of mine) moves.push({ c: 'proposeMotion', companyId, kind: 'dividend' });
  if (n % 90 === 50) for (const companyId of mine) moves.push({ c: 'proposeCourse', companyId, course: n % 180 === 50 ? 'growth' : 'profit' });
  if (n === 100) for (const companyId of mine) moves.push({ c: 'proposeMotion', companyId, kind: 'replaceCeo' });
  if (n % 7 === 0) {
    for (const id of seated) for (const motionId of w.companies[id]!.pendingMotionIds.slice(0, 1)) moves.push({ c: 'deferItem', motionId });
  }
  if (n === 300 || n === 420) for (const companyId of seated) moves.push({ c: 'leaveSeat', companyId, what: 'chair' });
  if (n === 330) for (const companyId of seated) moves.push({ c: 'standForChair', companyId });
  if (n === 600) for (const companyId of seated) moves.push({ c: 'leaveSeat', companyId, what: 'seat' });
  return moves;
}

/** What a player at work does on the nth day: chooses what happens to their company now one way and now the other, and takes every other post they are offered. */
export function workMovesOf(w: World, n: number): Command[] {
  const moves: Command[] = [];
  for (const { id, openedDay } of Object.values(w.setbacks)) if (w.day - openedDay >= 3) moves.push({ c: 'answerSetback', setbackId: id, option: id % 2 });
  for (const { id, openedDay } of Object.values(w.player!.jobOffers)) if (w.day - openedDay >= 5) moves.push({ c: 'answerJobOffer', offerId: id, accept: id % 2 === 0 });
  if (n === 500) for (const { companyId, kind, area } of w.roles[w.playerId!] ?? []) if (kind === 'cLevel') moves.push({ c: 'resign', post: { companyId, kind, area } });
  return moves;
}

/** What a player who has founded companies does on the nth day, besides working: puts more money in one, tries to change its logo, and lets go of it. */
export function founderMovesOf(w: World, n: number): Command[] {
  const moves = workMovesOf(w, n);
  for (const id of Object.keys(w.player!.founded ?? {}).map(Number)) {
    if (w.companies[id] === undefined) continue;
    if (n % 120 === 40) moves.push({ c: 'addOwnMoney', companyId: id, amount: 20_000_00 });
    if (n === 60) moves.push({ c: 'setLogo', companyId: id, logo: null });
    if (n === 600) moves.push({ c: 'closeCompany', companyId: id });
  }
  return moves;
}

/** What a player with a character does on the nth day, besides all that: leaves a course and starts another. */
export function characterMovesOf(w: World, n: number): Command[] {
  const moves = founderMovesOf(w, n);
  if (n === 150) moves.push({ c: 'leaveCourse' });
  const [course] = w.pack.params.study.courses;
  if (n === 200) moves.push({ c: 'startCourse', courseId: course!.id, ability: 'product', sectorId: null, cost: course!.cost, part: 1, raises: false });
  return moves;
}

/** What a player with a family does on the nth day, besides all that: time for who they are married to, a name for who is born, and a while later no more children. */
export function familyMovesOf(w: World, n: number): Command[] {
  const moves = characterMovesOf(w, n);
  const { gestures } = w.pack.params.marriage;
  if (n % 30 === 10) for (const gesture of ['evening', 'relatives'] as const) moves.push({ c: 'court', gesture, cost: gestures[gesture].cost[w.player!.lifestyle] });
  if (n % 50 === 25) for (const personId of w.persons[w.playerId!]!.kin?.children ?? []) moves.push({ c: 'nameChild', personId, firstName: 'Ada' });
  if (n === 450) moves.push({ c: 'tryForChild', on: false });
  return moves;
}

/** What a player with holdings does on the nth day, besides all that: trades through the lower one, has it give up some shares, and in the end does without the higher one. */
export function holdingMovesOf(w: World, n: number): Command[] {
  const moves = familyMovesOf(w, n);
  // The world may have some of its own.
  const [low, top] = w.holdingIds.filter((id) => w.companies[id]!.ceoId === w.playerId);
  if (low === undefined) return moves;
  const [under] = (w.holdings[low] ?? []).filter((id) => w.companies[id]!.listed);
  if (n % 60 === 15 && under !== undefined) moves.push({ c: 'tradeListed', companyId: under, side: n % 120 === 15 ? 'buy' : 'sell', shares: 3, via: low });
  if (n === 200 && under !== undefined) moves.push({ c: 'handUp', holdingId: low, companyId: under, shares: 5 });
  if (n % 90 === 45 && top !== undefined) moves.push({ c: 'askDividend', companyId: top, payout: 0.5 });
  if (n === 640 && top !== undefined) moves.push({ c: 'dissolveHolding', holdingId: top });
  return moves;
}

/** What a player who sees to what they leave does on the nth day, besides all that: gives a little, writes another will, and in the end votes alone again. */
export function estateMovesOf(w: World, n: number): Command[] {
  const moves = holdingMovesOf(w, n);
  const me = w.playerId!, to = w.persons[me]?.wed?.to, [child] = w.persons[me]?.kin?.children ?? [];
  // A little money is under what is taxed.
  if (n % 100 === 35 && to !== undefined) moves.push({ c: 'give', to, companyId: null, amount: 1_000_00, tax: 0 });
  if (n === 250 && child !== undefined) moves.push({ c: 'writeWill', will: { heirId: child, shares: {}, cash: [], rest: [[child, 1000]] } });
  if (n === 550) for (const pactId of Object.keys(w.pacts).map(Number)) moves.push({ c: 'leavePact', pactId });
  return moves;
}

/** What a player who looks for people by name does on the nth day, besides all that: sees often those they know, and has somebody they had sought lead a company of theirs, on the terms they ask. */
export function soughtMovesOf(w: World, n: number): Command[] {
  const me = w.playerId!, moves: Command[] = [], { cost } = w.pack.params.bonds.gestures.each.time;
  if (n % 190 === 10) for (const personId of Object.keys(w.player!.met).map(Number).slice(0, 3)) moves.push({ c: 'approach', personId, how: 'time', ability: null, via: null, cost: cost[w.player!.lifestyle] });
  if (n === 50) for (const c of Object.values(w.companies)) {
    const exec = c.ceoId === me ? Object.values(c.execs).find((one) => one?.sought) : undefined;
    if (exec == null) continue;
    const { payM, sharesPermille } = answerOf(w, placeIn(w, c, 'ceo'), exec.personId);
    moves.push({ c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: exec.personId, payM, sharesPermille });
  }
  return moves;
}

/**
 * Plays that many days of the save, saving and opening it again every so many: the world it comes to, and what
 * the player was answered. `first` is done to the world as soon as it is opened; `more` is what the player does each day besides.
 */
export function playOn(
  engine: AnyEngine, text: string, days: number, reloadEvery: number | null, first: (w: World) => void = () => {},
  more: (w: World, n: number) => Command[] = () => [],
): { w: World; answers: Record<string, number> } {
  let w = engine.deserialize(text);
  first(w);
  const answers: Record<string, number> = {};
  for (let n = 1; n <= days; n++) {
    for (const command of [...movesOf(w, n), ...more(w, n)]) {
      const result = engine.applyCommand(w, command);
      const key = `${command.c} ${result.ok ? 'ok' : result.error}`;
      answers[key] = (answers[key] ?? 0) + 1;
    }
    engine.advanceDays(w, 1);
    if (reloadEvery !== null && n % reloadEvery === 0) w = engine.deserialize(engine.serialize(w));
  }
  return { w, answers };
}
