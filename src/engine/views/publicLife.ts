/** What the interface reads of public life (publicLife.ts, faces.ts): the profile of who is played, whom they lend their face to, and who is known by everybody. */
import { everyPerson } from '../beside';
import { isoFromDay } from '../calendar';
import { facedBy, facesOf } from '../faces';
import { attentionFor, careFor, followersAt, isPublic, mayChangeFrom, popularityOf, popularityStars } from '../publicLife';
import { mainPostOf, personRef } from '../teamViews';
import { PRESENCES } from '../types';
import type { FaceDeal, Id, World } from '../types';
import type { Belief, FaceDealView, PopularPage, PublicLifeView } from '../viewTypes';
import { stateOf } from './common';

/** Rows given at once. */
const MOST_AT_ONCE = 100;
/** From how much of 1 people believe somebody a good deal, or somewhat. */
const BELIEF: readonly [least: number, Belief][] = [[0.6, 'high'], [0.35, 'fair'], [0, 'low']];

const companyIn = (w: World, companyId: Id) => { const { name, sectorId } = w.companies[companyId]!; return { companyId, companyName: name, sectorId }; };
export const faceDealView = (w: World, companyId: Id, { personId, feeM, paid, since, until, renews }: FaceDeal): FaceDealView =>
  ({ ...companyIn(w, companyId), person: personRef(w, personId), feeM, paid, sinceIso: isoFromDay(since), untilIso: isoFromDay(until), renews: renews === true });

/** Null for who is not played. */
export function publicLifeView(w: World, obs: Id): PublicLifeView | null {
  const state = stateOf(w, obs);
  if (state === null) return null;
  const { presence, care, followers, credit, earned, years } = state.publicLife, popularity = popularityOf(w, obs);
  const free = mayChangeFrom(w);
  return {
    isOpen: isPublic(w), popularity: popularityStars(popularity), followers, years: years.map(({ day, popularity: then, followers: had }) => ({ iso: isoFromDay(day), popularity: popularityStars(then), followers: had })),
    presence, care, changesIso: free <= w.day ? null : isoFromDay(free),
    choices: PRESENCES.map((one) => ({ presence: one, attention: attentionFor(w, one, 'self'), attentionPaid: attentionFor(w, one, 'paid'), costM: careFor(w, one) })),
    belief: BELIEF.find(([least]) => credit >= least)![1],
    deals: facedBy(w, obs).flatMap((c) => facesOf(c).filter(({ personId }) => personId === obs).map((deal) => faceDealView(w, c.id, deal))),
    earned,
  };
}

/** Those with half a star at least. */
export function popularView(w: World, _obs: Id, offset = 0, limit = MOST_AT_ONCE): PopularPage {
  if (!isPublic(w)) return { total: 0, rows: [] };
  const all = everyPerson(w).filter(({ deathDay, repPublic }) => deathDay === null && popularityStars(repPublic) > 0).sort((a, b) => b.repPublic - a.repPublic || a.id - b.id);
  const from = Math.max(0, Math.trunc(offset) || 0), rows = all.slice(from, from + Math.min(MOST_AT_ONCE, Math.max(0, Math.trunc(limit) || 0)));
  return {
    total: all.length,
    rows: rows.map(({ id, repPublic }) => ({
      person: personRef(w, id), popularity: popularityStars(repPublic), followers: id === w.playerId ? w.player!.publicLife.followers : followersAt(w.pack.params.publicLife, repPublic), post: mainPostOf(w, id),
    })),
  };
}
