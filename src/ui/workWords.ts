/** The same words for the news of the player's work in the notices and in the list of the news. */
import type { LeaveHow, LostWhy, PurchaseEnd, PurchaseWhy } from '../engine/types';
import type { RedView } from '../engine/viewTypes';
import type { CashAlert, FailedAlert } from '../worker/protocol';
import { fmtDate, fmtExactMoney } from '../i18n/format';
import { founding } from '../i18n/founding';
import { groupPage } from '../i18n/groupPage';
import { fill, it } from '../i18n/it';

/** A post lost, by how and why; `why` is known only of a company that let them go. */
export function lostText(how: LeaveHow, why: LostWhy | null): string {
  const { lost, laidOff } = it.career.jobs.notice;
  return why === null ? lost[how] ?? lost.other : laidOff[why];
}

/** How a purchase ended: what was never put to the others and what came to nothing after are the same to who reads. */
export function purchaseText(outcome: PurchaseEnd): string {
  const { bought, refused, nothing } = it.news.purchase;
  return outcome === 'bought' ? bought : outcome === 'refused' ? refused : nothing;
}

export const purchaseWhy = (why: PurchaseWhy | null): string => (why === null ? it.news.purchase.unknown : it.news.purchase.why[why]);

/** What it takes for a company below zero to be above when the month closes, before which day, and when it fails otherwise; `saysNow`: after how it is today. */
export function redText({ needs, dueIso, failsIso }: RedView, saysNow = true): string {
  const t = founding.red;
  const date = fmtDate(dueIso);
  const words = needs === null ? null : { amount: fmtExactMoney(needs.total), owed: fmtExactMoney(needs.owed), costs: fmtExactMoney(Math.round(needs.costs / 100) * 100), date };
  const sum = words === null ? fill(t.needsUnknown, { date })
    : needs!.owed === 0 ? fill(t.needsMore, words) : needs!.costs === 0 ? fill(t.needsBack, words) : fill(t.needs, words);
  const now = saysNow ? `${needs?.owed === 0 ? t.soon : t.now} ` : '';
  return `${now}${sum} ${fill(t.fails, { date: fmtDate(failsIso) })} ${t.grace}`;
}

/** That a company they founded, or had more than half of, is no more, and what it cost them. */
export function failedText({ founded, lost }: Pick<FailedAlert, 'founded' | 'lost'>): string {
  const t = founding.failed;
  return `${founded ? t.founded : t.most}${lost > 0 ? ` ${fill(t.lost, { amount: fmtExactMoney(lost) })}` : ''}`;
}

/** That a holding of theirs has little money left, and what comes of it on that day. */
export function holdingCashText({ how, dayIso, isBelow }: NonNullable<CashAlert['holding']>): string {
  const t = groupPage.red;
  return `${isBelow ? t.below : t.little} ${fill(t[how], { date: fmtDate(dayIso) })}`;
}

/** That a company of the player's has little money left; `led` are the words for one they lead and nothing else is known of. */
export function cashText({ delegated, founder, yourVote, nobody, red, holding }: Pick<CashAlert, 'delegated' | 'founder' | 'yourVote' | 'nobody' | 'red' | 'holding'>, led: { alone: string; notAlone: string }): string {
  const t = founding.shortOfCash;
  if (holding !== undefined) return `${holdingCashText(holding)} ${groupPage.red.onPage}`;
  if (red !== undefined) return `${t.red} ${redText(red, false)}`;
  if (!founder && !yourVote && !nobody) return delegated ? led.alone : led.notAlone;
  const how = nobody ? t.nobody : yourVote ? t.yourVote : delegated ? t.alone : t.notAlone;
  return `${how} ${t.ownMoney}`;
}
