/**
 * Public life: how well everybody knows somebody (`Person.repPublic`), apart from what they are worth in business (fame.ts); the profile of who is played, who follows it and what it brings; and what is said of them.
 * This is the only door by which the rest of the engine reaches it: who answers what the player asks, what a card does, when it is stepped, what it adds elsewhere, who closes what is open, what passes to an heir, what is told and what must
 * always hold. Who lends their face to a company, for how much and how it is agreed is in faces.ts. While `PublicParams.reach` is `none` nothing of it is there, and whoever stays private (`reserved`) plays as if it were not.
 */
import { beginTalks } from './bargain';
import { everyPerson, personOf } from './beside';
import { addMonths } from './calendar';
import { carryOutFaces, closeFacesOf, endFacesAt, facesOf, facesSalesM, signFace, stepFaces } from './faces';
import type { Gone } from './jobs';
import type { LifeEffect } from './lifeCatalogue';
import type { PublicParams } from './publicPack';
import { fameSalesM, leadFame } from './fame';
import { everyCompany, isHolding } from './holdings';
import { bornTo } from './houses';
import { isReal } from './identities';
import { isMinor } from './kin';
import { isKinId } from './kinIds';
import { prestigeOf } from './prestige';
import { richestPersons } from './rankings';
import { rolesOf } from './roles';
import { PRESENCES, PROFILE_CARES } from './types';
import type { AnswerHow, Cents, Company, CommandResult, Day, ErrorCode, Id, Presence, ProfileCare, PublicCommand, PublicEventKind, PublicLife, PublicNews, World } from './types';
import { annualRevenue } from './valuation';
import { addWorkNews } from './workIds';

/** As many facts already talked about as are kept in mind. */
export const MOST_FACTS = 60;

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

/** The other way round: how popular is who has so many of them, whose profile goes at its best. */
export function popularityWith({ followers }: PublicParams, n: number): number {
  const star = Math.min(4, followers.filter((least) => n >= least).length - 1), [from, to] = [followers[star]!, followers[star + 1]!];
  return Math.min(1, (star + (from <= 0 ? n / to : Math.log(n / from) / Math.log(to / from))) / 5);
}

const within = (x: number): number => Math.max(0, Math.min(1, x));
/** Popularity as it is kept: to the ten thousandth, for it is written of many; and of who is next to nothing, nothing. */
const kept = (x: number): number => (x < LEAST ? 0 : Math.round(10_000 * within(x)) / 10_000);
/** Below this somebody is known by nobody. */
const LEAST = 0.005;

/** How much of a company is known by everybody, 0..1: by how much it sells, and whether to them. */
export function knownFor(w: World, c: Company): number {
  const { known: { company: { sales: [from, to], most, trade } } } = rules(w), yearly = annualRevenue(c);
  if (yearly <= from || isHolding(c)) return 0;
  return most * Math.min(1, Math.log(yearly / from) / Math.log(to / from)) * (trade + (1 - trade) * sellsToPublic(w, c));
}

/** Whether who is played shows themself: nothing of all this is of who stays private. */
export const isShown = (w: World): boolean => w.player !== null && w.player.publicLife.presence !== 'reserved';
/** How much more, or less, somebody like that is followed, by what is known of their character: 1 for anybody. */
const pull = (w: World, personId: Id): number => Math.max(0, 1 + (w.persons[personId]!.traits ?? []).reduce((sum, id) => sum + (rules(w).traits[id]?.follow ?? 0), 0));

/** The place of the richest, from 0. Who is played, and whoever has come into the world for their family, have one and take nobody else's: how popular the others are does not hang on them. */
function placesOfRich(w: World): Map<Id, number> {
  const { rich: { first } } = rules(w).known, places = new Map<Id, number>();
  let place = 0;
  if (first > 0) for (const { personId } of richestPersons(w, Infinity)) {
    if (place >= first) break;
    places.set(personId, place);
    if (personId !== w.playerId && !isKinId(personId)) place += 1;
  }
  return places;
}

