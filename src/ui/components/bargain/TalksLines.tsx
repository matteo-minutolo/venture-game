/** What has come of bargaining, told where somebody is looked for: who has left, and until when; and on the card of each, what they have come to. */
import type { Id, SoughtPost } from '../../../engine/types';
import type { TalksShutView, TalksView } from '../../../engine/viewTypes';
import { bargain as t } from '../../../i18n/bargain';
import { fmtDate, fmtNames } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { useSimQuery } from '../../useSimQuery';
import { termsText } from './terms';
import './bargain.css';

const companyOf = (post: SoughtPost): Id | null => ('companyId' in post ? post.companyId : null);

/** Of all that was talked about for that company, or of founding one (null): whoever has left hears nothing of any of its posts. */
export function TalksShut({ companyId }: { companyId: Id | null }) {
  const gone = (useSimQuery<TalksShutView[]>('talksShut').answer?.value ?? []).filter(({ post }) => companyOf(post) === companyId);
  if (gone.length === 0) return null;
  const dates = [...new Set(gone.map(({ untilIso }) => untilIso))].sort();
  return (
    <p className="quiet talks-shut" data-testid="talks-shut" data-told tabIndex={-1}>
      {dates.map((date) => {
        const names = [...new Set(gone.filter(({ untilIso }) => untilIso === date).map(({ person }) => person.name))];
        return fill(names.length === 1 ? t.gone.one : t.gone.many, { names: fmtNames(names), date: fmtDate(date) });
      }).join(' ')}
    </p>
  );
}

/** Beside what somebody asks, if it is what they have come to. */
export const AgreedTag = ({ isAgreed }: { isAgreed?: true }) => (isAgreed === true ? <span className="agreed-tag">{t.tag}</span> : null);

/** On their card; nothing of who has never been bargained with. */
export function TalksWith({ personId }: { personId: Id }) {
  const isOfThem = ({ person }: { person: { id: Id } }) => person.id === personId;
  const table = (useSimQuery<TalksView[]>('talks').answer?.value ?? []).filter(isOfThem), gone = (useSimQuery<TalksShutView[]>('talksShut').answer?.value ?? []).filter(isOfThem);
  if (table.length + gone.length === 0) return null;
  const { onTable, newCompany, gone: left } = t.card;
  return (
    <div className="person-talks" data-testid="talks-with" data-told tabIndex={-1}>
      {table.map(({ companyName, theirs, untilIso }, i) => <p key={`t${i}`}>{fill(onTable, { company: companyName ?? newCompany, terms: termsText(theirs), until: fill(t.until, { date: fmtDate(untilIso) }) })}</p>)}
      {gone.map(({ companyName, untilIso }, i) => <p key={`g${i}`}>{fill(left, { company: companyName ?? newCompany, date: fmtDate(untilIso) })}</p>)}
    </div>
  );
}
