/** Whose days are whose: which of those played was played when, and what the log tells of the days of each. */
import type { Company, Day, Id, News, NewsKind, World } from './types';

/** Of one of those played: from when, until when (null while they are), and between which entries of `World.news` their days are told, the last not included. */
export interface Reign { personId: Id; from: Day; to: Day | null; isFirst: boolean; start: number; end: number }

/** What is told first of all when somebody comes after somebody else: up to there it is still the day of who was there before. */
const GONE: readonly NewsKind[] = ['headDied', 'headRetired'];

/** What keeps the two apart on that day, and so is never forgotten. */
export const isOfPassage = (w: World, { kind, day }: Pick<News, 'kind' | 'day'>): boolean =>
  (kind === 'founded' || GONE.includes(kind)) && (w.dynasty?.heads.some(({ from }, i) => i > 0 && from === day) ?? false);

/** One for each head, the first first. */
export function reignsOf(w: World): Reign[] {
  const heads = w.dynasty?.heads ?? [], { news } = w;
  const starts = heads.map(({ from }, i) => {
    if (i === 0) return 0;
    let at = news.length;
    while (at > 0 && news[at - 1]!.day > from) at--;
    const nextDay = at;
    while (at > 0 && news[at - 1]!.day === from && !GONE.includes(news[at - 1]!.kind)) at--;
    // With nothing left of what was told of it, the whole day is of who was there before.
    return at > 0 && news[at - 1]!.day === from ? at : nextDay;
  });
  return heads.map(({ personId, from, to }, i) => ({ personId, from, to, isFirst: i === 0, start: starts[i]!, end: starts[i + 1] ?? news.length }));
}

/** Whether whoever was played founded that company on the very day of a passage: who has had shares of it since that day has been left them, and founded nothing. */
export const isLeftThatDay = (w: World, { id, foundedDay }: Pick<Company, 'id' | 'foundedDay'>): boolean =>
  (w.dynasty?.heads.some(({ from }, i) => i > 0 && from === foundedDay) ?? false) && w.news.some(({ companyId, day, kind, concernsPlayer }) => companyId === id && day === foundedDay && concernsPlayer && (kind === 'founded' || kind === 'holdingFounded'));

/** From which entry of the log on it is told of who is played now, that somebody has gone being the first thing they hear: what comes before was of somebody else. */
export function ownFrom(w: World): number {
  if ((w.dynasty?.heads.length ?? 0) < 2) return 0;
  const { start } = reignsOf(w).at(-1)!, before = w.news[start - 1];
  return before !== undefined && GONE.includes(before.kind) ? start - 1 : start;
}

/** Whether that day is of theirs: the day of a passage is of who was there before, and all that was before the first of them is of the first. */
export const isInReign = ({ from, to, isFirst }: Reign, day: Day): boolean => (isFirst || day > from) && (to === null || day <= to);

/** Whether they founded that company of the player's: on the day of a passage the log says which of the two it was. */
export function hasFoundedIn(w: World, reign: Reign, { id, day }: { id: Id; day: Day }): boolean {
  const at = day === reign.from || day === reign.to ? w.news.findIndex((n) => n.companyId === id && n.day === day && (n.kind === 'founded' || n.kind === 'holdingFounded')) : -1;
  return at === -1 ? isInReign(reign, day) : at >= reign.start && at < reign.end;
}
