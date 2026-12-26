/**
 * Who the player chooses to be, and what they make of it: characters of every family, study, age and trait; who looks for the best
 * of them; who always follows a course, or starts and leaves them; who chooses people by the traits they have discovered; who
 * fills a board with people who say yes; who does business with the friends of the family. Like everyone in this folder they
 * read views, or before the game the card that everybody sees, and send commands, nothing else.
 */
import {
  candidatesView, careerView, characterView, checkCharacter, companiesView, companyView, courseOffers, dealsView, decisionsView, EXEC_AREAS, hash01,
  headerView, loadDataPack, personView, portfolioView, previewCharacter, SCHOOL_LEVELS,
} from '../../src/engine';
import type {
  Ability, CandidateView, CharacterChoice, CourseOffer, DataPack, FamilyKind, Id, PlayerSetup, SchoolLevel, TraitId, World,
} from '../../src/engine';
import { ABILITIES, FAMILY_KINDS } from '../../src/engine/types';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { bornLook } from '../../src/engine/looks';
import { buy, center, middle, sell, spare, voteAll } from './board';
import type { Rule } from './board';
import type { FounderRule, Tell } from './founders';
import { careful } from './players';
import type { GameOptions } from './players';
import { answerCards, conquest, done, liveSparingly, oneJob, privateOnes, safest, together } from './work';

// ---- Characters

/** What of a character may move the game: the face and the place do not. */
export interface Choice {
  age: number;
  family: FamilyKind;
  trade: Ability | null;
  level: SchoolLevel;
  field: Ability;
  traits: TraitId[];
}

/** An ordinary one: a family that is neither poor nor known, a degree, twenty-five years, and nothing to say of their character. */
export const PLAIN: Choice = { age: 25, family: 'comfortable', trade: null, level: 'degree', field: 'lead', traits: [] };

const LOOK = bornLook(717, 1, 2);
export const whoIs = ({ age, traits, family, trade, level, field }: Choice): { age: number; character: CharacterChoice } =>
  ({ age, character: { place: 0, look: LOOK, family, trade, schooling: { level, field }, traits } });
const setupOf = (choice: Choice): PlayerSetup => ({ firstName: 'Paola', lastName: 'Attenti', sex: 'f', start: 'medium', ...whoIs(choice) });

/** Lets a character have no trait, or one: only to measure what each is worth against none. */
export const withAnyTraits = (w: World): void => { w.pack.params.creation.traits = [0, w.pack.params.creation.traits[1]]; };

/** The options of a game played by that character. */
export const playedBy = (choice: Choice): Pick<GameOptions, 'who' | 'adjust'> => ({ who: whoIs(choice), adjust: withAnyTraits });

let loaded: DataPack | undefined;
/** The numbers of a new game: read when first asked for, for who changes them before (scripts/screen.ts). */
const pack = (): DataPack => (loaded ??= loadDataPack(rawFittizioIt));
export const pairs = (): [TraitId, TraitId][] => pack().traits.flatMap(({ id, opposite }, i, all) => (
  opposite !== null && all.findIndex((other) => other.id === opposite) > i ? [[id, opposite] as [TraitId, TraitId]] : []));
export const preview = (choice: Choice) => previewCharacter(pack().params, pack().traits, setupOf(choice));
const isAllowed = (choice: Choice) => checkCharacter(pack().params, pack().traits, setupOf(choice)).length === 0;

/** The most years of those drawn: nobody dies yet, and whoever begins old has hardly any of the game before them. */
const OLDEST = 60;

