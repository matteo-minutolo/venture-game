/** The search for who is to lead a company there is, wherever it is asked for: from the board, from the desk of who leads it, or by who has most of it. */
import type { Id } from '../../../engine/types';
import type { CompanyRow, CompanyView } from '../../../engine/viewTypes';
import { search as t } from '../../../i18n/search';
import { useStore } from '../../store';
import { SearchButton, searchLeft } from './SearchButton';
import { LeadConfirm } from './SoughtConfirm';

/** Whether the player is coming back to it from the card of somebody. */
export const isLeadSearched = (companyId: Id): boolean => searchLeft(useStore.getState().params.search, (post) => post.kind === 'ceo' && post.companyId === companyId) !== null;

export function LeadSearch({ view, row, label, disabled, describedBy, onDone }: { view: CompanyView; row: CompanyRow; label?: string; disabled?: boolean; describedBy?: string; onDone(done: string): void }) {
  return (
    <SearchButton
      post={{ kind: 'ceo', companyId: row.id }} title={t.title.lead} label={label} disabled={disabled} describedBy={describedBy}
      confirm={({ row: one, road, close, cancel }) => <LeadConfirm row={one} road={road} view={view} company={row} onCancel={cancel} onDone={(done) => { close(); onDone(done); }} />}
    />
  );
}
