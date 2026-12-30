/**
 * The board of directors of a company: who has a right to a seat, who sits there and
 * who chairs it. A company has one from its first shareholder who is not a founder,
 * and then for life. Seats and posts are all this module writes: no price and no
 * belief of the market (`nameFactor`, `marketView`, `maturity`, `price`).
 */
import { personOf } from './beside';
import { blocOf, byVoice, voiceIn } from './blocs';
import { companiesOf, isFounder, ownersAtTop } from './captable';
import { fameOf } from './fame';
import { addNews } from './news';
import { cancelPendingOn } from './pending';
import { createPerson } from './people';
import { isInHand, isMinor } from './kin';
import { GROUP_DRAW } from './kinIds';
import { drawDistinct, hash01 } from './rng';
import { isBoardVoting, knowsItem, pendingMotions, unseat } from './governance';
import { isHoldingId } from './holdingIds';
import { everyCompany, isHolding } from './holdings';
import { isInOrderStill, noteInOrder, votesMoved } from './inOrder';
import { pactsOn } from './pacts';
import { addRole, attentionCost, attentionOf, canTake, removeRole, rolesOf, seatOf } from './roles';
import { holdingsIn } from './voices';
import { PUBLIC } from './types';
import type {
  Board, BoardBlocs, Company, Id, InvestorRight, Motion, Round, Seat, SeatKind, World,
} from './types';

export type { Bloc, BoardBlocs } from './types';
// Here for whoever asks about a board; they live with the posts, which the votes read too.
export { directorsOf, seatOf } from './roles';

export interface SeatClaim {
  holderId: Id;
  kind: 'stake' | 'investor';
  priority: number;
  /** One of the seats that make the majority of whoever has more than half of the shares: before all the others. */
  controls?: true;
}

/** So that a stake of exactly three fifths counts as three seats of a fifth each. */
const ROUNDING = 1e-9;

/**
 * Whether some holder (the public included) is not a founder, with those shares: today's, or what they would be. A holding is none if nobody but founders has a part of it,
 * at whatever level: who puts what they have founded in a holding of their own has let nobody in.
 */
export function hasOutsideHolder(w: World, c: Company, shares: Record<Id, number> = c.shares): boolean {
  // Said at once of most: the public, or whoever has sent somebody to the board and is no person, is no founder.
  const isStranger = (id: Id | null) => id !== null && !isHoldingId(id) && (shares[id] ?? 0) > 0 && personOf(w, id) === undefined;
  if (isStranger(PUBLIC) || (c.board?.seats.some(({ holderId }) => isStranger(holderId)) ?? false)) return true;
  for (const key in shares) {
    const id = Number(key);
    if (isFounder(w, c, id)) continue;
    if (!isHoldingId(id) || !ownersAtTop(w, id).every((one) => isFounder(w, c, one))) return true;
  }
  return false;
}

/** The seats that make a strict majority of a board of that size: 2 of 3, 3 of 4 or 5, 4 of 6 or 7. */
export function majorityOf(size: number): number {
  return Math.floor(size / 2) + 1;
}

const NOBODY: ReadonlySet<Id> = new Set();

/** Who has strictly more than half of those shares, and so the majority of the board; null if nobody has. The public never. */
export function controllerOf(shares: Record<Id, number>, outstanding: number): Id | null {
  for (const key in shares) {
    // Whole numbers of shares: exactly half is not more than half.
    if (2 * shares[key as unknown as Id]! > outstanding && Number(key) !== PUBLIC) return Number(key);
  }
  return null;
}

/** Whether the holder still has at least half of the shares the right came with. */
export function stands(right: InvestorRight, shares: Record<Id, number>): boolean {
  return (shares[right.holderId] ?? 0) >= Math.ceil(right.shares / 2);
}

/**
 * Rights to a seat, strongest first. A holder (never the public) has one for each
 * `stakePerSeat` of the company, or one if it has a standing right from a round and
 * less than that; the k-th of a holder ranks as its stake divided by k; equals by
 * ascending holder.
 *
 * Whoever has more than half of the shares has as many as make a strict majority of
 * the board, however large the rights of the others make it, and those come before
 * all the others: what is left is for the rest, larger stakes first.
 *
 * The holdings that somebody decides for, and the relatives in a pact that they lead (`voiceIn`), are one holder with them: the seats are named by
 * who decides, and a majority may be made of what they have themself and through several of them.
 *
 * `shares`, `outstanding` and `rights` let a preview ask "what if".
 */
