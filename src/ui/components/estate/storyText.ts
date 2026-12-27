/** A chapter in sentences: what is known of who was played, told as in a book; what is not known is not said. */
import type { StoryView } from '../../../engine/viewTypes';
import { relationWord } from '../../../i18n/family';
import { estatePage } from '../../../i18n/estatePage';
import { fmtNames, fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { traitText } from '../../../i18n/traits';
import { ageText } from '../family/words';
import { moneyText, nameOf, say, yearOf } from './words';

const s = estatePage.story.says;
export type Chapter = StoryView['chapters'][number];
const MOST_NAMES = 4;

/** «Alfa, Beta, Gamma e altre 7». */
function namesOf(names: readonly string[]): string {
  return names.length <= MOST_NAMES + 1 ? fmtNames([...names]) : `${names.slice(0, MOST_NAMES).join(', ')} e altre ${fmtNumber(names.length - MOST_NAMES)}`;
}

export function storyText(chapter: Chapter, before: Chapter | null): string[] {
  const { person, relation, why, fromIso, toIso, diedIso, age, worth, founded, led, lost, traits, children } = chapter, { sex } = person;
  const words = { name: nameOf(person), year: yearOf(fromIso), age: ageText(age.from), worth: worth.first === null ? '' : moneyText(worth.first), relation: relation === null ? '' : relationWord(relation, sex), before: before === null ? '' : before.person.firstName };
  const isKnown = worth.first !== null, isHeir = before !== null && relation !== null;
  const start = why === 'retired' && isHeir ? s.retired : why === 'founded' || !isHeir ? (before === null ? (isKnown ? s.first : s.firstPlain) : s.chosen) : why === 'chosen' ? s.chosen : isKnown ? s.inherited : s.inheritedPlain;
  const like = traits.flatMap((trait) => traitText(trait, sex)?.name.toLocaleLowerCase('it') ?? []);
  const own = new Set(founded.map(({ id }) => id)), others = led.filter(({ id }) => !own.has(id)).map(({ name }) => name), names = (those: readonly { name: string }[]) => namesOf(those.map(({ name }) => name));
  const end = toIso === null ? null : { year: yearOf(toIso), age: ageText(age.to), worth: worth.last === null ? '' : moneyText(worth.last) }, hasDied = diedIso !== null && diedIso === toIso;
  return [
    fill(start, words),
    ...(like.length > 0 ? [say(toIso === null ? s.characterNow : s.character, sex, { traits: fmtNames(like) })] : []),
    ...(founded.length > 0 ? [fill(s.founded, { companies: names(founded) })] : []),
    ...(others.length > 0 ? [fill(founded.length > 0 ? s.ledToo : s.led, { companies: namesOf(others) })] : []),
    ...(lost.length > 0 ? [fill(s.lost, { companies: names(lost) })] : []),
    ...(children.length > 1 ? [fill(s.children, { n: s.numbers[children.length - 2] ?? fmtNumber(children.length), names: fmtNames(children.map(({ firstName }) => firstName)) })] : children.length === 1 ? [fill(children[0]!.sex === 'f' ? s.childF : s.childM, { names: children[0]!.firstName })] : end !== null ? [s.noChildren] : []),
    end === null ? fill(s.now, { age: ageText(age.to) }) : fill(hasDied ? (worth.last === null ? s.diedPlain : s.died) : worth.last === null ? s.steppedPlain : s.stepped, end),
  ];
}

/** «Capitolo primo». */
export const chapterText = (i: number): string => fill(estatePage.story.chapter, { n: estatePage.story.ordinals[i] ?? fmtNumber(i + 1) });
export const spanText = (fromIso: string, toIso: string | null): string => fill(toIso === null ? estatePage.story.from : estatePage.story.fromTo, { year: yearOf(fromIso), from: yearOf(fromIso), to: toIso === null ? '' : yearOf(toIso) });
/** How many there were, over how many years, and what they founded. */
export function sumText({ chapters, endedIso }: StoryView): string[] {
  const t = estatePage.story, last = endedIso ?? chapters.at(-1)?.toIso ?? null, first = chapters[0]?.fromIso;
  const years = first === undefined || last === null ? 0 : Number(yearOf(last)) - Number(yearOf(first)), founded = new Set(chapters.flatMap((one) => one.founded.map(({ id }) => id))).size;
  return [fill(chapters.length === 1 ? t.sumOne : t.sum, { n: fmtNumber(chapters.length), years: fmtNumber(years) }), ...(founded === 0 ? [] : [founded === 1 ? t.sumCompaniesOne : fill(t.sumCompanies, { n: fmtNumber(founded) })])];
}
