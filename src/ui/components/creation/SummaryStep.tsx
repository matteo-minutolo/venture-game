/** The last step: the story that comes out of the choices, each of which can still be changed. */
import type { ReactNode } from 'react';
import type { CharacterPreview } from '../../../engine/creation';
import { creation } from '../../../i18n/creation';
import { fmtMoney, fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { traitText } from '../../../i18n/traits';
import type { Choice, Step } from './draft';
import { studiesText } from './problems';
import { HouseMark, SchoolMark, TraitMark } from './marks';

const t = creation.summary;

function Part({ step, onGo, children }: { step: Step; onGo(step: Step): void; children: ReactNode }) {
  const name = creation.steps.names[step]!;
  return (
    <section className="summary-part">
      <header>
        <h3>{name}</h3>
        <button type="button" className="plain" aria-label={fill(t.changeOf, { step: name })} onClick={() => onGo(step)}>{t.change}</button>
      </header>
      {children}
    </section>
  );
}

export function SummaryStep({ choice, preview, onGo }: { choice: Choice; preview: CharacterPreview; onGo(step: Step): void }) {
  const { family, trade, schooling, sex, traits, age } = choice;
  const { cash, contacts, difficulty } = preview;
  return (
    <>
      <div className="summary-top">
        <p className="summary-story" data-testid="story">
          {fill(creation.family.about[family].story, { trade: creation.family.trades[trade] })}{' '}
          {fill(t.age, { n: String(age), cash: fmtMoney(cash) })}{' '}
          {contacts === 0 ? t.noFriends : fill(t.friends, { n: fmtNumber(contacts) })}
        </p>
        <div className={`summary-difficulty ${difficulty}`}>
          <strong>{fill(t.difficulty, { word: creation.difficulty[difficulty] })}</strong>
          <p>{creation.aboutDifficulty[difficulty]}</p>
        </div>
      </div>
      <div className="summary-two">
        <Part step={1} onGo={onGo}>
          <p className="summary-line"><HouseMark family={family} /> <span>{creation.families[family]}</span></p>
        </Part>
        <Part step={2} onGo={onGo}>
          <p className="summary-line"><SchoolMark level={schooling.level} /> <span>{studiesText(schooling)}</span></p>
        </Part>
      </div>
      <Part step={3} onGo={onGo}>
        <ul className="summary-traits">
          {traits.map((id) => {
            const words = traitText(id, sex);
            return words !== null && (
              <li key={id}>
                <TraitMark id={id} size={30} />
                <strong>{words.name}</strong>
                <span className="trait-words"><span className="trait-good">{words.good}</span><span className="trait-bad">{words.bad}</span></span>
              </li>
            );
          })}
        </ul>
      </Part>
    </>
  );
}
