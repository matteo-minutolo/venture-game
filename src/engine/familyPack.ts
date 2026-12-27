/**
 * What a data pack says of families: how the player meets somebody, marries and parts; children and how they grow up; relatives at work;
 * health. Apart from datapack.ts for the same reason as characterPack.ts, and like it loading nothing of the engine but types.ts.
 */
import { z } from 'zod';
import type { ByAge } from './datapack';
import { CONDITIONS, COURT_GESTURES, MEETING_PLACES, SCHOOLS } from './types';
import type { Cents, ConditionId, CourtGesture, MeetingPlace, SchoolId } from './types';

/** By way of life, simplest first. */
export type ByLifestyle = [Cents, Cents, Cents];

export interface DynastyParams {
  /** `world`: whoever is born, married or ill follows these rules. `player`, in games begun before them: only the family of the player and who marries into it. */
  reach: 'world' | 'player';
  /** Relatives alive who are kept whole; beyond, the furthest leave the scene, unless they have shares or a post. */
  living: number;
  /** Years for which the dead who are neither of the direct line nor one step from it are remembered for being relatives. */
  distantYears: number;
  /** Life cards about the family in a year, at most; and days without any after a death. */
  cardsAYear: number;
  mourningDays: number;
  /** Notices about relatives in a year, at most, those that ask for a choice left out. */
  noticesAYear: number;
  /** How grown relatives of the player live, by themselves. */
  relatives: {
    /** The chance in a year of marrying, by age; and of having a child for who is married, by the age of the mother, up to so many children. */
    marryY: ByAge;
    childY: ByAge;
    most: number;
    /** The chance in a year that a marriage ends. */
    partY: number;
    /** The part of weddings that are between two men or two women. */
    sameSex: number;
    /** From how many years older, below zero, to how many younger who they marry may be. */
    yearsApart: [number, number];
    /**
     * With fewer than so many of the player's blood who are young, or not of age yet, they marry and have children more easily, up to so many times with nobody left, and up to so
     * many more children: a line that is about to end is helped, and one that is not goes on as it would.
     */
    few: { below: number; times: number; more: number };
  };
}

export interface MarriageParams {
  /** How many people each place brings a quarter, how many of them the world has already, and what it costs to meet one. */
  offers: number;
  known: number;
  places: Record<MeetingPlace, { cost: ByLifestyle }>;
  /** How much older or younger than the player they may be, at most. */
  yearsApart: number;
  gestures: Record<CourtGesture, { cost: ByLifestyle; attention: number; warmth: number }>;
  gesturesAMonth: number;
  /** How close they are on the first day; from where the other says yes, after so many months at the least; and what a month without anything takes away. */
  warmth: { first: number; yes: number; leastMonths: number; fadeM: number };
  wedding: ByLifestyle;
  /** Below so much the other says that they think of leaving; and leaves after so many months of it. */
  cold: { below: number; months: number };
  /** The part of what the two have grown by that goes to the other, and the most it may be of what the player has. */
  settlement: { part: number; most: number };
  /** Years before the same two may try again. */
  againYears: number;
  /** What who has no income of their own adds to the living costs of the player, as a part of them. */
  spouseLiving: number;
}

export interface ChildParams {
  /** The chance in a year, by the age of the mother. */
  chance: ByAge;
  most: number;
  /** Months from wanting one, or from the last, to the first day on which one may be born. */
  waitMonths: number;
  /** Days for which who has just been born may be given another name. */
  nameDays: number;
  adoption: { aYear: number; ages: [number, number]; cost: Cents };
  /** How much of what the parents were born with above, or below, the average passes on; and the most that it makes, 0..1 (0.25 is a star). */
  edge: number;
  mostEdge: number;
  /** At which ages a trait forms, and how likely it is. */
  traits: { at: number; chance: number }[];
  /** What a child costs a month, school left out, by way of life. */
  livingM: ByLifestyle;
}

export interface UpbringingParams {
  /** The ages at which a school is chosen. */
  ages: number[];
  /** How many days the player has to choose, before they go on as they are. */
  answerDays: number;
  /** What a year costs; and which part of what is still missing is learnt early, as `AbilityParams.schoolAhead` says of studies. */
  schools: Record<SchoolId, { costY: Cents; ahead: number }>;
  /** From what age somebody may teach them; what they have to think of the player and how many stars they need; and what it adds, 0..1, to that ability. */
  mentor: { fromAge: number; opinion: number; stars: number; adds: number };
}

/** A relative put in a post higher than what the company would have found: by so many stars, for so many years, they learn so many times as fast; and the executives of the company
 * leave it so many times as easily. */
export interface PlacingParams { tooHighBy: number; years: number; lesson: number; leave: number }

/**
 * What a month costs, and what it buys. Of who lives with the player, `last`: how many times as likely an illness is to be the last if it has been so from the first month; each month
 * counts for its part. Of the player, who heals: `quicker`, the part of a month more by which each brings healing nearer; and `eases`, the part of the attention it takes that is given back.
 */
export interface CareLevel { costM: Cents; last: number; quicker: number; eases: number }

