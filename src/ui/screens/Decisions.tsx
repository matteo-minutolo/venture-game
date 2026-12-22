import type { ReactNode } from 'react';
import type { DecisionsView, MotionView } from '../../engine/viewTypes';
import { fmtDate, fmtMoney, fmtPct } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { Link } from '../components/Link';
import { Acquirer } from '../components/MotionCard';
import { OpenMotions } from '../components/OpenMotions';
import { Panel } from '../components/Panel';
import { Sentence } from '../components/Sentence';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';

const t = it.decisions;

/** The terms that were voted, if they are more than the kind itself says. */
function termsOf({ summary }: MotionView): ReactNode {
  const { pricePerShare, targetAmount, total } = summary;
  if (pricePerShare !== undefined) {
    const words = { acquirer: <Acquirer summary={summary} />, price: fmtMoney(Number(pricePerShare)) };
    return <Sentence template={t.offered} words={words} />;
  }
  const amount = targetAmount ?? total;
  return amount === undefined ? null : fmtMoney(Number(amount));
}

function RecentMotion({ motion: m }: { motion: MotionView }) {
  const terms = termsOf(m);
  if (m.status === 'open') return null;
  return (
    <li data-testid="recent-motion">
      <div>
        <Link to="company" params={{ companyId: m.companyId }} className="company-link">
          {m.companyName}
        </Link>{' '}
        {t.motion[m.kind].title}
        {terms !== null && <span className="quiet num"> ({terms})</span>}
      </div>
      <span className={`tag tag-${m.status}`}>{t.status[m.status]}</span>
      <p className="quiet num">
        {m.resolvedIso !== null && `${fill(t.closedOn, { date: fmtDate(m.resolvedIso) })}. `}
        {fill(t.yes, { share: fmtPct(m.yesShare) })}, {fill(t.no, { share: fmtPct(m.noShare) }).toLowerCase()}.{' '}
        {t.myVote[m.myVote ?? 'none']}.
      </p>
      {m.status === 'void' && <p className="motion-void">{t.voidWhy}</p>}
    </li>
  );
}

/** The votes of the shareholders in the player's companies: those to come and those just closed. */
export function Decisions() {
  const run = useStore((s) => s.run);
  const { answer, failed } = useSimQuery<DecisionsView>('decisions');
  if (answer === null) {
    return <section className="screen page">{failed && <p className="empty">{it.common.failed}</p>}</section>;
  }
  const { open, recent, autoPauseOnDecision } = answer.value;
  return (
    <section className="screen page">
      <header className="company-head decisions-head">
        <div>
          <h1>{t.title}</h1>
          <p className="quiet">{t.lead}</p>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={autoPauseOnDecision}
            onChange={(e) => void run({ c: 'setAutoPause', on: e.target.checked })}
            // After a click of the mouse Space must start time again, not untick the box unseen.
            onClick={(e) => e.detail > 0 && e.currentTarget.blur()}
          />
          {t.autoPause}
        </label>
      </header>
      <OpenMotions title={t.toDecide} motions={open} empty={t.noneOpen} />
      <Panel title={t.recent} testId="recent-motions">
        {recent.length === 0 ? (
          <p className="quiet">{t.noneRecent}</p>
        ) : (
          <ul className="recent">
            {recent.map((m) => (
              <RecentMotion key={m.id} motion={m} />
            ))}
          </ul>
        )}
      </Panel>
    </section>
  );
}
