import { useId, useState } from 'react';
import type { Cents } from '../../../engine/types';
import type { RoundView } from '../../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtNumber, fmtShares, fmtStake } from '../../../i18n/format';
import { founding } from '../../../i18n/founding';
import { fill, it } from '../../../i18n/it';
import { cheapRound } from '../../../i18n/mandate';
import { fullAllotment } from '../../deals';
import { AmountInput } from '../AmountInput';
import { partOf } from '../BoardPreview';
import type { Proposal } from '../ConfirmDialog';
import { Money } from '../Money';
import { Fact } from '../Panel';
import { RoundTerms } from '../RoundTerms';
import { ActionForm, Pending } from './ActionForm';
import type { ActionProps } from './ActionForm';
import { TradingBlock, TradingReason } from './TradingBlock';

const t = it.action;

export function withdrawSubscription(round: RoundView, cash: Cents): Proposal {
  const amount = fmtExactMoney(round.myCommitment);
  const text = fill(t.withdrawRoundText, { company: round.companyName, amount });
  return {
    title: t.withdrawRound,
    // The seat was asked for with the subscription, and goes with it.
    text: round.seat.asked ? `${text} ${t.seatWithdraw}` : text,
    facts: [
      { label: t.backToCash, value: amount },
      { label: t.cashAfter, value: fmtExactMoney(cash + round.myCommitment) },
    ],
    command: { c: 'cancelSubscription', roundId: round.id, ...(round.via !== undefined && { via: round.via.id }) },
    done: fill(t.doneWithdraw, { amount }),
  };
}

/** Why a low price leaves them their own part alone: they asked for it, or they founded the company. */
const cheapWords = (round: RoundView) => (round.cheapForFounder ? founding.cheapRound : cheapRound);

/** Why the round would not take the amount, beyond what the player can afford. */
function refusalOf(round: RoundView, amount: number, isTheirPrice: boolean): string | null {
  const { minTicket, myPreemption, targetAmount, pricePerShare, most, myCommitment, cheapForFounder } = round;
  if (most !== null && amount > most) return fill(isTheirPrice ? cheapWords(round).above : t.abovePart, { amount: fmtExactMoney(most) });
  if (most !== null && !cheapForFounder && amount < myCommitment) return fill(t.belowCommitted, { amount: fmtExactMoney(myCommitment) });
  if (amount > targetAmount) return fill(t.aboveTarget, { target: fmtExactMoney(targetAmount) });
  if (amount < minTicket && amount > myPreemption) {
    const words = { min: fmtExactMoney(minTicket), preemption: fmtExactMoney(myPreemption) };
    return fill(myPreemption > 0 && myPreemption < minTicket ? t.belowTicketHolder : t.belowTicket, words);
  }
  if (amount < pricePerShare) return fill(t.belowShare, { price: fmtExactMoney(pricePerShare) });
  return null;
}

/** Whether the amount buys enough of the new shares for the seat the round offers. */
function isEnoughForSeat(round: RoundView, amount: number): boolean {
  const issued = Math.floor(round.targetAmount / round.pricePerShare);
  return Math.floor(amount / round.pricePerShare) >= Math.ceil(round.seat.minPart * issued);
}

function subscription(round: RoundView, cash: number, amount: number, asksSeat: boolean, stakePerSeat: number, isHeld: boolean): Proposal {
  const { shares, stake } = fullAllotment(round, amount);
  // The seat may come with the shares alone, unasked: that is said beforehand too.
  const reachesSeat = round.myShares / round.sharesOutstanding < stakePerSeat && stake >= stakePerSeat;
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
      ...(asksSeat ? [{ label: t.seatFact, value: t.seatFactAsked }] : []),
    ],
    // The seat is not sure: it is said as an if, here too.
    note: [
      t.roundNote, asksSeat && fill(t.seatNote, { part: partOf(round.seat.minPart) }), isHeld && t.partNote,
    ].filter(Boolean).join(' '),
    // The board before and after is shown where the player confirms, so that the form stays short:
    // even if nothing would change, for who asks for a seat is told when they would not get one.
    ...((asksSeat || reachesSeat) && {
      board: {
        companyId: round.companyId,
        change: { sharesDelta: 0, viaRoundId: round.id, amount, wantsSeat: asksSeat, otherId: null },
        stakePerSeat,
        conditional: true,
        always: asksSeat,
      },
    }),
    command: { c: 'subscribeRound', roundId: round.id, amount, ...(asksSeat && { wantsSeat: true }) },
    done: asksSeat ? `${fill(t.doneRound, { amount: money, date })} ${t.seatAsked}` : fill(t.doneRound, { amount: money, date }),
  };
}

/** The part of a round of their own company from which the player leaves little of it to anybody else. */
const MOSTLY_THEIRS = 0.5;

