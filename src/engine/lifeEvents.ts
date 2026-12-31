/**
 * What happens in the life of the player and asks for a choice: when it comes, how it ends, what it leaves behind for some months, and who
 * closes it when somebody, a company or the game is no more. The cards are in the data pack (`LifeCardDef`, lifeCatalogue.ts), their words in the interface.
 * What comes, about whom, and how each choice ends are worked out from the seed and the day it comes (draw 33 of the player's id): they take
 * neither a random number nor an id of the world, and are the same after a reload. Who may be in a card is in lifeFits.ts. In a game begun before characters nothing comes until the player has chosen one.
 */
import { learn } from './abilities';
import { MOST_WEIGHT, note, seenFeeling, setTie, welcome } from './bonds';
import { addMonths, ymd } from './calendar';
import { meet } from './careers';
import { formTrait } from './children';
import { offersFor } from './faces';
import { bumpFame } from './fame';
import type { Gone } from './jobs';
import { balance, transfer } from './ledger';
import { tieByCard } from './houseTies';
import { INVITED_METS, isOfHouses } from './lifeCatalogue';
import type { LifeCardDef, LifeEffect, LifeMoney } from './lifeCatalogue';
import { bestOf, inOneLook, isInStraits, isStillTrue, lessonBetween, strangers, subjectsOf, theirMonth, thinksOf } from './lifeFits';
import type { Subject } from './lifeFits';
import { kinOf } from './kin';
import { keepMoment } from './moments';
import { DAYS_PER_MONTH } from './longRun';
import { warm } from './marriage';
import { personName } from './people';
import { hash01 } from './rng';
import { isPublic, publicByCard } from './publicLife';
import type { RiskWord } from './setbacks';
import { answerChance, noteAnswer, takeHarm } from './talk';
import { countIn, gainTrait } from './traits';
import { ABILITIES, WORLD } from './types';
import type { Cents, CommandResult, Day, ErrorCode, Id, LifeCard, LifeCommand, PublicFact, LifeLoan, NewsKind, PlayerState, TraitId, World } from './types';
import { addWorkNews, newWorkId } from './workIds';

/** Who has chosen: the player, or nobody in time. In the news. */
export type LifeSettledBy = 'player' | 'silence';
/** Why a card was taken back: who it is about has died; the company it is about has ended; what it says is no longer true. */
export type LifeEnd = 'died' | 'companyEnded' | 'changed';
/** Why money lent is over: its months are; or who had it has died, and the estate gives back what it can. */
export type LoanEnd = 'over' | 'died';
export type LoanResult = 'good' | 'bad' | 'short';

const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

const LIFE_DRAW = 33;
/** Which draw is which. */
const SHOWN = 0, WAIT = 1, DAY = 2, WHICH = 3, WHOM = 4, OUTCOME = 5, MET = 6, RETURN = 7, PACE = 8;

/** Whether life brings anything to the player, and what they do is kept in mind: not once the game is over, nor where characters do not count yet. */
export const lifeGoesOn = (w: World): boolean => w.player != null && !w.player.gameOver && countIn(w);

export const lifeDefOf = (w: World, { defId }: Pick<LifeCard, 'defId'>): LifeCardDef | undefined => w.pack.lifeEvents.find(({ id }) => id === defId);

// ---- What a card says of itself

/** The cards that wait for the player, by ascending id. */
export const openLifeCards = (w: World): LifeCard[] => Object.values(w.player?.lifeCards ?? {});

/** In euros, and only the first two figures: nobody asks for, or pays, a sum to the cent. */
const round = (amount: Cents): Cents => 100 * Number((amount / 100).toPrecision(2));

/**
 * How much money that is, for that card: a part of what the player had at hand the day it came, within what the thing may cost; or, if somebody asks for it, some months of what
 * they earn or live on, as far as the player had it.
 */
export function amountOf(w: World, { cash, theirM }: Pick<LifeCard, 'cash' | 'theirM'>, { sum, price, asked }: LifeMoney): Cents {
  const { sums, asked: asking } = w.pack.params.lifeEvents;
  if (asked === true) return round(Math.min(asking[sum].months * (theirM ?? w.pack.params.lifestyles[1]), asking[sum].part * cash));
  const [least, most] = price ?? [sums[sum].least, sums[sum].most];
  return Math.min(most, Math.max(least, round(sums[sum].part * cash)));
}

/** The options open to the player, by their place in the pack, in the order in which they are shown: one of its own for each card, which says nothing of them. */
export function openOptions(w: World, card: LifeCard): number[] {
  const traits = w.persons[w.playerId!]?.traits ?? [];
  const draw = (option: number) => hash01(w.seed, w.playerId!, LIFE_DRAW, SHOWN, card.openedDay, option);
  return (lifeDefOf(w, card)?.options ?? []).flatMap(({ trait }, option) => (trait === undefined || traits.includes(trait) ? [option] : []))
    .sort((a, b) => draw(a) - draw(b));
}

