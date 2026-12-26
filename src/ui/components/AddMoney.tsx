/** More money of the founder's own in a company that is still small: how much, how long it lasts, and the part they then have. */
import { useState } from 'react';
import { monthsAdded } from '../../engine/moneyAhead';
import type { Cents, Id } from '../../engine/types';
import type { CompanyView, FoundedView } from '../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtNumber, fmtStake } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { fill } from '../../i18n/it';
import { ActionForm } from './actions/ActionForm';
import { AmountInput } from './AmountInput';
import type { Proposal } from './ConfirmDialog';
import { lastsText } from './founding/draft';

const t = founding.addMoney;
type Terms = NonNullable<FoundedView['addMoney']>;

/** How much longer that amount makes it last, once it has paid what is owed; null if nothing is lost, or it does not reach so far. */
function timeOf(terms: Terms, amount: Cents): string | null {
  const added = monthsAdded(terms, amount);
  return added === null ? null : lastsText(added);
}

export function AddMoney({ view, terms }: { view: CompanyView; terms: Terms }) {
  const { pricePerShare, block } = terms;
  const [isOpen, setOpen] = useState(false);
  const [amount, setAmount] = useState<Cents | null>(null);
  const [done, setDone] = useState<string | null>(null);
  /** The vote on new capital that was open when they put money in: with enough of it, it is withdrawn. */
  const [asked, setAsked] = useState<Id | null>(null);
  const { row, position, sharesOutstanding, red } = view;
  /** Less than that leaves it below zero when the month closes, and it fails all the same. */
  const missing = red?.needs?.total ?? 0;
  const capitalVote = view.openMotions.find(({ kind }) => kind === 'capitalIncrease');
  const isWithdrawn = asked !== null && capitalVote?.id !== asked;
  if (row === null || position === null) return null;
  if (block !== null) return <p className="quiet">{t.block[block]}</p>;

  const proposalOf = (asked: Cents): Proposal => {
    const shares = Math.floor(asked / pricePerShare);
    // The cents that do not make a share are not taken.
    const taken = shares * pricePerShare;
    const [now, after] = [position.shares / sharesOutstanding, (position.shares + shares) / (sharesOutstanding + shares)];
    const time = taken < missing ? null : timeOf(terms, taken);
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
      note: red !== undefined && taken < missing ? `${fill(founding.red.stillFails, { date: fmtDate(red.failsIso) })} ${t.risk}` : t.risk,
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
          id="add-money" type="button" className="control" aria-expanded={isOpen}
          onClick={() => {
            setOpen(!isOpen);
            setAmount(null);
            setDone(null);
          }}
        >
          {t.open}
        </button>
      </div>
      {done !== null && <p role="status" className="gain">{done}{isWithdrawn && ` ${t.withdrawn}`}</p>}
      {isOpen && (
        <ActionForm
          submit={t.submit}
          proposal={amount === null ? null : proposalOf(amount)}
          onDone={(text) => {
            setOpen(false);
            setAmount(null);
            setDone(text);
            setAsked(capitalVote?.id ?? null);
          }}
        >
          <AmountInput
            label={t.amount}
            hint={<span className="quiet num">{fill(founding.money.have, { amount: fmtExactMoney(position.cash) })}</span>}
            available={position.cash}
            check={(value) => (value < pricePerShare ? fill(t.tooLittle, { amount: fmtExactMoney(pricePerShare) }) : null)}
            echo={(value) => {
              const time = timeOf(terms, value);
              const words = { amount: fmtExactMoney(value), missing: fmtExactMoney(missing) };
              if (red !== undefined && value < missing) return fill(founding.red.notEnough, { ...words, fails: fmtDate(red.failsIso), date: fmtDate(red.dueIso) });
              if (time === null) return words.amount;
              return fill((red?.needs?.owed ?? 0) > 0 ? founding.red.justBack : t.echo, { ...words, time });
            }}
            onValid={setAmount}
          />
        </ActionForm>
      )}
    </div>
  );
}
