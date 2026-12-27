/** Leaving the place to somebody while alive: who goes on, what it costs, what is kept and what ends; and, in a game of before, finding who comes from the player. */
import { useState } from 'react';
import type { Id } from '../../../engine/types';
import type { EstateView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { ProposalButton } from '../ConfirmDialog';
import { Panel } from '../Panel';
import { PersonFace } from '../person/Portrait';
import { PickPerson } from './Heirs';
import { isShort } from './TaxNeed';
import { moneyText, nameOf, yearOf } from './words';

const t = estatePage.retire, a = estatePage.arrivals;
const NAME_MOST = 24;

function Arrivals({ arrivals: { most, ages } }: { arrivals: NonNullable<EstateView['arrivals']> }) {
  const [names, setNames] = useState<{ firstName: string; sex: 'm' | 'f' }[]>([{ firstName: '', sex: 'f' }]);
  const tellDone = useStore((s) => s.tellDone), isReady = names.every(({ firstName }) => firstName.trim() !== '');
  const change = (i: number, part: Partial<(typeof names)[number]>) => setNames(names.map((one, j) => (i === j ? { ...one, ...part } : one)));
  return (
    <Panel title={a.title} testId="arrivals">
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

export function Retire({ view }: { view: EstateView }) {
  const { retirement: { block, keeps, tax, heirs } } = view, grown = heirs.flatMap((id) => view.relatives.find(({ person }) => person.id === id) ?? []);
  const [chosen, setChosen] = useState<Id | null>(null), heirId = chosen ?? heirs[0] ?? null, heir = grown.find(({ person }) => person.id === heirId)?.person;
  const tellDone = useStore((s) => s.tellDone), words = { name: heir === undefined ? '' : nameOf(heir), tax: moneyText(tax), sum: moneyText(keeps) };
  const need = view.needs.find(({ personId }) => personId === heirId);
  const lines = [fill(view.will === null ? t.dividesLaw : t.divides, words), fill(t.keeps, words), t.loses, ...(need !== undefined && isShort(need) ? [fill(estatePage.need.retire, { ...words, left: moneyText(need.left), cash: moneyText(need.cash), year: yearOf(need.shortIso!) })] : [])];
  return (
    <div className="estate-two">
      <Panel title={t.title} testId="retire">
        <p className="estate-lead">{t.lead}</p>
        {block !== null ? <p className="quiet">{it.errors[block]}</p> : heir === undefined ? <p className="quiet">{t.minors}</p> : (
          <>
            <PickPerson label={t.whom} value={heirId} onPick={setChosen} people={grown} />
            <div className="retire-to">
              <PersonFace id={heir.id} name={words.name} size="page" />
              <div>
                <h3>{words.name}</h3>
                <ul className="estate-notes">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
                <p><strong>{t.back}</strong></p>
                <ProposalButton label={fill(t.go, { name: heir.firstName })} proposal={{ title: t.ask, text: `${fill(t.askText, words)} ${t.back}`, facts: [], command: { c: 'retire', heirId: heir.id, tax }, quiet: true, done: fill(t.done, words) }} onDone={(text) => tellDone({ kind: 'done', text })} />
              </div>
            </div>
          </>
        )}
      </Panel>
      <div>{view.arrivals !== null && <Arrivals arrivals={view.arrivals} />}</div>
    </div>
  );
}
