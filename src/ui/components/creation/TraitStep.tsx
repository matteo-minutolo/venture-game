/** The fourth step: two to four traits, one of each pair of opposites at most; what each gives and what it costs weigh the same on the page. */
import type { TraitId } from '../../../engine/types';
import { creation } from '../../../i18n/creation';
import { fill, it } from '../../../i18n/it';
import { traitText } from '../../../i18n/traits';
import { abilitiesOf, MOST_TRAITS, PAIRS, withTrait } from './draft';
import type { Choice, Choose } from './draft';
import { TraitMark } from './marks';

const t = creation.traits;

function Trait({ id, choice: { traits, sex }, choose }: { id: TraitId; choice: Choice; choose: Choose }) {
  const words = traitText(id, sex);
  if (words === null) return null;
  const isChosen = traits.includes(id), next = withTrait(traits, id);
  return (
    <label className={`pick trait${isChosen ? ' chosen' : ''}${next === null ? ' out-of-reach' : ''}`} title={next === null ? fill(t.full, { most: String(MOST_TRAITS) }) : undefined}>
      <input type="checkbox" checked={isChosen} disabled={next === null} aria-label={words.name} aria-describedby={`trait-${id}`} onChange={() => next !== null && choose({ traits: next })} />
      <TraitMark id={id} size={30} />
      <span className="trait-name">
        <strong>{words.name}</strong>
        {abilitiesOf(id).map(({ ability, isMore }) => {
          const name = it.career.ability[ability];
          return (
            <span key={ability} className={isMore ? 'trait-ability gain' : 'trait-ability loss'} title={fill(isMore ? t.more : t.less, { ability: name })}>
              <span aria-hidden="true">{isMore ? '▲' : '▼'}</span> {name}
            </span>
          );
        })}
      </span>
      <span id={`trait-${id}`} className="trait-words">
        <span className="trait-good">{words.good}</span>
        <span className="trait-bad">{words.bad}</span>
      </span>
    </label>
  );
}

export function TraitStep({ choice, choose }: { choice: Choice; choose: Choose }) {
  const { traits, sex } = choice;
  const isFull = traits.length >= MOST_TRAITS;
  return (
    <>
      <div className="trait-slots">
        <ul aria-label={t.chosen}>
          {Array.from({ length: MOST_TRAITS }, (_, i) => {
            const id = traits[i];
            const name = id === undefined ? '' : traitText(id, sex)?.name ?? id;
            return id === undefined ? <li key={i} className="trait-free">{t.slot}</li> : (
              <li key={id}>
                <button type="button" aria-label={fill(t.remove, { name })} title={fill(t.remove, { name })} onClick={() => choose({ traits: traits.filter((one) => one !== id) })}>
                  <TraitMark id={id} size={20} /> {name} <span aria-hidden="true">×</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="quiet" role="status">{isFull ? fill(t.full, { most: String(MOST_TRAITS) }) : fill(t.count, { n: String(traits.length), most: String(MOST_TRAITS) })}</p>
      </div>
      <div className="trait-pairs" role="group" aria-label={t.label}>
        {PAIRS.map(([one, other]) => (
          <div key={one} className="trait-pair">
            <Trait id={one} choice={choice} choose={choose} />
            <span className="trait-or" aria-hidden="true">{t.or}</span>
            <Trait id={other} choice={choice} choose={choose} />
          </div>
        ))}
      </div>
    </>
  );
}
