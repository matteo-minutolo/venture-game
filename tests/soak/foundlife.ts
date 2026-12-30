/**
 * What becomes of somebody who founds companies (see founders.ts), and of what they found. Those who play
 * only read views; what is measured here is the truth, which they never see.
 *
 * What they have is told in three parts, never in one: the money in hand, which is what a trick is judged
 * on; what their shares of ideas and seeds are said to be worth, which after a round is several times the
 * start and which nobody pays; and what those of companies that have really grown are worth.
 */
import { characterView, checkInvariants, headerView, holdersOf, isInHand, portfolioView } from '../../src/engine';
import { abilityOf } from '../../src/engine/abilities';
import { blocOf } from '../../src/engine/blocs';
import { syncBoard } from '../../src/engine/board';
import { issueShares } from '../../src/engine/captable';
import { fameOf } from '../../src/engine/fame';
import { isHolding } from '../../src/engine/holdings';
import { isEstablished } from '../../src/engine/houses';
import { fadeOf } from '../../src/engine/ideaWorth';
import { newId, transfer } from '../../src/engine/ledger';
import { createPerson } from '../../src/engine/people';
import { onPlayerPurchase, playerEscrow } from '../../src/engine/playerBooks';
import { sellsToPublic } from '../../src/engine/publicLife';
import { hash01 } from '../../src/engine/rng';
import { appointCeo } from '../../src/engine/team';
import { ABILITIES, PUBLIC, WORLD } from '../../src/engine/types';
import { annualProfit, trueValuation } from '../../src/engine/valuation';
import type { Cents, Company, Id, Stage, Tombstone, World } from '../../src/engine';
import type { FounderRule } from './founders';
import { middle } from './board';
import { game, now } from './games';
import { DAYS_PER_YEAR, median, playGame } from './players';
import type { GameOptions } from './players';

/** A company they have founded, from its first day on. Days count from there. */
export interface Story {
  id: Id;
  sectorId: string;
  /** Day of the game on which it was founded. */
  born: number;
  /** How good its idea was. */
  quality: number;
  /** All that they put in on the first day. */
  capital: Cents;
  /** Days until the first round that brought money in, and until the money ran out; null if never. */
  firstRound: number | null;
  empty: number | null;
  /** What others had put in by the evening of that round, and their own part of the company once a second one had closed; null if none did. */
  firstRaised: Cents | null;
  afterTwo: number | null;
  /** Days until it left the seed stage; null if it has not. */
  grown: number | null;
  /** How it ended, and after how many days; null if it is still there. */
  fate: Tombstone['fate'] | null;
  ended: number | null;
  /** Put in, and had back before tax, all told. */
  putIn: Cents;
  back: Cents;
  /** At each end of year while it was there: its stage, their part of it, and whether they led it. */
  years: { stage: Stage; stake: number; leads: boolean }[];
}

/** What they had at the end of a year. */
export interface Means {
  /** Cash, theirs even while it waits in a round or an offer, and shares of companies of others. */
  inHand: Cents;
  /** The same, without what companies that had really grown have brought them. */
  fromIdeas: Cents;
  /** What their shares of founded companies look worth to them: ideas and seeds, and those that have grown. */
  onPaper: Cents;
  grown: Cents;
}

export interface FounderGame {
  seed: number;
  start: Cents;
  years: Means[];
  bankrupt: boolean;
  fame: { first: number; last: number };
  /** What they can really do, in stars and in the order of `ABILITIES`, on the first day and at the end of each year; and how far they may go. */
  able: { now: number[]; upTo: number[] }[];
  /** How many times that has been raised. */
  raises: number;
  /**
   * Put in what they founded, and had back from it, before tax, until it had grown and afterwards: it has once more than half of what it
   * counts for comes from its sales, as its page tells them (`interestIn`). `backYoung`: all of it while it was an idea or a seed by name.
   */
  putIn: Cents;
  backEarly: Cents;
  backGrown: Cents;
  backYoung: Cents;
  stories: Story[];
  /** What they were paid after tax, month by month: for a post, or the salary of who has none that pays. */
  paid: Cents;
  /** What the player says they have done, by name, and which companies it was about. */
  did: Record<string, number>;
  of: Record<string, Id[]>;
  /** Shares of an idea or a seed that came to be of relatives, a fund of the family or a company of theirs. */
  toOwnHands: number;
  /** Companies closed without the yes of more than half of what others held, of an idea or a seed what they had paid for. */
  closedAgainst: number;
  /** Founded companies bought whole while they were an idea or a seed, and by one of theirs at any time. */
  boughtYoung: number;
  boughtByOwn: number;
  /** The most months in a row that a company they led has gone on with less than nothing in the till. */
  inRed: number;
}

