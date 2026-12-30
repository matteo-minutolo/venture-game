/** Games of version 15 as it was published, when nobody could be looked for by name yet: they go on as they did, and the search works in them all the same. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../src/engine/commands';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { salaryFor } from '../../src/engine/pay';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { deserialize, SAVE_VERSION, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { World } from '../../src/engine/types';
import { soughtView } from '../../src/engine/views';
import type { SoughtQuery } from '../../src/engine/viewTypes';
import { estateMovesOf, fingerprintOf15, playOn, soughtMovesOf, unknownToAll } from './playOn';

/** Made with `scripts/make-old-save.ts … estate` by the engine of version 15 as it was published (9d68d9a). */
const text = gunzipSync(readFileSync(new URL('../fixtures/v15-9d68d9a.vgsave', import.meta.url))).toString('utf8');

it('opens as it was, with nothing added', () => {
  const w = deserialize(text);
  expect(w.pack.params.search).toBeUndefined();
  // But for the great families, which came with version 16 (see migrationHouses.test.ts), and public life with version 17 (migrationPublicLife.test.ts).
  const again = JSON.parse(serialize(unknownToAll(w))) as Partial<World>, before = JSON.parse(text) as World;
  for (const part of ['houses', 'houseTies', 'houseNews', 'nextHouseKinId'] as const) delete again[part];
  delete (again.player as Partial<World['player'] & object>).publicLife;
  expect({ ...again, version: 15 }).toEqual({ ...before, pack: { ...before.pack, lifeEvents: [...before.pack.lifeEvents, ...PUBLIC_CARDS_FOR_OLD_GAMES], params: { ...before.pack.params, houses: w.pack.params.houses, publicLife: w.pack.params.publicLife } } });
});

/** What the published engine makes of it, with a player who works, founds, has a family and holdings and sees to what they leave: with no reload and with one every 97 days. */
// But for the dividends of what the player leads, one in each calendar year since the owner asked for it: with twelve months between two it was 4f54e743….
const EXPECTED = '9b332897da9b46f8c1eb656f5e2e1b4efe495d791a26d4cffa10add442d838c7';

it.each([null, 97])('goes on for 800 days as with its own engine, opened again every so many days: %s', (reloadEvery) => {
  const { w, answers } = playOn({ deserialize, serialize, advanceDays, applyCommand }, text, 800, reloadEvery, undefined, estateMovesOf);
  expect(checkInvariants(w)).toEqual([]);
  expect(fingerprintOf15(w)).toBe(EXPECTED);
  expect(answers).toMatchObject({ 'court ok': 52, 'give ok': 8, 'writeWill ok': 1, 'leavePact ok': 1, 'handUp ok': 1, 'castVote ok': 12 });
}, 120_000);

it('somebody found in it leads a company of the player on the terms shown, and goes on being paid so once saved and opened again', () => {
  const w = deserialize(text), me = w.playerId!;
  transfer(w, WORLD, me, 5_000_000_00, 'seed');
  const led = w.companyIds.filter((id) => w.companies[id]!.ceoId === me);
  const asked = (companyId: number): SoughtQuery => ({ post: { kind: 'ceo', companyId }, among: 'market', name: '', sort: 'pay', onlyComing: true, offset: 0, limit: 100 });
  const found = led.flatMap((id) => {
    const page = soughtView(w, me, asked(id));
    return page.road !== 'atOnce' ? [] : page.rows.filter(({ person, payM }) => payM > salaryFor(w, w.companies[id]!, person.id, 'ceo')).map((row) => ({ id, row }));
  });
  const { id, row } = found[0]!;
  expect(applyCommand(w, { c: 'proposeMotion', companyId: id, kind: 'replaceCeo', personId: row.person.id, payM: row.payM, sharesPermille: row.sharesPermille })).toEqual({ ok: true });
  const c = w.companies[id]!;
  expect([c.ceoId, c.ceoPayM, c.ceoAsked]).toEqual([row.person.id, row.payM, row.payM]);
  expect(w.pack.params.search).toBeUndefined();
  const again = deserialize(serialize(w));
  for (const world of [w, again]) advanceDays(world, 100);
  expect(serialize(again)).toBe(serialize(w));
  expect(again.companies[id]).toMatchObject({ ceoId: row.person.id, ceoPayM: row.payM, ceoAsked: row.payM });
  expect(checkInvariants(again)).toEqual([]);
});

describe('a game of version 15 in which people were sought already', () => {
  /** Made with `scripts/make-old-save.ts … search` by the engine that was published with the search (31540167): somebody found by name leads a company of the player, another works in one they lead. */
  const sought = gunzipSync(readFileSync(new URL('../fixtures/v15-ricerca.vgsave', import.meta.url))).toString('utf8');

  it('keeps who was found by name, what they were promised and who of the real names is a hired manager', () => {
    const w = deserialize(sought), before = JSON.parse(sought) as World;
    const [led, own] = Object.values(w.companies).filter(({ id }) => w.player!.founded?.[id] !== undefined);
    expect([led!.ceoAsked, led!.ceoPayM]).toEqual([before.companies[led!.id]!.ceoAsked, before.companies[led!.id]!.ceoAsked]);
    expect(led!.ceoAsked).toBeGreaterThan(0);
    expect(own!.execs.finance).toMatchObject({ sought: true, chosen: true });
    expect(w.identities!.hired).toHaveLength(6);
    expect(w.identities).toEqual(before.identities);
    expect(w.pack.params.search).toEqual(before.pack.params.search);
    expect(w.pack.params.bonds.ties.byTime).toEqual(before.pack.params.bonds.ties.byTime);
    expect(w.version).toBe(SAVE_VERSION);
    expect(checkInvariants(w)).toEqual([]);
  });

  /** What the published engine makes of it, with a player who sees often those they know. */
  const AS_PUBLISHED = 'c6a1242b7239b109a49182ab4812dd76ebae4b9a0411e77a076f2c9dbaf350cc';

  it.each([null, 97])('goes on for 800 days as with its own engine, opened again every so many days: %s', (reloadEvery) => {
    const { w, answers } = playOn({ deserialize, serialize, advanceDays, applyCommand }, sought, 800, reloadEvery, undefined, soughtMovesOf);
    expect(checkInvariants(w)).toEqual([]);
    // Who worked in the one the player led has come to lead it, on the terms they asked.
    const [own, exec] = Object.values(deserialize(sought).companies).flatMap((c) => (c.execs.finance?.sought ? [c.id, c.execs.finance.personId] : []));
    expect(w.careers[exec!]).toEqual(expect.arrayContaining([expect.objectContaining({ companyId: own, kind: 'ceo' })]));
    expect(fingerprintOf15(w)).toBe(AS_PUBLISHED);
    expect(answers).toMatchObject({ 'approach ok': 10 });
  }, 120_000);
});
