/**
 * What the events of a life are like when it is lived through, for who tunes them: how many come in a year at each age, how often the same comes
 * again, how long nothing comes at all, and whether the money that is asked for suits who asks and who gives. The player only reads views;
 * what others have is the truth, which nobody in the game is told.
 */
import { balance, checkInvariants, headerView, moneyOf, openLifeCards, peopleView, trueValuation } from '../../src/engine';
import type { Cents, Day, Id, LifeCard, World } from '../../src/engine';
import type { FounderRule } from './founders';
import { game, now } from './games';
import { DAYS_PER_YEAR, median, playGame } from './players';

export interface CameUp { defId: string; day: Day; theme: string; about: Id | null }
/** Money that some answer to a card takes. */
export interface Sum {
  how: 'spend' | 'lend';
  amount: Cents;
  /** What the player had at hand. */
  cash: Cents;
  /** Somebody in need asks for it; not so what is put in something of theirs, as a film. */
  asked: boolean;
  /** What the other has at hand, and that with their shares; null if it is about nobody. */
  theirCash: Cents | null;
  theirAll: Cents | null;
}

export interface LifeGame {
  seed: number;
  age: number;
  /** Days lived, and those before anything may come. */
  days: number;
  cards: CameUp[];
  sums: Sum[];
  /** Of the loans made: how much, how much of it came back, and how it ended. */
  loans: { sum: Cents; back: Cents; result: string }[];
  answered: number;
  /** After ten years: whom they know, who thinks something of them, for or against, and their ties. */
  people: { known: number; moved: number; friends: number; rivals: number; mentors: number } | null;
}

/** From here on somebody is not indifferent to them. */
const MOVED = 20;
const PEOPLE_YEAR = 10;

function peopleOf(w: World, me: Id): LifeGame['people'] {
  const { total, counts, rows } = peopleView(w, me, 'all', 'opinion', 0, 400);
  return { known: total, moved: rows.filter(({ opinion }) => Math.abs(opinion ?? 0) >= MOVED).length, friends: counts.friends, rivals: counts.rivals, mentors: counts.mentors };
}

/** What somebody has, with the shares of companies at what they are worth. */
function allOf(w: World, id: Id): Cents {
  const shares = Object.values(w.companies).reduce((sum, c) => sum + (c.shares[id] ? (c.shares[id] * trueValuation(w, c)) / c.sharesOutstanding : 0), 0);
  return balance(w, id) + Math.round(shares);
}

function sumsOf(w: World, card: LifeCard): Sum[] {
  const { options } = w.pack.lifeEvents.find(({ id }) => id === card.defId)!;
  const { personId } = card;
  return options.flatMap(({ always }, option) => {
    const money = moneyOf(w, card, option);
    if (money === null) return [];
    return [{
      how: money.how, amount: money.amount, cash: card.cash, asked: always.some((e) => (e.k === 'money' || e.k === 'loan') && e.asked === true),
      theirCash: personId === null ? null : balance(w, personId), theirAll: personId === null ? null : allOf(w, personId),
    }];
  });
}

