/** The story of who has been played: worked out each time from what is kept for other reasons (heads, the dead, wealth of each year, what marks a life), and nothing new is kept for it. */
import { letGoOf } from './founded';
import { tellEstate } from './legacy';
import { momentsOfALife } from './moments';
import { rolesOf } from './roles';
import type { Cents, Head, Id, Moment, PlayerState, World } from './types';

export interface Chapter {
  personId: Id;
  why: Head['why'];
  fromDay: number;
  toDay: number | null;
  /** What they were worth, as far as they could tell, when they began and when they ended; null where nothing was written yet. */
  worth: { first: Cents | null; last: Cents | null };
  /** The companies they founded, ever led, and lost, by id. */
  founded: Id[];
  led: Id[];
  lost: Id[];
  /** What they lived with others, what counted most first. */
  lived: { personId: Id; moment: Moment }[];
}

/** What the player was worth, by the day: of each year, and of each month of the last. */
function worthByDay({ longWorth, netWorthHistory }: PlayerState): { day: number; value: Cents }[] {
  const from = netWorthHistory[0]?.day ?? Infinity;
  return [...longWorth.filter(({ day }) => day < from), ...netWorthHistory];
}

/** The companies that somebody has ever led, in the order in which they came to, with the last day; of somebody still at the head of one, today. */
function everLed(w: World, personId: Id): Map<Id, number> {
  const posts = w.persons[personId] === undefined ? w.past[personId]?.posts ?? []
    : [...w.careers[personId] ?? [], ...rolesOf(w, personId).map(({ kind, companyId, sinceDay }) => ({ kind, companyId, from: sinceDay, to: w.day })), ...w.past[personId]?.posts ?? []];
  const led = new Map<Id, number>();
  for (const { companyId, to } of posts.filter(({ kind }) => kind === 'ceo').sort((a, b) => a.from - b.from || a.companyId - b.companyId)) led.set(companyId, Math.max(to, led.get(companyId) ?? to));
  return led;
}

/** Of who is played what they have lived so far, or, with nobody left, all their life; of the others what was kept of it (`Head.moments`). */
const livedBy = (w: World, head: Head, isLast: boolean): Chapter['lived'] => Object.entries((isLast ? momentsOfALife(w) : head.moments) ?? {})
  .flatMap(([id, all]) => all.map((moment) => ({ personId: Number(id), moment }))).sort((a, b) => b.moment[5] - a.moment[5] || a.moment[0] - b.moment[0] || a.personId - b.personId);

/** One for each head, the first first. */
export function dynastyStory(w: World): Chapter[] {
  const heads = w.dynasty?.heads ?? [], { player } = w;
  if (player === null) return [];
  const worth = worthByDay(player), founded = Object.values(player.founded ?? {}).sort((a, b) => a.day - b.day || a.id - b.id);
  /** Whoever had sold all of theirs before it failed has not lost it. */
  const sold = new Set(heads.flatMap(({ personId }) => ((w.persons[personId] ?? w.past[personId])?.deeds ?? []).flatMap(([kind, , companyId]) => (kind === 'soldOut' ? [companyId] : []))));
  const failed = Object.values(w.tombstones).filter(({ fate }) => fate === 'bankrupt').sort((a, b) => a.endedDay - b.endedDay || a.id - b.id);
  return heads.map((head, i) => {
    const { personId, why, from, to } = head;
    const until = to ?? w.day, isFirst = i === 0;
    // The day of a passage is of who was there before.
    const isTheirs = (day: number) => (isFirst ? day >= from : day > from) && day <= until;
    const own = worth.filter(({ day }) => isTheirs(day)), led = everLed(w, personId);
    return {
      personId, why, fromDay: from, toDay: to, worth: { first: own[0]?.value ?? null, last: own.at(-1)?.value ?? null },
      founded: founded.filter(({ day }) => isTheirs(day)).map(({ id }) => id), led: [...led.keys()],
      lost: failed.filter(({ id, endedDay }) => isTheirs(endedDay) && (led.get(id) === endedDay || (player.founded?.[id] !== undefined && !sold.has(id)))).map(({ id }) => id),
      lived: livedBy(w, head, i === heads.length - 1),
    };
  });
}

/** There is nobody to go on as: the game is over, what is open is closed (`tidyWork`), and the world goes on. The last of them stays among `persons`, dead, for the pages of the player to have somebody. */
export function endDynasty(w: World): void {
  const dynasty = w.dynasty!, last = dynasty.heads.at(-1)!;
  w.player!.gameOver = true;
  dynasty.ended = last.to = w.day;
  delete dynasty.grace;
  // Their shares have gone, and nobody takes up their books, what they had promised, or their career, of which their record tells (`Past`).
  Object.assign(w.player!, { costBasis: {}, costDay: {}, received: {}, insiderSince: {} });
  for (const { id } of Object.values(w.player!.founded ?? {})) letGoOf(w, id);
  delete w.careers[last.personId];
  tellEstate(w, 'dynastyEnded', { personId: last.personId }, {});
}
