/** Leaving the place to somebody while alive: who goes on, what they would find and who would command, before anything is done; what is kept and what ends; and, in a game of before, finding who comes from the player. */
import { useEffect, useState } from 'react';
import type { Id } from '../../../engine/types';
import type { EstateNowView, HeirDayView, LifePerson, RetirementView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { bySex } from '../../../i18n/family';
import { fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { Panel } from '../Panel';
import { PersonFace } from '../person/Portrait';
import { Arrivals } from './Arrivals';
import { byTaxOf, commandIn, othersOf, Owed, WhatNow, Yours } from './HeirDay';
import { PickPerson } from './Heirs';
import { moneyText, nameOf } from './words';

const t = estatePage.retire;

/** That nothing would come to them, of him or of her. */
const leftOutText = ({ firstName, sex }: LifePerson): string => fill(bySex(t.leftOut, sex), { name: firstName });

/** What the other would find, with the cure beside it where they would not command. */
function Finds({ day, todayIso, onWill }: { day: HeirDayView; todayIso: string; onWill(): void }) {
  const isLed = commandIn(day).any || day.held.length === 0, toWill = <button type="button" className="plain" onClick={onWill}>{t.toWill}</button>;
  return (
    <Panel title={fill(t.finds, { name: day.person.firstName })} testId="retire-finds">
      <div className="heir-finds">
        {day.isLeftOut && <p className="weak" role="note">{leftOutText(day.person)} {toWill}</p>}
        <Yours day={day} isYou={false} {...(!isLed && !day.isLeftOut && { more: <p className="heir-cure">{t.cure} {toWill}</p> })} />
        <Owed day={day} todayIso={todayIso} isYou={false} />
        <WhatNow day={day} isYou={false} />
        {day.others.length > 0 && <><ul className="heir-others">{othersOf(day).map(({ person, name, text }) => <li key={person.id}><PersonFace id={person.id} name={name} size="row" /> {text}</li>)}</ul><p className="quiet">{byTaxOf(day, false)}</p></>}
      </div>
    </Panel>
  );
}

export function Retire({ view, onWill }: { view: EstateNowView; onWill(): void }) {
  // One answer for all of it: to whoever has been chosen, or, until somebody is, to the first who may go on.
  const [chosen, setChosen] = useState<Id | null>(null), { answer, failed } = useSimQuery<RetirementView | null>('retirement', chosen);
  // Whoever was chosen may be so no more: then it is as if nobody had been.
  const isGone = chosen !== null && answer?.args[0] === chosen && answer.value === null;
  useEffect(() => { if (isGone) setChosen(null); }, [isGone]);
  const { retirement: { block } } = view, { keeps, tax, heirs } = answer?.value ?? { keeps: 0, tax: 0, heirs: null };
  const grown = (heirs ?? []).flatMap((id) => view.relatives.find(({ person }) => person.id === id) ?? []);
  const heirId = chosen ?? heirs?.[0] ?? null, heir = grown.find(({ person }) => person.id === heirId)?.person;
  const day = answer?.value?.day.person.id === heirId ? answer.value.day : null;
  const todayIso = useStore((s) => s.header?.dateIso ?? ''), words = { name: heir === undefined ? '' : nameOf(heir), tax: moneyText(tax), sum: moneyText(keeps) };
  // With no heir at all nothing is divided, and nothing changes hands.
  const isKept = day !== null && day.isLeftOut && day.others.length === 0;
  const lines = [...(isKept ? [t.keepsAll] : [fill(view.will === null ? t.dividesLaw : t.divides, words), fill(t.keeps, words), fill(t.answers, { years: fmtNumber(view.gifts.answerYears) })]), t.loses];
  return (
    <div className="estate-two even">
      <Panel title={t.title} testId="retire">
        <p className="estate-lead">{t.lead}</p>
        {block !== null ? <p className="quiet">{it.errors[block]}</p> : heir === undefined ? answer?.value === null && <p className="quiet">{t.minors}</p> : (
          <>
            <PickPerson label={t.whom} value={heirId} onPick={setChosen} people={grown} />
            <div className="retire-to">
              <PersonFace id={heir.id} name={words.name} size="page" />
              <div>
                <h3>{words.name}</h3>
                <ul className="estate-notes">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
                <p><strong>{t.back}</strong></p>
                <ProposalButton
                  label={fill(t.go, { name: heir.firstName })} disabled={day === null} onDone={() => useStore.setState({ justRetired: day })}
                  proposal={{ title: t.ask, text: `${fill(t.askText, words)} ${day?.isLeftOut === true ? `${leftOutText(heir)} ` : ''}${t.back}`, facts: [], command: { c: 'retire', heirId: heir.id, tax }, quiet: true, done: fill(t.done, words) }}
                />
              </div>
            </div>
          </>
        )}
      </Panel>
      <div>
        {day !== null && <Finds day={day} todayIso={todayIso} onWill={onWill} />}
        {day === null && heir !== undefined && failed && <p className="empty">{estatePage.failed}</p>}
        {view.arrivals !== null && <Arrivals arrivals={view.arrivals} />}
      </div>
    </div>
  );
}
