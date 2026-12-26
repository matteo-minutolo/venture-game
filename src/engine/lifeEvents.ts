/**
 * What happens in the life of the player and asks for a choice: when it comes, how it ends, what it leaves behind for some months, and who
 * closes it when somebody, a company or the game is no more. The cards are in the data pack (`LifeCardDef`, lifeCatalogue.ts), their words in the interface.
 * What comes, about whom, and how each choice ends are worked out from the seed and the day (draw 33 of the player's id): they take
 * neither a random number nor an id of the world. In a game begun before characters nothing comes until the player has chosen one.
 */
/* eslint-disable @typescript-eslint/no-unused-vars -- until the stubs have their rules */
import type { Gone } from './jobs';
import { balance, transfer } from './ledger';
import type { LifeCardDef, LifeSum } from './lifeCatalogue';
import { hash01 } from './rng';
import type { RiskWord } from './setbacks';
import { countIn } from './traits';
import { WORLD } from './types';
import type { Cents, CommandResult, Day, Id, LifeCard, LifeCommand, LifeLoan, NewsKind, PlayerState, World } from './types';
import { addWorkNews } from './workIds';

/** Who has chosen: the player, or nobody in time. In the news. */
export type LifeSettledBy = 'player' | 'silence';
/** Why a card was taken back: who it is about has died; the company it is about has ended; what it says is no longer true. */
export type LifeEnd = 'died' | 'companyEnded' | 'changed';
/** Why money lent is over: its months are; or who had it has died, and the estate gives back what it can. */
export type LoanEnd = 'over' | 'died';

const LIFE_DRAW = 33;
/** Which draw is which. */
const SHOWN = 0;
const DAYS_A_MONTH = 365.2425 / 12;

/** Whether life brings anything to the player, and what they do is kept in mind: not once the game is over, nor where characters do not count yet. */
export const lifeGoesOn = (w: World): boolean => w.player != null && !w.player.gameOver && countIn(w);

export const lifeDefOf = (w: World, { defId }: Pick<LifeCard, 'defId'>): LifeCardDef | undefined => w.pack.lifeEvents.find(({ id }) => id === defId);

// ---- What a card says of itself

/** The cards that wait for the player, by ascending id. */
export const openLifeCards = (w: World): LifeCard[] => Object.values(w.player?.lifeCards ?? {});

/** What a sum of that size is for that card: a part of what the player had at hand the day it came, as a round number. */
export function sumOf(w: World, { cash }: Pick<LifeCard, 'cash'>, size: LifeSum): Cents {
  const { part, least, most } = w.pack.params.lifeEvents.sums[size];
  return Math.min(most, Math.max(least, 100 * Number((part * cash / 100).toPrecision(2))));
}

/** The options open to the player, by their place in the pack, in the order in which they are shown: one of its own for each card, which says nothing of them. */
export function openOptions(w: World, card: LifeCard): number[] {
  const traits = w.persons[w.playerId!]?.traits ?? [];
  const draw = (option: number) => hash01(w.seed, w.playerId!, LIFE_DRAW, SHOWN, card.openedDay, option);
  return (lifeDefOf(w, card)?.options ?? []).flatMap(({ trait }, option) => (trait === undefined || traits.includes(trait) ? [option] : []))
    .sort((a, b) => draw(a) - draw(b));
}

/** The money that option takes however it ends, and whether it is to come back; null for none. */
export function moneyOf(w: World, card: LifeCard, option: number): { how: 'spend' | 'lend'; amount: Cents; months: number | null } | null {
  for (const effect of lifeDefOf(w, card)?.options[option]?.always ?? []) {
    if (effect.k === 'money') return { how: 'spend', amount: sumOf(w, card, effect.sum), months: null };
    if (effect.k === 'loan') return { how: 'lend', amount: sumOf(w, card, effect.sum), months: effect.months };
  }
  return null;
}

/** How that option is likely to end, in a word; `sure` where it can end in one way alone. STUB of Task 17: the rest is open. */
export function lifeRisk(w: World, card: LifeCard, option: number): RiskWord | 'sure' {
  return lifeDefOf(w, card)?.options[option]?.base === 1 ? 'sure' : 'open';
}

// ---- When it comes, and how it ends

/** On the first of each month: whether something happens, and to whom (`w.player.lifeCards`, `lifeLast`). STUB of Task 17: nothing. */
export function stepLifeMonth(_w: World): void {}

/**
 * At the end of each day: what took the attention of the player until today is over; a card that nobody has answered in time is settled by the
 * prudent option, and money lent until today comes back as far as it does (`loanEnded`). STUB of Task 17: only the first.
 */
export function stepLifeDay(w: World): void {
  // A world may be made without even saying that nobody plays in it.
  if (w.player == null || w.player.lifeBusy.length === 0) return;
  w.player.lifeBusy = w.player.lifeBusy.filter(({ until }) => until > w.day);
}

/** The choice of the player. STUB of Task 17: refuses. */
export function answerLife(_w: World, _playerId: Id, _cmd: LifeCommand): CommandResult {
  return { ok: false, error: 'notAllowed' };
}

/** The points that life takes of the attention of that person: `attentionOf` (roles.ts) counts them with those of the posts. */
export const lifeAttention = (w: World, personId: Id): number =>
  (personId !== w.playerId ? 0 : w.player?.lifeBusy.reduce((sum, { points }) => sum + points, 0) ?? 0);

