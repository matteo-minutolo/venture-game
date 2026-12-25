import { useState } from 'react';
import type { FoundingSector, FoundingView, LeaderView } from '../../../engine/viewTypes';
import { fmtMoney, fmtPay, fmtPctWithArticle } from '../../../i18n/format';
import { founding } from '../../../i18n/founding';
import { fill } from '../../../i18n/it';
import { AmountInput } from '../AmountInput';
import { Segmented } from '../Segmented';
import { fmtPermille, lastsText, monthsText, netOf, poolChoices, poolOf, readyAmounts, spendM, useMoneyMonths } from './draft';
import type { Draft, MoneyMonths } from './draft';

const t = founding.money;
/** With less than this there is hardly the time to find investors. */
const FEW_MONTHS = 6;

interface Props {
  view: FoundingView;
  sector: FoundingSector;
  leader: LeaderView | null;
  draft: Draft;
  /** That the money lasts. */
  months: MoneyMonths;
  /** Without the spaces around it. */
  name: string;
  onChange(part: Partial<Draft>): void;
}

/** An amount to choose with one press, and how long it lasts. */
function Ready({ amount, sector, leader, isChosen, isOut, onChoose }: Pick<Props, 'sector' | 'leader'> & {
  amount: number; isChosen: boolean; isOut: boolean; onChoose(): void;
}) {
  const months = useMoneyMonths(sector.id, amount, leader?.payM ?? 0);
  return (
    <button type="button" className="control num" aria-pressed={isChosen} disabled={isOut} onClick={onChoose}>
      <strong>{fmtMoney(amount)}</strong>{' '}
      <span>{months !== null && months !== 'unknown' && lastsText(months)}</span>
    </button>
  );
}

function Amount({ view, sector, leader, draft, months, onChange }: Props) {
  // Written by a button, the field begins again from there.
  const [written, setWritten] = useState({ times: 0, amount: draft.capital });
  const { capital } = draft;
  const isShort = months !== null && months !== 'unknown' && months.months < FEW_MONTHS;
  const lasts = () => {
    if (capital === null) return null;
    if (months === null) return t.working;
    const costs = fmtPay(spendM(sector, leader));
    if (months === 'unknown') return fill(t.lastsUnknown, { costs });
    return fill(isShort ? t.lastsLittle : t.lasts, { costs, time: lastsText(months) });
  };
  return (
    <div className="found-amount">
      <AmountInput
        key={written.times}
        label={t.amount}
        hint={<span className="quiet num">{fill(t.have, { amount: fmtMoney(view.cash) })}</span>}
        available={view.cash}
        check={(value) => (value < sector.minCapital ? fill(t.atLeast, { amount: fmtMoney(sector.minCapital) }) : null)}
        initial={written.amount === null ? undefined : written.amount / 100}
        echo={(value) => fill(t.arrives, { net: fmtMoney(netOf(value, view)), cost: fmtMoney(value - netOf(value, view)) })}
        onValid={(value) => onChange({ capital: value })}
      />
      <div className="found-picks" role="group" aria-label={t.picks}>
        {readyAmounts(sector).map((amount) => (
          <Ready
            key={amount}
            amount={amount}
            sector={sector}
            leader={leader}
            isChosen={capital === amount}
            isOut={amount > view.cash}
            onChoose={() => setWritten({ times: written.times + 1, amount })}
          />
        ))}
      </div>
      <p className={isShort ? 'found-lasts loss num' : 'found-lasts num'} role="status" data-testid="money-lasts">
        {lasts()}
      </p>
    </div>
  );
}

/** What they will have and what they may lose, before the button that does it. */
function Summary({ view, leader, draft, name }: Props & { draft: Draft & { capital: number } }) {
  const { cash, lead, lockMonths } = view;
  const { capital } = draft;
  const pool = poolOf(draft, view);
  const isTired = leader === null && lead.after > lead.limit;
  const has = [
    leader === null ? fill(t.ownsAll, { name }) : fill(t.ownsPart, {
      mine: fmtPermille(1000 - leader.sharesPermille), name, theirs: fmtPermille(leader.sharesPermille), leader: leader.person.name,
    }),
    pool > 0 && fill(t.ownsPool, { part: fmtPermille(pool) }),
    cash === capital ? t.leftNone : fill(t.left, { amount: fmtMoney(cash - capital) }),
    founding.worth,
    leader === null ? founding.born : t.quality,
  ];
  const risks = [
    `${fill(t.loseAll, { amount: fmtMoney(capital) })} ${fill(t.fees, { amount: fmtMoney(capital - netOf(capital, view)) })}`,
    lockMonths > 0 && fill(founding.noSelling, { time: monthsText(lockMonths) }),
    leader === null && lead.salaryLost > 0 && fill(t.salary, { amount: fmtPay(lead.salaryLost) }),
    isTired && fill(t.tired, { part: fmtPctWithArticle(lead.focusAfter / lead.focus) }),
    leader === null && t.control,
  ];
  const list = (lines: (string | false)[]) => (
    <ul className="num">{lines.map((line) => line !== false && <li key={line}>{line}</li>)}</ul>
  );
  return (
    <div className="found-summary">
      <section>
        <h3>{t.owns}</h3>
        {list(has)}
      </section>
      <section className="found-risks">
        <h3>{t.risks}</h3>
        {list(risks)}
      </section>
    </div>
  );
}

export function MoneyStep(props: Props) {
  const { view, draft, onChange } = props;
  const { capital } = draft;
  return (
    <>
      <div className="found-money">
        <Amount {...props} />
        <div className="found-pool">
          <span aria-hidden="true">{t.pool}</span>
          <Segmented
            label={t.pool}
            options={poolChoices(view).map((permille) => ({ value: String(permille), label: fmtPermille(permille) }))}
            value={String(poolOf(draft, view))}
            onChange={(permille) => onChange({ poolPermille: Number(permille) })}
          />
          <p className="quiet">{t.poolHelp}</p>
        </div>
      </div>
      {capital !== null && <Summary {...props} draft={{ ...draft, capital }} />}
    </>
  );
}
