import type { ReactNode } from 'react';
import type { RoundView } from '../../engine/viewTypes';
import { fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { Money } from './Money';
import { Fact } from './Panel';

const t = it.company;

export function daysLeft(n: number): string {
  if (n <= 0) return t.daysLeftNone;
  return n === 1 ? t.daysLeftOne : fill(t.daysLeft, { n: fmtNumber(n) });
}

/** What an open round asks and offers, after or among other facts. */
export function RoundTerms({ round, before, children }: {
  round: RoundView;
  before?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <dl className="pairs">
      {before}
      <Fact label={t.target}>
        <Money value={round.targetAmount} />
      </Fact>
      <Fact label={t.price}>
        <Money value={round.pricePerShare} />
      </Fact>
      {children}
      <Fact label={t.minTicket}>
        <Money value={round.minTicket} />
      </Fact>
      <Fact label={t.closes}>
        <span className="num">
          {fmtDate(round.closesIso)} ({daysLeft(round.daysLeft)})
        </span>
      </Fact>
    </dl>
  );
}