/** The money that option takes however it ends, and whether it is to come back; null for none. */
export function moneyOf(w: World, card: LifeCard, option: number): { how: 'spend' | 'lend'; amount: Cents; months: number | null } | null {
  for (const effect of lifeDefOf(w, card)?.options[option]?.always ?? []) {
    if (effect.k === 'money') return { how: 'spend', amount: amountOf(w, card, effect), months: null };
    if (effect.k === 'loan') return { how: 'lend', amount: amountOf(w, card, effect), months: effect.months };
  }
  return null;
}

/** The chance that it ends well: of an answer to what is said of them, by what is said and what they are like. */
function baseOf(w: World, card: Pick<LifeCard, 'defId' | 'fact'>, option: number): number {
  const { base = 1, answer } = lifeDefOf(w, card)?.options[option] ?? {};
  return answer === undefined || answer === 'silent' || card.fact === undefined ? base : answerChance(w, card.fact, answer);
}

/** How that option is likely to end, in a word; `sure` where it can end in one way alone. The chance itself is told to nobody. */
export function lifeRisk(w: World, card: LifeCard, option: number): RiskWord | 'sure' {
  const base = baseOf(w, card, option);
  const [open, likely] = w.pack.params.setbacks.words;
  return base === 1 ? 'sure' : base >= likely ? 'likely' : base >= open ? 'open' : 'risky';
}

// ---- When it comes

/** The days of a month among which that of life is drawn: they are in every month. */
const DAYS_TO_DRAW = 28;
/** The same theme twice in a row, and the same person, come so much less often than they would. */
const AGAIN = 0.2;
/** A card may take up to this part longer than its years to come again: or all of them would, once each has come, in the order of the first time. */
const SPREAD = 0.1;
/** How much sooner or later than evenly they come, as a part of the time between two, where those that fit a life are too few for a full pace. */
const UNEVEN = 0.35;
/** Of cards that have all come before, one of so many that came longest ago comes again. */
const OLD_ONES = 3;
/** For so many years somebody remembers an event well enough to say that it is the same again: it may be so after the rest of the pack, but not as a rule. */
const REMEMBERED_YEARS = 10;
/** They come in this part of the time that would spread evenly those that fit today: as the years go by a life has room for others. */
const SOONER = 0.85;

const drawFor = (w: World, ...which: number[]): number => hash01(w.seed, w.playerId!, LIFE_DRAW, ...which);

/** The day the last card came, and what is remembered of it: which it was, and whom it was about. */
function lastOf(w: World): { day: Day; keys: string[] } | null {
  const all = Object.entries(w.player!.lifeLast);
  if (all.length === 0) return null;
  const day = Math.max(...all.map(([, when]) => when));
  return { day, keys: all.flatMap(([key, when]) => (when === day ? [key] : [])) };
}

/**
 * The first day on which something may come: at the beginning some time after life has started to bring anything, then some time after the last
 * thing, now more and now less, so that a year has as many as the pack says; Infinity where nothing ever comes.
 */
export function restsUntil(w: World): Day {
  const { restDays, firstDays, perYear } = w.pack.params.lifeEvents;
  if (w.player?.lifeSince === undefined || perYear <= 0) return Infinity;
  const last = lastOf(w)?.day;
  // From then to the day of the month on which it comes there is another half month, on average.
  const spare = Math.max(0, 2 * (12 * DAYS_PER_MONTH / perYear - restDays - DAYS_PER_MONTH / 2));
  const more = Math.floor(spare * drawFor(w, WAIT, last ?? 0));
  return last === undefined ? w.player.lifeSince + firstDays + Math.floor(more / 2) : last + restDays + more;
}

/** One of them, each as likely as its weight says: the same whatever others there are, but for one that comes before it. */
function drawOne<T>(all: readonly T[], weightOf: (one: T) => number, u: (one: T) => number): T | undefined {
  let first: { one: T; at: number } | undefined;
  for (const one of all) {
    const at = -Math.log(1 - u(one)) / weightOf(one);
    if (first === undefined || at < first.at) first = { one, at };
  }
  return first?.one;
}

type MoneyEffect = Extract<LifeEffect, LifeMoney>;
/** The money its options take or lend, as the pack says it. */
const moneyIn = (def: LifeCardDef): MoneyEffect[] => def.options.flatMap(({ always }) => always.flatMap((e) => (e.k === 'money' || e.k === 'loan' ? [e] : [])));