/** Lives that long from that age in one world; `adjust` changes its numbers before, for who compares them. */
export function liveOn(name: string, rule: FounderRule, seed: number, age: number, years: number, adjust?: (w: World) => void): LifeGame | undefined {
  return game(`${now.file()} > "${name}" from ${age}, ${years} years, seed ${seed}`, () => {
    const seen: LifeGame = { seed, age, days: Math.round(years * DAYS_PER_YEAR), cards: [], sums: [], loans: [], answered: 0, people: null };
    let [last, told] = [0, new Set<number>()];
    const make = rule({ done: (what) => { if (what === 'events answered') seen.answered += 1; }, of: () => {} });
    /** Looked for both before they play and at the end of the day: what comes on a day they play is answered at once, and nobody would see it afterwards. */
    const look = (w: World) => {
      const day = w.day - began;
      for (const card of openLifeCards(w)) {
        if (card.id === last) continue;
        last = card.id;
        seen.cards.push({ defId: card.defId, day, theme: w.pack.lifeEvents.find(({ id }) => id === card.defId)!.theme, about: card.personId });
        seen.sums.push(...sumsOf(w, card));
      }
    };
    let began = 0;
    const looking: typeof make = (s, cash) => {
      const act = make(s, cash);
      return (w, me, week) => { if (week === 0) began = w.day; look(w); act(w, me, week); };
    };
    /** What the game itself remembers having sent, to be sure that none is missed. */
    const sent = new Set<string>();
    const { world } = playGame(looking, {
      seed, start: 'medium', who: { age }, years, ...(adjust !== undefined && { adjust }),
      watch: (w, me, day) => {
        if (day === Math.round(PEOPLE_YEAR * DAYS_PER_YEAR)) seen.people = peopleOf(w, me);
        look(w);
        for (const [key, when] of Object.entries(w.player!.lifeLast)) if (!key.includes(':')) sent.add(`${key} ${when}`);
        const fresh = w.news.slice(-40).filter(({ id, kind }) => kind === 'loanEnded' && !told.has(id));
        for (const { id, data } of fresh) {
          told = told.add(id);
          seen.loans.push({ sum: Number(data.sum), back: Number(data.back), result: String(data.result ?? data.why) });
        }
        if (headerView(w, me).gameOver) seen.days = Math.min(seen.days, day);
      },
    });
    const problems = checkInvariants(world);
    if (problems.length > 0) throw new Error(problems.join('\n'));
    if (sent.size !== seen.cards.length) throw new Error(`${sent.size} events came, ${seen.cards.length} were seen`);
    return seen;
  });
}

const YEARS_AGAIN = 10;
const percent = (n: number, of: number) => (of === 0 ? '-' : `${Math.round((100 * n) / of)}%`);
const euros = (cents: number) => `€ ${Math.round(cents / 100).toLocaleString('it-IT')}`;
const middle = (xs: number[]) => (xs.length === 0 ? NaN : median(xs));

export interface LifeYears { aYear: number; again: number; longest: number }

/** What came in those lives, told and given back: how many a year, how many every ten years were the same as another of the ten years before, and the longest time without any, in months. */
export function tellOfLives(name: string, games: readonly LifeGame[]): LifeYears | undefined {
  if (games.length === 0) return undefined;
  const years = games.reduce((sum, { days }) => sum + days / DAYS_PER_YEAR, 0);
  const again = (g: LifeGame) => g.cards.filter(({ defId, day }, i) => g.cards.slice(0, i).some((one) => one.defId === defId && day - one.day < YEARS_AGAIN * DAYS_PER_YEAR)).length;
  const silences = games.map(({ cards, days }) => Math.max(...[...cards.map(({ day }) => day), days].map((day, i, all) => day - (all[i - 1] ?? 0))) / (DAYS_PER_YEAR / 12));
  const cards = games.flatMap((g) => g.cards);
  const result = { aYear: cards.length / years, again: (10 * games.reduce((sum, g) => sum + again(g), 0)) / years, longest: Math.max(...silences) };
  const rate = (g: LifeGame) => (g.cards.length / (g.days / DAYS_PER_YEAR)).toFixed(1);
  console.log(`${name}: ${result.aYear.toFixed(2)} events a year (${games.map(rate).join(' ')}); again within ${YEARS_AGAIN} years ${games.map(again).join(' ')}, ${result.again.toFixed(1)} every ten years;`
    + ` longest silence, months ${silences.map((x) => x.toFixed(0)).join(' ')}; kinds seen ${new Set(cards.map(({ defId }) => defId)).size}`);
  const after = games.flatMap(({ people }) => people ?? []);
  if (after.length > 0) {
    const all = (what: keyof NonNullable<LifeGame['people']>) => after.map((one) => one[what]).join(' ');
    console.log(`${name}, after ${PEOPLE_YEAR} years: people known ${all('known')}; not indifferent (${MOVED} or more, for or against) ${all('moved')};`
      + ` friends ${all('friends')}; rivals ${all('rivals')}; teachers and pupils ${all('mentors')}`);
  }
  return result;
}

