/** What the interface reads of the search for people: among those the player knows, or among all who work or look for a post, a page at a time (see sought.ts). */
import { abilityFor } from '../abilities';
import { agreedWith } from '../bargain';
import { everyPerson } from '../beside';
import { seenOpinion, tieWith } from '../bonds';
import { playedHouse } from '../houses';
import { houseName, houseOf } from '../houses';
import { hasRealName } from '../identities';
import { relationOf } from '../kin';
import { abilityStars, abilityView } from '../knowledge';
import { beliefOf, buyerOf, faceAnswer, facesOf, facesBlock, fitOf, isKnownFace, isVoted, faceMarket, leftFrom, moreFrom } from '../faces';
import { isHolding } from '../holdings';
import { EXEC_AREAS } from '../pay';
import { isPublic, popularityOf, popularityStars } from '../publicLife';
import { age } from '../people';
import { rolesOf } from '../roles';
import { isTooEarly, isUnwanted } from '../placing';
import { answerIfComing, answerInShort, answerOf, isSomebody, soughtPlace } from '../sought';
import type { Answer, Place } from '../sought';
import { mainPostOf, personRef, traitsKnown } from '../teamViews';
import type { Id, WhyNot, World } from '../types';
import type { SoughtAmong, SoughtPage, SoughtQuery, SoughtView } from '../viewTypes';
import { stateOf } from './common';
import { houseRefOf } from './houses';
import { knownTo } from './life';
import { beliefIn, followersOf } from './publicLife';

/** Rows given at once. */
const MOST_AT_ONCE = 100;

/** Everybody who works at the top of a company or sits on its board, or looks for such a post, ascending. */
function marketOf(w: World): Id[] {
  const ids = new Set(w.talent);
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    ids.add(c.ceoId);
    for (const area of EXEC_AREAS) if (c.execs[area] !== null) ids.add(c.execs[area].personId);
    for (const { personId } of c.board?.seats ?? []) ids.add(personId);
  }
  return [...ids].sort((a, b) => a - b);
}

const amongWhom = (w: World, obs: Id, among: SoughtAmong): Id[] => (among === 'known' ? knownTo(w, obs) : marketOf(w)).filter((id) => isSomebody(w, id));

