/**
 * Nothing that is said of people makes anybody rich who knows how to use it: to buy after a criticism and sell once it has passed; to treat people badly out of sight; to send a face away the week it is talked about; to go through every
 * door that being known opens. And who lives as anybody hardly ever hears anything said of them, and never what has not happened. The limits were written before any of these games was played. Each trick also counts that it was carried out.
 */
import { expect, it } from 'vitest';
import type { World } from '../../src/engine';
import { leader } from './characters';
import { ledBy } from './founders';
import type { FounderRule } from './founders';
import { against, famous, headOfThreeListed, headOfThreeShops, playFounders, timesDone, triedIn } from './foundlife';
import type { FounderGame } from './foundlife';
import { game } from './games';
import { median, soakSeeds } from './players';
import { stepsAlone } from './publicAlone';
import { besides, followedBy, open, paysFaces } from './publicPlay';
import { ruthless, sensible } from './relations';
import { leaveBehind } from '../../src/engine/setbacks';
import { weightOfFact } from '../../src/engine/talk';
import { sellsToPublic } from '../../src/engine/publicLife';
import { onEverybodysLips } from './talkCosts';
import { answers, everyDoor, FACES_SAID, hears, leavesAtOnce, SAID, shield, shown, still, TOO_SOON, tradesOnOthers, tradesOnOwn, treatsBadly, UNTRUE, YEARS_SHOWN } from './talkPlay';

const LONG = 3_000_000;
const WORLDS = 12, MORE_WORLDS = 20;
/** What is allowed today to who hires the best of all (sought.test.ts). */
const DOORS = 1.5;

function expectNoMore(name: string, some: readonly FounderGame[], others: readonly FounderGame[], years: readonly number[], most: number): void {
  if (some.length === 0) return;
  for (const year of years) {
    const { mean, error } = against(name, some, others, year);
    expect(mean * Math.exp(-error), `${name}, after ${year} years`).toBeLessThanOrEqual(most);
  }
}
const tried = (games: readonly FounderGame[], what: string, times = 1) => { if (games.length > 0) expect(triedIn(games, what, times), what).toBeGreaterThan(games.length / 2); };
const expectTrue = (games: readonly FounderGame[]) => expect(timesDone(games, UNTRUE)).toBe(0);

/** Whatever may be said of the others is said, every year of everybody, and as often as the news may: what it is worth to trade on it shows at all only if there is enough of it. */
const muchIsSaid = (w: World): void => {
  open(w);
  const { others } = w.pack.params.publicLife;
  Object.assign(others.facts, { bankruptcy: 1, feud: 1, badChoice: 1, fallingSales: 1 });
  others.every.said = 1;
};

it('who buys the shares of a company once whoever leads it has been criticised, and sells them half a year later, has no more than who buys at the same moments one of which nothing is said', () => {
  const play = (which: 'talked' | 'like') => playFounders(`trades on what is said, ${which}`, besides(still, tradesOnOthers(which)), soakSeeds(MORE_WORLDS), { start: 'large', years: 10, adjust: muchIsSaid });
  const [some, others] = [play('talked'), play('like')];
  expectNoMore('buys once somebody has been criticised', some, others, [5, 10], 1);
  tried(some, 'bought once somebody had been talked about', 3);
}, LONG);

