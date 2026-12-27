/** What is kept of a group so as not to walk it each time is what walking it would say, whatever has happened; and nothing takes longer for how many ways there are through it. */
import { describe, expect, it } from 'vitest';
import { holdingsDecidedBy, voiceOf } from '../../src/engine/blocs';
import { syncBoard } from '../../src/engine/board';
import { issueShares, ownersAtTop, transferShares } from '../../src/engine/captable';
import { stepHoldingsMonth } from '../../src/engine/holdingMonth';
import { moneyPart, ownsPartOf } from '../../src/engine/holdings';
import { checkInvariants } from '../../src/engine/invariants';
import { endCompany } from '../../src/engine/lifecycle';
import { balance, totalCash } from '../../src/engine/ledger';
import { hash01 } from '../../src/engine/rng';
import { layGroup } from '../../src/engine/groups';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay } from '../../src/engine/tick';
import type { Id, World } from '../../src/engine/types';
import { hasPartBeneath, holdingsIn } from '../../src/engine/voices';
import { addWorldGroups } from '../soak/groups';
import { addGroups, mkCompany, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

/** What each is worked out from anew. */
function check(w: World): void {
  for (const c of Object.values(w.companies)) expect(holdingsIn(w, c.id), `${c.id}`).toEqual(w.holdingIds.filter((id) => c.shares[id] !== undefined));
  const by = new Map<Id, Id[]>();
  for (const id of w.holdingIds) {
    const voice = voiceOf(w, id);
    if (voice !== null) by.set(voice, [...(by.get(voice) ?? []), id]);
  }
  for (const id of [w.playerId!, ...by.keys()]) expect(holdingsDecidedBy(w, id)).toEqual(by.get(id) ?? []);
  // Of the player alone, so that what is kept is what was kept the day before, and not made anew.
  for (const c of Object.values(w.companies)) expect(hasPartBeneath(w, w.playerId!, c.id), `${c.id}`).toBe(moneyPart(w, w.playerId!, c.id) > 0);
}

it('what is kept beside the world is right after every day, end, sale and reload', () => {
  let w = withPlayer('large', { world: smallWorld(871, 0.05) });
  addGroups(w);
  check(w);
  const u = (...key: number[]) => hash01(w.seed, w.day, ...key, 993);
  for (let day = 0; day < 250; day++) {
    advanceDay(w);
    const all = [...w.holdingIds, ...w.companyIds];
    const c = w.companies[all[Math.floor(u(1) * all.length)]!]!;
    const from = Object.keys(c.shares).map(Number)[0], to = u(2) < 0.5 ? w.playerId! : w.holdingIds[Math.floor(u(3) * w.holdingIds.length)]!;
    if (from !== undefined && from !== to && u(4) < 0.4) {
      try {
        transferShares(w, c.id, from, to, Math.max(1, Math.floor(c.shares[from]! * (u(5) < 0.5 ? 1 : 0.4))));
        syncBoard(w, c);
      } catch (error) {
        // It would own itself, or be a line too long.
        expect(String(error)).toMatch(/may not have shares/);
      }
    }
    if (u(6) < 0.03) endCompany(w, all[Math.floor(u(7) * all.length)]!, 'liquidated');
    check(w);
    if (day % 60 === 59) {
      w = deserialize(serialize(w));
      check(w);
    }
  }
}, 120_000);

it('groups of the world are laid with nothing sold, bought or taxed, and go on', () => {
  const w = withPlayer('large', { world: smallWorld(872, 0.2) });
  // Besides those that the world has made by itself.
  const own = w.holdingIds.length;
  const tops = addWorldGroups(w, 3, 4);
  expect(tops).toHaveLength(3);
  expect(w.holdingIds).toHaveLength(own + 12);
  expect(checkInvariants(w)).toEqual([]);
  for (const id of tops) expect([voiceOf(w, id), w.companies[id]!.holding!.taxPaid]).toEqual([w.companies[id]!.ceoId, 0]);
  for (let day = 0; day < 100; day++) advanceDay(w);
  expect(checkInvariants(w)).toEqual([]);
  check(w);
}, 60_000);

describe('a group where all have a part of all', () => {
  /** Five levels of eight holdings, each with an eighth of every one below: thirty thousand ways down, for each company at the bottom. */
  function crossed(): { w: World; me: Id; line: Id[][] } {
    const w = withPlayer('large'), me = w.playerId!;
    const line = [Array.from({ length: 8 }, () => {
      const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
      issueShares(w, c.id, me, 8_000);
      return c.id;
    })];
    for (let level = 0; level < 5; level++) {
      const next = Array.from({ length: 8 }, () => mkHolding(w, { ceoId: me, holders: [[me, 8_000]] }).id);
      for (const id of line[0]!) for (const over of next) transferShares(w, id, me, over, 1_000);
      line.unshift(next);
    }
    return { w, me, line };
  }

  it('is walked at once by whoever asks: who decides, who is above, whose board follows, and the month', () => {
    const { w, me, line } = crossed();
    const start = process.cpuUsage().user;
    for (let i = 0; i < 20; i++) {
      const [top, bottom] = [line[0]![i % 8]!, line.at(-1)![i % 8]!];
      expect(voiceOf(w, line[4]![0]!)).toBe(me);
      expect(ownersAtTop(w, line[4]![0]!)).toContain(me);
      expect(holdingsDecidedBy(w, me)).toHaveLength(40);
      syncBoard(w, w.companies[top]!);
      transferShares(w, bottom, line[4]![i % 8]!, me, 1);
      const friend = mkPerson(w).id;
      issueShares(w, top, friend, 1);
    }
    stepHoldingsMonth(w);
    expect((process.cpuUsage().user - start) / 1000).toBeLessThan(2_000);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('can be laid by a player who founds one over the other', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const line = layGroup(w, me, [[], [], [], [], []], { cash: 0 });
    expect(line).toHaveLength(5);
    expect(new Set(w.holdingIds.map((id) => w.companies[id]!.name)).size).toBe(5);
    check(w);
  });
});

describe('the cash of holdings', () => {
  it('is apart while a game is played, and with that of the others in a save', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const [top, under] = layGroup(w, me, [[], []], { cash: 5_000_00 });
    expect(w.cash[top!]).toBeUndefined();
    expect([balance(w, top!), balance(w, under!), totalCash(w)]).toEqual([5_000_00, 5_000_00, 0]);
    const text = serialize(w), raw = JSON.parse(text) as Record<string, Record<string, number>>;
    expect([raw.cash![top!], raw.cash![under!], raw.holdingCash]).toEqual([5_000_00, 5_000_00, undefined]);
    const again = deserialize(text);
    expect([again.cash, again.holdingCash]).toEqual([w.cash, w.holdingCash]);
    expect(serialize(again)).toBe(text);
    // As the page may give it to the worker.
    expect(serialize(deserialize(JSON.stringify(w)))).toBe(text);
  });

<<<<<<< HEAD
  it('neither takes a field from the world nor gives it one, whatever comes and goes: that alone made all the rest a third slower for good', () => {
    const w = withPlayer('large'), me = w.playerId!, fields = Object.keys(w);
    const [id] = layGroup(w, me, [[]], { cash: 5_000_00 });
    expect(Object.keys(w)).toEqual(fields);
    for (let day = 0; day < 40; day++) advanceDay(w);
=======
  it('never takes a field from the world, which would be slower to read for good', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const [id] = layGroup(w, me, [], { levels: 1, cash: 5_000_00 }), fields = Object.keys(w);
>>>>>>> strato-4b-velocita
    endCompany(w, id!, 'liquidated');
    for (let day = 0; day < 40; day++) advanceDay(w);
    expect(Object.keys(w)).toEqual(fields);
  });

  it('leaves nothing behind once there is no holding, and is refused among that of the others', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const [id] = layGroup(w, me, [[]], { cash: 5_000_00 });
    endCompany(w, id!, 'liquidated');
    expect(w.holdingCash).toBeUndefined();
    // Nothing of it is seen in what is written.
    expect(serialize(w)).not.toContain('holdingCash');
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    expect(checkInvariants(w)).toEqual([]);
    w.cash[id!] = 0;
    expect(checkInvariants(w)).toContain(`the cash of holding ${id} is among that of the others`);
  });
});

it('who has a part of a company, by whatever way, is who some of its money would come to', () => {
  const w = withPlayer('large', { world: smallWorld(873, 0.05) });
  addGroups(w);
  for (let day = 0; day < 40; day++) advanceDay(w);
  const people = [w.playerId!, ...w.holdingIds.map((id) => w.companies[id]!.ceoId), ...w.holdingIds];
  for (const c of Object.values(w.companies)) for (const id of people) if (id !== c.id) expect(ownsPartOf(w, id, c.id), `${id} of ${c.id}`).toBe(moneyPart(w, id, c.id) > 0);
  for (const id of people) for (const c of Object.values(w.companies)) if (id !== c.id) expect(hasPartBeneath(w, id, c.id), `${id} of ${c.id}`).toBe(moneyPart(w, id, c.id) > 0);
});