/** How many come in each ten years of age, over lives of any length. */
export function tellByAge(games: readonly LifeGame[]): void {
  const at = new Map<number, { cards: number; days: number }>();
  const put = (age: number, cards: number, days: number) => {
    const one = at.get(10 * Math.floor(age / 10)) ?? { cards: 0, days: 0 };
    at.set(10 * Math.floor(age / 10), { cards: one.cards + cards, days: one.days + days });
  };
  for (const { age, cards, days } of games) {
    for (let year = 0; year * DAYS_PER_YEAR < days; year++) {
      const [from, to] = [year * DAYS_PER_YEAR, Math.min(days, (year + 1) * DAYS_PER_YEAR)];
      put(age + year, cards.filter(({ day }) => day > from && day <= to).length, to - from);
    }
  }
  const all = [...at].sort(([a], [b]) => a - b).map(([age, { cards, days }]) => `${age}-${age + 9}: ${(cards / (days / DAYS_PER_YEAR)).toFixed(2)} (${Math.round(days / DAYS_PER_YEAR)} years)`);
  console.log(`events a year by age: ${all.join('; ')}`);
}

/** A sum so small beside what who asks has at hand that they would not ask, and one so large that they could never give it back. */
const NEEDLESS = 0.1, HOPELESS = 1;
/** Of what the player has at hand: more than this is no favour any more. */
const DEAR = 0.05;

/** Whether the sums suit who asks and who gives. */
export function tellOfSums(name: string, games: readonly LifeGame[]): { needless: number; hopeless: number; dear: number } {
  const sums = games.flatMap((g) => g.sums);
  const of = (how: Sum['how']) => sums.filter((one) => one.how === how);
  const parts = { needless: 0, hopeless: 0, dear: 0 };
  for (const how of ['spend', 'lend'] as const) {
    const all = of(how);
    if (all.length === 0) continue;
    const dear = all.filter(({ amount, cash }) => amount > DEAR * cash).length;
    console.log(`${name}, ${how === 'lend' ? 'loans asked for' : 'gifts and expenses'}: ${all.length}, middle ${euros(middle(all.map(({ amount }) => amount)))}`
      + ` (${euros(Math.min(...all.map(({ amount }) => amount)))} - ${euros(Math.max(...all.map(({ amount }) => amount)))}), of the cash of who gives ${(100 * middle(all.map(({ amount, cash }) => amount / Math.max(1, cash)))).toFixed(1)}%,`
      + ` more than ${100 * DEAR}% of it in ${percent(dear, all.length)}`);
    if (how === 'spend') continue;
    const theirs = all.flatMap(({ amount, asked, theirCash, theirAll }) => (!asked || theirCash === null || theirAll === null ? [] : [{ amount, theirCash, theirAll }]));
    const needless = theirs.filter(({ amount, theirCash }) => amount < NEEDLESS * theirCash).length;
    const hopeless = theirs.filter(({ amount, theirAll }) => amount > HOPELESS * theirAll).length;
    Object.assign(parts, { needless: needless / Math.max(1, theirs.length), hopeless: hopeless / Math.max(1, theirs.length), dear: dear / all.length });
    console.log(`${name}, of who asks for a loan in need (${theirs.length}): at hand ${euros(middle(theirs.map(({ theirCash }) => theirCash)))}, all told ${euros(middle(theirs.map(({ theirAll }) => theirAll)))} (middle);`
      + ` the sum is less than ${100 * NEEDLESS}% of what they have at hand in ${percent(needless, theirs.length)}, more than all they have in ${percent(hopeless, theirs.length)}`);
  }
  // Somebody in need who asks for a loan: rare, but each of the two should come to some.
  for (const card of ['prestitoAmico', 'garanziaInBanca']) console.log(`${name}, ${card}, life by life: ${games.map(({ cards }) => cards.filter(({ defId }) => defId === card).length).join(' ')}`);
  const loans = games.flatMap((g) => g.loans);
  const total = (what: 'sum' | 'back') => loans.reduce((sum, one) => sum + one[what], 0);
  const ends = ['good', 'bad', 'short', 'died'].map((result) => `${result} ${loans.filter((one) => one.result === result).length}`).join(', ');
  console.log(`${name}, loans that ended: ${loans.length} (${ends}); came back ${percent(total('back'), total('sum'))} of ${euros(total('sum'))}`);
  return parts;
}
