/** What the interface reads of what is said (talk.ts, worldPublic.ts): of who is played, and of whoever lends their face to a company of theirs; since when, what it takes, and until when it is felt. */
import { addMonths, isoFromDay, nextQuarterStart, quarterStart } from '../calendar';
import { facesOf, isOurs } from '../faces';
import { isRealCompany } from '../identities';
import { toldBy, toldOn, weightOfFact } from '../talk';
import { openLifeCards } from '../lifeEvents';
import { sellsToPublic } from '../publicLife';
import { personRef } from '../teamViews';
import type { AnswerHow, Company, Day, Id, News, PublicFact, PublicFactKind, World } from '../types';
import type { CompanySaidView, SaidAbout, SaidLoss, SaidView, TalkView } from '../viewTypes';

const rules = (w: World) => w.pack.params.publicLife;
/** For so many days after it was answered it is still told what came of it, where no company feels anything. */
const TOLD_DAYS = 60;

const ABOUT: Record<PublicFactKind, NonNullable<SaidAbout['about']>['kind']> = {
  dismissal: 'person', separation: 'person', tooHigh: 'person', bankruptcy: 'company', ruinedPartners: 'company', highPay: 'company', feud: 'house',
};
/** Where one may go and see: nobody and nothing that is no longer known. */
function aboutOf(w: World, fact: PublicFactKind, id: Id): Pick<SaidAbout, 'about'> {
  const kind = ABOUT[fact], isThere = kind === 'person' ? w.persons[id] !== undefined : kind === 'house' ? w.families[id] !== undefined : w.companies[id] !== undefined || w.tombstones[id] !== undefined;
  return isThere ? { about: { kind, id } } : {};
}

/** What it is, in the words of the page. */
const whatOf = (w: World, { kind, name, company, aboutId, isBeyond }: PublicFact): SaidAbout =>
  ({ kind, name, ...(company !== undefined && { companyName: company }), ...aboutOf(w, kind, aboutId), ...(isBeyond === true && { isBeyond: true as const }) });

/** From how much of 1 it takes something, or a great deal, of who it is about. */
const SOME = 0.15, MUCH = 0.45;
/** Of a card that waits: what silence would take, for the answers are told against it. */
export function saidView(w: World, fact: PublicFact): SaidView {
  const weight = weightOfFact(w, fact), { takes, months } = rules(w).talk, me = w.playerId!, all = toldOn(w, me);
  return {
    ...whatOf(w, fact),
    dateIso: isoFromDay(fact.day), weight: weight >= MUCH ? 'much' : weight >= SOME ? 'some' : 'little',
    cost: {
      followers: Math.round(w.player!.publicLife.followers * Math.min(1, takes.followers * weight)), months,
      companies: all.filter((c) => weight > 0 && sellsToPublic(w, c) > rules(w).clients.others).map(({ id, name }) => ({ id, name })),
      mayLeave: all.filter((c) => !isOurs(w, c)).length,
    },
  };
}

/** What a company loses for what is said of them (`LastingEffect.saidOf`), all together and until the last of it is over; null if nothing, or no longer. */
function lossOf(w: World, { effects }: Company, ofId: Id): SaidLoss | null {
  const lost = (effects ?? []).filter(({ saidOf, until }) => saidOf === ofId && until > w.day);
  return lost.length === 0 ? null : { lostM: -lost.reduce((sum, { growthM = 0 }) => sum + growthM, 0), untilIso: isoFromDay(Math.max(...lost.map(({ until }) => until))) };
}

/** The last entry of the log that is so, of the last so many months. */
function lastIn(w: World, months: number, is: (n: News) => boolean): News | null {
  const from = addMonths(w.day, -months);
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day >= from; i--) if (is(w.news[i]!)) return w.news[i]!;
  return null;
}
/** What is said of who is played, and what they have answered: neither is of a company. */
const isOf = (me: Id, kind: News['kind']) => (n: News): boolean => n.kind === kind && n.personId === me && n.data.face !== 1;

/** How many followers left with an answer given on that day, as its choice says of itself. */
const lostBy = (w: World, day: Day): number =>
  Math.max(0, -Number(/followers:(-?\d+)/.exec(String(lastIn(w, 12, (n) => n.kind === 'lifeSettled' && n.day === day && n.concernsPlayer)?.data.changed))?.[1] ?? 0));

