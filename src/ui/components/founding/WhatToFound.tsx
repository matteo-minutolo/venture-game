import { groupPage } from '../../../i18n/groupPage';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { Segmented } from '../Segmented';

const t = groupPage.found.what;
const WHAT = [{ value: 'found', label: t.company }, { value: 'foundHolding', label: t.holding }] as const;

/** What is to be founded: a company that works, or one that owns others. Nothing is asked where only the first can be. */
export function WhatToFound({ now }: { now: 'found' | 'foundHolding' }) {
  const go = useStore((s) => s.go);
  const mayBoth = useSimQuery('holdingTerms').answer?.value != null;
  return !mayBoth ? null : <Segmented<'found' | 'foundHolding'> label={t.label} options={[...WHAT]} value={now} onChange={(to) => { if (to !== now) go(to, {}, { instead: true }); }} />;
}
