/** More money of the founder's own in a company that is still small: how much, how long it lasts, and the part they then have. */
import { useState } from 'react';
import type { Cents } from '../../engine/types';
import type { CompanyView, FoundedView } from '../../engine/viewTypes';
import { fmtExactMoney, fmtNumber, fmtStake } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { fill } from '../../i18n/it';
import { ActionForm } from './actions/ActionForm';
import { AmountInput } from './AmountInput';
import type { Proposal } from './ConfirmDialog';
import { lastsText } from './founding/draft';

const t = founding.addMoney;
/** Months after which how many more they are says nothing. */
const MONTHS_MOST = 60;

/** How long an amount pays for what is lost each month; null if nothing is. */
const timeOf = (amount: Cents, burnM: Cents): string | null => {
  if (burnM <= 0) return null;
  const months = Math.floor(amount / burnM);
  return lastsText({ months: Math.min(months, MONTHS_MOST), orMore: months >= MONTHS_MOST });
};

export function AddMoney({ view, terms: { pricePerShare, burnM, block } }: { view: CompanyView; terms: NonNullable<FoundedView['addMoney']> }) {
  const [isOpen, setOpen] = useState(false);
  const [amount, setAmount] = useState<Cents | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const { row, position, sharesOutstanding } = view;
  if (row === null || position === null) return null;
  if (block !== null) return <p className="quiet">{t.block[block]}</p>;

  const proposalOf = (asked: Cents): Proposal => {
    const shares = Math.floor(asked / pricePerShare);
    // The cents that do not make a share are not taken.
    const taken = shares * pricePerShare;
    const [now, after] = [position.shares / sharesOutstanding, (position.shares + shares) / (sharesOutstanding + shares)];
    const time = timeOf(taken, burnM);
    const words = { company: row.name, amount: fmtExactMoney(taken) };
    return {
      title: t.confirm,
      text: fill(t.text, words),
      facts: [
        { label: t.newShares, value: fmtNumber(shares) },
        { label: t.part, value: now === after ? fmtStake(after) : fill(t.partChange, { now: fmtStake(now), after: fmtStake(after) }) },
        ...(time === null ? [] : [{ label: t.lasts, value: time }]),
        { label: t.cashAfter, value: fmtExactMoney(position.cash - taken) },
      ],
      note: t.risk,
      command: { c: 'addOwnMoney', companyId: row.id, amount: asked },
      quiet: true,
      done: fill(t.done, words),
    };
  };
  return (
    <div className="add-money">
      <div className="founder-close">
        <p className="quiet">{t.lead}</p>
        <button
          type="button" className="control" aria-expanded={isOpen}
          onClick={() => {
            setOpen(!isOpen);
            setAmount(null);
            setDone(null);
          }}
        >
          {t.open}
        </button>
      </div>
      {done !== null && <p role="status" className="gain">{done}</p>}
      {isOpen && (
        <ActionForm
          submit={t.submit}
          proposal={amount === null ? null : proposalOf(amount)}
          onDone={(text) => {
            setOpen(false);
            setAmount(null);
            setDone(text);
          }}
        >
          <AmountInput
            label={t.amount}
            hint={<span className="quiet num">{fill(founding.money.have, { amount: fmtExactMoney(position.cash) })}</span>}
            available={position.cash}
            check={(value) => (value < pricePerShare ? fill(t.tooLittle, { amount: fmtExactMoney(pricePerShare) }) : null)}
            echo={(value) => {
              const time = timeOf(value, burnM);
              return time === null ? fmtExactMoney(value) : fill(t.echo, { amount: fmtExactMoney(value), time });
            }}
            onValid={setAmount}
          />
        </ActionForm>
      )}
    </div>
  );
}
