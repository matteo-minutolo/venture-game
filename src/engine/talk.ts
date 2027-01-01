/**
 * What is said of who is played, once they are known: only what has happened in the game, and is in the log or in the accounts of today, and never of who has a real name, nor of a company that has one. Each thing once; the player answers
 * once (a life card, lifeEvents.ts), and how it goes is up to what they are like and to whether what is said is true. It takes followers, belief, some fame, and for some months customers of the companies they lead and of those they lend
 * their face to: the accounts tell the price, and what is lost does not come back by itself. Of who stays private nothing is said; of who has just turned private it is, for as long as what they were still counts.
 */
import { addMonths } from './calendar';
import { bumpFame } from './fame';
import { endBySaid, facedBy, facesOf, isOurs } from './faces';
import { isHolding } from './holdings';
import { houseName, playedHouse } from './houses';
import { isReal, isRealCompany } from './identities';
import { isMinor, relationOf } from './kin';
import { mayBeAsked, openAbout } from './lifeEvents';
import { salaryFor } from './pay';
import { personName } from './people';
import { MOST_FACTS, isPublic, popularityOf, popularityStars, sellsToPublic, tellPublic } from './publicLife';
import type { PublicParams } from './publicPack';
import { hash01 } from './rng';
import { rolesOf } from './roles';
import { leaveBehind } from './setbacks';
import { hasBeenPlayed } from './succession';
import { PUBLIC_FACTS } from './types';
import type { AnswerHow, Company, Day, Id, News, PublicFact, World } from './types';
import { annualProfit } from './valuation';

export type SaidFact = PublicFact;
/** What tells these draws from the others about the same person; and which is which. */
const TALK_DRAW = 53, COMES = 0, BEYOND = 1, WORDS = 2;
const rules = (w: World): PublicParams['talk'] => w.pack.params.publicLife.talk;
const DAYS_A_YEAR = 365;
/** So many times what the post usually pays is too much for a company that loses money. */
const TOO_WELL_PAID = 1.1;

// ---- What has happened

/** Since when they are played: what was done before is of who was played then. */
const playedSince = (w: World): Day => w.dynasty?.heads.at(-1)?.from ?? 0;

/** Whether they led that company on that day, as far as it is remembered. */
export const hasLed = (w: World, personId: Id, companyId: Id, day: Day): boolean =>
  rolesOf(w, personId).some((role) => role.kind === 'ceo' && role.companyId === companyId && role.sinceDay <= day)
  || (w.careers[personId] ?? []).some((post) => post.kind === 'ceo' && post.companyId === companyId && post.from <= day && day <= post.to);

/** Whether something may be said that names them: nothing is made up of who has a real name, and nobody under age is spoken of. */
const mayName = (w: World, personId: Id | null): boolean => personId === null || (w.persons[personId] !== undefined && !isReal(w, personId) && !isMinor(w, personId));

/** What an entry of the log says that people may talk about; null for nothing. */
function factIn(w: World, { kind, day, companyId, personId, data }: News): SaidFact | null {
  const me = w.playerId!, name = String(data.name ?? '');
  if (companyId !== null && isRealCompany(w, companyId)) return null;
  switch (kind) {
    case 'execLeft': {
      if (data.how !== 'dismissed' || companyId === null || personId === null || !hasLed(w, me, companyId, day) || !mayName(w, personId)) return null;
      const company = w.companies[companyId]?.name ?? w.tombstones[companyId]?.name;
      return { kind: 'dismissal', day, aboutId: personId, name, ...(company !== undefined && { company }) };
    }
    case 'bankrupt':
      return companyId === null ? null : data.others === 1 ? { kind: 'ruinedPartners', day, aboutId: companyId, name } : hasLed(w, me, companyId, day) ? { kind: 'bankruptcy', day, aboutId: companyId, name } : null;
    case 'parted':
      return data.by === 'relative' || personId === null || !mayName(w, personId) ? null : { kind: 'separation', day, aboutId: personId, name: personName(w, personId) ?? '' };
    case 'feudBegun': {
      const mine = playedHouse(w), otherId = Number(data.houseId) === mine ? Number(data.withId) : Number(data.withId) === mine ? Number(data.houseId) : null;
      if (otherId === null || w.identities?.familyIds.includes(otherId) === true) return null;
      return { kind: 'feud', day, aboutId: otherId, name: houseName(w, otherId) };
    }
    case 'execHired':
    case 'ceoChanged': {
      // Whoever was too young for the post when they came to it, and is of their family.
      if (companyId === null || personId === null || personId === me || !mayName(w, personId) || w.persons[personId]!.placed?.companyId !== companyId) return null;
      const relation = relationOf(w, me, personId), company = w.companies[companyId]?.name;
      return relation === null || relation === 'former' ? null : { kind: 'tooHigh', day, aboutId: personId, name, ...(company !== undefined && { company }) };
    }
    default:
      return null;
  }
}

