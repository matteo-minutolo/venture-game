/** What the interface reads about the life of the player: what waits for a choice, what others think of them and why, whom they know, what they have lent. */
import { familyFriendsOf, seenOpinion, tieWith } from '../bonds';
import { addMonths, isoFromDay, ymd } from '../calendar';
import { companiesOf, holdersOf } from '../captable';
import { besidePlayer } from '../discovery';
import { friendshipSeen, gesturesFor } from '../gestures';
import { hasRealName } from '../identities';
import type { LifeEffect } from '../lifeCatalogue';
import { relationOf } from '../kin';
import { balance } from '../ledger';
import { lifeDefOf, lifeGoesOn, lifeRisk, moneyOf, openLifeCards, openOptions } from '../lifeEvents';
import { age, personName } from '../people';
import { weightOfFact } from '../talk';
import { mainPostOf, personRef, reasonsToTell } from '../teamViews';
import type { DayMoment, Id, LifeCard, Moment, PublicFact, World } from '../types';
import type { BusyView, LifeCardView, LifeOptionView, LifeStake, LoanView, MomentView, OpinionView, PeopleGroup, PeopleSort, PeopleView, PersonView, SaidView } from '../viewTypes';
import { byItalian, stateOf } from './common';
import { lifePerson } from './news';
import { faceOfferView } from './publicLife';

const isPlaying = (w: World, obs: Id): boolean => stateOf(w, obs) !== null && lifeGoesOn(w);
const nameOf = (w: World, companyId: Id | null): string | null =>
  (companyId === null ? null : w.companies[companyId]?.name ?? w.tombstones[companyId]?.name ?? null);

/** The life cards that wait for a choice of the player's; none for any other observer. */
export const lifeAwaiting = (w: World, obs: Id): LifeCard[] => (stateOf(w, obs)?.gameOver ?? true ? [] : openLifeCards(w));

/** What that option does whichever way it ends, of what the player should know before, and a rivalry even where it may not come: of money lent, what it does today. */
function stakesOf(w: World, card: LifeCard, option: number): LifeStake[] {
  const { always, good, bad, base } = lifeDefOf(w, card)!.options[option]!;
  const isLoan = always.some(({ k }) => k === 'loan');
  const ends: (readonly LifeEffect[])[] = isLoan ? [always] : [[...always, ...good], ...(base < 1 ? [[...always, ...bad]] : [])];
  const surely = (holds: (effects: readonly LifeEffect[]) => boolean) => ends.every(holds);
  const makesRival = (effects: readonly LifeEffect[]) => effects.some((one) => one.k === 'tie' && one.tie === 'rival');
  const sum = (effects: readonly LifeEffect[], k: 'opinion' | 'warmth' | 'fame') => effects.reduce((total, e) => (e.k === k ? total + e.delta : total), 0);
  const tie = card.personId === null ? undefined : tieWith(w, card.personId)?.tie;
  const all: [LifeStake, boolean][] = [
    ['esteem', card.personId !== null && surely((e) => sum(e, 'opinion') + sum(e, 'warmth') < 0)],
    ['ends', tie !== undefined && tie !== 'rival' && surely((e) => e.some((one) => one.k === 'tie' && one.tie === null))],
    ['rival', tie !== 'rival' && surely(makesRival)],
    // Only likely, but it lasts for years: who may come to it is told, as of what is certain.
    ['mayRival', tie !== 'rival' && !surely(makesRival) && ends.some(makesRival)],
    // Of two families nothing is ever certain, and it lasts for years: it is told whichever way it may go.
    ...([['mayFeud', 'feud'], ['mayAlly', 'alliance'], ['mayPeace', null]] as const).map(([stake, to]): [LifeStake, boolean] => [stake, ends.some((end) => end.some((one) => one.k === 'house' && one.tie === to))]),
    // It may fall because one keeps quiet: then nobody talks of it.
    ['fame', surely((e) => sum(e, 'fame') < 0)],
    ['talk', surely((e) => sum(e, 'fame') !== 0) && !surely((e) => sum(e, 'fame') < 0)],
    ['trait', surely((e) => e.some(({ k }) => k === 'trait'))],
  ];
  return all.flatMap(([stake, isSure]) => (isSure ? [stake] : []));
}

function optionView(w: World, card: LifeCard, option: number): LifeOptionView {
  const { trait = null, always } = lifeDefOf(w, card)!.options[option]!;
  const money = moneyOf(w, card, option);
  const busy = always.find((effect) => effect.k === 'attention');
  return {
    option, trait, risk: lifeRisk(w, card, option), money,
    attention: busy === undefined ? null : { points: busy.points, months: busy.months }, stakes: stakesOf(w, card, option),
    block: money !== null && money.amount > balance(w, w.playerId!) ? 'insufficientCash' : null,
  };
}

/** What of the family of the player they are, which says more than a friendship; null for nobody of it. */
function kinTieOf(w: World, me: Id, id: Id, relation = relationOf(w, me, id)): LifeCardView['tie'] {
  if (w.player!.courtship?.withId === id) return 'courted';
  return relation === null || relation === 'former' ? null : relation === 'parent' || relation === 'child' || relation === 'spouse' ? relation : 'relative';
}

