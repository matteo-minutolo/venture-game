import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import type { CompanyRow, CompanyView, PositionView, RulesView } from '../../../engine/viewTypes';
import { ConfirmDialog, ProposalButton } from '../ConfirmDialog';
import type { Proposal } from '../ConfirmDialog';
import { Link } from '../Link';
import { useStore } from '../../store';
import type { DealsTab } from '../../store';

/** What every kind of action starts from. */
export interface ActionProps {
  view: CompanyView;
  row: CompanyRow;
  position: PositionView;
  rules: RulesView;
  /** What to say of the operation just started, in place of its usual description. */
  fresh: string | null;
  /** Told what to say once something has been done; `started` if it now waits for an answer. */
  onDone(done: string, started?: boolean): void;
}

/** An operation under way here: the latest, with a link to the list of the others so that the form stays in view. */
export function Pending({ text, more, fresh, others, tab, proposal, isHeld = false, onDone }: {
  text: string;
  /** Under it. */
  more?: ReactNode;
  fresh: string | null;
  others: number;
  /** Where the others are listed. */
  tab: DealsTab;
  proposal: Proposal;
  /** It cannot be taken back now: the block shown under it says why. */
  isHeld?: boolean;
  onDone(done: string): void;
}) {
  const setDealsTab = useStore((s) => s.setDealsTab);
  const { otherOne, otherMany } = it.action;
  return (
    <div className={fresh === null ? 'pending-item' : 'pending-item fresh'}>
      <p role={fresh === null ? undefined : 'status'}>{fresh ?? text}</p>
      {more}
      <div>
        <ProposalButton label={it.common.withdraw} className="plain" disabled={isHeld} proposal={proposal} onDone={onDone} />
        {others > 0 && (
          <Link to="deals" onFollow={() => setDealsTab(tab)}>
            {others === 1 ? otherOne : fill(otherMany, { n: fmtNumber(others) })}
          </Link>
        )}
      </div>
    </div>
  );
}

export function rateText(taxRate: number): string {
  return `${fmtNumber(taxRate * 100)}%`;
}

/** Fields, and a button that asks to confirm what they add up to: nothing, while they are incomplete. */
export function ActionForm({
  submit, proposal, onDone, note, children,
}: {
  submit: string;
  proposal: Proposal | null;
  onDone(done: string): void;
  /** What else there is to know. After the button, so that however long it is the button stays in view. */
  note?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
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
      <button type="submit" className="primary" disabled={proposal === null} aria-describedby={note ? id : undefined}>
        {submit}
      </button>
      {note && (
        <div id={id} className="action-note">
          {note}
        </div>
      )}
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
