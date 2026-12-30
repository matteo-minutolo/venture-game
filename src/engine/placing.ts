/**
 * A grown relative at work where the player decides: which posts, on what terms, and what it does to them and to the company to be there too early. By the roads there are for
 * anybody: who leads a company names its executives, more than half of the shares, or a seat, names who leads it; for the same pay, and with the same limits. The company pays
 * the price of who is not good enough by its own rules (atWork.ts); here is only what they learn from it, and what those who were passed over think.
 */
import { personOf } from './beside';
import { decidedBy } from './blocs';
import { abilityFor } from './abilities';
import { note } from './bonds';
import { addMonths } from './calendar';
import { isHoldingId } from './holdingIds';
import { workingOf } from './holdings';
import { setExtra } from './columns';
import { handOver } from './jobs';
import { isMinor, kinOf, relationOf } from './kin';
import { abilityStars, averagePersonStars } from './knowledge';
import { powerBlock } from './mandate';
import { EXEC_AREAS, salaryFor } from './pay';
import { openProposal, proposalBlock, successorBlock } from './proposals';
import { agreedWith, areTalksShut, signTalks } from './bargain';
import { proposeSought } from './sought';
import { canTake, rolesOf, seatOf } from './roles';
import { wishOf } from './schooling';
import { candidatesFor, hireExec, isOpenToPosts, withinReach, wouldJoin, wouldLead } from './team';
import type { CommandResult, Company, ErrorCode, ExecArea, FamilyBlock, Id, PlacingCommand, PostRef, SoughtPost, World } from './types';
import type { PlaceOffer } from './viewTypes';

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** Posts given at once: the player is at the head of a few companies at most, and may have more than half of many. */
const MOST_OFFERS = 60;

const hasMajority = (w: World, c: Company): boolean => 2 * decidedBy(w, c, w.playerId!) > c.sharesOutstanding;
/** Whether who works at the top of the company is the player's doing, or partly so. */
const hasSay = (w: World, c: Company): boolean => c.ceoId === w.playerId || hasMajority(w, c) || seatOf(c, w.playerId!) !== null;

/** Why the player may put them to work nowhere, wherever it is; null if they may. */
export function placingBlock(w: World, personId: Id): FamilyBlock | null {
  const person = w.persons[personId];
  const relation = w.playerId === null || person?.deathDay !== null || personId === w.playerId ? null : relationOf(w, w.playerId, personId);
  if (relation === null || relation === 'former') return 'notYours';
  if (isMinor(w, personId)) return 'underAge';
  return person?.upbringing === undefined ? null : 'stillStudies';
}

// ---- Too high, too early

const middleOf = (w: World, personId: Id, post: ExecArea | 'ceo'): number => {
  const { low, high } = abilityStars(w, w.playerId!, personId, abilityFor(post));
  return (low + high) / 2;
};

/**
 * Whether the post is too high for that relative of the player's: by more than a star they are below the best of who would come to it this month, or, if nobody would, below
 * most people. As far as the player can see, so that what comes of it tells nothing that is hidden. Never of who is no relative, nor where it is not the player's doing.
 */
export function isTooEarly(w: World, c: Company, personId: Id, post: ExecArea | 'ceo'): boolean {
  if (w.playerId === null || personId === w.playerId || personOf(w, personId)?.kin === undefined || !hasSay(w, c) || placingBlock(w, personId) !== null) return false;
  const best = candidatesFor(w, c, post, w.playerId).find((id) => id !== personId);
  const found = best === undefined ? averagePersonStars(w) : middleOf(w, best, post);
  return found - middleOf(w, personId, post) > w.pack.params.placing.tooHighBy;
}

/**
 * They have come to a post that is too high for them: for some years they learn faster there, and whoever works at the top of the company knows who had been passed over. Those
 * years come once in a life: who is sent away and put back, or put somewhere else, has what is left of them.
 */
export function putEarly(w: World, c: Company, personId: Id): void {
  const person = w.persons[personId]!;
  setExtra(person, 'placed', { companyId: c.id, until: person.placed?.until ?? addMonths(w.day, 12 * w.pack.params.placing.years) });
  for (const area of EXEC_AREAS) {
    const id = c.execs[area]?.personId;
    if (id !== undefined && id !== personId && id !== w.playerId && relationOf(w, w.playerId!, id) === null) note(w, id, w.playerId!, 'passedOver', c.id);
  }
}

/** Whether they are still in the years in which that post of theirs is too high for them. */
export function isStillEarly(w: World, personId: Id, companyId: Id): boolean {
  const placed = personOf(w, personId)?.placed;
  return placed !== undefined && placed.companyId === companyId && w.day < placed.until;
}

/** How many times as easily that executive leaves the company: more while a relative of the player's is in a post there that is too high for them, but for the relatives themselves. */
export function unrestIn(w: World, c: Company, personId: Id): number {
  if (w.playerId === null || personId === c.ceoId) return 1;
  const isEarly = isStillEarly(w, c.ceoId, c.id) || EXEC_AREAS.some((area) => c.execs[area] !== null && isStillEarly(w, c.execs[area].personId, c.id));
  return isEarly && relationOf(w, w.playerId, personId) === null ? w.pack.params.placing.leave : 1;
}

/** How many times as fast somebody learns from the post they have: more, for a while, for who was put too high too early (`Person.placed`). Read by `creditFrom` (roles.ts). */
export function placedLesson(w: World, personId: Id): number {
  const placed = personOf(w, personId)?.placed;
  const isThere = placed !== undefined && isStillEarly(w, personId, placed.companyId) && (w.roles[personId] ?? []).some(({ companyId }) => companyId === placed.companyId);
  return isThere ? w.pack.params.placing.lesson : 1;
}

