/**
 * What the interface reads to found a company, and of a company the player has founded. How good an idea would be is
 * said nowhere; once the company is there it is seen in stars, as that of any other, and what outsiders make of it is told in words.
 */
import { addMoneyTerms, closingOf, costsAhead, founderRules, ideaCostsM, interestIn, leadersFor, leadPreview, mayChangeLogo, minCapital, outsideInvestors, sectorYears } from '../founding';
import { foundedOf } from '../founded';
import { isByIdea } from '../ideaWorth';
import { abilityView, estimate, eyesOn } from '../knowledge';
import { balance } from '../ledger';
import { age } from '../people';
import { mayGiveShares } from '../team';
import { isSeenRaising } from '../proposals';
import { mainPostOf, personRef, traitsKnown } from '../teamViews';
import type { Cents, Company, Id, World } from '../types';
import type { ClosingAsks, FoundedView, FoundingView, LeaderView } from '../viewTypes';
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
      id, minCapital: minCapital(w, id), costsM: ideaCostsM(w, id), leanCostsM: ideaCostsM(w, id, true), phase: phaseOf(w, id), experienceYears: sectorYears(w, obs, id),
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
    payM, sharesPermille, post: mainPostOf(w, personId), ...traitsKnown(w, obs, personId),
  }));
}

/** What the company loses a month, by what its page tells the observer of its accounts; before its first month, what one like it spends in that. */
function burnSeen(w: World, obs: Id, c: Company): Cents {
  const { low, high } = estimate(w, eyesOn(w, obs, c), c, 'profitY');
  if (low === 0 && high === 0 && c.revenueM === 0) return ideaCostsM(w, c.sectorId, foundedOf(w, c.id)?.lean) + c.ceoPayM;
  return Math.max(0, Math.round(-(low + high) / 2 / 12));
}

/** What it has in the till, as far as the observer can tell. */
function cashSeen(w: World, obs: Id, c: Company): Cents {
  const { low, high } = estimate(w, eyesOn(w, obs, c), c, 'cash');
  return Math.round((low + high) / 2);
}

/** Whose yes it takes to close it: see `sharesPaidFor` (governance.ts). Null where the rule is that of every company. */
export function closingAsks(w: World, obs: Id, c: Company): ClosingAsks | null {
  const founded = obs === w.playerId ? foundedOf(w, c.id) : null;
  if (founded === null || c.listed) return null;
  if (founded.payers === undefined) return 'nobody';
  return isByIdea(w, c) ? 'payers' : 'bought';
}

/** What only its founder reads on the page of a company; null for all the others. */
export function foundedView(w: World, obs: Id, c: Company): FoundedView | null {
  const founded = obs === w.playerId ? foundedOf(w, c.id) : null;
  if (founded === null) return null;
  const { pool = 0 } = founded;
  const addMoney = isByIdea(w, c) ? addMoneyTerms(w, obs, c) : null;
  const burnM = burnSeen(w, obs, c);
  const asks = closingAsks(w, obs, c);
  const gives = c.listed ? 'nothing' : pool > 0 ? 'pool' : mayGiveShares(c) ? 'maybe' : 'nothing';
  const interest = interestIn(w, c, outsideInvestors(w, c));
  return {
    close: closingOf(w, obs, c),
    ...(isSeenRaising(w, c.id, obs) && { closeBlock: 'raising' as const }),
    mayChangeLogo: mayChangeLogo(w, obs, c),
    ...(isByIdea(w, c) && { byIdea: true as const }),
    ...(interest !== null && { interest }),
    ...(addMoney !== null && { addMoney: { ...addMoney, burnM, costsAhead: costsAhead(w, c, burnM), cash: cashSeen(w, obs, c) } }),
    ...(isByIdea(w, c) && founded.payers !== undefined && {
      paidBy: Object.entries(founded.payers).map(([id, { shares, paid }]) => ({ holderId: Number(id), pricePerShare: Math.ceil(paid / shares) })),
    }),
    ...(asks !== null && { closeAsks: asks }),
    hire: { gives, startsBoard: c.board === null && gives !== 'nothing' },
    pool: { shares: pool, stake: pool / c.sharesOutstanding },
  };
}
