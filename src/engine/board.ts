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
import { companiesWithAVote, isBoardVoting, pendingMotions, unseat } from './governance';
import { addRole, attentionCost, attentionOf, canTake, removeRole, rolesOf, seatOf } from './roles';
import { PUBLIC } from './types';
import type {
  Bloc, Board, BoardBlocs, BoardSketch, Company, Id, InvestorRight, Round, Seat, SeatKind, SeatSketch, World,
} from './types';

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

/** Whether the seat is the holder's: they sit there, or somebody does in their right. */
const isSeatOf = (seat: Pick<Seat, 'personId' | 'holderId'>, holderId: Id) =>
  seat.personId === holderId || seat.holderId === holderId;

/** The seats the holder has on the board: their own and those of whoever sits in their right. */
function seatsOf(c: Company, holderId: Id): number {
  return (c.board?.seats ?? []).filter((seat) => isSeatOf(seat, holderId)).length;
}

/**
 * Tells the player that they have one seat more, or fewer, on the board of the
 * company. One entry a day for each company says where the day has brought them:
 * seats gained or lost against those they had when it began, and nothing if they are
 * as many again. Crossing a fifth ten times in a day is not ten pieces of news.
 */
function tellSeat(w: World, c: Company, player: Id, delta: 1 | -1): void {
  const seats = seatsOf(c, player);
  let at = -1;
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
    if (w.news[i]!.kind !== 'seatChanged' || w.news[i]!.companyId !== c.id) continue;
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
  } else entry.data = { change: seats > from ? 'gained' : 'lost', seats, from };
}

function sit(w: World, c: Company, personId: Id, kind: SeatKind, holderId: Id | null): void {
  c.board!.seats.push({ personId, kind, holderId, sinceDay: w.day });
  addRole(w, { personId, companyId: c.id, kind: 'director', area: null, sinceDay: w.day });
  if (w.playerId !== null && isSeatOf({ personId, holderId }, w.playerId)) tellSeat(w, c, w.playerId, 1);
}

/**
 * Leaves the seat the person has on the board of the company, and the chair with it;
 * nothing if they have none. What they had said on the items still open goes with them.
 */
