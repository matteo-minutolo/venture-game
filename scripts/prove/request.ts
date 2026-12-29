/**
 * What a run on GitHub's machines is asked to do: the file prove.json of a branch `prove/…`.
 *
 *   {
 *     "finale": false,                         true only to spend seeds kept for a final run
 *     "soak": { "firstSeed": 1, "files": ["market"] },          files: optional, all of them if left out
 *     "variants": { "com'è": [], "meno crescita": ["model.reputation.perQualityStar=0.8"] },
 *     "screens": [{ "plays": ["prices"], "seeds": [1, 2, 3, 4], "years": 5, "start": "medium", "careful": {} }],
 *     "worlds": { "seeds": [1, 2], "years": 50, "scale": 1 }
 *   }
 *
 * `minutes` (50 if left out) is how long a machine may play: near the end it begins no game that would not fit, and gives back what it has
 * done. `resume` is written by `prove.ts --riprendi`: the runs whose games are taken as they are, so that only the others are played. `again`, with it: the worlds
 * whose games are not taken, for a mend has changed them since.
 *
 * `soak` is the whole suite, always with the parameters of the commit; `screens` are the games of
 * scripts/screen.ts and `worlds` the statistics of scripts/soak.ts, both once for each variant.
 * Everything but one of the three is optional.
 */
import { z } from 'zod';

const PARTS = ['lint', 'typecheck', 'build', 'unit', 'e2e', 'bench'] as const;
export type Part = (typeof PARTS)[number];

/** The whole check of a commit, written by `prove.ts --verifica`: it goes alone. */
const Check = z.strictObject({
  parts: z.array(z.enum(PARTS)).min(1).default([...PARTS]),
  /** Only the tests of a file, or with such a name: `e2e/…` or `tests/…`, with a line for the first if wanted. */
  path: z.string().regex(/^(e2e|tests)\/[\w./:-]+$/).optional(),
  name: z.string().min(1).optional(),
  repeat: z.int().min(1).max(200).default(1),
  /** The commit the speed is compared with. */
  reference: z.string().regex(/^[0-9a-f]{40}$/).optional(),
}).refine(({ parts, reference }) => !parts.includes('bench') || reference !== undefined, 'the bench needs a reference')
  .refine(({ parts, path, name }) => (path === undefined && name === undefined) || (parts.length === 1 && ['unit', 'e2e'].includes(parts[0]!)), 'a filter is for unit or for e2e')
  .refine(({ path, name, repeat }) => repeat === 1 || path !== undefined || name !== undefined, 'say which test to repeat');
export type Check = z.infer<typeof Check>;

const seeds = z.array(z.int().positive()).min(1);
const Request = z.strictObject({
  finale: z.boolean().default(false),
  minutes: z.int().min(1).max(300).default(50),
  resume: z.array(z.int().positive()).default([]),
  again: z.array(z.int().positive()).default([]),
  check: Check.optional(),
  soak: z.strictObject({ firstSeed: z.int().positive(), files: z.array(z.string().regex(/^\w+$/)).min(1).optional() }).optional(),
  variants: z.record(z.string(), z.array(z.string().regex(/^[\w.]+=.+$/))).default({ base: [] })
    .refine((all) => Object.keys(all).length > 0, 'at least one variant'),
  screens: z.array(z.strictObject({
    plays: z.array(z.string().regex(/^\w+$/)).min(1),
    seeds,
    years: z.int().min(1).max(100).default(5),
    start: z.string().regex(/^\w+$/).default('medium'),
    careful: z.record(z.string(), z.unknown()).default({}),
  })).default([]),
  worlds: z.strictObject({ seeds, years: z.int().min(1).max(200).default(50), scale: z.number().positive().default(1) }).optional(),
}).refine(({ check, soak, screens, worlds }) => check !== undefined || soak !== undefined || screens.length > 0 || worlds !== undefined, 'nothing to run')
  .refine(({ check, soak, screens, worlds }) => check === undefined || (soak === undefined && screens.length === 0 && worlds === undefined), 'a check goes alone');
export type Request = z.infer<typeof Request>;

/** Seeds never looked at, each range kept for one final run (see `soakSeeds` in tests/soak/players.ts). */
const RESERVED = [[531, 560], [561, 590], [661, 690], [801, 830], [1001, 1030], [1031, 1060], [1101, 1130], [1131, 1160], [1161, 1190], [1191, 1220],
  // Layer 4: the four final runs (Famiglia, Eredità, Grandi famiglie, Holding) and, for each, another range kept in reserve.
  [1221, 1250], [1251, 1280], [1281, 1310], [1401, 1430], [1311, 1340], [1341, 1370], [1371, 1400], [1431, 1460],
  // Layer 5: the two final runs (5A, 5B) and their reserves.
  [1461, 1490], [1491, 1520], [1521, 1550], [1551, 1580]] as const;
/** The most seeds a test of the suite uses, from the first. */
const SOAK_SEEDS = 30;
const FINALE = 'prove/finale-';

const ALL_FILES = '*';

