/** What something in the life of the player has left behind: whom they have met, and what has really changed. */
import type { ReactNode } from 'react';
import type { LifeChange, NewsView } from '../../engine/viewTypes';
import { fill } from '../../i18n/it';
import { changeText, lifeCard as t } from '../../i18n/lifeEvents';
import { myTraitText } from '../../i18n/myTraits';
import { useMySex, useTraitsReach } from '../reach';
import { TraitMark } from './creation/marks';
import { PersonFace } from './person/Portrait';
import { PersonLink } from './PersonLink';

/** With their face, and the way to their card; the name alone of who is no longer remembered. */
export function Met({ met: { id, name } }: { met: NonNullable<NewsView['met']> }) {
  const [before, after] = fill(t.met, { name: '|' }).split('|');
  return (
    <span className="life-met" data-testid="life-met">
      {id !== null && <PersonFace id={id} name={name} size="row" />}
      <span>{before}{id === null ? name : <PersonLink id={id} name={name} />}{after}</span>
    </span>
  );
}

/** On a square of 24, in one line of brass like the traits. */
const MARKS: Record<Exclude<LifeChange['what'], 'trait' | 'full'>, string> = {
  esteem: 'M12 20C6 15.500 3 12.500 3 8.800A4.600 4.600 0 0 1 12 7.300a4.600 4.600 0 0 1 9 1.500C21 12.500 18 15.500 12 20z',
  close: 'M8.500 7.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM15.500 7.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 20c.5-3 2.500-4.500 5.500-4.500 1.500 0 2.700.4 3.500 1.200.8-.8 2-1.200 3.500-1.200 3 0 5 1.500 5.500 4.500',
  fame: 'M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.8z',
  followers: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c.4-4 2.800-6 6.500-6s6.100 2 6.500 6M16 4.600a3.200 3.200 0 0 1 0 6M18 14.600c2.200.7 3.300 2.500 3.500 5.400',
  known: 'M4 10v4h3l6 4V6L7 10zM16.500 9a4 4 0 0 1 0 6M18.800 6.500a7.500 7.500 0 0 1 0 11',
  belief: 'M5 12.500l4.500 4.500L19 7',
  learn: 'M12 6.500C10 5 7 4.500 3.500 5v13.500c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20',
};

function Line({ mark, way, children }: { mark: ReactNode; way: 'up' | 'down' | 'new'; children: ReactNode }) {
  return <li className={`life-change change-${way}`}>{mark} <span>{children}</span></li>;
}

/** Each with its mark; `name` of whom it is about. */
export function Changes({ changed, name }: { changed: readonly LifeChange[]; name: string | null }) {
  const sex = useMySex();
  const reach = useTraitsReach() ?? 'world';
  return (
    <ul className="life-changes" aria-label={t.changed} data-testid="life-changes">
      {changed.map((change, i) => {
        if (change.what === 'trait') {
          const words = sex === null ? null : myTraitText(change.trait, sex, reach);
          return words !== null && <Line key={i} way="new" mark={<TraitMark id={change.trait} size={18} />}>{changeText(change, words.name)}</Line>;
        }
        // Whoever it was about may no longer be known.
        if ((change.what === 'esteem' || change.what === 'close' || change.what === 'full') && name === null) return null;
        return (
          <Line key={i} way={change.what === 'full' || change.by > 0 ? 'up' : 'down'} mark={<svg className="trait-mark" width={18} height={18} viewBox="0 0 24 24" aria-hidden="true"><path d={MARKS[change.what === 'full' ? 'esteem' : change.what]} /></svg>}>
            {changeText(change, name ?? '')}
          </Line>
        );
      })}
    </ul>
  );
}