/** The most money that any of its options may take, but for what somebody asks: that is never much of what the player has. */
const mostOf = (w: World, def: LifeCardDef, cash: Cents): Cents =>
  Math.max(0, ...moneyIn(def).filter(({ asked }) => asked !== true).map((money) => amountOf(w, { cash }, money)));

/** Whether what the player could give would be of some help to who asks; and money lent, a good part of what they have themself (`loanPart`), unless they are in straits. */
const isWorthAsking = (w: World, asked: readonly MoneyEffect[], cash: Cents, { personId }: Subject): boolean => {
  if (asked.length === 0) return true;
  const theirM = theirMonth(w, personId!);
  const { leastMonths, loanPart } = w.pack.params.lifeEvents.asked;
  return asked.every((money) => {
    const sum = amountOf(w, { cash, theirM }, money);
    return sum >= leastMonths * theirM && (money.k !== 'loan' || sum >= loanPart * balance(w, personId!) || isInStraits(w, personId!));
  });
};

/** The card, and those that are the same in other words. */
const wordingsOf = (w: World, { id }: LifeCardDef): LifeCardDef[] => w.pack.lifeEvents.filter((one) => one.id === id || one.sameAs === id);
/** The day it last came, in whatever words; -Infinity if it never has. */
const lastCame = (w: World, def: LifeCardDef): Day => Math.max(...wordingsOf(w, def).map(({ id }) => w.player!.lifeLast[id] ?? -Infinity));

/** Whether it has been long enough since the card last came, whoever it was about. */
function hasRested(w: World, def: LifeCardDef): boolean {
  const last = lastCame(w, def);
  if (last === -Infinity) return true;
  const months = def.everyMonths ?? 12 * w.pack.params.lifeEvents.againYears;
  return w.day >= addMonths(last, Math.ceil(months * (1 + SPREAD * drawFor(w, RETURN, last, w.pack.lifeEvents.indexOf(def)))));
}

/** Whether the card belongs to the life they lead today, now or once it has rested: not too dear, not one that comes once and has come, and bringing only who there is. */
function mayCome(w: World, def: LifeCardDef, cash: Cents): boolean {
  const { payTimes } = w.pack.params.lifeEvents;
  if (def.once === true && w.player!.lifeLast[def.id] !== undefined) return false;
  const most = mostOf(w, def, cash);
  if (most > 0 && cash < payTimes * most) return false;
  return def.options.every(({ always, good, bad }) => [...always, ...good, ...bad].every((e) => e.k !== 'meets' || strangers(w, e.who).length > 0));
}

/**
 * Whether it is too soon after the last one for a life that so many cards fit: each rests for years, and if they came as fast as they may they would soon all
 * have come, and then nothing would for a long time. So the few are spread over those years; where there are enough it is never too soon.
 */
function isTooSoon(w: World, howMany: number): boolean {
  const { againYears, perYear } = w.pack.params.lifeEvents;
  const last = lastOf(w)?.day;
  const apart = SOONER * 12 * DAYS_PER_MONTH * Math.max(REMEMBERED_YEARS, againYears) / howMany;
  if (last === undefined || apart <= 12 * DAYS_PER_MONTH / perYear) return false;
  return w.day - last < apart * (1 + UNEVEN * (2 * drawFor(w, PACE, last) - 1)) - DAYS_PER_MONTH / 2;
}

/** Those that have never come to the player, or that come again and again (`everyMonths`); or, if they all have, the few that came longest ago: which of them is drawn, or they would come in the same order for ever. */
function freshest<T extends { def: LifeCardDef }>(w: World, all: readonly T[]): readonly T[] {
  const { lifeLast } = w.player!;
  const never = all.filter(({ def }) => lifeLast[def.id] === undefined || def.everyMonths !== undefined);
  return never.length > 0 ? never : [...all].sort((a, b) => lifeLast[a.def.id]! - lifeLast[b.def.id]!).slice(0, OLD_ONES);
}

/** Whether what is told of a family is of this life. In a game begun before families not until the player has begun one, or it would no longer go on as it did. */
function countsFamily(w: World): boolean {
  const { partners, children } = kinOf(w, w.playerId!);
  return w.pack.params.dynasty.reach === 'world' || w.player!.courtship !== null || partners.length + children.length > 0;
}

/** Whether something about the family may come today: only so many a year. */
function isTimeForFamily(w: World): boolean {
  const { cardsAYear } = w.pack.params.dynasty;
  const lately = w.pack.lifeEvents.filter(({ id, theme }) => theme === 'family' && w.player!.lifeLast[id] !== undefined && addMonths(w.player!.lifeLast[id], 12) > w.day);
  return lately.length < cardsAYear;
}

