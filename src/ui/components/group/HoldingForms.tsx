/** What who leads a holding asks for and no other company does the same way: a dividend out of what it has in cash, and going public. */
import { useState } from 'react';
import type { CompanyRow, HoldingView, PayOutView } from '../../../engine/viewTypes';
import { fmtPay, fmtNumber, withArticle } from '../../../i18n/format';
import { groupPage } from '../../../i18n/groupPage';
import { fill, it } from '../../../i18n/it';
import { mandate } from '../../../i18n/mandate';
import { useSimQuery } from '../../useSimQuery';
import { ActionForm } from '../actions/ActionForm';
import type { Proposal } from '../ConfirmDialog';
import type { FormProps } from '../MandateForms';
import { Fact } from '../Panel';
import { Segmented } from '../Segmented';
import { partText } from './knots';

const t = groupPage.desk;
type Payout = keyof typeof t.dividend.parts;
const PAYOUTS = (['0.25', '0.5', '1'] as const).map((value) => ({ value, label: t.dividend.parts[value] }));

/** The sums are those that would be paid: they are asked of who pays them, tax and all. */
export function HoldingDividendForm({ view, row, done, onDone }: FormProps) {
  const d = t.dividend;
  const [payout, setPayout] = useState<Payout>('0.5');
  const { answer } = useSimQuery<PayOutView | null>('payOut', row.id, Number(payout));
  const isKnown = answer !== null && answer.args[1] === Number(payout), pays = isKnown ? answer.value : null;
  const facts = pays === null ? [] : [
    { label: d.total, value: fmtPay(pays.total) },
    ...pays.to.flatMap(({ name, isMe, gross, tax, net }) => (isMe
      ? [...(gross === pays.total ? [] : [{ label: d.toMe, value: fmtPay(gross) }]), { label: d.tax, value: tax === 0 ? it.action.noTax : fmtPay(tax) }, { label: d.net, value: fmtPay(net) }]
      : [{ label: fill(d.toHolding, { name }), value: fmtPay(net) }])),
    { label: d.keeps, value: fmtPay(pays.keeps) },
  ];
  const isAsked = (view.deciders?.dividend ?? 'leader') !== 'leader', note = [payout === '1' && pays !== null && d.lastsSix, isAsked && d.asked].filter(Boolean).join(' ') || undefined;
  return (
    <ActionForm
      submit={mandate.dividend.submit} onDone={onDone} note={note}
      proposal={pays === null ? null : {
        title: isAsked ? mandate.dividend.confirm : d.confirmAlone, text: fill(d.text, { company: row.name, part: d.partInText[payout], total: fmtPay(pays.total) }), facts, ...(note !== undefined && { note }),
        command: { c: 'askDividend', companyId: row.id, payout: Number(payout) }, refusals: { ...mandate.block, ...mandate.blockOf.dividend, outOfRange: d.nothing }, done,
      }}
    >
      <p className="quiet">{d.lead}</p>
      <p>{d.part}</p>
      <Segmented<Payout> label={d.part} options={PAYOUTS} value={payout} onChange={setPayout} />
      {isKnown && pays === null && <p className="quiet">{d.nothing}</p>}
      {facts.length > 0 && <dl className="pairs">{facts.map(({ label, value }) => <Fact key={label} label={label}><span className="num">{value}</span></Fact>)}</dl>}
    </ActionForm>
  );
}

/** Going public: what part goes to the market, what is left to the player and who decides after, and that there is no way back. */
export function holdingListing({ id, name }: CompanyRow, { ifListed, isMine }: HoldingView): Proposal {
  const l = t.listing, { float, before, after, staysMine, hasPrivate } = ifListed ?? { float: 0, before: 0, after: 0, staysMine: false, hasPrivate: false };
  return {
    title: fill(l.title, { name }), text: fill(l.text, { float: withArticle(`${fmtNumber(Math.round(float * 100))}%`) }),
    facts: [{ label: l.mine, value: fill(l.partMoves, { before: partText(before), after: partText(after) }) }, ...(isMine ? [{ label: l.command, value: staysMine ? l.stays : <strong className="loss">{l.goes}</strong> }] : [])],
    note: [isMine && !staysMine && l.lost, hasPrivate && l.noWayBack, mandate.listing.note].filter(Boolean).join(' '),
    command: { c: 'askShareholders', companyId: id, kind: 'ipo' }, refusals: mandate.block, done: mandate.asked.shareholders,
  };
}
