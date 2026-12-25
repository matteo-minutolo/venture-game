/**
 * What the people at the top of a company are paid. Apart from team.ts, which hires
 * and dismisses them, because the month of a company (financials.ts) pays them among
 * its costs and must not depend on how they come and go.
 */
import { abilityFor } from './abilities';
import { abilityStars, averagePersonStars } from './knowledge';
import { transfer } from './ledger';
import { WORLD } from './types';
import type { Cents, Company, ExecArea, Id, World } from './types';

export { teamPayM } from './valuation';

/** The first-level posts, in the order in which a company names them. */
export const EXEC_AREAS: readonly ExecArea[] = ['finance', 'operations', 'commercial', 'product'];

/**
 * What the post pays a month: the figure of the stage, more or less by the stars
 * everybody gives the person in the ability it asks for. Never by the truth, which pay
 * would otherwise give away; nothing for a post held by nobody.
 */
export function salaryFor(w: World, c: Company, personId: Id, post: ExecArea | 'ceo'): Cents {
  if (w.persons[personId] === undefined) return 0;
  const { execSalaryM, ceoPayM, salaryPerStar } = w.pack.params.team;
  const base = (post === 'ceo' ? ceoPayM : execSalaryM)[c.stage];
  const { low, high } = abilityStars(w, WORLD, personId, abilityFor(post));
  return Math.max(0, Math.round(base * (1 + salaryPerStar * ((low + high) / 2 - averagePersonStars(w)))));
}

/** Pays one of them, who spends part of it at once. */
function paySalary(w: World, c: Company, personId: Id, pay: Cents): void {
  transfer(w, c.id, personId, pay, 'salary');
  transfer(w, personId, WORLD, Math.round(w.pack.params.team.livingShare * pay), 'living');
}

/** Pays the CEO and the executives; `stepCompanyMonth` calls it, having counted `teamPayM` in the month's costs. */
export function payTeamMonth(w: World, c: Company): void {
  paySalary(w, c, c.ceoId, c.ceoPayM);
  for (const area of EXEC_AREAS) {
    const exec = c.execs[area];
    if (exec !== null) paySalary(w, c, exec.personId, exec.salaryM);
  }
}
