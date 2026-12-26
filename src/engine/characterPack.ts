/**
 * What a data pack says of characters: the traits there are, the numbers of who creates one, and the courses for
 * adults. Apart from datapack.ts, which puts it in the pack with the rest and checks it all together.
 * It loads nothing of the engine but types.ts: datapack.ts needs it whole, and half of the engine loads datapack.ts.
 */
import { z } from 'zod';
import type { ByAge } from './datapack';
import { ABILITIES, FAMILY_KINDS, SCHOOL_LEVELS } from './types';
import type { Ability, Cents, FamilyKind, SchoolLevel, Schooling, StartId, TraitId } from './types';

/**
 * What a trait may move, each read in one place only (see `leverOf` in traits.ts). Closed: a new trait combines
 * these, and never adds one.
 */
export const LEVERS = [
  /** How much risk they accept in what they vote and steer for; and how long they wait for the right price or time. */
  'risk', 'patience',
  /** How hard it is for them to go, or to let somebody go; how much they ask for themself; what they get when they deal. */
  'loyalty', 'greed', 'bargain',
  /** How fast they learn; how fast fame comes, and goes. */
  'learning', 'fameUp', 'fameDown',
  /** Of a company they lead or work in: how it grows while young, what it costs, its product, what they get out of a team. */
  'youngGrowth', 'costs', 'product', 'team',
  /** How much their posts weigh on them; how others take to them; how long they keep in mind what was done to them. */
  'attention', 'warmth', 'fade',
] as const;
export type Lever = (typeof LEVERS)[number];

export interface TraitDef {
  /** Never removed, nor given another meaning: saves hold it, and so do the words of the interface. */
  id: TraitId;
  /** Nobody has both. Null for what only life gives: it is neither drawn nor chosen. */
  opposite: TraitId | null;
  /** Stars more or less, today and as far as they may go; half a star at most. */
  ability: Partial<Record<Ability, number>>;
  /** Which way it pulls; how much that is worth is in `TraitParams.levers`. */
  levers: Partial<Record<Lever, -1 | 1>>;
  /** What choosing it adds to how easy the start is. */
  points: number;
}

/**
 * The words of the traits, by id: never saved. The name for a man and for a woman; the advantage and the price in a sentence each; and,
 * for a trait that moves abilities, the same for a game in which it does not (`old`).
 */
export type TraitTexts = Record<TraitId, { name: { m: string; f: string }; good: string; bad: string; old?: { good: string; bad: string } }>;

export interface TraitParams {
  /**
   * `world`: traits are part of what everybody can do, and count wherever somebody decides. `player`, in games begun before
   * traits: only in decisions about the player and in companies they lead; and nobody's abilities come from them.
   */
  reach: 'world' | 'player';
  /** How likely somebody is to have two, three or four; together 1. */
  howMany: [number, number, number];
  /** How often one of them comes from the few that run in the family, and how many those are. */
  family: { chance: number; pool: number };
  /** How far each trait moves what a lever is about; two that pull the same one count both. */
  levers: Record<Lever, number>;
  /** How many traits life may give to one person. */
  gainsMost: number;
  /** Everybody knows one trait of whoever has so many stars of fame; the player learns one more of whoever they work with for so many days. */
  seen: { fameStars: number; daysEach: number };
}

export interface FamilyParams {
  cash: Cents;
  /** Monthly, and the way of life they are used to, as in `Start`. */
  salary: Cents;
  lifestyle: 0 | 1 | 2;
  fameStars: number;
  /** How many people in established companies know them from the first day. */
  contacts: number;
  /** Stars that a family trade adds to one ability, today and as far as it may go; 0: the family has none. */
  tradeStars: number;
  points: number;
}

/** A character written for a start: all that is chosen but the face and who they are. */
export interface ReadyCharacter {
  place: number;
  family: FamilyKind;
  trade: Ability | null;
  schooling: Schooling;
  traits: TraitId[];
}

