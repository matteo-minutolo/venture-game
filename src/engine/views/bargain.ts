/** What the interface reads of bargaining (bargain.ts): what is on the table, and how it would look to ask for something else. */
import { areTerms, bargainBlock, bargainRules, companyOfPost, isOnTable, kindOf, likelyOf, shutWith, talksOf, whysOf } from '../bargain';
import type { BargainWhy, BargainWhys, Matter } from '../bargain';
import { isoFromDay } from '../calendar';
import { hasRealName } from '../identities';
import { matterOf } from '../sought';
import { personRef } from '../teamViews';
import type { AskTerms, Id, SoughtPost, World } from '../types';
import type { BargainView, TalksShutView, TalksView } from '../viewTypes';
import { stateOf } from './common';

const NOTHING: AskTerms = { payM: 0, sharesPermille: 0 };

/** All that is on the table, the oldest first. */
export function talksView(w: World, obs: Id): TalksView[] {
  const { rounds: most } = bargainRules(w);
  return (stateOf(w, obs)?.talks ?? []).filter((one) => isOnTable(w, one)).map(({ post, personId, theirs, mine, rounds, until }) => ({
    post, companyName: w.companies[companyOfPost(post)]?.name ?? null, person: personRef(w, personId), theirs, mine: mine ?? null, roundsLeft: most - rounds, untilIso: isoFromDay(until),
  }));
}

/** Who will hear no more of it, and until when. */
export function talksShutView(w: World, obs: Id): TalksShutView[] {
  return (stateOf(w, obs)?.talks ?? []).filter(({ how, until }) => how === 'over' && w.day <= until)
    .map(({ post, personId, until }) => ({ post, companyName: w.companies[companyOfPost(post)]?.name ?? null, person: personRef(w, personId), untilIso: isoFromDay(until) }));
}

/** Why they would give up something, or would not: of who has a real name neither for what they think of the player (R304) nor for what they are like (R310). */
function whysToTell(w: World, matter: Matter): BargainWhys {
  const { helps, hinders } = whysOf(w, matter), isReal = hasRealName(w, matter.otherId), mayBeSaid = (why: BargainWhy) => !isReal || (why !== 'opinion' && why !== 'character');
  return { helps: helps.filter(mayBeSaid), hinders: hinders.filter(mayBeSaid) };
}

/** What they say today of that post, and how a yes to those terms would look. */
export function bargainView(w: World, obs: Id, post: SoughtPost, personId: Id, terms?: AskTerms | null): BargainView | null {
  const state = stateOf(w, obs);
  if (state === null || state.gameOver || w.persons[personId] === undefined) return null;
  const matter = matterOf(w, post, personId), talks = talksOf(w, post, personId) ?? shutWith(w, post, personId), block = bargainBlock(w, post, personId, matter);
  const first = talks?.first ?? matter?.first ?? NOTHING, theirs = talks?.theirs ?? first, { room, named } = bargainRules(w), kind = kindOf(post);
  const times = (part: number, round: (x: number) => number): AskTerms => ({ payM: round(first.payM * part), sharesPermille: round(first.sharesPermille * part) });
  return {
    first, theirs, mine: talks?.mine ?? null, // Whoever is paid asks for more than is offered, and not for less.
    ...(matter?.isPaid === true ? { least: theirs, most: times(1 + named[kind], Math.floor) } : { least: times(1 - named[kind], Math.ceil), most: times(1 + room[kind], Math.floor) }),
    likely: block === null && terms != null && areTerms(w, matter!, theirs, terms) ? likelyOf(w, matter!, terms) : null,
    roundsLeft: block === 'noTalks' || block === 'talksShut' ? 0 : bargainRules(w).rounds - (talks?.rounds ?? 0), untilIso: talks === null ? null : isoFromDay(talks.until), block,
    why: matter === null ? { helps: [], hinders: [] } : whysToTell(w, matter), ...(talks?.isPushed === true && { isPushed: true as const }),
  };
}
