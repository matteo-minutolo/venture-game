/** What the player and somebody have lived together, by year: it stays even when nothing of it weighs any more. */
import type { LifePerson, MomentView } from '../../../engine/viewTypes';
import { lifeCardText } from '../../../i18n/lifeEvents';
import { dayText, moments as t } from '../../../i18n/relations';

type Who = Pick<LifePerson, 'firstName' | 'lastName' | 'sex'>;

/** Its title, and how it ended; null for a card without words. */
export function wordsOf(moment: MomentView, person: Who): { title: string; said: string | undefined } | null {
  if ('day' in moment) return dayText(moment, person);
  const words = lifeCardText(moment.cardId, { person, company: moment.companyName });
  if (words === null) return null;
  const ending = words.options[moment.option]?.[moment.result];
  return { title: words.title, said: moment.mine ? ending : [t.unanswered, ending].filter(Boolean).join(' ') };
}

export function MomentList({ person, moments }: { person: Who; moments: readonly MomentView[] }) {
  return (
    <ul className="moments" data-testid="moments">
      {moments.map((moment) => {
        const words = wordsOf(moment, person);
        if (words === null) return null;
        return (
          <li key={`${moment.dateIso} ${'day' in moment ? moment.day : moment.cardId}`}>
            <span className="num moment-year">{moment.year}</span>
            <span>{words.title} <span className="quiet">{words.said}</span></span>
          </li>
        );
      })}
    </ul>
  );
}