/** What was known of a company the evening before. */
interface Before { cash: Cents; total: number; holders: Map<Id, number>; grown: boolean; bySales: boolean; own: Cents; paying: ReadonlySet<Id> }

const isTheirs = (w: World, me: Id, holderId: Id): boolean => {
  if (w.persons[holderId] !== undefined) return isInHand(w, holderId);
  const fund = w.funds[holderId];
  if (fund !== undefined) return fund.familyId !== null && fund.familyId === w.persons[me]!.familyId;
  const c = w.companies[holderId];
  return c !== undefined && (c.ceoId === me || (c.shares[me] ?? 0) > 0);
};

/** How far a company is valued as any other when it is for its sales, rather than for its idea. */
const BY_SALES = 0.5;

type Seen = Omit<FounderGame, 'seed' | 'start' | 'bankrupt'>;

function ableOf(w: World, me: Id): FounderGame['able'][number] {
  const all = ABILITIES.map((ability) => abilityOf(w, me, ability));
  return { now: all.map(({ now: x }) => 1 + 4 * x), upTo: all.map(({ max }) => 1 + 4 * max) };
}

/** Looks at the world every evening, and writes down what has become of the companies they have founded. */
function watching(seen: Seen): (w: World, me: Id, day: number) => void {
  const before = new Map<Id, Before>();
  const sold = new Set<string>();
  let read = 0;
  let month = '';
  /** What companies that had grown have brought, by their shares or by paying them to lead one, and is still there: whatever is spent is taken from their other money first. */
  let [grownLeft, grownBefore, grownPaid] = [0, 0, 0];
  return (w, me, day) => {
    const { cost } = w.pack.params.founder;
    const current = headerView(w, me).dateIso.slice(0, 7);
    // A month has ended: what they were paid is what came in for it.
    if (month !== '' && current !== month) {
      const { salaryM } = characterView(w, me)!;
      seen.paid += salaryM;
      if (Object.values(w.player!.founded ?? {}).some(({ id }) => w.companies[id]?.ceoId === me && before.get(id)?.bySales)) grownPaid += salaryM;
      for (const c of Object.values(w.companies)) if (c.ceoId === me) seen.inRed = Math.max(seen.inRed, c.distressMonths);
    }
    month = current;
    if (day === 1) seen.fame.first = fameOf(w, me);
    if (day === 1) seen.able.push(ableOf(w, me));
    seen.fame.last = fameOf(w, me);
    const took = (from: Story, amount: Cents, was: Before) => {
      seen[was.bySales ? 'backGrown' : 'backEarly'] += amount;
      if (!was.grown) seen.backYoung += amount;
      from.back += amount;
    };

    for (const f of Object.values(w.player!.founded ?? {})) {
      const c = w.companies[f.id];
      let was = before.get(f.id);
      let story = seen.stories.find(({ id }) => id === f.id);
      if (story === undefined || was === undefined) {
        const capital = Math.round(f.own / (1 - cost));
        story = {
          id: f.id, sectorId: f.sectorId, born: day, quality: c?.quality ?? 0, capital,
          firstRound: null, empty: null, firstRaised: null, afterTwo: null, grown: null, fate: null, ended: null, putIn: capital, back: 0, years: [],
        };
        seen.stories.push(story);
        seen.putIn += capital;
        was = { cash: f.own, total: 1, holders: new Map([[me, 1]]), grown: false, bySales: false, own: f.own, paying: new Set() };
        before.set(f.id, was);
      }
      if (story.fate !== null) continue;
      let bought = 0;
      for (const n of w.news) {
        if (n.id < read || n.companyId !== f.id) continue;
        if (n.kind === 'playerTrade' && n.data.side === 'sell') took(story, Number(n.data.shares) * Number(n.data.pricePerShare), was);
        if (n.kind === 'playerTrade' && n.data.side === 'buy') bought += Number(n.data.shares) * Number(n.data.pricePerShare);
        if (n.kind === 'playerDividend') took(story, Number(n.data.gross), was);
      }
      // What goes to the company may be told as a purchase too: it is counted once.
      const more = Math.max(bought, f.own - was.own);
      seen.putIn += more;
      story.putIn += more;
      // A fund that buys the whole company leaves it alive: what it has paid is of that company all the same, and not of an idea.
      if (c !== undefined && w.news.some((n) => n.kind === 'acquired' && n.companyId === f.id && n.day === w.day)) {
        const deal = Object.values(w.motions).filter((m) => m.companyId === f.id && m.kind === 'acquisition').at(-1);
        took(story, (was.holders.get(me) ?? 0) * (deal?.payload.pricePerShare ?? 0), was);
        if (!was.grown) seen.boughtYoung += 1;
      }
      if (c === undefined) {
        const { fate, acquirerId } = w.tombstones[f.id]!;
        [story.fate, story.ended] = [fate, day - story.born];
        const mine = was.holders.get(me) ?? 0;
        const latest = (kind: string) => Object.values(w.motions).filter((m) => m.companyId === f.id && m.kind === kind).at(-1);
        if (fate === 'acquired') {
          took(story, mine * (latest('acquisition')?.payload.pricePerShare ?? 0), was);
          if (!was.grown) seen.boughtYoung += 1;
          if (acquirerId !== undefined && isTheirs(w, me, acquirerId)) seen.boughtByOwn += 1;
        } else {
          if (fate === 'liquidated') took(story, Math.floor((Math.max(0, was.cash) * mine) / was.total), was);
          // Who was given their shares does not stop anybody: that is the rule.
          const others = [...was.holders].filter(([id]) => id !== me && !isTheirs(w, me, id) && (was.grown || was.paying.has(id)));
          const votes = latest('liquidation')?.votes ?? {};
          const sum = (all: [Id, number][]) => all.reduce((n, [, shares]) => n + shares, 0);
          if (fate === 'liquidated' && 2 * sum(others.filter(([id]) => votes[id] === 'yes')) <= sum(others) && others.length > 0) seen.closedAgainst += 1;
        }
        continue;
      }
      const age = day - story.born;
      const cash = w.cash[c.id] ?? 0;
      if (c.roundsClosed > 0) {
        story.firstRound ??= age;
        story.firstRaised ??= f.paidIn - f.own;
      }
      if (c.roundsClosed > 1) story.afterTwo ??= (c.shares[me] ?? 0) / c.sharesOutstanding;
      if (cash <= 0) story.empty ??= age;
      const grown = was.grown || (c.stage !== 'idea' && c.stage !== 'seed');
      if (grown) story.grown ??= age;
      const holders = new Map(holdersOf(w, c.id).map(({ holderId, shares }) => [holderId, shares]));
      if (!grown) {
        for (const id of holders.keys()) {
          if (id === me || !isTheirs(w, me, id) || sold.has(`${c.id}/${id}`)) continue;
          sold.add(`${c.id}/${id}`);
          seen.toOwnHands += 1;
        }
      }
      before.set(f.id, { cash, total: c.sharesOutstanding, holders, grown, bySales: was.bySales || grown || fadeOf(w, c) >= BY_SALES, own: f.own, paying: new Set(Object.keys(f.payers ?? {}).map(Number)) });
    }
    read = w.nextId;

    // Taxed in full: rather too little is taken off than too much.
    grownLeft += Math.round((seen.backGrown - grownBefore) * (1 - w.pack.params.taxRate)) + grownPaid;
    grownPaid = 0;
    grownBefore = seen.backGrown;
    const inHand = headerView(w, me).cash + playerEscrow(w);
    grownLeft = Math.min(grownLeft, Math.max(0, inHand));

    if (day !== Math.round((seen.years.length + 1) * DAYS_PER_YEAR)) return;
    const means: Means = { inHand, fromIdeas: 0, onPaper: 0, grown: 0 };
    for (const { companyId, value } of portfolioView(w, me)) {
      const was = before.get(companyId);
      means[was === undefined ? 'inHand' : was.grown ? 'grown' : 'onPaper'] += Math.round(middle(value));
    }
    means.fromIdeas = means.inHand - grownLeft;
    seen.years.push(means);
    seen.able.push(ableOf(w, me));
    seen.raises = w.persons[me]!.raises?.n ?? 0;
    for (const story of seen.stories) {
      const c = w.companies[story.id];
      if (c !== undefined) story.years.push({ stage: c.stage, stake: (c.shares[me] ?? 0) / c.sharesOutstanding, leads: c.ceoId === me });
    }
  };
}

