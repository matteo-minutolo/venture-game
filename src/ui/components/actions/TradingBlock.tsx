import { useId } from 'react';
import type { CompanyView } from '../../../engine/viewTypes';
import { fmtDate } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import '../chairDesk.css';

const t = it.career;

/** Why whoever has a post there may not trade its shares now, and from when they may. */
function reasonOf({ untilIso }: NonNullable<CompanyView['tradingBlock']>): string[] {
  // Without a day it is not the calendar that stops them: the rule of the quarter would be false.
  if (untilIso === null) return [t.tradingAtRisk];
  return [t.tradingBlock, fill(t.tradingFrom, { date: fmtDate(untilIso) })];
}

/** In place of the fields: the same button, that cannot be pressed, and why. */
export function TradingBlock({ block, submit }: { block: NonNullable<CompanyView['tradingBlock']>; submit: string }) {
  const id = useId();
  return (
    <>
      <div className="trading-block" id={id} data-testid="trading-block">
        {reasonOf(block).map((text) => (
          <p key={text}>{text}</p>
        ))}
      </div>
      <button type="button" className="primary" disabled aria-describedby={id}>
        {submit}
      </button>
    </>
  );
}
