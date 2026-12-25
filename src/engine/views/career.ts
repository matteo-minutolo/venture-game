/** What the interface reads about the working life of the player, and about whom a post could go to. */
import { abilityFor } from '../abilities';
import { isoFromDay } from '../calendar';
import { fameStars } from '../fame';
import { jobPreview } from '../jobs';
import { abilityView } from '../knowledge';
import { salaryFor } from '../pay';
import { age } from '../people';
import { attentionCost, focusOf, rolesOf, seatOf } from '../roles';
import { candidatesFor } from '../team';
import { fameRankingView, heldSince, mainPostOf, personRef, personView } from '../teamViews';
import type { Cents, Company, ExecArea, Id, PostRef, Role, World } from '../types';
import type { CandidateView, CareerView, JobPreviewView, OpenPostFilter, OpenPostView } from '../viewTypes';
import { stateOf } from './common';

type Post = ExecArea | 'ceo' | 'director';

/** What the company pays that post a month: nothing for a seat on its board. */
function payOf(c: Company, { kind, area }: Role): Cents {
  if (kind === 'ceo') return c.ceoPayM;
  return kind === 'cLevel' ? (c.execs[area!]?.salaryM ?? 0) : 0;
}

/**
 * The posts of the player, what they take, what the player can do and how well known they are,
 * today and year by year. Their own abilities are theirs to know; how far they may go is an
 * estimate, as on their page. Null for who only watches.
 */
export function careerView(w: World, obs: Id): CareerView | null {
  const state = stateOf(w, obs);
  const me = state === null ? null : personView(w, obs, obs);
  if (state === null || me === null) return null;
  const ranking = fameRankingView(w, obs, 0);
  return {
    posts: rolesOf(w, obs).flatMap((role) => {
      const company = w.companies[role.companyId];
      return company === undefined ? [] : [{
        companyId: company.id, companyName: company.name, kind: role.kind, area: role.area, sinceIso: isoFromDay(heldSince(w, role)),
        attention: attentionCost(w, role), payM: payOf(company, role),
      }];
    }),
    attention: me.attention,
    attentionLimit: me.attentionLimit,
    focus: focusOf(w, obs),
    abilities: me.abilities,
    fameStars: me.fameStars,
    fameRank: ranking.me?.rank ?? ranking.total,
    fameTotal: ranking.total,
    // A dynasty is played by several people: each reads their own years. Abilities go by the same half stars as fame.
    history: state.careerHistory
      .filter(({ personId }) => personId === obs)
      .map(({ day, fame, abilities }) => ({ dateIso: isoFromDay(day), fameStars: fameStars(fame), abilities: abilities.map(fameStars) })),
    schooling: me.schooling,
    pastPosts: me.pastRoles,
    // STUB Task 17
    offers: [],
    applications: [],
    salaryM: { gross: 0, net: 0, generic: state.salaryM },
    warnings: [],
  };
}

/** The posts that companies are known to look for somebody for, and that the player could ask for. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- a stub answers without looking
export function openPostsView(_w: World, _obs: Id, _filter: OpenPostFilter): OpenPostView[] {
  // STUB Task 17
  return [];
}

/** What a post would change for the player; null for who only watches, and for a company that is no more. */
export function jobPreviewView(w: World, obs: Id, post: PostRef): JobPreviewView | null {
  if (stateOf(w, obs) === null || w.companies[post.companyId] === undefined) return null;
  return { ...jobPreview(w, obs, post), limit: w.pack.params.team.attentionLimit };
}

/** Whether the observer may name somebody for that post: a director a new CEO, a Chair an independent. */
function hasSay(c: Company, obs: Id, post: Post): boolean {
  if (post === 'ceo') return seatOf(c, obs) !== null;
  return post === 'director' && c.board?.chairId === obs;
}

/**
 * Who would come to that post of the company, as the observer sees them; nobody for an
 * observer who has no say there. What they would be paid goes by what everybody thinks of them.
 */
export function candidatesView(w: World, obs: Id, companyId: Id, post: Post): CandidateView[] {
  const c = w.companies[companyId];
  const state = stateOf(w, obs);
  if (c === undefined || state === null || state.gameOver || !hasSay(c, obs, post)) return [];
  return candidatesFor(w, c, post, obs).flatMap((id) => {
    const person = w.persons[id];
    if (person === undefined) return [];
    const now = mainPostOf(w, id);
    return [{
      person: personRef(w, id),
      age: age(w, person),
      ability: abilityView(w, obs, id, post === 'director' ? 'lead' : abilityFor(post)),
      payM: post === 'director' ? 0 : salaryFor(w, c, id, post),
      post: now === null ? null : { kind: now.kind, companyName: now.companyName },
    }];
  });
}
