/**
 * The board of directors of a company: who has a right to a seat, who sits there and
 * who chairs it. A company has one from its first shareholder who is not a founder,
 * and then for life. Seats and posts are all this module writes: no price and no
 * belief of the market (`nameFactor`, `marketView`, `maturity`, `price`).
 */
import { isFounder } from './captable';
import { fameOf } from './fame';
import { addNews } from './news';
import { createPerson } from './people';
import { drawDistinct } from './rng';
import { isBoardVoting, unseat } from './governance';
import { addRole, attentionCost, attentionOf, canTake, removeRole, rolesOf, seatOf } from './roles';
import { PUBLIC } from './types';
import type { Board, BoardBlocs, Company, Id, InvestorRight, Seat, SeatKind, World } from './types';

export type { Bloc, BoardBlocs } from './types';
// Here for whoever asks about a board; they live with the posts, which the votes read too.
export { directorsOf, seatOf } from './roles';

export interface SeatClaim {
  holderId: Id;
  kind: 'stake' | 'investor';
  priority: number;
}

/** So that a stake of exactly three fifths counts as three seats of a fifth each. */
const ROUNDING = 1e-9;

/** Whether some holder (the public included) is not a founder. */
export function hasOutsideHolder(w: World, c: Company): boolean {
  for (const key in c.shares) if (!isFounder(w, c, Number(key))) return true;
  return false;
}

/** Whether the holder still has at least half of the shares the right came with. */
function stands(right: InvestorRight, shares: Record<Id, number>): boolean {
  return (shares[right.holderId] ?? 0) >= Math.ceil(right.shares / 2);
}

/**
 * Rights to a seat, strongest first. A holder (never the public) has one for each
 * `stakePerSeat` of the company, or one if it has a standing right from a round and
 * less than that; the k-th of a holder ranks as its stake divided by k; equals by
 * ascending holder. `shares`, `outstanding` and `rights` let a preview ask "what if".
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
  const claims: SeatClaim[] = [];
  for (const key in shares) {
    const holderId = Number(key);
    const part = shares[holderId]! / outstanding;
    if (holderId === PUBLIC || !(part > 0)) continue;
    const byStake = Math.floor(part / stakePerSeat + ROUNDING);
    const byRound = byStake === 0 && rights.some((right) => right.holderId === holderId && stands(right, shares));
    const kind = byStake > 0 ? 'stake' : 'investor';
    for (let k = 1; k <= (byRound ? 1 : byStake); k++) claims.push({ holderId, kind, priority: part / k });
  }
  return claims.sort((a, b) => b.priority - a.priority || a.holderId - b.holderId);
}

/** As large as the stage says, larger if the rights to a seat are more, never beyond the largest. */
export function boardSize(w: World, c: Company, claims: number): number {
  const { sizeByStage, maxSize } = w.pack.params.team.board;
  return Math.min(maxSize, Math.max(sizeByStage[c.stage], claims));
}

function isLiving(w: World, personId: Id): boolean {
  const person = w.persons[personId];
  return person !== undefined && person.deathDay === null;
}

/** The board of the company, an empty one if it had none. */
function boardOf(w: World, c: Company): Board {
  return (c.board ??= { size: boardSize(w, c, 0), seats: [], chairId: null, investorRights: [] });
}

function sit(w: World, c: Company, personId: Id, kind: SeatKind, holderId: Id | null): void {
  c.board!.seats.push({ personId, kind, holderId, sinceDay: w.day });
  addRole(w, { personId, companyId: c.id, kind: 'director', area: null, sinceDay: w.day });
}

/**
 * Leaves the seat the person has on the board of the company, and the chair with it;
 * nothing if they have none. What they had said on the items still open goes with them.
 */
