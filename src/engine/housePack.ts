/** What a data pack says of the great families: which they are, how they live, what joins and parts them, and what their name is worth. Apart from datapack.ts as familyPack.ts is, and like it loading nothing of the engine but types.ts. */
import { z } from 'zod';
import type { Cents, FamilyKind } from './types';

export interface HouseParams {
  /** `world`: the most important families of the world marry, have children, divide and quarrel. `player`, in games begun before them: there is that of who is played, and no other. */
  reach: 'world' | 'player';
  /** How many there are in a world of scale 1, and at most in any; that of the player takes nobody's place. */
  perScale: number;
  most: number;
  /**
   * Which families may be: those who count for more than anybody in an established company with so much of the sales of its sector at least (`weight`, 0..1), and in it so much of its votes at least (`votes`, 0..1), and whose head is among so many of the richest, or with so many stars of
   * prestige. Not only those with more than half: as companies grow old their shares are of ever more people, and after a century nobody has more than half of any.
   */
  rise: { votes: number; weight: number; richest: number; stars: number };
  /**
   * After how many years with nothing to hold it up one is a family as any other. What holds it up is to count as above, all together, in a company of so much `weight`, and nothing else: neither what they have nor what their name is worth (R288). Any that has grown is enough: with as much as it takes to rise, twice as many fell (R291).
   */
  fall: { years: number; weight: number };
  /** How many living members a family has, more or less: with as many it has no more children while its line is not short, and beyond the furthest branches from the head leave the scene, unless somebody of them has shares or a post, or a parent who stays: so they are about ten, for eight. And for how many years the dead of theirs are remembered for that alone. */
  members: number;
  rememberedYears: number;
  ways: {
    /** The part of their weddings that are with another great family. How old they marry and have children is `DynastyParams.relatives`. */
    among: number;
    /** The same of the relatives of who is played, and up to twice as much by what their name is worth. */
    ours: number;
    /** The part of the heads who write a will; and of those who put a child at the head of a company too early. */
    wills: number;
    early: number;
    /** Where heirs would lose what the family decides for, how often they agree to vote as one; and how often in a year those who have something together fall out. */
    pacts: number;
    quarrelY: number;
    /** What part of an equal part of the companies an heir has who has married into another family, 0..1: a family of the world, great or not, keeps them with those who go on with its name, and of the money everybody has their part (R292). */
    marriedOut: number;
    /** And of the money. */
    marriedOutMoney: number;
  };
  ties: {
    /** What one between their families adds to how inclined somebody is, -1..1 (`tiltOf`); but not to who thinks at least so much the other way, from -100 to 100: they have a mind of their own. */
    lean: number;
    ownMind: number;
    /** How long each lasts if nothing keeps it alive; for how many years two have to be partners for it to be a reason; and how many one family has at most of each: with the others of the world, and that of who is played with anybody. */
    allianceYears: number;
    feudYears: number;
    partnersYears: number;
    /** From how much of a company somebody is a partner in it; and how likely two families of the world who have been for so long are to become allies in a year. */
    partnersPart: number;
    partnersY: number;
    most: number;
    mostOurs: number;
    /**
     * What peace costs with a feud that has all of its years before it (`feudYears`), as a part of what all of the other family are worth to everybody; the less there is left of it, the less it costs, but never less than
     * `peaceLeast`. For how many months after a feud has begun nobody hears of it. And what part of what is left of one a card takes away, if it ends well (`thaw`).
     */
    peacePart: number;
    peaceLeast: Cents;
    thaw: number;
    restMonths: number;
  };
  /** When two of them fight for a market. */
  market: {
    /** What part of it a company has to have to be of weight there. */
    weight: number;
    /** Much of what a company sold is gone if so much of its part (`lost`, 0..1) is within so many years. */
    years: number;
    lost: number;
    /** How likely it is to set the two against each other, with heads who are neither warm nor cold; and how many years it takes from an alliance instead. */
    chance: number;
    wear: number;
  };
  /** All of it 0..1, as fame is: a quarter is a star. */
  prestige: {
    /** That of the family of the player on the first day, by what they come from. */
    start: Record<FamilyKind, number>;
    /**
     * What a year adds for each established company of theirs that has done well, up to so many: all of it for one that somebody of them leads, `heldPart` of it for one that is theirs (`rise.votes`)
     * and somebody else leads. The nearer to how far so many take a name, the less: n of them take it to n / (n + `half`), so that a family with one company never comes to be worth what one with four is.
     * And what who has founded one of these adds, once. What is lost by a bankruptcy, and by a quarrel in the family. */
    ledY: number;
    mostLed: number;
    heldPart: number;
    half: number;
    founder: number;
    bankrupt: number;
    quarrel: number;
    /** The part of it that goes each year with no head of so many stars of fame and no established company. */
    fadeY: number;
    fadeStars: number;
    /** What a child has of it as fame, and up to how many stars. */
    childPart: number;
    childStars: number;
  };
  /** How many entries about them a year, at most; and of how many of the first, besides those tied to the player, something is told: but who comes to be one, and who is one no more, always. And for how many years all of it is kept. */
  news: { aYear: number; first: number; keptYears: number };
}

const part = z.number().min(0).max(1);
const years = z.int().min(1).max(100);
const stars = z.number().min(1).max(5);

export const housesSchema = z.strictObject({
  reach: z.enum(['world', 'player']),
  perScale: z.number().min(0).max(100), most: z.int().min(0).max(200),
  rise: z.strictObject({ votes: part, weight: part, richest: z.int().min(1).max(1000), stars }),
  fall: z.strictObject({ years, weight: part }),
  members: z.int().min(2).max(40), rememberedYears: years,
  ways: z.strictObject({ among: part, ours: part, wills: part, early: part, pacts: part, quarrelY: part, marriedOut: part, marriedOutMoney: part }),
  ties: z.strictObject({
    lean: part, ownMind: z.int().min(0).max(100), allianceYears: years, feudYears: years, partnersYears: years, partnersPart: part, partnersY: part, most: z.int().min(1).max(20), mostOurs: z.int().min(1).max(20), peacePart: part, peaceLeast: z.int().min(0), thaw: part, restMonths: z.int().min(0).max(120),
  }),
  market: z.strictObject({ weight: part, years: z.int().min(1).max(8), lost: part, chance: part, wear: years }),
  prestige: z.strictObject({
    start: z.strictObject({ unknown: part, comfortable: part, business: part, famous: part }),
    ledY: part, mostLed: z.int().min(1).max(20), heldPart: part, half: z.number().positive().max(20), founder: part, bankrupt: part, quarrel: part, fadeY: part, fadeStars: stars, childPart: part, childStars: stars,
  }),
  news: z.strictObject({ aYear: z.int().min(0).max(52), first: z.int().min(0).max(200), keptYears: years }),
}) satisfies z.ZodType<HouseParams>;