/**
 * How popular everybody would come to be, being what they are today, 0..1; whoever is not in it, nothing. The largest company somebody leads or chairs; and, but for who has a real name, of whom only that is said, their fame among
 * entrepreneurs, a place among the richest, and the name of a great family. Of who is played, also that they show themself (`addsByShowing`). Each on what the others leave. Nobody who is under age.
 */
export function popularityGoal(w: World): Map<Id, number> {
  const { known: { company: { chair }, fame, rich, house, shown } } = rules(w), goal = new Map<Id, number>(), posts = new Map<Id, number>();
  const holds = (id: Id | null | undefined, part: number) => { if (id != null && part > (posts.get(id) ?? 0)) posts.set(id, part); };
  for (const c of everyCompany(w)) {
    const part = knownFor(w, c);
    if (part === 0) continue;
    holds(c.ceoId, part);
    holds(c.board?.chairId, chair * part);
  }
  const add = (id: Id, part: number) => { if (part > 0 && w.persons[id]?.deathDay === null && !isMinor(w, id)) goal.set(id, 1 - (1 - (goal.get(id) ?? 0)) * (1 - part)); };
  const addOfInvented = (id: Id, part: number) => { if (part > 0 && !isReal(w, id)) add(id, part); };
  for (const [id, part] of posts) add(id, part);
  for (const { id, repIndustry } of everyPerson(w)) if (repIndustry > 0.5) addOfInvented(id, fame * 2 * (repIndustry - 0.5));
  for (const [id, place] of placesOfRich(w)) addOfInvented(id, rich.most * (1 - place / rich.first));
  for (const familyId of Object.keys(w.houses).map(Number)) for (const id of bornTo(w, familyId)) addOfInvented(id, house * prestigeOf(w, familyId));
  if (isShown(w)) add(w.playerId!, addsByShowing(shown[w.player!.publicLife.presence], goal.get(w.playerId!) ?? 0));
  return goal;
}

/** Each on what the others leave. */
const together = (parts: Record<'company' | 'fame' | 'rich' | 'house', number>): number => 1 - Object.values(parts).reduce((left, part) => left * (1 - Math.min(1, part)), 1);
/** To show oneself adds the less the better known one is already: it is the way of who begins from nothing. */
const addsByShowing = (shown: number, others: number): number => shown * (1 - others);

/** What makes who is played as known as they are, by itself; and what they would come to if they showed themself so much. Told to them alone. */
export function partsOfMine(w: World): { company: number; companyId: Id | null; fame: number; rich: number; house: number; shown: number } {
  const me = w.playerId!, { known: { company: { chair }, fame, rich, house, shown } } = rules(w);
  let [company, companyId]: [number, Id | null] = [0, null];
  for (const { companyId: id, kind } of rolesOf(w, me)) {
    const c = w.companies[id], part = c === undefined || (kind !== 'ceo' && kind !== 'chair') ? 0 : (kind === 'ceo' ? 1 : chair) * knownFor(w, c);
    if (part > company) [company, companyId] = [part, id];
  }
  const place = placesOfRich(w).get(me), familyId = Object.keys(w.houses).map(Number).find((id) => bornTo(w, id).includes(me));
  const others = {
    company, fame: Math.max(0, fame * 2 * (w.persons[me]!.repIndustry - 0.5)), rich: place === undefined ? 0 : rich.most * (1 - place / rich.first), house: familyId === undefined ? 0 : house * prestigeOf(w, familyId),
  };
  return { ...others, companyId, shown: isShown(w) ? addsByShowing(shown[w.player!.publicLife.presence], together(others)) : 0 };
}
/** To how many followers each presence would lead, being who they are today. */
export function towardsBy(w: World, presence: Presence, { company, fame, rich, house } = partsOfMine(w)): number {
  const { presence: by, known: { shown } } = rules(w), follows = pull(w, w.playerId!);
  const others = together({ company, fame, rich, house }), goal = 1 - (1 - others) * (1 - addsByShowing(shown[presence], others));
  return Math.min(followersAt(rules(w), 1), Math.round(followersAt(rules(w), goal) * by[presence].follow * follows));
}