export function seatClaims(
  w: World,
  c: Company,
  shares: Record<Id, number> = c.shares,
  outstanding: number = c.sharesOutstanding,
  rights: InvestorRight[] = c.board?.investorRights ?? [],
): SeatClaim[] {
  if (outstanding <= 0) return [];
  const { stakePerSeat } = w.pack.params.team.board;
  // Those of today are known without looking through its holders: it is asked of every company each month.
  const by = shares === c.shares ? blocOf(w, c) : byVoice(w, c.id, shares);
  const controller = controllerOf(by, outstanding);
  const standing = rights.length === 0 ? NOBODY : new Set(rights.filter((right) => stands(right, shares)).map(({ holderId }) => voiceIn(w, { id: c.id, shares }, holderId) ?? holderId));
  const claims: SeatClaim[] = [];
  let ofController = 0;
  for (const key in by) {
    const holderId = Number(key);
    const part = by[holderId]! / outstanding;
    if (holderId === PUBLIC || !(part > 0)) continue;
    const byStake = Math.floor(part / stakePerSeat + ROUNDING);
    if (holderId === controller) {
      ofController = byStake;
      continue;
    }
    const byRound = byStake === 0 && standing.has(holderId);
    const kind = byStake > 0 ? 'stake' : 'investor';
    for (let k = 1; k <= (byRound ? 1 : byStake); k++) claims.push({ holderId, kind, priority: part / k });
  }
  const strongestFirst = (a: SeatClaim, b: SeatClaim) => b.priority - a.priority || a.holderId - b.holderId;
  if (controller === null) return claims.sort(strongestFirst);

  // The smallest board, from that of the stage up, where the majority and everybody else have room; or the largest.
  const { maxSize } = w.pack.params.team.board;
  const others = claims.length;
  let size = boardSize(w, c, 0);
  while (size < maxSize && Math.max(ofController, majorityOf(size)) + others > size) size += 1;
  const part = by[controller]! / outstanding;
  const control: SeatClaim[] = [];
  for (let k = 1; k <= Math.max(ofController, majorityOf(size)); k++) {
    const claim = { holderId: controller, kind: 'stake', priority: part / k } as const;
    if (k <= majorityOf(size)) control.push({ ...claim, controls: true });
    else claims.push(claim);
  }
  return [...control, ...claims.sort(strongestFirst)];
}

/** As large as the stage says, larger if the rights to a seat are more, never beyond the largest. */
export function boardSize(w: World, c: Company, claims: number): number {
  const { sizeByStage, maxSize } = w.pack.params.team.board;
  return Math.min(maxSize, Math.max(sizeByStage[c.stage], claims));
}

/**
 * The seats the holder has a right to on a board whose size is frozen by a vote: as
 * many as its claims, and never less than the majority of the board as it is if it has
 * more than half of the shares. Somebody else who sells during the vote would make the
 * board to come smaller, and must not cost the holder their majority of this one.
 */
export function rightsOnFrozen(c: Company, claims: SeatClaim[], holderId: Id): number {
  const theirs = claims.filter((claim) => claim.holderId === holderId);
  const least = theirs.some((claim) => claim.controls === true) ? majorityOf(c.board?.size ?? 0) : 0;
  return Math.max(theirs.length, least);
}

function isLiving(w: World, personId: Id): boolean {
  const person = w.persons[personId];
  return person !== undefined && person.deathDay === null;
}

/** The board of the company, an empty one if it had none. */
function boardOf(w: World, c: Company): Board {
  return (c.board ??= { size: boardSize(w, c, 0), seats: [], chairId: null, chairSinceDay: null, investorRights: [] });
}

/** Whether the seat is the holder's: they sit there, or somebody does in their right. */
const isSeatOf = (seat: Pick<Seat, 'personId' | 'holderId'>, holderId: Id) =>
  seat.personId === holderId || seat.holderId === holderId;

/** The seats the holder has on the board: their own and those of whoever sits in their right. */
export function seatsOf(c: Company, holderId: Id): number {
  return (c.board?.seats ?? []).filter((seat) => isSeatOf(seat, holderId)).length;
}

/** Takes back what was told today of the seats of the player in those companies. */
export function forgetSeatNews(w: World, companyIds: ReadonlySet<Id>): void {
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
    if (w.news[i]!.kind !== 'seatChanged' || !companyIds.has(w.news[i]!.companyId!)) continue;
    w.news.splice(i, 1);
    w.playerNewsCount -= 1;
  }
}

/**
 * Tells the player that they have one seat more, or fewer, on the board of the
 * company. One entry a day for each company says where the day has brought them:
 * seats gained or lost against those they had when it began, and nothing if they are
 * as many again. Crossing a fifth ten times in a day is not ten pieces of news.
 */
function tellSeat(w: World, c: Company, player: Id, delta: 1 | -1): void {
  // Of who has died, or is retiring, it is told whose their seats are now (`seatsPassed`, succession.ts); and what had been told of them that day is not of who comes after.
  if (w.persons[player]?.deathDay !== null) return;
  const seats = seatsOf(c, player);
  let at = -1;
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
    const { kind, companyId, personId } = w.news[i]!;
    if (kind === 'headRetired' && personId === player) return;
    if (kind === 'headDied' || kind === 'headRetired') break;
    if (kind !== 'seatChanged' || companyId !== c.id) continue;
    at = i;
    break;
  }
  if (at === -1) {
    const data = { change: delta > 0 ? 'gained' : 'lost', seats, from: seats - delta };
    addNews(w, { kind: 'seatChanged', companyId: c.id, personId: null, data }, true);
    return;
  }
  const entry = w.news[at]!;
  // An entry written before the start of the day was kept says only where it had come to.
  const from = typeof entry.data.from === 'number' ? entry.data.from : seats - delta;
  if (seats === from) {
    w.news.splice(at, 1);
    w.playerNewsCount -= 1;
    // An entry of its own: a copy of the world, on which something is tried, shares those of the world.
  } else w.news[at] = { ...entry, data: { change: seats > from ? 'gained' : 'lost', seats, from } };
}

