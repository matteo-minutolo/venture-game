/** The search for who is to lead a company there is, wherever it is asked for: from the board, from the desk of who leads it, or by who has most of it. */
import { useEffect, useRef } from 'react';
import type { Id } from '../../../engine/types';
import type { CompanyRow, CompanyView } from '../../../engine/viewTypes';
import { search as t } from '../../../i18n/search';
import { useStore } from '../../store';
import { SearchButton, searchLeft } from './SearchButton';
import { LeadConfirm } from './SoughtConfirm';

/** Whether the player is coming back to it from the card of somebody. */
export const isLeadSearched = (companyId: Id): boolean => searchLeft(useStore.getState().params.search, (post) => post.kind === 'ceo' && post.companyId === companyId) !== null;

/** The name at the top of the page of a company, which is there whoever leads it. */
const TOP = '[data-testid="company-name"]';

export function LeadSearch({ view, row, label, disabled, describedBy, onDone }: { view: CompanyView; row: CompanyRow; label?: string; disabled?: boolean; describedBy?: string; onDone(done: string): void }) {
  const tellDone = useStore((s) => s.tellDone);
  // Whoever hands the company over loses the desk they did it from: it is said over the page, and once the desk is gone the keyboard begins again from the top.
  const isHanded = useRef(false);
  useEffect(() => () => {
    if (isHanded.current) document.querySelector<HTMLElement>(TOP)?.focus();
  }, []);
  const handedOver = (text: string) => {
    isHanded.current = true;
    tellDone({ kind: 'done', text });
  };
  return (
    <SearchButton
      post={{ kind: 'ceo', companyId: row.id }} title={t.title.lead} label={label} disabled={disabled} describedBy={describedBy}
      confirm={({ row: one, road, close, cancel }) => (
        <LeadConfirm row={one} road={road} view={view} company={row} onCancel={cancel} onDone={(done) => { close(); (road === 'atOnce' ? handedOver : onDone)(done); }} />
      )}
    />
  );
}