/** On the first day of a world, and of a game begun before there was any of this as it is opened: everybody is already as popular as what they are makes them. */
export function beginPopularity(w: World): void {
  if (!isPublic(w)) return;
  const goal = popularityGoal(w);
  for (const person of everyPerson(w)) person.repPublic = kept(goal.get(person.id) ?? 0);
}

/** And who begins to play, by themself. */
export const beginKnown = (w: World, personId: Id): void => { if (isPublic(w)) w.persons[personId]!.repPublic = kept(popularityGoal(w).get(personId) ?? 0); };

/** Something has happened to who is played: if they show themself, more people know them, each time a part of those who did not; `part`: how much of it is their doing. */
export const publicEvent = (w: World, kind: PublicEventKind, part = 1): void => moreKnownPlayer(w, part * rules(w).known.happens[kind]);
/** The same of what has happened to a company of theirs and gone well, where it is told by everybody: a prize, a fair, an interview (`known.setbacks`). */
export const publicSetback = (w: World, setbackId: string): void => moreKnownPlayer(w, rules(w).known.setbacks[setbackId] ?? 0);
const moreKnownPlayer = (w: World, part: number): void => { if (part !== 0 && isPublic(w) && isShown(w)) moreKnown(w, w.playerId!, part); };
/** So many more, as a part of those who did not know them; and as many fewer, of those who did. */
export const moreKnown = (w: World, personId: Id, part: number): void => { const one = w.persons[personId]!; one.repPublic = kept(one.repPublic + part * (1 - one.repPublic)); };
export const loseKnown = (w: World, personId: Id, part: number): void => { const one = w.persons[personId]!; one.repPublic = kept(one.repPublic * (1 - part)); };

/**
 * The stars of who is played, for the two doors that being known opens a little (`PublicParams.doors`): how far whoever is sought by name comes, and how a first meeting begins. Nothing for who stays private. No door is a better price, nor
 * a friend: that is still up to what the two do.
 */
export const knownStars = (w: World): number => (isPublic(w) && isShown(w) ? popularityStars(popularityOf(w, w.playerId)) : 0);

// ---- What the player asks

/** What they begin with, and each heir after them: private, with nobody who follows. */
export const beginPublic = (credit: number): PublicLife => ({ presence: 'reserved', care: 'self', followers: 0, credit, earned: 0, years: [], told: {} });

/** From today they show themself so much, and this is who sees to it. Presence is not changed again for some months, and the one of before is kept for as long: who has been talked about does not become private overnight. */
function setProfile(w: World, { presence, care }: Extract<PublicCommand, { c: 'setProfile' }>): CommandResult {
  const { publicLife } = w.player!;
  // A message the types do not allow.
  if (!PRESENCES.includes(presence) || !PROFILE_CARES.includes(care)) return refuse('notAllowed');
  if (presence === publicLife.presence && care === publicLife.care) return refuse('alreadySo');
  if (presence !== publicLife.presence) {
    if (mayChangeFrom(w) > w.day) return refuse('presenceFresh');
    Object.assign(publicLife, { since: w.day, before: { presence: publicLife.presence, until: addMonths(w.day, rules(w).restMonths) }, presence });
  }
  publicLife.care = care;
  return { ok: true };
}
/** From what day who is played may change how much they show themself; today, if they may. */
export const mayChangeFrom = (w: World): Day => { const { since } = w.player!.publicLife; return since === undefined ? w.day : Math.max(w.day, addMonths(since, rules(w).restMonths)); };

export function carryOutPublic(w: World, _playerId: Id, cmd: PublicCommand): CommandResult {
  if (!isPublic(w)) return refuse('noPublicLife');
  return cmd.c === 'setProfile' ? setProfile(w, cmd) : carryOutFaces(w, cmd);
}

