/**
 * Who of a great family of the world comes to lead its companies. Whoever decides for one alone chooses among their own children, and themself, before anybody else is looked for: when it needs somebody, and those
 * who do not wait for them to be ready, also by stepping aside. By the road there is for anybody (`appointCeo`), with the same pay and limits; and what comes of it for the company is only what the abilities of
 * who leads it make of it, as of anybody's.
 */
import { abilityFor } from './abilities';
import { blocOf, companiesDecidedBy } from './blocs';
import { controllerOf } from './board';
import { yearsBetween } from './calendar';
import { isHolding } from './holdings';
import { livesByThemself } from './houseLives';
import { houseOf, isEstablished } from './houses';
import { kinOf } from './kin';
import { HOUSE_DRAW } from './kinIds';
import { abilityStars, averagePersonStars } from './knowledge';
import { hash01 } from './rng';
import { appointCeo, candidatesFor, inCrisis, wouldLead } from './team';
import { characterPull } from './traits';
import type { Company, Id, World } from './types';
import { companyOf } from './util';

/** Among the draws of somebody, that of whether they do not wait for a child to be ready; `houses.ts` has 20. */
const HASTY = 21;
/** From this age a child may lead a company of theirs; and from this one who leads it steps aside for a child without waiting. */
const LEADS_FROM = 25, ASIDE_FROM = 55;

/** Whether they put a child of theirs at the head too early: so many (`HouseParams.ways.early`), twice as many of the impatient and half of the patient. The same all their life. */
export const isHasty = (w: World, personId: Id): boolean =>
  hash01(w.seed, personId, HOUSE_DRAW, HASTY) < w.pack.params.houses.ways.early * 2 ** -characterPull(w, personId, 'patience');

const ageOf = (w: World, id: Id): number => yearsBetween(w.persons[id]!.birthDay, w.day);
const looksTo = (w: World, eyes: Id, id: Id): number => {
  const { low, high } = abilityStars(w, eyes, id, abilityFor('ceo'));
  return (low + high) / 2;
};

/** Whoever of those would come to lead it and never has, who looks best to who decides; the eldest among equals. Unless these are hasty, only who is less than a star below whoever else would come (`placing.tooHighBy`). */
function bestOf(w: World, c: Company, deciderId: Id, ids: readonly Id[]): Id | null {
  const could = ids.filter((id) => livesByThemself(w, id) && ageOf(w, id) >= LEADS_FROM && wouldLead(w, c, id)
    && !(w.careers[id] ?? []).some(({ companyId, kind }) => companyId === c.id && kind === 'ceo'))
    .map((id) => ({ id, looks: looksTo(w, deciderId, id) }))
    .sort((a, b) => b.looks - a.looks || w.persons[a.id]!.birthDay - w.persons[b.id]!.birthDay || a.id - b.id);
  const [best] = could;
  if (best === undefined || isHasty(w, deciderId)) return best?.id ?? null;
  const other = candidatesFor(w, c, 'ceo', deciderId).find((id) => !ids.includes(id));
  return (other === undefined ? averagePersonStars(w) : looksTo(w, deciderId, other)) - best.looks <= w.pack.params.placing.tooHighBy ? best.id : null;
}

/** Of the family that decides alone for that established company, who comes to lead it now that it needs somebody; null if it is of no great family of the world, or if nobody is fit. */
export function familyLeader(w: World, c: Company): Id | null {
  if (w.pack.params.houses.reach !== 'world' || isHolding(c) || !isEstablished(c)) return null;
  const deciderId = controllerOf(blocOf(w, c), c.sharesOutstanding);
  if (deciderId === null || w.persons[deciderId] === undefined || !livesByThemself(w, deciderId)) return null;
  const familyId = houseOf(w, deciderId);
  if (familyId === null || familyId === w.dynasty?.familyId) return null;
  return bestOf(w, c, deciderId, [...kinOf(w, deciderId).children, deciderId]);
}

/** Once a year: who decides for the family and leads a company of theirs hands it to a child, if they are of those who do not wait; one at a time, and not while it is in trouble. */
export function stepAside(w: World, headId: Id): void {
  if (!livesByThemself(w, headId) || ageOf(w, headId) < ASIDE_FROM || !isHasty(w, headId)) return;
  for (const id of companiesDecidedBy(w, headId)) {
    const c = companyOf(w, id);
    if (c.ceoId !== headId || isHolding(c) || !isEstablished(c) || inCrisis(w, c)) continue;
    const childId = bestOf(w, c, headId, kinOf(w, headId).children);
    if (childId === null) continue;
    appointCeo(w, c, childId, 'resigned');
    return;
  }
}