/** Whether something about another great family may come today: once a year. */
const isTimeForHouses = (w: World): boolean => !w.pack.lifeEvents.some((def) => isOfHouses(def) && w.player!.lifeLast[def.id] !== undefined && addMonths(w.player!.lifeLast[def.id]!, 12) > w.day);

/** Whether something about their public life may come today: only so many a year. */
function isTimeForPublic(w: World): boolean {
  const lately = w.pack.lifeEvents.filter((def) => def.theme === 'public' && def.sameAs === undefined && lastCame(w, def) !== -Infinity && addMonths(lastCame(w, def), 12) > w.day);
  return lately.length < w.pack.params.publicLife.cards.aYear;
}

/** Whether one of the family, or who the player courted, has died so little ago that nothing is asked of them. */
function isMourning(w: World): boolean {
  const from = w.day - w.pack.params.dynasty.mourningDays;
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day > from; i--) {
    const { kind, data } = w.news[i]!;
    if (kind === 'relativeDied' || kind === 'headDied' || (kind === 'courtshipEnded' && data.why === 'died')) return true;
  }
  return false;
}

/** Something happens to the player today, if there is anything that fits their life: never the same twice about the same person. */
function openCard(w: World): void {
  const player = w.player!;
  const cash = Math.max(0, balance(w, w.playerId!));
  const last = lastOf(w);
  const isLast = (key: string) => last?.keys.includes(key) ?? false;
  const lastTheme = w.pack.lifeEvents.find(({ id }) => isLast(id))?.theme;
  const about = (personId: Id | null) => personId !== null && (last?.keys.some((key) => key.endsWith(`:${personId}`)) ?? false);
  /** By card, whom it has already been about. */
  const hadBy = new Map<string, Set<Id>>();
  for (const key in player.lifeLast) {
    const at = key.indexOf(':');
    if (at === -1) continue;
    const [defId, id] = [key.slice(0, at), Number(key.slice(at + 1))];
    hadBy.set(defId, (hadBy.get(defId) ?? new Set()).add(id));
  }
  const hasFamily = countsFamily(w), showsThemself = isPublic(w) && player.publicLife.presence !== 'reserved';
  const ofThisLife = w.pack.lifeEvents.flatMap((def, i) => {
    // Of public life nothing for who stays private: as if there were no such cards.
    if (def.sameAs !== undefined || (def.theme === 'family' && !hasFamily) || (def.theme === 'public' && !showsThemself) || !mayCome(w, def, cash)) return [];
    const asked = moneyIn(def).filter((money) => money.asked === true);
    const had = hadBy.get(def.id);
    const subjects = subjectsOf(w, def)
      .filter((one) => one.personId === null || (had?.has(one.personId) !== true && isWorthAsking(w, asked, cash, one)));
    return subjects.length === 0 ? [] : [{ def, i, subjects }];
  });
  // One that comes again and again counts as many times as it may in the years the others rest.
  const years = Math.max(REMEMBERED_YEARS, w.pack.params.lifeEvents.againYears);
  if (isTooSoon(w, ofThisLife.reduce((sum, { def }) => sum + (def.everyMonths === undefined ? 1 : 12 * years / def.everyMonths), 0))) return;
  const ofFamily = isTimeForFamily(w), ofHouses = isTimeForHouses(w), ofPublic = isTimeForPublic(w);
  const fitting = ofThisLife.filter(({ def }) => hasRested(w, def) && (ofFamily || def.theme !== 'family') && (ofHouses || !isOfHouses(def)) && (ofPublic || def.theme !== 'public'));
  const chosen = drawOne(freshest(w, fitting), ({ def }) => def.weight * (def.theme === lastTheme ? AGAIN : 1), ({ i }) => drawFor(w, WHICH, w.day, i));
  if (chosen === undefined) return;
  // Of the words there are for it, those told longest ago: never the same twice in a row.
  const { subjects } = chosen, def = wordingsOf(w, chosen.def).reduce((oldest, one) => ((player.lifeLast[one.id] ?? -Infinity) < (player.lifeLast[oldest.id] ?? -Infinity) ? one : oldest));
  // Those who feel more about the player, one way or the other, are more of their life than somebody they met once.
  const weigh = ({ personId }: Subject) => (personId === null ? 1 : (1 + Math.abs(seenFeeling(w, personId)) / 10) ** 2 * (about(personId) ? AGAIN : 1));
  const { personId, companyId } = drawOne(subjects, weigh, (one) => drawFor(w, WHOM, w.day, one.personId ?? 0, one.companyId ?? 0))!;
  const isAsked = moneyIn(def).some(({ asked }) => asked === true);
  const offer = def.needs.includes('offerWaits') ? offersFor(w, w.playerId!).find(({ c }) => c.id === companyId) : undefined;
  const id = newWorkId(w);
  player.lifeCards[id] = { id, defId: def.id, personId, companyId, openedDay: w.day, deadlineDay: w.day + w.pack.params.lifeEvents.answerDays, cash, ...(isAsked && { theirM: theirMonth(w, personId!) }), ...(offer !== undefined && { feeM: offer.payM }) };
  player.lifeLast[def.id] = w.day;
  if (personId !== null) player.lifeLast[`${def.id}:${personId}`] = w.day;
}

