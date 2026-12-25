import type { AgendaView } from '../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtMoney } from '../i18n/format';
import { fill, it } from '../i18n/it';

/** The figures or the course an item is about, if it has any. */
export function agendaTerms({ summary }: Pick<AgendaView, 'summary'>): string | null {
  const { course, payM, targetAmount, pricePerShare, total, targetName } = summary;
  if (course !== undefined) return fill(it.decisions.askedCourse, { course: it.course[course as keyof typeof it.course] });
  if (payM !== undefined) return fill(it.decisions.payM, { amount: fmtMoney(Number(payM)) });
  if (targetName !== undefined) return String(targetName);
  if (targetAmount !== undefined && pricePerShare !== undefined) {
    return fill(it.decisions.agendaPrice, { amount: fmtMoney(Number(targetAmount)), price: fmtExactMoney(Number(pricePerShare)) });
  }
  const amount = targetAmount ?? total;
  return amount === undefined ? null : fmtMoney(Number(amount));
}

export const agendaWhen = ({ meetingIso }: Pick<AgendaView, 'meetingIso'>): string =>
  (meetingIso === null ? it.decisions.agendaVoting : fill(it.decisions.agendaOn, { date: fmtDate(meetingIso) }));
