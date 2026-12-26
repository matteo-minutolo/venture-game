/** The first step: the ready starts, for who is in a hurry; then the name, the age, where they come from, and their face. */
import { creation } from '../../../i18n/creation';
import { fmtMoney } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { AGE, NAME_LENGTH, PLACES, previewOf, START_OPTIONS } from '../../../worker/starts';
import { Segmented } from '../Segmented';
import { isReady, proposed, randomName, readyAt, setupOf } from './draft';
import type { Choice, Choose, Draft } from './draft';
import { FaceEditor } from './FaceEditor';
import { TraitMark } from './marks';
import { Pick } from './Pick';

const t = creation.who;
const g = it.newGame;

function Ready({ choice, choose }: { choice: Choice; choose: Choose }) {
  return (
    <fieldset className="ready">
      <legend>{creation.ready.label} <span className="quiet">{creation.ready.help}</span></legend>
      <div>
        {START_OPTIONS.map(({ start }) => {
          const written = readyAt(start, choice.age);
          const { cash, difficulty } = previewOf(setupOf({ ...choice, ...written }));
          return (
            <Pick
              key={start} name="ready" className="ready-start" testId={`start-${start}`} checked={choice.start === start && isReady(choice, start)}
              onChoose={() => choose(written)}
            >
              <strong>{g.starts[start].name}</strong>
              <span className="ready-traits">{written.traits.map((id) => <TraitMark key={id} id={id} size={16} />)}</span>
              <span className="ready-cash num">{fmtMoney(cash)}</span>
              <span className={`ready-difficulty ${difficulty}`}>{creation.difficulty[difficulty]}</span>
            </Pick>
          );
        })}
      </div>
    </fieldset>
  );
}

interface Props { draft: Draft; choose: Choose; onPage(page: number): void }

export function WhoStep({ draft, choose, onPage }: Props) {
  const choice = draft.now;
  const { sex, age, place } = choice;
  const field = (key: 'firstName' | 'lastName') => (
    <label className="who-field">
      <span>{g[key]}</span>
      <input
        value={choice[key]} maxLength={NAME_LENGTH} autoComplete="off" aria-invalid={choice[key].trim() === ''}
        onFocus={(e) => e.target.select()} onChange={(e) => choose({ [key]: e.target.value, isOwnName: true }, key)}
      />
    </label>
  );
  return (
    <>
      <Ready choice={choice} choose={choose} />
      <div className="who">
        {field('firstName')}
        {field('lastName')}
        <button type="button" className="control dice" title={t.randomName} aria-label={t.randomName} onClick={() => choose({ ...randomName(sex), isOwnName: false }, 'dice')}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <rect x="2" y="2" width="14" height="14" rx="3" /><circle cx="6" cy="6" r="1.300" /><circle cx="12" cy="12" r="1.300" /><circle cx="9" cy="9" r="1.300" />
          </svg>
        </button>
        <div className="who-field">
          <span>{g.sex}</span>
          <Segmented
            label={g.sex} options={[{ value: 'f', label: g.sexes.f }, { value: 'm', label: g.sexes.m }]} value={sex}
            onChange={(to) => to !== sex && choose({ sex: to })}
          />
        </div>
        <label className="who-field who-place">
          <span>{t.place}</span>
          <select value={place} onChange={(e) => choose({ place: Number(e.target.value) }, 'place')}>
            {PLACES.map((name, i) => <option key={name} value={i}>{name}</option>)}
          </select>
        </label>
        <label className="who-field who-age">
          <span>{g.age}</span>
          <input
            type="range" min={AGE.min} max={AGE.max} value={age} aria-valuetext={fill(t.years, { n: String(age) })}
            onChange={(e) => choose({ age: Number(e.target.value) }, 'age')}
          />
          <output className="num" aria-hidden="true">{age}</output>
        </label>
      </div>
      <FaceEditor look={choice.look} sex={sex} age={age} faces={proposed(draft.faces, draft.page)} page={draft.page} choose={choose} onPage={onPage} />
    </>
  );
}
