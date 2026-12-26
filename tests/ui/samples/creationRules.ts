/**
 * A stand-in for the rules of who creates a character (creation.ts), as plain as can be: enough for the five steps to have
 * something that changes and something that is refused. Only what the contract promises may be counted on.
 */
import type { CharacterPreview, CreationProblem } from '../../../src/engine/creation';
import { ABILITIES, SCHOOL_LEVELS } from '../../../src/engine/types';
import type { PlayerSetup } from '../../../src/engine/types';
import { FAMILIES, HOW_MANY_TRAITS, READY, SCHOOLS, TRAITS } from '../../../src/worker/starts';

const half = (x: number) => Math.min(5, Math.max(1, Math.round(x * 2) / 2));

export function samplePreview({ start, character }: PlayerSetup): CharacterPreview {
  const { family, trade, schooling, traits } = character ?? READY[start];
  const { cash, fameStars, salary, contacts, points } = FAMILIES[family], { cost } = SCHOOLS[schooling.level];
  const abilities = ABILITIES.map((ability) => {
    const given = traits.reduce((sum, id) => sum + (TRAITS.find((one) => one.id === id)?.ability[ability] ?? 0), trade === ability ? 0.5 : 0);
    const at = half(1.5 + given + (ability === schooling.field ? SCHOOL_LEVELS.indexOf(schooling.level) * 0.5 : 0));
    return { ability, at, upTo: half(at + 1) };
  });
  return {
    abilities, fameStars, cash: Math.max(0, cash - cost), salaryM: salary, livingM: 2_000_00, contacts, points,
    difficulty: points <= 25 ? 'hard' : points < 75 ? 'normal' : 'easy',
  };
}

export function sampleProblems({ firstName, lastName, age, character }: PlayerSetup): CreationProblem[] {
  const found: CreationProblem[] = firstName === '' || lastName === '' ? [{ why: 'name' }] : [];
  if (character === undefined) return found;
  const { family, trade, schooling: { level }, traits } = character, { minAge, cost } = SCHOOLS[level], { cash, tradeStars } = FAMILIES[family];
  if ((trade === null) !== (tradeStars === 0)) found.push({ why: 'trade' });
  if (age < minAge) found.push({ why: 'tooYoung', level, minAge });
  if (cost > cash) found.push({ why: 'cannotPay', level, cost, cash });
  const [least, most] = HOW_MANY_TRAITS;
  if (traits.length < least || traits.length > most) found.push({ why: 'howManyTraits', least, most });
  return found;
}
