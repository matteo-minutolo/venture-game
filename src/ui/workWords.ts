/** The same words for the news of the player's work in the notices and in the list of the news. */
import type { LeaveHow, LostWhy, PurchaseEnd, PurchaseWhy } from '../engine/types';
import type { CashAlert } from '../worker/protocol';
import { founding } from '../i18n/founding';
import { it } from '../i18n/it';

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

/** That a company of the player's has little money left; `led` are the words for one they lead and nothing else is known of. */
export function cashText({ delegated, founder, yourVote, nobody }: Pick<CashAlert, 'delegated' | 'founder' | 'yourVote' | 'nobody'>, led: { alone: string; notAlone: string }): string {
  const t = founding.shortOfCash;
  if (!founder && !yourVote && !nobody) return delegated ? led.alone : led.notAlone;
  const how = nobody ? t.nobody : yourVote ? t.yourVote : delegated ? t.alone : t.notAlone;
  return `${how} ${t.ownMoney}`;
}
