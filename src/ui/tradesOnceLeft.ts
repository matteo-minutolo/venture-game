import type { TradesOnceLeftView } from '../engine/viewTypes';
import { fmtDate } from '../i18n/format';
import { fill, it } from '../i18n/it';

/** Whether they will be able to trade the shares of a company once they have left a post there, and if not until when. */
export function tradesOnceLeft(then: TradesOnceLeftView | null): string {
  const { trades } = it.chair.post;
  if (then === null) return '';
  const { block, open } = then;
  if (block === null) {
    return open === null ? trades.free : fill(trades.open, { until: fmtDate(open.untilIso), again: fmtDate(open.againIso) });
  }
  if (!block.left || block.dayIso === null) return trades.otherPost;
  // Until they answer there is no day: it may lose nothing.
  if (block.said === 'waits') return trades.talkWaits;
  const why = block.said === 'face' ? 'talkOfFace' : block.said === 'before' ? 'talkOfBefore' : block.why;
  // Of the days of the quarter the sentence says the day itself.
  const when = block.why === 'quarter' ? '' : ` ${trades[block.dayIs === 'exact' ? 'exact' : 'latest']}`;
  return fill(`${trades[why]}${when}`, { date: fmtDate(block.dayIso) });
}
