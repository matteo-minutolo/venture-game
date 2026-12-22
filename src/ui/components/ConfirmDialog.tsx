/** The one way to do anything that counts: says what will happen, then does it. */
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Command } from '../../engine/types';
import { it } from '../../i18n/it';
import { useStore } from '../store';
import type { Refusal } from '../store';
import { Fact } from './Panel';

/** Something the player is about to do, in words and figures. */
export interface Proposal {
  title: string;
  /** What will happen, in full sentences. */
  text: string;
  facts: { label: string; value: ReactNode }[];
  note?: string;
  command: Command;
  /** Why it was not done, where the usual message would not fit. */
  refusals?: Partial<Record<Refusal, string>>;
  /** What to say once it is done. */
  done: string;
}

/** Time waits while the player decides, so that prices do not move under the figures. */
function useStoppedTime(): void {
  useEffect(() => {
    const { client, speed, setSpeed } = useStore.getState();
    if (speed === 0) return;
    setSpeed(0);
    return () => {
      const now = useStore.getState();
      // A decision that arrived meanwhile keeps time stopped.
      if (now.client === client && !now.stoppedToDecide) setSpeed(speed);
    };
  }, []);
}

/** Keeps the focus inside, and gives it back at the end. */
function useFocusInside() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    // Not on a button: a second press of Enter must not be enough to confirm.
    box.current?.focus();
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return box;
}

function keepTabInside(e: KeyboardEvent<HTMLElement>): void {
  const buttons = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)')];
  const [first, last] = [buttons[0], buttons.at(-1)];
  const at = document.activeElement;
  if (first === undefined || last === undefined) {
    e.preventDefault();
  } else if (e.shiftKey ? at === first || at === e.currentTarget : at === last) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}

/** An amount is not split from its currency at the end of a line. */
const keepAmountsWhole = (text: string) =>
  text.replaceAll(`${it.format.currency} `, `${it.format.currency}\u00a0`);

interface Props {
  proposal: Proposal;
  onDone(): void;
  onCancel(): void;
}

export function ConfirmDialog({ proposal, onDone, onCancel }: Props) {
  const run = useStore((s) => s.run);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const id = useId();
  const box = useFocusInside();
  useStoppedTime();

  const confirm = async () => {
    if (sending.current) return;
    sending.current = true;
    // The button is about to be disabled, and would drop the focus outside the dialog.
    box.current?.focus();
    setBusy(true);
    setRefusal(null);
    const answer = await run(proposal.command);
    if (answer === null) {
      onDone();
      return;
    }
    sending.current = false;
    setBusy(false);
    setRefusal(answer);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape' && !busy) onCancel();
    if (e.key === 'Tab') keepTabInside(e);
  };

  return createPortal(
    // What happens in here is no business of the table or page the dialog comes from.
    <div
      className="veil"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.target === e.currentTarget && e.preventDefault()}
    >
      <div
        ref={box}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <h2 id={`${id}-title`}>{proposal.title}</h2>
        <p id={`${id}-text`}>{keepAmountsWhole(proposal.text)}</p>
        {proposal.facts.length > 0 && (
          <dl className="pairs">
            {proposal.facts.map(({ label, value }) => (
              <Fact key={label} label={label}>
                {value}
              </Fact>
            ))}
          </dl>
        )}
        {proposal.note !== undefined && <p className="quiet">{proposal.note}</p>}
        {refusal !== null && (
          <p className="refusal" role="alert">
            {proposal.refusals?.[refusal] ?? it.errors[refusal]}
          </p>
        )}
        <div className="dialog-buttons">
          <button type="button" className="control" disabled={busy} onClick={onCancel}>
            {it.common.cancel}
          </button>
          <button type="button" className="primary" disabled={busy} onClick={() => void confirm()}>
            {busy ? it.common.confirming : it.common.confirm}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A button that asks before doing something. */
export function ProposalButton({
  label, name, describedBy, disabled, proposal, className = 'control', onDone,
}: {
  label: string;
  /** For who cannot see what is around it. */
  name?: string;
  /** The id of what explains it. */
  describedBy?: string;
  disabled?: boolean;
  proposal: Proposal;
  className?: string;
  onDone?(done: string): void;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={name}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={(e) => {
          // The row it may be in has its own click.
          e.stopPropagation();
          setAsking(true);
        }}
      >
        {label}
      </button>
      {asking && (
        <ConfirmDialog
          proposal={proposal}
          onCancel={() => setAsking(false)}
          onDone={() => {
            setAsking(false);
            onDone?.(proposal.done);
          }}
        />
      )}
    </>
  );
}
