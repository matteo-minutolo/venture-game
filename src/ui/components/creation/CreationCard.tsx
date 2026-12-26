/** Who the player is becoming: always in sight, and changed by every choice. */
import type { CharacterPreview } from '../../../engine/creation';
import { creation } from '../../../i18n/creation';
import { fmtMoney, fmtNumber, fmtStars } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { traitText } from '../../../i18n/traits';
import { PLACES } from '../../../worker/starts';
import { outfitFor } from '../person/view';
import { Stars } from '../Stars';
import type { Choice } from './draft';
import { LivePortrait } from './LivePortrait';
import { TraitMark } from './marks';
import { studiesText } from './problems';

const t = creation.card;

/** What has changed since the step was opened; nothing if it has not. */
function Change({ from, to }: { from: number; to: number }) {
  if (from === to) return null;
  const isMore = to > from, n = fmtStars(Math.abs(to - from));
  return (
    <span className={isMore ? 'card-change gain num' : 'card-change loss num'} title={fill(isMore ? t.more : t.less, { n })}>
      <span aria-hidden="true">{isMore ? '▲' : '▼'}</span> {isMore ? '+' : '−'}{n}
    </span>
  );
}

interface Props { choice: Choice; preview: CharacterPreview; before: CharacterPreview }

export function CreationCard({ choice, preview, before }: Props) {
  const { firstName, lastName, sex, age, place, look, family, schooling, traits } = choice;
  const name = `${firstName.trim()} ${lastName.trim()}`.trim();
  const { abilities, fameStars, cash, salaryM, livingM, contacts, difficulty } = preview;
  const monthly = (amount: number) => (amount === 0 ? it.newGame.noSalary : fill(it.newGame.perMonth, { amount: fmtMoney(amount) }));
  return (
    <aside className="creation-card" aria-label={t.label} data-testid="creation-card">
      <div className="card-face">
        <LivePortrait look={look} sex={sex} age={age} size="page" {...outfitFor(cash)} />
        <p className={`card-difficulty ${difficulty}`} data-testid="card-difficulty">
          <span>{t.difficulty}</span> {creation.difficulty[difficulty]}
        </p>
        <ul className="card-traits" aria-label={creation.traits.chosen}>
          {traits.map((id) => {
            const name = traitText(id, sex)?.name ?? id;
            return <li key={id} title={name}><TraitMark id={id} size={22} /><span className="creation-unseen">{name}</span></li>;
          })}
        </ul>
        <div className="card-who">
          <p className="card-name" data-testid="card-name">{name === '' ? t.noName : name}</p>
          <p>{[fill(creation.who.years, { n: String(age) }), PLACES[place], creation.families[family]].filter(Boolean).join(' · ')}</p>
          <p className="quiet">{studiesText(schooling)}</p>
        </div>
      </div>
      <ul className="card-abilities" title={t.starsHelp} data-testid="card-abilities">
        {abilities.map(({ ability, at, upTo }, i) => (
          <li key={ability}>
            <span>{it.career.ability[ability]}</span>
            <Stars at={at} upTo={upTo} />
            <Change from={before.abilities[i]!.at} to={at} />
          </li>
        ))}
        <li className="card-fame">
          <span>{t.fame}</span>
          <Stars at={fameStars} />
          <Change from={before.fameStars} to={fameStars} />
        </li>
      </ul>
      <dl className="card-facts">
        <div><dt>{t.cash}</dt><dd className="num" data-testid="card-cash">{fmtMoney(cash)}</dd></div>
        <div><dt>{t.contacts}</dt><dd className="num">{contacts === 0 ? creation.family.contactsNone : fmtNumber(contacts)}</dd></div>
        <div><dt>{t.salary}</dt><dd className="num">{monthly(salaryM)}</dd></div>
        <div><dt>{t.living}</dt><dd className="num">{monthly(livingM)}</dd></div>
      </dl>
    </aside>
  );
}
