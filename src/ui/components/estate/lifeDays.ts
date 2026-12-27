/** Which days of a life are told where there is no room for all of them. */
import type { LifeKind, LifeLine } from '../../../engine/viewTypes';

/** How much each counts for who looks back: what they made, whom they loved, what they lost; posts and purchases last. */
const COUNTS: Partial<Record<LifeKind, number>> = {
  founded: 9, foundedLed: 9, wed: 9, child: 8, listed: 8, event: 7, bankrupt: 7, parted: 6, ceo: 6, friend: 5, mentor: 5, chair: 5, led: 5, rival: 4, peace: 4, ill: 4, fame: 4, takenOver: 3, closed: 3, pupil: 3, trait: 3, studied: 2, exec: 2, director: 1, soldOut: 1, sold: 1, bought: 1, left: 0, leftSeat: 0,
};
const SMALL = 1, MOST_SMALL = 2;
/** To be born and to die are said beside the name. */
const isTold = ({ kind }: LifeLine): boolean => kind !== 'born' && kind !== 'died';

/** All that there is to tell, and of it so many that count most, in the order of the years. */
export function daysOf(life: readonly LifeLine[], most: number): { all: LifeLine[]; chosen: LifeLine[] } {
  const all = life.filter(isTold), order = all.map((line, i) => ({ i, counts: COUNTS[line.kind] ?? 0 })).sort((a, b) => b.counts - a.counts || a.i - b.i);
  // Where there is little else, seats and purchases are not a life: a few of them say as much as all.
  const great = order.filter(({ counts }) => counts > SMALL), small = order.filter(({ counts }) => counts <= SMALL);
  const shown = most === Infinity ? order : [...great, ...small.slice(0, MOST_SMALL)].slice(0, most);
  const those = new Set(shown.map(({ i }) => i));
  return { all, chosen: all.filter((_, i) => those.has(i)) };
}
