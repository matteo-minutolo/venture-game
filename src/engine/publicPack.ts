/** What a data pack says of public life: how many follow whom, what a profile takes and brings, who is talked about, and what popularity opens. Apart from datapack.ts as housePack.ts is, and like it provisional until it is tuned. */
import { z } from 'zod';
import type { AnswerHow, Cents, Presence, OtherFactKind, PublicEventKind, PublicFactKind, Stage, TraitId } from './types';

/** One number for each star from none to five; between two of them, in proportion. */
export type ByStar = [number, number, number, number, number, number];

export interface PublicParams {
  /**
   * `world`: everybody is as popular as what they are makes them, it brings customers, and the invented lend their face to companies and are talked about. `player`, in games begun before: only of who is played does anything
   * come. `none`: there is no public life at all.
   */
  reach: 'none' | 'player' | 'world';
  /**
   * What makes somebody known by everybody, each up to such a part of the way (0..1), and each on what the others leave: the largest company they lead (`company`: nothing up to the first of the two sums sold in a year, all of `most` from
   * the second on, by the logarithm), of which whoever chairs it has the part `chair`, and one that sells nothing to the public (`clients.sectors`) the part `trade`; fame in the business world beyond three stars; a place among so many
   * of the richest, from the first down; and the name of a great family. `shown`: what who is played adds by showing themself. `happens`: what each of the things that may happen to them adds on the day; `setbacks`: the same of what happens to a company of theirs and is told by everybody, once it has ended well.
   */
  known: {
    company: { sales: [from: Cents, to: Cents]; most: number; chair: number; trade: number };
    fame: number;
    rich: { first: number; most: number };
    house: number;
    shown: Record<Presence, number>;
    happens: Record<PublicEventKind, number>;
    setbacks: Record<string, number>;
  };
  /** How many follow somebody so popular, whose profile goes at its best. */
  followers: ByStar;
  /** `follow`: how much of those followers it can reach; `talk`: how much of what is said of them there is, for good and for bad; `attention`: the points that it takes who sees to it themself. All 0 for who stays private. */
  presence: Record<Presence, { follow: number; talk: number; attention: number }>;
  /** For how many months it is not changed again, and for how many the one of before still counts for what is said. */
  restMonths: number;
  /** Somebody paid to see to it: what they cost a month, by popularity, and the part of the attention that is left. */
  care: { costM: ByStar; attention: number };
  /** The part of the way to where they are going that followers make in a year, up and down; and popularity. */
  pace: { growY: number; fadeY: number; popularityY: number };
  /** The part of the distance from their popularity that fame in the business world makes in a year, and never beyond so much (0..1): the fifth star asks for results. */
  fame: { upY: number; upTo: number };
  /**
   * What popularity brings to who sells to the public, as a part of what as many stars of fame bring (`team.effects.fameSalesY`): never more than that table at its most, the two together. `sectors`: by sector, how much of it
   * counts; `others`: in all the rest. It counts by how much whoever leads a company is better
   * known than the company alone would make them. `centre`: how much that is, as a rule, of who leads one that nobody knows, and the best known there is: there it brings neither more nor less, so that the world as a whole does not
   * sell more for it.
   */
  clients: { part: number; sectors: Record<string, number>; others: number; centre: [unknown: number, known: number] };
  /**
   * What a face is worth to a company, which is what it would pay at most: so much of what it would earn by the customers it brings (`ofGain`), by how much it wants to be known at that stage (`want`), and no more than such a part
   * of its cash and of its sales in a year. Nobody below so many stars is worth anything. `spread`: how much what they first say is moved, both ways, by who they are; `asks`: the part of what the best of
   * those companies would pay for which somebody lends their face to one. There is no price by followers: with nobody interested there is no offer. `now`: in a season, the part of those companies that looks for somebody. `fit`: how much
   * of it they bring who have worked at the top of a company of the sector, of none or of another that sells to everybody, and only of others.
   */
  market: { ofGain: number; ofCash: number; ofSales: number; want: Record<Stage, number>; leastStars: number; spread: number; asks: number; now: number; fit: Record<'good' | 'fair' | 'little', number> };
  /** How much people believe who has a profile, 0..1: where it starts, and goes back to by `backY` of the way a year; what each company beyond the first to which they lend their face takes, and what one of a sector in which they have a company of theirs. */
  credit: { start: number; each: number; clash: number; backY: number };
  /**
   * Who lends their face to a company: how many at once, and to how many companies at once; for how many years; how much of what one brings is of the first, the second and so on; the part of what another would ask that who
   * leads the company may be paid at most (`own`); how much less a friend asks; and for how many months a scandal of theirs is felt.
   */
  faces: { most: number; years: number; again: number[]; own: number; friend: number; scandalMonths: number };
  /** Of the life cards of a year, at most so many about all this; and after how many months, at the least, another company may offer something. */
  cards: { aYear: number; offerMonths: number };
  /**
   * How often at most somebody is criticised in a year; for how many months it is felt; and how much each kind of fact makes people talk. `beyond`: how often more is said than what is true. `takes`: what the gravest thing takes of who is
   * known by all and never out of sight: parts of their followers, of belief and of fame, and so much a month of the growth of sales to the public. `answers`: the chance that each goes well if what is said is true, and if it is more than
   * that; and by trait, how much more or less.
   */
  talk: {
    aYear: number; months: number; facts: Record<PublicFactKind, number>; beyond: number;
    takes: { followers: number; credit: number; fame: number; clientsM: number };
    answers: Record<AnswerHow, [isTrue: number, isMore: number]>;
    byTrait: Record<TraitId, Partial<Record<AnswerHow, number>>>;
  };
  /**
   * What each star adds to how far somebody comes who is sought by name (`SearchParams.reach`), and to how warm who has just met the player is, 0..100. And whom an invitation lets them meet: who leads a company that sells at least so
   * much a year (`sales`), and who is known by so many stars.
   */
  doors: { hiring: number; wedding: number; sales: Cents; stars: number };
  /** By trait, how much more follow them, and how much more is said. */
  traits: Record<TraitId, { follow: number; talk: number }>;
  /** The part of the followers that go on with the heir. */
  heir: number;
  /**
   * What happens to the others (worldPublic.ts). `facts`: how much each makes people talk, and how dear it is, as in `talk`; `fell`: from how much less sold in a year it is a fact; `loses`: the part of those who know them that the gravest thing
   * takes; `grew`: from how much more there may be a prize; `contracts`: how often, when nothing else has happened, there is one, and `companies`: with how many of the largest. `every`: the same person is criticised, or has a prize, in one year of so many.
   */
  others: { facts: Record<OtherFactKind, number>; fell: number; loses: number; grew: number; contracts: number; companies: number; every: { said: number; prize: number } };
  /** How many entries about others a year, at most, and of how many of the most popular. */
  news: { aYear: number; first: number };
}

