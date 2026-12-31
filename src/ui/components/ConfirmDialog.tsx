/** The one way to do anything that counts: says what will happen, then does it. */
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Command, Id } from '../../engine/types';
import type { BoardPreviewChange } from '../../engine/viewTypes';
import { it } from '../../i18n/it';
import { useStore } from '../store';
import { WholeWindow } from '../whole';
import type { Refusal } from '../store';
import { DealBoardPreview } from './BoardPreview';
import { Fact } from './Panel';

/** Something the player is about to do, in words and figures. */
export interface Proposal {
  title: string;
  /** What will happen, in full sentences. */
  text: string;
  /** `help` explains a figure to whoever asks. */
  facts: { label: string; value: ReactNode; help?: string }[];
  note?: string;
  /** What it may cost for years, and is not to be missed among the rest. */
  warning?: string;
  command: Command;
  /** What its button says, if not the usual. */
  action?: string;
  /** A deal on shares: how it would change the board of the company is shown, if it would, or `always`. */
  board?: { companyId: Id; change: BoardPreviewChange; stakePerSeat: number; conditional?: boolean; always?: boolean };
  /** True for what leaves nothing for the player to vote on: time is not stopped for it. */
  quiet?: boolean;
  /** Why it was not done, where the usual message would not fit. */
  refusals?: Partial<Record<Refusal, string>>;
  /** What to say once it is done. */
  done: string;
}

/** Keeps the focus inside, and gives it back at the end. */
export function useFocusInside() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    // Not on a button: a second press of Enter must not be enough to confirm.
    (box.current?.querySelector('input') ?? box.current)?.focus();
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return box;
}

export function keepTabInside(e: KeyboardEvent<HTMLElement>): void {
  const stops = [...e.currentTarget.querySelectorAll<HTMLElement>('input:not(:disabled), select:not(:disabled), button:not(:disabled), a[href]')];
  const [first, last] = [stops[0], stops.at(-1)];
  const at = document.activeElement;
  if (first === undefined || last === undefined) {
    e.preventDefault();
  } else if (e.shiftKey ? at === first || at === e.currentTarget : at === last) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}

interface DialogProps {
  title: string;
  text: string;
  facts?: Proposal['facts'];
  note?: ReactNode;
  /** As in `Proposal`. */
  warning?: string;
  /** What the button that does it says. */
  action?: string;
  /** Says what is missing before it can be done. */
  disabled?: boolean;
  /** It has more to show than a few lines. */
  isWide?: boolean;
  /** Between the text and the buttons. */
  children?: ReactNode;
  /** At the side of all that is said: the window is then as wide as the two. */
  beside?: ReactNode;
  /** Another way to go on, before the button that does it. */
  other?: ReactNode;
  /** There is nothing left to do, but to close it. */
  isOver?: boolean;
  /** Something at the side is what is being done now: the button that does it steps back. */
  isSecond?: boolean;
  /** What Enter does in a field, in place of doing it. */
  onEnter?(): void;
  /** Does it; returns why it was not done, or null. */
  act(): Promise<string | null>;
  onDone(): void;
  onCancel(): void;
}

/** Asks before doing something, while time waits, and stays open if it could not be done. */
export function Dialog({
  title, text, facts = [], note, warning, action = it.common.confirm, disabled = false, isWide = false, children, beside, other, isOver = false, isSecond = false, onEnter, act, onDone, onCancel,
}: DialogProps) {
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const id = useId();
  const box = useFocusInside();
  // So that prices do not move under the figures.
  useEffect(() => useStore.getState().holdTime(), []);

  const confirm = async () => {
    if (sending.current || disabled || isOver) return;
    sending.current = true;
    // The button is about to be disabled, and would drop the focus outside the dialog.
    box.current?.focus();
    setBusy(true);
    setRefusal(null);
    const answer = await act();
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
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) (onEnter ?? (() => void confirm()))();
  };

  return <WholeWindow>{(coming) => createPortal(
    // What happens in here is no business of the table or page the dialog comes from.
    <div
      className={`veil${coming}`}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.target === e.currentTarget && e.preventDefault()}
    >
      <div
        ref={box}
        className={beside !== undefined && !isOver ? 'dialog two-sided' : isWide ? 'dialog wide' : 'dialog'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <h2 id={`${id}-title`}>{title}</h2>
        {/* What is said scrolls, if the window is too low for it; the buttons below never leave it. */}
        <div className="dialog-body">
          <div className="dialog-main">
            <p id={`${id}-text`}>{text}</p>
            {facts.length > 0 && (
              <dl className="pairs">
                {facts.map(({ label, value, help }) => (
                  <Fact key={label} label={label} help={help}>
                    {value}
                  </Fact>
                ))}
              </dl>
            )}
            {children}
            {warning !== undefined && <p className="dialog-warning">{warning}</p>}
            {note !== undefined && <div className="quiet dialog-note">{note}</div>}
            {refusal !== null && (
              <p className="refusal" role="alert">
                {refusal}
              </p>
            )}
          </div>
          {beside}
        </div>
        <div className="dialog-buttons">
          <button type="button" className="control" disabled={busy} onClick={onCancel}>
            {isOver ? it.common.close : it.common.cancel}
          </button>
          {other}
          {!isOver && (
            <button type="button" className={isSecond ? 'control' : 'primary'} disabled={busy || disabled} onClick={() => void confirm()}>
              {busy ? it.common.confirming : action}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )}</WholeWindow>;
}

/** Asks before giving a command to the simulation. */
export function ConfirmDialog({ proposal, onDone, onCancel }: {
  proposal: Proposal;
  onDone(): void;
  onCancel(): void;
}) {
  const run = useStore((s) => s.run);
  const { title, text, facts, note, warning, command, refusals, board, quiet, action } = proposal;
  const act = async () => {
    const refusal = await run(command, { quiet });
    return refusal && (refusals?.[refusal] ?? it.errors[refusal]);
  };
  return (
    <Dialog title={title} text={text} facts={facts} note={note} warning={warning} {...(action !== undefined && { action })} act={act} onDone={onDone} onCancel={onCancel}>
      {board !== undefined && <DealBoardPreview {...board} />}
    </Dialog>
  );
}

/** A button that asks before doing something. */
export function ProposalButton({
  label, name, describedBy, disabled, proposal, className = 'control', onDone,
}: {
  label: ReactNode;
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