/** What the choice of a life card does to the public life of who is played (`LifeEffect`); `face`, with the company of the card, at what it offered. */
export function publicByCard(w: World, effect: Extract<LifeEffect, { k: 'followers' | 'popularity' | 'credit' | 'face' }>, companyId: Id | null, feeM: Cents | undefined): void {
  const me = w.persons[w.playerId!]!, { publicLife } = w.player!;
  switch (effect.k) {
    case 'followers':
      publicLife.followers = Math.min(followersAt(rules(w), 1), Math.round(publicLife.followers * (1 + effect.part)));
      return;
    case 'popularity':
      me.repPublic = kept(me.repPublic + effect.delta);
      return;
    case 'credit':
      publicLife.credit = within(publicLife.credit + effect.delta);
      return;
    case 'face':
      if (companyId === null || feeM === undefined) return;
      if (effect.how === 'signs') signFace(w, companyId, me.id, feeM);
      else beginTalks(w, companyId, me.id, { payM: feeM, sharesPermille: 0 });
  }
}

// ---- When it is stepped, and what it adds elsewhere

/** The part of the way that is gone in a month by who goes so much of it in a year. */
const inAMonth = (yearly: number): number => 1 - (1 - yearly) ** (1 / 12);

/** The first of each month, after the companies have paid: which contracts are over; and who follows who is played, on the way to as many as somebody so popular has whose profile is seen to like theirs; up fast, and down slowly. */
export function stepPublicMonth(w: World): void {
  if (!isPublic(w)) return;
  stepFaces(w);
  if (w.player === null || w.player.gameOver) return;
  const { publicLife } = w.player, { presence, pace } = rules(w), me = w.playerId!, most = followersAt(rules(w), 1);
  if (publicLife.before !== undefined && publicLife.before.until <= w.day) delete publicLife.before;
  const goal = Math.min(most, Math.round(followersAt(rules(w), popularityOf(w, me)) * presence[publicLife.presence].follow * pull(w, me))), left = goal - publicLife.followers;
  // At least one a month, or the last few would never come, nor go.
  publicLife.followers += left > 0 ? Math.ceil(left * inAMonth(pace.growY)) : Math.floor(left * inAMonth(pace.fadeY));
}

/** Each 1 January, once fame has moved: who is known by everybody comes to be known among entrepreneurs too, up to four stars; and everybody goes a part of the way to being as popular as what they are makes them. */
export function stepPublicYear(w: World): void {
  // Not in the years before a game begins, which are played as any others while the world is made: nobody knows yet who has a real name.
  if (!isPublic(w) || w.day <= w.startDay) return;
  const { reach, pace, fame } = rules(w), me = w.playerId, before = popularityOf(w, me), goal = popularityGoal(w);
  for (const person of everyPerson(w)) {
    const { id, deathDay, repPublic } = person, to = goal.get(id) ?? 0;
    if (deathDay !== null || (repPublic === 0 && to === 0)) continue;
    // As many stars among entrepreneurs as with everybody: the one goes from one to five, and the other from none.
    const known = Math.min(fame.upTo, (5 * repPublic - 1) / 4);
    if (known > person.repIndustry && (id === me ? isShown(w) : reach === 'world')) person.repIndustry += fame.upY * (known - person.repIndustry);
    person.repPublic = kept(repPublic + pace.popularityY * (to - repPublic));
  }
  if (me === null || w.player === null || w.player.gameOver) return;
  const { publicLife } = w.player, after = popularityOf(w, me), [was, is] = [before, after].map((x) => Math.floor(popularityStars(x))) as [number, number], { start, backY } = rules(w).credit;
  publicLife.credit = within(publicLife.credit + backY * (start - publicLife.credit));
  publicLife.years.push({ day: w.day, personId: me, popularity: after, followers: publicLife.followers });
  // Nothing is told to who stays private: they play as if there were none of it.
  if (is !== was && isShown(w)) tellPublic(w, 'popularityChanged', { stars: popularityStars(after), way: is > was ? 'up' : 'down' }, { personId: me });
}

