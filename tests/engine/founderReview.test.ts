/** What the review of the base of founding asked for: what a post in one's own idea opens, and shares kept for others that follow the shares. */
import { describe, expect, it } from 'vitest';
import { abilityOf } from '../../src/engine/abilities';
import { cancelAllShares, issueShares, multiplyShares, returnShares, transferShares } from '../../src/engine/captable';
import { fameOf } from '../../src/engine/fame';
import { checkInvariants } from '../../src/engine/invariants';
import { hasLedOnlyNewborn, hasWorked, succession } from '../../src/engine/jobs';
import { splitDearShares } from '../../src/engine/listed';
import { endCompany } from '../../src/engine/lifecycle';
import { richestPersons } from '../../src/engine/rankings';
import { rolesOf } from '../../src/engine/roles';
import { SAVE_VERSION, deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { balance, transfer } from '../../src/engine/ledger';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Company, FoundedCompany, Id, World } from '../../src/engine/types';
import { addFounded, mkCompany, mkPerson, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
const kept = (w: World, c: Company): FoundedCompany => w.player!.founded![c.id]!;

/** The player leads what they founded today; nobody was promised anything. */
function leading(): { w: World; c: Company } {
  const w = withPlayer('large');
  const c = addFounded(w);
  delete kept(w, c).lead;
  appointCeo(w, c, me(w), 'dismissed');
  return { w, c };
}

describe('a post in a company of one\'s own', () => {
  /** A sound company that looks for a head, in a world that offers all it can, to a player nobody beats. */
  function isOffered(w: World): boolean {
    w.pack.params.jobs.leadsOffered = 1e9;
    w.pack.params.jobs.offersPerYear = 1e3;
    const p = w.persons[me(w)]!;
    p.abilities = Array.from({ length: 10 }, () => 1);
    p.repIndustry = 1;
    const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, costsM: 1_000_00 });
    issueShares(w, c.id, mkPerson(w).id, 1_000);
    transfer(w, WORLD, c.id, 1_000_000_00, 'investment');
    return succession(w, c, 'resigned');
  }

  it('opens no lead elsewhere while it is an idea or a seed', () => {
    for (const stage of ['idea', 'seed'] as const) {
      const { w, c } = leading();
      c.stage = stage;
      expect(hasLedOnlyNewborn(w, me(w))).toBe(true);
      expect(isOffered(w)).toBe(false);
    }
  });

  it('nor after a day of it and its end', () => {
    const { w, c } = leading();
    w.day += 1;
    endCompany(w, c.id, 'liquidated');
    expect(w.news.some(({ kind }) => kind === 'postLost')).toBe(true);
    expect(hasLedOnlyNewborn(w, me(w))).toBe(true);
    expect(isOffered(w)).toBe(false);
  });

  it('does once it has grown, also after its end, as a post in any other company', () => {
    const { w, c } = leading();
    kept(w, c).grown = true;
    expect(hasLedOnlyNewborn(w, me(w))).toBe(false);
    expect(isOffered(w)).toBe(false);
    w.day += 364;
    expect(hasWorked(w)).toBe(false);
    w.day += 1;
    expect(hasWorked(w)).toBe(true);
    const ended = leading();
    kept(ended.w, ended.c).grown = true;
    ended.w.day += 365;
    endCompany(ended.w, ended.c.id, 'liquidated');
    expect(isOffered(ended.w)).toBe(true);
    const other = withPlayer('large');
    const theirs = mkCompany(other, { ceoId: mkPerson(other).id });
    appointCeo(other, theirs, me(other), 'dismissed');
    expect(hasLedOnlyNewborn(other, me(other))).toBe(false);
    other.day += 365;
    expect(isOffered(other)).toBe(true);
  });

  it('is not said of who never led anything', () => {
    const w = withPlayer('large');
    expect(hasLedOnlyNewborn(w, me(w))).toBe(false);
    expect(isOffered(w)).toBe(false);
  });

  it('teaches with the time in it, and makes nobody better known in a day', () => {
    const after = (days: number) => {
      const { w, c } = leading();
      const before = ABILITIES.map((ability) => abilityOf(w, me(w), ability).now);
      const fame = fameOf(w, me(w));
      w.day += days;
      endCompany(w, c.id, 'liquidated');
      expect(rolesOf(w, me(w))).toEqual([]);
      expect(fameOf(w, me(w))).toBeLessThanOrEqual(fame);
      return ABILITIES.reduce((sum, ability, i) => sum + abilityOf(w, me(w), ability).now - before[i]!, 0);
    };
    const [day, months] = [after(1), after(120)];
    expect(months).toBeGreaterThan(0);
    expect(day).toBeLessThanOrEqual(months / 60);
  });
});