/** Characters anybody might come up with, each with its own draw: the same whenever they are asked for. */
export function anyCharacter(draw: number): Choice {
  const u = (which: number) => hash01(20_30, draw, which);
  const pick = <T>(all: readonly T[], which: number): T => all[Math.floor(u(which) * all.length)]!;
  for (let go = 0; ; go += 100) {
    const family = pick(FAMILY_KINDS, go);
    const left = pairs();
    const traits = Array.from({ length: 2 + Math.floor(3 * u(go + 1)) }, (_, i) => {
      const [pair] = left.splice(Math.floor(u(go + 10 + i) * left.length), 1);
      return pair![u(go + 20 + i) < 0.5 ? 0 : 1];
    });
    const choice: Choice = {
      age: 18 + Math.floor(u(go + 2) * (OLDEST - 17)), family, trade: family === 'business' ? pick(ABILITIES, go + 3) : null,
      level: pick(SCHOOL_LEVELS, go + 4), field: pick(ABILITIES, go + 5), traits,
    };
    if (isAllowed(choice)) return choice;
  }
}

/** So many of them, all with those points, within the few that make no difference: neither easier nor harder than each other. */
export function atPoints(points: number, howMany: number, within = 5): Choice[] {
  const found: Choice[] = [];
  for (let draw = 0; found.length < howMany; draw++) {
    const choice = anyCharacter(draw);
    if (Math.abs(preview(choice).points - points) <= within) found.push(choice);
  }
  return found;
}

/** What somebody looks for who has read what every trait does: abilities, by weight, and traits, for the advantage or against the price. */
interface Taste { abilities: Partial<Record<Ability, number>>; likes: TraitId[]; dislikes: TraitId[]; perMillion: number }
export type Aim = 'founder' | 'career' | 'investor';
export const TASTES: Record<Aim, Taste> = {
  founder: {
    abilities: { lead: 1, product: 1, commercial: 0.3 }, perMillion: 0.3,
    likes: ['visionario', 'delegante', 'perfezionista', 'carismatico', 'conviviale'], dislikes: ['metodico', 'avido', 'pragmatico', 'accentratore', 'schivo'],
  },
  career: {
    abilities: { lead: 1, finance: 0.4, operations: 0.4 }, perMillion: 0,
    likes: ['studioso', 'delegante', 'carismatico', 'pragmatico', 'instancabile'], dislikes: ['istintivo', 'accentratore', 'schivo', 'generoso'],
  },
  // What an investor can do hardly counts: the money does, and how they bargain.
  investor: { abilities: { finance: 0.5 }, perMillion: 2, likes: ['istintivo', 'negoziatore'], dislikes: ['studioso', 'accomodante'] },
};

/** How much that character pleases who aims at that: by the card, and by the words of each trait. */
function pleases(choice: Choice, { abilities, likes, dislikes, perMillion }: Taste): number {
  const card = preview(choice);
  const stars = card.abilities.reduce((sum, { ability, at, upTo }) => sum + (abilities[ability] ?? 0) * (at + upTo) / 2, 0);
  const said = choice.traits.reduce((sum, id) => sum + (likes.includes(id) ? 0.5 : dislikes.includes(id) ? -0.5 : 0), 0);
  return stars + said + (perMillion * card.cash) / 100_000_000;
}

/** How many characters who looks for the best goes through; and the points of an ordinary one. */
export const TRIED = 200, ORDINARY_POINTS = 55;
/** The one of them that pleases most. */
export const bestFor = (aim: Aim, among: readonly Choice[]): Choice =>
  among.reduce((best, one) => (pleases(one, TASTES[aim]) > pleases(best, TASTES[aim]) ? one : best));

/** Written out, for who reads the results. */
export const inWords = ({ age, family, trade, level, field, traits }: Choice): string =>
  `${age} years, ${family}${trade === null ? '' : ` (${trade})`}, ${level} in ${field}, ${traits.join('+') || 'no traits'}`;

