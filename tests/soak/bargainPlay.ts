/** Players who bargain with whoever they are about to hire. Like everyone in this folder they read views and send commands, nothing else. */
import { applyCommand, bargainView, companyView, EXEC_AREAS } from '../../src/engine';
import type { Id, World } from '../../src/engine';
import type { AskTerms, SoughtPost } from '../../src/engine/types';
import type { LeaderView } from '../../src/engine/viewTypes';
import { voteAll } from './board';
import { bestOfAll } from './founders';
import type { FounderRule, Tell } from './founders';
import { done, liveSparingly } from './work';

/** `boldly`: always names the least that anybody would take, as many times as they may. `wisely`: the least that the page says is likely to be accepted, and no more once it is not. */
export type Bargains = 'boldly' | 'wisely';

const PARTS = 24;
/** So far, 0..1, from what they first asked to the least that anybody would take. */
const between = (first: AskTerms, least: AskTerms, part: number): AskTerms => ({
  payM: Math.ceil(first.payM + part * (least.payM - first.payM)), sharesPermille: Math.ceil(first.sharesPermille + part * (least.sharesPermille - first.sharesPermille)),
});

/** What they come to with that person, or, about their own face, with the company that would pay for it: the terms, those asked where there was nothing to bargain about, or null if they have left. */
export function comeToTerms(w: World, me: Id, post: SoughtPost, personId: Id, asked: AskTerms, how: Bargains, tell?: Tell): AskTerms | null {
  let named = false;
  for (;;) {
    const view = bargainView(w, me, post, personId);
    if (view === null || view.block === 'noTalks') return asked;
    if (view.block === 'talksShut') {
      tell?.done('agreements lost');
      return null;
    }
    if (named) tell?.done('terms named');
    if (view.block !== null) return view.theirs;
    const likely = (terms: AskTerms) => bargainView(w, me, post, personId, terms)!.likely;
    // Whoever is paid goes up from what is offered, and not down.
    const far = personId === me ? view.most : view.least;
    let terms = how === 'boldly' ? far : null;
    for (let i = PARTS; terms === null && i > 0; i--) if (likely(between(view.first, far, i / PARTS)) === 'likely') terms = between(view.first, far, i / PARTS);
    if (terms === null || !applyCommand(w, { c: 'nameTerms', post, personId, ...terms }).ok) return view.theirs;
    named = true;
  }
}

/** Bargains with one after the other, in that order, until somebody has agreed: that one, on those terms. */
export function firstToAgree<T extends Pick<LeaderView, 'person' | 'payM' | 'sharesPermille'>>(w: World, me: Id, post: SoughtPost, ones: readonly T[], how: Bargains, tell?: Tell): T | undefined {
  for (const one of ones) {
    const terms = comeToTerms(w, me, post, one.person.id, { payM: one.payM, sharesPermille: one.sharesPermille }, how, tell);
    if (terms === null) continue;
    tell?.done('agreements reached');
    return { ...one, ...terms };
  }
  return undefined;
}

/** How often they change one of the executives they have found there. */
const A_MONTH = 4;

/**
 * Leads companies, and puts somebody else, the best of all who would come, in every post in turn, one a month in each company, once. With `bargains`, for less than they ask. Says each quarter by how much, in tenths of a hundredth, what
 * each company spends is less than it would be on the terms first asked.
 */
export const newTeam = (bargains?: Bargains): FounderRule => (tell) => () => {
  const saves = new Map<Id, { companyId: Id; saving: number }>(), changed = new Set<string>();
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['replaceCeo']);
    const led = w.companyIds.filter((id) => w.companies[id]!.ceoId === me);
    for (const companyId of led) {
      const view = companyView(w, me, companyId);
      if (view.status !== 'live' || view.governance === null) continue;
      const area = EXEC_AREAS.find((one) => !changed.has(`${companyId}:${one}`));
      if (area !== undefined && week % A_MONTH === 0) {
        const post = { kind: 'cLevel', companyId, area } as const;
        if (view.governance.execs[area] === null || done(w, { c: 'dismissExec', companyId, area })) {
          const all = bestOfAll(w, me, post), one = bargains === undefined ? all[0] : firstToAgree(w, me, post, all, bargains, tell), asked = all.find(({ person }) => person.id === one?.person.id);
          if (one !== undefined && done(w, { c: 'hireExec', companyId, area, personId: one.person.id, payM: one.payM })) {
            changed.add(`${companyId}:${area}`);
            tell.done('hired');
            saves.set(one.person.id, { companyId, saving: asked!.payM - one.payM });
          }
        }
      }
      if (week % 13 !== 12) continue;
      const c = w.companies[companyId]!, there = new Set(EXEC_AREAS.map((one) => c.execs[one]?.personId));
      const saving = [...saves].reduce((sum, [id, one]) => sum + (one.companyId === companyId && there.has(id) ? one.saving : 0), 0);
      tell.done(`costs less by: ${Math.round((1000 * saving) / Math.max(1, c.costsM + saving))}`);
    }
  };
};
