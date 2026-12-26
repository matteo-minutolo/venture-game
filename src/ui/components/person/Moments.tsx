/** What the player and somebody have lived together, by year: it stays even when nothing of it weighs any more. */
import type { LifePerson, MomentView } from '../../../engine/viewTypes';
import { lifeCardText } from '../../../i18n/lifeEvents';
import { moments as t } from '../../../i18n/relations';

export function MomentList({ person, moments }: { person: Pick<LifePerson, 'firstName' | 'lastName' | 'sex'>; moments: readonly MomentView[] }) {
  return (
    <ul className="moments" data-testid="moments">
      {moments.map(({ year, dateIso, cardId, option, mine, companyName }) => {
        const words = lifeCardText(cardId, { person, company: companyName });
        if (words === null) return null;
        return (
          <li key={`${dateIso} ${cardId}`}>
            <span className="num moment-year">{year}</span>
            <span>{words.title} <span className="quiet">{mine ? words.options[option]?.label : t.unanswered}</span></span>
          </li>
        );
      })}
    </ul>
  );
}
