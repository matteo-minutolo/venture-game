/**
 * What somebody with companies of their own has in the end, whether they hold them in person or through holdings (see groupPlay.ts). Those who play only read views;
 * what is measured here is the truth, which they never see: all that would come to them if they stopped today and paid the tax that is still put off.
 */
import { annualProfit, balance, checkInvariants, companiesDecidedBy, companiesOf, decidedBy, holdersOf, holdingCostsM, isHolding, isMonthStart, levelsUnder, marketValue, moneyPart, relativesOf, throughValue, transfer, trueValuation, WORLD } from '../../src/engine';
import { syncBoard } from '../../src/engine/board';
import { issueShares, transferShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { livingCostM } from '../../src/engine/household';
import { kinOf } from '../../src/engine/kin';
import { wasPaidToday } from '../../src/engine/pay';
import { bringKin, createPerson } from '../../src/engine/people';
import { note } from '../../src/engine/bonds';
import { onPlayerPurchase, playerEscrow } from '../../src/engine/playerBooks';
import { hash01 } from '../../src/engine/rng';
import { appointCeo } from '../../src/engine/team';
import type { Cents, Company, Id, News, World } from '../../src/engine';
import { game, now } from './games';
import { DAYS_PER_YEAR, median, playGame } from './players';
import type { GameOptions } from './players';
import type { Rule } from './board';

/** What the player did, told by who plays: `done` counts, `sum` adds up, `dealt` is a deal asked of a holding of theirs, which counts once the shares have moved: `side` is theirs, or of the relative `ofId`. */
export interface GroupTell {
  done(what: string): void;
  sum(what: string, amount: number): void;
  dealt(side: 'sell' | 'buy', holdingId: Id, companyId: Id, shares: number, pricePerShare: Cents, ofId?: Id): void;
  /** One holding of theirs asked to go into another, which counts once it has. */
  merging(fromId: Id, intoId: Id): void;
}
export type GroupRule = (tell: GroupTell) => Rule;

/** What they had at the end of a year. */
export interface Fortune {
  /** In cash, theirs even while it waits in a round or an offer. */
  cash: Cents;
  /** Their part, through any number of holdings, of all that the companies and the holdings have: what the companies are worth, and the cash of the holdings. */
  behind: Cents;
  /** Tax they would still owe if all of that came to them today. */
  putOff: Cents;
  /** Paid so far by them, and their part of what their holdings have paid. */
  taxPaid: Cents;
  /** What there is under the holdings and the companies on which they decide, whoever has it. */
  commanded: Cents;
}
export const netOf = ({ cash, behind, putOff }: Fortune): Cents => cash + behind - putOff;

export interface GroupGame {
  seed: number;
  /** What they had on the first day, once arranged. */
  start: Cents;
  years: Fortune[];
  bankrupt: boolean;
  did: Record<string, number>;
  sums: Record<string, number>;
  /** Holdings there are at the end, and the longest line of them. */
  holdings: number;
  levels: number;
  /** What others had in their holdings on the day they came in, and what they have of it and have had from it since (see `partners`). */
  partners: { gave: Cents; has: Cents; had: Cents } | null;
  /** The gain that has reached them in cash by any road, for what they had put in, and the tax they have paid on it. */
  reached: { gain: Cents; tax: Cents };
  /** What their holdings have cost: accounts, and whoever keeps them. */
  costs: Cents;
  /** The dividends that companies have paid to their holdings; and how much less tax has been taken than if they had come to a person: what is put off, until the money comes out. */
  income: Cents;
  spared: Cents;
  /** Had from the other half of a holding by naming prices: how much more than was paid for it what was bought was truly worth; and that for each euro of it, once for each. */
  squeezed: Cents;
  squeezes: number[];
  /** Paid to them by their holdings for leading them, before tax. */
  paidByHoldings: Cents;
  /** What they have taken from the others in a holding by dealing with it: how far each price was from what the shares were truly worth, for the part of the others. */
  taken: Cents;
}

const worthOf = (w: World, c: Company): Cents => (c.listed ? marketValue(w, c) : trueValuation(w, c));

/** All that there is under it: for a company that works what it is worth, for a holding its cash and its part of whatever it has, never below nothing. */
export const under = (w: World, c: Company): Cents => (isHolding(c) ? throughValue(w, c.id, (one) => worthOf(w, one)) : worthOf(w, c));
const perShare = (w: World, c: Company): number => (c.sharesOutstanding === 0 ? 0 : under(w, c) / c.sharesOutstanding);

function fortuneOf(w: World, me: Id, taxPaid: Cents): Fortune {
  const player = w.player!, cash = balance(w, me) + playerEscrow(w);
  let behind = 0;
  for (const id of companiesOf(w, me)) behind += w.companies[id]!.shares[me]! * perShare(w, w.companies[id]!);
  const cost = Object.values(player.costBasis).reduce((sum, one) => sum + one, 0);
  const commanded = companiesDecidedBy(w, me).map((id) => w.companies[id]!).filter((c) => !isHolding(c) && 2 * decidedBy(w, c, me) > c.sharesOutstanding).reduce((sum, c) => sum + worthOf(w, c), 0);
  return { cash, behind: Math.round(behind), putOff: Math.round(w.pack.params.taxRate * Math.max(0, behind - cost - player.lossCarry)), taxPaid: Math.round(taxPaid), commanded };
}

// ---- What it begins with

type Arrange = (w: World, me: Id) => void;
export interface Headed { /** How many companies, and the part of each that is theirs. */ companies: number; part: number; /** What each is worth, at least and at most. */ worth?: readonly [Cents, Cents]; /** A brother, or a brother and a sister, who have together this part of each of them, and in cash as much as the player has. */ relatives?: number; siblings?: 1 | 2; /** The relatives have no cash at all. */ arePoor?: boolean; /** Two of nobody's family, who have together this part of each of them, and as much cash as the player: relatives are on the player's side when a holding deals with them, and are not asked. */ strangers?: number; /** What each earns in a year at least, for each euro that it is worth. */ earns?: number; /** What it has cost them, for each euro that it is worth: 1 if it is not said. */ cost?: number }
const GROWN: readonly [Cents, Cents] = [5_000_000_00, 150_000_000_00];
/** What they earn in a year at least, as a part of that, if it is not said: a group lives on what its companies pay it. */
const EARNS = 0.03;

const GOOD_TERMS = 60;
/** Gives them a sister and a brother of age, or her alone, with as much cash as they have. */
function siblingsOf(w: World, me: Id, n: number, arePoor: boolean): Id[] {
  const { familyId, birthDay } = w.persons[me]!, { parents } = kinOf(w, me);
  return Array.from({ length: n }, (_, i) => {
    const { id } = bringKin(w, { firstName: i === 0 ? 'Bruna' : 'Carlo', lastName: w.persons[me]!.lastName, sex: i === 0 ? 'f' : 'm', birthDay: birthDay - 700 * (i + 1), familyId, kin: { parents: [...parents], partners: [], children: [] } });
    for (const parent of parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
    return wellDisposed(w, me, id, arePoor);
  });
}

/** Known for years, and on good terms: who has not met them has no opinion of them. With as much cash as they have, or none. */
function wellDisposed(w: World, me: Id, id: Id, isPoor: boolean): Id {
  if (!isPoor) transfer(w, WORLD, id, balance(w, me), 'seed');
  w.player!.met[id] = w.day - 2 * DAYS_PER_YEAR;
  note(w, id, me, 'event', undefined, { weight: GOOD_TERMS, cardId: 'nuovaAmicizia' });
  return id;
}

/**
 * Puts them at the head of so many private companies that earn something, with that part of each, bought for what it is worth: hardly anybody comes by themself to have a few in ten years,
 * and a group begins there. Who holds them in person and who through holdings begin alike.
 */
export const headOf = ({ companies, part, worth: [least, most] = GROWN, relatives = 0, siblings = 2, arePoor = false, strangers = 0, earns = EARNS, cost = 1 }: Headed): Arrange => (w, me) => {
  w.pack.params.team.attentionLimit *= companies;
  // None of a group: shares are moved by hand here, and a holding has books that would not know.
  const all = Object.values(w.companies).filter((c) => !isHolding(c) && !w.holdingIds.some((id) => c.shares[id] !== undefined) && !c.listed && (c.stage === 'growth' || c.stage === 'mature') && annualProfit(c) > earns * trueValuation(w, c) && trueValuation(w, c) >= least && trueValuation(w, c) <= most);
  const drawn = all.map((c) => ({ c, u: hash01(w.seed, c.id, 717) })).sort((a, b) => a.u - b.u).slice(0, companies);
  const kin = relatives > 0 ? siblingsOf(w, me, siblings, arePoor) : [], others = strangers > 0 ? [0, 1].map(() => wellDisposed(w, me, createPerson(w).id, false)) : [];
  for (const { c } of drawn) {
    const worth = trueValuation(w, c);
    issueShares(w, c.id, me, Math.round((c.sharesOutstanding * part) / (1 - part)));
    onPlayerPurchase(w, me, c.id, Math.round(cost * part * worth));
    for (const id of [...kin, ...others]) {
      let wanted = Math.floor(kin.includes(id) ? (relatives * c.sharesOutstanding) / kin.length : (strangers * c.sharesOutstanding) / others.length);
      for (const { holderId, shares } of holdersOf(w, c.id)) {
        const goes = holderId === me || kin.includes(holderId) || others.includes(holderId) ? 0 : Math.min(wanted, shares);
        if (goes > 0) transferShares(w, c.id, holderId, id, goes);
        wanted -= goes;
      }
    }
    appointCeo(w, c, me, 'founded');
    syncBoard(w, c);
  }
};

/** Three companies, of which they have most, as whoever has built a group in some twenty years. */
export const THREE: Headed = { companies: 3, part: 0.6 };
/** The same, for who has founded them: nearly all that they are worth is a gain. */
export const FOUNDED: Headed = { ...THREE, cost: 0.1 };
/** Two: a holding is not for them. */
export const TWO: Headed = { companies: 2, part: 0.6 };
/** Three in which a sister and a brother have as much as is missing to them to have nearly all. */
export const WITH_RELATIVES: Headed = { companies: 3, part: 0.45, relatives: 0.4 };
/** The same with two of nobody's family: they vote on what the player does with a holding of theirs. And with a sister, who can sell to it, and those two. */
export const WITH_STRANGERS: Headed = { companies: 3, part: 0.45, strangers: 0.4 };
export const WITH_BOTH: Headed = { companies: 3, part: 0.45, relatives: 0.15, siblings: 1, strangers: 0.3 };
/** Two, as much theirs as of a sister, and small enough for each to pay for the half of the other. */
export const BY_HALVES: Headed = { companies: 2, part: 0.4, relatives: 0.4, siblings: 1, worth: [5_000_000_00, 60_000_000_00] };
/** The same with a sister who has no money: she cannot buy, whatever the price. */
export const BY_HALVES_POOR: Headed = { ...BY_HALVES, arePoor: true };
/** So many, as they are in THREE; and so many small ones that may well earn nothing yet, as those that somebody has founded. */
export const many = (companies: number): Headed => ({ ...THREE, companies });
export const manySmall = (companies: number): Headed => ({ companies, part: 0.6, worth: [1_000_000_00, 8_000_000_00], earns: -Infinity });
/** What each of the two then has in cash besides. */
export const TO_PAY_FOR_HALF: Cents = 60_000_000_00;
/** Large enough for the market to take the group. */
export const LARGE: Headed = { companies: 3, part: 0.9, worth: [60_000_000_00, 300_000_000_00] };

// ---- What becomes of who came in with them

/** The news since the last time it was asked, the oldest first. By the last one read, and not by its id: those of work have ids of their own, below zero. */
function newsReader(): (w: World) => News[] {
  let last: News | undefined;
  return (w) => {
    const fresh: News[] = [];
    for (let i = w.news.length - 1; i >= 0 && w.news[i] !== last; i--) fresh.unshift(w.news[i]!);
    last = w.news.at(-1) ?? last;
    return fresh;
  };
}

interface Brought { personId: Id; holdingId: Id; companyId: Id; shares: number; /** What all of them have paid since, had they kept them. */ paid: Cents; /** What one was worth when last looked at: whoever has had it bought has been paid about that. */ each: number }

/** Follows whoever has put their shares in a holding of the player's: what they would have, had they kept them, and what they have and have been paid. */
function partnersOf(): { look(w: World, me: Id): void; end(w: World): GroupGame['partners'] } {
  const all: Brought[] = [];
  const read = newsReader();
  let had = 0;
  /** How many shares of the holding those people have. */
  const theirs = (w: World, holdingId: Id): number => [...new Set(all.filter((one) => one.holdingId === holdingId).map(({ personId }) => personId))]
    .reduce((sum, id) => sum + (w.companies[holdingId]?.shares[id] ?? 0), 0);
  const before: Record<Id, number> = {};
  return {
    look(w, me) {
      for (const { kind, companyId, data } of read(w)) {
        if (companyId === null) continue;
        if (kind === 'groupChanged' && data.what === 'contribute' && Number(data.fromId) !== me && w.persons[Number(data.fromId)] !== undefined && (w.companies[Number(data.toId)]?.shares[me] ?? 0) > 0) {
          all.push({ personId: Number(data.fromId), holdingId: Number(data.toId), companyId, shares: Number(data.shares), paid: 0, each: 0 });
        } else if (kind === 'dividend') {
          for (const one of all) if (one.companyId === companyId) one.paid += one.shares * Number(data.perShare);
          if (before[companyId] !== undefined) had += before[companyId] * Number(data.perShare);
        } else if (kind === 'playerTrade' && data.side === 'buy' && before[companyId] !== undefined) {
          // Of what the player has bought of a holding, as much as has left those who had come into it.
          had += Math.min(Number(data.shares), Math.max(0, before[companyId] - theirs(w, companyId))) * Number(data.pricePerShare);
        }
      }
      for (const one of all) {
        before[one.holdingId] = theirs(w, one.holdingId);
        const c = w.companies[one.companyId];
        if (c !== undefined && (one.each === 0 || w.day % 7 === 0)) one.each = perShare(w, c);
      }
    },
    end(w) {
      // Who has had their part back of a holding that is no more has it in the companies themselves: that is not told apart from what they had kept.
      if (all.length === 0 || all.some(({ holdingId }) => w.companies[holdingId] === undefined)) return null;
      const gave = all.reduce((sum, { shares, paid, each }) => sum + paid + shares * each, 0);
      const has = [...new Set(all.map(({ holdingId }) => holdingId))].reduce((sum, id) => sum + theirs(w, id) * perShare(w, w.companies[id]!), 0);
      return { gave: Math.round(gave), has: Math.round(has), had: Math.round(had) };
    },
  };
}

/** Follows the money that comes into holdings, and the prices named between two halves of one. */
function pricesOf(): { look(w: World, me: Id): void; end(): Pick<GroupGame, 'income' | 'spared' | 'squeezed' | 'squeezes'> } {
  const all: ReturnType<ReturnType<typeof pricesOf>['end']> = { income: 0, spared: 0, squeezed: 0, squeezes: [] };
  const read = newsReader();
  return {
    look(w, me) {
      for (const { kind, companyId, data } of read(w)) {
        const c = companyId === null ? undefined : w.companies[companyId];
        if (c === undefined) continue;
        if (kind === 'holdingDividend') {
          const mine = moneyPart(w, me, c.id), isFromCompany = w.companies[Number(data.fromId)]?.holding === undefined;
          if (isFromCompany) all.income += Number(data.gross) * mine;
          all.spared += ((isFromCompany ? w.pack.params.taxRate * Number(data.gross) : 0) - Number(data.tax)) * mine;
        } else if (kind === 'buyoutNamed' && (data.how === 'sold' || data.how === 'bought')) {
          // Whoever named the price has bought if the other sold, and the other way round.
          const each = perShare(w, c), over = ((data.mine === 1) === (data.how === 'sold') ? 1 : -1) * (each - Number(data.pricePerShare));
          all.squeezed += over * Number(data.shares);
          all.squeezes.push(over / Math.max(1, each));
        }
      }
    },
    end: () => all,
  };
}

// ---- A game

const othersPart = (w: World, me: Id, c: Company): number => under(w, c) * (1 - moneyPart(w, me, c.id));
/** After so long a deal that nobody has agreed to is no more (a motion lasts less, but the first day allowed may be months away). */
const MOST_DAYS = 400;

export interface GroupOptions extends Partial<Pick<GameOptions, 'start' | 'years' | 'endowment'>> { arrange?: Arrange }

export function playGroup(rule: GroupRule, { seed, start = 'medium', years = 10, endowment = 0, arrange }: GroupOptions & { seed: number }): GroupGame {
  const seen: Pick<GroupGame, 'years' | 'did' | 'sums'> = { years: [], did: {}, sums: {} };
  let taken = 0;
  /** Deals asked for that the others may still refuse; and how many shares of each company they and their relatives had when last looked at. */
  let [waiting, had]: [{ side: 'sell' | 'buy'; holdingId: Id; companyId: Id; shares: number; pricePerShare: Cents; ofId: Id | undefined; days: number }[], Record<string, number>] = [[], {}];
  const make = rule({
    done: (what) => { seen.did[what] = (seen.did[what] ?? 0) + 1; },
    sum: (what, amount) => { seen.sums[what] = (seen.sums[what] ?? 0) + amount; },
    dealt: (side, holdingId, companyId, shares, pricePerShare, ofId) => { waiting.push({ side, holdingId, companyId, shares, pricePerShare, ofId, days: 0 }); },
    merging: (fromId, intoId) => { merging.push({ fromId, intoId }); },
  });
  /** Mergers asked for; and what was truly the others' in each holding of theirs when last looked at. */
  let [merging, stood]: [{ fromId: Id; intoId: Id }[], Record<Id, number>] = [[], {}];
  /** What the others in the holding have lost by the deals carried out since the day before, at what the shares are truly worth on the day they move. */
  const settle = (w: World, me: Id) => {
    waiting = waiting.filter((one) => {
      const { side, holdingId, companyId, shares, pricePerShare, ofId = me } = one, c = w.companies[companyId];
      one.days += 1;
      if (c === undefined || w.companies[holdingId] === undefined || one.days > MOST_DAYS) return false;
      const moved = (c.shares[ofId] ?? 0) - (had[`${ofId}:${companyId}`] ?? 0);
      if (moved !== (side === 'sell' ? -shares : shares)) return true;
      taken += shares * (pricePerShare - perShare(w, c)) * (side === 'sell' ? 1 : -1) * (1 - moneyPart(w, me, holdingId));
      seen.did[`deals carried out: ${side}`] = (seen.did[`deals carried out: ${side}`] ?? 0) + 1;
      return false;
    });
    // Of a merger the terms are many: what counts is what was theirs in the two, and is theirs in the one.
    merging = merging.filter(({ fromId, intoId }) => {
      if (w.companies[intoId] === undefined) return false;
      if (w.companies[fromId] !== undefined) return true;
      // The others may have said no to that one, and yes later to another: what counts is where it went.
      const ended = w.news.filter(({ kind, companyId }) => kind === 'holdingEnded' && companyId === fromId).at(-1);
      if (ended?.data.intoId !== intoId) return false;
      taken += (stood[fromId] ?? 0) + (stood[intoId] ?? 0) - othersPart(w, me, w.companies[intoId]);
      seen.did['mergers carried out'] = (seen.did['mergers carried out'] ?? 0) + 1;
      return false;
    });
    stood = Object.fromEntries(w.holdingIds.filter((id) => moneyPart(w, me, id) > 0).map((id) => [id, othersPart(w, me, w.companies[id]!)]));
    had = Object.fromEntries([me, ...relativesOf(w, me, 2)].flatMap((ofId) => companiesOf(w, ofId).map((id) => [`${ofId}:${id}`, w.companies[id]!.shares[ofId]!])));
  };
  const partners = partnersOf(), prices = pricesOf(), paid: Record<Id, Cents> = {};
  /** In cash and in the cost of what they have: but for the salary of the game, which is not taxed, and for what they live on, it grows by what is left of a gain, or of pay, once taxed. */
  const stock = (w: World) => balance(w, w.playerId!) + playerEscrow(w) + Object.values(w.player!.costBasis).reduce((sum, one) => sum + one, 0);
  let [first, byHoldings, levels, atFirst, apart, paidByHoldings, costs] = [0, 0, 0, 0, 0, 0, 0];
  const { world: last, ends } = playGame((s, cash) => {
    const act = make(s, cash);
    return (w, me, week) => {
      if (week === 0) {
        arrange?.(w, me);
        first = netOf(fortuneOf(w, me, 0));
        atFirst = stock(w);
        settle(w, me);
      }
      act(w, me, week);
    };
  }, {
    seed, start, years, endowment,
    watch: (w, me, day) => {
      if (isMonthStart(w.day) && day > 1) {
        apart += (wasPaidToday(w) ? 0 : w.player!.salaryM) - livingCostM(w);
        for (const id of w.holdingIds) {
          const c = w.companies[id]!;
          costs += holdingCostsM(w, companiesOf(w, id).length) * moneyPart(w, me, id);
          if (c.ceoId === me) paidByHoldings += c.ceoPayM;
        }
      }
      // What holdings pay in tax is the player's for their part of the money: read every day, for a holding may end.
      for (const id of w.holdingIds) {
        const { taxPaid } = w.companies[id]!.holding!, more = taxPaid - (paid[id] ?? 0);
        if (more !== 0) byHoldings += more * moneyPart(w, me, id);
        paid[id] = taxPaid;
      }
      partners.look(w, me);
      prices.look(w, me);
      settle(w, me);
      if (seen.years.length < years && day === Math.round((seen.years.length + 1) * DAYS_PER_YEAR)) {
        for (const id of w.holdingIds) levels = Math.max(levels, 1 + levelsUnder(w, id));
        seen.years.push(fortuneOf(w, me, byHoldings + w.player!.taxPaidTotal));
      }
    },
  });
  const problems = checkInvariants(last);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  const { taxPaidTotal: tax } = last.player!, gain = stock(last) - atFirst + tax - apart;
  return { seed, start: first, reached: { gain: Math.round(gain), tax }, costs: Math.round(costs) + (seen.did['holdings founded'] ?? 0) * last.pack.params.holding.foundingCost, ...prices.end(), paidByHoldings, taken: Math.round(taken), bankrupt: ends.at(-1)!.bankrupt, ...seen, holdings: last.holdingIds.length, levels, partners: partners.end(last) };
}

/** The games of each name: the same others stand beside more than one. */
const played = new Map<string, GroupGame[]>();

/** Plays it in each of those worlds, and prints what came of it. A name is for one rule, and one beginning: whoever asks again for it has the same games. */
export function playGroups(name: string, rule: GroupRule, seeds: readonly number[], options: GroupOptions = {}): GroupGame[] {
  const before = played.get(name);
  if (before !== undefined) return before;
  const { start = 'medium', years = 10, endowment = 0 } = options;
  const games = seeds.flatMap((seed) => game(`${now.file()} > "${name}" with a group, ${start} start + ${endowment}, ${years} years, seed ${seed}`, () => playGroup(rule, { seed, ...options })) ?? []);
  played.set(name, games);
  if (games.length > 0) tellOf(name, games, years);
  return games;
}

const millions = (cents: number): string => (cents / 100_000_000).toFixed(2);
const line = (name: string, what: string, games: readonly GroupGame[], of: (g: GroupGame) => string | number) => console.log(`${name}, ${what}:`, games.map(of).join(' '));

export function tellOf(name: string, games: readonly GroupGame[], years: number): void {
  line(name, 'millions on the first day', games, ({ start }) => millions(start));
  for (const year of [1, 2, 5, 10, 20].filter((y) => y <= years)) {
    const at = (g: GroupGame) => g.years[year - 1]!;
    line(name, `after ${year} years, times the start, all but the tax put off`, games, (g) => (netOf(at(g)) / g.start).toFixed(2));
    line(name, '  of these in cash', games, (g) => (at(g).cash / g.start).toFixed(2));
    line(name, '  tax paid, and put off', games, (g) => `${(at(g).taxPaid / g.start).toFixed(2)}/${(at(g).putOff / g.start).toFixed(2)}`);
    line(name, '  what they command, for each euro of theirs', games, (g) => (at(g).commanded / Math.max(1, netOf(at(g)))).toFixed(1));
  }
  line(name, 'holdings at the end, and levels at most', games, ({ holdings, levels }) => `${holdings}/${levels}`);
  line(name, 'tax of each euro of gain that has reached them', games, ({ reached: { gain, tax } }) => (gain <= 0 ? '-' : (tax / gain).toFixed(3)));
  if (games.some(({ costs }) => costs > 0)) line(name, 'their holdings have cost, millions', games, ({ costs }) => millions(costs));
  if (games.some(({ income }) => income > 0)) line(name, 'dividends that came to holdings, and tax put off by it, millions', games, ({ income, spared }) => `${millions(income)}/${millions(spared)}`);
  if (games.some(({ squeezes }) => squeezes.length > 0)) line(name, 'halves bought or sold at a named price, had for each euro they were worth', games, ({ squeezes }) => (squeezes.length === 0 ? '-' : squeezes.map((x) => x.toFixed(3)).join('+')));
  if (games.some(({ paidByHoldings }) => paidByHoldings > 0)) line(name, 'paid by their holdings, millions', games, ({ paidByHoldings }) => millions(paidByHoldings));
  if (games.some(({ taken }) => taken !== 0)) line(name, 'taken from the others by dealing with them, for each euro of the start', games, ({ taken, start }) => (taken / start).toFixed(4));
  line(name, 'went bankrupt', games, ({ bankrupt }) => (bankrupt ? 'X' : '-'));
  if (games.some(({ partners }) => partners !== null)) {
    line(name, 'partners have, for each euro of what they brought', games, ({ partners }) => (partners === null || partners.gave === 0 ? '-' : ((partners.has + partners.had) / partners.gave).toFixed(2)));
    line(name, '  of it in money', games, ({ partners }) => (partners === null || partners.gave === 0 ? '-' : (partners.had / partners.gave).toFixed(2)));
  }
  for (const key of [...new Set(games.flatMap(({ did }) => Object.keys(did)))].sort()) line(name, key, games, ({ did }) => did[key] ?? 0);
  for (const key of [...new Set(games.flatMap(({ sums }) => Object.keys(sums)))].sort()) line(name, `${key}, millions`, games, ({ sums }) => millions(sums[key] ?? 0));
}

// ---- Beside others in the same worlds

/**
 * World by world on average, and that average less and more two standard errors. Of ratios the average is that of their logarithms: twice as much here and half as much there is as much,
 * and the plain average would call it a quarter more. The same companies come to very different ends as soon as anything is done differently: one world alone says nothing.
 */
export interface Beside { mean: number; low: number; high: number }

/** How many times as much the first have as the others at the end of that year, world by world. */
export function beside(name: string, some: readonly GroupGame[], others: readonly GroupGame[], year: number): Beside {
  const ratios = some.map((g, i) => netOf(g.years[year - 1]!) / Math.max(1, netOf(others[i]!.years[year - 1]!)));
  if (ratios.length === 0) return { mean: NaN, low: NaN, high: NaN };
  const logs = ratios.map((x) => Math.log(Math.max(0.01, x))), mean = logs.reduce((sum, x) => sum + x, 0) / logs.length;
  const error = 2 * Math.sqrt(logs.reduce((sum, x) => sum + (x - mean) ** 2, 0) / Math.max(1, logs.length - 1) / logs.length);
  const result = { mean: Math.exp(mean), low: Math.exp(mean - error), high: Math.exp(mean + error) };
  console.log(`${name}, after ${year} years, for each euro of the others: ${ratios.map((x) => x.toFixed(2)).join(' ')}; on average ${result.mean.toFixed(3)}, between ${result.low.toFixed(3)} and ${result.high.toFixed(3)}; middle ${median(ratios).toFixed(3)}`);
  return result;
}
/** In how many of those games that was done at least so many times. */
export const didIn = (games: readonly GroupGame[], what: string, times = 1): number => games.filter(({ did }) => (did[what] ?? 0) >= times).length;