/** From how much of 1 it takes something, or a great deal, of who it is about. */
const SOME = 0.15, MUCH = 0.45;
function saidView(w: World, fact: PublicFact): SaidView {
  const weight = weightOfFact(w, fact);
  return {
    kind: fact.kind, name: fact.name, ...(fact.company !== undefined && { companyName: fact.company }), dateIso: isoFromDay(fact.day), weight: weight >= MUCH ? 'much' : weight >= SOME ? 'some' : 'little',
    ...(fact.isBeyond === true && { isBeyond: true as const }),
  };
}

export function lifeCardViews(w: World, obs: Id): LifeCardView[] {
  return lifeAwaiting(w, obs).map((card) => ({
    id: card.id, defId: card.defId, theme: lifeDefOf(w, card)!.theme, prudent: lifeDefOf(w, card)!.prudent,
    person: card.personId === null ? null : lifePerson(w, card.personId),
    tie: card.personId === null ? null : kinTieOf(w, obs, card.personId) ?? tieWith(w, card.personId)?.tie ?? null,
    relation: card.personId === null ? null : relationOf(w, obs, card.personId),
    company: card.companyId === null ? null : { id: card.companyId, name: nameOf(w, card.companyId) ?? '' },
    ...(card.feeM !== undefined && card.companyId !== null && w.companies[card.companyId] !== undefined && { offer: faceOfferView(w, w.companies[card.companyId]!, card.feeM, card.deadlineDay) }),
    ...(card.fact !== undefined && { fact: saidView(w, card.fact) }),
    openedIso: isoFromDay(card.openedDay), deadlineIso: isoFromDay(card.deadlineDay), daysLeft: Math.max(0, card.deadlineDay - w.day),
    options: openOptions(w, card).map((option) => optionView(w, card, option)),
  }));
}

/** The money the player has lent, to that person alone if one is given; to nobody else is it told. */
export function loanViews(w: World, obs: Id, personId?: Id): LoanView[] {
  return Object.values(stateOf(w, obs)?.lifeLoans ?? {})
    .filter((loan) => personId === undefined || loan.personId === personId)
    .sort((a, b) => a.endDay - b.endDay || a.id - b.id)
    .map(({ defId, option, personId: who, companyId, sum, openedDay, endDay }) => ({
      defId, option, person: who === null ? null : lifePerson(w, who), companyName: nameOf(w, companyId), sum, sinceIso: isoFromDay(openedDay), endIso: isoFromDay(endDay),
    }));
}

/** What the player and that person have lived together, the oldest first; to nobody else is it told. */
export const momentViews = (w: World, obs: Id, personId: Id): MomentView[] => (stateOf(w, obs)?.moments?.[personId] ?? []).map((moment) => momentView(w, moment));

export function momentView(w: World, moment: Moment): MomentView {
  const [day, , , isGood, isMine] = moment;
  const all = { year: ymd(day).y, dateIso: isoFromDay(day), result: isGood === 1 ? 'good' : 'bad', mine: isMine === 1 } as const;
  if (typeof moment[2] === 'number') return { ...all, cardId: moment[1], option: moment[2], companyName: nameOf(w, moment[6]) };
  const [, kind, detail, , , , otherId] = moment as DayMoment;
  const isJob = kind === 'firstJob';
  return { ...all, day: kind, detail, other: isJob || otherId === null ? null : lifePerson(w, otherId), companyName: isJob ? nameOf(w, otherId) : null };
}

export const busyViews = (w: World, obs: Id): BusyView[] => (stateOf(w, obs)?.lifeBusy ?? [])
  .map(({ points, until, defId, personId }) => ({ points, untilIso: isoFromDay(until), defId, person: personId === null ? null : lifePerson(w, personId) }));

/** What that person thinks of the player who is looking, as far as they may know (R178); null for who has never had to do with them. */
export function opinionView(w: World, obs: Id, personId: Id): OpinionView | null {
  const opinion = isPlaying(w, obs) ? seenOpinion(w, personId) : null;
  if (opinion === null) return null;
  const tie = tieWith(w, personId);
  return {
    value: opinion.value,
    tie: tie === null ? null : { tie: tie.tie, sinceIso: isoFromDay(tie.since), teaches: tie.teaches ?? null },
    reasons: reasonsToTell(w, personId, opinion.reasons).map(({ kind, value, day, companyId, cardId }) => ({
      kind, value, dateIso: day === null ? null : isoFromDay(day), companyName: nameOf(w, companyId), cardId,
    })),
  };
}

export function gestureViews(w: World, obs: Id, personId: Id): PersonView['gestures'] {
  if (!isPlaying(w, obs) || personId === obs) return [];
  const { gestures: { restMonths }, ties: { mentorFrom } } = w.pack.params.bonds;
  const thinks = seenOpinion(w, personId)?.value ?? 0;
  return gesturesFor(w, personId).map(({ via, ...gesture }) => {
    const last = w.player!.favours[via ?? personId], seen = gesture.how === 'time' ? friendshipSeen(w, personId) : null, friendship = seen === 'unlike' && hasRealName(w, personId) ? 'rare' : seen;
    return {
      ...gesture, via: via === null ? null : { id: via, name: personName(w, via) ?? '' },
      ...(gesture.block === 'askedLately' && last !== undefined && { againIso: isoFromDay(addMonths(last, restMonths)) }),
      ...(gesture.how === 'mentor' && gesture.ability !== null && thinks < mentorFrom && { needs: mentorFrom }), ...(friendship !== null && { friendship }),
    };
  });
}

