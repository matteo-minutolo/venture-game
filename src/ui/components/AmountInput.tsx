/** The one field for money, and for numbers of shares: reads it the Italian way and says what is wrong. */
import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import { fmtExactMoney, fmtNumber, parseAmount, parseCount } from '../../i18n/format';
import { it } from '../../i18n/it';

interface Props {
  label: string;
  unit?: 'money' | 'shares';
  /** The largest amount possible. */
  available: number;
  /** What to say above it. */
  tooMuch?: string;
  /** Any other reason to refuse an amount. */
  check?(value: number): string | null;
  /** What the field holds at first; nothing if left out. */
  initial?: number;
  /** The same as text, just as it was written: in place of `initial`. */
  initialText?: string;
  /** The text of a button that writes the largest amount. */
  fillAll?: string;
  /** Something to compare the amount with, beside the label. */
  hint?: ReactNode;
  /** What the amount means, written under the field; the amount itself if left out. */
  echo?(value: number): string;
  /** Told each time the amount changes; null while it is missing or refused. */
  onValid(value: number | null): void;
  /** Told each time what is written changes, right or wrong. */
  onText?(text: string): void;
}

export function AmountInput(props: Props) {
  const { label, unit = 'money', available, tooMuch, check, initial, initialText, fillAll, hint, echo, onValid, onText } = props;
  const id = useId();
  const [text, setText] = useState(initialText ?? (initial === undefined ? '' : fmtNumber(initial)));
  const isMoney = unit === 'money';

  const parsed = isMoney ? parseAmount(text) : parseCount(text);
  const problemOf = (value: number | null): string | null => {
    if (value === null) return isMoney ? it.errors.invalidAmount : it.errors.invalidShares;
    if (value > available) return tooMuch ?? it.errors.insufficientCash;
    return check?.(value) ?? null;
  };
  // Worked out again at every change around the field: cash and prices move while time runs.
  const problem = text.trim() === '' ? null : problemOf(parsed);
  const valid = problem === null ? parsed : null;
  // Only when the amount changes: the function may be a new one at every render.
  useEffect(() => onValid(valid), [valid]);
  useEffect(() => onText?.(text), [text]);

  const write = echo ?? (isMoney ? fmtExactMoney : fmtNumber);
  return (
    <div className="amount">
      <div className="amount-head">
        <label htmlFor={id}>{label}</label>
        {hint}
      </div>
      <div className="amount-field">
        <input
          id={id}
          className="num"
          inputMode={isMoney ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={text}
          aria-invalid={problem !== null}
          aria-describedby={`${id}-note`}
          onChange={(e) => setText(e.target.value)}
        />
        {isMoney && <span aria-hidden="true">{it.format.currency}</span>}
        {fillAll !== undefined && available > 0 && (
          <button type="button" className="control" onClick={() => setText(fmtNumber(available))}>
            {fillAll}
          </button>
        )}
      </div>
      {problem !== null ? (
        <p id={`${id}-note`} className="amount-note error" role="alert">
          {problem}
        </p>
      ) : (
        <p id={`${id}-note`} className="amount-note num">
          {valid !== null && write(valid)}
        </p>
      )}
    </div>
  );
}
