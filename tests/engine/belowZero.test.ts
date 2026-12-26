/** A company of the player's below zero is not kept alive by asking for capital again and again (R157). */
import { describe, expect, it } from 'vitest';
import { issueShares, transferShares } from '../../src/engine/captable';
import { castVote, openMotion, refreshAttention, voidLapsed } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { stepDistressMonth } from '../../src/engine/lifecycle';
import { powerBlock, warnOfCash } from '../../src/engine/mandate';
import { redOf } from '../../src/engine/red';
import { maybeProposeRound, openRound } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Motion, World } from '../../src/engine/types';
import { addFounded, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
/** Made once: every test plays in a copy of it. */
const BASE = smallWorld(5, 0.1);
const setCash = (w: World, c: Company, cash: number) => {
  const now = balance(w, c.id);
  if (now > cash) transfer(w, c.id, WORLD, now - cash, 'costs');
  if (now < cash) transfer(w, WORLD, c.id, cash - now, 'investment');
};

/** A company deep below zero: `founded` and led by the player, only `led` by them, or one of which they hold more than a third, or less. */
type Tie = 'founded' | 'led' | 'third' | 'little';
function game(tie: Tie): { w: World; c: Company; owner: number } {
  const w = withPlayer('large', { world: structuredClone(BASE) });
  if (tie === 'founded') {
    const c = addFounded(w);
    appointCeo(w, c, me(w), 'founded');
    setCash(w, c, -500_000_00);
    return { w, c, owner: me(w) };
  }
  const owner = mkPerson(w).id;
  const c = mkCompany(w, { stage: 'early', foundedDay: w.day - 900, ...(tie === 'led' && { ceoId: me(w) }) });
  issueShares(w, c.id, owner, 1_000_000);
  if (tie !== 'led') transferShares(w, c.id, owner, me(w), tie === 'third' ? 400_000 : 300_000);
  setCash(w, c, -500_000_00);
  return { w, c, owner };
}
const ask = (w: World, c: Company) => openMotion(w, c.id, 'capitalIncrease', null, { targetAmount: 100_000_00 });
/** Votes it down, and takes it off the table as the day does. */
function turnDown(w: World, c: Company, m: Motion): void {
  for (const holder of Object.keys(c.shares).map(Number)) if (m.status === 'open') castVote(w, m.id, holder, 'no');
  expect(m.status).toBe('rejected');
  m.reported = true;
  c.pendingMotionIds = c.pendingMotionIds.filter((id) => id !== m.id);
}
const isAlive = (w: World, c: Company) => w.companies[c.id] !== undefined;

describe('a company of the player’s below zero', () => {
  it.each(['founded', 'led', 'third'] as const)('is kept from failing by one vote alone, and its months are counted all the same (%s)', (tie) => {
    const { w, c } = game(tie);
    const first = ask(w, c);
    for (let i = 1; i <= 4; i++) stepDistressMonth(w, c);
    expect([isAlive(w, c), c.distressMonths]).toEqual([true, 4]);
    turnDown(w, c, first);
    ask(w, c);
    stepDistressMonth(w, c);
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'bankrupt' });
    refreshAttention(w);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('may count on another vote only once it has been above zero', () => {
    const { w, c } = game('founded');
    const first = ask(w, c);
    stepDistressMonth(w, c);
    expect(c.savedByVote).toBe(first.id);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    turnDown(w, c, first);
    setCash(w, c, 1_00);
    stepDistressMonth(w, c);
    expect([c.distressMonths, c.savedByVote]).toEqual([0, undefined]);
    setCash(w, c, -1_00);
    ask(w, c);
    for (let i = 1; i <= 3; i++) stepDistressMonth(w, c);
    expect(isAlive(w, c)).toBe(true);
  });

  it('is kept by a round really open, and by nothing for more than six months', () => {
    for (const wait of [ask, (w: World, c: Company) => openRound(w, c.id, 100_000_00)]) {
      const { w, c } = game('founded');
      wait(w, c);
      for (let i = 1; i <= 6; i++) stepDistressMonth(w, c);
      expect(isAlive(w, c)).toBe(true);
      stepDistressMonth(w, c);
      expect(isAlive(w, c)).toBe(false);
    }
  });

  it('of others is spared as before: also one of which the player has little', () => {
    const { w, c } = game('little');
    for (let i = 1; i <= 9; i++) {
      const m = ask(w, c);
      stepDistressMonth(w, c);
      turnDown(w, c, m);
    }
    expect([isAlive(w, c), c.lastRefusedRoundDay]).toEqual([true, undefined]);
  });
});

describe('after an increase that came to nothing', () => {
  it.each(['rejected', 'void'] as const)('nobody asks for capital again for ninety days (%s)', (how) => {
    const { w, c } = game('led');
    expect(powerBlock(w, me(w), c.id, 'round')).toBeNull();
    const m = ask(w, c);
    if (how === 'rejected') turnDown(w, c, m);
    else voidLapsed(w, c, 'boardEmpty', () => true);
    expect(powerBlock(w, me(w), c.id, 'round')).toBe('cooldown');
    w.day += 89;
    expect(powerBlock(w, me(w), c.id, 'round')).toBe('cooldown');
    expect(maybeProposeRound(w, c)).toBeNull();
    w.day += 1;
    expect(powerBlock(w, me(w), c.id, 'round')).toBeNull();
  });

  it('there is no rest if it was withdrawn because the money is enough', () => {
    const { w, c } = game('led');
    ask(w, c);
    voidLapsed(w, c, 'notNeeded', () => true);
    expect(powerBlock(w, me(w), c.id, 'round')).toBeNull();
  });

  it('the warning does not say that the company will ask by itself', () => {
    const { w, c } = game('founded');
    w.player!.delegated = { ...w.player!.delegated, [c.id]: { hiring: true, funding: true } };
    c.costsM = 1_000_00;
    c.history = [{ day: w.day - 30, revenue: 0, profit: -1_000_00, cash: 0, valuation: 0 }];
    turnDown(w, c, ask(w, c));
    warnOfCash(w, c);
    const told = w.news.filter(({ kind }) => kind === 'shortOfCash');
    expect(told).toMatchObject([{ data: { delegated: 0 } }]);
    expect(told[0]!.data.yourVote).toBeUndefined();
  });
});

describe('the day on which it fails, as it is told', () => {
  it.each(['nothing', 'vote', 'round', 'both'] as const)('is the day on which it does, if nobody puts money in (%s)', (what) => {
    const { w, c } = game('founded');
    w.player!.delegated = {};
    c.costsM = 1_000_00;
    c.distressMonths = 2;
    if (what === 'vote' || what === 'both') ask(w, c);
    if (what === 'both') c.distressMonths = 6;
    if (what === 'round') openRound(w, c.id, 100_000_00);
    // The round finds nobody, and the vote ends with nobody's yes.
    if (what === 'round') w.pack.params.roundMinFill = 1_000;
    const told = redOf(w, me(w), c)!.failsDay;
    for (let i = 0; i < 200 && isAlive(w, c); i++) advanceDay(w);
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'bankrupt', endedDay: told });
  });
});
