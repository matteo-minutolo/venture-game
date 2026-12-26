/**
 * From when a deal of a holding, or a change of a group, may be carried out, where who makes it may not trade today what would change hands (R214): it is voted all the same, and
 * waits. Here is asked who is bound, and what can be said of the day; reshape.ts and through.ts say whose knowledge and which companies it is about.
 */
import { mayTrade } from './inside';
import type { Day, Id, TradingBlock, World } from './types';

/** Whose knowledge counts in a deal, and of which companies. */
export interface Bar { people: Id[]; companies: Id[] }

/** For how many days a deal that has passed waits: after that whoever said yes would be bound by a price of long ago. */
export const WAIT_DAYS = 90;

/** What keeps those people from trading those companies today, each of the reasons. */
const blocksOf = (w: World, { people, companies }: Bar): { personId: Id; block: TradingBlock }[] =>
  companies.filter((id) => w.companies[id] !== undefined).flatMap((id) => people.flatMap((personId) => {
    const answer = mayTrade(w, personId, w.companies[id]!);
    return answer.ok ? [] : [{ personId, block: answer }];
  }));

/** Whether they may not today. */
export const isBarred = (w: World, bar: Bar | null): boolean => bar !== null && blocksOf(w, bar).length > 0;

/** What there is to say of the day on which a deal may be carried out. */
export interface DealDay {
  /** The first day; null if nobody can say. `dayIs`, as of any trading block: that day, not before it, or not after it. */
  day: Day | null;
  dayIs: 'exact' | 'earliest' | 'latest' | null;
  /** If it may be carried out now, the last day on which it still may; null if it may not. */
  lastDay: Day | null;
}

/** The world on another day, for all that is known today. */
const onDay = (w: World, day: Day): World => ({ ...w, day });

/**
 * The day on which that deal may be carried out, if not on every day until `untilDay`, on which its vote may still be open; null if there is nothing to say. What keeps somebody
 * else than the player, but for the days of the quarter that everybody knows, is told without a day: it is theirs to know.
 */
export function dealDay(w: World, bar: Bar | null, untilDay: Day): DealDay | null {
  if (bar === null) return null;
  for (let day = w.day; day <= Math.max(w.day, untilDay); day++) {
    const blocks = blocksOf(onDay(w, day), bar);
    if (blocks.length === 0) continue;
    const known = blocks.map(({ personId, block }) => (personId === w.playerId || block.why === 'quarter' ? block : null));
    const days = known.map((block) => block?.day ?? null), lastDay = day === w.day ? null : day - 1;
    if (days.includes(null)) return { day: null, dayIs: null, lastDay };
    const kinds = known.map((block) => block!.dayIs);
    return { day: Math.max(...(days as Day[])), dayIs: (['earliest', 'latest', 'exact'] as const).find((is) => kinds.includes(is)) ?? 'exact', lastDay };
  }
  return null;
}