/** A fraction of the target in a sentence: metà, il 70%, l’80%. */
function partText(part: number): string {
  if (part === 0.5) return t.half;
  // To the thousandth of a point, not to show the noise of the product.
  const percent = Math.round(part * 100_000) / 1000;
  const whole = Math.floor(percent);
  // The article goes by how the number is said: uno, otto, undici and ottanta start with a vowel.
  const article = whole === 1 || whole === 8 || whole === 11 || (whole >= 80 && whole < 90) ? 'l’' : whole === 0 ? 'lo ' : 'il ';
  return `${article}${String(percent).replace('.', ',')}%`;
}

/** Puts money in the open round of a company. */
export function RoundAction({ view, row, round, position, rules, fresh, onDone }: ActionProps & { round: RoundView }) {
  const [amount, setAmount] = useState<number | null>(null);
  /** Null until the player touches the box: it then says what they have asked already. */
  const [chosen, setWantsSeat] = useState<boolean | null>(null);
  const wantsSeat = chosen ?? round.seat.asked;
  const asksSeat = round.seat.offered && wantsSeat;
  const part = partOf(round.seat.minPart);
  const isTooLittle = asksSeat && amount !== null && !isEnoughForSeat(round, amount);
  const block = view.tradingBlock;
  const { most } = round;
  const whyId = useId();
  // Kept from trading, they may still take their part: unless it is not even a share, or is all in already.
  const isClosed = most !== null && (most < round.pricePerShare || (!round.cheapForFounder && round.myCommitment >= most));
  // Not for their post, then: the price is below what they think a share is worth, and they asked for it or founded the company.
  const isTheirPrice = most !== null && block === null;
  // An earlier subscription comes back when a new one takes its place.
  const available = position.cash + round.myCommitment;
  const echo = (value: number) => {
    const { shares, stake } = fullAllotment(round, value);
    const words = { shares: fmtShares(shares), stake: fmtStake(stake) };
    return `${fmtExactMoney(value)}: ${fill(t.ifAll, words)}`;
  };
  const notes = [
    ...(view.founded !== null && amount !== null && amount > MOSTLY_THEIRS * round.targetAmount ? [founding.mostlyYours] : []),
    ...(round.myCommitment === 0 ? [fill(t.roundShortNote, { part: partText(rules.roundMinFill) })] : []),
  ];
  return (
    <>
      <RoundTerms round={round}>
        <Fact label={t.agreedValue} help={t.agreedValueHelp}>
          <Money value={round.offer.agreed} />
        </Fact>
        {round.myPreemption > 0 && (
          <Fact label={t.preemption} help={t.preemptionHelp}>
            <Money value={round.myPreemption} />
          </Fact>
        )}
      </RoundTerms>
      {round.myCommitment > 0 && (
        <Pending
          text={`${fill(t.subscribed, { amount: fmtExactMoney(round.myCommitment) })}${round.seat.asked ? ` ${t.seatAsked}` : ''}`}
          fresh={fresh}
          others={0}
          tab="subscriptions"
          proposal={withdrawSubscription(round, position.cash)}
          isHeld={block !== null}
          onDone={onDone}
        />
      )}
      {block !== null && most !== null && !isClosed && (
        <TradingReason block={block} isListed={row.listed}>
          <p>{fill(t.partOnly, { amount: fmtExactMoney(most) })}</p>
        </TradingReason>
      )}
      {isTheirPrice && !isClosed && <p className="action-note">{fill(cheapWords(round).only, { amount: fmtExactMoney(most) })}</p>}
      {block !== null && isClosed ? (
        <TradingBlock block={block} isListed={row.listed} submit={t.subscribe} />
      ) : isTheirPrice && isClosed ? (
        <>
          <p className="action-note" id={whyId}>
            {most > 0 && round.myCommitment >= most ? cheapWords(round).done : cheapWords(round).none}
          </p>
          <button type="button" className="primary" disabled aria-describedby={whyId}>
            {t.subscribe}
          </button>
        </>
      ) : (
        <ActionForm
          submit={t.subscribe}
          proposal={amount === null ? null : subscription(round, position.cash, amount, asksSeat, rules.stakePerSeat, block !== null)}
          onDone={(done) => onDone(done, true)}
          // The warning takes the place of the other: the confirmation says both.
          note={isTooLittle ? (
            <p className="seat-warning" role="status">
              {fill(t.seatTooLittle, { part })}
            </p>
          ) : notes.length > 0 && notes.map((note) => <p key={note}>{note}</p>)}
        >
          <AmountInput
            label={t.amount}
            available={available}
            check={(value) => refusalOf(round, value, isTheirPrice)}
            echo={echo}
            onValid={setAmount}
            // Beside the label, where it takes no room: what it means is said once it is ticked.
            hint={round.seat.offered && (
              <label className="check seat-check" title={fill(t.seatHint, { part })}>
                <input type="checkbox" checked={wantsSeat} onChange={(e) => setWantsSeat(e.target.checked)} />
                {t.seatAsk}
              </label>
            )}
          />
        </ActionForm>
      )}
    </>
  );
}