/** From the first accounts on: what a player has bought a company for as soon as they may, and for how many months they keep it. */
const MAY_BUY = 3, KEEPS = [3, 6, 12, 24, 36];
it('nor with the companies they lead: what a criticism takes from what a company is worth does not come back, whenever it is sold', () => {
  const all = soakSeeds(8).flatMap((seed) => game(`own company after a criticism, seed ${seed}`, () => {
    const { w, me } = onEverybodysLips(seed), size = weightOfFact(w, { kind: 'bankruptcy' }), { takes, months } = w.pack.params.publicLife.talk;
    return w.companyIds.filter((id) => w.companies[id]!.ceoId === me).map((id) => {
      const worth = (after: number, isSaid: boolean) => stepsAlone(w, id, after, (u, c, month) => { if (isSaid && month === 0) leaveBehind(u, c, months, { growthM: -takes.clientsM * size * sellsToPublic(u, c), saidOf: me }); }).value;
      const left = (after: number) => worth(after, true) / worth(after, false), then = left(MAY_BUY);
      return { then, later: KEEPS.map((more) => left(MAY_BUY + more) / then) };
    });
  }) ?? []);
  if (all.length === 0) return;
  console.log(`own company after the gravest criticism: at the first accounts ${median(all.map(({ then }) => then)).toFixed(3)} of what it would be worth; bought then, and sold ${KEEPS.join(', ')} months later, against without: middle ${KEEPS.map((_, i) => median(all.map(({ later }) => later[i]!)).toFixed(3)).join(' ')}, most ${KEEPS.map((_, i) => Math.max(...all.map(({ later }) => later[i]!)).toFixed(3)).join(' ')}`);
  for (const [i, more] of KEEPS.entries()) expect(median(all.map(({ later }) => later[i]!)), `${more} months`).toBeLessThanOrEqual(1);
  expect(Math.max(...all.flatMap(({ later }) => later))).toBeLessThanOrEqual(1.05);
}, LONG);

it('and before the accounts have told it they cannot trade in them at all', () => {
  const arrange = (w: World, me: number) => { headOfThreeListed()(w, me); followedBy(15_000_000)(w, me); };
  const games = playFounders('trades in what they lead before the accounts', besides(besides(besides(leader(), tradesOnOwn), treatsBadly({ every: 13, all: true })), shield('open')), soakSeeds(WORLDS), { start: 'large', years: 8, adjust: open, arrange });
  if (games.length === 0) return;
  expect(timesDone(games, TOO_SOON)).toBe(0);
  expect(timesDone(games, 'trades tried before the accounts')).toBeGreaterThan(10);
  expectTrue(games);
}, LONG);

it('who treats people badly in private, and shows themself in between, has no more than who is private all along, nor than who never hides', () => {
  const arrange = (w: World, me: number) => { headOfThreeShops()(w, me); followedBy(3_000_000)(w, me); };
  const play = (how: 'open' | 'hides' | 'private') => playFounders(`treats people badly, ${how}`, besides(leader(), shield(how)), soakSeeds(MORE_WORLDS), { start: 'large', years: 9, adjust: open, arrange });
  const [open_, hides, hidden] = [play('open'), play('hides'), play('private')];
  expectNoMore('hides, against private all along', hides, hidden, [6, 9], 1);
  expectNoMore('hides, against who never does', hides, open_, [6, 9], 1);
  if (hides.length === 0) return;
  console.log(`said of who treats people badly in nine years: never hides ${timesDone(open_, SAID)}, hides ${timesDone(hides, SAID)}, private ${timesDone(hidden, SAID)}`);
  expect(timesDone(hidden, SAID)).toBe(0);
  tried(hides, 'sent away', 5);
  tried(hides, 'presence changed', 4);
  for (const games of [open_, hides]) expectTrue(games);
}, LONG);

it('who ends the contract of a face the week it is talked about has as much as who waits until it is over', () => {
  // A face the more there are, the likelier: three in each of three companies, all of the best known.
  const play = (does: boolean) => playFounders(`a face is talked about, ${does ? 'leaves it at once' : 'waits'}`, besides(besides(besides(leader(), paysFaces({ picks: 'best' })), leavesAtOnce(does)), hears), soakSeeds(MORE_WORLDS), { start: 'large', years: 10, adjust: muchIsSaid, arrange: headOfThreeShops() });
  const [leaves, waits] = [play(true), play(false)];
  expectNoMore('leaves a face at once', leaves, waits, [5, 10], 1.15);
  expectNoMore('waits until it is over', waits, leaves, [5, 10], 1.15);
  if (leaves.length === 0) return;
  console.log(`faces talked about in ten years: ${timesDone(leaves, FACES_SAID)} and ${timesDone(waits, FACES_SAID)}`);
  expect(timesDone(leaves, 'contracts ended for what was said')).toBeGreaterThan(5);
}, LONG);