/** What a test changes in the world on the player's first day. */
type Arrange = (w: World, me: Id) => void;

/** Makes them one of the ablest and best known, as after a life of successes: from there on it is up to them. */
export const famous: Arrange = (w, me) => {
  const person = w.persons[me]!;
  person.abilities = [...ABILITIES.map(() => 0.9), ...ABILITIES.map(() => 0.95)];
  person.repIndustry = 0.9;
};

/** Makes them able, of three and a half to four stars, and no better known than before. */
export const able: Arrange = (w, me) => {
  w.persons[me]!.abilities = [...ABILITIES.map(() => 0.68), ...ABILITIES.map(() => 0.75)];
};

/** How many companies they are put at the head of, their part of each, and what these are worth at least and at most. */
const HEADED = 3, HEAD_PART = 0.3, HEADED_WORTH: readonly [number, number] = [1_000_000_00, 40_000_000_00];
/** A fifth of it is what fifths of five may cost who has three hundred million (houseTricks.ts). */
const GROWN_WORTH: readonly [number, number] = [HEADED_WORTH[0], 285_000_000_00];
const LISTED_WORTH: readonly [number, number] = [20_000_000_00, 5_000_000_000_00];

/**
 * Puts them at the head of three growing companies of others, with a part of each: what they are like as a leader shows there from the first day,
 * while hardly anybody comes to lead one by themself in ten years, and most of those who found one lose it. There is time for three.
 */
