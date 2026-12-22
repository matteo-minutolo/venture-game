import { it } from '../../i18n/it';
import { useStore } from '../store';
import { Link } from './Link';

const t = it.decisions;

/** Says why time has stopped by itself; it covers nothing the player needs and asks for no answer. */
export function DecisionNotice() {
  const isShown = useStore((s) => s.stoppedToDecide);
  const isThere = useStore((s) => s.screen === 'decisions');
  const dismiss = useStore((s) => s.dismissNotice);
  return (
    <div className="notice-place" role="status">
      {isShown && (
        <div className="notice" data-testid="decision-notice">
          <p>{t.paused}</p>
          {!isThere && (
            <Link to="decisions" className="control" onFollow={dismiss}>
              {t.open}
            </Link>
          )}
          <button type="button" className="plain" onClick={dismiss}>
            {t.close}
          </button>
        </div>
      )}
    </div>
  );
}
