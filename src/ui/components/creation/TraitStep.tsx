/** The traits by pairs of opposites, of which one at most is taken; what each gives and what it costs weigh the same on the page. */
import type { TraitId } from '../../../engine/types';
import { creation } from '../../../i18n/creation';
import { fill, it } from '../../../i18n/it';
import { myTraitText } from '../../../i18n/myTraits';
import { abilitiesOf, MOST_TRAITS, PAIRS, withTrait } from './draft';
import { TraitMark } from './marks';

const t = creation.traits;

interface Props {
  traits: readonly TraitId[];
  sex: 'm' | 'f';
  choose(part: { traits: TraitId[] }): void;
  /** In a game begun before characters there are fewer, and none changes what one can do (`reach`). */
  pairs?: readonly (readonly [TraitId, TraitId])[];
  most?: number;
  reach?: 'world' | 'player';
}

function Trait({ id, traits, sex, choose, most = MOST_TRAITS, reach = 'world' }: Omit<Props, 'pairs'> & { id: TraitId }) {
  const words = myTraitText(id, sex, reach);
  if (words === null) return null;
  const isChosen = traits.includes(id), next = withTrait(traits, id, most);
  return (
    <label className={`pick trait${isChosen ? ' chosen' : ''}${next === null ? ' out-of-reach' : ''}`} title={next === null ? fill(t.full, { most: String(most) }) : undefined}>
      <input type="checkbox" checked={isChosen} disabled={next === null} aria-label={words.name} aria-describedby={`trait-${id}`} onChange={() => next !== null && choose({ traits: next })} />
      <TraitMark id={id} size={30} />
      <span className="trait-name">
        <strong>{words.name}</strong>
        {reach === 'world' && abilitiesOf(id).map(({ ability, isMore }) => {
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

export function TraitStep({ pairs = PAIRS, ...props }: Props) {
  const { traits, sex, choose, most = MOST_TRAITS } = props;
  const isFull = traits.length >= most;
  return (
    <>
      <div className="trait-slots">
        <ul aria-label={t.chosen}>
          {Array.from({ length: most }, (_, i) => {
            const id = traits[i];
            const name = id === undefined ? '' : myTraitText(id, sex)?.name ?? id;
            return id === undefined ? <li key={i} className="trait-free">{t.slot}</li> : (
              <li key={id}>
                <button type="button" aria-label={fill(t.remove, { name })} title={fill(t.remove, { name })} onClick={() => choose({ traits: traits.filter((one) => one !== id) })}>
                  <TraitMark id={id} size={20} /> {name} <span aria-hidden="true">×</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="quiet" role="status">{isFull ? fill(t.full, { most: String(most) }) : fill(t.count, { n: String(traits.length), most: String(most) })}</p>
      </div>
      <div className="trait-pairs" role="group" aria-label={t.label}>
        {pairs.map(([one, other]) => (
          <div key={one} className="trait-pair">
            <Trait id={one} {...props} />
            <span className="trait-or" aria-hidden="true">{t.or}</span>
            <Trait id={other} {...props} />
          </div>
        ))}
      </div>
    </>
  );
}