export interface HealthParams {
  /** From that age on a serious illness and the last stretch last so many months; before it, as `conditions` says. Together never less than half a year before that age, and than two months after: so it is promised to the player. */
  oldFrom: number;
  old: { serious: [number, number]; lastStretch: [number, number] };
  conditions: Record<ConditionId, {
    /** Points of attention that it takes from the player. */
    attention: number;
    /** From what age it may come, how many times in a year on average, and how many months it lasts; 0 and 0 for what stays, or lasts as long as its cause. */
    fromAge: number; perYear: number; months: [number, number];
    /** How many of it at once. */
    most: number;
  }>;
  /** Of a serious illness: ordinary care, specialists, the best. */
  care: [CareLevel, CareLevel, CareLevel];
  /** Whoever has no more than so many points of attention taken by what they do is slowing down: of the player, each month brings healing nearer by this part of one more, and costs nothing. */
  rest: { upTo: number; quicker: number };
  /** Months in a row above the limit of attention that tire; and how much a whole life of them makes illness come sooner. */
  strain: { months: number; most: number };
}

export interface FamilyLifeParams {
  dynasty: DynastyParams;
  marriage: MarriageParams;
  children: ChildParams;
  upbringing: UpbringingParams;
  placing: PlacingParams;
  health: HealthParams;
}

const cents = z.int().nonnegative();
const whole = z.int().positive();
const count = z.int().nonnegative();
const fraction = z.number().min(0).max(1);
const points = z.int().min(0).max(100);
const byLifestyle = z.tuple([cents, cents, cents]);
const range = z.tuple([count, count]).refine(([least, most]) => least <= most, { error: 'range minimum is above its maximum' });
const eachOf = <K extends string, T extends z.ZodType>(keys: readonly K[], of: T) => z.record(z.enum(keys), of);
const ages = z.array(z.tuple([count, fraction])).min(1).refine((all) => all.every(([age], i) => i === 0 || age > all[i - 1]![0]), { error: 'ages are not ascending' });
const care = z.strictObject({ costM: cents, last: fraction, quicker: fraction, eases: fraction });

export const familyLifeSchemas = {
  dynasty: z.strictObject({ reach: z.enum(['world', 'player']), living: whole, distantYears: whole, cardsAYear: count, mourningDays: count, noticesAYear: count,
    relatives: z.strictObject({ marryY: ages, childY: ages, most: count, partY: fraction, sameSex: fraction, yearsApart: z.tuple([z.int().min(-40), z.int().max(40)]),
      few: z.strictObject({ below: count, times: z.number().min(1).max(10), more: count }) }) }) satisfies z.ZodType<DynastyParams>,
  marriage: z.strictObject({
    offers: whole, known: count,
    places: eachOf(MEETING_PLACES, z.strictObject({ cost: byLifestyle })),
    yearsApart: whole,
    gestures: eachOf(COURT_GESTURES, z.strictObject({ cost: byLifestyle, attention: count, warmth: points })),
    gesturesAMonth: whole,
    warmth: z.strictObject({ first: points, yes: points, leastMonths: whole, fadeM: z.number().nonnegative() }),
    wedding: byLifestyle,
    cold: z.strictObject({ below: points, months: whole }),
    settlement: z.strictObject({ part: fraction, most: fraction }),
    againYears: whole,
    spouseLiving: fraction,
  }).refine(({ offers, known }) => known <= offers, { error: 'more people of the world than people' })
    .refine(({ warmth, cold }) => cold.below < warmth.yes, { error: 'who says yes would already think of leaving' }) satisfies z.ZodType<MarriageParams>,
  children: z.strictObject({
    chance: ages,
    most: count, waitMonths: whole, nameDays: count,
    adoption: z.strictObject({ aYear: count, ages: range.refine(([, most]) => most < 18, { error: 'adopts who is of age' }), cost: cents }),
    edge: fraction, mostEdge: fraction,
    traits: z.array(z.strictObject({ at: z.int().min(0).max(17), chance: fraction })),
    livingM: byLifestyle,
  }) satisfies z.ZodType<ChildParams>,
  upbringing: z.strictObject({
    ages: z.array(z.int().min(1).max(17)).min(1).refine((all) => all.every((age, i) => i === 0 || age > all[i - 1]!), { error: 'ages are not ascending' }),
    answerDays: whole,
    schools: eachOf(SCHOOLS, z.strictObject({ costY: cents, ahead: fraction })),
    mentor: z.strictObject({ fromAge: count, opinion: z.int().min(-100).max(100), stars: z.number().min(1).max(5), adds: fraction }),
  }) satisfies z.ZodType<UpbringingParams>,
  placing: z.strictObject({ tooHighBy: z.number().nonnegative(), years: whole, lesson: z.number().min(1).max(3), leave: z.number().min(1).max(2) }) satisfies z.ZodType<PlacingParams>,
  health: z.strictObject({
    oldFrom: count, old: z.strictObject({ serious: range, lastStretch: range }),
    conditions: eachOf(CONDITIONS, z.strictObject({ attention: count, fromAge: count, perYear: z.number().min(0).max(12), months: range, most: whole })),
    // Whatever costs more buys more, of each of the three things.
    care: z.tuple([care, care, care]).refine((all) => all.every((one, i) => {
      const less = all[i - 1];
      return less === undefined || (one.costM > less.costM && one.last < less.last && one.quicker > less.quicker && one.eases > less.eases);
    }), { error: 'costs more and buys no more' }),
    rest: z.strictObject({ upTo: count, quicker: fraction }),
    strain: z.strictObject({ months: whole, most: fraction }),
  }).refine(({ conditions: { serious, lastStretch }, old }) => serious.months[0] + lastStretch.months[0] >= 6 && old.serious[0] + old.lastStretch[0] >= 3, { error: 'an end without a sign long enough before' }) satisfies z.ZodType<HealthParams>,
};
