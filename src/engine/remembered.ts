/**
 * What the player does in companies and in deals, as those it happens to keep it in mind (`note`, bonds.ts): who did well or badly by them, who
 * gave them a post or took it from them. One question for each kind of thing; whoever makes it happen calls it on the spot, with one line.
 */
import { note } from './bonds';
import { holdersOf, isFounder } from './captable';
import { isInTrouble } from './governance';
import { balance } from './ledger';
import { mineIs } from './red';
import type { Cents, Company, Id, Motion, World } from './types';

/** How far from what somebody thinks their shares are worth an offer has to be, as a part of it, to be kept in mind. */
const FAR = 0.3;
/** The least part of what somebody has there for which a deal is more than small change: 1 / this. */
const DEAL_PART = 10;
/** The least part of a company, 1 / this, for which losing it hurts. */
const LOSS_PART = 100;
/** What being sent away for a reason weighs, as a part of being sent away for none. */
export const WITH_CAUSE = 0.4;
/** The least that somebody calls having made money. */
const LEAST_GAIN = 100_000_00;

/** Whether the player's vote decided how it ended: had they voted the other way, it could have ended otherwise. */
function wasDecisive({ result }: Motion): boolean {
  return result !== undefined && 2 * result.playerShares >= Math.abs(result.yes - result.no);
}

/** Whether something voted comes from the player: they put it on the table, or asked for it, or it passed by their vote. */
function isPlayersDoing(w: World, m: Motion): boolean {
  return w.playerId !== null && (m.proposerId === w.playerId || m.asked !== undefined || (m.votes[w.playerId] === 'yes' && wasDecisive(m)));
}

/** A vote is over: who had asked for it remembers the vote of the player, if it decided. */
export function noteVote(w: World, m: Motion): void {
  const vote = w.playerId === null ? undefined : m.votes[w.playerId];
  if (vote === undefined || m.proposerId === null || !wasDecisive(m)) return;
  note(w, m.proposerId, w.playerId!, vote === 'yes' ? 'votedWith' : 'votedAgainst', m.companyId);
}

/** A company has voted who is to lead it, or to have or remove an independent director: who has the place, or loses it, remembers. Nobody is removed for nothing by others who judge them: it is for how they did. */
export function noteChange(w: World, m: Motion, c: Company, who: Id | null, how: 'comes' | 'goes'): void {
  if (who === null || !isPlayersDoing(w, m)) return;
  note(w, who, w.playerId!, how === 'comes' ? 'hired' : 'dismissed', c.id);
}

/**
 * Who leads the company is about to go, voted out: they remember it on the day they do, which may be some time after the vote, if it was the doing of the player. For its
 * founder that is losing the company; for anybody else it is much less where the company is in trouble, which is a reason.
 */
export function noteOusted(w: World, c: Company): void {
  const id = [...w.motionIds].reverse().find((one) => {
    const { kind, companyId, status, payload } = w.motions[one]!;
    return kind === 'replaceCeo' && companyId === c.id && status === 'passed' && payload.ceoId === c.ceoId;
  });
  if (id === undefined || !isPlayersDoing(w, w.motions[id]!)) return;
  if (isFounder(w, c, c.ceoId)) note(w, c.ceoId, w.playerId!, 'pushedOut', c.id);
  else note(w, c.ceoId, w.playerId!, 'dismissed', c.id, undefined, isInTrouble(w, c) ? WITH_CAUSE : 1);
}

/** Somebody comes to work at the top of a company, or is sent away: it is the doing of who leads it. Being sent away weighs much less on who did poorly, as anybody there could see (`withCause`). */
export function noteStaff(w: World, c: Company, who: Id, how: 'hired' | 'dismissed', withCause = false): void {
  if (w.playerId !== null && c.ceoId === w.playerId) note(w, who, w.playerId, how, c.id, undefined, withCause ? WITH_CAUSE : 1);
}

/**
 * The player and somebody have dealt in shares of the company at that price, or have not: an offer much worse for the other than what they think
 * the shares are worth, or a deal much better for them. `had`: how many they had, or would have. Nothing for a handful of shares.
 */
export function noteDeal(w: World, c: Company, who: Id, { shares, had, pricePerShare, estimate }: { shares: number; had: number; pricePerShare: Cents; estimate: number }, player: 'buys' | 'sells', done: boolean): void {
  if (w.playerId === null || shares * DEAL_PART < had || estimate <= 0) return;
  // How much better than fair it is for the other, as a part of what is fair.
  const better = (player === 'buys' ? 1 : -1) * (pricePerShare / estimate - 1);
  if (done && better >= FAR) note(w, who, w.playerId, 'fairDeal', c.id);
  if (!done && better <= -FAR) note(w, who, w.playerId, 'hardDeal', c.id);
}

/**
 * The player, who founded the company and leads it, has bought more than their part of its new shares for clearly less than they are thought to be worth (`estimate`, by what everybody can
 * tell): of the `others`, who bought none, each has a smaller part now, and remembers if it is one that counts.
 */
export function noteWatered(w: World, c: Company, pricePerShare: Cents, estimate: number, others: readonly Id[]): void {
  if (w.playerId === null || pricePerShare > (1 - FAR) * estimate) return;
  for (const id of others) if (w.persons[id] !== undefined && (c.shares[id] ?? 0) * LOSS_PART >= c.sharesOutstanding) note(w, id, w.playerId, 'hardDeal', c.id);
}

/** The player has put money in a company that could not pay its way, enough for a month at least: who leads it, and who founded it and still has shares, remember. */
export function noteRescue(w: World, c: Company, paid: Cents): void {
  if (w.playerId === null || c.distressMonths === 0 || paid < c.costsM) return;
  const theirs = new Set([c.ceoId, ...holdersOf(w, c.id).map(({ holderId }) => holderId).filter((id) => isFounder(w, c, id))]);
  for (const id of theirs) note(w, id, w.playerId, 'savedCompany', c.id);
}

const isPlayersCompany = (w: World, c: Company): boolean => w.playerId !== null && (c.ceoId === w.playerId || mineIs(w, c) !== null);

/** A company the player led, founded or owned is sold, and that is what somebody has from it: they remember if it is a lot, and as much as all the money they had. */
export function noteGain(w: World, c: Company, who: Id, proceeds: Cents): void {
  if (proceeds >= LEAST_GAIN && isPlayersCompany(w, c) && proceeds >= balance(w, who) - proceeds) note(w, who, w.playerId!, 'madeRich', c.id);
}

/** Such a company has failed: who had a part of it that counts has lost it. */
export function noteFailure(w: World, c: Company): void {
  if (!isPlayersCompany(w, c)) return;
  for (const { holderId, shares } of holdersOf(w, c.id)) if (shares * LOSS_PART >= c.sharesOutstanding) note(w, holderId, w.playerId!, 'lostMoney', c.id);
}
