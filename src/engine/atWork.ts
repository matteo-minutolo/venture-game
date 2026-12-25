/** What the ability of people is worth to the company they work for: the only place where one becomes the other. */
import { abilityOf } from './abilities';
import { focusOf } from './roles';
import type { Ability, Company, ExecArea, Id, World } from './types';

/** What somebody can do in their post, as far as their attention reaches; as much as somebody average for nobody. */
const atWork = (w: World, personId: Id, ability: Ability) => abilityOf(w, personId, ability).now * focusOf(w, personId);

/** How well the company is led, 0..1. */
export function leadSkill(w: World, c: Company): number {
  return atWork(w, c.ceoId, 'lead');
}

/**
 * What a company gets in an area, 0..1: the ability of its executive in that area, or,
 * with the post empty, a part of that of the CEO, who covers it. Here and not
 * in team.ts: the month of a company reads it, and must not depend on how people
 * come and go.
 */
export function areaSkill(w: World, c: Company, area: ExecArea): number {
  const exec = c.execs[area];
  return exec === null ? w.pack.params.team.vacantEffect * atWork(w, c.ceoId, area) : atWork(w, exec.personId, area);
}
