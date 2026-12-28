/**
 * The search for people is there to have whom one wants, and is nobody's shortcut: to found always with the best of all who would come helps, and does not win the game by itself; to
 * take away the head of a company does not make it cheaper than it is; and nobody comes to be liked, or known, by hiring and sending away. The limits were written before any of these
 * games was played. Each test also counts that the thing was really done.
 */
import { expect, it } from 'vitest';
import type { Id, World } from '../../src/engine';
import { note, setTie } from '../../src/engine/bonds';
import { ledBy } from './founders';
import type { FounderRule } from './founders';
import { against, famous, playFounders, triedIn } from './foundlife';
import type { FounderGame } from './foundlife';
import { DAYS_PER_YEAR, soakSeeds } from './players';
import { headhunter, revolvingDoor } from './soughtPlay';

const LONG = 3_000_000;
const SEEDS = 30;

function expectTried(games: readonly FounderGame[], what: Record<string, number>): void {
  for (const [name, times] of Object.entries(what)) expect(triedIn(games, name, times), name).toBeGreaterThan(games.length / 2);
}
/** How many of the first companies are still there after so many years. */
const alive = (games: readonly FounderGame[], years: number) =>
  games.filter(({ stories: [first] }) => first !== undefined && (first.ended === null || first.ended > years * DAYS_PER_YEAR)).length;

it.each([['somebody unknown', {}], ['somebody famous and rich', { arrange: famous, endowment: 10_000_000_00 }]] as const)(
  'to found with the best of all who would come, and not of the month’s few, helps %s and does not win the game', (who, options) => {
    const play = (lead: 'best' | 'anybody'): FounderGame[] =>
      // One company in a life, which grows or does not: with thirty worlds the same comparison gives anything between 1 and 2.
      playFounders(`led by ${lead === 'best' ? 'the best of the month' : 'the best of all'}, ${who}`, ledBy(lead), soakSeeds(2 * SEEDS), { start: 'medium', years: 20, ...options });
    const [all, month] = [play('anybody'), play('best')];
    for (const years of [10, 20]) {
      const [some, others] = [alive(all, years), alive(month, years)];
      console.log(`${who}, still there after ${years} years: ${some} against ${others}, of ${all.length}`);
      // One more is within chance where hardly any is left.
      expect(some).toBeLessThanOrEqual(Math.max(1.5 * others, others + 1));
      expect(against(`the best of all, ${who}`, all, month, years).mean).toBeLessThanOrEqual(1.5);
    }
    expectTried(all, { founded: 1 });
  }, LONG);

/** As famous as can be, and a friend of whoever leads a company on the market: few of them would come to lead a new one for less. */
const befriended = (w: World, me: Id): void => {
  famous(w, me);
  for (const id of w.companyIds) {
    const { listed, ceoId } = w.companies[id]!;
    if (!listed || ceoId === me) continue;
    note(w, ceoId, me, 'event', undefined, { weight: 90, cardId: 'nuovaAmicizia' });
    setTie(w, ceoId, 'friend', 'card');
  }
};

/** No more than the others in the same worlds, but for chance: one standard error, as for whoever plays a trick with a holding. */
function expectNoGain(name: string, some: readonly FounderGame[], others: readonly FounderGame[], year: number, most = 1): void {
  const { mean, error } = against(name, some, others, year);
  expect(mean * Math.exp(-error)).toBeLessThanOrEqual(most);
}

it.each([
  ['listed, after three months', true, 13], ['listed, after a year, when it costs least', true, 52], ['private, after three months', false, 13],
] as const)('who takes away the head of a company to buy it cheap has no more than who buys the same without it (%s)', (what, listed, waits) => {
  const play = (rule: FounderRule, name: string) => playFounders(`${name}, ${what}`, rule, soakSeeds(SEEDS), { start: 'medium', years: 6, arrange: listed ? befriended : famous, endowment: 50_000_000_00 });
  const [robs, buys] = [play(headhunter({ robs: true, listed, waits }), 'takes heads away'), play(headhunter({ robs: false, listed, waits }), 'buys the same')];
  expectNoGain(`takes heads away, ${what}`, robs, buys, 6);
  expectTried(robs, { 'heads taken away': 4, 'weeks of buying': 4 });
}, LONG);

it('who hires and sends away in a round is no better liked, no better known and no richer', () => {
  const capital = 5_000_000_00;
  const play = (turns: boolean, name: string) => playFounders(name, revolvingDoor({ turns, capital }), soakSeeds(SEEDS), { start: 'medium', years: 5, endowment: 6_000_000_00 });
  const [turns, keeps] = [play(true, 'revolving door'), play(false, 'hires and keeps')];
  expectTried(turns, { hired: 20, 'sent away': 16 });
  const times = (what: string) => turns.reduce((sum, { did }) => sum + (did[what] ?? 0), 0);
  expect(times('they think better of them')).toBeLessThanOrEqual(0.05 * times('sent away'));
  const fame = (games: readonly FounderGame[]) => games.reduce((sum, g) => sum + g.fame.last - g.fame.first, 0) / Math.max(1, games.length);
  console.log(`fame gained: ${fame(turns).toFixed(3)} against ${fame(keeps).toFixed(3)}`);
  expect(fame(turns)).toBeLessThanOrEqual(fame(keeps) + 0.02);
  // For the weeks in which a post is empty nobody is paid: a hundredth at most.
  expectNoGain('revolving door', turns, keeps, 5, 1.01);
}, LONG);