export interface CreationParams {
  /** Youngest and oldest. */
  age: [number, number];
  /** Fewest and most traits that are chosen. */
  traits: [number, number];
  families: Record<FamilyKind, FamilyParams>;
  /** From what age each level may have been reached, and what it takes from the capital. */
  schools: Record<SchoolLevel, { minAge: number; cost: Cents; points: number }>;
  /** For each year of age beyond the youngest. */
  pointsPerYear: number;
  /**
   * By age, how much of what they were born with whoever begins then can already do, as `AbilityParams.byAge` says of the people of the world;
   * and how much is ahead of them of the way from there to how far they may go: all of it at 35, a little more for who is younger, and
   * less and less for who begins later. From then on they can do less than those, who have had a career meanwhile.
   */
  byAge: ByAge;
  leftByAge: ByAge;
  /** Up to so many points the start is hard, from so many it is easy; normal between. */
  difficulty: { hardUpTo: number; easyFrom: number };
  /** [least, most] years between the player and each parent; and from what age a parent is born already remembered. */
  parents: { olderBy: [number, number]; rememberedFrom: number };
  /** Where somebody may come from. A save holds the index: new ones go at the end. */
  places: string[];
  ready: Record<StartId, ReadyCharacter>;
}

/** A course for adults. Its words are in the interface (src/i18n/study.ts). */
export interface CourseDef {
  id: string;
  months: number;
  cost: Cents;
  /** Points of attention it takes until it ends. */
  attention: number;
  /** One ability among these, or `sector`: a sector, for who will found a company there. */
  teaches: Ability[] | 'sector';
  /** The part, 0..1, of the distance from how far they may go that it closes (see `learn` in abilities.ts). */
  lesson: number;
  /** Stars it adds to how far they may go; 0 for most. */
  potentialStars: number;
  /** It ends in the next level of `schooling`, but the last. */
  raisesLevel: boolean;
}

export interface StudyParams {
  courses: CourseDef[];
  /** Years in the sector that a course about it is worth, to who founds a company there. */
  sectorYears: number;
  /** What the same course about the same thing teaches the first time, the second and so on. After that it is not offered any more. */
  parts: number[];
  /** Up to this age, included, a course may add to how far they may go. */
  raiseUntilAge: number;
  /** From this age a course teaches only this part. */
  lateFromAge: number;
  latePart: number;
}

const text = z.string().min(1);
const money = z.int().nonnegative();
const count = z.int().nonnegative();
const positiveCount = z.int().positive();
const fraction = z.number().min(0).max(1);
const ability = z.enum(ABILITIES);
const between = (least: number, most: number) =>
  z.tuple([z.int().min(least).max(most), z.int().min(least).max(most)]).refine(([from, to]) => from <= to, { error: 'range minimum is above its maximum' });
/** For each of these, none left out. */
const each = <K extends string, T extends z.ZodType>(keys: readonly K[], of: T) => z.record(z.enum(keys), of);

/** The most that a trait adds to an ability, in stars. */
const MOST_STARS = 0.5;
const traitSchema: z.ZodType<TraitDef> = z.strictObject({
  id: text,
  opposite: text.nullable(),
  ability: z.partialRecord(ability, z.number().min(-MOST_STARS).max(MOST_STARS)),
  levers: z.partialRecord(z.enum(LEVERS), z.union([z.literal(-1), z.literal(1)])),
  points: z.number(),
});

/** Every trait once, and opposites two by two. */
export const traitsSchema = z.array(traitSchema).superRefine((all, ctx) => {
  const byId = new Map(all.map((one) => [one.id, one]));
  if (byId.size < all.length) ctx.addIssue({ code: 'custom', message: 'two traits have the same id' });
  for (const { id, opposite } of all) {
    if (opposite !== null && (opposite === id || byId.get(opposite)?.opposite !== id)) {
      ctx.addIssue({ code: 'custom', message: `the opposite of "${id}" is "${opposite}", and not the other way round` });
    }
  }
});

export const traitParamsSchema: z.ZodType<TraitParams> = z.strictObject({
  reach: z.enum(['world', 'player']),
  howMany: z.tuple([fraction, fraction, fraction]).refine((parts) => Math.abs(parts.reduce((sum, x) => sum + x, 0) - 1) < 1e-9, { error: 'do not add up to 1' }),
  family: z.strictObject({ chance: fraction, pool: positiveCount }),
  levers: each(LEVERS, fraction),
  gainsMost: count,
  seen: z.strictObject({ fameStars: z.number().min(1).max(5), daysEach: positiveCount }),
});

