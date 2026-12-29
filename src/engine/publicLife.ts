/**
 * Public life: how well everybody knows somebody (`Person.repPublic`), apart from what they are worth in business (fame.ts); the profile of who is played, who follows it and what it brings; and what is said of them.
 * This is the only door by which the rest of the engine reaches it: who answers what the player asks, what a card does, when it is stepped, what it adds elsewhere, who closes what is open, what passes to an heir, what is told and what must
 * always hold. Who lends their face to a company, for how much and how it is agreed is in faces.ts. While `PublicParams.reach` is `none` nothing of it is there, and whoever stays private (`reserved`) plays as if it were not.
 */
import { beginTalks } from './bargain';
import { personOf } from './beside';
import { closeFacesOf, facesOf, signFace } from './faces';
import type { Gone } from './jobs';
import type { LifeEffect } from './lifeCatalogue';
import type { PublicParams } from './publicPack';
import type { Cents, Company, CommandResult, ErrorCode, Id, PublicCommand, PublicLife, PublicNews, World } from './types';
import { addWorkNews } from './workIds';

/** As many facts already talked about as are kept in mind. */
const MOST_FACTS = 60;

const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });
const rules = (w: World): PublicParams => w.pack.params.publicLife;

/** Whether there is any public life in this game. */
export const isPublic = (w: World): boolean => rules(w).reach !== 'none';

// ---- How popular somebody is

/** 0..1; 0 for nobody, and for who is not there any more. */
export const popularityOf = (w: World, personId: Id | null | undefined): number => (personId == null ? 0 : personOf(w, personId)?.repPublic ?? 0);
/** From no star, for who is known by nobody, to five, by halves. Not as fame, which begins from one. */
export const popularityStars = (popularity: number): number => Math.round(10 * Math.min(1, Math.max(0, popularity))) / 2;

/** How many follow somebody that popular whose profile goes at its best: between two stars each part of the way multiplies them by as much. */
export function followersAt({ followers }: PublicParams, popularity: number): number {
  const at = 5 * Math.min(1, Math.max(0, popularity)), star = Math.min(4, Math.floor(at)), [from, to] = [followers[star]!, followers[star + 1]!];
  return Math.round(from <= 0 ? (at - star) * to : from * (to / from) ** (at - star));
}

// ---- What the player asks

/** What they begin with, and each heir after them: private, with nobody who follows. */
export const beginPublic = (credit: number): PublicLife => ({ presence: 'reserved', care: 'self', followers: 0, credit, earned: 0, years: [], told: {} });

/** Until there is any (`reach`), none of it: Tasks 3 to 5 of the plan answer them. */
export const carryOutPublic: (w: World, playerId: Id, cmd: PublicCommand) => CommandResult = (w) => refuse(isPublic(w) ? 'notAllowed' : 'noPublicLife');

/** What the choice of a life card does to the public life of who is played (`LifeEffect`); `face`, with the company of the card, at what it offered. */
export function publicByCard(w: World, effect: Extract<LifeEffect, { k: 'followers' | 'popularity' | 'credit' | 'face' }>, companyId: Id | null, feeM: Cents | undefined): void {
  const me = w.persons[w.playerId!]!, { publicLife } = w.player!, within = (x: number) => Math.max(0, Math.min(1, x));
  switch (effect.k) {
    case 'followers':
      publicLife.followers = Math.min(followersAt(rules(w), 1), Math.round(publicLife.followers * (1 + effect.part)));
      return;
    case 'popularity':
      me.repPublic = within(me.repPublic + effect.delta);
      return;
    case 'credit':
      publicLife.credit = within(publicLife.credit + effect.delta);
      return;
    case 'face':
      if (companyId === null || feeM === undefined) return;
      if (effect.how === 'signs') signFace(w, companyId, me.id, feeM);
      else beginTalks(w, { kind: 'face', companyId }, me.id, { payM: feeM, sharesPermille: 0 });
  }
}

