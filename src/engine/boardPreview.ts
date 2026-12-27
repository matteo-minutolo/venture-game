/**
 * A board before and after a deal on the shares of its company: what somebody is
 * shown before they buy, sell or subscribe. It asks board.ts how a board follows the
 * rights to its seats, so that what is shown is what then happens; it changes nothing
 * and draws nothing.
 */
import { byVoice, voiceIn } from './blocs';
import { boardBlocs, hasOutsideHolder, planSeats, seatClaims, seatsToDrop, sitsThemself, stands } from './board';
import type { SeatClaim } from './board';
import { isFounder } from './captable';
import { isBoardVoting } from './governance';
import type { Bloc, BoardSketch, Company, Id, SeatKind, SeatSketch, World } from './types';

/** What somebody may want to know before they buy, sell or subscribe: how it would change the board. */
export interface BoardChange {
  holderId: Id;
  /** Shares the holder would have more (or fewer, below zero). */
  sharesDelta: number;
  /** New shares issued in all; those that are not the holder's go to newcomers with no right to a seat. */
  issued: number;
  /** Whether the holder would have won the seat of the round. */
  investorSeat: boolean;
  /**
   * Who is on the other side of a deal on shares that exist already: the seller of
   * those the holder buys, the buyer of those they sell, the public for a listed
   * company. They have as many fewer, or more. Left out, or null, when nobody is: new
   * shares, or a buyer not known yet.
   */
  otherId?: Id | null;
}

type PlannedSeat = { personId: Id | null; kind: SeatKind; holderId: Id | null };

function nameOf(w: World, personId: Id | null): string | null {
  const person = personId === null ? undefined : w.persons[personId];
  return person === undefined ? null : `${person.firstName} ${person.lastName}`;
}

/** `shares`: the cap table the sketch is drawn for, if not today's; whoever has sold everything is a founder no longer. `forHolder` is who decides, and not a holding of theirs. */
function sketch(
  w: World, c: Company, seats: PlannedSeat[], size: number, forHolder: Id, shares: Record<Id, number> = c.shares,
): BoardSketch {
  const by = byVoice(w, c.id, shares);
  const isStillFounder = (holderId: Id) => isFounder(w, c, holderId) && (by[holderId] ?? 0) > 0;
  const blocOf = (holderId: Id | null): Bloc =>
    holderId === null ? 'independent' : isStillFounder(holderId) ? 'founders' : 'investors';
  const isMine = (seat: PlannedSeat) => seat.holderId === forHolder || seat.personId === forHolder;
  const drawn: SeatSketch[] = seats.map((seat) => (
    { name: nameOf(w, seat.personId), kind: seat.kind, bloc: blocOf(seat.holderId), mine: isMine(seat) }
  ));
  for (let i = seats.length; i < size; i++) drawn.push({ name: null, kind: 'vacant', bloc: 'independent', mine: false });
  const blocs = boardBlocs(w, c, seats.map(({ holderId }) => ({ holderId, isFounder: holderId !== null && isStillFounder(holderId) })), size);
  return { size, seats: drawn, blocs, mine: seats.filter(isMine).length };
}

/**
 * The seats of the board once it has followed those rights, without touching anything
 * and without a draw: what `syncBoard` would do, so that it shows what will happen. A
 * delegate still to be chosen has no name yet, and a seat for an independent stays
 * vacant until the shareholders have named one.
 */
function seatsAfter(w: World, c: Company, claims: SeatClaim[]): { seats: PlannedSeat[]; size: number } {
  const plan = planSeats(w, c, claims);
  const seats: PlannedSeat[] = (c.board?.seats ?? [])
    .filter(({ personId }) => !plan.leaving.includes(personId))
    .map(({ personId, kind, holderId }) => ({ personId, kind, holderId }));
  for (const { personId, kind, holderId } of plan.regrounded) {
    Object.assign(seats.find((seat) => seat.personId === personId)!, { kind, holderId });
  }
  for (const { holderId, kind } of plan.toSeat) {
    const themself = sitsThemself(w, c, holderId, (id) => seats.some((seat) => seat.personId === id));
    seats.push({ personId: themself ? holderId : null, kind, holderId });
  }
  return { seats, size: plan.size };
}

/**
 * The board as it is, and as it would be once it had followed the change: the holder
 * with `sharesDelta` shares more (or fewer), `issued` new shares in all, whoever is on
 * the other side of a deal with as many fewer (or more), and, with `investorSeat`, the
 * seat of the round won. A side is null where the company has, or would have, no board.
 *
 * A board that is voting on an item keeps its seats until that vote closes, and only
 * then becomes what `after` shows: `afterVote` says so. But the seats the player has
 * no longer a right to go at once, even then: `atOnce` is the board right after such a
 * deal (and after one by which a founder sells everything, whose seats are a founder's
 * no longer), and null whenever nothing changes before `after` does.
 * Nothing is changed and nothing is drawn.
 */
export function previewBoard(w: World, c: Company, change: BoardChange): {
  before: BoardSketch | null; after: BoardSketch | null; changed: boolean; afterVote: boolean; atOnce: BoardSketch | null;
  /** Whether the holder would sit there in person. */
  sits: boolean;
} {
  const { holderId, sharesDelta, issued, investorSeat } = change;
  // Whose seats they are: of what a holding buys or sells, those of who decides for it.
  const voice = voiceIn(w, c, holderId) ?? holderId;
  const before = c.board === null ? null : sketch(w, c, c.board.seats, c.board.size, voice);

  const shares = { ...c.shares };
  const give = (id: Id, n: number) => {
    const held = Math.max(0, (shares[id] ?? 0) + n);
    if (held > 0) shares[id] = held;
    else delete shares[id];
  };
  give(holderId, sharesDelta);
  // Shares that change hands: the other side has what the holder no longer has, or lacks what they took.
  const { otherId = null } = change;
  if (otherId !== null && otherId !== holderId) give(otherId, -sharesDelta);
  const outstanding = c.sharesOutstanding + issued;
  const rights = [...(c.board?.investorRights ?? [])];
  if (investorSeat && sharesDelta > 0) rights.push({ holderId, roundId: 0, shares: sharesDelta, sinceDay: w.day });
  const standing = rights.filter((right) => stands(right, shares));

  // A board is born with the first holder who is not a founder: the holder, or the newcomers who take the rest.
  const newcomers = issued > Math.max(0, sharesDelta);
  const outside = newcomers || hasOutsideHolder(w, c, shares);
  let after: BoardSketch | null = null;
  let sits = false;
  const claims = seatClaims(w, c, shares, outstanding, standing);
  if (c.board !== null || outside) {
    const planned = seatsAfter(w, c, claims);
    sits = planned.seats.some((seat) => seat.personId === voice);
    after = sketch(w, c, planned.seats, planned.size, voice, shares);
  }
  const same = (a: BoardSketch | null, b: BoardSketch | null) => JSON.stringify(a) === JSON.stringify(b);
  if (c.board === null || !isBoardVoting(w, c)) return { before, after, changed: !same(before, after), afterVote: false, atOnce: null, sits };

  // While it votes: only the player's seats beyond their rights go, as `syncBoard` has it.
  const player = w.playerId;
  const going = player !== null && (voice === player || (otherId !== null && voiceIn(w, c, otherId) === player)) ? seatsToDrop(c, claims, player) : [];
  const left = c.board.seats.filter((seat) => !going.includes(seat.personId));
  const now = sketch(w, c, left, c.board.size, voice, shares);
  const atOnce = same(now, before) ? null : now;
  return { before, after, changed: !same(before, after) || atOnce !== null, afterVote: !same(now, after), atOnce, sits };
}