export function leaveSeat(w: World, c: Company, personId: Id): void {
  const { board } = c;
  if (board === null || !board.seats.some((seat) => seat.personId === personId)) return;
  const wasChair = board.chairId === personId;
  board.seats = board.seats.filter((seat) => seat.personId !== personId);
  if (wasChair) board.chairId = null;
  removeRole(w, personId, c.id, wasChair ? 'chair' : 'director');
  unseat(w, c, personId);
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

/**
 * Somebody for a seat: the most famous of a few people open to a post, drawn at
 * random, who may be sent to one more board and do not sit there already; somebody
 * new to the world if none of them will do.
 */
export function recruitDirector(w: World, c: Company): Id {
  let best: Id | null = null;
  for (const id of drawDistinct(w, w.talent, w.pack.params.team.candidatesPerSearch)) {
    // Whoever died today may still be among them.
    if (!isLiving(w, id) || id === w.playerId || seatOf(c, id) !== null) continue;
    if (!canBeSent(w, c, id)) continue;
    const [fame, most] = [fameOf(w, id), fameOf(w, best)];
    if (best === null || fame > most || (fame === most && id < best)) best = id;
  }
  return best ?? createPerson(w).id;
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
  leaveSeat(w, c, personId);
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
 * given a chair unasked; null if nobody can.
 */
export function chairCandidate(w: World, c: Company): Id | null {
  let chair: Id | null = null;
  for (const { personId } of c.board?.seats ?? []) {
    if (personId === w.playerId || !canChair(w, c, personId)) continue;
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
  const post = { companyId: c.id, area: null };
  const former = board.chairId;
  if (former !== null) {
    removeRole(w, former, c.id, 'chair');
    addRole(w, { ...post, personId: former, kind: 'director', sinceDay: seatOf(c, former)!.sinceDay });
  }
  removeRole(w, personId, c.id, 'director');
  addRole(w, { ...post, personId, kind: 'chair', sinceDay: seat.sinceDay });
  board.chairId = personId;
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
  w: World, c: Company, seats: Seat[] = c.board?.seats ?? [], size: number = c.board?.size ?? 0,
): BoardBlocs {
  let [founders, investors, independent] = [0, 0, 0];
  for (const { holderId } of seats) {
    if (holderId === null) independent += 1;
    else if (isFounder(w, c, holderId)) founders += 1;
    else investors += 1;
  }
  const majority = founders * 2 > size ? 'founders' : investors * 2 > size ? 'investors' : 'none';
  return { size, founders, investors, independent, vacant: Math.max(0, size - seats.length), majority };
}

const count = (seats: Seat[], holderId: Id | null) => seats.filter((seat) => seat.holderId === holderId).length;

/**
 * Brings the board in line with the cap table: its size, the seats that are somebody's
 * by right, and how many are left for independents. With `direct`, as when a world is
 * made, the vacant seats and the chair are filled without a vote; otherwise they wait
 * for one. True if a seat was given, taken or changed its ground.
 *
 * While the board is voting on an item it keeps its size and nobody is sent away to
 * make room: whoever loses the right to a seat leaves it at once, but a new right
 * takes a seat only if one is vacant, and otherwise waits for the vote to close.
 * Buying and selling a few shares must not change who counts the heads, or how many.
 */
export function syncBoard(w: World, c: Company, o: { direct?: boolean } = {}): boolean {
  if (c.board === null && !hasOutsideHolder(w, c)) return false;
  const board = boardOf(w, c);
  const player = w.playerId;
  const mine = player === null ? 0 : count(board.seats, player);
  let changed = false;

  if (board.investorRights.some((right) => !stands(right, c.shares))) {
    board.investorRights = board.investorRights.filter((right) => stands(right, c.shares));
  }
  const voting = isBoardVoting(w, c);
  const claims = seatClaims(w, c);
  if (!voting) board.size = boardSize(w, c, claims.length);
  const kept = claims.slice(0, board.size);

  // Seats by right: each holder keeps as many as it has rights, its own before those of its delegates.
  const due = new Map<Id, { seats: number; kind: SeatKind }>();
  for (const { holderId, kind } of kept) due.set(holderId, { seats: (due.get(holderId)?.seats ?? 0) + 1, kind });
  const held = new Map<Id, number>();
  const byRight = board.seats.filter((seat) => seat.holderId !== null);
  const own = byRight.filter((seat) => seat.personId === seat.holderId);
  for (const seat of [...own, ...byRight.filter((s) => s.personId !== s.holderId)]) {
    const holderId = seat.holderId!;
    const right = due.get(holderId);
    const has = held.get(holderId) ?? 0;
    if (right === undefined || has >= right.seats) {
      leaveSeat(w, c, seat.personId);
      changed = true;
      continue;
    }
    held.set(holderId, has + 1);
    if (seat.kind !== right.kind) [seat.kind, changed] = [right.kind, true];
  }

  // Independents have what is left: beyond that, the newest go, and whoever chairs the board last of all.
  const independents = board.seats.filter((seat) => seat.holderId === null);
  const longestKept = [
    ...independents.filter((seat) => seat.personId === board.chairId),
    ...independents.filter((seat) => seat.personId !== board.chairId),
  ];
  for (const seat of voting ? [] : longestKept.slice(Math.max(0, board.size - kept.length))) {
    leaveSeat(w, c, seat.personId);
    changed = true;
  }

  // Rights with no seat yet, strongest first: the holder sits, if a person with the attention for it, or sends somebody.
  const seen = new Map<Id, number>();
  for (const { holderId, kind } of kept) {
    const nth = (seen.get(holderId) ?? 0) + 1;
    seen.set(holderId, nth);
    if (nth <= (held.get(holderId) ?? 0)) continue;
    // Only while a vote is on can the board be full here: the right waits for it to close.
    if (board.seats.length >= board.size) break;
    const sitsThemself = isLiving(w, holderId) && seatOf(c, holderId) === null && canTake(w, holderId, 'director', c.id);
    sit(w, c, sitsThemself ? holderId : recruitDirector(w, c), kind, holderId);
    changed = true;
  }

  if (o.direct === true) {
    while (board.seats.length < board.size) {
      sit(w, c, recruitDirector(w, c), 'independent', null);
      changed = true;
    }
    if (board.chairId === null) {
      const chair = chairCandidate(w, c);
      if (chair !== null) setChair(w, c, chair);
    }
  }

  if (player !== null) {
    const seats = count(board.seats, player);
    if (seats !== mine) {
      const data = { change: seats > mine ? 'gained' : 'lost', seats };
      addNews(w, { kind: 'seatChanged', companyId: c.id, personId: null, data }, true);
    }
  }
  return changed;
}

/** Every company, by ascending id. */
export function syncBoards(w: World, o: { direct?: boolean } = {}): void {
  for (const id of [...w.companyIds]) {
    const c = w.companies[id];
    if (c !== undefined) syncBoard(w, c, o);
  }
}
