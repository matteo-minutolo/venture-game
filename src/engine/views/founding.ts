/**
 * What the interface reads to found a company, and of a company the player has founded. How good an idea would be is
 * said nowhere; once the company is there it is seen in stars, as that of any other, and what outsiders make of it is told in words.
 */
import { closingOf, founderRules, ideaCostsM, interestIn, leadersFor, leadPreview, mayChangeLogo, minCapital, sectorYears } from '../founding';
import { foundedOf } from '../founded';
import { isByIdea } from '../ideaWorth';
import { matchingInvestors } from '../investors';
import { abilityView } from '../knowledge';
import { balance } from '../ledger';
import { age } from '../people';
import { mainPostOf, personRef } from '../teamViews';
import type { Company, Id, World } from '../types';
import type { FoundedView, FoundingView, LeaderView } from '../viewTypes';
import { phaseOf, stateOf } from './common';

/** Whether the observer is somebody who could found a company. */
const isPlaying = (w: World, obs: Id): boolean => stateOf(w, obs)?.gameOver === false;

/** What founding takes; null for who only watches or is out of the game. */
export function foundingView(w: World, obs: Id): FoundingView | null {
  if (!isPlaying(w, obs)) return null;
  const { cost, lock, poolMostPermille } = founderRules(w);
  return {
    cash: balance(w, obs),
    cost,
    lead: { ...leadPreview(w, obs), limit: w.pack.params.team.attentionLimit },
    sectors: w.pack.sectors.map(({ id }) => ({
      id, minCapital: minCapital(w, id), costsM: ideaCostsM(w, id), phase: phaseOf(w, id), experienceYears: sectorYears(w, obs, id),
    })),
    lockMonths: lock.monthsMost,
    poolMostPermille,
  };
}

/** Who would lead a company of that sector, as the player sees them, in the order of `leadersFor`. */
export function leadersView(w: World, obs: Id, sectorId: string): LeaderView[] {
  if (!isPlaying(w, obs)) return [];
  return leadersFor(w, obs, sectorId).map(({ personId, payM, sharesPermille }) => ({
    person: personRef(w, personId), age: age(w, w.persons[personId]!), ability: abilityView(w, obs, personId, 'lead'),
    payM, sharesPermille, post: mainPostOf(w, personId),
  }));
}

/** What only its founder reads on the page of a company; null for all the others. */
export function foundedView(w: World, obs: Id, c: Company): FoundedView | null {
  const founded = obs === w.playerId ? foundedOf(w, c.id) : null;
  if (founded === null) return null;
  const { pool = 0 } = founded;
  const interest = interestIn(w, c, matchingInvestors(w, c));
  return {
    close: closingOf(w, obs, c),
    mayChangeLogo: mayChangeLogo(w, obs, c),
    ...(isByIdea(w, c) && { byIdea: true as const }),
    ...(interest !== null && { interest }),
    pool: { shares: pool, stake: pool / c.sharesOutstanding },
  };
}