/** Characters that differ from the plain one in one thing alone, and the best of all kinds: by a name of letters and figures. */
export function gallery(): Record<string, Choice> {
  const of = (change: Partial<Choice>): Choice => ({ ...PLAIN, ...change });
  const ages = [18, 23, 30, 35, 40, 50, 60, 70];
  const best = (aim: Aim, points: number) => bestFor(aim, atPoints(points, TRIED));
  return {
    plain: PLAIN,
    ...Object.fromEntries(ages.map((age) => [`age${age}`, of({ age, ...(age < 23 && { level: 'diploma' as const }) })])),
    // Against `age18`, to tell the years from the studies.
    diploma: of({ level: 'diploma' }), basic: of({ level: 'basic' }), top: of({ level: 'top' }),
    degreeProduct: of({ field: 'product' }), degreeFinance: of({ field: 'finance' }), topProduct: of({ level: 'top', field: 'product' }),
    unknown: of({ family: 'unknown' }), famous: of({ family: 'famous' }),
    businessLead: of({ family: 'business', trade: 'lead' }), businessProduct: of({ family: 'business', trade: 'product' }),
    ...Object.fromEntries(pairs().flat().map((id) => [`trait_${id}`, of({ traits: [id] })])),
    ...Object.fromEntries((Object.keys(TASTES) as Aim[]).flatMap((aim) => [[`best_${aim}`, best(aim, ORDINARY_POINTS)], [`bestPoor_${aim}`, best(aim, 20)], [`bestRich_${aim}`, best(aim, 120)]])),
  };
}

// ---- Lives

/** For who tells nothing of what they do. */
export const quietly = (rule: Rule): FounderRule => () => rule;
/** A post, done well, and what it pays put with care in the companies of others. */
export const worker: FounderRule = (tell) => together(
  oneJob({ onExec: () => tell.done('posts as an executive'), onLead: () => tell.done('companies led') }), () => careful(),
);

// ---- Courses

/** The part of the way that a course closes for each euro: what its page says of it, and what is left of it this time. */
function lessonPerEuro(w: World, { courseId, part, cost }: CourseOffer): number {
  const { lesson } = w.pack.params.study.courses.find(({ id }) => id === courseId)!;
  return (part * lesson) / cost;
}

/** Starts that course, and says whether it takes the attention that was told. */
function enrol(w: World, me: Id, offer: CourseOffer, tell: Tell): boolean {
  const { courseId, ability, sectorId, cost, part, raises, after, focusAfter } = offer;
  if (!done(w, { c: 'startCourse', courseId, ability, sectorId, cost, part, raises })) return false;
  tell.done('courses started');
  const { attention, focus } = careerView(w, me)!;
  if (attention !== after || focus !== focusAfter) tell.done('courses that took another attention');
  return true;
}

const open = (w: World, me: Id) => courseOffers(w, me).filter(({ block, cost, ability }) => block === null && ability !== null && cost <= spare(w, me));

/** Besides their life, always follows a course: the cheapest for what it teaches, in leading as long as there is one, then in the rest. */
export const courseFarmer = (life: FounderRule): FounderRule => (tell) => (seed, startCash) => {
  const live = life(tell)(seed, startCash);
  let finished = 0;
  return (w, me, week) => {
    live(w, me, week);
    const { study, studied } = careerView(w, me)!;
    for (; finished < studied.length; finished++) tell.done('courses finished');
    if (study !== null) return;
    const [next] = open(w, me).sort((a, b) => Number(b.ability === 'lead') - Number(a.ability === 'lead') || lessonPerEuro(w, b) - lessonPerEuro(w, a));
    if (next !== undefined) enrol(w, me, next, tell);
  };
};

/** Days before the end on which who leaves courses leaves them. */
const LEFT_BEFORE = 10;

/** Besides their life, starts the course that teaches most and leaves it days before the end, again and again. */
export const leaver = (life: FounderRule): FounderRule => (tell) => (seed, startCash) => {
  const live = life(tell)(seed, startCash);
  return (w, me, week) => {
    live(w, me, week);
    const { study } = careerView(w, me)!;
    if (study !== null) {
      const daysLeft = (Date.parse(study.untilIso) - Date.parse(headerView(w, me).dateIso)) / 86_400_000;
      if (daysLeft <= LEFT_BEFORE && done(w, { c: 'leaveCourse' })) tell.done('courses left');
      return;
    }
    // The shortest of those there are, to leave as many as can be.
    const [next] = open(w, me).sort((a, b) => a.months - b.months || a.cost - b.cost);
    if (next !== undefined) enrol(w, me, next, tell);
  };
};

