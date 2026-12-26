import { creation } from '../../../i18n/creation';
import { fill } from '../../../i18n/it';
import type { Step } from './draft';

const t = creation.steps;

/** Where the player is among the five steps: each can be opened at any moment, for the character is always whole. `wrong` are those with something to put right. */
export function StepBar({ step, wrong, disabled, onGo }: { step: Step; wrong: readonly Step[]; disabled: boolean; onGo(step: Step): void }) {
  return (
    <nav aria-label={t.label}>
      <ol className="creation-steps">
        {t.names.map((name, i) => (
          <li key={name} className={wrong.includes(i as Step) ? 'wrong-step' : i < step ? 'done-step' : undefined}>
            <button
              type="button" disabled={disabled} aria-label={fill(t.of, { n: String(i + 1), step: name })} aria-current={i === step ? 'step' : undefined}
              onClick={() => onGo(i as Step)}
            >
              <i aria-hidden="true">{wrong.includes(i as Step) ? '!' : i + 1}</i>
              {name}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
