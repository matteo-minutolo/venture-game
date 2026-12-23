/**
 * The story of a company: what everybody could see happen to it, kept beside the
 * world so that its page can tell it years later, when the log has long forgotten.
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { executeIpo } from '../../src/engine/listed';
import { endCompany } from '../../src/engine/lifecycle';
import { executeAcquisition } from '../../src/engine/mna';
import { transfer } from '../../src/engine/ledger';
import { appointNewCeo } from '../../src/engine/people';
import { deserialize, serialize } from '../../src/engine/save';
import { MAX_STORY, recordStory } from '../../src/engine/story';
import { advanceDays } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { News, StoryKind, World } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkFund, mkPerson, mkWorld } from './helpers';

const textOf = (name: string) =>
  gunzipSync(readFileSync(new URL(`../fixtures/${name}.vgsave`, import.meta.url))).toString('utf8');

/** A company with one shareholder and some cash. */
function mkHeld(w: World, overrides = {}) {
  const c = mkCompany(w, { stage: 'growth', revenueM: 50_000_00, costsM: 40_000_00, employees: 100, ...overrides });
  issueShares(w, c.id, mkPerson(w).id, 1_000_000);
  transfer(w, WORLD, c.id, 100_000_000_00, 'seed');
  return c;
}

const kindsOf = (w: World, id: number) => (w.stories[id] ?? []).map((e) => e.kind);

describe('the story of a company', () => {
  it('notes a new CEO, with who it is', () => {
    const w = mkWorld(1);
    const c = mkHeld(w);
    w.day += 40;
    const ceo = appointNewCeo(w, c);
    expect(w.stories[c.id]).toEqual([{ day: w.day, kind: 'ceo', ref: ceo.id, label: null }]);
  });

  it('notes the listing', () => {
    const w = mkWorld(1);
    const c = mkHeld(w);
    executeIpo(w, c.id);
    expect(kindsOf(w, c.id)).toEqual(['ipo']);
  });

  it('notes in the buyer what it bought, and forgets the story of what is no more', () => {
    const w = mkWorld(1);
    const target = mkHeld(w, { stage: 'early', revenueM: 1_000_00, costsM: 700_00, employees: 9 });
    const buyer = mkHeld(w);
    recordStory(w, target.id, 'doubled');
    expect(executeAcquisition(w, target.id, buyer.id, 137)).toBe(true);
    expect(w.stories[buyer.id]).toEqual([{ day: w.day, kind: 'bought', ref: target.id, label: null }]);
    expect(w.stories[target.id]).toBeUndefined();
    expect(checkInvariants(w).filter((problem) => problem.includes('story'))).toEqual([]);
    w.stories[target.id] = [];
    expect(checkInvariants(w)).toContain(`story of company ${target.id}, which is not there`);
  });

  it('notes the fund that takes a company over, which lives on', () => {
    const w = mkWorld(1);
    const target = mkHeld(w, { stage: 'early', revenueM: 1_000_00, costsM: 700_00, employees: 9 });
    const fund = mkFund(w, { kind: 'pe' }).id;
    transfer(w, WORLD, fund, 1_000_000_000_00, 'seed');
    expect(executeAcquisition(w, target.id, fund, 137)).toBe(true);
    expect(w.stories[target.id]).toEqual([{ day: w.day, kind: 'takenOver', ref: fund, label: null }]);
  });

  it('forgets a company that fails', () => {
    const w = mkWorld(1);
    const c = mkHeld(w);
    recordStory(w, c.id, 'doubled');
    endCompany(w, c.id, 'bankrupt');
    expect(w.stories).toEqual({});
  });

  it('never grows beyond its length: the oldest of the least that happened goes first', () => {
    const w = mkWorld(1);
    const c = mkHeld(w);
    recordStory(w, c.id, 'ipo');
    recordStory(w, c.id, 'roundFailed');
    for (let i = 0; i < MAX_STORY + 5; i++) {
      w.day += 400;
      recordStory(w, c.id, i % 2 === 0 ? 'doubled' : 'ceo', { ref: 7 });
    }
    const story = w.stories[c.id]!;
    expect(story).toHaveLength(MAX_STORY);
    expect(story[0]!.kind).toBe('ipo');
    expect(story.some((e) => e.kind === 'roundFailed')).toBe(false);
    expect(story.at(-1)!.day).toBe(w.day);
    expect(story.map((e) => e.day)).toEqual([...story.map((e) => e.day)].sort((a, b) => a - b));
  });
});

/** The news that are part of a story, and what they are called there. */
const TOLD: Partial<Record<News['kind'], StoryKind>> = {
  roundClosed: 'round', roundFailed: 'roundFailed', ceoChanged: 'ceo', ipo: 'ipo', doubled: 'doubled',
};