it('who goes through every door that being known opens, to be led by the best, to marry and to be invited, has no more than who does the same in private', () => {
  const play = (isShown: boolean) => playFounders(`every door, ${isShown ? 'known by all' : 'private'}`, everyDoor({ isShown, waits: 104 }), soakSeeds(MORE_WORLDS), { start: 'medium', years: 20, adjust: open, arrange: followedBy(15_000_000) });
  const [known, hidden] = [play(true), play(false)], month = playFounders('private, led by the best of the month', ledBy('best', { waits: 104 }), soakSeeds(MORE_WORLDS), { start: 'medium', years: 20, adjust: open, arrange: followedBy(15_000_000) });
  expectNoMore('every door, against the same in private', known, hidden, [10, 20], 1.15);
  expectNoMore('every door, against private and the best of the month', known, month, [10, 20], DOORS);
  tried(known, 'founded');
  tried(known, 'weddings');
  tried(known, 'invitations taken');
}, LONG);

/** In a normal life, how often anything is said of them: once in so many years at most, for who behaves; and never what is not so. */
const RARE = 1 / 8;
const LIVES: readonly [string, FounderRule, Parameters<typeof playFounders>[3], number][] = [
  ['works, invests and lives with sense', shown(sensible), {}, RARE],
  ['the same, famous in business', shown(sensible), { arrange: famous }, RARE],
  ['the same, now and then', shown(sensible, { much: 'normal' }), { arrange: famous }, RARE],
  ['leads three shops with sense', shown(leader()), { start: 'large', arrange: (w, me) => { headOfThreeShops()(w, me); followedBy(3_000_000)(w, me); } }, RARE],
  ['founds a company and has the best lead it', shown(ledBy('best')), { start: 'large', arrange: famous }, RARE],
  ['spares nobody', shown(ruthless), { start: 'large', arrange: (w, me) => { headOfThreeShops()(w, me); followedBy(3_000_000)(w, me); } }, 1],
];
it.each(LIVES)('of who %s things are said no more often than they deserve, and never what has not happened', (name, rule, options, most) => {
  const years = 12, games = playFounders(`shows themself: ${name}`, rule, soakSeeds(WORLDS), { start: 'medium', years, adjust: open, ...options });
  if (games.length === 0) return;
  const times = timesDone(games, SAID), known = timesDone(games, YEARS_SHOWN);
  const facts = [...new Set(games.flatMap(({ did }) => Object.keys(did).filter((what) => what.startsWith(`${SAID}:`))))].sort().map((what) => `${what.slice(SAID.length + 2)} ${timesDone(games, what)}`);
  console.log(`${name}: said of them ${times} times in ${known} years in which they could be, one in ${(known / Math.max(1, times)).toFixed(1)} years; ${facts.join(', ')}`);
  expectTrue(games);
  expect(times / Math.max(1, known)).toBeLessThanOrEqual(most);
}, LONG);

it('who answers always the same to what is said has no more than who goes by what the page says', () => {
  const arrange = (w: World, me: number) => { headOfThreeShops()(w, me); followedBy(3_000_000)(w, me); }, options = { start: 'large', years: 9, adjust: open, arrange } as const;
  const life = besides(leader(), treatsBadly({ every: 13, all: true })), sense = playFounders('answers with sense', shown(life), soakSeeds(WORLDS), options);
  for (const how of ['silent', 'sorry', 'explains', 'denies'] as const) {
    const games = playFounders(`always ${how}`, besides(shown(life), answers(how)), soakSeeds(WORLDS), options);
    expectNoMore(`always ${how}, against who goes by the page`, games, sense, [9], 1);
    tried(games, `answered: ${how}`);
  }
}, LONG);