/** A text as it is looked for: whatever its accents and capitals. */
const bare = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’`]/g, '\'').toLowerCase().trim();

/** What somebody is found by: their name, and those of the companies where they have a post. */
function wordsOf(w: World, id: Id): string {
  const { firstName, lastName } = w.persons[id]!;
  return bare([firstName, lastName, ...rolesOf(w, id).map(({ companyId }) => w.companies[companyId]?.name ?? '')].join(' '));
}

/** Of who is found by the name of a company: its head first, then its executives, then its board; whoever is called so themself is first too. */
function rankOf(w: World, id: Id, wanted: readonly string[]): number {
  const { firstName, lastName } = w.persons[id]!, own = bare(`${firstName} ${lastName}`), rest = wanted.filter((word) => !own.includes(word));
  if (rest.length === 0) return 0;
  const ranks = rolesOf(w, id).flatMap(({ kind, companyId }) => {
    const name = bare(w.companies[companyId]?.name ?? '');
    return rest.every((word) => name.includes(word)) ? [kind === 'ceo' ? 0 : kind === 'cLevel' ? 1 : 2] : [];
  });
  return Math.min(3, ...ranks);
}

/** What they think of the player, as far as it may be said: of who has a real name and would not come nothing is, not even by the place they are put in (R304). */
const opinionToSay = (w: World, id: Id, comes: boolean): number | null => (!comes && hasRealName(w, id) ? null : seenOpinion(w, id)?.value ?? null);

interface Found { rank: number; id: Id; answer: Answer; looks: number; opinion: number | null }

const IN_ORDER: Record<SoughtQuery['sort'], (a: Found, b: Found) => number> = {
  ability: (a, b) => b.looks - a.looks || a.answer.payM - b.answer.payM,
  pay: (a, b) => a.answer.payM - b.answer.payM || b.looks - a.looks,
  opinion: (a, b) => (b.opinion ?? 0) - (a.opinion ?? 0) || b.looks - a.looks,
};

/** Who they are, whatever they are sought for. */
function whoIs(w: World, obs: Id, id: Id, post: Place['post']): Pick<SoughtView, 'person' | 'age' | 'ability' | 'post' | 'traits' | 'house' | 'tie'> {
  const relation = relationOf(w, obs, id), ref = houseRefOf(w, id), house = ref === null || ref.familyId === playedHouse(w) ? null : { familyId: ref.familyId, name: ref.name };
  return {
    person: personRef(w, id), age: age(w, w.persons[id]!), ability: abilityView(w, obs, id, abilityFor(post)), post: mainPostOf(w, id), ...traitsKnown(w, obs, id), ...(house !== null && { house }),
    tie: tieWith(w, id)?.tie ?? (relation !== null && relation !== 'former' ? 'relative' : null),
  };
}

/** What stands between somebody and the player, or is in their mind. */
const OF_THE_MIND: readonly WhyNot[] = ['dislikes', 'rival', 'feud'];
type No = Extract<SoughtView['answer'], { comes: false }>;
/** Of who has a real name, no more than that they are not there to be had now; nor that friendship between the two would be rare (R304). */
function refusalOf(w: World, id: Id, { why, unless: { isRare, ...unless }, house }: No): No {
  if (!hasRealName(w, id)) return { comes: false, why, unless: { ...unless, ...(isRare === true && { isRare }) }, ...(house !== undefined && { house }) };
  return OF_THE_MIND.includes(why) ? { comes: false, why: 'unavailable', unless: {} } : { comes: false, why, unless };
}
/** And what they are to the player, beside a refusal: the same. */
const untold = (w: World, id: Id): Partial<Pick<SoughtView, 'tie'>> => (hasRealName(w, id) && tieWith(w, id)?.tie === 'rival' ? { tie: null } : {});

function viewOf(w: World, obs: Id, place: Place, { id, answer, opinion }: Found): SoughtView {
  const { c, post } = place, familyId = houseOf(w, id);
  return {
    ...whoIs(w, obs, id, post), payM: answer.payM, sharesPermille: answer.sharesPermille, opinion,
    ...(agreedWith(w, place.asked, id) !== null && { isAgreed: true as const }),
    ...(answer.comes && answer.payM === 0 && answer.sharesPermille === 0 && { asksNothing: true as const }),
    ...(!answer.comes && untold(w, id)),
    answer: !answer.comes ? refusalOf(w, id, { comes: false, why: answer.why, unless: answer.unless, ...(answer.why === 'feud' && familyId !== null && { house: { familyId, name: houseName(w, familyId) } }) }) : {
      comes: true, seats: answer.seats.length,
      leaves: answer.leaves === null ? null : { kind: answer.leaves.kind, companyId: answer.leaves.companyId, companyName: w.companies[answer.leaves.companyId]!.name },
      ...(c !== null && isTooEarly(w, c, id, post) && { isEarly: true as const }), ...(isUnwanted(w, id) && { isUnwanted: true as const }),
    },
  };
}

/**
 * Whom the player finds to be in the advertising of a company they lead: among those the player knows, or all who are known by everybody; those who would bring most first. Of who has a real name too, and of them nothing but what they
 * are known for already. Nobody for a company that may have no more.
 */
function facesSought(w: World, obs: Id, companyId: Id, { among, name, sort, onlyComing, offset, limit }: SoughtQuery): SoughtPage {
  const c = w.companies[companyId], none: SoughtPage = { total: 0, coming: 0, road: 'atOnce', rows: [] };
  if (c === undefined || stateOf(w, obs)?.gameOver !== false || c.ceoId !== obs || isHolding(c) || !isPublic(w) || facesBlock(w, c) !== null) return none;
  const market = faceMarket(w), forIt = buyerOf(w, c), wanted = bare(name).split(/\s+/).filter(Boolean);
  const isHere = (id: Id) => facesOf(c).some(({ personId }) => personId === id);
  const all = (among === 'known' ? knownTo(w, obs) : everyPerson(w).flatMap(({ id, repPublic }) => (repPublic > 0 ? [id] : []))).filter((id) => isKnownFace(w, id));
  const found = all.flatMap((id) => {
    if (wanted.length > 0) { const words = wordsOf(w, id); if (!wanted.every((word) => words.includes(word))) return []; }
    const answer = faceAnswer(w, c, id, market, isHere(id) ? undefined : forIt);
    return onlyComing && answer.why !== null ? [] : [{ id, answer, rank: wanted.length === 0 ? 0 : rankOf(w, id, wanted), more: moreFrom(w, c, id, market.lent.get(id) ?? [], isHere(id) ? undefined : forIt), opinion: opinionToSay(w, id, answer.why === null) }];
  });
  const by: Record<SoughtQuery['sort'], (a: (typeof found)[number], b: (typeof found)[number]) => number> = {
    ability: (a, b) => b.more.high - a.more.high || a.answer.payM - b.answer.payM, pay: (a, b) => a.answer.payM - b.answer.payM || b.more.high - a.more.high,
    opinion: (a, b) => (b.opinion ?? 0) - (a.opinion ?? 0) || b.more.high - a.more.high,
  };
  found.sort((a, b) => a.rank - b.rank || (by[sort] ?? by.ability)(a, b) || a.id - b.id);
  const from = Math.max(0, Math.trunc(offset) || 0), rows = found.slice(from, from + Math.min(MOST_AT_ONCE, Math.max(0, Math.trunc(limit) || 0)));
  return {
    ...none, total: found.length, coming: found.filter(({ answer }) => answer.why === null).length,
    rows: rows.map(({ id, answer: { payM, why, isAgreed }, more, opinion }) => ({
      ...whoIs(w, obs, id, 'ceo'), payM, sharesPermille: 0, opinion, ...(isAgreed && { isAgreed: true as const }), ...(payM === 0 && why === null && { asksNothing: true as const }), ...(isVoted(w, c, id) && { isVoted: true as const }),
      ...(why !== null && untold(w, id)),
      answer: why === null ? { comes: true, leaves: null, seats: 0 }
        : refusalOf(w, id, { comes: false, why, unless: {}, ...(why === 'feud' && houseOf(w, id) !== null && { house: { familyId: houseOf(w, id)!, name: houseName(w, houseOf(w, id)!) } }) }),
      face: { popularity: popularityStars(popularityOf(w, id)), followers: followersOf(w, id), belief: beliefIn(beliefOf(w, id, c)), fit: fitOf(w, id, c.sectorId), more, left: leftFrom(w, c, more) },
    })),
  };
}

/** Whom the player finds for a post, a page at a time; nobody where they have no say in who has it. */
export function soughtView(w: World, obs: Id, { post, among, name, sort, onlyComing, offset, limit }: SoughtQuery): SoughtPage {
  if (post.kind === 'face') return facesSought(w, obs, post.companyId, { post, among, name, sort, onlyComing, offset, limit });
  const where = stateOf(w, obs)?.gameOver === false ? soughtPlace(w, post) : null;
  if (where === null) return { total: 0, coming: 0, road: 'atOnce', rows: [] };
  const { place, road } = where;
  const wanted = bare(name).split(/\s+/).filter(Boolean), ability = abilityFor(place.post);
  const found: Found[] = [];
  let coming = 0;
  for (const id of amongWhom(w, obs, among)) {
    if (wanted.length > 0) {
      const words = wordsOf(w, id);
      if (!wanted.every((word) => words.includes(word))) continue;
    }
    const answer = onlyComing ? answerIfComing(w, place, id) : answerInShort(w, place, id);
    if (answer === null) continue;
    if (answer.comes) coming += 1;
    const { low, high } = abilityStars(w, obs, id, ability);
    found.push({ rank: wanted.length === 0 ? 0 : rankOf(w, id, wanted), id, answer, looks: low + high, opinion: opinionToSay(w, id, answer.comes) });
  }
  const by = IN_ORDER[sort] ?? IN_ORDER.ability;
  found.sort((a, b) => a.rank - b.rank || by(a, b) || a.id - b.id);
  const from = Math.max(0, Math.trunc(offset) || 0);
  return {
    total: found.length, coming, road,
    rows: found.slice(from, from + Math.min(MOST_AT_ONCE, Math.max(0, Math.trunc(limit) || 0))).map((one) => viewOf(w, obs, place, one.answer.comes ? one : { ...one, answer: answerOf(w, place, one.id) })),
  };
}
