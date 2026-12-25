/** What the ability of people is worth to the company they work for: the only place where one becomes the other. */
import { focusOf } from './roles';
import type { Company, ExecArea, World } from './types';

/** Skill of somebody average, and of a company that nobody leads. */
export const AVERAGE_SKILL = 0.5;

/** Skill of whoever leads the company, as far as their attention reaches; that of somebody average if nobody does. */
export function leadSkill(w: World, c: Company): number {
  const ceo = w.persons[c.ceoId];
  return ceo === undefined ? AVERAGE_SKILL : ceo.skill * focusOf(w, c.ceoId);
}

/**
 * Skill a company gets in an area, 0..1: its executive's, as far as their attention
 * reaches, or, with the post empty, a part of the CEO's, who covers it. Here and not
 * in team.ts: the month of a company reads it, and must not depend on how people
 * come and go.
 */
export function areaSkill(w: World, c: Company, area: ExecArea): number {
  const exec = c.execs[area];
  if (exec === null) return w.pack.params.team.vacantEffect * leadSkill(w, c);
  return (w.persons[exec.personId]?.skill ?? AVERAGE_SKILL) * focusOf(w, exec.personId);
}
