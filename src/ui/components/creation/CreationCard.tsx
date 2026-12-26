/** Who the player is becoming: always in sight, and changed by every choice. */
import type { CharacterPreview } from '../../../engine/creation';
import { creation } from '../../../i18n/creation';
import { fmtMoney, fmtNumber, fmtStars } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { traitText } from '../../../i18n/traits';
import { PLACES, previewOf } from '../../../worker/starts';
import { outfitFor } from '../person/view';
import { Stars } from '../Stars';
import { leaningOf, setupOf } from './draft';
import type { Choice } from './draft';
import { LivePortrait } from './LivePortrait';
import { TraitMark } from './marks';
import { studiesText } from './problems';

const t = creation.card;

interface Seen { at: number; upTo?: number; leaning?: number }

/**
 * What has changed since the step was opened: what they can do; or else how far they may go; or else that something has, by less
 * than the stars show. Nothing if nothing has.
 */
function Change({ before, now }: { before: Seen; now: Seen }) {
  const by = (key: keyof Seen) => (now[key] ?? 0) - (before[key] ?? 0);
  const what = (['at', 'upTo', 'leaning'] as const).find((key) => by(key) !== 0);
  if (what === undefined) return null;
  const isMore = by(what) > 0, n = fmtStars(Math.abs(by(what)));
  const help = what === 'leaning' ? t.littleHelp : fill(what === 'at' ? (isMore ? t.more : t.less) : isMore ? t.farther : t.nearer, { n });
  return (
    <span className={isMore ? 'card-change gain num' : 'card-change loss num'} title={help}>
      {what === 'upTo' && `${t.upTo} `}
      <span aria-hidden="true">{isMore ? '▲' : '▼'}</span> {what === 'leaning' ? t.little : `${isMore ? '+' : '−'}${n}`}
    </span>
  );
}

/** Where a name would cover the face it is written smaller. */
const LONG = 24, VERY_LONG = 40;

interface Props {
  choice: Choice;
  preview: CharacterPreview;
  /** As they were when the step was opened. */
  before: Choice;
}

export function CreationCard({ choice, preview, before }: Props) {
  const { firstName, lastName, sex, age, place, look, family, schooling, traits } = choice;
  const name = `${firstName.trim()} ${lastName.trim()}`.trim();
  const { abilities, fameStars, cash, salaryM, livingM, contacts, difficulty } = preview;
  const past = previewOf(setupOf(before));
  const size = name.length > VERY_LONG ? ' very-long' : name.length > LONG ? ' long' : '';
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
            return <li key={id}><TraitMark id={id} size={20} /> <span>{name}</span></li>;
          })}
        </ul>
        <div className="card-who">
          <p className={`card-name${size}`} data-testid="card-name">{name === '' ? t.noName : name}</p>
          <p>{[fill(creation.who.years, { n: String(age) }), PLACES[place], creation.ofFamily[family]].filter(Boolean).join(' · ')}</p>
          <p className="quiet">{studiesText(schooling)}</p>
        </div>
      </div>
      <ul className="card-abilities" title={t.starsHelp} data-testid="card-abilities">
        {abilities.map(({ ability, at, upTo }, i) => (
          <li key={ability}>
            <span>{it.career.ability[ability]}</span>
            <Stars at={at} upTo={upTo} />
            <Change before={{ ...past.abilities[i]!, leaning: leaningOf(before, ability) }} now={{ at, upTo, leaning: leaningOf(choice, ability) }} />
          </li>
        ))}
        <li className="card-fame">
          <span>{t.fame}</span>
          <Stars at={fameStars} />
          <Change before={{ at: past.fameStars }} now={{ at: fameStars }} />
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
