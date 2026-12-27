import type { CharacterView } from '../../engine/viewTypes';
import { estatePage } from '../../i18n/estatePage';
import { fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import type { Speed } from '../../worker/protocol';
import { RUNNING_SPEEDS } from '../shortcuts';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';
import { owedOf } from './estate/Due';
import { moneyText } from './estate/words';
import { EstimateText } from './EstimateText';
import { Link } from './Link';
import { Money } from './Money';
import { SaveButton } from './SaveStatus';

/** One to four chevrons, more for faster. */
function SpeedIcon({ level }: { level: number }) {
  return (
    <svg width={4 + level * 5} height="10" viewBox={`0 0 ${4 + level * 5} 10`} aria-hidden="true">
      {Array.from({ length: level }, (_, i) => (
        <path key={i} d={`M${1 + i * 5} 1l5 4-5 4z`} />
      ))}
    </svg>
  );
}

function SpeedControls() {
  const speed = useStore((s) => s.speed);
  const setSpeed = useStore((s) => s.setSpeed);
  const button = (value: Speed, label: string, key: string, icon: React.ReactNode) => (
    <button
      key={value}
      type="button"
      aria-pressed={speed === value}
      title={fill(it.topBar.shortcut, { key })}
      onClick={() => setSpeed(value)}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <div className="speeds" role="group" aria-label={it.topBar.speed}>
      {button(0, it.topBar.pause, it.topBar.space, (
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M1 1h3v8H1zM6 1h3v8H6z" />
        </svg>
      ))}
      {RUNNING_SPEEDS.map((value, i) =>
        button(value, it.topBar.speeds[value], String(i + 1), <SpeedIcon level={i + 1} />),
      )}
    </div>
  );
}

function ObserverBadge() {
  return (
    <span className="observer" title={it.topBar.observerHelp}>
      <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden="true">
        <path d="M1 5c3.5-5.3 10.5-5.3 14 0-3.5 5.3-10.5 5.3-14 0z" />
        <circle cx="8" cy="5" r="2" />
      </svg>
      {it.topBar.observer}
    </span>
  );
}

/** What the player has, always in sight. */
function PlayerPurse() {
  const header = useStore((s) => s.header);
  const { answer } = useSimQuery<CharacterView | null>('character');
  if (header === null) return null;
  const { cash, netWorth, pendingDecisions } = header;
  const owed = answer?.value?.taxDue === undefined ? null : owedOf(answer.value.taxDue);
  const wasInTheRed = (answer?.value?.negativeMonths ?? 0) > 0;
  const notifications = pendingDecisions === 1
    ? it.topBar.notificationsOne
    : fill(it.topBar.notifications, { n: fmtNumber(pendingDecisions) });
  return (
    <div className="purse">
      {(cash < 0 || wasInTheRed) && (
        <Link to="overview" className="red-flag">
          {cash < 0 ? it.topBar.inTheRed : it.topBar.cashAlarm}
        </Link>
      )}
      <dl>
        <div>
          <dt>{it.topBar.cash}</dt>
          <dd data-testid="cash" className={cash < 0 ? 'loss' : undefined}>
            <Money value={cash} />
          </dd>
        </div>
        <div>
          <dt>{it.topBar.netWorth}</dt>
          <dd data-testid="net-worth">
            <EstimateText value={netWorth} />
          </dd>
        </div>
        {owed !== null && (
          <div className="purse-owed" title={fill(estatePage.due.owedHelp, owed.words)}>
            <dt>{estatePage.due.owed}</dt>
            <dd data-testid="owed" className="num">{moneyText(owed.left)}</dd>
          </div>
        )}
      </dl>
      <Link to="decisions" className={pendingDecisions > 0 ? 'bell on' : 'bell'} label={notifications}>
        <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true">
          <path d="M8 1.5a4.8 4.8 0 00-4.8 4.8c0 4.5-1.7 6-1.7 6h13s-1.7-1.5-1.7-6A4.8 4.8 0 008 1.5zM6.3 15a1.8 1.8 0 003.4 0" />
        </svg>
        <span className="num">{fmtNumber(pendingDecisions)}</span>
      </Link>
    </div>
  );
}

export function TopBar() {
  const dateIso = useStore((s) => s.header?.dateIso);
  const paused = useStore((s) => s.speed === 0);
  const hasRun = useStore((s) => s.hasRun);
  const hasPlayer = useStore((s) => s.hasPlayer);
  const firstHint = hasPlayer ? it.topBar.playerHint : it.topBar.hint;
  const hint = hasRun ? it.topBar.paused : firstHint;
  return (
    <header className="top">
      <div className={paused ? 'date paused' : 'date'}>
        <span data-testid="date">{dateIso === undefined ? '' : fmtDate(dateIso)}</span>
      </div>
      <SpeedControls />
      <p className="top-hint" role="status">
        {paused && hint}
      </p>
      <SaveButton />
      {hasPlayer ? <PlayerPurse /> : <ObserverBadge />}
    </header>
  );
}
