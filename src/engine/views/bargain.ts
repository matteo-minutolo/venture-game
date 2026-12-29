/** What the interface reads of bargaining (bargain.ts): what is on the table, and how it would look to ask for something else. */
import { areTalksShut, companyOfPost, talksOf } from '../bargain';
import { isoFromDay } from '../calendar';
import { personRef } from '../teamViews';
import type { Id, SoughtPost, AskTerms, World } from '../types';
import type { BargainView, TalksView } from '../viewTypes';
import { stateOf } from './common';

const NOTHING: AskTerms = { payM: 0, sharesPermille: 0 };

/** All that is on the table, the oldest first. */
export function talksView(w: World, obs: Id): TalksView[] {
  return (stateOf(w, obs)?.talks ?? []).map(({ post, personId, theirs, mine, rounds, until }) => ({
    post, companyName: w.companies[companyOfPost(post)]?.name ?? null, person: personRef(w, personId), theirs, mine: mine ?? null, roundsLeft: w.pack.params.bargain.rounds - rounds, untilIso: isoFromDay(until),
  }));
}

/** Until Task 2 of the plan of layer 5 there is nothing to bargain about but what is on the table already. */
export function bargainView(w: World, obs: Id, post: SoughtPost, personId: Id): BargainView | null {
  if (stateOf(w, obs) === null || w.persons[personId] === undefined) return null;
  const talks = talksOf(w, post, personId);
  return { theirs: talks?.theirs ?? NOTHING, likely: null, roundsLeft: talks === null ? 0 : w.pack.params.bargain.rounds - talks.rounds, block: areTalksShut(w, post, personId) ? 'talksShut' : 'noTalks' };
}