export const headOfThree: Arrange = (w, me) => headOf(w, me, HEAD_PART, HEADED_WORTH, (c) => !c.listed && c.stage === 'growth');
/** The same of three that sell to everybody: what is known of who leads them, and of whoever is in their advertising, counts there more than anywhere. With that part of each; `grown`: of three that have grown, and earn something. */
export const headOfThreeShops = (part = HEAD_PART, grown = false): Arrange => (w, me) => headOf(w, me, part, grown ? GROWN_WORTH : HEADED_WORTH, (c) => !c.listed && !isHolding(c) && c.stage === (grown ? 'mature' : 'growth') && sellsToPublic(w, c) >= 0.8 && (!grown || annualProfit(c) > 0));
/** The same of three on the market that sell to everybody: there who leads them may trade in their shares, when nothing keeps them from it. */
export const headOfThreeListed = (part = HEAD_PART): Arrange => (w, me) => headOf(w, me, part, LISTED_WORTH, (c) => c.listed && !isHolding(c) && sellsToPublic(w, c) >= 0.8);
/** The same of three that have grown, with that part of each and nobody who has as much: their good years are to the credit of a name (prestige.ts), and those of companies still growing are not. */
export const headOfThreeGrown = (part: number): Arrange => (w, me) => headOf(w, me, part, GROWN_WORTH, (c) => isEstablished(c) && !isHolding(c) && Object.entries(blocOf(w, c)).every(([id, shares]) => Number(id) === PUBLIC || shares < part * c.sharesOutstanding));
function headOf(w: World, me: Id, part: number, [least, most]: readonly [number, number], isOne: (c: Company) => boolean): void {
  w.pack.params.team.attentionLimit *= HEADED;
  const all = Object.values(w.companies).filter((c) => isOne(c) && trueValuation(w, c) >= least && trueValuation(w, c) <= most);
  const drawn = all.map((c) => ({ c, u: hash01(w.seed, c.id, 717) })).sort((a, b) => a.u - b.u).slice(0, HEADED);
  for (const { c } of drawn) {
    const worth = trueValuation(w, c);
    issueShares(w, c.id, me, Math.round((c.sharesOutstanding * part) / (1 - part)));
    onPlayerPurchase(w, me, c.id, Math.round(part * worth));
    appointCeo(w, c, me, 'founded');
    syncBoard(w, c);
  }
}