/** Whether something may be asked of them today about their public life that has not been drawn among the cards: nothing waits, nobody is mourned, and it is neither too soon after the last nor too many of them in a year. */
export function mayBeAsked(w: World): boolean {
  const last = lifeGoesOn(w) ? lastOf(w)?.day ?? -Infinity : Infinity;
  return w.day >= last + w.pack.params.lifeEvents.restDays && openLifeCards(w).length === 0 && isTimeForPublic(w) && !isMourning(w);
}
/** That card comes today, for what is said of them. */
export function openAbout(w: World, def: LifeCardDef, fact: PublicFact): void {
  const player = w.player!, id = newWorkId(w);
  player.lifeCards[id] = { id, defId: def.id, personId: null, companyId: null, openedDay: w.day, deadlineDay: w.day + w.pack.params.lifeEvents.answerDays, cash: Math.max(0, balance(w, w.playerId!)), fact };
  player.lifeLast[def.id] = w.day;
}

/** Whether today is the day of this month on which something may happen: another one each month, so that nobody can tell. */
function isDayOfLife(w: World): boolean {
  const { y, m, d } = ymd(w.day);
  return d === 1 + Math.floor(DAYS_TO_DRAW * drawFor(w, DAY, 12 * y + m));
}

/**
 * At the end of each day: what took the attention of the player until today is over; a card that nobody has answered in time is settled by the
 * prudent option; money lent until today comes back as far as it does; and something new may happen.
 */
export function stepLifeDay(w: World): void {
  // A world may be made without even saying that nobody plays in it.
  if (w.player == null) return;
  const { player } = w;
  if (player.lifeBusy.length > 0) player.lifeBusy = player.lifeBusy.filter(({ until }) => until > w.day);
  if (!lifeGoesOn(w)) return;
  player.lifeSince ??= w.day;
  for (const loan of Object.values(player.lifeLoans)) if (loan.endDay <= w.day) settleLoan(w, loan);
  for (const card of openLifeCards(w)) if (card.deadlineDay <= w.day) settle(w, card, lifeDefOf(w, card)!.prudent, 'silence');
  if (isDayOfLife(w) && w.day >= restsUntil(w) && openLifeCards(w).length === 0 && !isMourning(w)) inOneLook(() => openCard(w));
}

// ---- How it ends

/** Whether a choice about a card that came on that day ends well: neither when it is answered nor what was done since makes another draw of it. */
const endsWell = (w: World, cameOn: Day, option: number, base: number): boolean => drawFor(w, OUTCOME, cameOn, option) < base;

/** Whoever is met where the player has been invited, and it has gone well, thinks at least so much of them (R325). */
const WELCOME = 5;
/** Whom the player gets to know by a choice, from today; null if it brings nobody. */
function meetSomebody(w: World, defId: string, effects: readonly LifeEffect[]): Id | null {
  const effect = effects.find(({ k }) => k === 'meets');
  if (effect?.k !== 'meets') return null;
  const metId = drawOne(strangers(w, effect.who), () => 1, (id) => drawFor(w, MET, w.day, id)) ?? null;
  if (metId === null) return null;
  meet(w, metId);
  if ((INVITED_METS as readonly string[]).includes(effect.who)) welcome(w, metId, defId, WELCOME);
  return metId;
}

