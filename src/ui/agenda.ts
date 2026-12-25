import type { AgendaView } from '../engine/viewTypes';
import { fmtDate, fmtMoney } from '../i18n/format';
import { fill, it } from '../i18n/it';

/** The figures or the course an item is about, if it has any. */
export function agendaTerms({ summary }: AgendaView): string | null {
  const { course, payM, targetAmount, total, targetName } = summary;
  if (course !== undefined) return fill(it.decisions.askedCourse, { course: it.course[course as keyof typeof it.course] });
  if (payM !== undefined) return fill(it.decisions.payM, { amount: fmtMoney(Number(payM)) });
  if (targetName !== undefined) return String(targetName);
  const amount = targetAmount ?? total;
  return amount === undefined ? null : fmtMoney(Number(amount));
}

export const agendaWhen = ({ meetingIso }: AgendaView): string =>
  (meetingIso === null ? it.decisions.agendaVoting : fill(it.decisions.agendaOn, { date: fmtDate(meetingIso) }));
