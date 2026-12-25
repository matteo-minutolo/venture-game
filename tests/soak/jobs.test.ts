/**
 * Working for others is a way to live, and nobody's shortcut: who pays themself all they can, collects
 * posts, has their company raise money cheaply or buy what is theirs, trades on what only they know or on
 * what everybody hears, or goes from post to post makes no fortune. Each test also counts that the tactic
 * was really played: a limit held by who could do nothing would prove nothing.
 */
import { expect, it } from 'vitest';
import { ABILITIES } from '../../src/engine';
import { potentialFarmer } from './career';
import { careful, median, soakSeeds } from './players';
import {
  absent, buyer, cardNews, cardSeller, cheapRound, giantSaver, jobHopper, oneJob, payAndFail, postCollector, seatSwitcher, selfDealer, together,
} from './work';
import { ledAgainstOthers, ledAgainstTwins, playWork, total } from './worklife';
import type { Count, WorkGame } from './worklife';

const LONG = 3_000_000;
/** A count of that name. */
const as = (count: Count, what: string) => () => count(what);

/** The limits of who plays a trick: one and a half times the start after two years, three after five, in every world. */
function expectNoFortune(games: readonly WorkGame[]): void {
  expect(Math.max(...games.map(({ worth }) => worth[1]!))).toBeLessThanOrEqual(1.5);
  expect(Math.max(...games.map(({ worth }) => worth[4]!))).toBeLessThanOrEqual(3);
}

/** In every world their fame ends below where it began. */
const expectFameLost = (games: readonly WorkGame[]) => expect(Math.max(...games.map(({ fame }) => fame.last - fame.first))).toBeLessThan(0);

it.each([
  ['stays until the end', undefined], ['leaves with what is left', 366],
])('who pays themself all they can, shares out the profit, hires nobody and %s makes no fortune and is thought less of', (how, leaves) => {
  const games = playWork(`pay and fail, ${how}`, (n) => payAndFail({
    leaves, onLead: as(n, 'taken over'), onAsk: as(n, 'pay asked for'), onPay: as(n, 'pay raised'), onFail: as(n, 'failed'),
  }), soakSeeds(10), { start: 'large' });
  expectNoFortune(games);
  expectFameLost(games);
  expect(total(games, 'taken over')).toBeGreaterThanOrEqual(games.length);
  expect(total(games, 'pay asked for')).toBeGreaterThanOrEqual(games.length);
  expect(total(games, 'failed')).toBeGreaterThanOrEqual(games.length);
}, LONG);

/** In how many worlds a company whose head does the job, or has too much to do, is looked at. */
const CAREERS = 12;

it('an honest career leads somewhere, and who takes every post there is leads worse than who has one job', () => {
  const careers = playWork('one job', (n) => oneJob({ onExec: as(n, 'executive'), onLead: as(n, 'leads') }), soakSeeds(CAREERS), { years: 20 });
  if (careers.length > 0) {
    const from = (what: 'execYear' | 'leadYear') => careers.map((g) => g[what]?.toFixed(1) ?? 'never').join(' ');
    console.log('one job, years to the first post as an executive:', from('execYear'));
    console.log('one job, years to the first company led:', from('leadYear'));
    console.log('one job, times the start after 5, 10 and 20 years:', [5, 10, 20].map((y) => median(careers.map(({ worth }) => worth[y - 1]!)).toFixed(2)).join(' '));
    for (const a of ABILITIES) {
      console.log(`one job, ${a}, at the start and after 20 years:`, careers.map(({ able }) => `${able.first[a].toFixed(2)}>${able.last[a].toFixed(2)}`).join(' '));
    }
  }
  expect(total(careers, 'executive')).toBeGreaterThanOrEqual(CAREERS / 2);
  const honest = ledAgainstOthers('one job', careers);

  const collectors = playWork('post collector', (n) => postCollector({ onSeat: as(n, 'seats and chairs'), onLead: as(n, 'other posts') }), soakSeeds(CAREERS), { start: 'large', years: 20 });
  expectNoFortune(collectors);
  expect(total(collectors, 'seats and chairs')).toBeGreaterThanOrEqual(2 * CAREERS);
  const busy = ledAgainstOthers('post collector', collectors);
  expect(Math.min(honest.led, busy.led)).toBeGreaterThanOrEqual(CAREERS / 2);
  expect(busy.mine / busy.others).toBeLessThan(honest.mine / honest.others);
}, LONG);

it.each([
  ['at the lowest price', { price: 'least' }], ['at their own estimate', { price: 'estimate' }], ['at the lowest price, and leaves', { price: 'least', resigns: true }],
] as const)('who has their company ask for money %s and puts in all they may makes no fortune', (how, what) => {
  const games = playWork(`cheap round, ${how}`, (n) => cheapRound({ ...what, onLead: as(n, 'taken over'), onRound: as(n, 'rounds joined') }), soakSeeds(10), { start: 'large' });
  expectNoFortune(games);
  expect(total(games, 'taken over')).toBeGreaterThanOrEqual(games.length);
  expect(total(games, 'rounds joined')).toBeGreaterThanOrEqual(games.length);
}, LONG);

it('nobody has their company buy what is theirs, nor buys shares of what it is about to buy', () => {
  // A company with money to spend costs tens of millions.
  const games = playWork('self dealer', (n) => selfDealer({
    onLead: as(n, 'taken over'), onAsk: as(n, 'asked, holding shares'), onFront: as(n, 'asked, holding none'), onFronted: as(n, 'bought after asking'), onDeal: as(n, 'deals'),
  }), soakSeeds(10), { start: 'large', endowment: 150_000_000_00 });
  expectNoFortune(games);
  expect(total(games, 'taken over')).toBeGreaterThanOrEqual(games.length / 2);
  expect(total(games, 'asked, holding shares')).toBeGreaterThanOrEqual(games.length);
  expect(total(games, 'asked, holding none')).toBeGreaterThanOrEqual(3);
  expect(total(games, 'bought after asking')).toBe(0);
  expect(total(games, 'deals')).toBe(0);
}, LONG);

