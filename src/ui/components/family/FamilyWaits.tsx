/** On the page of the decisions: that something waits at home, where it is answered. */
import { familyPage as t } from '../../../i18n/familyPage';
import { fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { useStore } from '../../store';
import { Link } from '../Link';
import './familyWaits.css';

export function FamilyWaits() {
  const n = useStore((s) => s.header?.pendingFamily ?? 0);
  if (n === 0) return null;
  return (
    <div className="family-waiting" data-testid="family-waiting">
      <p>{n === 1 ? t.noticeOne : fill(t.notices, { n: fmtNumber(n) })}</p>
      <Link to="family" className="control">{t.toFamily}</Link>
    </div>
  );
}
