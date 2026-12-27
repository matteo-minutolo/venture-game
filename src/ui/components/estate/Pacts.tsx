/** Relatives who vote as one: whom it could be made with, whether together they would decide, and those there are. */
import { useId, useState } from 'react';
import type { Id } from '../../../engine/types';
import type { EstateNowView, PactOffer, PactView } from '../../../engine/viewTypes';
import { relationWord } from '../../../i18n/family';
import { estatePage } from '../../../i18n/estatePage';
import { fmtDate, fmtNames, fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { Panel } from '../Panel';
import { PersonFace } from '../person/Portrait';
import { nameOf, partText } from './words';

const t = estatePage.pacts;

function Pact({ pact: { id, company, lead, members, sinceIso, part }, meId, onDone }: { pact: PactView; meId: Id; onDone(text: string): void }) {
  const isMine = lead.id === meId;
  return (
    <li>
      <div>
        <b>{company.name}</b> <span className="quiet">{isMine ? t.leadsYou : fill(t.leads, { name: nameOf(lead) })}, {fill(t.since, { date: fmtDate(sinceIso) })}</span>
        <ul className="pact-faces">{members.map((one) => <li key={one.id}><PersonFace id={one.id} name={nameOf(one)} size="row" /> {one.firstName} <span className="num quiet">{partText(one.part)}</span></li>)}</ul>
      </div>
      <strong className="num">{partText(part)}</strong>
      <ProposalButton label={isMine ? t.end : t.leave} proposal={{ title: t.leaveTitle, text: fill(t.leaveText, { company: company.name }), facts: [], command: { c: 'leavePact', pactId: id }, quiet: true, done: fill(t.left, { company: company.name }) }} onDone={onDone} />
    </li>
  );
}

function Offer({ view, companyId, onDone }: { view: EstateNowView; companyId: Id; onDone(text: string): void }) {
  const { answer } = useSimQuery<PactOffer[]>('pact', companyId);
  const [out, setOut] = useState<ReadonlySet<Id>>(new Set());
  const rule = view.held.find(({ company }) => company.id === companyId)!;
  if (answer === null) return null;
  const may = answer.value.filter(({ block }) => block === null), those = may.filter(({ person }) => !out.has(person.id)), part = those.reduce((sum, one) => sum + one.part, rule.part);
  if (answer.value.length === 0) return <p className="quiet">{t.nobody}</p>;
  const words = { company: rule.company.name, names: fmtNames(those.map(({ person }) => person.firstName)) };
  return (
    <>
      <fieldset className="pick-person many">
        <legend>{t.with}</legend>
        <div>
          {answer.value.map(({ person, relation, part: theirs, block, againIso }) => {
            const isIn = block === null && !out.has(person.id);
            return (
              <label key={person.id} className={block !== null ? 'out' : isIn ? 'chosen' : undefined}>
                <input type="checkbox" checked={isIn} disabled={block !== null} onChange={() => { const next = new Set(out); if (!next.delete(person.id)) next.add(person.id); setOut(next); }} />
                <PersonFace id={person.id} name={nameOf(person)} size="card" />
                <span><b>{person.firstName}</b><small className="quiet">{relationWord(relation, person.sex)}, {partText(theirs)}</small>{block !== null && <small className="loss">{fill(t.whyNot[block] ?? it.errors[block], againIso === undefined ? {} : { date: fmtDate(againIso) })}</small>}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="pact-sum">
        <div className="pact-bar" aria-hidden="true"><i style={{ width: `${rule.part * 100}%` }} />{those.map((one) => <i key={one.person.id} style={{ width: `${one.part * 100}%` }} />)}<span /></div>
        <p>{fill(t.own, { part: partText(rule.part) })}. <strong>{fill(t.together, { part: partText(part) })}</strong>: {part > 0.5 ? t.majority : t.short}</p>
      </div>
      <ProposalButton
        label={t.go} className="primary" disabled={those.length === 0} onDone={onDone}
        proposal={{ title: t.title, text: fill(t.text, words), facts: [], note: fill(t.note, { years: fmtNumber(view.pactYears) }), command: { c: 'offerPact', companyId, memberIds: those.map(({ person }) => person.id) }, quiet: true, done: fill(t.done, words) }}
      />
    </>
  );
}

export function Pacts({ view, meId }: { view: EstateNowView; meId: Id }) {
  const tellDone = useStore((s) => s.tellDone), id = useId(), onDone = (text: string) => tellDone({ kind: 'done', text });
  const bound = new Set(view.pacts.map(({ company }) => company.id)), free = view.held.filter(({ company }) => !bound.has(company.id));
  const [chosen, setCompany] = useState<Id | null>(null), companyId = chosen ?? (free.length === 1 ? free[0]!.company.id : null);
  return (
    <div className="estate-two">
      <Panel title={t.propose} testId="pact-form">
        <p className="estate-lead">{t.lead}</p>
        {free.length === 0 ? <p className="quiet">{t.noCompany}</p> : (
          <div className="choice">
            <label htmlFor={id}>{t.where}</label>
            <select id={id} value={companyId ?? ''} onChange={(e) => setCompany(Number(e.target.value))}>
              <option value="" disabled>{t.choose}</option>
              {free.map(({ company }) => <option key={company.id} value={company.id}>{company.name}</option>)}
            </select>
          </div>
        )}
        {companyId !== null && <Offer key={companyId} view={view} companyId={companyId} onDone={onDone} />}
      </Panel>
      <Panel title={t.now} testId="pacts-now">
        {view.pacts.length === 0 ? <p className="quiet">{t.none}</p> : <ul className="pacts-now">{view.pacts.map((pact) => <Pact key={pact.id} pact={pact} meId={meId} onDone={onDone} />)}</ul>}
      </Panel>
    </div>
  );
}
