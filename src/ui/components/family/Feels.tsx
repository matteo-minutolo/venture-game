/** What somebody of the family thinks of the player, in the words of a family, and what the two have lived together. All of the reasons are on their card. */
import type { Id, Relation } from '../../../engine/types';
import type { LifePerson, PersonView } from '../../../engine/viewTypes';
import { familyPage as t } from '../../../i18n/familyPage';
import { moments, moodText } from '../../../i18n/relations';
import { useSimQuery } from '../../useSimQuery';
import { Link } from '../Link';
import { MomentList } from '../person/Moments';
import { moodOf, OpinionBar, signed } from '../person/Opinion';

export function Feels({ person, relation }: { person: LifePerson & { id: Id }; relation: Relation | 'courted' }) {
  const { answer } = useSimQuery<PersonView | null>('person', person.id);
  const view = answer?.value;
  if (view == null || view.id !== person.id) return null;
  const { opinion } = view;
  return (
    <>
      {opinion !== null && (
        <section className="family-part" data-testid="family-feels">
          <h3>{t.thinks}</h3>
          <p className="family-words">{moodText(opinion.value, moodOf(opinion.value), relation)}.</p>
          <p className="family-feels"><span className="num">{signed(opinion.value)}</span> <OpinionBar value={opinion.value} /> <Link to="person" params={{ personId: person.id }}>{t.reasons}</Link></p>
        </section>
      )}
      {view.moments.length > 0 && (
        <section className="family-part">
          <h3>{moments.title}</h3>
          <MomentList person={person} moments={view.moments} />
        </section>
      )}
    </>
  );
}