/** Everything a choice does, at once, but the money it takes and whom it brings. */
function takeEffect(w: World, { defId, personId, companyId, feeM, fact }: Pick<LifeCard, 'defId' | 'personId' | 'companyId' | 'feeM' | 'fact'>, effects: readonly LifeEffect[]): void {
  const player = w.playerId!;
  // One thing has happened, and one thing is kept in mind.
  const weight = effects.reduce((sum, e) => (e.k === 'opinion' ? sum + e.delta : sum), 0);
  if (personId !== null && weight !== 0) note(w, personId, player, 'event', companyId ?? undefined, { weight, cardId: defId });
  for (const effect of effects) {
    switch (effect.k) {
      case 'fame':
        bumpFame(w, player, effect.delta);
        break;
      case 'attention':
        w.player!.lifeBusy.push({ points: effect.points, until: addMonths(w.day, effect.months), defId, personId });
        break;
      case 'tie': {
        const lesson = effect.tie === 'mentor' ? lessonBetween(w, personId!, player) ?? bestOf(w, personId!)
          : effect.tie === 'pupil' ? lessonBetween(w, player, personId!) ?? bestOf(w, player) : undefined;
        setTie(w, personId!, effect.tie, 'card', lesson);
        break;
      }
      case 'trait':
        gainTrait(w, player, effect.trait, effect.trait === 'disilluso' ? 'betrayal' : 'teacher');
        break;
      case 'warmth':
        warm(w, effect.delta);
        break;
      case 'childTrait':
        formTrait(w, personId!, effect.trait, { why: 'card', def: defId });
        break;
      case 'house':
        tieByCard(w, personId!, effect.tie);
        break;
      case 'followers':
      case 'popularity':
      case 'credit':
      case 'face':
        publicByCard(w, effect, companyId, feeM);
        break;
      case 'harm':
        if (fact !== undefined) takeHarm(w, fact, effect.times);
        break;
      case 'learn':
        learn(w, player, effect.ability === 'theirs' ? bestOf(w, personId!) : effect.ability, effect.part);
        break;
      default:
        // The money of the choice, and whom it brings: before anything is told.
        break;
    }
  }
}

/** What of the player a choice may change, as they may know it: stars count for a hundred. Ties and money have news, or an amount, of their own. */
function measured(w: World, personId: Id | null): { esteem: number; fame: number; close: number; followers: number; known: number; belief: number; abilities: number[]; traits: readonly TraitId[] } {
  const { repIndustry, repPublic, abilities, traits } = w.persons[w.playerId!]!, { followers, credit } = w.player!.publicLife;
  const inStars = (x: number) => Math.round(x * 400);
  return {
    esteem: personId === null ? 0 : thinksOf(w, personId), fame: inStars(repIndustry), close: w.player!.courtship?.warmth ?? w.persons[w.playerId!]!.wed?.warmth ?? 0,
    followers, known: Math.round(500 * repPublic), belief: Math.round(100 * credit),
    abilities: ABILITIES.map((_, i) => inStars(abilities?.[i] ?? 0)), traits: traits ?? [],
  };
}

/**
 * Does what a choice does (`takeEffect`), and writes beside what has just been told of it how much has really changed: `changed`, such as `esteem:8,fame:-2,learn:finance:5,trait:ispirato`.
 * What a card promises may come to nothing: a trait they had already, a lesson with nothing left to learn, a fame that can go no lower.
 */
function takeAndTell(w: World, about: Pick<LifeCard, 'defId' | 'personId' | 'companyId' | 'feeM' | 'fact'>, effects: readonly LifeEffect[]): void {
  const entry = w.news.at(-1)!;
  // Whoever is to keep something of it in mind is met by it: what they think of the player for who they are is not what the choice has changed.
  if (about.personId !== null && effects.some(({ k }) => k === 'opinion' || k === 'tie')) meet(w, about.personId);
  const before = measured(w, about.personId);
  takeEffect(w, about, effects);
  const now = measured(w, about.personId);
  const changed = [
    ...(['esteem', 'fame', 'close', 'followers', 'known', 'belief'] as const).flatMap((what) => (now[what] === before[what] ? [] : [`${what}:${now[what] - before[what]}`])),
    ...ABILITIES.flatMap((ability, i) => (now.abilities[i] === before.abilities[i] ? [] : [`learn:${ability}:${now.abilities[i]! - before.abilities[i]!}`])),
    ...now.traits.filter((trait) => !before.traits.includes(trait)).map((trait) => `trait:${trait}`),
  ];
  // They think as well of the player as anybody can: otherwise it would look as if nothing had come of it.
  const gain = effects.reduce((sum, e) => (e.k === 'opinion' ? sum + e.delta : sum), 0);
  if (about.personId !== null && gain > 0 && before.esteem >= MOST_WEIGHT && now.esteem >= MOST_WEIGHT) changed.unshift('full');
  if (changed.length > 0) entry.data.changed = changed.join(',');
}