describe('the stories of a whole world', () => {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: 5, scale: 0.2 });
  advanceDays(w, 500);

  it('hold every public event the log tells of the living companies, on its day', () => {
    let found = 0;
    for (const n of w.news) {
      const kind = TOLD[n.kind];
      if (kind === undefined || n.companyId === null || w.companies[n.companyId] === undefined) continue;
      const story = w.stories[n.companyId] ?? [];
      expect(story.some((e) => e.day === n.day && e.kind === kind), `${n.kind} of ${n.companyId} on ${n.day}`).toBe(true);
      found++;
    }
    expect(found).toBeGreaterThan(20);
  });

  it('give the rounds their number, start with those from before the game, and know when the listed were listed', () => {
    const all = Object.values(w.stories).flat();
    expect(all.some((e) => e.kind === 'round' && e.day < w.startDay && e.label !== null)).toBe(true);
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      const listings = kindsOf(w, id).filter((k) => k === 'ipo');
      expect(listings).toHaveLength(c.listed ? 1 : 0);
      // As many rounds as the company has closed, unless the story had to forget some.
      const rounds = kindsOf(w, id).filter((k) => k === 'round').length;
      if ((w.stories[id]?.length ?? 0) < MAX_STORY) expect(rounds).toBe(c.roundsClosed);
    }
  });

  it('are only of living companies, and survive a save', () => {
    expect(checkInvariants(w)).toEqual([]);
    expect(Object.keys(w.stories).every((id) => w.companies[Number(id)] !== undefined)).toBe(true);
    const again = deserialize(serialize(w));
    expect(again.stories).toEqual(w.stories);
  });
});

// Suspended until old saves open again: the migration is plan Task 2 of delivery 2A.
describe.skip('a save made before stories were kept (version 4, as published at 5237c85)', () => {
  const text = textOf('v4-5237c85');

  it('opens with the stories that can still be told from what it holds', () => {
    const raw = JSON.parse(text);
    expect(raw.version).toBe(4);
    expect(raw.stories).toBeUndefined();
    const w = deserialize(text);
    expect(checkInvariants(w)).toEqual([]);
    // Every listed company has been on the market since the public first held it.
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      if (!c.listed) continue;
      const listing = w.stories[id]!.filter((e) => e.kind === 'ipo');
      expect(listing).toEqual([{ day: w.heldSince[`${PUBLIC}:${id}`], kind: 'ipo', ref: null, label: null }]);
    }
    // What the log still remembers is in them.
    for (const n of raw.news as News[]) {
      const kind = TOLD[n.kind];
      if (kind === undefined || n.companyId === null || w.companies[n.companyId] === undefined) continue;
      expect(w.stories[n.companyId]!.some((e) => e.day === n.day && e.kind === kind)).toBe(true);
    }
    // And every company bought by one that lives on.
    for (const t of Object.values(w.tombstones)) {
      if (t.acquirerId === undefined || w.companies[t.acquirerId] === undefined) continue;
      expect(w.stories[t.acquirerId]).toContainEqual({ day: t.endedDay, kind: 'bought', ref: t.id, label: null });
    }
    for (const story of Object.values(w.stories)) {
      expect(story.length).toBeLessThanOrEqual(MAX_STORY);
      expect(story.map((e) => e.day)).toEqual([...story.map((e) => e.day)].sort((a, b) => a - b));
    }
  });

  it('never loses the listing of a company with more to tell than a story holds', () => {
    const raw = JSON.parse(text);
    const listed = Object.values<{ id: number; listed: boolean }>(raw.companies).find((c) => c.listed)!;
    const since: number = raw.heldSince[`${PUBLIC}:${listed.id}`];
    // Thirty changes of CEO told by the log, all after the listing.
    for (let i = 0; i < 30; i++) {
      raw.news.push({
        id: -1000 - i, day: since + 1 + i, kind: 'ceoChanged', companyId: listed.id, personId: raw.companies[listed.id].ceoId,
        data: { name: 'x' }, concernsPlayer: false,
      });
    }
    const story = deserialize(JSON.stringify(raw)).stories[listed.id]!;
    expect(story).toHaveLength(MAX_STORY);
    expect(story.filter((e) => e.kind === 'ipo')).toEqual([{ day: since, kind: 'ipo', ref: null, label: null }]);
    // The oldest changes of CEO went instead.
    expect(story.some((e) => e.kind === 'ceo' && e.day === since + 1)).toBe(false);
    expect(story.some((e) => e.kind === 'ceo' && e.day === since + 30)).toBe(true);
  });

  it('keeps what the player paid, and makes up no day for it', () => {
    const raw = JSON.parse(text);
    const w = deserialize(text);
    expect(w.player!.costBasis).toEqual(raw.player.costBasis);
    expect(Object.keys(w.player!.costBasis).length).toBeGreaterThan(8);
    expect(w.player!.costDay).toEqual({});
    expect(Object.keys(w.player!.bids)).toHaveLength(1);
  });

  it('goes on, and saves again as it is', () => {
    const w = deserialize(text);
    advanceDays(w, 200);
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  }, 60_000);
});