/** How much of what a company sells it sells to the public, 0..1, by its sector. */
export const sellsToPublic = (w: World, { sectorId }: Pick<Company, 'sectorId'>): number => rules(w).clients.sectors[sectorId] ?? rules(w).clients.others;

/** How much better known somebody is than what a company alone would make them, 0..1: what they bring to it, and not the other way round. Without this whoever leads the largest would make it grow for being large. */
export const beyond = (popularity: number, byCompany: number): number => Math.max(0, 1 - (1 - popularity) / (1 - byCompany));

/** The same of those at the head of the company: mostly who leads it, partly who chairs it, as with fame (`leadFame`). Of who is played nothing while they are private; and of nobody else in a game begun before. */
function leadBeyond(w: World, c: Company, byCompany: number, counts: (id: Id) => boolean = () => true): number {
  const { chairFameWeight } = w.pack.params.team.effects, chairId = c.board?.chairId ?? null;
  const of = (id: Id, part: number) => (counts(id) && (id === w.playerId ? isShown(w) : rules(w).reach === 'world') ? beyond(popularityOf(w, id), part) : 0);
  return chairId === null ? of(c.ceoId, byCompany) : (1 - chairFameWeight) * of(c.ceoId, byCompany) + chairFameWeight * of(chairId, rules(w).known.company.chair * byCompany);
}

/** Whether who is played is known by everybody, or may come to be, and leads the company or chairs it. */
export const isKnownByPlayer = (w: World, c: Company): boolean => isShown(w) && (c.ceoId === w.playerId || c.board?.chairId === w.playerId);

/**
 * What those who are known by everybody bring to a company that sells to the public, added to the monthly growth of its sales beside what fame brings (`growthPartsFrom`): the two of them never more than fame at its most. Whoever is no
 * better known than those who lead a company like that as a rule are brings it a little less than the others have (`clients.centre`), so that all together they sell as much as if there were none of this; but for the companies that who is
 * played leads, which lose nothing by it. What who is played brings, and whoever lends their face to it, is on top, up to the same most, and comes once (`drawnFlowM`): of those there is nothing as a rule, for the others have none.
 */
export function publicSalesM(w: World, c: Company, fame = leadFame(w, c)): number {
  if (!isPublic(w) || w.day <= w.startDay) return 0;
  const { reach, clients: { centre: [unknown, known] }, known: { company: { most } } } = rules(w), pull = pullOfAll(w, c, fame), { weight, byCompany, byOthers, room } = pull;
  const usual = unknown + (known - unknown) * Math.sqrt(most === 0 ? 0 : byCompany / most), less = reach === 'world' && c.ceoId !== w.playerId ? weight * salesOf(w, usual) : 0;
  return Math.min(byOthers, room) + drawnFlowM(w, c, pull) - less;
}
/** What popularity may do for a company: how much of it counts for what it sells, how well known it is by itself, what those who lead it bring, `byOthers` without who is played, and the most that there may be with what fame does. */
export interface Pull { weight: number; byCompany: number; byLead: number; byOthers: number; room: number }
export function pullOfAll(w: World, c: Company, fame = leadFame(w, c)): Pull {
  const weight = rules(w).clients.part * sellsToPublic(w, c), byCompany = knownFor(w, c), byLead = weight * salesOf(w, leadBeyond(w, c, byCompany));
  return { weight, byCompany, byLead, byOthers: isKnownByPlayer(w, c) ? weight * salesOf(w, leadBeyond(w, c, byCompany, (id) => id !== w.playerId)) : byLead, room: fameSalesM(w, 1) - fameSalesM(w, fame) };
}
/**
 * Of what is on top of that, how much there is in this month: whoever buys because they know who is played, or who is in the advertising, has come within a year, stays as long as there is somebody they know as well, and then goes as they
 * came, a part each month. `Company.drawn` is all that has come and has not gone. Were it a growth for as long as they are there, a small company would sell seven times as much after ten years, each year for the price of the customers of one.
 */