/** Carries out that choice about a card, and tells how it ended; of money lent, that it is lent: the rest when it is due. */
function settle(w: World, card: LifeCard, option: number, by: LifeSettledBy): void {
  const player = w.player!;
  const { always, good, bad, answer } = lifeDefOf(w, card)!.options[option]!, base = baseOf(w, card, option);
  const { defId, personId, companyId, openedDay } = card;
  const money = moneyOf(w, card, option);
  delete player.lifeCards[card.id];
  if (money?.how === 'lend') {
    transfer(w, w.playerId!, personId ?? WORLD, money.amount, 'loan');
    const id = newWorkId(w);
    player.lifeLoans[id] = { id, defId, option, personId, companyId, sum: money.amount, openedDay: w.day, endDay: addMonths(w.day, money.months!) };
    tell(w, 'lifeSettled', card, { option, result: 'lent', by, lent: money.amount });
    takeAndTell(w, card, always);
    return;
  }
  if (money !== null) transfer(w, w.playerId!, WORLD, money.amount, 'life');
  // There may be nobody left to meet since it came.
  const isGood = endsWell(w, openedDay, option, base) && good.every((e) => e.k !== 'meets' || strangers(w, e.who).length > 0);
  const effects = [...always, ...(isGood ? good : bad)];
  const metId = meetSomebody(w, defId, effects);
  // What happened first, then what it has made of them (a tie, a trait), which has news of its own.
  tell(w, 'lifeSettled', card, {
    option, result: isGood ? 'good' : 'bad', by, ...(money !== null && { spent: money.amount }), ...(metId !== null && { metId, met: personName(w, metId) ?? '' }),
  });
  remember(w, card, option, isGood, by === 'player', effects);
  takeAndTell(w, card, effects);
  if (answer !== undefined) noteAnswer(w, answer, isGood ? 'good' : 'bad');
}

/**
 * The months of a loan are over: as much of it comes back as the choice says, by the day the card came, and never more than they have. Who gives back
 * less than would have come is thought of as who has not kept their word, and the player is told how much it is.
 */
function settleLoan(w: World, loan: LifeLoan): void {
  const { always, good, bad, base } = lifeDefOf(w, loan)!.options[loan.option]!;
  // A card comes again only years after its loans are over.
  const isGood = endsWell(w, w.player!.lifeLast[loan.defId] ?? loan.openedDay, loan.option, base);
  const partOf = (effects: readonly LifeEffect[]) => effects.reduce((part, e) => (e.k === 'back' ? e.part : part), 0);
  const due = Math.round(partOf(isGood ? good : bad) * loan.sum);
  const back = loan.personId === null ? due : Math.max(0, Math.min(due, balance(w, loan.personId)));
  const isShort = back < due;
  endLoan(w, loan, back, 'over', isShort ? 'short' : isGood ? 'good' : 'bad');
  const effects = isGood && !isShort ? good : bad;
  // Nobody lends by saying nothing.
  remember(w, loan, loan.option, isGood && !isShort, true, [...always, ...effects]);
  takeAndTell(w, loan, effects);
}

/** What a tie, or a change of somebody's character, counts for beside points of opinion or of closeness. */
const A_TURN = 40;
/** How much it has counted between the two, one way or the other. */
const countsFor = (effects: readonly LifeEffect[]): number => Math.abs(effects.reduce((sum, e) => (e.k === 'opinion' || e.k === 'warmth' ? sum + e.delta : sum), 0))
  + (effects.some(({ k }) => k === 'tie' || k === 'trait' || k === 'house') ? A_TURN : 0);

/** Writes down for ever what the player and whom the card is about have lived together: of all there has been, what counted most. */
function remember(w: World, { defId, personId, companyId }: Pick<LifeCard, 'defId' | 'personId' | 'companyId'>, option: number, isGood: boolean, isMine: boolean, effects: readonly LifeEffect[]): void {
  if (personId === null) return;
  keepMoment(w, personId, [w.day, defId, option, isGood ? 1 : 0, isMine ? 1 : 0, countsFor(effects), companyId]);
}

/** The choice of the player: one of the options they are shown, on a card that is open, with the money for it. */
export function answerLife(w: World, _playerId: Id, { cardId, option }: LifeCommand): CommandResult {
  const card = w.player!.lifeCards[cardId];
  if (card === undefined) return refuse('notFound');
  if (!openOptions(w, card).includes(option)) return refuse('notAllowed');
  if ((moneyOf(w, card, option)?.amount ?? 0) > balance(w, w.playerId!)) return refuse('insufficientCash');
  settle(w, card, option, 'player');
  return { ok: true };
}

/** The points that life takes of the attention of that person: `attentionOf` (roles.ts) counts them with those of the posts. */
export const lifeAttention = (w: World, personId: Id): number =>
  (personId !== w.playerId ? 0 : w.player?.lifeBusy.reduce((sum, { points }) => sum + points, 0) ?? 0);

// ---- Who closes what is open

function tell(w: World, kind: NewsKind, { personId, companyId, defId }: Pick<LifeCard, 'personId' | 'companyId' | 'defId'>, data: Record<string, string | number>): void {
  addWorkNews(w, { kind, companyId, personId, data: { def: defId, ...data } }, true);
}

/** Takes back a card that the player can no longer answer, and says why. Nothing it would have done is done. */
export function closeCard(w: World, card: LifeCard, why: LifeEnd): void {
  delete w.player!.lifeCards[card.id];
  tell(w, 'lifeClosed', card, { why });
}

