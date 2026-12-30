/**
 * What the people at the top of a company are paid. Apart from team.ts, which hires
 * and dismisses them, because the month of a company (financials.ts) pays them among
 * its costs and must not depend on how they come and go.
 */
import { isPlayersTeam, likingSeen } from './bonds';
import { abilityFor } from './abilities';
import { personOf } from './beside';
import { isHolding, isPaidBy } from './holdings';
import { seatFeeM, seatFeesM } from './jobs';
import { abilityStars, averagePersonStars } from './knowledge';
import { transfer } from './ledger';
import { payTax } from './playerBooks';
import { rolesOf } from './roles';
import { publicLever } from './traits';
import { WORLD } from './types';
import type { Cents, Company, Day, ExecArea, Id, World } from './types';

export { teamPayM } from './valuation';

/** The first-level posts, in the order in which a company names them. */
export const EXEC_AREAS: readonly ExecArea[] = ['finance', 'operations', 'commercial', 'product'];

/**
 * What the post pays a month: the figure of the stage, more or less by the stars
 * everybody gives the person in the ability it asks for, and by how much for themself everybody knows them to want. Never by the truth,
 * which pay would otherwise give away; nothing for a post held by nobody, nor from a holding that is not the one that pays them (`isPaidBy`).
 */
export function salaryFor(w: World, c: Company, personId: Id, post: ExecArea | 'ceo'): Cents {
  if (personOf(w, personId) === undefined || (post === 'ceo' && isHolding(c) && c.ceoId === personId && !isPaidBy(w, personId, c.id))) return 0;
  const { execSalaryM, ceoPayM, salaryPerStar } = w.pack.params.team;
  const base = (post === 'ceo' ? ceoPayM : execSalaryM)[c.stage];
  const { low, high } = abilityStars(w, WORLD, personId, abilityFor(post));
  const usual = base * (1 + salaryPerStar * ((low + high) / 2 - averagePersonStars(w)));
  const liking = post === 'ceo' || !isPlayersTeam(w, c) ? 0 : w.pack.params.bonds.moves.pay * likingSeen(w, personId);
  return Math.max(0, Math.round(usual * (1 + publicLever(w, personId, 'greed', c.id)) * (1 - liking)));
}

/** What the operative posts of the person pay a month, before tax, all together. */
export function operativePayM(w: World, personId: Id): Cents {
  return rolesOf(w, personId).reduce((sum, { companyId, kind, area }) => {
    const c = w.companies[companyId];
    if (c === undefined) return sum;
    return sum + (kind === 'ceo' ? c.ceoPayM : kind === 'cLevel' ? (c.execs[area!]?.salaryM ?? 0) : 0);
  }, 0);
}

/**
 * The last day on which an operative post paid the player, beside the world and never saved: it is only
 * asked later on that same day, when the player's own month comes after that of the companies.
 */
const lastPaid = new WeakMap<World, Day>();

/** Whether a post the player works in has paid them today, even if they have lost it since. */
export const wasPaidToday = (w: World): boolean => lastPaid.get(w) === w.day;

/**
 * Pays one of them, who spends part of it at once. The player is taxed instead, whatever they have
 * lost elsewhere, and pays for their own way of life.
 */
function paySalary(w: World, c: Company, personId: Id, pay: Cents): void {
  transfer(w, c.id, personId, pay, 'salary');
  if (personId === w.playerId) {
    payTax(w, pay);
    return;
  }
  transfer(w, personId, WORLD, Math.round(w.pack.params.team.livingShare * pay), 'living');
}

/** Pays whoever lends their face to the company (faces.ts), as any other pay: taxed, if it is the player's. `stepCompanyMonth` has counted it (`facesPayM`). */
export function payFacesMonth(w: World, c: Company): void {
  for (const deal of c.faces ?? []) {
    const { personId, feeM, nowM = feeM } = deal;
    if (nowM === 0) continue;
    paySalary(w, c, personId, nowM);
    deal.paid += nowM;
    if (personId === w.playerId) w.player!.publicLife.earned += nowM;
  }
}

/** Pays the CEO, the executives, the Chair and the independent directors; `stepCompanyMonth` calls it, having counted `teamPayM` in the month's costs. */
export function payTeamMonth(w: World, c: Company, inFees = seatFeesM(w, c)): void {
  const { playerId } = w;
  const paysPlayer = playerId !== null
    && ((c.ceoId === playerId && c.ceoPayM > 0) || EXEC_AREAS.some((area) => c.execs[area]?.personId === playerId && c.execs[area]!.salaryM > 0));
  if (paysPlayer) lastPaid.set(w, w.day);
  // Before anybody is paid: what each of them is due does not depend on the others.
  const fees = inFees === 0 ? [] : (c.board?.seats ?? []).map(({ personId }) => ({ personId, fee: seatFeeM(w, c, personId) }));
  paySalary(w, c, c.ceoId, c.ceoPayM);
  for (const area of EXEC_AREAS) {
    const exec = c.execs[area];
    if (exec !== null) paySalary(w, c, exec.personId, exec.salaryM);
  }
  for (const { personId, fee } of fees) if (fee > 0) paySalary(w, c, personId, fee);
}
