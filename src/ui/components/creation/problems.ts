/** Why the game may not begin like that, in words, and what would put it right. */
import type { CreationProblem } from '../../../engine/creation';
import type { Schooling } from '../../../engine/types';
import { creation } from '../../../i18n/creation';
import { fmtMoney } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { traitText } from '../../../i18n/traits';
import { LEAST_TRAITS, lesserLevel, MOST_TRAITS } from './draft';
import type { Choice } from './draft';

/** «Laurea, ingegneria». */
export function studiesText({ level, field }: Schooling): string {
  const { levels, studies } = creation.school;
  return level === 'basic' ? levels.basic.name : fill(studies, { level: levels[level].name, field: it.career.schoolField[field] });
}

export function problemText(problem: CreationProblem, { age, sex }: Choice): string {
  const text = creation.problems[problem.why];
  const level = 'level' in problem ? creation.school.levels[problem.level].name : '';
  switch (problem.why) {
    case 'age': return fill(text, { least: String(problem.least), most: String(problem.most) });
    case 'tooYoung': return fill(text, { level, age: String(age), minAge: String(problem.minAge) });
    case 'cannotPay': return fill(text, { level, cost: fmtMoney(problem.cost), cash: fmtMoney(problem.cash) });
    case 'howManyTraits': return fill(text, { least: String(LEAST_TRAITS), most: String(MOST_TRAITS) });
    case 'opposites': {
      const [one, other] = problem.traits.map((id) => traitText(id, sex)?.name ?? id);
      return fill(text, { one: one!, other: other! });
    }
    default: return text;
  }
}

/** Ways out that change one thing only; none where the player has to choose. */
export function fixesOf(problem: CreationProblem, choice: Choice): { text: string; part: Partial<Choice> }[] {
  if (problem.why !== 'tooYoung' && problem.why !== 'cannotPay') return [];
  const lesser = lesserLevel(choice);
  return [
    ...(problem.why === 'tooYoung' ? [{ text: fill(creation.fixes.age, { n: String(problem.minAge) }), part: { age: problem.minAge } }] : []),
    ...(lesser === null ? [] : [{
      text: fill(creation.fixes.school, { level: creation.school.levels[lesser].name.toLocaleLowerCase('it') }), part: { schooling: { ...choice.schooling, level: lesser } },
    }]),
  ];
}
