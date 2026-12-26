/** What the interface reads about the life of the player: what waits for a choice, what others think of them and why, whom they know, what they have lent. */
import { gesturesFor, opinionOf, reasonsOf, tieWith } from '../bonds';
import { isoFromDay } from '../calendar';
import { balance } from '../ledger';
import { lifeDefOf, lifeGoesOn, lifeRisk, moneyOf, openLifeCards, openOptions } from '../lifeEvents';
import { personName } from '../people';
import type { Id, LifeCard, World } from '../types';
import type { BusyView, LifeCardView, LifeOptionView, LoanView, OpinionView, PeopleGroup, PeopleSort, PeopleView, PersonView } from '../viewTypes';
import { stateOf } from './common';
import { lifePerson } from './news';

const isPlaying = (w: World, obs: Id): boolean => stateOf(w, obs) !== null && lifeGoesOn(w);
const nameOf = (w: World, companyId: Id | null): string | null =>
  (companyId === null ? null : w.companies[companyId]?.name ?? w.tombstones[companyId]?.name ?? null);

/** The life cards that wait for a choice of the player's; none for any other observer. */
export const lifeAwaiting = (w: World, obs: Id): LifeCard[] => (stateOf(w, obs)?.gameOver ?? true ? [] : openLifeCards(w));

function optionView(w: World, card: LifeCard, option: number): LifeOptionView {
  const { trait = null, always } = lifeDefOf(w, card)!.options[option]!;
  const money = moneyOf(w, card, option);
  const busy = always.find((effect) => effect.k === 'attention');
  return {
    option, trait, risk: lifeRisk(w, card, option), money,
    attention: busy === undefined ? null : { points: busy.points, months: busy.months },
    block: money !== null && money.amount > balance(w, w.playerId!) ? 'insufficientCash' : null,
  };
}

export function lifeCardViews(w: World, obs: Id): LifeCardView[] {
  return lifeAwaiting(w, obs).map((card) => ({
    id: card.id, defId: card.defId,
    person: card.personId === null ? null : lifePerson(w, card.personId),
    company: card.companyId === null ? null : { id: card.companyId, name: nameOf(w, card.companyId) ?? '' },
    openedIso: isoFromDay(card.openedDay), deadlineIso: isoFromDay(card.deadlineDay), daysLeft: Math.max(0, card.deadlineDay - w.day),
    options: openOptions(w, card).map((option) => optionView(w, card, option)),
  }));
}

/** The money the player has lent, to that person alone if one is given; to nobody else is it told. */
export function loanViews(w: World, obs: Id, personId?: Id): LoanView[] {
  return Object.values(stateOf(w, obs)?.lifeLoans ?? {})
    .filter((loan) => personId === undefined || loan.personId === personId)
    .sort((a, b) => a.endDay - b.endDay || a.id - b.id)
    .map(({ defId, option, personId: who, companyId, sum, openedDay, endDay }) => ({
      defId, option, person: who === null ? null : lifePerson(w, who), companyName: nameOf(w, companyId), sum, sinceIso: isoFromDay(openedDay), endIso: isoFromDay(endDay),
    }));
}

export const busyViews = (w: World, obs: Id): BusyView[] => (stateOf(w, obs)?.lifeBusy ?? [])
  .map(({ points, until, defId, personId }) => ({ points, untilIso: isoFromDay(until), defId, person: personId === null ? null : lifePerson(w, personId) }));

/** What that person thinks of the player who is looking; null for who has never had to do with them. */
export function opinionView(w: World, obs: Id, personId: Id): OpinionView | null {
  if (!isPlaying(w, obs) || personId === obs || w.persons[personId]?.deathDay !== null || !(w.bonds[personId]?.some(({ to }) => to === obs) ?? false)) return null;
  const tie = tieWith(w, personId);
  return {
    value: opinionOf(w, personId, obs),
    tie: tie === null ? null : { tie: tie.tie, sinceIso: isoFromDay(tie.since), teaches: tie.teaches ?? null },
    reasons: reasonsOf(w, personId, obs).map(({ kind, value, day, companyId, cardId }) => ({
      kind, value, dateIso: day === null ? null : isoFromDay(day), companyName: nameOf(w, companyId), cardId,
    })),
  };
}

export function gestureViews(w: World, obs: Id, personId: Id): PersonView['gestures'] {
  if (!isPlaying(w, obs) || personId === obs) return [];
  return gesturesFor(w, personId).map(({ via, ...gesture }) => ({ ...gesture, via: via === null ? null : { id: via, name: personName(w, via) ?? '' } }));
}

const NOBODY: Record<PeopleGroup, number> = { all: 0, friends: 0, rivals: 0, mentors: 0, colleagues: 0, contacts: 0, family: 0 };

/** Whom the player knows, a page at a time. STUB of Task 20: nobody. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- until it has its rules
export function peopleView(_w: World, _obs: Id, _group: PeopleGroup, _sort: PeopleSort, _offset: number, _limit: number): PeopleView {
  return { total: 0, counts: { ...NOBODY }, rows: [] };
}
