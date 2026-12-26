/** The third step: how far they have studied, and what. */
import { ABILITIES, SCHOOL_LEVELS } from '../../../engine/types';
import type { Ability, SchoolLevel } from '../../../engine/types';
import { creation } from '../../../i18n/creation';
import { fmtMoney } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { previewOf, problemsOf, SCHOOLS } from '../../../worker/starts';
import { Stars } from '../Stars';
import { setupOf, WHERE } from './draft';
import type { Choice, Choose } from './draft';
import { SchoolMark } from './marks';
import { Pick } from './Pick';
import { problemText } from './problems';

const t = creation.school;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function SchoolStep({ choice, choose }: { choice: Choice; choose: Choose }) {
  const { level, field } = choice.schooling;
  /** What the game would say of those studies; null if they may be chosen. */
  const whyNot = (one: SchoolLevel): string | null => {
    const other = { ...choice, schooling: { level: one, field } };
    const problem = problemsOf(setupOf(other)).find(({ why }) => WHERE[why] === 2);
    // Its name is there already.
    return problem === undefined ? null : capital(problemText(problem, other).replace(`${t.levels[one].name}: `, ''));
  };
  /** What they could do in that subject on the first day, and how far they could go, with those studies. */
  const starsWith = (one: SchoolLevel, ability: Ability) => {
    const seen = previewOf(setupOf({ ...choice, schooling: { level: one, field: ability } })).abilities.find((view) => view.ability === ability)!;
    return { at: seen.at, upTo: seen.upTo };
  };
  return (
    <>
      <fieldset className="schools">
        <legend>{t.level}</legend>
        <div>
          {SCHOOL_LEVELS.map((one) => {
            const { minAge, cost } = SCHOOLS[one];
            return (
              <Pick
                key={one} name="school" className="school" testId={`school-${one}`} checked={one === level} why={whyNot(one)}
                onChoose={() => choose({ schooling: { level: one, field } })}
              >
                <SchoolMark level={one} />
                <strong>{t.levels[one].name}</strong>
                <span>{t.levels[one].what}</span>
                {whyNot(one) === null && <span className="school-stars"><span>{it.career.ability[field]}</span> <Stars {...starsWith(one, field)} /></span>}
                <span className="school-terms num">{fill(t.from, { n: String(minAge) })} · {cost === 0 ? t.free : fill(t.cost, { cost: fmtMoney(cost) })}</span>
              </Pick>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="fields-of-study">
        <legend>{level === 'basic' ? t.fieldBasic : t.field}</legend>
        <div>
          {ABILITIES.map((ability) => (
            <Pick
              key={ability} name="field" className="field-of-study" checked={ability === field}
              onChoose={() => choose({ schooling: { level, field: ability } })}
            >
              <strong>{level === 'basic' ? it.career.ability[ability] : capital(it.career.schoolField[ability])}</strong>
              {level !== 'basic' && <span>{it.career.ability[ability]}</span>}
              <Stars {...starsWith(level, ability)} />
            </Pick>
          ))}
        </div>
      </fieldset>
      <section className="school-leads" data-testid="school-leads">
        <h3>{t.leads}</h3>
        <p>{t.prepares[field]}</p>
        <p className="quiet">{t.later}</p>
      </section>
    </>
  );
}
