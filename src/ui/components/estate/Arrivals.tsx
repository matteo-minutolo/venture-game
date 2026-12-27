/** Finding, in a game of before, who comes from the player: once, and before it is too late. */
import { useState } from 'react';
import type { ArrivalsView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { useStore } from '../../store';
import { ProposalButton } from '../ConfirmDialog';
import { Panel } from '../Panel';
import './estate.css';

const a = estatePage.arrivals;
const NAME_MOST = 24;

export function Arrivals({ arrivals: { most, ages, wouldEnd }, isSaid = false }: { arrivals: ArrivalsView; /** That nobody would go on is written there already. */ isSaid?: boolean }) {
  const [names, setNames] = useState<{ firstName: string; sex: 'm' | 'f' }[]>([{ firstName: '', sex: 'f' }]);
  const tellDone = useStore((s) => s.tellDone), isReady = names.every(({ firstName }) => firstName.trim() !== '');
  const change = (i: number, part: Partial<(typeof names)[number]>) => setNames(names.map((one, j) => (i === j ? { ...one, ...part } : one)));
  return (
    <Panel title={a.title} testId="arrivals">
      {wouldEnd && !isSaid && <p className="arrivals-end" role="status"><strong>{a.end}</strong></p>}
      <p className="estate-lead">{fill(a.lead, { n: fmtNumber(most), from: fmtNumber(ages[0]), to: fmtNumber(ages[1]) })}</p>
      <ul className="arrivals">
        {names.map((one, i) => (
          <li key={i}>
            <input type="text" aria-label={`${a.name} ${i + 1}`} placeholder={a.name} maxLength={NAME_MOST} value={one.firstName} onChange={(e) => change(i, { firstName: e.target.value })} />
            <select aria-label={`${a.sex.f} / ${a.sex.m}, ${i + 1}`} value={one.sex} onChange={(e) => change(i, { sex: e.target.value as 'm' | 'f' })}><option value="f">{a.sex.f}</option><option value="m">{a.sex.m}</option></select>
            {names.length > 1 && <button type="button" className="plain" onClick={() => setNames(names.filter((_, j) => j !== i))}>{a.remove}</button>}
          </li>
        ))}
      </ul>
      {names.length < most && <button type="button" className="plain" onClick={() => setNames([...names, { firstName: '', sex: 'm' }])}>{a.add}</button>}
      <p className="quiet">{a.note}</p>
      <ProposalButton label={a.act} disabled={!isReady} proposal={{ title: a.go, text: a.note, facts: [], command: { c: 'recogniseHeirs', names: names.map(({ firstName, sex }) => ({ firstName: firstName.trim(), sex })) }, quiet: true, done: a.done }} onDone={(text) => tellDone({ kind: 'done', text })} />
    </Panel>
  );
}