describe('the shares kept and promised', () => {
  const founded = () => {
    const w = withPlayer('large');
    const c = addFounded(w);
    return { w, c, now: () => [kept(w, c).pool, kept(w, c).lead?.sharesDue] };
  };

  it('follow every split', () => {
    const { w, c, now } = founded();
    multiplyShares(w, c.id, 100);
    expect(now()).toEqual([100_000, 50_000]);
    c.listed = true;
    c.price = 1e9;
    const before = c.sharesOutstanding;
    splitDearShares(w);
    const ratio = c.sharesOutstanding / before;
    expect(ratio).toBeGreaterThan(1);
    expect(now()).toEqual([100_000 * ratio, 50_000 * ratio]);
  });

  it.each<[string, (w: World, c: Company, n: number) => void]>([
    ['are given to somebody', (w, c, n) => transferShares(w, c.id, me(w), mkPerson(w).id, n)],
    ['are given back', (w, c, n) => returnShares(w, c.id, me(w), n)],
  ])('are never more than the player has, when theirs %s', (_, take) => {
    const { w, c, now } = founded();
    take(w, c, 8_000);
    expect(now()).toEqual([1_000, 500]);
    take(w, c, 1_000);
    expect(now()).toEqual([500, 500]);
    take(w, c, 700);
    expect(now()).toEqual([undefined, 300]);
    expect(checkInvariants(w)).toEqual([]);
    take(w, c, 300);
    expect(now()).toEqual([undefined, undefined]);
  });

  it('do not change when others\' shares move, and are gone with all of them', () => {
    const { w, c, now } = founded();
    const [a, b]: Id[] = [mkPerson(w).id, mkPerson(w).id];
    issueShares(w, c.id, a!, 100);
    transferShares(w, c.id, a!, b!, 50);
    returnShares(w, c.id, b!, 50);
    expect(now()).toEqual([1_000, 500]);
    cancelAllShares(w, c.id);
    expect(now()).toEqual([undefined, undefined]);
  });
});

it('a founded company that the player is not noted to have held is told at once', () => {
  const w = withPlayer('large');
  const c = addFounded(w);
  expect(checkInvariants(w)).toEqual([]);
  delete w.player!.everHeld[c.id];
  expect(checkInvariants(w).join()).toContain(`founded company ${c.id}: not among those the player has held`);
});

it('nobody becomes one of the richest, and better known, for an idea', () => {
  const w = withPlayer('large');
  const rich = mkPerson(w).id;
  transfer(w, WORLD, me(w), 100_000_00, 'seed');
  transfer(w, WORLD, rich, balance(w, me(w)) + 500_000_00, 'seed');
  const c = addFounded(w);
  c.stage = 'seed';
  c.quality = 1;
  expect(richestPersons(w, 1).map(({ personId }) => personId)).toEqual([rich]);
});

describe('a save of a later game', () => {
  it('is said to be too new, before anything is said of how it is written', () => {
    const w = withPlayer('large');
    addFounded(w);
    const later = JSON.parse(serialize(w));
    later.version = SAVE_VERSION + 1;
    // One more value for each person.
    for (const row of Object.values<unknown[]>(later.persons)) row.push(1, 2, 3, 4, 5, 6);
    expect(() => deserialize(JSON.stringify(later))).toThrowError(expect.objectContaining({ code: 'tooNew' }));
    later.version = SAVE_VERSION;
    expect(() => deserialize(JSON.stringify(later))).toThrowError(expect.objectContaining({ code: 'invalid' }));
  });
});

describe('records that contradict the company', () => {
  const problem = (spoil: (w: World, c: Company) => void) => {
    const w = withPlayer('large');
    const c = addFounded(w);
    spoil(w, c);
    return () => deserialize(serialize(w));
  };

  it.each<[string, (w: World, c: Company) => void, string]>([
    ['of another sector', (w, c) => (kept(w, c).sectorId = w.pack.sectors.find(({ id }) => id !== c.sectorId)!.id), 'sectorId'],
    ['founded before it was born', (w, c) => (kept(w, c).day -= 1_000), 'day'],
    ['grown while an idea', (w, c) => (kept(w, c).grown = true), 'grown'],
    ['promised to nobody', (w, c) => (kept(w, c).lead!.personId = 999_999), 'lead'],
    ['with somebody twice among who bought', (w) => { const ids = w.player!.earlyBuyers!.ids; ids.push(ids[0]!); }, 'earlyBuyers'],
    ['with nobody among who bought', (w) => (w.player!.earlyBuyers!.ids = [999_999]), 'earlyBuyers'],
  ])('%s do not open', (_, spoil, what) => {
    expect(problem(() => {})).not.toThrow();
    expect(problem(spoil)).toThrowError(expect.objectContaining({ code: 'invalid', message: expect.stringContaining(what) as unknown }));
  });

  it('are told of one that has ended too', () => {
    const end = (w: World, c: Company) => endCompany(w, c.id, 'liquidated');
    expect(problem(end)).not.toThrow();
    expect(problem((w, c) => { end(w, c); kept(w, c).day -= 1_000; })).toThrowError(expect.objectContaining({ code: 'invalid' }));
  });
});
