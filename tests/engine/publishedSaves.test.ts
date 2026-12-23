/**
 * Saves made by the versions that were published, with their own engines: whatever
 * changes, they must open and go on. `v1` is of commit eaf46b6, `v2` of 7c29552:
 * both hold a player with eleven companies and one share for sale. `v4` is of 5237c85,
 * the last of layer 1, and `v5` of f7bf1d2, the last before companies had a team.
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { checkInvariants } from '../../src/engine/invariants';
import { applyCommand } from '../../src/engine/player';
import { deserialize, SAVE_VERSION, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { portfolioView } from '../../src/engine/views';

const textOf = (name: string) =>
  gunzipSync(readFileSync(new URL(`../fixtures/${name}.vgsave`, import.meta.url))).toString('utf8');

/** Whether everything in `old` is still there with the same value in `now`, which may have more. */
function keeps(old: unknown, now: unknown): boolean {
  if (typeof old !== 'object' || old === null) return Object.is(old, now);
  if (typeof now !== 'object' || now === null) return false;
  return Object.entries(old).every(([key, value]) => keeps(value, (now as Record<string, unknown>)[key]));
}

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
/** The posts of a save of before, as they are kept now: by person, each with no area. */
const postsOf = (roles: any[]) => roles
  .map((r) => ({ ...r, area: null }))
  .sort((a, b) => a.personId - b.personId || a.companyId - b.companyId);

describe.each([
  ['v1-eaf46b6', 1, 11], ['v2-7c29552', 2, 11], ['v4-5237c85', 4, 14], ['v5-f7bf1d2', 5, 1],
])('a save of %s', (name, version, held) => {
  const text = textOf(name);

  it('opens with all that was in it', () => {
    const raw = JSON.parse(text);
    expect(raw.version).toBe(version);
    const w = deserialize(text);
    expect(w.version).toBe(SAVE_VERSION);
    delete raw.version;
    if (version < 4) {
      // Of listed companies it held their hidden worth, not their prices: the chart starts again.
      for (const c of Object.values<any>(raw.companies)) {
        if (c.listed) for (const p of c.history) p.valuation = 0;
      }
    }
    // Posts are kept by person now: the same ones, each with no area.
    expect(Object.values(w.roles).flat()).toEqual(postsOf(raw.roles));
    delete raw.roles;
    // Fame was 0 for everybody and nothing read it: the living have one now.
    for (const p of Object.values<any>(raw.persons)) {
      expect(p.repIndustry).toBe(0);
      if (p.deathDay === null) delete p.repIndustry;
    }
    // Opening it brings people open to a post, about one for every two companies, for the
    // companies to hire from: new people, who are nobody's relatives and hold nothing. Making
    // them draws from the generator and takes ids.
    const newcomers = Object.keys(w.persons).map(Number).filter((id) => raw.persons[id] === undefined);
    expect(newcomers).toEqual(w.talent);
    expect(newcomers).toHaveLength(Math.ceil(w.pack.params.team.talentPerCompany * w.companyIds.length));
    for (const id of newcomers) {
      expect(id).toBeGreaterThanOrEqual(raw.nextId);
      expect([w.cash[id], w.holdings[id], w.roles[id]]).toEqual([undefined, undefined, undefined]);
    }
    delete raw.rng;
    delete raw.nextId;
    expect(keeps(raw, w)).toBe(true);
    expect(portfolioView(w, w.playerId!)).toHaveLength(held);
    expect(w.settings.pauseThreshold).toBe(0.01);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  });

  // Later games have a price of the name: how they go on is in migrationTeam.test.ts.
  if (version > 2) return;

  it('goes on with the economy it began with, where names cost nothing', () => {
    const w = deserialize(text);
    const { params } = structuredClone(w.pack);
    advanceDays(w, 400);
    expect(checkInvariants(w)).toEqual([]);
    expect(w.pack.params).toEqual(params);
    expect(w.companyIds.every((id) => w.companies[id]!.nameFactor === 1)).toBe(true);
    const { listings } = w.player!;
    for (const id of Object.keys(listings).map(Number)) {
      expect(applyCommand(w, { c: 'cancelListing', listingId: id })).toEqual({ ok: true });
    }
  }, 30_000);
});
/* eslint-enable @typescript-eslint/no-explicit-any */
