import { fmtDate } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import type { Speed } from '../../worker/protocol';
import { RUNNING_SPEEDS } from '../shortcuts';
import { useStore } from '../store';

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

export function TopBar() {
  const dateIso = useStore((s) => s.header?.dateIso);
  const paused = useStore((s) => s.speed === 0);
  const hasRun = useStore((s) => s.hasRun);
  return (
    <header className="top">
      <div className={paused ? 'date paused' : 'date'}>
        <span data-testid="date">{dateIso === undefined ? '' : fmtDate(dateIso)}</span>
      </div>
      <SpeedControls />
      <p className="top-hint" role="status">
        {paused && (hasRun ? it.topBar.paused : it.topBar.hint)}
      </p>
      <span className="observer" title={it.topBar.observerHelp}>
        <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden="true">
          <path d="M1 5c3.5-5.3 10.5-5.3 14 0-3.5 5.3-10.5 5.3-14 0z" />
          <circle cx="8" cy="5" r="2" />
        </svg>
        {it.topBar.observer}
      </span>
    </header>
  );
}
