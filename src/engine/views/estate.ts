/** What the player leaves and to whom, the day somebody dies, and the story of who has been played. Of nobody else is it said what they would leave, nor to whom. */
import { companiesDecidedBy, decidedBy } from '../blocs';
import { isoFromDay, yearsBetween } from '../calendar';
import { dynastyStory } from '../dynastyStory';
import { isMinor, kinOf, relationOf } from '../kin';
import { age } from '../people';
import { traitsOf } from '../traits';
import type { Id, Will, World } from '../types';
import { companyOf } from '../util';
import type { CompanyRef, EstateView, GiftTerms, PactOffer, PassingView, StoryView } from '../viewTypes';
import { stateOf } from './common';
import { lifePerson } from './news';
import { personView } from './person';

const refOf = (w: World, id: Id): CompanyRef => ({ id, name: w.companies[id]?.name ?? w.tombstones[id]?.name ?? '' });

/** STUB of Task 19: with the will as it is, or as it is being written, the same functions that would carry it out (`divide`, `taxParts`), and never anything moved. Null where family does not count. */
export function estateView(w: World, obs: Id, will?: Omit<Will, 'day'> | null): EstateView | null {
  void [w, obs, will];
  return null;
}

/** STUB of Task 19. */
export function giftView(w: World, obs: Id, to: Id, companyId: Id | null, amount: number): GiftTerms {
  void [w, obs, to, companyId, amount];
  return { value: 0, tax: 0, block: 'notAllowed' };
}

/** STUB of Task 19. */
export function pactView(w: World, obs: Id, companyId: Id): PactOffer[] {
  void [w, obs, companyId];
  return [];
}

/** Null but for the day of a death. */
export function passingView(w: World, obs: Id): PassingView | null {
  const { passing } = w;
  if (passing === null || stateOf(w, obs) === null) return null;
  const dead = w.persons[passing.deadId]!, today = isoFromDay(passing.day), told = personView(w, obs, dead.id);
  return {
    dead: lifePerson(w, dead.id)!, bornIso: isoFromDay(dead.birthDay), dayIso: today, age: age(w, dead), life: told?.life ?? [],
    posts: (told?.pastRoles ?? []).flatMap(({ companyId, companyName, kind, area, toIso }) => (toIso !== today || companyId === null ? [] : [{ companyId, companyName, kind, area }])),
    years: yearsBetween(w.dynasty!.heads.at(-1)!.from, passing.day),
    parts: passing.parts.flatMap(({ personId, cash, shares, value, tax }) => {
      const person = lifePerson(w, personId);
      const due = w.taxDue.find((one) => one.personId === personId && one.fromId === dead.id);
      return person === null ? [] : [{
        person, cash, shares: shares.map(([id, n]) => ({ ...refOf(w, id), shares: n })), value, tax, decides: companiesDecidedBy(w, personId).filter((id) => decidesAlone(w, id, personId)).map((id) => refOf(w, id)),
        due: due === undefined ? null : { left: due.left, parts: due.parts, nextIso: isoFromDay(due.nextDay) },
      }];
    }),
    choices: passing.playable.map((id) => ({ person: lifePerson(w, id)!, relation: relationOf(w, dead.id, id) ?? 'relative', age: age(w, w.persons[id]!), isMinor: isMinor(w, id) })),
  };
}

const decidesAlone = (w: World, companyId: Id, personId: Id): boolean => 2 * decidedBy(w, companyOf(w, companyId), personId) > companyOf(w, companyId).sharesOutstanding;

/** Null for who does not play. */
export function storyView(w: World, obs: Id): StoryView | null {
  if (w.dynasty === null || stateOf(w, obs) === null) return null;
  return {
    familyId: w.dynasty.familyId, family: w.families[w.dynasty.familyId]!.name, endedIso: w.dynasty.ended === undefined ? null : isoFromDay(w.dynasty.ended),
    chapters: dynastyStory(w).flatMap(({ personId, why, fromDay, toDay, worth, founded, led, lost }, i, all) => {
      const person = lifePerson(w, personId), who = w.persons[personId] ?? w.past[personId], before = all[i - 1];
      if (person === null || who === undefined) return [];
      const { birthDay, deathDay } = who;
      const refs = (ids: Id[]) => ids.map((id) => refOf(w, id));
      return [{
        person, why, fromIso: isoFromDay(fromDay), toIso: toDay === null ? null : isoFromDay(toDay), age: { from: yearsBetween(birthDay, fromDay), to: yearsBetween(birthDay, toDay ?? w.day) },
        relation: before === undefined ? null : relationOf(w, before.personId, personId), bornIso: isoFromDay(birthDay), diedIso: deathDay === null ? null : isoFromDay(deathDay),
        worth, founded: refs(founded), led: refs(led), lost: refs(lost), life: personView(w, obs, personId)?.life ?? [], traits: personId === w.playerId ? traitsOf(w, personId) : [...(w.past[personId]?.traits ?? [])],
        children: kinOf(w, personId).children.flatMap((id) => lifePerson(w, id) ?? []),
      }];
    }),
  };
}
