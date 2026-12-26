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
const RESERVED = [[531, 560], [561, 590], [661, 690], [801, 830], [1001, 1030], [1031, 1060], [1101, 1130], [1131, 1160], [1161, 1190], [1191, 1220]] as const;
/** The most seeds a test of the suite uses, from the first. */
const SOAK_SEEDS = 30;
const FINALE = 'prove/finale-';

/** Reads and checks a request. A final run goes on a branch named after its seeds, so that a second one is noticed. */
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
  if (finale && branch !== `${FINALE}${touched[0]![0]}`) throw new Error(`the branch of this final run must be ${FINALE}${touched[0]![0]}, not ${branch}`);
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
  // The longest first.
  return [
    ...(worlds?.seeds ?? []).flatMap((seed) => names.map((variant) => ({ kind: 'world' as const, variant, seed }))),
    ...screens.flatMap(({ seeds }, screen) => plays[screen]!.flatMap((play) => (
      seeds.flatMap((seed) => names.map((variant) => ({ kind: 'screen' as const, variant, screen, play, seed })))
    ))),
  ];
}

/** GitHub runs 20 jobs of an account at once: six are left, as many as a check of a commit takes at once (see check.ts). */
export const MOST_MACHINES = 14;
/** Seconds of one core: the whole suite as measured on a machine of four, and a year of a game or of a world. */
const SOAK_SECONDS = 14_400, SOAK_FILES = 15, YEAR_SECONDS = 4;
/** Files with many more games than the others, counted apart: seconds of one core each. */
const LARGE_FILES: Record<string, number> = { characters: 18_000, traits: 40_000 };
/** What is worth starting another machine for: two minutes of its four cores. */
const SHARE_SECONDS = 480;

export function machinesFor({ soak, screens, worlds }: Request, tasks: readonly Task[]): number {
  const large = Object.keys(LARGE_FILES).filter((file) => soak !== undefined && (soak.files?.includes(file) ?? true));
  const others = soak === undefined ? 0 : soak.files === undefined ? SOAK_FILES : soak.files.length - large.length;
  const inSoak = (SOAK_SECONDS * others) / SOAK_FILES + large.reduce((sum, file) => sum + LARGE_FILES[file]!, 0);
  const inTasks = tasks.reduce((sum, t) => sum + YEAR_SECONDS * (t.kind === 'world' ? worlds!.years : screens[t.screen]!.years), 0);
  return Math.min(MOST_MACHINES, Math.max(1, Math.ceil((inSoak + inTasks) / SHARE_SECONDS)));
}

/** The share of one machine: neighbours, which cost about the same, go to different ones. */
export const shareOf = <T>(all: readonly T[], machine: number, machines: number): T[] => all.filter((_, i) => i % machines === machine);