// ---- When it is stepped, and what it adds elsewhere

/** The first of each month, after the companies have paid. */
export const stepPublicMonth: (w: World) => void = () => {};
/** Each 1 January, once fame has moved. */
export const stepPublicYear: (w: World) => void = () => {};

/** What those who are known by everybody bring to a company that sells to the public, added to the monthly growth of its sales beside what fame brings (`growthPartsFrom`). */
export const publicSalesM: (w: World, c: Company) => number = () => 0;
/** The attention that the profile takes of who is played; nothing of anybody else. */
export const publicAttention: (w: World, personId: Id) => number = () => 0;

// ---- Who closes what is open

/** Of who has died: whom they were the face of. What a company that is no more had goes with it. */
export const closePublicOf = (w: World, gone: Gone): void => { if ('personId' in gone) closeFacesOf(w, gone.personId); };

/**
 * Somebody else is played, and begins private: a part of the followers goes on with them (`PublicParams.heir`); what was said and how much they were believed do not. The contracts of who has died have
 * ended with them, and those of who has retired are theirs.
 */
export function passPublic(w: World): void {
  const { followers, earned, years } = w.player!.publicLife;
  w.player!.publicLife = { ...beginPublic(rules(w).credit.start), followers: Math.round(rules(w).heir * followers), earned, years };
}

// ---- What is told

/** What each entry says besides whom it is about. */
export interface PublicTold {
  popularityChanged: { stars: number; way: 'up' | 'down' };
  /** `name`: theirs, for they may be forgotten; `feeM`: for who is close to the company, or is paid. */
  faceSigned: { name: string; feeM: number };
  faceOver: { name: string; how: 'over' | 'left' | 'scandal' | 'gone' };
  /** `beyond`: more is said than what is true. */
  publicTalk: { fact: string; name: string; beyond?: 1 };
  publicAnswer: { how: 'sorry' | 'explains' | 'denies' | 'silent'; went: 'good' | 'bad' };
  publicPrize: { name: string };
}
/** Tells something of public life; to who plays, if it is about them or a company of theirs (`isOurs`). Takes no id of the world. Who has a real name only as the face of a company: whoever tells anything else of them is wrong. */
export function tellPublic<K extends PublicNews>(w: World, kind: K, data: PublicTold[K], { personId = null, companyId = null, isOurs = true }: { personId?: Id | null; companyId?: Id | null; isOurs?: boolean } = {}): void {
  addWorkNews(w, { kind, companyId, personId, data: { ...(data as unknown as Record<string, string | number>) } }, isOurs);
}

// ---- What must hold

/** Faces: people who are alive, one a person, in order, and no more than there may be, of a company as of a person. The profile of who is played: with no more followers than anybody has. */
export function checkPublic(w: World, report: (problem: string) => void): void {
  const { faces: { most } } = rules(w), lent = new Map<Id, number>();
  for (const key in w.companies) {
    const c = w.companies[key]!, faces = facesOf(c);
    if (faces.length > most) report(`company ${c.id}: ${faces.length} faces`);
    faces.forEach(({ personId, since, until }, i) => {
      lent.set(personId, (lent.get(personId) ?? 0) + 1);
      if (w.persons[personId]?.deathDay !== null) report(`company ${c.id}: its face is ${personId}, dead or missing`);
      if (faces.findIndex((one) => one.personId === personId) !== i) report(`company ${c.id}: ${personId} is its face twice`);
      if (until <= since || (i > 0 && since < faces[i - 1]!.since)) report(`company ${c.id}: the face of ${personId} is out of order, or over before it began`);
    });
  }
  for (const [personId, n] of lent) if (n > most) report(`person ${personId}: the face of ${n} companies`);
  if (w.player === null) return;
  const { followers, told } = w.player.publicLife;
  if (followers > followersAt(rules(w), 1)) report(`public life: ${followers} followers`);
  if (Object.keys(told).length > MOST_FACTS) report('public life: more facts than are kept');
}