function sit(w: World, c: Company, personId: Id, kind: SeatKind, holderId: Id | null): void {
  c.board!.seats.push({ personId, kind, holderId, sinceDay: w.day });
  addRole(w, { personId, companyId: c.id, kind: 'director', area: null, sinceDay: w.day });
  if (w.playerId === null || !isSeatOf({ personId, holderId }, w.playerId)) return;
  tellSeat(w, c, w.playerId, 1);
  // Nobody tells the player what a room they have sent somebody to is discussing.
  if (personId !== w.playerId) return;
  noteTable(w, c);
}

/** Whoever comes into the room sees what is on the table, and whoever comes to lead the company is told most of it. */
export function noteTable(w: World, c: Company): void {
  for (const m of pendingMotions(w, c.id)) noteInsider(w, m);
}

/**
 * Notes on an item about buying another company that the player knows of it: they
 * sit on the board that decides it, in person, or lead the company (`knowsItem`). They know it
 * until the item is closed and carried out, whatever they sell meanwhile. What they
 * had pending on the company to be bought is called off the moment they come to know:
 * an offer made before they took the seat would otherwise go through with what they
 * have heard since.
 */
export function noteInsider(w: World, m: Motion): void {
  if (m.kind !== 'acquire' || m.playerKnows === true || w.playerId === null) return;
  if (m.status === 'rejected' || !knowsItem(w, w.playerId, m)) return;
  m.playerKnows = true;
  if (m.payload.targetId !== undefined) cancelPendingOn(w, m.payload.targetId);
}

/** Takes the person off the board, and off the chair; nothing if they do not sit. What they had said on the items still open goes with them. */
function takeSeat(w: World, c: Company, personId: Id): void {
  const { board } = c;
  const seat = board?.seats.find((other) => other.personId === personId);
  if (board === null || seat === undefined) return;
  // They leave the room knowing what is on its table: see `mayTrade`.
  if (personId === w.playerId) {
    for (const m of pendingMotions(w, c.id)) if (m.body === 'board') m.playerSaw = true;
  }
  const wasChair = board.chairId === personId;
  board.seats = board.seats.filter((other) => other.personId !== personId);
  // While the board still says since when they chaired it: what that taught them depends on it.
  removeRole(w, personId, c.id, wasChair ? 'chair' : 'director');
  if (wasChair) [board.chairId, board.chairSinceDay] = [null, null];
  unseat(w, c, personId);
  if (w.playerId !== null && isSeatOf(seat, w.playerId)) tellSeat(w, c, w.playerId, -1);
}

/**
 * The person leaves the seat they have on the board of the company, and the chair with
 * it: they have died, or have other things to do. Seats left during a vote wait for it to
 * close, but for one: whoever has more than half of the shares sends somebody else at once,
 * who says what the one before had said. Otherwise a delegate hired elsewhere on the day
 * of the meeting would cost them the majority they have a right to.
 */
export function leaveSeat(w: World, c: Company, personId: Id): void {
  const seat = seatOf(c, personId);
  if (seat === null) return;
  const said = saidBy(w, c, personId);
  takeSeat(w, c, personId);
  const { holderId } = seat;
  if (holderId === null || holderId !== controllerOf(blocOf(w, c), c.sharesOutstanding) || !isBoardVoting(w, c)) return;
  if (seatsOf(c, holderId) >= rightsOnFrozen(c, seatClaims(w, c), holderId)) return;
  replace(w, c, seat, said);
}

/** How the director has voted on the items of the board not carried out yet. */
function saidBy(w: World, c: Company, personId: Id): [Motion, 'yes' | 'no'][] {
  return pendingMotions(w, c.id).flatMap((m) => {
    const vote = m.body === 'board' ? m.votes[personId] : undefined;
    return vote === undefined ? [] : [[m, vote] as [Motion, 'yes' | 'no']];
  });
}

/** Somebody else, or `next`, takes the seat that has just been left, in the same right, and has said what the one before had. */
function replace(w: World, c: Company, { personId, kind, holderId }: Seat, said: [Motion, 'yes' | 'no'][], next = recruitDirector(w, c, personId)): void {
  sit(w, c, next, kind, holderId);
  for (const [m, vote] of said) if (m.status === 'open') m.votes[next] = vote;
}

/**
 * A director who is well but no longer wants to sit leaves the seat, and the chair with
 * it. One that is nobody's by right stays vacant; one held in a right goes at once to
 * somebody else sent in that right, even during a vote: left vacant, it would come back
 * to who has just left it. False if they do not sit there.
 */