export function leaveSeat(w: World, c: Company, personId: Id): void {
  const { board } = c;
  const seat = board?.seats.find((other) => other.personId === personId);
  if (board === null || seat === undefined) return;
  const wasChair = board.chairId === personId;
  board.seats = board.seats.filter((other) => other.personId !== personId);
  if (wasChair) board.chairId = null;
  removeRole(w, personId, c.id, wasChair ? 'chair' : 'director');
  unseat(w, c, personId);
  if (w.playerId !== null && isSeatOf(seat, w.playerId)) tellSeat(w, c, w.playerId, -1);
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
  w: World, c: Company, seats: Pick<Seat, 'holderId'>[] = c.board?.seats ?? [], size: number = c.board?.size ?? 0,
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
  const board = c.board!;
  const before = count(board.seats, player);
  const rights = claims.filter((claim) => claim.holderId === player).length;
  if (before <= rights) return false;
  const theirs = board.seats.filter((seat) => seat.holderId === player);
  const lastToGo = [...theirs.filter((seat) => seat.personId !== player), ...theirs.filter((seat) => seat.personId === player)];
  for (const seat of lastToGo.slice(0, before - rights)) leaveSeat(w, c, seat.personId);
  return true;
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
 */
export function syncBoard(w: World, c: Company, o: { direct?: boolean } = {}): boolean {
  if (c.board === null && !hasOutsideHolder(w, c)) return false;
  const board = boardOf(w, c);
  const player = w.playerId;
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
  board.size = boardSize(w, c, claims.length);
  const kept = claims.slice(0, board.size);

  // Seats by right: each holder keeps as many as it has rights, its own before those of its delegates.
  const due = new Map<Id, { seats: number; kind: SeatKind }>();
  for (const { holderId, kind } of kept) due.set(holderId, { seats: (due.get(holderId)?.seats ?? 0) + 1, kind });
  // The player who sat by nobody's right and now has one keeps that seat, by right: one person, one seat.
  const mine = player === null ? null : seatOf(c, player);
  const theirs = player === null ? undefined : due.get(player);
  if (mine !== null && mine.holderId === null && theirs !== undefined) {
    [mine.kind, mine.holderId, changed] = [theirs.kind, player, true];
  }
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
  for (const seat of longestKept.slice(Math.max(0, board.size - kept.length))) {
    leaveSeat(w, c, seat.personId);
    changed = true;
  }

  // Rights with no seat yet, strongest first: the holder sits, if a person with the attention for it, or sends somebody.
  const seen = new Map<Id, number>();
  for (const { holderId, kind } of kept) {
    const nth = (seen.get(holderId) ?? 0) + 1;
    seen.set(holderId, nth);
    if (nth <= (held.get(holderId) ?? 0)) continue;
    const sitsThemself = isLiving(w, holderId) && seatOf(c, holderId) === null && canTake(w, holderId, 'director', c.id);
    sit(w, c, sitsThemself ? holderId : recruitDirector(w, c), kind, holderId);
    changed = true;
  }

  if (o.direct === true && fillDirectly(w, c)) changed = true;
  return changed;
}

/** Every company, by ascending id. */
export function syncBoards(w: World, o: { direct?: boolean } = {}): void {
  for (const id of [...w.companyIds]) {
    const c = w.companies[id];
    if (c !== undefined) syncBoard(w, c, o);
  }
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

/** What somebody may want to know before they buy, sell or subscribe: how it would change the board. */
export interface BoardChange {
  holderId: Id;
  /** Shares the holder would have more (or fewer, below zero). */
  sharesDelta: number;
  /** New shares issued in all; those that are not the holder's go to newcomers with no right to a seat. */
  issued: number;
  /** Whether the holder would have won the seat of the round. */
  investorSeat: boolean;
}

type PlannedSeat = { personId: Id | null; kind: SeatKind; holderId: Id | null };

function nameOf(w: World, personId: Id | null): string | null {
  const person = personId === null ? undefined : w.persons[personId];
  return person === undefined ? null : `${person.firstName} ${person.lastName}`;
}

function sketch(w: World, c: Company, seats: PlannedSeat[], size: number, forHolder: Id): BoardSketch {
  const blocOf = (holderId: Id | null): Bloc =>
    holderId === null ? 'independent' : isFounder(w, c, holderId) ? 'founders' : 'investors';
  const isMine = (seat: PlannedSeat) => seat.holderId === forHolder || seat.personId === forHolder;
  const drawn: SeatSketch[] = seats.map((seat) => (
    { name: nameOf(w, seat.personId), kind: seat.kind, bloc: blocOf(seat.holderId), mine: isMine(seat) }
  ));
  for (let i = seats.length; i < size; i++) drawn.push({ name: null, kind: 'vacant', bloc: 'independent', mine: false });
  return { size, seats: drawn, blocs: boardBlocs(w, c, seats, size), mine: seats.filter(isMine).length };
}

/**
 * The seats of the board once it has followed those shares and rights, as `syncBoard`
 * would leave them, without touching anything and without a draw: a delegate still to
 * be chosen has no name yet, and a seat for an independent stays vacant until the
 * shareholders have named one.
 */
function planSeats(
  w: World, c: Company, shares: Record<Id, number>, outstanding: number, rights: InvestorRight[],
): { seats: PlannedSeat[]; size: number } {
  const claims = seatClaims(w, c, shares, outstanding, rights);
  const size = boardSize(w, c, claims.length);
  const kept = claims.slice(0, size);
  const due = new Map<Id, { seats: number; kind: SeatKind }>();
  for (const { holderId, kind } of kept) due.set(holderId, { seats: (due.get(holderId)?.seats ?? 0) + 1, kind });

  const now: PlannedSeat[] = (c.board?.seats ?? []).map(({ personId, kind, holderId }) => ({ personId, kind, holderId }));
  // As in `syncBoard`: the player who sat by nobody's right sits by their own.
  const mine = w.playerId === null ? undefined : now.find((seat) => seat.personId === w.playerId);
  const theirs = w.playerId === null ? undefined : due.get(w.playerId);
  if (mine !== undefined && mine.holderId === null && theirs !== undefined) [mine.kind, mine.holderId] = [theirs.kind, w.playerId];

  const held = new Map<Id, number>();
  const gone = new Set<PlannedSeat>();
  const byRight = now.filter((seat) => seat.holderId !== null);
  const own = byRight.filter((seat) => seat.personId === seat.holderId);
  for (const seat of [...own, ...byRight.filter((s) => s.personId !== s.holderId)]) {
    const holderId = seat.holderId!;
    const right = due.get(holderId);
    const has = held.get(holderId) ?? 0;
    if (right === undefined || has >= right.seats) gone.add(seat);
    else {
      held.set(holderId, has + 1);
      seat.kind = right.kind;
    }
  }
  const independents = now.filter((seat) => seat.holderId === null);
  const longestKept = [
    ...independents.filter((seat) => seat.personId === c.board?.chairId),
    ...independents.filter((seat) => seat.personId !== c.board?.chairId),
  ];
  for (const seat of longestKept.slice(Math.max(0, size - kept.length))) gone.add(seat);

  const seats = now.filter((seat) => !gone.has(seat));
  const seen = new Map<Id, number>();
  for (const { holderId, kind } of kept) {
    const nth = (seen.get(holderId) ?? 0) + 1;
    seen.set(holderId, nth);
    if (nth <= (held.get(holderId) ?? 0)) continue;
    const sitsThemself = isLiving(w, holderId) && !seats.some((seat) => seat.personId === holderId)
      && canTake(w, holderId, 'director', c.id);
    seats.push({ personId: sitsThemself ? holderId : null, kind, holderId });
  }
  return { seats, size };
}

/**
 * The board as it is, and as it would be once it had followed the change: the holder
 * with `sharesDelta` shares more (or fewer), `issued` new shares in all, and, with
 * `investorSeat`, the seat of the round won. A side is null where the company has, or
 * would have, no board. `afterVote` says that the board is voting on an item now: it
 * keeps its seats until that vote closes, and only then becomes what `after` shows.
 * Nothing is changed and nothing is drawn.
 */
export function previewBoard(w: World, c: Company, change: BoardChange): {
  before: BoardSketch | null; after: BoardSketch | null; changed: boolean; afterVote: boolean;
} {
  const { holderId, sharesDelta, issued, investorSeat } = change;
  const before = c.board === null ? null : sketch(w, c, c.board.seats, c.board.size, holderId);

  const shares = { ...c.shares };
  const held = Math.max(0, (shares[holderId] ?? 0) + sharesDelta);
  if (held > 0) shares[holderId] = held;
  else delete shares[holderId];
  const outstanding = c.sharesOutstanding + issued;
  const rights = [...(c.board?.investorRights ?? [])];
  if (investorSeat && sharesDelta > 0) rights.push({ holderId, roundId: 0, shares: sharesDelta, sinceDay: w.day });
  const standing = rights.filter((right) => stands(right, shares));

  // A board is born with the first holder who is not a founder: the holder, or the newcomers who take the rest.
  const newcomers = issued > Math.max(0, sharesDelta);
  const outside = newcomers || Object.keys(shares).some((key) => !isFounder(w, c, Number(key)));
  let after: BoardSketch | null = null;
  if (c.board !== null || outside) {
    const planned = planSeats(w, c, shares, outstanding, standing);
    after = sketch(w, c, planned.seats, planned.size, holderId);
  }
  const changed = JSON.stringify(before) !== JSON.stringify(after);
  return { before, after, changed, afterVote: changed && isBoardVoting(w, c) };
}

/**
 * Whether the player sits on a board (or somebody does in their right) that is deciding
 * to buy this company, or has decided and the offer is not made yet. Whoever knows what
 * is about to be offered for a company would trade its shares without risk.
 */
export function knowsOfBidFor(w: World, companyId: Id): boolean {
  const player = w.playerId;
  if (player === null) return false;
  for (const id of companiesWithAVote(w, player)) {
    const c = w.companies[id]!;
    if (c.pendingMotionIds.length === 0 || seatsOf(c, player) === 0) continue;
    const deciding = pendingMotions(w, id).some(
      (m) => m.kind === 'acquire' && m.status !== 'rejected' && m.payload.targetId === companyId,
    );
    if (deciding) return true;
  }
  return false;
}
