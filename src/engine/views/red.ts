/** What the page of a company, and the notice that stops time, say of one below zero. */
import { isoFromDay } from '../calendar';
import { redOf } from '../red';
import type { Company, Id, World } from '../types';
import type { RedView } from '../viewTypes';

export function redView(w: World, obs: Id, c: Company): RedView | null {
  const red = redOf(w, obs, c);
  return red === null ? null : { needs: red.needs, dueIso: isoFromDay(red.dueDay), failsIso: isoFromDay(red.failsDay) };
}