export function resignSeat(w: World, c: Company, personId: Id): boolean {
  const seat = seatOf(c, personId);
  if (seat === null) return false;
  const said = saidBy(w, c, personId);
  takeSeat(w, c, personId);
  if (seat.holderId !== null) replace(w, c, seat, said);
  return true;
}

/**
 * The holder of a right sits in person where somebody they have sent does, in a seat that is theirs
 * today: whoever does not chair the board makes way before who does. The seat stays the same and in
 * the same right; what had been voted from it on the open items stands. False if nobody sits there
 * in their right, if they sit there already, or if their shares no longer give them a seat.
 */
export function takeBackSeat(w: World, c: Company, holderId: Id): boolean {
  if (!isLiving(w, holderId) || seatOf(c, holderId) !== null) return false;
  if (rightsOnFrozen(c, seatClaims(w, c), holderId) === 0) return false;
  const sent = (c.board?.seats ?? []).filter((seat) => seat.holderId === holderId);
  const seat = sent.find(({ personId }) => personId !== c.board!.chairId) ?? sent[0];
  if (seat === undefined) return false;
  const said = saidBy(w, c, seat.personId);
  takeSeat(w, c, seat.personId);
  sit(w, c, holderId, seat.kind, holderId);
  for (const [m, vote] of said) if (m.status === 'open') m.votes[holderId] = vote;
  return true;
}

/** The Chair goes back to a plain seat, and the board has no Chair until it elects one. False if they do not chair it. */
export function resignChair(w: World, c: Company, personId: Id): boolean {
  const { board } = c;
  if (board === null || board.chairId !== personId) return false;
  backToSeat(w, c, personId);
  [board.chairId, board.chairSinceDay] = [null, null];
  return true;
}

/** Whoever chaired the board is a plain director again, since the day they sat down. */
function backToSeat(w: World, c: Company, personId: Id): void {
  removeRole(w, personId, c.id, 'chair');
  addRole(w, { personId, companyId: c.id, kind: 'director', area: null, sinceDay: seatOf(c, personId)!.sinceDay });
}

/** Leaves every seat the person has, on every board, and every chair. */
export function vacateSeats(w: World, personId: Id): void {
  for (const role of [...rolesOf(w, personId)]) {
    if (role.kind !== 'director' && role.kind !== 'chair') continue;
    const c = w.companies[role.companyId];
    if (c !== undefined) leaveSeat(w, c, personId);
  }
}

/**
 * Whether somebody may be sent to one more board, as a delegate or an independent:
 * with the attention for it, and, if run by the game, not yet on as many boards as
 * one may be sent to. A seat costs so little attention that it alone would let the
 * most famous sit on twenty.
 */
function canBeSent(w: World, c: Company, personId: Id): boolean {
  if (!canTake(w, personId, 'director', c.id)) return false;
  if (personId === w.playerId) return true;
  const seats = rolesOf(w, personId).filter((role) => role.kind === 'director' || role.kind === 'chair').length;
  return seats < w.pack.params.team.board.maxSeats;
}

/** Whether somebody run by the game would take a seat there: alive, not seated there already, and free to be sent to one more board. */
export function wouldSit(w: World, c: Company, personId: Id): boolean {
  return isLiving(w, personId) && personId !== w.playerId && seatOf(c, personId) === null && canBeSent(w, c, personId);
}

/**
 * Somebody for a seat: the most famous of a few people open to a post, drawn at
 * random, who may be sent to one more board and do not sit there already; somebody
 * new to the world if none of them will do. `butNot`: who has just left a seat there.
 */
export function recruitDirector(w: World, c: Company, butNot: Id | null = null): Id {
  if (isHolding(c)) return recruitForHolding(w, c, butNot);
  let best: Id | null = null;
  for (const id of drawDistinct(w, w.talent, w.pack.params.team.candidatesPerSearch)) {
    if (id === butNot || !wouldSit(w, c, id)) continue;
    const [fame, most] = [fameOf(w, id), fameOf(w, best)];
    if (best === null || fame > most || (fame === most && id < best)) best = id;
  }
  return best ?? createPerson(w).id;
}

/** Among the draws of groups, that of who comes to the board of a holding. */
const FOR_SEAT = 1;

/** The same for a holding, of which nothing draws from the generator of the world: the first who would come, in an order of its own for each day and seat. */
function recruitForHolding(w: World, c: Company, butNot: Id | null): Id {
  const seat = c.board?.seats.length ?? 0;
  // Only who comes before the best so far is asked: of thousands, a handful.
  const first = (ids: readonly Id[], would: (id: Id) => boolean): Id | null => {
    let best: Id | null = null, least = Infinity;
    for (const id of ids) {
      const at = hash01(w.seed, c.id, GROUP_DRAW, FOR_SEAT, w.day, seat, id);
      if (at < least && id !== butNot && would(id)) [best, least] = [id, at];
    }
    return best;
  };
  const would = (id: Id) => wouldSit(w, c, id);
  return first(w.talent, would) ?? first(Object.keys(w.persons).map(Number), (id) => !isMinor(w, id) && !isInHand(w, id) && would(id)) ?? createPerson(w).id;
}

