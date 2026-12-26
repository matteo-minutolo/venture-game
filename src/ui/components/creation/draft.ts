/** The character as it is being chosen: never half made, so that the game may begin at any step; and every choice can be taken back. */
import { useState } from 'react';
import names from '../../../datapacks/fittizio-it/names.json';
import type { CreationProblem } from '../../../engine/creation';
import { bornLook } from '../../../engine/looks';
import type { Look } from '../../../engine/looks';
import { ABILITIES, SCHOOL_LEVELS } from '../../../engine/types';
import type { Ability, FamilyKind, PlayerSetup, Schooling, SchoolLevel, StartId, TraitId } from '../../../engine/types';
import { characterKeeps } from '../../tabKeeps';
import { FAMILIES, HOW_MANY_TRAITS, PLACES, problemsOf, readyFor, TRAITS } from '../../../worker/starts';

export type Step = 0 | 1 | 2 | 3 | 4;
export const LAST: Step = 4;

export interface Choice {
  firstName: string;
  lastName: string;
  /** They have written it: it does not change by itself with the sex. */
  isOwnName: boolean;
  sex: 'm' | 'f';
  age: number;
  place: number;
  look: Look;
  family: FamilyKind;
  /** Kept also for families that teach none, for when the player comes back to the one that does. */
  trade: Ability;
  schooling: Schooling;
  /** In the order of the catalogue. */
  traits: TraitId[];
  /** The last ready start they took. */
  start: StartId;
}

export interface Draft {
  now: Choice;
  /** Oldest first; `what` is what was changed after each. */
  past: { choice: Choice; what: string }[];
  step: Step;
  /** Of the faces proposed, and which of them are on show. */
  faces: number;
  page: number;
}

const MOST_PAST = 60;
/** Faces proposed at once. */
export const PROPOSALS = 8;

const anyOf = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const firstNameFor = (sex: Choice['sex']) => anyOf(sex === 'm' ? names.male : names.female);
export const randomName = (sex: Choice['sex']) => ({ firstName: firstNameFor(sex), lastName: anyOf(names.last) });

/** The faces proposed on a page: none is of the same family as another. */
export const proposed = (faces: number, page: number): Look[] =>
  Array.from({ length: PROPOSALS }, (_, i) => page * PROPOSALS + i + 1).map((n) => bornLook(faces, n, n));

const inOrder = (traits: readonly TraitId[]) => TRAITS.map(({ id }) => id).filter((id) => traits.includes(id));

type Written = Pick<Choice, 'family' | 'trade' | 'schooling' | 'traits' | 'start'>;
/** The character written for a start, as it may be at that age: who is too young for the studies has the best they can. */
export function readyAt(start: StartId, age: number): Written {
  const { family, trade, schooling, traits } = readyFor(start, age);
  return { start, family, trade: trade ?? schooling.field, schooling, traits: inOrder(traits) };
}
export const hasTrade = (family: FamilyKind) => FAMILIES[family].tradeStars > 0;
const written = ({ family, trade, schooling, traits }: Omit<Written, 'start'>) =>
  [family, hasTrade(family) ? trade : '', schooling.level, schooling.field, ...traits].join();
/** Whether family, studies and character are still those of a ready start. */
export const isReady = (choice: Choice, start: StartId): boolean => written(choice) === written(readyAt(start, choice.age));

export function newDraft(): Draft {
  const faces = Math.floor(Math.random() * 1e9);
  const sex = anyOf(['f', 'm'] as const), age = 30;
  return {
    now: { ...randomName(sex), isOwnName: false, sex, age, place: Math.floor(Math.random() * PLACES.length), look: proposed(faces, 0)[0]!, ...readyAt('medium', age) },
    past: [], step: 0, faces, page: 0,
  };
}

/** What follows by itself from a change: the name goes with the sex, and a ready start with the age. */
function followed(before: Choice, part: Partial<Choice>): Choice {
  const now = { ...before, ...part };
  if (part.sex !== undefined && part.sex !== before.sex && !now.isOwnName) now.firstName = firstNameFor(part.sex);
  if (part.age !== undefined && isReady(before, before.start)) Object.assign(now, readyAt(before.start, part.age));
  if (part.traits !== undefined) now.traits = inOrder(part.traits);
  return now;
}

