/** What the ability of people, and their character, are worth to the company they work for: the only place where one becomes the other. */
import { abilityOf } from './abilities';
import { attentionOf, focusOf } from './roles';
import { leverOf, movesAbility } from './traits';
import type { Ability, Company, ExecArea, Id, World } from './types';

/**
 * How much of what somebody can do reaches their posts. For the player it is what they are told (`focusOf`). Others may stand many posts
 * better or worse than their page says, for that is by character.
 */
function reachOf(w: World, personId: Id): number {
  if (personId === w.playerId) return focusOf(w, personId);
  const { team: { attentionLimit }, traits: { levers } } = w.pack.params;
  const points = attentionOf(w, personId);
  // Whoever could stand their posts even with the worst of characters needs not be asked for theirs: nearly everybody.
  if (points * (1 + levers.attention) <= attentionLimit) return 1;
  return Math.min(1, attentionLimit / (points * (1 + leverOf(w, personId, 'attention', null))));
}

/** What somebody can do in their post, as far as their attention reaches; as much as somebody average for nobody. */
const atWork = (w: World, personId: Id, ability: Ability) => abilityOf(w, personId, ability).now * reachOf(w, personId);

/** How well the company is led, 0..1. */
export function leadSkill(w: World, c: Company): number {
  return atWork(w, c.ceoId, 'lead');
}

/** What the character of who leads a company adds to how well it is led, for its growth alone: nothing once it is established. */
export function growthPush(w: World, c: Company): number {
  return c.stage === 'mature' || c.stage === 'decline' ? 0 : leverOf(w, c.ceoId, 'youngGrowth', c.id);
}

/** What the character of who leads it, or else of who looks after the product, adds to how well that is done. */
export function productPush(w: World, c: Company): number {
  const exec = c.execs.product;
  return leverOf(w, c.ceoId, 'product', c.id) || (exec === null ? 0 : leverOf(w, exec.personId, 'product', c.id));
}

/**
 * What a company gets in an area, 0..1: the ability of its executive in that area, or,
 * with the post empty, a part of that of the CEO, who covers it. Here and not
 * in team.ts: the month of a company reads it, and must not depend on how people
 * come and go. Who knows how to delegate gets more out of an executive and less where there is none; who does not, the other way
 * round, unless the same trait already tells on what they can do there themself.
 */
export function areaSkill(w: World, c: Company, area: ExecArea): number {
  const exec = c.execs[area];
  const team = leverOf(w, c.ceoId, 'team', c.id);
  if (exec !== null) return atWork(w, exec.personId, area) + team;
  const covered = w.pack.params.team.vacantEffect * atWork(w, c.ceoId, area);
  return team === 0 || movesAbility(w, c.ceoId, 'team', area) ? covered : covered - team;
}
