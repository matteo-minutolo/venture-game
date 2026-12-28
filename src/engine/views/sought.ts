/** What the interface reads of the search for people: among those the player knows, or among all who work or look for a post, a page at a time (see sought.ts). */
import { abilityFor } from '../abilities';
import { seenOpinion, tieWith } from '../bonds';
import { placeToFound } from '../founding';
import { isHolding } from '../holdings';
import { relationOf } from '../kin';
import { abilityStars, abilityView } from '../knowledge';
import { EXEC_AREAS } from '../pay';
import { age } from '../people';
import { isTooEarly, isUnwanted, roadToLead } from '../placing';
import { answerIfComing, answerOf, isSomebody, placeIn } from '../sought';
import type { Answer, Place } from '../sought';
import { mainPostOf, personRef, traitsKnown } from '../teamViews';
import type { Id, SoughtPost, World } from '../types';
import type { SoughtAmong, SoughtPage, SoughtQuery, SoughtView } from '../viewTypes';
import { stateOf } from './common';
import { knownTo } from './life';

/** Rows given at once. */
const MOST_AT_ONCE = 100;

/** The post, and how whoever is chosen comes to it; null where the player may choose nobody. */
function soughtPlace(w: World, obs: Id, post: SoughtPost): { place: Place; road: SoughtPage['road'] } | null {
  if (post.kind === 'founding') {
    const place = placeToFound(w, obs, post.sectorId);
    return place === null ? null : { place, road: 'atOnce' };
  }
  const c = w.companies[post.companyId];
  if (c === undefined || isHolding(c)) return null;
  if (post.kind === 'cLevel') return c.ceoId === obs && EXEC_AREAS.includes(post.area) && c.execs[post.area] === null ? { place: placeIn(w, c, post.area), road: 'atOnce' } : null;
  const road = post.kind === 'ceo' ? roadToLead(w, c) : null;
  return road === null ? null : { place: placeIn(w, c, 'ceo'), road };
}

/** Everybody who works at the top of a company, or looks for such a post, ascending. */
function marketOf(w: World): Id[] {
  const ids = new Set(w.talent);
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    ids.add(c.ceoId);
    for (const area of EXEC_AREAS) if (c.execs[area] !== null) ids.add(c.execs[area].personId);
  }
  return [...ids].sort((a, b) => a - b);
}

const amongWhom = (w: World, obs: Id, among: SoughtAmong): Id[] => (among === 'known' ? knownTo(w, obs) : marketOf(w)).filter((id) => isSomebody(w, id));

/** A text as it is looked for: whatever its accents and capitals. */
const bare = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’`]/g, '\'').toLowerCase().trim();

interface Found { id: Id; answer: Answer; looks: number; opinion: number | null }

const IN_ORDER: Record<SoughtQuery['sort'], (a: Found, b: Found) => number> = {
  ability: (a, b) => b.looks - a.looks || a.answer.payM - b.answer.payM,
  pay: (a, b) => a.answer.payM - b.answer.payM || b.looks - a.looks,
  opinion: (a, b) => (b.opinion ?? 0) - (a.opinion ?? 0) || b.looks - a.looks,
};

function viewOf(w: World, obs: Id, place: Place, { id, answer, opinion }: Found): SoughtView {
  const relation = relationOf(w, obs, id);
  const { c, post } = place;
  return {
    person: personRef(w, id), age: age(w, w.persons[id]!), ability: abilityView(w, obs, id, abilityFor(post)), post: mainPostOf(w, id), ...traitsKnown(w, obs, id),
    payM: answer.payM, sharesPermille: answer.sharesPermille, opinion,
    tie: tieWith(w, id)?.tie ?? (relation !== null && relation !== 'former' ? 'relative' : null),
    answer: !answer.comes ? { comes: false, why: answer.why, unless: answer.unless } : {
      comes: true, seats: answer.seats.length,
      leaves: answer.leaves === null ? null : { kind: answer.leaves.kind, companyId: answer.leaves.companyId, companyName: w.companies[answer.leaves.companyId]!.name },
      ...(c !== null && isTooEarly(w, c, id, post) && { isEarly: true as const }), ...(isUnwanted(w, id) && { isUnwanted: true as const }),
    },
  };
}

/** Whom the player finds for a post, a page at a time; nobody where they have no say in who has it. */
export function soughtView(w: World, obs: Id, { post, among, name, sort, onlyComing, offset, limit }: SoughtQuery): SoughtPage {
  const where = stateOf(w, obs)?.gameOver === false ? soughtPlace(w, obs, post) : null;
  if (where === null) return { total: 0, coming: 0, road: 'atOnce', rows: [] };
  const { place, road } = where;
  const wanted = bare(name), ability = abilityFor(place.post);
  const found: Found[] = [];
  let coming = 0;
  for (const id of amongWhom(w, obs, among)) {
    const { firstName, lastName } = w.persons[id]!;
    if (wanted !== '' && !bare(`${firstName} ${lastName}`).includes(wanted)) continue;
    const answer = onlyComing ? answerIfComing(w, place, id) : answerOf(w, place, id);
    if (answer === null) continue;
    if (answer.comes) coming += 1;
    const { low, high } = abilityStars(w, obs, id, ability);
    found.push({ id, answer, looks: low + high, opinion: seenOpinion(w, id)?.value ?? null });
  }
  const by = IN_ORDER[sort] ?? IN_ORDER.ability;
  found.sort((a, b) => by(a, b) || a.id - b.id);
  const from = Math.max(0, Math.trunc(offset) || 0);
  return {
    total: found.length, coming, road,
    rows: found.slice(from, from + Math.min(MOST_AT_ONCE, Math.max(0, Math.trunc(limit) || 0))).map((one) => viewOf(w, obs, place, one)),
  };
}