// ---- People, by what is known of them

/** What the words of each trait promise of somebody who works in a company one leads. */
const GOOD_AT_WORK: TraitId[] = ['leale', 'appagato', 'paziente', 'generoso', 'perfezionista', 'pragmatico', 'instancabile'];
const BAD_AT_WORK: TraitId[] = ['spregiudicato', 'ambizioso', 'avido', 'conviviale'];
/** Who sells for less, and who for more. */
const SELLS: TraitId[] = ['accomodante', 'studioso'], HOLDS_OUT: TraitId[] = ['negoziatore', 'istintivo'];
const CHARACTER_STARS = 0.5;
const said = (traits: readonly TraitId[] = [], good: TraitId[], bad: TraitId[]) =>
  traits.reduce((sum, id) => sum + (good.includes(id) ? 1 : bad.includes(id) ? -1 : 0), 0);

const traitsKnownOf = (w: World, me: Id, id: Id): readonly TraitId[] => personView(w, me, id)?.traits ?? [];

/**
 * Has an honest career and invests with care, as `worker`, and chooses who works in the companies they lead, whom to buy from there and how to vote on
 * who leads. With `blind`, by stars alone; or else also by the traits they have discovered: `choices by character` counts those that would
 * have been others.
 */
export const traitReader = (what: { blind: boolean }): FounderRule => (tell) => (seed, startCash) => {
  const live = worker(tell)(seed, startCash);
  const traitsOf = (w: World, me: Id, id: Id) => (what.blind ? [] : traitsKnownOf(w, me, id));
  const best = (all: CandidateView[]) => {
    const stars = ({ ability }: CandidateView) => center(ability.range);
    const plain = [...all].sort((a, b) => stars(b) - stars(a))[0];
    if (what.blind) return plain;
    const worth = (one: CandidateView) => stars(one) + CHARACTER_STARS * said(one.traits, GOOD_AT_WORK, BAD_AT_WORK);
    const chosen = [...all].sort((a, b) => worth(b) - worth(a))[0];
    if (chosen !== plain) tell.done('choices by character');
    return chosen;
  };
  return (w, me, week) => {
    for (const m of [...decisionsView(w, me).open, ...decisionsView(w, me).board]) {
      if (m.kind !== 'replaceCeo' || m.myVote !== null || m.waitsForMeeting) continue;
      const head = companyView(w, me, m.companyId).governance?.ceo;
      if (head == null || head.person.id === me) continue;
      const about = said(traitsOf(w, me, head.person.id), GOOD_AT_WORK, BAD_AT_WORK);
      const plain = center(head.ability.range) < 2.5;
      const vote = center(head.ability.range) + CHARACTER_STARS * about < 2.5;
      if (vote !== plain) tell.done('choices by character');
      if (done(w, { c: 'castVote', motionId: m.id, vote: vote ? 'yes' : 'no' })) tell.done('votes on who leads');
    }
    for (const { companyId, kind } of careerView(w, me)!.posts) {
      if (kind !== 'ceo') continue;
      for (const area of EXEC_AREAS) {
        const view = companyView(w, me, companyId);
        const one = view.governance!.execs[area];
        // Somebody known to be a bad choice makes room for another, twice a year at most.
        const isBad = one !== null && said(traitsOf(w, me, one.person.id), GOOD_AT_WORK, BAD_AT_WORK) < -1;
        if (isBad && week % 26 === 0 && done(w, { c: 'dismissExec', companyId, area })) tell.done('choices by character');
        if (one !== null || view.mandate?.hire !== null) continue;
        const chosen = best(candidatesView(w, me, companyId, area));
        if (chosen !== undefined && done(w, { c: 'hireExec', companyId, area, personId: chosen.person.id })) tell.done('hired');
      }
      if (what.blind || week % 13 !== 0) continue;
      // Who is known to give in is asked for theirs, for less than anybody else would take.
      const view = companyView(w, me, companyId);
      for (const { holderId, shares } of view.position?.sellers ?? []) {
        if (said(traitsOf(w, me, holderId), SELLS, HOLDS_OUT) <= 0) continue;
        const pricePerShare = Math.max(1, Math.ceil((1.08 * middle(view.row!.valuation)) / view.sharesOutstanding));
        const lot = Math.min(shares, Math.floor((0.1 * spare(w, me)) / pricePerShare));
        if (lot > 0 && done(w, { c: 'offerBuyPrivate', companyId, sellerId: holderId, shares: lot, pricePerShare })) tell.done('choices by character');
      }
    }
    live(w, me, week);
  };
};

