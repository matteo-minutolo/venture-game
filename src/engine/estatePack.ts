/** What a data pack says of what people leave: tax, division, gifts, pacts, and what goes on with the heir. Apart from datapack.ts as familyPack.ts is, and like it loading nothing of the engine but types.ts. */
import { z } from 'zod';
import type { Cents } from './types';

/** Rules that may be chosen or not (R241): with none of them the tax is as it was. */
export interface TaxVariants {
  /** On the companies that an heir comes to command by themself, `part` of the tax waits for so many years: gone if they still do by then, due if they do not any more. */
  relief?: { part: number; years: number };
  /** In so many parts in place of `years`, where what is owed is more than `over` of what was received. */
  long?: { years: number; over: number };
  /** The shares received count as having cost that much more: the tax on them (`tax`), or as much as they are worth on that day (`worth`: only to measure what the tax on the gain does). */
  addsToCost?: 'tax' | 'worth';
}

export interface EstateParams {
  /**
   * Whose estates go by these rules, besides those of who is played and of their relatives: nobody else's (`player`); those of the great families, divided and taxed (`houses`); or everybody's (`world`), and then
   * who is of no great family goes on leaving all to one heir, who is taxed. Never those of real people.
   */
  reach: 'world' | 'houses' | 'player';
  /**
   * Of the whole estate and not of what each has, so that many heirs do not pay the low rates many times: nothing up to so much for each heir, and so much in all; then what each bracket says, from
   * its sum above that on. Paid in so many years if at least `sharesPart` of what was received is in shares; and never so that less is left than what so many months cost.
   */
  tax: { exemptEach: Cents; exemptMost: Cents; brackets: [from: Cents, rate: number][]; years: number; keepMonths: number; sharesPart: number } & TaxVariants;
  /** Without a will: the part of an equal part that who they were married to has for each year of it, up to all of it; and at once all of it where they have children together. */
  split: { spouseY: number };
  /** For how many years what was given counts again in the estate; for how many it answers for the debts of who gave it; how many in a year. */
  gifts: { countYears: number; answerYears: number; aYear: number };
  /** An heir with less than so much of an equal part holds it against who has the most: from the weight of the note, for just less, to `most`, for nothing at all. */
  slighted: { below: number; most: number };
  /** From what age one may leave everything, alive; and how many years of what they spend they may keep. */
  retirement: { fromAge: number; keepYears: number };
  /** How long one lasts before it goes on for as long again; from what opinion of who leads it a relative joins, and below which they leave; and how long who has left or ended one waits before another with the same people. */
  pact: { years: number; joinFrom: number; leaveBelow: number; againYears: number };
  /**
   * What goes on with who comes after: the part of the fame they had above the heir's own, up to so many stars; who thought at least so much of them, for which part of it, and by how much at most either way.
   * And what the house costs from the second of those played on: a part, each year, of the cash above `houseFrom`.
   */
  passage: { famePart: number; fameStars: number; contactsFrom: number; contactsPart: number; contactsMost: number; houseFrom: Cents; houseY: number };
  /** In a game begun before anybody played could die: who is at least so old has so many years for sure, and may find up to so many descendants of those ages. */
  grace: { fromAge: number; years: number; descendants: number; ages: [number, number] };
}

const cents = z.int().nonnegative();
const part = z.number().min(0).max(1);
const years = z.int().min(1).max(50);

export const estateSchema = z.strictObject({
  reach: z.enum(['world', 'houses', 'player']),
  tax: z.strictObject({
    exemptEach: cents, exemptMost: cents,
    brackets: z.array(z.tuple([cents, z.number().min(0).max(0.9)])).min(1).max(10)
      .refine((all) => all[0]?.[0] === 0 && all.every(([from, rate], i) => i === 0 || (from > all[i - 1]![0] && rate >= all[i - 1]![1])), { error: 'the brackets do not go up from nothing' }),
    years, keepMonths: z.int().min(0).max(120), sharesPart: part,
    relief: z.strictObject({ part, years }).optional(), long: z.strictObject({ years, over: part }).optional(), addsToCost: z.enum(['tax', 'worth']).optional(),
  }).refine(({ exemptEach, exemptMost }) => exemptEach <= exemptMost, { error: 'more goes untaxed for each than for all' }),
  split: z.strictObject({ spouseY: part }),
  gifts: z.strictObject({ countYears: years, answerYears: years, aYear: z.int().min(1).max(100) }).refine(({ countYears, answerYears }) => answerYears <= countYears, { error: 'gifts answer for longer than they are remembered' }),
  slighted: z.strictObject({ below: part, most: z.int().min(-100).max(0) }),
  retirement: z.strictObject({ fromAge: z.int().min(18).max(120), keepYears: years }),
  pact: z.strictObject({ years, joinFrom: z.int().min(-100).max(100), leaveBelow: z.int().min(-100).max(100), againYears: years }).refine(({ joinFrom, leaveBelow }) => leaveBelow <= joinFrom, { error: 'they would leave a pact as soon as they join it' }),
  passage: z.strictObject({
    famePart: part, fameStars: z.number().min(1).max(5), contactsFrom: z.int().min(0).max(100), contactsPart: part, contactsMost: z.int().min(0).max(100), houseFrom: cents, houseY: part,
  }),
  grace: z.strictObject({
    fromAge: z.int().min(18).max(120), years, descendants: z.int().min(1).max(3), ages: z.tuple([z.int().min(18), z.int().max(80)]).refine(([youngest, eldest]) => youngest <= eldest, { error: 'ages are not ascending' }),
  }),
}) satisfies z.ZodType<EstateParams>;