export function drawnFlowM(w: World, c: Company, { weight, byCompany, byLead, byOthers, room }: Pull): number {
  const { drawn = 0 } = c, monthly = Math.min(byLead - byOthers + facesSalesM(w, c, weight, byCompany), room - Math.min(byOthers, room)), all = COMES_IN * monthly;
  return all < drawn ? (all - drawn) / COMES_IN : Math.min(monthly, all - drawn);
}
/** Months. */
const COMES_IN = 12;
/** What as many stars of fame bring; nothing for none. */
export const salesOf = (w: World, popularity: number): number => (popularity <= 0 ? 0 : fameSalesM(w, popularity));

/** The attention that the profile takes of who is played; nothing of anybody else. */
export function publicAttention(w: World, personId: Id): number {
  if (personId !== w.playerId || w.player === null || !isPublic(w)) return 0;
  const { presence, care } = w.player.publicLife;
  return attentionFor(w, presence, care);
}
/** What it takes to show oneself so much, seeing to it oneself or paying somebody. */
export const attentionFor = (w: World, presence: Presence, care: ProfileCare): number => Math.round((care === 'paid' ? rules(w).care.attention : 1) * rules(w).presence[presence].attention);
/** What somebody paid to see to it costs a month, for somebody as popular as who is played. */
export const careFor = (w: World, presence: Presence): Cents => (presence === 'reserved' ? 0 : rules(w).care.costM[Math.round(popularityStars(popularityOf(w, w.playerId)))]!);
/** What who is played pays a month for it: nothing, if they see to it themself or are private. */
export const profileCostM = (w: World): Cents => (w.player !== null && isPublic(w) && w.player.publicLife.care === 'paid' ? careFor(w, w.player.publicLife.presence) : 0);

// ---- Who closes what is open

/** Of who has died: whom they were the face of. Of a company that is no more, who was the face of it: to be told while it is still there. */
export const closePublicOf = (w: World, gone: Gone): void => ('personId' in gone ? closeFacesOf(w, gone.personId) : endFacesAt(w, gone.companyId));

/**
 * Somebody else is played, and begins private: a part of the followers goes on with them (`PublicParams.heir`), if they are of age; what was said and how much they were believed do not. The contracts of who has died have
 * ended with them, and those of who has retired are theirs.
 */
export function passPublic(w: World): void {
  const { followers, earned, years } = w.player!.publicLife;
  w.player!.publicLife = { ...beginPublic(rules(w).credit.start), followers: isMinor(w, w.playerId!) ? 0 : Math.round(rules(w).heir * followers), earned, years };
}

// ---- What is told

/** What each entry says besides whom it is about. */
export interface PublicTold {
  popularityChanged: { stars: number; way: 'up' | 'down' };
  /** `name`: theirs, for they may be forgotten; `feeM`: for who is close to the company, or is paid. */
  faceSigned: { name: string; feeM: number };
  /** The company of the player's pays them, or a relative, less than was agreed: `feeM`, which is what it is worth to it. Once for each contract. */
  faceCut: { name: string; feeM: number };
  /** Its year is over; one of the two has ended it; the company cannot pay any more; one of the two is no more. */
  faceOver: { name: string; how: 'over' | 'left' | 'unpaid' | 'scandal' | 'gone' };
  /** `beyond`: more is said than what is true. */
  /** Of another (worldPublic.ts): `who`, their name; `def`, the setback; `face`: they are in the advertising of a company of the player's, which is the one of the entry. */
  publicTalk: { fact: string; name: string; company?: string; beyond?: 1; who?: string; def?: string; face?: 1 };
  publicAnswer: { how: AnswerHow; went: 'good' | 'bad' };
  /** For what the company of the entry has done. */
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
