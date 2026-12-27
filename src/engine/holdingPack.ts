/** What a data pack says of holdings. Apart from datapack.ts as familyPack.ts is, and like it loading nothing of the engine but types.ts. */
import { z } from 'zod';
import type { Cents } from './types';

export interface HoldingParams {
  /** `world`: some of the owners of the world have holdings of their own. `player`, in games begun before them: only the player founds any. */
  reach: 'world' | 'player';
  /** The most holdings in a line above a company that works. */
  maxLevels: number;
  /** What it costs to found one; and a year, for itself and for each company directly under it. */
  foundingCost: Cents;
  costY: Cents;
  perCompanyY: Cents;
  /** Points of attention for who leads the highest of a line. */
  attention: number;
  /** From what there is under it, the size of a holding: `early` below the first, `growth`, `mature` from the second. Its board and what it pays follow it as those of any company. */
  sizes: [growth: Cents, mature: Cents];
  /** Months of its costs that whatever leaves it must leave there. */
  reserveMonths: number;
  /**
   * By how much its shares go for less than what is under it: always, for each level beneath, if who decides has less than half of the money, without a dividend for so many years; and at most.
   * `leastPaid`: the part of what is under it from which what it pays counts as a dividend.
   */
  discount: { base: number; perLevel: number; minority: number; noDividend: number; years: number; leastPaid: number; most: number };
  /** Of a holding, what it pays on a dividend, and on a gain if it had so much of the company for so many days; as a person otherwise. */
  tax: { dividend: number; sale: number; leastPart: number; leastDays: number };
  /** The part of what is under it from which a purchase or a sale goes to its board, where others have shares of it. */
  boardPart: number;
  /** How much of what a holding is worth its partners must have seen lost, by the deals of these years with who decides for it, to hold it against them and say no to the next. */
  lossPart: number;
  /** Of a listing: years of life, companies under it, what is under it, what goes to the public; how many may be listed in one line, and years between one and the next. */
  listing: { years: number; companies: number; least: Cents; float: number; inLine: number; yearsApart: number };
  /** Of the price that one half names to the other: days to answer, and between one and the next. */
  buyout: { answerDays: number; everyDays: number };
  /**
   * Of the groups of the world, where `reach` is `world`: the most holdings there may be, whatever the size of the world, for safety: far above how many come to be; the chance that who has large companies has them through one when a game begins, and that it
   * has a second level; what is put in it, as so many years of its costs, and at most that part of what its owner has; and, each year, the chance that one is
   * founded or dissolved, a branch put up for sale or given to the next generation, one listed if it may be, that one has a level more, or one level less, that two halves quarrel,
   * and, for each large company of two or three who have most of it together, that they put it in one holding of theirs (`pact`). `elsewhere`: that one looks at companies for sale of
   * a sector where it has nothing.
   */
  groups: { most: number; chance: number; second: number; years: number; partOfCash: number; found: number; end: number; branch: number; gift: number; list: number; split: number; fold: number; pact: number; quarrel: number; elsewhere: number };
}

const whole = z.int().min(1);
const cents = z.int().nonnegative();
const part = z.number().min(0).max(1);

export const holdingSchema = z.strictObject({
  reach: z.enum(['world', 'player']),
  maxLevels: z.int().min(1).max(5),
  foundingCost: cents, costY: cents, perCompanyY: cents,
  attention: z.int().min(0).max(100),
  reserveMonths: whole,
  sizes: z.tuple([cents, cents]).refine(([growth, mature]) => growth < mature, { error: 'sizes are not ascending' }),
  discount: z.strictObject({ base: part, perLevel: part, minority: part, noDividend: part, years: whole, leastPaid: part, most: z.number().min(0).max(0.9) })
    .refine(({ base, most }) => base <= most, { error: 'the least discount is above the most' }),
  tax: z.strictObject({ dividend: part, sale: part, leastPart: part, leastDays: whole }),
  boardPart: part,
  lossPart: part,
  listing: z.strictObject({ years: whole, companies: whole, least: cents, float: z.number().gt(0).lt(1), inLine: whole, yearsApart: whole }),
  buyout: z.strictObject({ answerDays: whole, everyDays: whole }),
  groups: z.strictObject({ most: z.int().nonnegative(), chance: part, second: part, years: whole, partOfCash: part, found: part, end: part, branch: part, gift: part, list: part, split: part, fold: part, pact: part, quarrel: part, elsewhere: part }),
}) satisfies z.ZodType<HoldingParams>;
