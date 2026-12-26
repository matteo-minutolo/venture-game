/**
 * How long each game takes, learnt from the runs of before, so that every machine gets the same amount of work and not the same number
 * of games. What was learnt is in times.json: `npx tsx scripts/prove.ts --impara` writes it again from the results kept on this computer.
 *
 * A game is known by its name without the seed. Of one never played before, what is known is how long a year of its kind takes, and how
 * many it goes on for, those the world has lived before the player comes included: they are played too.
 */
import type { Request, Task } from './request';

/** Seconds of one core. */
export interface Times {
  /** A year of a game, by the file or the family it is of. */
  perYear: Record<string, number>;
  /** Games that take much more or less than that says, by name. */
  games: Record<string, number>;
}

/** A game never seen, of a family never seen. */
const YEAR_SECONDS = 4;
/** A name says its own time only where the years would be wrong by more than this. */
const FAR = 1.3;

/** The name of a game without its seed: every world of it takes about as long. */
export const kindOf = (key: string): string => key.replace(/\bseed \d+/g, 'seed N');
/** The file a game is of, or, of those whose name has none, how the name begins. */
export const familyOf = (key: string): string => /^(\S+)\.test\.ts > /.exec(key)?.[1] ?? key.split(/,| \d/)[0]!;
/** Years that have to be lived for it: its own, and those before the player comes. */
export function yearsOf(key: string): number {
  const [, own = '1'] = /\b(\d+) years\b/.exec(key) ?? [];
  const [, before = '0'] = /\b(?:entering after|years after) (\d+)/.exec(key) ?? [];
  return Math.max(1, Number(own) + Number(before));
}

export const secondsOf = (key: string, { perYear, games }: Times): number =>
  games[kindOf(key)] ?? yearsOf(key) * (perYear[familyOf(key)] ?? YEAR_SECONDS);

/** Those of the games of scripts/screen.ts and of the worlds of scripts/soak.ts go by a name of the same sort, so that they are learnt in the same way. */
export function nameOf(task: Task, { screens, worlds }: Pick<Request, 'screens' | 'worlds'>): string {
  if (task.kind === 'world') return `world of scale ${worlds!.scale}, ${worlds!.years} years, seed ${task.seed}`;
  return `screen ${task.play}, ${screens[task.screen]!.years} years, seed ${task.seed}`;
}

export const middle = (xs: readonly number[]): number => {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[sorted.length >> 1]!;
};
const short = (x: number) => Number(x.toPrecision(3));

/** `played`: what each took, in every run that is to be learnt from. */
export function learn(played: readonly (readonly [key: string, seconds: number])[]): Times {
  const byKind = new Map<string, number[]>();
  for (const [key, seconds] of played) byKind.set(kindOf(key), [...(byKind.get(kindOf(key)) ?? []), seconds]);
  const kinds = [...byKind].map(([key, seconds]) => ({ key, seconds: middle(seconds) })).sort((a, b) => (a.key < b.key ? -1 : 1));
  const years = new Map<string, number[]>();
  for (const { key, seconds } of kinds) years.set(familyOf(key), [...(years.get(familyOf(key)) ?? []), seconds / yearsOf(key)]);
  const perYear = Object.fromEntries([...years].map(([family, all]) => [family, short(middle(all))]).sort());
  const isFar = ({ key, seconds }: { key: string; seconds: number }) => {
    const ratio = seconds / secondsOf(key, { perYear, games: {} });
    return ratio > FAR || ratio < 1 / FAR;
  };
  return { perYear, games: Object.fromEntries(kinds.filter(isFar).map(({ key, seconds }) => [key, short(seconds)])) };
}