/** Money lent is over: that much of it comes back, from who had it or from nobody the world knows, and the player is told; `result` is how it ended, when its months are over: `short` if they did not have what was to come back. */
export function endLoan(w: World, loan: LifeLoan, back: Cents, why: LoanEnd, result?: LoanResult): void {
  delete w.player!.lifeLoans[loan.id];
  if (back > 0) transfer(w, loan.personId ?? WORLD, w.playerId!, back, 'loan');
  tell(w, 'loanEnded', loan, { option: loan.option, sum: loan.sum, back, why, ...(result !== undefined && { result }) });
}

/**
 * Of who has died, before the heirs have anything (see `settleDeath`): the estate gives back what they owed the player, as far as the
 * cash goes, the oldest loan first; shares are not sold for it, and the rest is lost (R173).
 */
export function payLoansOf(w: World, personId: Id): void {
  if (w.player == null || w.player.gameOver || personId === w.playerId) return;
  for (const loan of Object.values(w.player.lifeLoans)) {
    if (loan.personId === personId) endLoan(w, loan, Math.max(0, Math.min(loan.sum, balance(w, personId))), 'died');
  }
}

/** What the player asked of somebody who is no more, and what came to them about that person, need not be remembered. */
export function forgetLifeOf(w: World, personId: Id): void {
  if (w.player == null) return;
  delete w.player.favours[personId];
  for (const key in w.player.lifeLast) if (key.endsWith(`:${personId}`)) delete w.player.lifeLast[key];
}

/** Closes the cards about who, or what, is gone. Money lent goes on without the company; that of the dead is settled with their estate. */
export function closeLifeOf(w: World, gone: Gone): void {
  if (w.player == null || w.player.gameOver) return;
  if ('personId' in gone) {
    for (const card of openLifeCards(w)) if (card.personId === gone.personId) closeCard(w, card, 'died');
    forgetLifeOf(w, gone.personId);
    return;
  }
  for (const card of openLifeCards(w)) if (card.companyId === gone.companyId) closeCard(w, card, 'companyEnded');
}

const closeAll = (player: PlayerState): void => void Object.assign(player, { lifeCards: {}, lifeLoans: {}, lifeBusy: [] });

/**
 * After each command and each day. Once the game is over nothing waits any more. Otherwise takes back a card whose words are no longer true (they no longer
 * work together, they have found a post); and forgets what they asked long ago.
 */
export function tidyLife(w: World): void {
  const { player } = w;
  if (player == null) return;
  if (player.gameOver) {
    closeAll(player);
    return;
  }
  for (const card of openLifeCards(w)) if (!isStillTrue(w, lifeDefOf(w, card)!, card)) closeCard(w, card, 'changed');
  const rest = w.pack.params.bonds.gestures.restMonths * DAYS_PER_MONTH;
  for (const key in player.favours) if (w.day - player.favours[Number(key)]! > rest) delete player.favours[Number(key)];
}

/** Whom, and which company, a card or a loan names: they must not be forgotten while it is open (see memory.ts). */
export const namedByLife = (w: World): { people: Id[]; companies: Id[] } => {
  const open = w.player == null ? [] : [...openLifeCards(w), ...Object.values(w.player.lifeLoans)];
  return {
    people: [...open, ...(w.player?.lifeBusy ?? [])].flatMap(({ personId }) => personId ?? []),
    companies: open.flatMap(({ companyId }) => companyId ?? []),
  };
};

/** What must hold of them: one card at a time, about people who are alive and companies that are there; money lent to the living. */
export function checkLife(w: World, report: (problem: string) => void): void {
  if (w.player == null) return;
  const cards = openLifeCards(w);
  const { lifeLoans, lifeBusy, favours, gameOver } = w.player;
  if (cards.length > 1) report(`${cards.length} life cards are open`);
  if (gameOver && cards.length + Object.keys(lifeLoans).length + lifeBusy.length > 0) report('the game is over, and something of the life of the player is open');
  const isOther = (id: Id | null) => id === null || (id !== w.playerId && w.persons[id]?.deathDay === null);
  for (const { id, personId, companyId } of cards) {
    if (!isOther(personId)) report(`life card ${id} is about person ${personId}: the player, or dead or missing`);
    if (companyId !== null && w.companies[companyId] === undefined) report(`life card ${id} is about company ${companyId}, which is not there`);
  }
  for (const { id, personId } of Object.values(lifeLoans)) if (!isOther(personId)) report(`loan ${id} is to person ${personId}: the player, or dead or missing`);
  for (const key in favours) if (!isOther(Number(key))) report(`the player asked something of ${key}: themself, or dead or missing`);
}