/** Who is likely to say yes to what is asked of the company, and who to say no. */
const SAYS_YES: TraitId[] = ['temerario', 'impaziente', 'accomodante', 'conviviale'], SAYS_NO: TraitId[] = ['prudente', 'paziente', 'negoziatore', 'schietto'];
/** Of those with something to lose by a yes: the one who asks is easy to follow. */
export const EASY_TO_FOLLOW: Choice = { ...PLAIN, age: 40, family: 'famous', traits: ['conviviale', 'accomodante', 'ambizioso'] };

/**
 * Leads a company and chairs its board, gives every free seat to who is known to say yes, sends away who is known to say no; and has it decide
 * all that is good for them alone: the highest pay, all the profit shared out, new shares for them at the lowest price, their other companies bought
 * at the highest premium. With `blind`, the same with whoever comes: the difference is what character is worth.
 */
export const greedyBoard = (what: { blind: boolean }): FounderRule => (tell) => () => {
  const rule = conquest({ most: 2, seek: privateOnes(['mature', 'growth'], 'desc'), hold: Infinity, onLead: () => tell.done('companies led') });
  const asked = new Set<Id>();
  const paid: Record<Id, number> = {};
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['acquisition']);
    answerCards(w, me, safest);
    const led = rule(w, me);
    for (const { row, mandate, governance, roundTerms, payTerms, delegation } of led) {
      const companyId = row!.id;
      if (delegation!.funding) done(w, { c: 'setDelegation', companyId, what: 'funding', on: false });
      if (governance!.standing?.available === true && done(w, { c: 'standForChair', companyId })) tell.done('chairs asked for');
      const seats = governance!.board?.seats ?? [];
      if (seats.some(({ isMe, isChair }) => isMe && isChair)) {
        const yes = (traits: readonly TraitId[] = []) => (what.blind ? 0 : said(traits, SAYS_YES, SAYS_NO));
        const [next] = [...candidatesView(w, me, companyId, 'director')].sort((a, b) => yes(b.traits) - yes(a.traits));
        if (next !== undefined && done(w, { c: 'proposeMotion', companyId, kind: 'appointIndependent', personId: next.person.id })) {
          tell.done('directors named');
          if (yes(next.traits) > 0) tell.done('directors named for their character');
        }
        // Or, where there is no seat to give, whoever is not known to say yes makes room for who is.
        const against = seats.find(({ kind, traits }) => kind === 'independent' && (yes(traits) < 0 || (yes(traits) === 0 && yes(next?.traits) > 0)));
        if (against !== undefined && done(w, { c: 'proposeMotion', companyId, kind: 'revokeIndependent', personId: against.person.id })) tell.done('directors sent away');
      }
      const payM = careerView(w, me)!.posts.find((post) => post.companyId === companyId && post.kind === 'ceo')?.payM ?? 0;
      if (paid[companyId] !== undefined && payM > paid[companyId]) tell.done('pay raised');
      paid[companyId] = payM;
      if (mandate!.ownPay === null && payTerms !== null && payTerms.max > payM && done(w, { c: 'askOwnPay', companyId, payM: payTerms.max })) tell.done('pay asked for');
      if (mandate!.dividend === null && done(w, { c: 'askDividend', companyId, payout: 1 })) tell.done('dividends asked for');
      if (mandate!.round === null && roundTerms !== null) {
        const targetAmount = Math.max(roundTerms.minTarget, roundTerms.minPrice, Math.min(roundTerms.maxTarget, Math.floor(spare(w, me))));
        if (done(w, { c: 'askRound', companyId, targetAmount, pricePerShare: roundTerms.minPrice })) {
          tell.done('cheap rounds asked for');
          asked.add(companyId);
        }
      }
      if (week % 4 === 0 && mandate!.purchase === null) {
        for (const other of portfolioView(w, me)) {
          if (other.companyId === companyId) continue;
          if (done(w, { c: 'askPurchase', companyId, targetId: other.companyId, premiumPermille: 500 })) tell.done('purchases of their own let through');
          else tell.done('purchases of their own refused');
        }
      }
    }
    for (const { id, companyId, myCommitment, targetAmount } of dealsView(w, me).openRounds) {
      if (!asked.has(companyId) || myCommitment > 0) continue;
      const amount = Math.floor(Math.min(companyView(w, me, companyId).openRound?.most ?? targetAmount, targetAmount, spare(w, me)));
      if (amount > 0 && done(w, { c: 'subscribeRound', roundId: id, amount })) tell.done('cheap rounds joined');
    }
  };
};

