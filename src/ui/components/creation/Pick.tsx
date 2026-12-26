/** One of several things of which one is chosen; the arrows move from one to the next, as among the buttons of a radio. */
import type { ReactNode } from 'react';

interface Props {
  /** Of the group. */
  name: string;
  checked: boolean;
  /** Why it may not be chosen; it is said under it. */
  why?: string | null;
  className: string;
  /** For what is only drawn. */
  label?: string;
  testId?: string;
  onChoose(): void;
  children: ReactNode;
}

export function Pick({ name, checked, why = null, className, label, testId, onChoose, children }: Props) {
  const isOut = why !== null && !checked;
  return (
    <label className={`pick ${className}${checked ? ' chosen' : ''}${isOut ? ' out-of-reach' : ''}`} data-testid={testId} title={label}>
      <input type="radio" name={name} checked={checked} disabled={isOut} aria-label={label} onChange={onChoose} />
      {children}
      {why !== null && <span className="pick-why">{why}</span>}
    </label>
  );
}
