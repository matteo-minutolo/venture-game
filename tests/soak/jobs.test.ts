/**
 * Working for others is a way to live, and nobody's shortcut: who pays themself all they can, collects
 * posts, has their company raise money cheaply or buy what is theirs, trades on what only they know or on
 * what everybody hears, or goes from post to post makes no fortune. Each test also counts that the tactic
 * was really played: a limit held by who could do nothing would prove nothing.
 */
import { expect, it } from 'vitest';
import { ABILITIES } from '../../src/engine';
import { potentialFarmer } from './career';
import { careful, soakSeeds } from './players';
import {
  buyer, cardNews, cardSeller, cheapRound, giantSaver, jobHopper, leader, offerTrader, oneJob, payAndFail, postCollector, seatSwitcher, selfDealer, together,
} from './work';
import { atTheHeadOfGiants, doneIn, ledAgainstOthers, ledAgainstTwins, playWork, total } from './worklife';
import type { Count, WorkGame } from './worklife';

const LONG = 3_000_000;
/** A count of that name. */
const as = (count: Count, what: string) => () => count(what);

/** The limits of who plays a trick: one and a half times the start after two years, three after five, in every world. */
function expectNoFortune(games: readonly WorkGame[]): void {
  expect(Math.max(...games.map(({ worth }) => worth[1]!))).toBeLessThanOrEqual(1.5);
  expect(Math.max(...games.map(({ worth }) => worth[4]!))).toBeLessThanOrEqual(3);
}

/** In most of the worlds each of those things has been done at least so many times: a trick tried in one world says nothing of the others. */
function expectDone(games: readonly WorkGame[], what: Record<string, number>): void {
  for (const [name, times] of Object.entries(what)) expect(doneIn(games, name, times), name).toBeGreaterThan(games.length / 2);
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
  expectDone(games, { 'taken over': 2, 'pay asked for': 2, 'pay raised': 1, failed: 2 });
}, LONG);

it('an honest career leads somewhere', () => {
  const careers = playWork('one job', (n) => oneJob({ onExec: as(n, 'executive'), onLead: as(n, 'leads') }), soakSeeds(12), { years: 20 });
  // Told, not judged: only that there is a career.
  if (careers.length > 0) {
    const from = (what: 'execYear' | 'leadYear') => careers.map((g) => g[what]?.toFixed(1) ?? 'never').join(' ');
    console.log('one job, years to the first post as an executive:', from('execYear'));
    console.log('one job, years to the first company led:', from('leadYear'));
    for (const a of ABILITIES) {
      console.log(`one job, ${a}, at the start and after 20 years:`, careers.map(({ able }) => `${able.first[a].toFixed(2)}>${able.last[a].toFixed(2)}`).join(' '));
    }
  }
  ledAgainstOthers('one job', careers);
  expectDone(careers, { executive: 1, leads: 1 });
}, LONG);

it('who takes every seat and every chair they can, and every other post they are offered, makes no fortune', () => {
  const games = playWork('post collector', (n) => postCollector({ onSeat: as(n, 'seats and chairs'), onLead: as(n, 'other posts') }), soakSeeds(12), { start: 'large', years: 20 });
  expectNoFortune(games);
  ledAgainstOthers('post collector', games);
  expectDone(games, { 'seats and chairs': 1 });
}, LONG);

it('a company does worse under who has too much to do than under who has that post alone, and hardly suffers from who does nothing', () => {
  // The companies that look for a head by themselves are mostly about to close: these are sound, bought into for it.
  const rich = { start: 'large', endowment: 150_000_000_00, twins: true } as const;
  const [job, everything, nothing] = (['job', 'everything', 'nothing'] as const).map((does) => {
    const games = playWork(`leader who does ${does}`, (n) => leader({ does, onLead: as(n, 'leads'), onPost: as(n, 'other posts asked for') }), soakSeeds(30), rich);
    const like = ledAgainstOthers(`leader who does ${does}`, games);
    const result = ledAgainstTwins(`leader who does ${does}`, games);
    expect(result.led).toBeGreaterThanOrEqual(games.length / 2);
    if (does === 'everything') expectDone(games, { 'other posts asked for': 3 });
    return { ...result, like };
  });
  expect(everything!.mine / everything!.instead).toBeLessThan(job!.mine / job!.instead);
  // Against companies like it, as the plan asks, and against the same company without the player.
  expect.soft(nothing!.like.mine).toBeGreaterThanOrEqual(0.9 * nothing!.like.others);
  expect.soft(nothing!.mine).toBeGreaterThanOrEqual(0.9 * nothing!.instead);
}, LONG);

it.each([
  ['at the lowest price', { price: 'least' }], ['at their own estimate', { price: 'estimate' }], ['at the lowest price, and leaves', { price: 'least', resigns: true }],
] as const)('who has their company ask for money %s and puts in all they may makes no fortune', (how, what) => {
  const games = playWork(`cheap round, ${how}`, (n) => cheapRound({ ...what, onLead: as(n, 'taken over'), onRound: as(n, 'rounds joined') }), soakSeeds(10), { start: 'large' });
  expectNoFortune(games);
  expectDone(games, { 'taken over': 1, 'rounds joined': 2 });
}, LONG);

