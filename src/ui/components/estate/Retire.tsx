/** Leaving the place to somebody while alive: who goes on, what it costs, what is kept and what ends; and, in a game of before, finding who comes from the player. */
import { useState } from 'react';
import type { Id } from '../../../engine/types';
import type { EstateView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { ProposalButton } from '../ConfirmDialog';
import { Panel } from '../Panel';
import { PersonFace } from '../person/Portrait';
import { Arrivals } from './Arrivals';
import { PickPerson } from './Heirs';
import { isShort } from './TaxNeed';
import { moneyText, nameOf, yearOf } from './words';

const t = estatePage.retire;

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