const part = z.number().min(0).max(1);
const signed = z.number().min(-1).max(1);
const rising = (list: readonly number[]) => list.every((x, i) => i === 0 || x >= list[i - 1]!);
const byStar = z.tuple([part.max(0), z.int().min(0), z.int().min(0), z.int().min(0), z.int().min(0), z.int().min(0)]).refine(rising, { error: 'less with more stars' });
const cents: z.ZodType<Cents> = z.int().min(0);
const costs = z.tuple([cents, cents, cents, cents, cents, cents]).refine(rising, { error: 'less with more stars' });
const chances = z.tuple([part, part]);
const presence = z.strictObject({ follow: part, talk: part, attention: z.int().min(0).max(50) });

export const publicSchema = z.strictObject({
  reach: z.enum(['none', 'player', 'world']),
  known: z.strictObject({
    company: z.strictObject({ sales: z.tuple([z.int().min(1), z.int().min(1)]).refine(([from, to]) => from < to, { error: 'no way to go' }), most: part, chair: part, trade: part }),
    fame: part, rich: z.strictObject({ first: z.int().min(0).max(10_000), most: part }), house: part,
    shown: z.strictObject({ reserved: part.max(0), normal: part, bold: part }), happens: z.strictObject({ listing: part, wedding: part, greatHouse: part, prize: part }), setbacks: z.record(z.string(), part),
  }),
  followers: byStar,
  presence: z.strictObject({ reserved: presence, normal: presence, bold: presence })
    .refine(({ reserved }) => reserved.follow === 0 && reserved.talk === 0 && reserved.attention === 0, { error: 'who stays private has something of it' }),
  restMonths: z.int().min(1).max(60),
  care: z.strictObject({ costM: costs, attention: part }),
  pace: z.strictObject({ growY: part, fadeY: part, popularityY: part }),
  fame: z.strictObject({ upY: part, upTo: part }),
  clients: z.strictObject({ part, sectors: z.record(z.string(), part), others: part, centre: z.tuple([part, part]) }),
  market: z.strictObject({
    ofGain: part, ofCash: part, ofSales: part, want: z.strictObject({ idea: part, seed: part, early: part, growth: part, mature: part, decline: part }), leastStars: z.number().min(0).max(5), spread: part.max(0.9), asks: part,
    now: part, fit: z.strictObject({ good: part, fair: part, little: part }),
  }),
  credit: z.strictObject({ start: part, each: part, clash: part, backY: part }),
  faces: z.strictObject({ most: z.int().min(1).max(10), years: z.int().min(1).max(5), again: z.array(part), own: part, friend: part, scandalMonths: z.int().min(1).max(60) })
    .refine(({ most, again }) => again.length === most, { error: 'not one for each face there may be' }),
  cards: z.strictObject({ aYear: z.int().min(0).max(5), offerMonths: z.int().min(3).max(96) }),
  talk: z.strictObject({
    aYear: z.int().min(0).max(5), months: z.int().min(1).max(60),
    facts: z.strictObject({ dismissal: part, bankruptcy: part, ruinedPartners: part, highPay: part, feud: part, separation: part, tooHigh: part }),
    beyond: part, takes: z.strictObject({ followers: part, credit: part, fame: part, clientsM: part.max(0.05) }),
    answers: z.strictObject({ sorry: chances, explains: chances, denies: chances, silent: chances }),
    byTrait: z.record(z.string(), z.strictObject({ sorry: signed.optional(), explains: signed.optional(), denies: signed.optional(), silent: signed.optional() })),
  }),
  doors: z.strictObject({ hiring: part, wedding: z.int().min(0).max(20), sales: z.int().min(1), stars: z.number().min(0).max(5) }),
  traits: z.record(z.string(), z.strictObject({ follow: signed, talk: signed })),
  heir: part,
  others: z.strictObject({
    facts: z.strictObject({ bankruptcy: part, feud: part, badChoice: part, fallingSales: part }), fell: part, loses: part, grew: part, contracts: part, companies: z.int().min(0).max(1000),
    every: z.strictObject({ said: z.int().min(1).max(20), prize: z.int().min(1).max(20) }),
  }),
  news: z.strictObject({ aYear: z.int().min(0).max(12), first: z.int().min(0).max(1000) }),
}) satisfies z.ZodType<PublicParams>;

/** What it names that is not in the pack: sectors, and traits. */
export function publicProblems({ clients, traits, talk }: PublicParams, sectors: readonly { id: string }[], catalogue: readonly { id: string }[]): string[] {
  const strangers = (names: string[], all: readonly { id: string }[]) => names.filter((id) => !all.some((one) => one.id === id));
  return [
    ...strangers(Object.keys(clients.sectors), sectors).map((id) => `params.publicLife.clients.sectors.${id}: no such sector`),
    ...strangers(Object.keys(traits), catalogue).map((id) => `params.publicLife.traits.${id}: no such trait`),
    ...strangers(Object.keys(talk.byTrait), catalogue).map((id) => `params.publicLife.talk.byTrait.${id}: no such trait`),
  ];
}