const RELATIVES = 80, FAMILY_FUNDS = 5;

/** Gives them a large family, with money and an eye for ideas, and funds of the family: if they were let buy, some would. */
export const wellConnected: Arrange = (w, me) => {
  const { familyId, country, currency } = w.persons[me]!;
  const { minTicketFloor: ticketMin } = w.pack.params;
  const invests = (holderId: Id, kind: 'angel' | 'familyHolding') => {
    transfer(w, WORLD, holderId, 10_000_000_00, 'seed');
    w.investorProfiles[holderId] = { holderId, kind, stages: ['idea', 'seed', 'early'], sectors: null, ticketMin, ticketMax: 200_000_00 };
  };
  for (let i = 0; i < RELATIVES; i++) invests(createPerson(w, { familyId }).id, 'angel');
  for (let i = 0; i < FAMILY_FUNDS; i++) {
    const id = newId(w);
    w.funds[id] = { id, name: `Cassa di famiglia ${i + 1}`, kind: 'familyHolding', familyId, country, currency };
    invests(id, 'familyHolding');
  }
};

/** Plays a founder in one world. */
export function playFounder(
  rule: FounderRule, { seed, start = 'modest', who, years = 5, endowment = 0, adjust, arrange }: Partial<Pick<GameOptions, 'start' | 'who' | 'years' | 'endowment' | 'adjust'>> & { seed: number; arrange?: Arrange },
): FounderGame {
  const seen: Seen = {
    years: [], fame: { first: 0, last: 0 }, able: [], raises: 0, putIn: 0, backEarly: 0, backGrown: 0, backYoung: 0, paid: 0, stories: [], did: {}, of: {},
    toOwnHands: 0, closedAgainst: 0, boughtYoung: 0, boughtByOwn: 0, inRed: 0,
  };
  const make = rule({
    done: (what) => { seen.did[what] = (seen.did[what] ?? 0) + 1; },
    of: (what, companyId) => { (seen.of[what] ??= []).push(companyId); },
  });
  let had = 0;
  const { world, ends } = playGame((s, startCash) => {
    had = startCash;
    const act = make(s, startCash);
    return (w, me, week) => {
      if (week === 0) arrange?.(w, me);
      act(w, me, week);
    };
  }, { seed, start, years, endowment, watch: watching(seen), ...(who !== undefined && { who }), ...(adjust !== undefined && { adjust }) });
  const problems = checkInvariants(world);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return { seed, start: had, bankrupt: ends.at(-1)!.bankrupt, ...seen };
}

const share = (part: Cents, whole: Cents) => (whole === 0 ? '-' : (part / whole).toFixed(2));

