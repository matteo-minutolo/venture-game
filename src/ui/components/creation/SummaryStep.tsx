/** The last step: the story that comes out of the choices, each of which can still be changed. */
import type { ReactNode } from 'react';
import type { CharacterPreview } from '../../../engine/creation';
import { creation } from '../../../i18n/creation';
import { fmtMoney, fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { myTraitText } from '../../../i18n/myTraits';
import { parentsOf } from '../../../worker/starts';
import { Stars } from '../Stars';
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

/** As many as they are: who they are is known only once there is a world. */
function Figures({ n }: { n: number }) {
  return (
    <svg className="figures-of-people" width={(n > 2 ? Math.ceil(n / 2) : n) * 17 + 6} height={n > 2 ? 46 : 26} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const [x, y] = n > 2 ? [Math.floor(i / 2) * 17 + 9, (i % 2) * 21] : [i * 17 + 9, 1];
        return <path key={i} d={`M${x} ${y + 2}a4 4 0 1 0 .01 0zM${x - 7} ${y + 21}c0-6 3-9 7-9s7 3 7 9z`} />;
      })}
    </svg>
  );
}

export function SummaryStep({ choice, preview, onGo }: { choice: Choice; preview: CharacterPreview; onGo(step: Step): void }) {
  const { family, trade, schooling, sex, traits, age } = choice;
  const { cash, contacts, difficulty, abilities } = preview;
  // What they could become counts between two that are alike today.
  const ranked = [...abilities].sort((a, b) => b.at - a.at || b.upTo - a.upTo);
  const [best, worst] = [ranked[0], ranked.at(-1)];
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
            const words = myTraitText(id, sex);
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
      <div className="summary-two">
        <section className="summary-part" data-testid="known-people">
          <h3>{t.people}</h3>
          <div className="summary-people">
            <Figures n={2} />
            <p><strong>{t.parents}</strong><span className="quiet">{{ alive: t.parentsHelp, maybe: t.parentsMaybe, gone: t.parentsGone }[parentsOf(age)]}</span></p>
          </div>
          {contacts === 0 ? <p className="quiet">{t.noContacts}</p> : (
            <div className="summary-people">
              <Figures n={contacts} />
              <p><strong>{fill(t.contacts, { n: fmtNumber(contacts) })}</strong><span className="quiet">{t.contactsHelp}</span></p>
            </div>
          )}
        </section>
        <section className="summary-part">
          <h3>{t.abilities}</h3>
          {best!.at === worst!.at ? <p>{t.even}</p> : ([[t.best, best!], [t.worst, worst!]] as const).map(([label, { ability, at, upTo }]) => (
            <p key={label} className="summary-ability"><span className="quiet">{label}</span> <strong>{it.career.ability[ability]}</strong> <Stars at={at} upTo={upTo} /></p>
          ))}
        </section>
      </div>
    </>
  );
}
