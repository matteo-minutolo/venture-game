/**
 * When a trait of the player has really moved something, which one it was, which way, and about how much. Nothing is made up: the rule that
 * decided is asked again as if that trait were not there (`movedBy`), and where it says the same there is no mark. Marks go in the log beside
 * what they are about; what each trait has done in the year is added up in `PlayerState.traitYears`. Nothing here moves the world.
 */
import { ymd } from './calendar';
import { hasLevers, settingAside, traitsOf } from './traits';
import type { Cents, Id, Lean, News, NewsKind, TraitId, World } from './types';

/**
 * What a trait has moved: the outcome of a setback; the price of a deal, or whether there was one; how long a seller takes to answer; how
 * many come to buy; who stays in the team; a vote on what the player asked for; their fame; what they have learned, in a course or at work;
 * what the company they lead spends and sells; how good its product becomes.
 */
export const TRAIT_WHATS = ['setback', 'price', 'wait', 'offers', 'team', 'vote', 'fame', 'course', 'costs', 'sales', 'product'] as const;
export type TraitWhat = (typeof TRAIT_WHATS)[number];

export interface TraitMark {
  trait: TraitId;
  /** For the player, or for the company they lead. */
  way: 'helped' | 'hurt';
  what: TraitWhat;
  size: 'some' | 'much';
  /** About how much money, only where it is money. */
  cents?: Cents;
}

/**
 * The same of what somebody thinks of the player, or of their awe of them (sways.ts finds it): a vote; the price of a deal, or whether there was one; whether
 * they come to work for the player, or go; a post for the player, offered or asked for.
 */
export interface PersonMark extends Lean { what: 'vote' | 'price' | 'team' | 'post' }

/** What has really counted, of the character of the player and of what others think of them: told in the same way and in the same place. */
export type Mark = TraitMark | PersonMark;
export const isOfPerson = <T extends { what: string }>(mark: T): mark is Extract<T, { who: unknown }> => 'who' in mark;

/** One line of what the character of the player has done in a year (`CareerView.traitYear`). */
export interface TraitLine {
  trait: TraitId;
  what: TraitWhat;
  way: 'helped' | 'hurt';
  /**
   * About how much, always above zero: cents for `costs` and `price`, cents a month for `sales`; hundredths of a star for `fame`, `course` and `product`;
   * days for `wait`; how many people for `offers` and `team`, votes for `vote`, times for `setback`.
   */
  amount: number;
  /** Of setbacks, about how much money they came to, if any did. */
  cents?: Cents;
}

/** A trait and how far it moved something: above zero for the better. */
export interface Moved { trait: TraitId; by: number }

/** Stars, of fame, of an ability or of a product, are counted here in ten-thousandths. */
const STAR = 10_000;
/** What all that goes from 0 to 1 is in those: there are four stars from one to five. */
export const inStars = (x: number): number => x * 4 * STAR;

/** The least worth telling, in the units of each: under it nothing is said. */
const LEAST: Record<TraitWhat, number> = {
  setback: 1, price: 1_000_00, wait: 2, offers: 1, team: 1, vote: 1, fame: STAR / 50, course: STAR / 50, costs: 1_000_00, sales: 100_00, product: STAR / 50,
};
/** From how much it is a lot. Of money it goes by what the player has: see `enough`. */
const MUCH: Record<Exclude<TraitWhat, 'price' | 'costs' | 'sales'>, number> = {
  setback: 2, wait: 15, offers: 2, team: 2, vote: 2, fame: STAR / 10, course: STAR / 10, product: STAR / 10,
};
/** Of money: no less than that, and that part of what the player is worth. */
const MUCH_MONEY = 10_000_00, MUCH_OF_WORTH = 0.01;

function enough(w: World, what: TraitWhat): number {
  if (what !== 'price' && what !== 'costs' && what !== 'sales') return MUCH[what];
  const worth = w.player?.netWorthHistory.at(-1)?.value ?? 0;
  const much = Math.max(MUCH_MONEY, Math.round(worth * MUCH_OF_WORTH));
  // So much a month is twelve times as much in a year.
  return what === 'sales' ? much / 12 : much;
}

/** Whether so much of it, for the better or the worse, is worth telling. */
export const isWorthTelling = (what: TraitWhat, by: number): boolean => Math.abs(by) >= LEAST[what];

/** Whether so much money is a lot for the player. */
export const isMuchMoney = (w: World, cents: Cents): boolean => cents >= enough(w, 'price');

/**
 * Which traits of the player make `measure` come out otherwise, and by how much: what it says, less what it would say without each. Asked of
 * the very rule that decides; it must draw nothing and change nothing.
 */
export function movedBy(w: World, measure: () => number): Moved[] {
  if (w.playerId === null || w.player === null || w.player.gameOver) return [];
  let asItIs: number | null = null;
  const moved: Moved[] = [];
  for (const trait of traitsOf(w, w.playerId)) {
    if (!hasLevers(w, trait)) continue;
    asItIs ??= measure();
    const by = asItIs - settingAside(trait, measure);
    if (by !== 0) moved.push({ trait, by });
  }
  return moved;
}

const wayOf = (by: number) => (by > 0 ? 'helped' : 'hurt');