/** What there is to say of who is played, of the year that has gone and since it is they who are played, the latest first; each thing once. */
export function factsOf(w: World): SaidFact[] {
  if (w.playerId === null || w.player === null) return [];
  const from = Math.max(w.day - DAYS_A_YEAR, playedSince(w)), found: SaidFact[] = [];
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day >= from; i--) {
    const fact = w.news[i]!.concernsPlayer ? factIn(w, w.news[i]!) : null;
    if (fact !== null && !found.some((one) => keyOf(one) === keyOf(fact))) found.push(fact);
  }
  // This the accounts of today say, and what they are paid.
  for (const { kind, companyId } of rolesOf(w, w.playerId)) {
    const c = w.companies[companyId];
    if (kind === 'ceo' && c !== undefined && !isRealCompany(w, c.id) && isTooWellPaid(w, c)) found.push({ kind: 'highPay', day: w.day, aboutId: c.id, name: c.name });
  }
  return found;
}
/** A grown company that loses money, and pays who leads it more than such a post does. */
const isTooWellPaid = (w: World, c: Company): boolean =>
  !isHolding(c) && c.stage !== 'idea' && c.stage !== 'seed' && c.history.length >= 12 && annualProfit(c) < 0 && c.ceoPayM > TOO_WELL_PAID * salaryFor(w, c, c.ceoId, 'ceo');

const keyOf = ({ kind, aboutId }: SaidFact): string => `${kind}:${aboutId}`;

// ---- Whether it is talked about

/** How much of what is said of them there is, 0..1: by how much they show themself, or did until some months ago. */
export function heardOf(w: World): number {
  const { presence } = w.pack.params.publicLife, { presence: now, before } = w.player!.publicLife;
  return Math.max(presence[now].talk, before !== undefined && before.until > w.day ? presence[before.presence].talk : 0);
}
/** How much a thing makes people talk, 0..1, and how dear it is: by how grave it is, how known they are, and how much they show themself. */
export const weightOfFact = (w: World, { kind }: Pick<SaidFact, 'kind'>): number => rules(w).facts[kind] * popularityOf(w, w.playerId) * heardOf(w);

const drawOf = (w: World, { kind, day, aboutId }: SaidFact, which: number): number =>
  // The accounts have no day of their own: once a year.
  hash01(w.seed, w.playerId!, TALK_DRAW, PUBLIC_FACTS.indexOf(kind), aboutId, kind === 'highPay' ? Math.floor(day / DAYS_A_YEAR) : day, which);
/** By character, more or less is said of them than of anybody. */
const talkative = (w: World): number => Math.max(0, 1 + (w.persons[w.playerId!]!.traits ?? []).reduce((sum, id) => sum + (w.pack.params.publicLife.traits[id]?.talk ?? 0), 0));

/**
 * The first of each month: something they have done comes to be talked about, if it is enough of a thing for who they are; the gravest of all there is. Not more often than so many times a year, nor while something else of their life
 * waits for an answer (`mayBeAsked`): then it may be the month after.
 */
export function stepTalkMonth(w: World): void {
  if (!isPublic(w) || w.player === null || w.player.gameOver || isMinor(w, w.playerId!) || popularityStars(popularityOf(w, w.playerId)) < 1 || heardOf(w) === 0) return;
  const { told } = w.player.publicLife, lately = Object.values(told).filter((day) => addMonths(day, 12) > w.day).length;
  if (lately >= rules(w).aYear || !mayBeAsked(w)) return;
  const all = factsOf(w).filter((fact) => told[keyOf(fact)] === undefined && drawOf(w, fact, COMES) < weightOfFact(w, fact) * talkative(w));
  const [first] = all.sort((a, b) => rules(w).facts[b.kind] - rules(w).facts[a.kind] || b.day - a.day);
  if (first === undefined) return;
  const cards = w.pack.lifeEvents.filter(({ facts }) => facts?.includes(first.kind) === true);
  const def = cards[Math.floor(cards.length * drawOf(w, first, WORDS))];
  if (def === undefined) return;
  const fact: SaidFact = { ...first, ...(drawOf(w, first, BEYOND) < rules(w).beyond && { isBeyond: true as const }) };
  noteSaid(w, keyOf(fact));
  tellPublic(w, 'publicTalk', { fact: fact.kind, name: fact.name, ...(fact.company !== undefined && { company: fact.company }), ...(fact.isBeyond === true && { beyond: 1 as const }) }, { personId: w.playerId });
  openAbout(w, def, fact);
}

