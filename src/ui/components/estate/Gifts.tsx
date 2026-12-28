/** Giving something away while alive: to whom, what, what tax there is on it, and what cannot be taken back. */
import { useId, useState } from 'react';
import type { Cents, Id } from '../../../engine/types';
import type { EstateNowView, GiftTerms, PortfolioRow } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fmtDate, fmtExactMoney, fmtNumber, fmtShares, fmtStake } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { ActionForm } from '../actions/ActionForm';
import { AmountInput } from '../AmountInput';
import { Fact, Panel } from '../Panel';
import { PickPerson } from './Heirs';
import { moneyText, nameOf, ruleOf } from './words';

const t = estatePage.gifts;

function Made({ gifts }: { gifts: EstateNowView['gifts'] }) {
  return (
    <Panel title={t.made} testId="gifts-made">
      {gifts.made.length === 0 ? <p className="quiet">{t.none}</p> : (
        <ul className="gifts-made">
          {gifts.made.map(({ to, iso, company, value, tax }, i) => (
            <li key={i}>
              <span className="num quiet">{fmtDate(iso)}</span> <b>{to === null ? t.gone : nameOf(to)}</b>
              <span>{company === null ? t.cash : fill(t.shares, { company: company.name })}</span>
              <span className="num">{moneyText(value)}{tax > 0 && <small className="quiet"> {fill(t.taxPaid, { tax: moneyText(tax) })}</small>}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function Gifts({ view }: { view: EstateNowView }) {
  const portfolio = useSimQuery<PortfolioRow[]>('portfolio').answer?.value ?? [];
  const tellDone = useStore((s) => s.tellDone), id = useId();
  const [to, setTo] = useState<Id | null>(view.relatives[0]?.person.id ?? null), [companyId, setCompany] = useState<Id | null>(null), [amount, setAmount] = useState<number | null>(null), [times, setTimes] = useState(0);
  const { answer } = useSimQuery<GiftTerms>('gift', to, companyId, amount ?? 0);
  const terms = amount !== null && JSON.stringify(answer?.args) === JSON.stringify([to, companyId, amount]) ? answer!.value : null;
  const row = portfolio.find((one) => one.companyId === companyId), whom = view.relatives.find(({ person }) => person.id === to)?.person;
  const whole = row === undefined ? 1 : Math.round(row.shares / row.stake), after = row === undefined || amount === null ? null : (row.shares - amount) / whole;
  const what = row === undefined ? fmtExactMoney((amount ?? 0) as Cents) : `${fmtShares(amount ?? 0)} di ${row.name}`, words = { name: whom === undefined ? '' : nameOf(whom), what };
  const facts = terms === null || terms.block !== null ? [] : [
    ...(row === undefined ? [] : [{ label: t.value, value: moneyText(terms.value) }]), { label: t.tax, value: terms.tax === 0 ? t.noTax : fmtExactMoney(terms.tax) },
    row === undefined ? { label: t.leaves, value: fmtExactMoney(view.cash - (amount ?? 0) - terms.tax) } : { label: t.youKeep, value: fmtStake(after!) },
  ];
  const losesHalf = row !== undefined && after !== null && row.stake > 0.5 && after <= 0.5, years = { counts: fill(t.counts, { years: fmtNumber(view.gifts.countYears) }), answers: fill(t.answers, { years: fmtNumber(view.gifts.answerYears) }) };
  const { left } = view.gifts;
  return (
    <div className="estate-two">
      <Panel title={t.give} testId="gift-form">
        <p className="estate-lead">{t.lead}</p>
        <PickPerson label={t.whom} value={to} onPick={setTo} people={view.relatives} />
        <ActionForm
          key={times} submit={t.go} onDone={(text) => { tellDone({ kind: 'done', text }); setAmount(null); setTimes(times + 1); }}
          proposal={terms === null || terms.block !== null || whom === undefined || amount === null ? null : {
            title: t.title, text: `${fill(t.text, words)} ${t.back}`, facts, note: `${years.counts} ${years.answers}`, command: { c: 'give', to: whom.id, companyId, amount, tax: terms.tax }, refusals: { termsChanged: t.changed }, quiet: true, done: fill(t.done, words),
          }}
        >
          <div className="choice">
            <label htmlFor={id}>{t.what}</label>
            <select id={id} value={companyId ?? 0} onChange={(e) => { setCompany(Number(e.target.value) || null); setAmount(null); }}>
              <option value={0}>{t.cash}</option>
              {portfolio.map((one) => <option key={one.companyId} value={one.companyId}>{fill(t.shares, { company: one.name })}</option>)}
            </select>
          </div>
          {row === undefined ? <AmountInput key="cash" label={t.howMuch} available={Math.max(0, view.cash)} onValid={setAmount} />
            : <AmountInput key={row.companyId} label={t.howMany} unit="shares" available={row.shares} tooMuch={it.errors.insufficientShares} fillAll={t.all} echo={(n) => `${fmtShares(n)}: ${fmtStake(n / whole)}`} onValid={setAmount} />}
          {facts.length > 0 && <dl className="pairs">{facts.map(({ label, value }) => <Fact key={label} label={label}><span className="num">{value}</span></Fact>)}</dl>}
          {terms !== null && terms.block !== null && <p className="loss" role="alert">{it.errors[terms.block]}</p>}
          {losesHalf && <p className="majority-lost" role="alert">{fill(t.loses, { company: row.name })}</p>}
        </ActionForm>
      </Panel>
      <div>
        <Panel title={t.back}>
          <ul className="estate-notes"><li>{fill(t.taxRule, ruleOf(view.taxRule))}</li><li>{years.counts}</li><li>{years.answers}</li><li>{left === 0 ? t.leftNone : left === 1 ? t.leftOne : fill(t.left, { n: fmtNumber(left) })}</li></ul>
        </Panel>
        <Made gifts={view.gifts} />
      </div>
    </div>
  );
}