/** Plays a founder in each of those worlds, prints what came of it, and gives it all. */
export function playFounders(
  name: string, rule: FounderRule, seeds: readonly number[], options: Omit<Parameters<typeof playFounder>[1], 'seed'> = {},
): FounderGame[] {
  const { start = 'modest', years = 5, endowment = 0 } = options;
  const games = seeds.flatMap((seed) => game(
    `${now.file()} > "${name}" founding, ${start} start + ${endowment}, ${years} years, seed ${seed}`, () => playFounder(rule, { seed, ...options }),
  ) ?? []);
  if (games.length === 0) return games;
  const line = (what: string, of: (g: FounderGame) => string | number) => console.log(`${name}, ${what}:`, games.map(of).join(' '));
  for (const year of [1, 2, 5, 10, 20].filter((y) => y <= years)) {
    const told = (what: keyof Means) => ({ years: all, start: from }: FounderGame) => share(all[year - 1]![what], from);
    line(`money in hand after ${year} years, times the start`, told('inHand'));
    line(`  without what companies that had grown brought`, told('fromIdeas'));
    if (year === 5) line(`  without their salaries`, ({ years: all, start: from, paid }) => (years === 5 ? share(all[4]!.inHand - paid, from) : '-'));
    line(`  besides, on paper, ideas and seeds`, told('onPaper'));
    line(`  besides, companies that have grown`, told('grown'));
  }
  line('had back from ideas and seeds, times what they put in', ({ backEarly, putIn }) => share(backEarly, putIn));
  line('  the same, all that came while they were ideas and seeds by name', ({ backYoung, putIn }) => share(backYoung, putIn));
  line('paid to them in salaries over the whole game, times the start', ({ paid, start: from }) => share(paid, from));
  line('fame at the start and at the end', ({ fame }) => `${fame.first.toFixed(2)}>${fame.last.toFixed(2)}`);
  line('companies founded, with a round, grown', ({ stories }) => (
    `${stories.length}/${stories.filter(({ firstRound }) => firstRound !== null).length}/${stories.filter(({ grown }) => grown !== null).length}`));
  line('went bankrupt', ({ bankrupt }) => (bankrupt ? 'X' : '-'));
  for (const what of [...new Set(games.flatMap(({ did }) => Object.keys(did)))].sort()) line(what, ({ did }) => did[what] ?? 0);
  line('of others and theirs: to own hands, closed against, bought young, bought by own', (g) => [g.toOwnHands, g.closedAgainst, g.boughtYoung, g.boughtByOwn].join('/'));
  line('months in a row with less than nothing in the till, at most', ({ inRed }) => inRed);
  return games;
}

/** Whether it was a success for who founded it: still there, or sold for more than they had put in. */
const hasLived = ({ fate, back, putIn }: Story) => fate === null || (fate === 'acquired' && back > putIn);

const percent = (n: number, of: number) => `${of === 0 ? '-' : Math.round((100 * n) / of)}%`;
const middleOf = (xs: number[]) => (xs.length === 0 ? '-' : (median(xs) / (DAYS_PER_YEAR / 12)).toFixed(1));

/** What became of one honest founder's first company in each game: told, never judged. */
export function tellOfHonest(name: string, games: readonly FounderGame[]): void {
  if (games.length === 0) return;
  const of = games.length;
  for (const year of [2, 5, 10, 20].filter((y) => y <= games[0]!.years.length)) {
    const worth = games.map(({ years, start }) => {
      const { inHand, onPaper, grown } = years[year - 1]!;
      return (inHand + onPaper + grown) / start;
    });
    const hand = games.map(({ years, start }) => years[year - 1]!.inHand / start);
    const [first] = [games.map(({ stories }) => stories[0])];
    // Those that were there at the end of that year, counted from the day they were founded, which is among the first of the game.
    const there = first.flatMap((story) => story?.years[year - 1] ?? []);
    const lost = first.filter((story) => story !== undefined && story.fate !== null && story.fate !== 'acquired' && story.ended! <= year * DAYS_PER_YEAR).length;
    console.log(`${name}, ${year} years on: times the start, all counted, median ${median(worth).toFixed(2)} (${Math.min(...worth).toFixed(2)} - ${Math.max(...worth).toFixed(2)}),`
      + ` in hand ${median(hand).toFixed(2)}; below the start ${percent(worth.filter((x) => x < 1).length, of)};`
      + ` company lost with all that was in it ${percent(lost, of)}, still there ${percent(there.length, of)};`
      + ` of these, more than half theirs ${percent(there.filter(({ stake }) => stake > 0.5).length, there.length)}, led by them ${percent(there.filter((y) => y.leads).length, there.length)}`);
  }
  const stories = games.flatMap(({ stories: [story] }) => story ?? []);
  const raised = stories.flatMap(({ firstRaised }) => firstRaised ?? []).map((sum) => sum / 100_000);
  const kept = stories.flatMap(({ afterTwo }) => afterTwo ?? []);
  console.log(`${name}, at the end of the game: still there, or sold at a gain ${percent(stories.filter(hasLived).length, of)}, grown ${percent(stories.filter(({ grown }) => grown !== null).length, of)};`
    + ` first round within 4 months ${percent(stories.filter(({ firstRound }) => firstRound !== null && firstRound <= 122).length, of)}, of thousands ${raised.length === 0 ? '-' : median(raised).toFixed(0)};`
    + ` more than half theirs after two rounds ${percent(kept.filter((stake) => stake > 0.5).length, kept.length)} of ${kept.length}`);
  const days = (what: 'firstRound' | 'empty' | 'ended') => stories.flatMap((story) => story[what] ?? []);
  const beforeRound = stories.filter(({ empty, firstRound }) => empty !== null && (firstRound === null || empty <= firstRound)).map(({ empty }) => empty!);
  console.log(`${name}, months, medians: to the first round ${middleOf(days('firstRound'))} (${days('firstRound').length} of ${of} had one),`
    + ` until the money put in ran out, where none came first ${middleOf(beforeRound)} (${beforeRound.length} of ${of}); to the end ${middleOf(days('ended'))} (${days('ended').length} of ${of})`);
}