/** Which worlds a request plays with which rules: the files of the suite, players of scripts/screen.ts, or worlds left alone. */
function usesOf({ soak, screens, worlds }: Request): { what: string; seeds: number[] }[] {
  const suite = soak === undefined ? [] : Array.from({ length: SOAK_SEEDS }, (_, i) => soak.firstSeed + i);
  return [
    ...(soak === undefined ? [] : (soak.files ?? [ALL_FILES]).map((file) => ({ what: `tests/soak/${file}`, seeds: suite }))),
    // Of these a name may stand for many players: that two are not the same says nothing.
    ...screens.map(({ seeds: some }) => ({ what: 'screens', seeds: some })),
    ...(worlds === undefined ? [] : [{ what: 'worlds', seeds: worlds.seeds }]),
  ];
}

/** What two requests both do on the same worlds, in words; null if nothing. Two parts of one final run may go apart, but no part twice. */
export function overlapOf(one: Request, other: Request): string | null {
  const isSame = (a: string, b: string) => a === b || [a, b].every((what) => what.startsWith('tests/soak/')) && [a, b].includes(`tests/soak/${ALL_FILES}`);
  for (const a of usesOf(one)) {
    for (const b of usesOf(other)) {
      const both = a.seeds.filter((seed) => b.seeds.includes(seed));
      if (both.length > 0 && isSame(a.what, b.what)) return `${a.what.endsWith(ALL_FILES) ? b.what : a.what}, worlds ${both[0]}-${both.at(-1)}`;
    }
  }
  return null;
}

/** Whether that game is of one of those worlds, by its key. */
export const isOfWorlds = (key: string, seeds: readonly number[]): boolean => [...key.matchAll(/\bseed (\d+)\b/g)].some(([, seed]) => seeds.includes(Number(seed)));

/** The branches of the final runs on the same worlds: the bare name, and those of its parts. */
export const isFinaleOf = (branch: string, firstSeed: number): boolean => new RegExp(`^${FINALE}${firstSeed}(-[a-z0-9]+)*$`).test(branch);

/** Reads and checks a request. A final run goes on a branch named after its seeds, so that a second one is noticed: `finale-1001`, or `finale-1001-a` for a part of it. */
export function readRequest(text: string, branch: string): Request {
  const request = Request.parse(JSON.parse(text));
  const { soak, screens, worlds, finale } = request;
  const used = [
    ...(soak === undefined ? [] : Array.from({ length: SOAK_SEEDS }, (_, i) => soak.firstSeed + i)),
    ...screens.flatMap((s) => s.seeds),
    ...(worlds?.seeds ?? []),
  ];
  const touched = RESERVED.filter(([from, to]) => used.some((seed) => seed >= from && seed <= to));
  const names = touched.map(([from, to]) => `${from}-${to}`).join(', ');
  if (touched.length > 0 && !finale) throw new Error(`seeds ${names} are kept for a final run: only with "finale": true`);
  if (finale && touched.length !== 1) throw new Error(`a final run uses one reserved range of seeds, not ${touched.length}`);
  if (finale && !isFinaleOf(branch, touched[0]![0])) throw new Error(`the branch of this final run must be ${FINALE}${touched[0]![0]}, or that and -a, -b…, not ${branch}`);
  if (!finale && branch.startsWith(FINALE)) throw new Error(`${branch} is a name kept for final runs`);
  return request;
}

/** One process of its own: a game of scripts/screen.ts, or a world of scripts/soak.ts. */
export type Task =
  | { kind: 'screen'; variant: string; screen: number; play: string; seed: number }
  | { kind: 'world'; variant: string; seed: number };

/** `plays` holds the names of each screen, once its sets have been spelled out. */
export function tasksOf({ variants, screens, worlds }: Request, plays: readonly string[][]): Task[] {
  const names = Object.keys(variants);
  return [
    ...(worlds?.seeds ?? []).flatMap((seed) => names.map((variant) => ({ kind: 'world' as const, variant, seed }))),
    ...screens.flatMap(({ seeds }, screen) => plays[screen]!.flatMap((play) => (
      seeds.flatMap((seed) => names.map((variant) => ({ kind: 'screen' as const, variant, screen, play, seed })))
    ))),
  ];
}

/** GitHub runs 20 jobs of an account at once: six are left, as many as a check of a commit takes at once (see check.ts). */
export const MOST_MACHINES = 14;
/** What is worth starting another machine for: two minutes of its four cores. */
const SHARE_SECONDS = 480;
/** Of each machine: what plays longest there goes on as many of them at once. */
const CORES = 4;

/** `seconds`: of one core, for everything there is to play. */
export const machinesFor = (seconds: number): number => Math.min(MOST_MACHINES, Math.max(1, Math.ceil(seconds / SHARE_SECONDS)));

/**
 * Shares things out so that every machine has as much to do as the others: the longest first, each to the core that has least so far. In
 * each share they are in that order, which is also the one to play them in.
 */
export function sharesOf<T>(all: readonly T[], secondsOf: (one: T) => number, machines: number): T[][] {
  const shares = Array.from({ length: machines }, (): T[] => []);
  const cores = Array.from({ length: machines * CORES }, (_, i) => ({ machine: i % machines, seconds: 0 }));
  const longest = all.map((one, i) => ({ one, i, seconds: secondsOf(one) })).sort((a, b) => b.seconds - a.seconds || a.i - b.i);
  for (const { one, seconds } of longest) {
    const core = cores.reduce((least, other) => (other.seconds < least.seconds ? other : least));
    core.seconds += seconds;
    shares[core.machine]!.push(one);
  }
  return shares;
}