/** `what` names what is moved: the same thing moved again and again, as a slider is, is one change to take back. */
export function changed(draft: Draft, part: Partial<Choice>, what?: string): Draft {
  const now = followed(draft.now, part);
  const isSame = what !== undefined && draft.past.at(-1)?.what === what;
  return { ...draft, now, past: isSame ? draft.past : [...draft.past, { choice: draft.now, what: what ?? '' }].slice(-MOST_PAST) };
}
export function undone(draft: Draft): Draft {
  const last = draft.past.at(-1);
  return last === undefined ? draft : { ...draft, now: last.choice, past: draft.past.slice(0, -1) };
}

export function setupOf({ firstName, lastName, sex, age, start, place, look, family, trade, schooling, traits }: Choice): PlayerSetup {
  return {
    firstName: firstName.trim(), lastName: lastName.trim(), sex, age, start,
    character: { place, look, family, trade: hasTrade(family) ? trade : null, schooling, traits },
  };
}

/** Everything that is wrong, in the order of the steps. */
export function problemsIn(choice: Choice): CreationProblem[] {
  const found = problemsOf(setupOf(choice));
  const isNameless = choice.firstName.trim() === '' || choice.lastName.trim() === '';
  return isNameless && !found.some(({ why }) => why === 'name') ? [{ why: 'name' }, ...found] : found;
}
/** Where each can be put right. */
export const WHERE: Record<CreationProblem['why'], Step> = {
  name: 0, sex: 0, age: 0, place: 0, look: 0, trade: 1, tooYoung: 2, cannotPay: 2, howManyTraits: 3, opposites: 3, trait: 3,
};

/** The best studies below theirs that they may have, at their age and with what their family has. */
export function lesserLevel(choice: Choice): SchoolLevel | null {
  const below = SCHOOL_LEVELS.slice(0, SCHOOL_LEVELS.indexOf(choice.schooling.level)).reverse();
  return below.find((level) => problemsOf(setupOf({ ...choice, schooling: { ...choice.schooling, level } })).every(({ why }) => WHERE[why] !== 2)) ?? null;
}

const opposite = (id: TraitId): TraitId | null => TRAITS.find((one) => one.id === id)?.opposite ?? null;
/** The pairs from which traits are chosen; those that only life gives are not among them. */
export const PAIRS: readonly (readonly [TraitId, TraitId])[] = TRAITS.flatMap(({ id, opposite: other }, i) =>
  (other !== null && TRAITS.findIndex((one) => one.id === other) > i ? [[id, other] as const] : []));
export const [LEAST_TRAITS, MOST_TRAITS] = HOW_MANY_TRAITS;

/** With that trait or without it; its opposite goes. Null if there is no more room. */
export function withTrait(traits: readonly TraitId[], id: TraitId, most = MOST_TRAITS): TraitId[] | null {
  if (traits.includes(id)) return traits.filter((one) => one !== id);
  const others = traits.filter((one) => one !== opposite(id));
  return others.length < most ? [...others, id] : null;
}

/** What a trait does to the abilities. */
export function abilitiesOf(id: TraitId): { ability: Ability; isMore: boolean }[] {
  const changes = TRAITS.find((one) => one.id === id)?.ability ?? {};
  return ABILITIES.flatMap((ability) => ((changes[ability] ?? 0) === 0 ? [] : [{ ability, isMore: changes[ability]! > 0 }]));
}

/** Quarters of a star that the character and the trade of the family add to an ability: less than half a star is not seen in the stars. */
export function leaningOf({ traits, family, trade }: Choice, ability: Ability): number {
  const given = traits.reduce((sum, id) => sum + (TRAITS.find((one) => one.id === id)?.ability[ability] ?? 0), 0);
  return given + (trade === ability ? FAMILIES[family].tradeStars : 0);
}

/** Kept by whoever shows the steps, so that going back to choose the world loses nothing. */
export interface Kept { draft: Draft | null }

/** What was kept through a reload of the page, if it is still a character: the game may have changed since. */
function stored(): Draft | null {
  const found = characterKeeps.get() as Draft | null;
  if (found === null) return null;
  try {
    problemsIn(found.now);
    return found;
  } catch {
    return null;
  }
}
export function useDraft(kept: Kept) {
  const [draft, setDraft] = useState(() => (kept.draft ??= stored() ?? newDraft()));
  const move = (to: (draft: Draft) => Draft) => setDraft((from) => {
    kept.draft = to(from);
    characterKeeps.put(kept.draft);
    return kept.draft;
  });
  return {
    draft,
    set: (part: Partial<Pick<Draft, 'step' | 'page'>>) => move((d) => ({ ...d, ...part })),
    choose: (part: Partial<Choice>, what?: string) => move((d) => changed(d, part, what)),
    undo: () => move(undone),
  };
}
export type Choose = ReturnType<typeof useDraft>['choose'];