/**
 * That it has been said, from today. Where there is no more room, or the game could not be saved (`MOST_FACTS`), what was said the longest ago is forgotten: with so few a year, what still waits, or is felt, or counts for how many there
 * may be is always among the latest.
 */
function noteSaid(w: World, key: string): void {
  const { told } = w.player!.publicLife;
  told[key] = w.day;
  const all = Object.keys(told).sort((a, b) => told[a]! - told[b]!);
  for (const one of all.slice(0, Math.max(0, all.length - MOST_FACTS))) delete told[one];
}

// ---- What an answer does, and what it takes

/** The chance that an answer goes well, 0..1: by whether what is said is true, or more than that, and by what they are like. */
export function answerChance(w: World, { isBeyond }: Pick<SaidFact, 'isBeyond'>, how: AnswerHow): number {
  const { answers, byTrait } = rules(w), [isTrue, isMore] = answers[how];
  const more = (w.persons[w.playerId!]!.traits ?? []).reduce((sum, id) => sum + (byTrait[id]?.[how] ?? 0), 0);
  return Math.min(1, Math.max(0, (isBeyond === true ? isMore : isTrue) + more));
}

/** The companies that lose customers for what is said of them: those they lead, and those to which they lend their face. */
export const toldOn = (w: World, personId: Id): Company[] =>
  [...new Set([...rolesOf(w, personId).flatMap(({ kind, companyId }) => (kind === 'ceo' ? w.companies[companyId] ?? [] : [])), ...facedBy(w, personId)])].filter((c) => !isHolding(c));

/** So many times what such a thing takes: from them at once, and from the companies month after month. */
export function takeHarm(w: World, fact: SaidFact, times: number): void {
  const size = weightOfFact(w, fact) * times, { takes, months } = rules(w), me = w.playerId!, { publicLife } = w.player!;
  if (size <= 0) return;
  publicLife.followers = Math.round(publicLife.followers * (1 - Math.min(1, takes.followers * size)));
  publicLife.credit = Math.max(0, publicLife.credit - takes.credit * size);
  bumpFame(w, me, -takes.fame * size);
  for (const c of toldOn(w, me)) {
    const growthM = -takes.clientsM * size * sellsToPublic(w, c);
    if (growthM !== 0) leaveBehind(w, c, c.ceoId === me ? months : w.pack.params.publicLife.faces.scandalMonths, { growthM, saidOf: me });
  }
}

/** They have answered, or nobody has: it is told; and if it went badly, a company that has no more to gain from their face lets them go. */
export function noteAnswer(w: World, how: AnswerHow, went: 'good' | 'bad'): void {
  tellPublic(w, 'publicAnswer', { how, went }, { personId: w.playerId });
  if (went === 'bad') for (const c of facedBy(w, w.playerId!)) if (!isOurs(w, c)) endBySaid(w, c);
}

/** What somebody knows of it before the accounts do: that something waits for their answer, and it may lose customers; or that it loses them, for what is said of them, of who was played before them, or of who is in its advertising. */
export type Told = 'waits' | 'mine' | 'before' | 'face';
/**
 * What there is of late to say that tells on that company and that the player knows before its accounts do; `since`: of what is felt from after that day, for it is felt from the month after it is said and of one of before no more is to be
 * known. Whoever has left knows what they knew, and so does whoever comes after them: what it loses is asked of the company, and not whether they are still there. `without`: as it would be once they had left the work there, or the
 * contract. Null for nothing: what has ended well, and has taken nothing, there is no need to know; nor what is still to be answered, of a company that it would not tell on any more.
 */
export function toldBy(w: World, personId: Id, c: Company, since: Day, without?: 'work' | 'face'): Told | null {
  if (personId !== w.playerId || w.player === null) return null;
  if (Object.values(w.player.lifeCards).some(({ fact }) => fact !== undefined)) {
    const [leads, lends] = [c.ceoId === personId && !isHolding(c), facesOf(c).some((one) => one.personId === personId)];
    if ((leads && without !== 'work') || (lends && without !== 'face')) return 'waits';
  }
  // Only of who was, or is, played, and of who is in the advertising of a company of theirs (worldPublic.ts): of both they have been told.
  const of = (c.effects ?? []).flatMap(({ saidOf, from }) => (saidOf !== undefined && from > since ? [saidOf] : []));
  return of.length === 0 ? null : of.includes(personId) ? 'mine' : of.some((id) => hasBeenPlayed(w, id)) ? 'before' : 'face';
}