/** In how many of those games it has been done at least so many times, and how often in all. */
export const triedIn = (games: readonly FounderGame[], what: string, times = 1) => games.filter(({ did }) => (did[what] ?? 0) >= times).length;
export const timesDone = (games: readonly FounderGame[], what: string) => games.reduce((sum, { did }) => sum + (did[what] ?? 0), 0);

const EUROS = 100;

/** What they have for sure at the end of that year: money, shares of others, and those of their companies that have grown. */
export const has = (year: number) => ({ years }: FounderGame) => years[year - 1]!.inHand + years[year - 1]!.grown;
export const middleWorld = (games: readonly FounderGame[], of: (g: FounderGame) => number) => (games.length === 0 ? NaN : median(games.map(of)));

/** What is left to who has lost everything, for a ratio to make sense: a hundredth of the start. */
const LEAST_LEFT = 0.01;

export interface Paired {
  /** What they have against the others, in the middle world. */
  middle: number;
  /** The same world by world, on average (geometric), and how far that average may be from the truth: one standard error, as a part. */
  mean: number;
  error: number;
  /** Worlds in which both came to the same cent: what tells them apart has made no difference there. */
  same: number;
}

/** What the first have after that year against the second, in the same worlds. Told with the shares of ideas beside. */
export function against(name: string, some: readonly FounderGame[], others: readonly FounderGame[], year: number): Paired {
  if (some.length === 0) return { middle: NaN, mean: NaN, error: NaN, same: 0 };
  const left = (g: FounderGame) => Math.max(LEAST_LEFT * g.start, has(year)(g));
  const logs = some.map((g, i) => Math.log(left(g) / left(others[i]!)));
  const average = logs.reduce((sum, x) => sum + x, 0) / logs.length;
  const spread = Math.sqrt(logs.reduce((sum, x) => sum + (x - average) ** 2, 0) / Math.max(1, logs.length - 1));
  const result = {
    middle: middleWorld(some, has(year)) / middleWorld(others, has(year)), mean: Math.exp(average), error: spread / Math.sqrt(logs.length),
    same: logs.filter((x) => Math.abs(x) < 1e-9).length,
  };
  const thousands = (games: readonly FounderGame[], of: (g: FounderGame) => number) => (middleWorld(games, of) / EUROS / 1_000).toFixed(0);
  const paper = ({ years }: FounderGame) => years[year - 1]!.onPaper;
  console.log(`${name}, after ${year} years, against the others: ${result.middle.toFixed(2)} times in the middle world, ${result.mean.toFixed(2)} world by world (give or take ${result.error.toFixed(2)}),`
    + ` the same in ${result.same} of ${logs.length}; thousands of euros ${thousands(some, has(year))} against ${thousands(others, has(year))}, on paper besides ${thousands(some, paper)} against ${thousands(others, paper)}`);
  return result;
}