/** Who ended their contract with the player on that day, for what they had answered. */
const endedOn = (w: World, me: Id, on: Day): { id: Id; name: string; isReal?: true }[] => w.news.flatMap(({ kind, day, personId, companyId, data }) =>
  (kind !== 'faceOver' || day !== on || personId !== me || data.how !== 'scandal' || companyId === null ? [] : [{ id: companyId, name: w.companies[companyId]?.name ?? w.tombstones[companyId]?.name ?? '', ...(isRealCompany(w, companyId) && { isReal: true as const }) }]));

/** Null while nothing is said of the player, and once it is over: when no company feels it any more, and some weeks after the answer. */
export function talkView(w: World, me: Id): TalkView | null {
  const { months } = rules(w).talk, card = openLifeCards(w).find(({ fact }) => fact !== undefined);
  if (card?.fact !== undefined) return { what: whatOf(w, card.fact), sinceIso: isoFromDay(card.openedDay), cardId: card.id, answered: null, companies: [] };
  const told = lastIn(w, 2 * months, isOf(me, 'publicTalk')), answer = lastIn(w, 2 * months, isOf(me, 'publicAnswer'));
  if (told === null || answer === null || answer.day < told.day) return null;
  const companies = toldOn(w, me).flatMap((c) => { const loss = lossOf(w, c, me); return loss === null ? [] : [{ id: c.id, name: c.name, ...loss }]; });
  if (companies.length === 0 && w.day > answer.day + TOLD_DAYS) return null;
  const { fact, name, company, beyond } = told.data, kind = String(fact) as PublicFactKind;
  // Whom it was about is kept with the day it was talked about, and not in the entry.
  const key = Object.entries(w.player!.publicLife.told).find(([one, day]) => day === told.day && one.startsWith(`${kind}:`))?.[0];
  return {
    what: { kind, name: String(name), ...(company !== undefined && { companyName: String(company) }), ...(key !== undefined && aboutOf(w, kind, Number(key.split(':')[1]))), ...(beyond === 1 && { isBeyond: true as const }) },
    sinceIso: isoFromDay(told.day), cardId: null, answered: { how: answer.data.how as AnswerHow, went: answer.data.went as 'good' | 'bad', dateIso: isoFromDay(answer.day), lost: lostBy(w, answer.day), ended: endedOn(w, me, answer.day) }, companies,
  };
}

/** What weighs on a company that the player leads: said of them, and of whoever is in its advertising, or was when it was said. */
export function saidOnCompany(w: World, me: Id, c: Company): CompanySaidView[] {
  const { talk: { months }, faces: { scandalMonths } } = rules(w), found: CompanySaidView[] = [], tradesFrom = isoFromDay(nextQuarterStart(w.day));
  const mine = talkView(w, me);
  if (mine !== null && toldOn(w, me).includes(c)) {
    const loss = mine.companies.find(({ id }) => id === c.id), isNew = toldBy(w, me, c, quarterStart(w.day)) === 'mine';
    if (loss !== undefined || mine.cardId !== null) found.push({ who: null, sinceIso: mine.sinceIso, loss: loss === undefined ? null : { lostM: loss.lostM, untilIso: loss.untilIso }, isThere: true, tradesIso: isNew ? tradesFrom : null, ...(mine.cardId !== null && { waits: true as const }) });
  }
  // Said of who was played before: whoever comes after them answers for nothing, and the company loses all the same.
  for (const id of new Set((w.dynasty?.heads ?? []).map(({ personId }) => personId))) {
    const loss = id === me ? null : lossOf(w, c, id), since = Math.min(...(c.effects ?? []).filter(({ saidOf }) => saidOf === id).map(({ from }) => from));
    if (loss !== null) found.push({ who: null, isBefore: true, sinceIso: isoFromDay(since), loss, isThere: false, tradesIso: toldBy(w, me, c, quarterStart(w.day)) === 'before' ? tradesFrom : null });
  }
  for (let i = w.news.length - 1, from = addMonths(w.day, -Math.max(months, scandalMonths) - 1); i >= 0 && w.news[i]!.day >= from; i--) {
    const { kind, companyId, personId, day, data } = w.news[i]!;
    if (kind !== 'publicTalk' || data.face !== 1 || companyId !== c.id || personId === null || found.some(({ who }) => who?.id === personId)) continue;
    const loss = lossOf(w, c, personId), isNew = day >= quarterStart(w.day);
    if (loss !== null || isNew) found.push({ who: w.persons[personId] === undefined ? { id: personId, name: String(data.who ?? ''), fameStars: 1 } : personRef(w, personId), sinceIso: isoFromDay(day), loss, told: { ...data }, isThere: facesOf(c).some((one) => one.personId === personId), tradesIso: isNew && loss !== null ? tradesFrom : null });
  }
  return found;
}
