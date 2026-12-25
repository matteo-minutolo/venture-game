import { founding } from '../../../i18n/founding';
import { fill } from '../../../i18n/it';
import type { Step } from './draft';

const t = founding.steps;

/** Where the player is among the steps. One can be opened again once all those before it are done. */
export function StepBar({ step, upTo, onGo }: { step: Step; upTo: Step; onGo(step: Step): void }) {
  return (
    <nav aria-label={t.label}>
      <ol className="found-steps">
        {t.names.map((name, i) => {
          const isDone = i < upTo && i !== step;
          return (
            <li key={name} className={isDone ? 'done-step' : undefined}>
              <button
                type="button"
                aria-label={fill(t.of, { n: String(i + 1), step: name })}
                aria-current={i === step ? 'step' : undefined}
                disabled={i > upTo}
                onClick={() => onGo(i as Step)}
              >
                <i aria-hidden="true">
                  {isDone ? <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 6.5l2.8 2.8L10 3.5" /></svg> : i + 1}
                </i>
                {name}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
