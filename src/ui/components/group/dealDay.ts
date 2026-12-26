/** On which days what is voted on can be carried out, in words. */
import type { MotionView } from '../../../engine/viewTypes';
import { fmtDate } from '../../../i18n/format';
import { dealDays as t } from '../../../i18n/group';
import { fill } from '../../../i18n/it';

/** `isAsked`: there is a vote on it, or there will be: whether a yes would have to wait is part of what there is to say. */
export function dealDayText({ fromIso, fromIs, lastIso, untilIso }: NonNullable<MotionView['dealDay']>, isAsked: boolean): string {
  const from = fromIso === null ? null : fill(t.from[fromIs ?? 'earliest'], { date: fmtDate(fromIso) });
  if (untilIso !== null) return fill(from === null ? t.waitsUnknown : t.waits, { from: from ?? '', until: fmtDate(untilIso) });
  if (lastIso !== null) return from === null ? fill(t.lastOnly, { last: fmtDate(lastIso) }) : fill(t.someDays, { last: fmtDate(lastIso), from });
  if (from === null) return t.unknown;
  return `${fill(t.notToday, { from })}${isAsked ? ` ${t.thenWaits}` : ''}`;
}