/** Gives a living person who may be sent to one more board a vacant seat that is nobody's by right. */
export function seatIndependent(w: World, c: Company, personId: Id): boolean {
  const { board } = c;
  if (board === null || board.seats.length >= board.size) return false;
  if (!isLiving(w, personId) || seatOf(c, personId) !== null || !canBeSent(w, c, personId)) return false;
  sit(w, c, personId, 'independent', null);
  return true;
}

/** Takes the seat from a director who sits by nobody's right. */
export function removeIndependent(w: World, c: Company, personId: Id): boolean {
  if (seatOf(c, personId)?.kind !== 'independent') return false;
  takeSeat(w, c, personId);
  return true;
}

/**
 * Whether a director has the attention to chair the board: the chair takes the place
 * of the plain seat, so what that seat costs is given back. The player answers for
 * their own excess.
 */
export function canChair(w: World, c: Company, personId: Id): boolean {
  if (!isLiving(w, personId)) return false;
  if (personId === w.playerId) return true;
  const { attention, attentionLimit } = w.pack.params.team;
  const seat = attentionCost(w, { personId, companyId: c.id, kind: 'director' });
  return attentionOf(w, personId) - seat + attention.chair <= attentionLimit;
}

/**
 * Who would chair the board if it were for the game to say: the most famous director
 * with the attention for it, the lowest id among equals; never the player, who is not
 * given a chair unasked, nor one of `but`; null if nobody can.
 */
export function chairCandidate(w: World, c: Company, but: readonly Id[] = []): Id | null {
  let chair: Id | null = null;
  for (const { personId } of c.board?.seats ?? []) {
    if (personId === w.playerId || but.includes(personId) || !canChair(w, c, personId)) continue;
    const [fame, most] = [fameOf(w, personId), fameOf(w, chair)];
    if (chair === null || fame > most || (fame === most && personId < chair)) chair = personId;
  }
  return chair;
}

/**
 * Makes a director the Chair; whoever chaired goes back to a plain seat. False, and
 * nothing changes, if the person does not sit on the board, chairs it already or
 * has not the attention for it.
 */
export function setChair(w: World, c: Company, personId: Id): boolean {
  const { board } = c;
  const seat = seatOf(c, personId);
  if (board === null || seat === null || board.chairId === personId || !canChair(w, c, personId)) return false;
  if (board.chairId !== null) backToSeat(w, c, board.chairId);
  removeRole(w, personId, c.id, 'director');
  addRole(w, { personId, companyId: c.id, kind: 'chair', area: null, sinceDay: seat.sinceDay });
  [board.chairId, board.chairSinceDay] = [personId, w.day];
  return true;
}

/** Records the seat a holder has won as a condition of a round; `syncBoard` then gives it. */
export function grantInvestorRight(w: World, c: Company, holderId: Id, roundId: Id, shares: number): void {
  boardOf(w, c).investorRights.push({ holderId, roundId, shares, sinceDay: w.day });
}

/**
 * Seats by whose right they are: a founder's, another holder's, nobody's. Whoever
 * has more than half of `size` has the majority.
 */
export function boardBlocs(
  w: World, c: Company, seats: (Pick<Seat, 'holderId'> & { isFounder?: boolean })[] = c.board?.seats ?? [],
  size: number = c.board?.size ?? 0,
): BoardBlocs {
  let [founders, investors, independent] = [0, 0, 0];
  for (const seat of seats) {
    const { holderId } = seat;
    if (holderId === null) independent += 1;
    // `isFounder`, where given, says it for a cap table that is not today's.
    else if (seat.isFounder ?? isFounder(w, c, holderId)) founders += 1;
    else investors += 1;
  }
  const majority = founders * 2 > size ? 'founders' : investors * 2 > size ? 'investors' : 'none';
  return { size, founders, investors, independent, vacant: Math.max(0, size - seats.length), majority };
}

const count = (seats: Seat[], holderId: Id | null) => seats.filter((seat) => seat.holderId === holderId).length;

/** Without a vote: independents for the vacant seats, and the Chair the game would choose. True if a seat was given. */
function fillDirectly(w: World, c: Company): boolean {
  const board = c.board!;
  const vacant = board.seats.length < board.size;
  while (board.seats.length < board.size) sit(w, c, recruitDirector(w, c), 'independent', null);
  if (board.chairId === null) {
    const chair = chairCandidate(w, c);
    if (chair !== null) setChair(w, c, chair);
  }
  return vacant;
}

/**
 * On a board that is voting: takes away the seats the player holds beyond the rights
 * their own shares still give, those of their delegates before their own. True if any went.
 */