const NOBODY: Record<PeopleGroup, number> = { all: 0, friends: 0, rivals: 0, mentors: 0, colleagues: 0, contacts: 0, family: 0 };

/** The other people who have shares of a private company of which the player has some too. */
function partnersOf(w: World, me: Id): Set<Id> {
  const shared = companiesOf(w, me).filter((id) => !w.companies[id]!.listed);
  return new Set(shared.flatMap((id) => holdersOf(w, id).map(({ holderId }) => holderId)).filter((id) => id !== me && w.persons[id] !== undefined));
}

/** The kin of the player: those who are written as theirs, and whoever has their family. */
function kinOf(w: World, me: Id): Set<Id> {
  const { kin, familyId } = w.persons[me]!;
  const written = kin === undefined ? [] : [...kin.parents, ...kin.partners, ...kin.children];
  return new Set([...written, ...(w.families[familyId]?.memberIds ?? [])].filter((id) => id !== me));
}

type Row = PeopleView['rows'][number];
const IN_ORDER: Record<PeopleSort, (a: Row, b: Row) => number> = {
  // Who has no opinion yet stands with who neither likes nor dislikes them.
  opinion: (a, b) => (b.opinion ?? 0) - (a.opinion ?? 0) || Number(a.opinion === null) - Number(b.opinion === null),
  known: (a, b) => (a.metIso ?? '').localeCompare(b.metIso ?? ''),
  name: () => 0,
};

/** Whom the player knows, living: who they have met, and their kin. */
export const knownTo = (w: World, obs: Id, family = kinOf(w, obs)): Id[] =>
  [...new Set([...Object.keys(stateOf(w, obs)?.met ?? {}).map(Number), ...family])].filter((id) => id !== obs && w.persons[id]?.deathDay === null);

/**
 * Whom the player knows, living, a page at a time: who they have met, and their kin. In a game begun before characters they are told
 * all the same, but with no opinion until the player has chosen one (see `opinionView`).
 */
export function peopleView(w: World, obs: Id, group: PeopleGroup, sort: PeopleSort, offset: number, limit: number): PeopleView {
  const state = stateOf(w, obs);
  if (state === null || w.persons[obs] === undefined) return { total: 0, counts: { ...NOBODY }, rows: [] };
  const family = kinOf(w, obs), partners = partnersOf(w, obs), friends = new Set(familyFriendsOf(w, obs));
  const colleagues = new Set(besidePlayer(w, obs).map(({ id }) => id));
  const known = knownTo(w, obs, family);
  const groupsOf = (id: Id): PeopleGroup[] => {
    const tie = isPlaying(w, obs) ? tieWith(w, id)?.tie : undefined;
    return [
      'all',
      ...(tie === 'friend' ? ['friends' as const] : tie === 'rival' ? ['rivals' as const] : tie === undefined ? [] : ['mentors' as const]),
      ...(colleagues.has(id) ? ['colleagues' as const] : []), ...(family.has(id) ? ['family' as const] : []),
      // All the others: whoever has just been met is to be found somewhere.
      ...(friends.has(id) || (tie === undefined && !colleagues.has(id) && !family.has(id)) ? ['contacts' as const] : []),
    ];
  };
  const counts = { ...NOBODY };
  const shown: Id[] = [];
  for (const id of known) {
    const groups = groupsOf(id);
    for (const one of groups) counts[one]++;
    if (groups.includes(group)) shown.push(id);
  }
  const rows = shown.map((id): Row => {
    const opinion = opinionView(w, obs, id);
    return {
      person: personRef(w, id), age: age(w, w.persons[id]!), post: mainPostOf(w, id), opinion: opinion?.value ?? null, reason: opinion?.reasons[0] ?? null,
      tie: opinion?.tie?.tie ?? (family.has(id) ? 'relative' : partners.has(id) ? 'partnerInBusiness' : null),
      // Their kin they have known for as long as one of the two has lived.
      metIso: friends.has(id) && !family.has(id) && state.met[id]! <= w.startDay ? null
        : isoFromDay(family.has(id) ? Math.max(w.persons[id]!.birthDay, w.persons[obs]!.birthDay) : state.met[id]!),
    };
  });
  const by = IN_ORDER[sort] ?? IN_ORDER.opinion;
  rows.sort((a, b) => by(a, b) || byItalian(a.person.name, b.person.name) || a.person.id - b.person.id);
  const from = Math.max(0, Math.trunc(offset) || 0);
  return { total: rows.length, counts, rows: rows.slice(from, from + Math.min(MOST_AT_ONCE, Math.max(0, Math.trunc(limit) || 0))) };
}

/** Rows given at once. */
const MOST_AT_ONCE = 400;
