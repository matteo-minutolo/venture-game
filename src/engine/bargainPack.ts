/** What a data pack says of how a price is agreed, whatever it is for: the pay, and the part of a company, of who comes to work for the player; and what a face is lent for (bargain.ts). Provisional until it is tuned. */
import { z } from 'zod';

/** The two things that are bargained about: who lends their face to a company, and who is hired to lead one or an area of it. */
export type BargainKind = 'advert' | 'hire';

export interface BargainParams {
  /** How many times the player may name terms, and for how many days at most what the other says stays on the table: never beyond the month. */
  rounds: number;
  days: number;
  /** For how many months, the present one included, neither hears of it again once it came to nothing: of who was to be hired until the next month. */
  shutMonths: Record<BargainKind, number>;
  /** How much of the way to what the player has named the other comes, who neither says yes nor leaves. */
  halfway: number;
  /** How far beyond the figure in their mind, as a part of the most that anybody gives up (`room`), they get up and leave. */
  leaves: number;
  /** The most that the figure in their mind can be from what they first say, as a part of it. */
  room: Record<BargainKind, number>;
  /** How much of that room each thing makes, and never more than all of it together: who they are, drawn once for the season; what they think of the player; how fond they are of money; what else they could have; how well the player deals. */
  moves: { drawn: number; opinion: number; character: number; others: number; skill: number };
}

const part = z.number().min(0).max(1);
export const bargainSchema = z.strictObject({
  rounds: z.int().min(1).max(5), days: z.int().min(1).max(180),
  shutMonths: z.strictObject({ advert: z.int().min(1).max(60), hire: z.int().min(1).max(60) }),
  halfway: part, leaves: z.number().positive().max(5),
  room: z.strictObject({ advert: part, hire: part }),
  moves: z.strictObject({ drawn: part, opinion: part, character: part, others: part, skill: part }),
}) satisfies z.ZodType<BargainParams>;