function dropPlayerSeats(w: World, c: Company, claims: SeatClaim[], player: Id): boolean {
  const going = seatsToDrop(c, claims, player);
  for (const personId of going) takeSeat(w, c, personId);
  return going.length > 0;
}

/** Who sits in the holder's right beyond the rights those claims give them: delegates first, the holder last. */
export function seatsToDrop(c: Company, claims: SeatClaim[], holderId: Id): Id[] {
  const seats = c.board?.seats ?? [];
  const before = count(seats, holderId);
  const rights = rightsOnFrozen(c, claims, holderId);
  if (before <= rights) return [];
  const theirs = seats.filter((seat) => seat.holderId === holderId);
  const lastToGo = [...theirs.filter((seat) => seat.personId !== holderId), ...theirs.filter((seat) => seat.personId === holderId)];
  return lastToGo.slice(0, before - rights).map((seat) => seat.personId);
}

/** What a board has to do to follow the rights to its seats: `syncBoard` does it, a preview only shows it. */
export interface SeatPlan {
  size: number;
  /** Seats that stay and change the ground they are held on: by a right instead of by nobody's, or by another kind of right. */
  regrounded: { personId: Id; kind: SeatKind; holderId: Id | null }[];
  /** Who leaves, in the order in which they go. */
  leaving: Id[];
  /** Rights with no seat yet, strongest first: the holder sits or sends somebody. */
  toSeat: { holderId: Id; kind: SeatKind }[];
}

/** Whether every right to a seat has its own already, on its own ground, and nobody else has more than there is room for: then the board stays as it is (`planSeats`). */
function isInOrder(w: World, seats: readonly Seat[], claims: readonly SeatClaim[], size: number): boolean {
  const kept = Math.min(size, claims.length);
  let byRight = 0;
  for (const { personId, holderId } of seats) {
    if (holderId !== null) byRight += 1;
    // The player may have come to have a right to the seat where they sit by nobody's.
    else if (personId === w.playerId) return false;
  }
  if (byRight !== kept || seats.length - byRight > size - kept) return false;
  for (let i = 0; i < kept; i++) {
    const { holderId, kind } = claims[i]!;
    let due = 0;
    for (let k = 0; k < kept; k++) {
      if (claims[k]!.holderId !== holderId) continue;
      if (claims[k]!.kind !== kind) return false;
      due += 1;
    }
    for (const seat of seats) {
      if (seat.holderId !== holderId) continue;
      if (seat.kind !== kind) return false;
      due -= 1;
    }
    if (due !== 0) return false;
  }
  return true;
}

/**
 * How the board of the company follows those rights to a seat, strongest first: its
 * size, who stays on what ground, who goes and in which order, and the rights still to
 * be given a seat. Nothing is changed and nothing is drawn: the one place where that
 * order is written, for what happens and for what is shown beforehand.
 */
export function planSeats(w: World, c: Company, claims: SeatClaim[]): SeatPlan {
  const size = boardSize(w, c, claims.length);
  const seats = c.board?.seats ?? [];
  // Asked of every company each month, and nearly always there is nothing to do.
  if (isInOrder(w, seats, claims, size)) return { size, regrounded: [], leaving: [], toSeat: [] };
  const kept = claims.slice(0, size);
  const chairId = c.board?.chairId ?? null;
  const regrounded: SeatPlan['regrounded'] = [];
  const leaving: Id[] = [];

  // Seats by right: each holder keeps as many as it has rights, its own before those of its delegates, the Chair first among these.
  const due = new Map<Id, { seats: number; kind: SeatKind }>();
  for (const { holderId, kind } of kept) due.set(holderId, { seats: (due.get(holderId)?.seats ?? 0) + 1, kind });
  // The player who sat by nobody's right and now has one keeps that seat, by right: one person, one seat.
  const player = w.playerId;
  const theirs = player === null ? undefined : due.get(player);
  const promoted = theirs !== undefined && seats.some((seat) => seat.personId === player && seat.holderId === null);
  if (promoted) regrounded.push({ personId: player!, kind: theirs.kind, holderId: player });
  const holderOf = (seat: Seat) => (promoted && seat.personId === player ? player : seat.holderId);

  const held = new Map<Id, number>();
  const byRight = seats.filter((seat) => holderOf(seat) !== null);
  const own = byRight.filter((seat) => seat.personId === holderOf(seat));
  // Of those a holder has sent, whoever chairs the board is kept before the others: a board should not lose its
  // Chair because a holder with two seats is left with one.
  const sent = byRight.filter((seat) => seat.personId !== holderOf(seat));
  const delegates = [...sent.filter((seat) => seat.personId === chairId), ...sent.filter((seat) => seat.personId !== chairId)];
  for (const seat of [...own, ...delegates]) {
    const holderId = holderOf(seat)!;
    const right = due.get(holderId);
    const has = held.get(holderId) ?? 0;
    if (right === undefined || has >= right.seats) {
      leaving.push(seat.personId);
      continue;
    }
    held.set(holderId, has + 1);
    if (seat.kind !== right.kind && seat.holderId !== null) regrounded.push({ personId: seat.personId, kind: right.kind, holderId });
  }

  // Independents have what is left: beyond that, the newest go, and whoever chairs the board last of all.
  const independents = seats.filter((seat) => holderOf(seat) === null);
  const longestKept = [
    ...independents.filter((seat) => seat.personId === chairId),
    ...independents.filter((seat) => seat.personId !== chairId),
  ];
  for (const seat of longestKept.slice(Math.max(0, size - kept.length))) leaving.push(seat.personId);

  // Rights with no seat yet, strongest first.
  const toSeat: SeatPlan['toSeat'] = [];
  const seen = new Map<Id, number>();
  for (const { holderId, kind } of kept) {
    const nth = (seen.get(holderId) ?? 0) + 1;
    seen.set(holderId, nth);
    if (nth > (held.get(holderId) ?? 0)) toSeat.push({ holderId, kind });
  }
  return { size, regrounded, leaving, toSeat };
}