// ---- Where

/** Whether that is a child of the player's who wants to do something else in life. */
export const isUnwanted = (w: World, personId: Id): boolean => kinOf(w, w.playerId!).children.includes(personId) && !wishOf(w, personId).inBusiness;

/** Whether they have nothing against the post but that the company is not good enough for them: as for anybody else, and the player is told why (R197). */
const isTooGood = (w: World, c: Company, personId: Id, area: ExecArea | null): boolean =>
  isOpenToPosts(w, personId) && canTake(w, personId, area === null ? 'ceo' : 'cLevel', c.id) && !wouldJoin(w, c, area ?? 'ceo', personId, withinReach(w, c));

/**
 * How the player may have somebody lead the company, whoever they are: where there is a board it is the board that decides, at its next meeting, also if it is the player who leaves (R197);
 * where there is none, and they have more than half, there is nobody to ask, and who leaves the lead hands it over at once; or not at all.
 */
export function roadToLead(w: World, c: Company): 'atOnce' | 'vote' | null {
  const me = w.playerId!;
  if (c.ceoId === me && c.board === null) return hasMajority(w, c) ? 'atOnce' : null;
  if (seatOf(c, me) !== null ? successorBlock(w, c.id, me) === null : hasMajority(w, c) && proposalBlock(w, c.id, me, 'replaceCeo') === null) return 'vote';
  return null;
}

/** A post as the player asks for somebody for it. */
const askedPost = ({ companyId, area }: PostRef): SoughtPost => (area === null ? { kind: 'ceo', companyId } : { kind: 'cLevel', companyId, area });

/** The posts the player may name that relative for, and on what terms: the company as they came to have it, its head first and then its executives. And those they are too good for. */
export function lookForPlaces(w: World, personId: Id): { offers: PlaceOffer[]; tooGoodFor: PostRef[] } {
  if (placingBlock(w, personId) !== null) return { offers: [], tooGoodFor: [] };
  const me = w.playerId!;
  const ids = [...new Set([...rolesOf(w, me).map(({ companyId }) => companyId), ...workingOf(w, me)])].filter((id) => !isHoldingId(id)).sort((a, b) => a - b);
  const unwanted = isUnwanted(w, personId);
  const offers: PlaceOffer[] = [];
  const tooGoodFor: PostRef[] = [];
  for (const id of ids) {
    const c = w.companies[id];
    if (c === undefined || offers.length >= MOST_OFFERS) continue;
    const offer = (area: ExecArea | null, isVoted: boolean) => {
      const post: PostRef = { companyId: id, kind: area === null ? 'ceo' : 'cLevel', area }, asked = askedPost(post);
      if (areTalksShut(w, asked, personId)) return;
      offers.push({ post, payM: agreedWith(w, asked, personId)?.payM ?? salaryFor(w, c, personId, area ?? 'ceo'), isEarly: isTooEarly(w, c, personId, area ?? 'ceo'), isVoted, ...(unwanted && { isUnwanted: true as const }) });
    };
    const road = c.ceoId === personId ? null : roadToLead(w, c);
    if (road !== null && wouldLead(w, c, personId)) offer(null, road === 'vote');
    else if (road !== null && isTooGood(w, c, personId, null)) tooGoodFor.push({ companyId: id, kind: 'ceo', area: null });
    if (c.ceoId !== me) continue;
    const reach = withinReach(w, c);
    for (const area of EXEC_AREAS) {
      if (c.execs[area] !== null || powerBlock(w, me, id, 'hire', area) !== null) continue;
      if (wouldJoin(w, c, area, personId, reach)) offer(area, false);
      else if (isTooGood(w, c, personId, area)) tooGoodFor.push({ companyId: id, kind: 'cLevel', area });
    }
  }
  return { offers, tooGoodFor };
}
export const placesFor = (w: World, personId: Id): PlaceOffer[] => lookForPlaces(w, personId).offers;

export function carryOutPlacing(w: World, playerId: Id, { personId, post, payM }: PlacingCommand): CommandResult {
  const block = placingBlock(w, personId);
  if (block !== null) return refuse(block);
  const c = w.companies[post?.companyId];
  if (c === undefined) return refuse('notFound');
  const { offers, tooGoodFor } = lookForPlaces(w, personId);
  const offer = offers.find((one) => one.post.companyId === c.id && one.post.kind === post.kind && one.post.area === post.area);
  if (offer === undefined) return refuse(tooGoodFor.some((one) => one.companyId === c.id && one.kind === post.kind && one.area === post.area) ? 'tooGood' : 'notAllowed');
  if (payM !== offer.payM) return refuse('termsChanged');
  const agreed = agreedWith(w, askedPost(post), personId);
  if (post.area !== null) {
    const exec = hireExec(w, c, post.area, personId);
    exec.chosen = true;
    if (agreed !== null) exec.salaryM = agreed.payM;
    signTalks(w, askedPost(post), personId, null);
  } else if (agreed !== null) return proposeSought(w, playerId, c.id, personId, agreed.payM, agreed.sharesPermille);
  else if (offer.isVoted) openProposal(w, c.id, playerId, 'replaceCeo', { successorId: personId });
  else handOver(w, playerId, c, personId);
  if (offer.isUnwanted === true) note(w, personId, playerId, 'wishDenied');
  return OK;
}
