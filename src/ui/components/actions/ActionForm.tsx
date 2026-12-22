import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import type { CompanyRow, CompanyView, PositionView, RulesView } from '../../../engine/viewTypes';
import { ConfirmDialog } from '../ConfirmDialog';
import type { Proposal } from '../ConfirmDialog';

/** What every kind of action starts from. */
export interface ActionProps {
  view: CompanyView;
  row: CompanyRow;
  position: PositionView;
  rules: RulesView;
  /** Told what to say once something has been done. */
  onDone(done: string): void;
}

export function sharesText(n: number): string {
  return n === 1 ? it.action.shareOne : fill(it.action.shareMany, { n: fmtNumber(n) });
}

export function rateText(taxRate: number): string {
  return `${fmtNumber(taxRate * 100)}%`;
}

/** Fields, and a button that asks to confirm what they add up to: nothing, while they are incomplete. */
export function ActionForm({
  submit, proposal, onDone, children,
}: {
  submit: string;
  proposal: Proposal | null;
  onDone(done: string): void;
  children: ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  // What was possible may stop being so while the dialog is open: back to the fields, which say why.
  if (asking && proposal === null) setAsking(false);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (proposal !== null) setAsking(true);
  };
  return (
    <form className="action-form" onSubmit={onSubmit}>
      {children}
      <button type="submit" className="primary" disabled={proposal === null}>
        {submit}
      </button>
      {asking && proposal !== null && (
        <ConfirmDialog
          proposal={proposal}
          onCancel={() => setAsking(false)}
          onDone={() => onDone(proposal.done)}
        />
      )}
    </form>
  );
}