/** Whether the holder of a right takes the seat in person: somebody alive, not seated there already (`isSeated`), with the attention for it. */
export function sitsThemself(w: World, c: Company, holderId: Id, isSeated: (personId: Id) => boolean): boolean {
  return isLiving(w, holderId) && !isSeated(holderId) && canTake(w, holderId, 'director', c.id);
}

/**
 * A right to a seat that somebody who leaves everything had won in a round is of who has had most of their shares, if these alone are enough for it to stand. To be asked once the shares have moved and before
 * the board follows them, or it would be no more.
 */
export function passRightsOf(c: Company, leaverId: Id, had: readonly { personId: Id; shares: number }[]): void {
  const most = had.reduce<{ personId: Id; shares: number } | null>((best, one) => (best === null || one.shares > best.shares ? one : best), null);
  if (most === null) return;
  for (const right of c.board?.investorRights ?? []) if (right.holderId === leaverId && 2 * most.shares >= right.shares) right.holderId = most.personId;
  votesMoved(c);
}

/**
 * The seats held in the right of somebody who leaves everything are, from the same day and also while the board is voting, of those who vote with their shares now (`heirs`, who has the most first), each for as
 * many as these give them: who was sent there stays, the Chair first, and in the place of who leaves the heir sits, or somebody for them, and has said what they had. While the board is voting nobody is fewer
 * for it: whoever sat in a right that nobody has any more goes on as nobody's until the vote closes, and in a seat of theirs in the right of somebody else, this one sends another.
 */
export function passSeatsOf(w: World, c: Company, leaverId: Id, heirs: readonly Id[]): void {
  if (c.board === null) return;
  votesMoved(c);
  const isVoting = isBoardVoting(w, c), claims = seatClaims(w, c);
  const wants = heirs.flatMap((id) => {
    const kind = claims.find((claim) => claim.holderId === id)?.kind;
    return kind === undefined ? [] : Array<{ holderId: Id; kind: SeatKind }>(Math.max(0, rightsOnFrozen(c, claims, id) - seatsOf(c, id))).fill({ holderId: id, kind });
  });
  const { chairId, seats } = c.board, own = seatOf(c, leaverId);
  const sent = seats.filter((seat) => seat.holderId === leaverId && seat.personId !== leaverId).sort((a, b) => Number(b.personId === chairId) - Number(a.personId === chairId));
  if (own !== null) {
    const themself = wants.findIndex(({ holderId }) => own.holderId === leaverId && sitsThemself(w, c, holderId, (id) => seatOf(c, id) !== null));
    const right = own.holderId === leaverId ? (themself !== -1 ? wants.splice(themself, 1)[0] : wants.length > sent.length ? wants.shift() : undefined) : undefined;
    const said = saidBy(w, c, leaverId);
    if (right !== undefined || (isVoting && own.holderId !== null)) {
      takeSeat(w, c, leaverId);
      const next = right === undefined ? own.holderId === leaverId ? { ...own, kind: 'independent' as const, holderId: null } : own : { ...own, ...right };
      replace(w, c, next, said, themself !== -1 ? right!.holderId : undefined);
    }
  }
  for (const seat of sent) {
    const right = wants.shift();
    if (right !== undefined) {
      Object.assign(seat, right);
      if (right.holderId === w.playerId) tellSeat(w, c, w.playerId, 1);
    } else if (isVoting) Object.assign(seat, { kind: 'independent', holderId: null });
  }
}

/**
 * Brings the board in line with the cap table: its size, the seats that are somebody's
 * by right, and how many are left for independents. With `direct`, as when a world is
 * made, the vacant seats and the chair are filled without a vote; otherwise they wait
 * for one. True if a seat was given, taken or changed its ground.
 *
 * While the board is voting on an item its composition is frozen: no seat is taken,
 * lost, re-ranked or resized by trades, rounds, bids or grants, whoever makes them.
 * Buying and selling a few shares must not change who counts the heads, or how many.
 * Everything waits for the vote to close (the board is brought in line that day), but
 * for the player's own seats: if the player no longer has the right to one, it goes
 * at once, delegates first, and its vote with it. Whoever dies, resigns or retires
 * leaves by another door (`leaveSeat`), vote and all.
 *
 * Whoever has come to decide for a holding, or does no more, has the seats of what is under it, down to the
 * companies that work, from the same day: their boards follow it.
 */