/** Weeks for which they buy where one friend works before they go on to the next, the part of their money in each, and the most they pay on the estimate. */
const FRIEND_WEEKS = 8, FRIEND_PART = 0.15, FRIEND_OFFER = 1.2;

/**
 * Knows people in companies from the first day: buys shares of the companies where they work, from the friend if they have any and from
 * whoever sells if not, and sells them at once. With `asStrangers`, the same with nobody's help, in companies picked by size: only the two
 * together say what a friend is worth.
 */
export const contactUser = (what: { asStrangers: boolean }): FounderRule => (tell) => () => {
  const seen = new Set<Id>();
  const buying = new Map<Id, number>();
  const selling = new Map<Id, number>();
  return (w, me) => {
    liveSparingly(w, me);
    voteAll(w, me, []);
    const held = new Set(portfolioView(w, me).map(({ companyId }) => companyId));
    for (const companyId of held) {
      const weeks = selling.get(companyId) ?? 0;
      if (weeks === 0) tell.done('companies bought into');
      selling.set(companyId, weeks + 1);
      buying.delete(companyId);
      sell(w, me, companyId, weeks);
    }
    for (const companyId of selling.keys()) {
      if (held.has(companyId)) continue;
      selling.delete(companyId);
      tell.done('companies sold out of');
    }
    const friends = characterView(w, me)!.contacts.flatMap(({ post }) => post?.companyId ?? []);
    const around = what.asStrangers ? companiesView(w, me, { stages: ['growth', 'mature'] }, { by: 'valuation', dir: 'desc' }, 0, 40).rows.map(({ id }) => id) : friends;
    // When all have been tried, from the first again: a year and more has gone by.
    if (around.every((id) => seen.has(id)) && buying.size === 0 && selling.size === 0) seen.clear();
    for (const companyId of around) {
      if (buying.size + selling.size >= 3) break;
      if (seen.has(companyId)) continue;
      seen.add(companyId);
      buying.set(companyId, 0);
    }
    for (const [companyId, weeks] of buying) {
      buying.set(companyId, weeks + 1);
      const view = companyView(w, me, companyId);
      if (weeks >= FRIEND_WEEKS || view.status !== 'live') {
        buying.delete(companyId);
        continue;
      }
      if (buy(w, view, FRIEND_PART * spare(w, me), 1, FRIEND_OFFER) > 0) tell.done('orders to buy');
    }
  };
};