const readySchema: z.ZodType<ReadyCharacter> = z.strictObject({
  place: count,
  family: z.enum(FAMILY_KINDS),
  trade: ability.nullable(),
  schooling: z.strictObject({ level: z.enum(SCHOOL_LEVELS), field: ability }),
  traits: z.array(text),
});

const ages = (value: z.ZodNumber) => z.array(z.tuple([count, value])).min(1).refine((points) => points.every(([age], i) => i === 0 || age > points[i - 1]![0]), { error: 'ages are not ascending' });

export const creationSchema: z.ZodType<CreationParams> = z.strictObject({
  age: between(18, 99),
  traits: between(0, 6),
  families: each(FAMILY_KINDS, z.strictObject({
    cash: money, salary: money, lifestyle: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    fameStars: z.number().min(1).max(3), contacts: count, tradeStars: z.number().min(0).max(MOST_STARS), points: z.number(),
  })),
  schools: each(SCHOOL_LEVELS, z.strictObject({ minAge: count, cost: money, points: z.number() })),
  pointsPerYear: z.number(),
  byAge: ages(fraction),
  leftByAge: ages(z.number().min(0).max(1.5)),
  difficulty: z.strictObject({ hardUpTo: z.number(), easyFrom: z.number() }).refine(({ hardUpTo, easyFrom }) => hardUpTo < easyFrom, { error: 'nothing is normal' }),
  parents: z.strictObject({ olderBy: between(16, 60), rememberedFrom: positiveCount }),
  places: z.array(text).min(1),
  ready: z.strictObject({ modest: readySchema, medium: readySchema, large: readySchema }),
});

export const studySchema: z.ZodType<StudyParams> = z.strictObject({
  courses: z.array(z.strictObject({
    id: text, months: positiveCount, cost: money, attention: count,
    teaches: z.union([z.literal('sector'), z.array(ability).min(1)]),
    lesson: fraction, potentialStars: z.number().min(0).max(1), raisesLevel: z.boolean(),
  })).refine((courses) => new Set(courses.map(({ id }) => id)).size === courses.length, { error: 'two courses have the same id' }),
  sectorYears: z.number().nonnegative(),
  parts: z.array(z.number().gt(0).max(1)).min(1).max(4),
  raiseUntilAge: count,
  lateFromAge: count,
  latePart: fraction,
}).refine(({ parts }) => parts.every((part, i) => i === 0 || part <= parts[i - 1]!), { error: 'a course must not teach more the second time' });

export const traitTextsSchema: z.ZodType<TraitTexts> = z.record(text, z.strictObject({
  name: z.strictObject({ m: text, f: text }), good: text, bad: text,
  old: z.strictObject({ good: text, bad: text }).optional(),
}));

/** What of a choice of traits is not right. */
export type TraitsProblem = 'howMany' | 'unknown' | 'lifeOnly' | 'twice' | 'opposites';

/** What is wrong with traits somebody has chosen, `least` to `most` of them; null if they go together. */
export function chosenTraitsProblem(catalogue: readonly TraitDef[], [least, most]: [number, number], chosen: readonly TraitId[]): TraitsProblem | null {
  if (chosen.length < least || chosen.length > most) return 'howMany';
  const defs = chosen.map((id) => catalogue.find((one) => one.id === id));
  if (defs.includes(undefined)) return 'unknown';
  if (defs.some((def) => def!.opposite === null)) return 'lifeOnly';
  if (new Set(chosen).size < chosen.length) return 'twice';
  return defs.some((def) => chosen.includes(def!.opposite!)) ? 'opposites' : null;
}

/** What of the ready characters is not in the pack they belong to. */
export function readyProblems({ traits, params: { creation: { ready, places, traits: howMany } } }: {
  traits: readonly TraitDef[]; params: { creation: CreationParams };
}): string[] {
  return Object.entries(ready).flatMap(([start, one]) => {
    const wrong = chosenTraitsProblem(traits, howMany, one.traits);
    return [
      ...(wrong === null ? [] : [`params.creation.ready.${start}.traits: ${wrong}`]),
      ...(places[one.place] === undefined ? [`params.creation.ready.${start}.place: no such place`] : []),
    ];
  });
}