export function syncBoard(w: World, c: Company, o: { direct?: boolean } = {}): boolean {
  const changed = followShares(w, c, o);
  if (isHolding(c)) followBeneath(w, c, o, new Set([c.id]));
  return changed;
}

/** The boards of all there is under a holding, from the top down, each once however many ways there are to it. */
function followBeneath(w: World, c: Company, o: { direct?: boolean }, done: Set<Id>): void {
  for (const id of companiesOf(w, c.id)) {
    if (done.has(id)) continue;
    done.add(id);
    const one = w.companies[id]!;
    followShares(w, one, o);
    if (isHolding(one)) followBeneath(w, one, o, done);
  }
}

/** The board of that company alone: for what changes nobody's voice. */
export function followShares(w: World, c: Company, o: { direct?: boolean } = {}): boolean {
  const player = w.playerId;
  const isAsUsual = o.direct !== true && c.pendingMotionIds.length === 0;
  if (isAsUsual && isInOrderStill(c, player)) return false;
  const mayKeep = isAsUsual && holdingsIn(w, c.id).length === 0 && pactsOn(w, c.id).length === 0;
  if (c.board === null && !hasOutsideHolder(w, c)) {
    if (mayKeep) noteInOrder(c, player);
    return false;
  }
  const board = boardOf(w, c);
  let changed = false;

  if (board.investorRights.some((right) => !stands(right, c.shares))) {
    board.investorRights = board.investorRights.filter((right) => stands(right, c.shares));
  }
  const claims = seatClaims(w, c);
  if (isBoardVoting(w, c)) {
    const dropped = player !== null && dropPlayerSeats(w, c, claims, player);
    // When a world is made nobody is trading: its boards start whole even if one happens to be voting.
    return o.direct === true ? fillDirectly(w, c) || dropped : dropped;
  }
  const plan = planSeats(w, c, claims);
  board.size = plan.size;
  if (plan.regrounded.length + plan.leaving.length + plan.toSeat.length === 0 && mayKeep) noteInOrder(c, player);
  for (const { personId, kind, holderId } of plan.regrounded) {
    Object.assign(seatOf(c, personId)!, { kind, holderId });
    changed = true;
  }
  for (const personId of plan.leaving) {
    takeSeat(w, c, personId);
    changed = true;
  }
  // The holder sits, if a person with the attention for it, or sends somebody.
  for (const { holderId, kind } of plan.toSeat) {
    const sitter = sitsThemself(w, c, holderId, (id) => seatOf(c, id) !== null) ? holderId : recruitDirector(w, c);
    sit(w, c, sitter, kind, holderId);
    changed = true;
  }

  if (o.direct === true && fillDirectly(w, c)) changed = true;
  return changed;
}

/** Every company, by ascending id. */
export function syncBoards(w: World, o: { direct?: boolean } = {}): void {
  for (const c of everyCompany(w)) if (w.companies[c.id] !== undefined) followShares(w, c, o);
}

/** The subscriber who led a round that has closed, and the shares they won. */
export interface RoundLead {
  holderId: Id;
  shares: number;
}

/**
 * What the board does when a round of its company has issued its shares: whoever led
 * it, if they had asked for a seat and won it (`lead`, worked out by rounds.ts), gets
 * the right to one; then the board follows the new cap table. The right comes first,
 * so that the seat is given in the same step.
 */
export function followRound(w: World, c: Company, round: Round, lead: RoundLead | null): void {
  if (lead !== null) grantInvestorRight(w, c, lead.holderId, round.id, lead.shares);
  syncBoard(w, c);
}

/**
 * Whether the player knows of a purchase of this company that a board is deciding, or
 * has decided and the offer is not made yet: they sit on that board or lead that company, or did while the
 * item was on the table (`Motion.playerKnows`); a delegate of theirs tells them nothing. What
 * they have sold since changes nothing: whoever knows what is about to be offered for
 * a company would trade its shares without risk.
 */
export function knowsOfBidFor(w: World, companyId: Id): boolean {
  const player = w.playerId;
  if (player === null) return false;
  const isOnTheTable = (m: Motion) =>
    m.kind === 'acquire' && m.payload.targetId === companyId && !m.reported && (m.status === 'open' || m.status === 'passed');
  for (const { companyId: id } of rolesOf(w, player)) {
    if (pendingMotions(w, id).some((m) => isOnTheTable(m) && knowsItem(w, player, m))) return true;
  }
  // What they came to know in a room they have left since: such items are few, and each remembers it.
  for (const id of w.motionIds) {
    const m = w.motions[id]!;
    if (m.playerKnows === true && isOnTheTable(m)) return true;
  }
  return false;
}
