import type { ReactNode } from 'react';
import type { DecisionsView, MotionView, RoundView } from '../../engine/viewTypes';
import { fmtDate, fmtMoney, fmtPct } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { DividendVotes } from '../components/DividendVotes';
import { Link } from '../components/Link';
import { Acquirer } from '../components/MotionCard';
import { OpenMotions } from '../components/OpenMotions';
import { Panel } from '../components/Panel';
import { daysLeft } from '../components/RoundTerms';
import { Segmented } from '../components/Segmented';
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
        {m.body === 'board' && m.heads === null ? (
          // Of a board where the player had no seat they are told how it ended, not how it went;
          // what came to nothing nobody decided.
          m.status === 'void' ? t.boardVoid : t.boardDecided
        ) : (
          <>
            {fill(t.yes, { share: fmtPct(m.yesShare) })}, {fill(t.no, { share: fmtPct(m.noShare) }).toLowerCase()}.{' '}
            {t.myVote[m.myVote ?? 'none']}.
          </>
        )}
      </p>
      {m.heldForBoardVote && <p className="quiet">{t.heldForBoardVote}</p>}
      {m.voidWhy !== null && <p className="motion-void">{t.voidWhy[m.voidWhy]}</p>}
    </li>
  );
}

/** Open rounds of the player's companies that wait for them. */
function OpenRounds({ rounds }: { rounds: RoundView[] }) {
  return (
    <Panel title={t.rounds} testId="open-rounds">
      <p className="quiet">{t.roundsLead}</p>
      <ul className="recent">
        {rounds.map((r) => (
          <li key={r.id}>
            <div>
              <Link to="company" params={{ companyId: r.companyId }} className="company-link">
                {r.companyName}
              </Link>
            </div>
            <Link to="company" params={{ companyId: r.companyId }}>
              {t.toRound}
            </Link>
            <p className="quiet num">
              {fill(t.myPart, { amount: fmtMoney(r.myPreemption) })},{' '}
              {fill(t.closesOn, { date: fmtDate(r.closesIso), left: daysLeft(r.daysLeft) })}
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const THRESHOLDS = Object.entries(t.thresholds).map(([value, label]) => ({ value, label }));

/** When time stops by itself. */
function PauseSettings({ on, threshold }: { on: boolean; threshold: number }) {
  const run = useStore((s) => s.run);
  return (
    <div className="pause-settings">
      <label className="check">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => void run({ c: 'setAutoPause', on: e.target.checked })}
          // After a click of the mouse Space must start time again, not untick the box unseen.
          onClick={(e) => e.detail > 0 && e.currentTarget.blur()}
        />
        {t.autoPause}
      </label>
      {on && (
        <div className="pause-threshold" title={t.thresholdHelp}>
          <span className="helped">{t.threshold}</span>
          <Segmented
            label={t.threshold}
            options={THRESHOLDS}
            value={String(threshold)}
            onChange={(value) => void run({ c: 'setPauseThreshold', stake: Number(value) })}
          />
        </div>
      )}
    </div>
  );
}

/** The votes of the shareholders in the player's companies: those to come and those just closed. */
export function Decisions() {
  const { answer, failed } = useSimQuery<DecisionsView>('decisions');
  if (answer === null) {
    return <section className="screen page">{failed && <p className="empty">{it.common.failed}</p>}</section>;
  }
  const { recent, rounds, autoPauseOnDecision, pauseThreshold } = answer.value;
  // The items of the boards where the player sits come first: they wait for a head among a few.
  const open = [...answer.value.board, ...answer.value.open];
  return (
    <section className="screen page">
      <header className="company-head decisions-head">
        <div>
          <h1>{t.title}</h1>
          <p className="quiet">{t.lead}</p>
        </div>
        <PauseSettings on={autoPauseOnDecision} threshold={pauseThreshold} />
      </header>
      {rounds.length > 0 && <OpenRounds rounds={rounds} />}
      <DividendVotes motions={open} />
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
