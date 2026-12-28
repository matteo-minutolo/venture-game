/** What a data pack says of what people leave: tax, division, gifts, pacts, and what goes on with the heir. Apart from datapack.ts as familyPack.ts is, and like it loading nothing of the engine but types.ts. */
import { z } from 'zod';
import type { Cents } from './types';

export interface EstateParams {
  /**
   * Whose estates go by these rules, besides those of who is played and of their relatives: nobody else's (`player`); those of the great families, divided and taxed (`houses`); or everybody's (`world`), and then
   * who is of no great family goes on leaving all to one heir, who is taxed. Never those of real people.
   */
  reach: 'world' | 'houses' | 'player';
  /**
   * Of what each has, whoever they are: nothing up to so much, and one rate on what is above (R271). Paid in so many years if at least `sharesPart` of what was received is in shares; and never so that less is
   * left than what so many months cost.
   */
  tax: { exemptEach: Cents; rate: number; years: number; keepMonths: number; sharesPart: number };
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
  tax: z.strictObject({ exemptEach: cents, rate: z.number().min(0).max(0.9), years, keepMonths: z.int().min(0).max(120), sharesPart: part }),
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