/** Adds it to what the year has seen: what comes on 1 January, of the year that has just ended. */
export function count(w: World, what: TraitWhat | 'setbackCents', moved: readonly Moved[]): void {
  const { player, playerId } = w;
  if (player === null || playerId === null || moved.length === 0) return;
  const { y: year } = ymd(w.day - 1);
  for (const { trait, by } of moved) {
    const amount = Math.round(Math.abs(by));
    if (amount === 0) continue;
    const years = (player.traitYears ??= []);
    let now = years.at(-1);
    if (now?.year !== year || now.personId !== playerId) {
      now = { year, personId: playerId, sums: {} };
      years.push(now);
      if (years.length > 2) years.shift();
    }
    const key = `${trait}.${what}.${wayOf(by)}`;
    now.sums[key] = (now.sums[key] ?? 0) + amount;
  }
}

/** What of it is worth telling, the strongest first; `money` where it comes to that. */
export function marksOf(w: World, what: TraitWhat, moved: readonly Moved[], money: (moved: Moved) => Cents | undefined = () => undefined): TraitMark[] {
  return moved.filter(({ by }) => isWorthTelling(what, by)).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).map((one): TraitMark => {
    const cents = money(one);
    const isMuch = Math.abs(one.by) >= enough(w, what) || (cents !== undefined && cents >= enough(w, 'price'));
    return { trait: one.trait, way: wayOf(one.by), what, size: isMuch ? 'much' : 'some', ...(cents !== undefined && cents > 0 && { cents }) };
  });
}

/** Both: it is added to the year, and what is worth telling comes back. */
export function noted(w: World, what: TraitWhat, moved: readonly Moved[]): TraitMark[] {
  count(w, what, moved);
  return marksOf(w, what, moved);
}

/** Of a price: about how much money each trait has made of it, for the better or the worse. */
export function priceMarks(w: World, moved: readonly Moved[]): TraitMark[] {
  return marksOf(w, 'price', moved, ({ by }) => Math.round(Math.abs(by)));
}

/** Before the id of a person, where a trait would have its name. */
const OF_PERSON = '@';

/** Marks as an entry of the log keeps them, which has only numbers and words; nothing for none. */
export function written(marks: readonly Mark[]): { marks?: string } {
  if (marks.length === 0) return {};
  return {
    marks: marks.map((mark) => {
      if (isOfPerson(mark)) return [OF_PERSON + mark.who, mark.way, mark.what, mark.why, ...(mark.towards === undefined ? [] : [mark.towards])].join(' ');
      const { trait, way, what, size, cents } = mark;
      return [trait, way, what, size, ...(cents === undefined ? [] : [cents])].join(' ');
    }).join(','),
  };
}

/** Those an entry of the log has, if any. */
export function readMarks({ data: { marks } }: Pick<News, 'data'>): Mark[] {
  if (typeof marks !== 'string' || marks === '') return [];
  return marks.split(',').map((mark) => {
    const [trait, way, what, size, cents] = mark.split(' ');
    if (trait!.startsWith(OF_PERSON)) return { who: Number(trait!.slice(OF_PERSON.length)), way, what, why: size, ...(cents !== undefined && { towards: Number(cents) }) } as PersonMark;
    return { trait, way, what, size, ...(cents !== undefined && { cents: Number(cents) }) } as TraitMark;
  });
}

/** Puts them beside what was told today of that company, if the player was told. */
export function attach(w: World, kind: NewsKind, companyId: Id, marks: readonly Mark[]): void {
  if (marks.length === 0) return;
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) {
    const entry = w.news[i]!;
    if (entry.kind !== kind || entry.companyId !== companyId) continue;
    if (entry.concernsPlayer) Object.assign(entry.data, written([...readMarks(entry), ...marks]));
    return;
  }
}

/** What an entry about a bid said of it. */
export function marksOfBid(w: World, bidId: Id): Mark[] {
  for (let i = w.news.length - 1; i >= 0; i--) {
    const entry = w.news[i]!;
    if (entry.kind === 'bidReceived' && entry.data.bidId === bidId) return readMarks(entry);
  }
  return [];
}

/** Lines of a year at most. */
const MOST_LINES = 3;

/**
 * What the character of that person has done in the last whole year, or in this one while there is nothing to say of the last: the few things
 * that counted most, the strongest first. Null if nothing did.
 */
export function traitYearOf(w: World, personId: Id): { year: number; isOver: boolean; lines: TraitLine[] } | null {
  const { y } = ymd(w.day);
  for (const year of [y - 1, y]) {
    const sums = w.player?.traitYears?.find((one) => one.year === year && one.personId === personId)?.sums;
    const lines = sums === undefined ? [] : linesOf(w, sums);
    if (lines.length > 0) return { year, isOver: year < y, lines };
  }
  return null;
}

function linesOf(w: World, sums: Record<string, number>): TraitLine[] {
  const found = Object.entries(sums).flatMap(([key, amount]) => {
    const [trait, what, way] = key.split('.') as [TraitId, TraitWhat | 'setbackCents', TraitLine['way']];
    if (what === 'setbackCents' || amount < LEAST[what]) return [];
    const cents = what === 'setback' ? sums[`${trait}.setbackCents.${way}`] ?? 0 : 0;
    const strength = Math.max(amount / enough(w, what), cents / enough(w, 'price'));
    const isStars = what === 'fame' || what === 'course' || what === 'product';
    return [{ strength, line: { trait, what, way, amount: isStars ? Math.round((amount / STAR) * 100) : amount, ...(cents >= LEAST.price && { cents }) } }];
  });
  // As strong as each other, in the order of their names: a save must read the same as the game it came from.
  const named = ({ trait, what, way }: TraitLine) => `${trait}.${what}.${way}`;
  return found.sort((a, b) => b.strength - a.strength || (named(a.line) < named(b.line) ? -1 : 1)).slice(0, MOST_LINES).map(({ line }) => line);
}
