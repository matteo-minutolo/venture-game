/** What the player leaves and to whom: the will, what is given while alive, relatives who vote as one, and retiring. */
import { useState } from 'react';
import type { Id } from '../../../engine/types';
import type { EstateNowView } from '../../../engine/viewTypes';
import { estatePage as t } from '../../../i18n/estatePage';
import { fmtDate, fmtExactMoney, fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { Segmented } from '../Segmented';
import './estate.css';
import { Gifts } from './Gifts';
import { Pacts } from './Pacts';
import { Retire } from './Retire';
import { Will } from './Will';
import { AskRoads, commandOver, isShort, verdictOf } from './TaxNeed';
import { moneyText, nameOf } from './words';

type Tab = 'will' | 'gifts' | 'pacts' | 'retire';
const TABS = (['will', 'gifts', 'pacts', 'retire'] as const).map((value) => ({ value, label: t.tabs[value] }));

/** What is still to be paid of the tax on what somebody has left the player: it is paid by itself, or all of it now. */
function Due({ due: { fromId, from, left, parts, nextIso }, cash }: { due: EstateNowView['due'][number]; cash: number }) {
  const tellDone = useStore((s) => s.tellDone), words = { name: from === null ? t.due.somebody : nameOf(from), left: moneyText(left), n: fmtNumber(parts), date: fmtDate(nextIso) };
  return (
    <div className="estate-due" data-testid="tax-due">
      <p>{fill(parts === 1 ? t.due.one : t.due.many, words)}</p>
      <ProposalButton
        label={t.due.pay} disabled={cash < left} onDone={(text) => tellDone({ kind: 'done', text })}
        proposal={{ title: t.due.title, text: fill(t.due.text, words), facts: [{ label: it.action.cashAfter, value: fmtExactMoney(cash - left) }], command: { c: 'payTaxDue', fromId }, quiet: true, done: t.due.done }}
      />
    </div>
  );
}

/** `onHome`: to the page of the house. */
export function Estate({ meId, onHome }: { meId: Id; onHome(): void }) {
  const [tab, setTab] = useState<Tab>('will'), today = useStore((s) => s.header?.dateIso ?? '');
  const { answer, failed } = useSimQuery<EstateNowView | null>('estateNow'), view = answer?.value ?? null, commands = commandOver((view?.held ?? []).map(({ isHolding, part, isMine }) => ({ isHolding, part, isTheirs: isMine })));
  return (
    <div className="estate" data-testid="estate">
      {view !== null && view.due.map((due) => <Due key={due.fromId} due={due} cash={view.cash} />)}
      {view !== null && view.need !== null && isShort(view.need) && <div className="estate-short weak" data-testid="tax-short">{verdictOf(view.need, today, commands)}<AskRoads need={view.need} ways={view.ways} commands={commands} /></div>}
      <Segmented<Tab> label={t.tabs.label} options={TABS} value={tab} onChange={setTab} />
      {view === null ? failed && <p className="empty">{t.failed}</p> : tab === 'will' ? <Will meId={meId} today={view} onHome={onHome} />
        : tab === 'gifts' ? <Gifts view={view} /> : tab === 'pacts' ? <Pacts view={view} meId={meId} /> : <Retire view={view} onWill={() => setTab('will')} />}
    </div>
  );
}
