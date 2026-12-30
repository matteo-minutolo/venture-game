import { useId } from 'react';
import type { ReactNode } from 'react';
import type { TradingBlockView } from '../../../engine/viewTypes';
import { fmtDate } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import '../chairDesk.css';

const t = it.career;

/** Why whoever has, or has left, a post there may not trade its shares now, and what is sure of when they may. */
function reasonOf({ why, left, dayIso, dayIs, isOfFace }: TradingBlockView, isListed: boolean): string[] {
  const reason = isListed ? why : why === 'atRisk' ? 'atRiskPrivate' : why === 'setbackSettled' ? 'setbackSettledPrivate' : why;
  const text = t.tradingBlock[left ? 'left' : 'inPost'][isOfFace === true ? 'talkOfFace' : reason];
  if (dayIso !== null && dayIs !== null) return [text, fill(t.tradingWhen[dayIs], { date: fmtDate(dayIso) })];
  return reason === 'quarter' ? [text] : [text, t.tradingWhen[reason === 'setbackSettledPrivate' ? 'setbackSettled' : reason]];
}

interface Props {
  block: TradingBlockView;
  isListed: boolean;
  id?: string;
  /** What they may do all the same. */
  children?: ReactNode;
}

export function TradingReason({ block, isListed, id, children }: Props) {
  return (
    <div className="trading-block" id={id} data-testid="trading-block">
      {reasonOf(block, isListed).map((text) => (
        <p key={text}>{text}</p>
      ))}
      {children}
    </div>
  );
}

/** In place of the fields: the same button, that cannot be pressed, and why. */
export function TradingBlock({ submit, ...reason }: Omit<Props, 'id' | 'children'> & { submit: string }) {
  const id = useId();
  return (
    <>
      <TradingReason {...reason} id={id} />
      <button type="button" className="primary" disabled aria-describedby={id}>
        {submit}
      </button>
    </>
  );
}
