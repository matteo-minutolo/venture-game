import { groupPage } from '../../../i18n/groupPage';
import { useStore } from '../../store';
import { Segmented } from '../Segmented';

const t = groupPage.found.what;
const WHAT = [{ value: 'found', label: t.company }, { value: 'foundHolding', label: t.holding }] as const;

/** What is to be founded: a company that works, or one that owns others; whoever may do the one may do the other. There from the first moment: come later it would push down what is under it, while somebody is about to press it. */
export function WhatToFound({ now }: { now: 'found' | 'foundHolding' }) {
  const go = useStore((s) => s.go);
  return <Segmented<'found' | 'foundHolding'> label={t.label} options={[...WHAT]} value={now} onChange={(to) => { if (to !== now) go(to, {}, { instead: true }); }} />;
}