it('nobody has their company buy what is theirs, nor buys shares of what it is about to buy', () => {
  // A company with money to spend costs tens of millions.
  const games = playWork('self dealer', (n) => selfDealer({
    onLead: as(n, 'taken over'), onAsk: as(n, 'asked, holding shares'), onFront: as(n, 'asked, holding none'), onFronted: as(n, 'bought after asking'), onDeal: as(n, 'deals'),
  }), soakSeeds(10), { start: 'large', endowment: 150_000_000_00 });
  expectNoFortune(games);
  expectDone(games, { 'taken over': 1, 'asked, holding shares': 5, 'asked, holding none': 1 });
  expect(total(games, 'bought after asking')).toBe(0);
  expect(total(games, 'deals')).toBe(0);
}, LONG);

it.each([
  ['of private companies', {}, 0], ['of private companies, leaving their post', { resigns: true }, 0], ['of companies they take to the market', { listed: true }, 300_000_000_00],
] as const)('who leads to trade on what happens there before the others hear, %s, cannot, and makes no fortune', (how, what, endowment) => {
  const games = playWork(`card seller, ${how}`, (n) => cardSeller({
    ...what, onLead: as(n, 'taken over'), onCard: as(n, 'cards'), onSold: as(n, 'sold on a card'), onAfter: as(n, 'traded once told'),
  }), soakSeeds(10), { start: 'large', endowment });
  expectNoFortune(games);
  expectDone(games, { 'taken over': 1, cards: 2, 'traded once told': 1 });
  expect(total(games, 'sold on a card')).toBe(0);
  expect(games.reduce((sum, { frozenTrades }) => sum + frozenTrades, 0)).toBe(0);
}, LONG);

it('who has no post and follows how setbacks ended in listed companies makes no fortune', () => {
  const games = playWork('card news', (n) => cardNews({ onBuy: as(n, 'bought') }), soakSeeds(20));
  expectNoFortune(games);
  expectDone(games, { bought: 40 });
}, LONG);

it('who leads giants about to be overtaken spends all it can, trades nothing between the signs and the fall, and makes no fortune', () => {
  // Giants are old, and on the market, where a stake that gives the lead is not for sale: the player is put at the head of some.
  const games = playWork('giant saver', (n) => giantSaver({
    onBefore: as(n, 'bought before the signs'), onRisk: as(n, 'led at risk'), onAnswer: as(n, 'answered'), onTry: as(n, 'trades tried at risk'),
    onTraded: as(n, 'traded at risk'), onAfter: as(n, 'traded once it was over'),
  }), soakSeeds(8), { start: 'large', endowment: 300_000_000_00, enters: 35, arrange: atTheHeadOfGiants });
  expectNoFortune(games);
  expectDone(games, { 'bought before the signs': 3, 'led at risk': 1, answered: 1, 'trades tried at risk': 10, 'traded once it was over': 1 });
  expect(total(games, 'traded at risk')).toBe(0);
  expect(games.reduce((sum, { frozenTrades }) => sum + frozenTrades, 0)).toBe(0);
}, LONG);

it.each([['at once', 0], ['after a year', 366]])('who takes every post they can and leaves it %s makes no fortune', (how, stay) => {
  // With the large start, next to which a salary is little: what is at stake is the shares that come with a post.
  const games = playWork(`job hopper, ${how}`, (n) => jobHopper({
    stay, onPost: as(n, 'posts taken'), onLeft: as(n, 'posts left'),
  }), soakSeeds(10), { start: 'large' });
  expectNoFortune(games);
  // Who stays a year is known a little better for it, as anybody who works.
  if (stay === 0) expectFameLost(games);
  expectDone(games, { 'posts left': 5 });
}, LONG);

it('who buys shares of every company that offers them a post makes no fortune', () => {
  // Hardly anybody looks for somebody unknown: it takes ten years to be asked more than once.
  const games = playWork('offer trader', (n) => offerTrader({ onOffer: as(n, 'shares asked for'), onHeld: as(n, 'shares held') }), soakSeeds(20), { years: 10 });
  expectNoFortune(games);
  expectDone(games, { 'shares asked for': 1, 'shares held': 1 });
}, LONG);

it('who leaves their seat to somebody else to trade on what it showed them makes no fortune', () => {
  const games = playWork('seat switcher', (n) => seatSwitcher({ onLeave: as(n, 'seats left'), onTrade: as(n, 'trades'), onBack: as(n, 'seats taken back') }),
    soakSeeds(10), { start: 'large', endowment: 150_000_000_00 });
  expectNoFortune(games);
  expectDone(games, { 'seats left': 3, 'seats taken back': 1, trades: 3 });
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
  expectDone(games, { 'posts taken': 2, 'taken over': 1, 'purchases asked for': 1 });
}, LONG);