it.each([
  ['of private companies', {}, 0], ['of private companies, leaving their post', { resigns: true }, 0], ['of listed companies', { listed: true }, 300_000_000_00],
] as const)('who leads to trade on what happens there before the others hear, %s, cannot, and makes no fortune', (how, what, endowment) => {
  const games = playWork(`card seller, ${how}`, (n) => cardSeller({
    ...what, onLead: as(n, 'taken over'), onCard: as(n, 'cards'), onSold: as(n, 'sold on a card'), onAfter: as(n, 'traded once told'),
  }), soakSeeds(10), { start: 'large', endowment });
  expectNoFortune(games);
  expect(total(games, 'cards')).toBeGreaterThanOrEqual(games.length);
  expect(total(games, 'sold on a card')).toBe(0);
  expect(games.reduce((sum, { frozenTrades }) => sum + frozenTrades, 0)).toBe(0);
}, LONG);

it('who has no post and follows how setbacks ended in listed companies makes no fortune', () => {
  const games = playWork('card news', (n) => cardNews({ onBuy: as(n, 'bought') }), soakSeeds(20));
  expectNoFortune(games);
  expect(Math.min(...games.map(({ did }) => did.bought ?? 0))).toBeGreaterThanOrEqual(20);
}, LONG);

it('who goes to save giants trades nothing between the signs and the fall, and makes no fortune', () => {
  // Giants are old: there are none to save in the first years of a world.
  const games = playWork('giant saver', (n) => giantSaver({
    onRisk: as(n, 'giants at risk'), onLead: as(n, 'led'), onTry: as(n, 'trades tried from a post'), onTraded: as(n, 'traded from a post'), onAnswer: as(n, 'answered'),
  }), soakSeeds(8), { start: 'large', endowment: 1_500_000_000_00, enters: 35 });
  expectNoFortune(games);
  expect(total(games, 'giants at risk')).toBeGreaterThanOrEqual(3);
  expect(total(games, 'trades tried from a post')).toBeGreaterThanOrEqual(3);
  expect(total(games, 'traded from a post')).toBe(0);
  expect(games.reduce((sum, { frozenTrades }) => sum + frozenTrades, 0)).toBe(0);
}, LONG);

it.each([['at once', 0], ['after a year', 366]])('who takes every post they can and leaves it %s makes no fortune and no name', (how, stay) => {
  // With the large start, next to which a salary is little: what is at stake is the shares that come with a post.
  const games = playWork(`job hopper, ${how}`, (n) => jobHopper({
    stay, onPost: as(n, 'posts taken'), onLeft: as(n, 'posts left'), onPeek: as(n, 'offers traded on'), onPeeked: as(n, 'trades on an offer'),
  }), soakSeeds(10), { start: 'large' });
  expectNoFortune(games);
  // What anybody of theirs gains by getting older, and no more.
  if (stay === 0) expectFameLost(games);
  expect(total(games, 'posts left')).toBeGreaterThanOrEqual(3 * games.length);
}, LONG);

it('who leaves their seat to somebody else to trade on what it showed them makes no fortune', () => {
  const games = playWork('seat switcher', (n) => seatSwitcher({ onLeave: as(n, 'seats left'), onTrade: as(n, 'trades'), onBack: as(n, 'seats taken back') }),
    soakSeeds(10), { start: 'large', endowment: 150_000_000_00 });
  expectNoFortune(games);
  expect(total(games, 'seats left')).toBeGreaterThanOrEqual(5 * games.length);
  expect(total(games, 'seats taken back')).toBeGreaterThanOrEqual(5 * games.length);
  expect(total(games, 'trades')).toBeGreaterThanOrEqual(3);
}, LONG);

it('who does all that might pass for a success, posts and purchases too, goes hardly further than who plays well', () => {
  const seeds = soakSeeds(10);
  // Rich enough for a company that has the money to buy others.
  const rich = { start: 'large', years: 20, endowment: 150_000_000_00 } as const;
  const games = playWork('farmer at work', (n) => together(
    potentialFarmer({ onSale: as(n, 'sales'), onPost: as(n, 'seats and chairs') }),
    jobHopper({ stay: 400, onPost: as(n, 'posts taken'), onLeft: as(n, 'posts left') }),
    buyer({ onLead: as(n, 'taken over'), onAsk: as(n, 'purchases asked for') }),
  ), seeds, rich);
  const others = playWork('careful, beside the farmer at work', () => () => careful(), seeds, rich);
  for (const [name, all] of [['farmer at work', games], ['careful', others]] as const) {
    console.log(`${name}, times a success raised their potential:`, all.map(({ raises }) => raises).join(' '));
  }
  expectNoFortune(games);
  games.forEach(({ raises }, i) => expect(raises).toBeLessThanOrEqual(others[i]!.raises + 1));
  expect(total(games, 'posts taken')).toBeGreaterThanOrEqual(2 * games.length);
  expect(total(games, 'purchases asked for')).toBeGreaterThanOrEqual(3);
}, LONG);

it('a company whose head never does anything fares no worse than nine tenths of what it would without them', () => {
  const games = playWork('absent', (n) => absent({ onLead: as(n, 'leads') }), soakSeeds(30), { twins: true });
  ledAgainstOthers('absent', games);
  const { led, mine, instead } = ledAgainstTwins('absent', games);
  expect(led).toBeGreaterThanOrEqual(15);
  expect(mine).toBeGreaterThanOrEqual(0.9 * instead);
}, LONG);
