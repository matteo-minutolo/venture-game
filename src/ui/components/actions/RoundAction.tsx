import { useState } from 'react';
import type { Cents } from '../../../engine/types';
import type { RoundView } from '../../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtNumber, fmtShares, fmtStake } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { agreedValue, fullAllotment } from '../../deals';
import { AmountInput } from '../AmountInput';
import type { Proposal } from '../ConfirmDialog';
import { Money } from '../Money';
import { Fact } from '../Panel';
import { RoundTerms } from '../RoundTerms';
import { ActionForm, Pending } from './ActionForm';
import type { ActionProps } from './ActionForm';

const t = it.action;

export function withdrawSubscription(round: RoundView, cash: Cents): Proposal {
  const amount = fmtExactMoney(round.myCommitment);
  return {
    title: t.withdrawRound,
    text: fill(t.withdrawRoundText, { company: round.companyName, amount }),
    facts: [
      { label: t.backToCash, value: amount },
      { label: t.cashAfter, value: fmtExactMoney(cash + round.myCommitment) },
    ],
    command: { c: 'cancelSubscription', roundId: round.id },
    done: fill(t.doneWithdraw, { amount }),
  };
}

/** Why the round would not take the amount, beyond what the player can afford. */
function refusalOf(round: RoundView, amount: number): string | null {
  const { minTicket, myPreemption, targetAmount, pricePerShare } = round;
  if (amount > targetAmount) return fill(t.aboveTarget, { target: fmtExactMoney(targetAmount) });
  if (amount < minTicket && amount > myPreemption) {
    const words = { min: fmtExactMoney(minTicket), preemption: fmtExactMoney(myPreemption) };
    return fill(myPreemption > 0 && myPreemption < minTicket ? t.belowTicketHolder : t.belowTicket, words);
  }
  if (amount < pricePerShare) return fill(t.belowShare, { price: fmtExactMoney(pricePerShare) });
  return null;
}

function subscription(round: RoundView, cash: number, amount: number): Proposal {
  const { shares, stake } = fullAllotment(round, amount);
  const money = fmtExactMoney(amount);
  const date = fmtDate(round.closesIso);
  const replaced = fill(t.confirmRoundReplace, { amount: fmtExactMoney(round.myCommitment) });
  const text = fill(t.confirmRoundText, { amount: money, company: round.companyName, date });
  return {
    title: t.confirmRound,
    text: round.myCommitment > 0 ? `${text} ${replaced}` : text,
    facts: [
      { label: t.amount, value: money },
      { label: t.sharesAtMost, value: fmtNumber(shares) },
      { label: t.stakeAtMost, value: fmtStake(stake) },
      { label: t.cashAfter, value: fmtExactMoney(cash + round.myCommitment - amount) },
    ],
    note: t.roundNote,
    command: { c: 'subscribeRound', roundId: round.id, amount },
    done: fill(t.doneRound, { amount: money, date }),
  };
}

/** Puts money in the open round of a company. */
export function RoundAction({ round, position, fresh, onDone }: ActionProps & { round: RoundView }) {
  const [amount, setAmount] = useState<number | null>(null);
  // An earlier subscription comes back when a new one takes its place.
  const available = position.cash + round.myCommitment;
  const echo = (value: number) => {
    const { shares, stake } = fullAllotment(round, value);
    const words = { shares: fmtShares(shares), stake: fmtStake(stake) };
    return `${fmtExactMoney(value)}: ${fill(t.ifAll, words)}`;
  };
  return (
    <>
      <RoundTerms round={round}>
        <Fact label={t.agreedValue} help={t.agreedValueHelp}>
          <Money value={agreedValue(round)} />
        </Fact>
        {round.myPreemption > 0 && (
          <Fact label={t.preemption} help={t.preemptionHelp}>
            <Money value={round.myPreemption} />
          </Fact>
        )}
      </RoundTerms>
      {round.myCommitment > 0 && (
        <Pending
          text={fill(t.subscribed, { amount: fmtExactMoney(round.myCommitment) })}
          fresh={fresh}
          others={0}
          tab="subscriptions"
          proposal={withdrawSubscription(round, position.cash)}
          onDone={onDone}
        />
      )}
      <ActionForm
        submit={t.subscribe}
        proposal={amount === null ? null : subscription(round, position.cash, amount)}
        onDone={(done) => onDone(done, true)}
      >
        <AmountInput
          label={t.amount}
          available={available}
          check={(value) => refusalOf(round, value)}
          echo={echo}
          onValid={setAmount}
        />
        {round.myCommitment === 0 && <p className="action-note">{t.roundShortNote}</p>}
      </ActionForm>
    </>
  );
}