// ---- Who closes what is open

function tell(w: World, kind: NewsKind, { personId, companyId, defId }: Pick<LifeCard, 'personId' | 'companyId' | 'defId'>, data: Record<string, string | number>): void {
  addWorkNews(w, { kind, companyId, personId, data: { def: defId, ...data } }, true);
}

/** Takes back a card that the player can no longer answer, and says why. Nothing it would have done is done. */
export function closeCard(w: World, card: LifeCard, why: LifeEnd): void {
  delete w.player!.lifeCards[card.id];
  tell(w, 'lifeClosed', card, { why });
}

/** Money lent is over: that much of it comes back, from who had it or from nobody the world knows, and the player is told; `result` is how it ended, when its months are over. */
export function endLoan(w: World, loan: LifeLoan, back: Cents, why: LoanEnd, result?: 'good' | 'bad'): void {
  delete w.player!.lifeLoans[loan.id];
  if (back > 0) transfer(w, loan.personId ?? WORLD, w.playerId!, back, 'loan');
  tell(w, 'loanEnded', loan, { option: loan.option, sum: loan.sum, back, why, ...(result !== undefined && { result }) });
}

/**
 * Of who has died, before the heirs have anything (see `settleDeath`): the estate gives back what they owed the player, as far as the
 * cash goes, the oldest loan first; shares are not sold for it, and the rest is lost (R173).
 */
export function payLoansOf(w: World, personId: Id): void {
  if (w.player == null || w.player.gameOver || personId === w.playerId) return;
  for (const loan of Object.values(w.player.lifeLoans)) {
    if (loan.personId === personId) endLoan(w, loan, Math.max(0, Math.min(loan.sum, balance(w, personId))), 'died');
  }
}

/** What the player asked of somebody who is no more, and what came to them about that person, need not be remembered. */
export function forgetLifeOf(w: World, personId: Id): void {
  if (w.player == null) return;
  delete w.player.favours[personId];
  for (const key in w.player.lifeLast) if (key.endsWith(`:${personId}`)) delete w.player.lifeLast[key];
}

/** Closes the cards about who, or what, is gone. Money lent goes on without the company; that of the dead is settled with their estate. */
export function closeLifeOf(w: World, gone: Gone): void {
  if (w.player == null || w.player.gameOver) return;
  if ('personId' in gone) {
    for (const card of openLifeCards(w)) if (card.personId === gone.personId) closeCard(w, card, 'died');
    forgetLifeOf(w, gone.personId);
    return;
  }
  for (const card of openLifeCards(w)) if (card.companyId === gone.companyId) closeCard(w, card, 'companyEnded');
}

const closeAll = (player: PlayerState): void => void Object.assign(player, { lifeCards: {}, lifeLoans: {}, lifeBusy: [] });

/**
 * After each command and each day. Once the game is over nothing waits any more. Otherwise takes back a card whose words are no longer true (they no longer
 * work together, they have found a post); and forgets what they asked long ago. STUB of Task 17: not the cards.
 */
export function tidyLife(w: World): void {
  const { player } = w;
  if (player == null) return;
  if (player.gameOver) {
    closeAll(player);
    return;
  }
  const rest = w.pack.params.bonds.gestures.restMonths * DAYS_A_MONTH;
  for (const key in player.favours) if (w.day - player.favours[Number(key)]! > rest) delete player.favours[Number(key)];
}

/** Whom, and which company, a card or a loan names: they must not be forgotten while it is open (see memory.ts). */
export const namedByLife = (w: World): { people: Id[]; companies: Id[] } => {
  const open = w.player == null ? [] : [...openLifeCards(w), ...Object.values(w.player.lifeLoans)];
  return {
    people: [...open, ...(w.player?.lifeBusy ?? [])].flatMap(({ personId }) => personId ?? []),
    companies: open.flatMap(({ companyId }) => companyId ?? []),
  };
};

/** What must hold of them: one card at a time, about people who are alive and companies that are there; money lent to the living. */
export function checkLife(w: World, report: (problem: string) => void): void {
  if (w.player == null) return;
  const cards = openLifeCards(w);
  const { lifeLoans, lifeBusy, favours, gameOver } = w.player;
  if (cards.length > 1) report(`${cards.length} life cards are open`);
  if (gameOver && cards.length + Object.keys(lifeLoans).length + lifeBusy.length > 0) report('the game is over, and something of the life of the player is open');
  const isOther = (id: Id | null) => id === null || (id !== w.playerId && w.persons[id]?.deathDay === null);
  for (const { id, personId, companyId } of cards) {
    if (!isOther(personId)) report(`life card ${id} is about person ${personId}: the player, or dead or missing`);
    if (companyId !== null && w.companies[companyId] === undefined) report(`life card ${id} is about company ${companyId}, which is not there`);
  }
  for (const { id, personId } of Object.values(lifeLoans)) if (!isOther(personId)) report(`loan ${id} is to person ${personId}: the player, or dead or missing`);
  for (const key in favours) if (!isOther(Number(key))) report(`the player asked something of ${key}: themself, or dead or missing`);
}

/** The first day on which something may come: some time after the last thing that came, and after the game began. */
export function restsUntil(w: World): Day {
  const { restDays, firstDays } = w.pack.params.lifeEvents;
  return Math.max(w.startDay + firstDays, ...Object.values(w.player?.lifeLast ?? {}).map((day) => day + restDays));
}
