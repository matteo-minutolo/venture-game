/** What the player leaves and to whom: the will, what is given while alive, relatives who vote as one, and retiring. */
import { useState } from 'react';
import type { Id } from '../../../engine/types';
import type { EstateView } from '../../../engine/viewTypes';
import { estatePage as t } from '../../../i18n/estatePage';
import { useSimQuery } from '../../useSimQuery';
import { Segmented } from '../Segmented';
import './estate.css';
import { Gifts } from './Gifts';
import { Pacts } from './Pacts';
import { Retire } from './Retire';
import { Will } from './Will';

type Tab = 'will' | 'gifts' | 'pacts' | 'retire';
const TABS = (['will', 'gifts', 'pacts', 'retire'] as const).map((value) => ({ value, label: t.tabs[value] }));

export function Estate({ meId }: { meId: Id }) {
  const [tab, setTab] = useState<Tab>('will');
  const { answer, failed } = useSimQuery<EstateView | null>('estate'), view = answer?.value ?? null;
  return (
    <div className="estate" data-testid="estate">
      <Segmented<Tab> label={t.tabs.label} options={TABS} value={tab} onChange={setTab} />
      {tab === 'will' ? <Will meId={meId} /> : view === null ? failed && <p className="empty">{t.failed}</p>
        : tab === 'gifts' ? <Gifts view={view} /> : tab === 'pacts' ? <Pacts view={view} meId={meId} /> : <Retire view={view} />}
    </div>
  );
}
