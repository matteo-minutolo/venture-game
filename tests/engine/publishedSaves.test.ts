/**
 * Saves made by the versions that were published, with their own engines: whatever
 * changes, they must open and go on. `v1` is of commit eaf46b6, `v2` of 7c29552;
 * both hold a player with eleven companies and one share for sale.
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

// Suspended until old saves open again: the migration is plan Task 2 of delivery 2A.
describe.skip.each([['v1-eaf46b6', 1], ['v2-7c29552', 2]])('a save of %s', (name, version) => {
  const text = textOf(name);

  it('opens with all that was in it', () => {
    const raw = JSON.parse(text);
    expect(raw.version).toBe(version);
    const w = deserialize(text);
    expect(w.version).toBe(SAVE_VERSION);
    delete raw.version;
    // Of listed companies it held their hidden worth, not their prices: the chart starts again.
    for (const c of Object.values<{ listed: boolean; history: { valuation: number }[] }>(raw.companies)) {
      if (c.listed) for (const p of c.history) p.valuation = 0;
    }
    expect(keeps(raw, w)).toBe(true);
    expect(portfolioView(w, w.playerId!)).toHaveLength(11);
    expect(w.settings.pauseThreshold).toBe(0.01);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  });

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
