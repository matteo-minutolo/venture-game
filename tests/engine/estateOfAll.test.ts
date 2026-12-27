/** What everybody in the world leaves, and not only who is of a great family, divided and taxed where `estate.reach` is `world` (Task 24b): in a commit of its own, to be taken out if the world does not bear it. */
import { describe, expect, it } from 'vitest';
import { companiesOf, issueShares } from '../../src/engine/captable';
import { estateRules, stepTaxDueMonth, taxOnEstate, worthForTax } from '../../src/engine/estateTax';
import { checkInvariants } from '../../src/engine/invariants';
import { isFamilyKinId } from '../../src/engine/kinIds';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { letGoOfDead, rememberThoseWhoDied } from '../../src/engine/memory';
import { createPerson, settleDeath } from '../../src/engine/people';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDays, buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Cents, Id, World } from '../../src/engine/types';
import { addFamily, mkEarning, mkInvestor, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
const sum = (all: readonly number[]) => all.reduce((total, one) => total + one, 0);
/** A world in which only the people of the test have anything, and it goes by the rules for everybody, or for great families alone. */
function world(reach: 'world' | 'houses' = 'world'): World {
  const w = mkWorld(9);
  for (const sector of w.pack.sectors) sector.foundingRate = 0;
  w.pack.params.estate.reach = reach;
  w.day += 1;
  return w;
}
const give = (w: World, id: Id, cash: Cents) => transfer(w, WORLD, id, cash, 'seed');
const aged = (w: World, id: Id, years: number) => void (w.persons[id]!.birthDay = w.day - Math.ceil(years * 365.2425) - 3);
const die = (w: World, id: Id) => {
  w.persons[id]!.deathDay = w.day;
  rememberThoseWhoDied(w, [id]);
  const parts = buryDead(w, id);
  letGoOfDead(w, [id]);
  return parts;
};

describe('where everybody is under the rules', () => {
  it('whoever has the same surname and no more is written has it all, as before, and is taxed for it', () => {
    const w = world(), old = mkPerson(w), young = mkPerson(w, { familyId: old.familyId }), other = mkPerson(w, { familyId: old.familyId });
    aged(w, old.id, 80);
    aged(w, young.id, 50);
    aged(w, other.id, 40);
    const c = mkEarning(w, 5 * M), stranger = mkPerson(w).id;
    issueShares(w, c.id, old.id, 600);
    issueShares(w, c.id, stranger, 400);
    give(w, old.id, 80 * M);
    const worth = 80 * M + worthForTax(w, c.id, 600), tax = taxOnEstate(w.pack.params.estate.tax, [worth]), before = totalCash(w);
    const plain = structuredClone(w);
    expect(die(w, old.id)).toMatchObject([{ personId: young.id, cash: 80 * M, value: worth, tax }]);
    expect([balance(w, young.id) - sum(w.taxDue.map(({ left }) => left)), c.shares[young.id], companiesOf(w, other.id)]).toEqual([80 * M - tax, 600, []]);
    expect(totalCash(w)).toBe(before);
    expect(checkInvariants(w)).toEqual([]);
    // With great families alone nothing is asked of them.
    plain.pack.params.estate.reach = 'houses';
    expect(die(plain, old.id)).toEqual([]);
    expect(balance(plain, young.id)).toBe(80 * M);
  });

  it('who comes after them is who came before the rules: nobody else is made up, and the world draws as much as it did', () => {
    for (const cash of [1_00, 900 * M]) {
      const both = (['world', 'houses'] as const).map((reach) => {
        const w = world(reach), alone = mkPerson(w), c = mkEarning(w, 5 * M);
        aged(w, alone.id, 80);
        if (cash > M) issueShares(w, c.id, alone.id, 1_000);
        else issueShares(w, c.id, mkPerson(w).id, 1_000);
        give(w, alone.id, cash);
        w.persons[alone.id]!.deathDay = w.day;
        settleDeath(w, alone.id);
        expect([balance(w, alone.id), companiesOf(w, alone.id)]).toEqual([0, []]);
        return { rng: w.rng, nextId: w.nextId, people: Object.keys(w.persons), holders: Object.keys(c.shares) };
      });
      expect(both[0]).toEqual(both[1]);
      expect(both[0]!.holders.some((id) => isFamilyKinId(Number(id)))).toBe(false);
    }
  });

  it('small estates pay nothing; a real name nothing either; and an heir goes on looking for companies', () => {
    const w = world(), old = mkPerson(w), young = mkPerson(w, { familyId: old.familyId });
    mkInvestor(w, old.id);
    give(w, old.id, 900_000_00);
    die(w, old.id);
    expect([balance(w, young.id), w.taxDue, w.investorProfiles[young.id]?.holderId]).toEqual([900_000_00, [], young.id]);
    give(w, young.id, 90 * M);
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [young.id], familyIds: [young.familyId], drawnNames: {}, taken: { companies: [], people: [] } };
    expect(estateRules(w, young)).toBeNull();
    const heir = mkPerson(w, { familyId: young.familyId });
    die(w, young.id);
    expect(balance(w, heir.id)).toBe(90 * M + 900_000_00);
  });

  it('nor does who has only the surname of a real person: it goes to who would have had it before, and nobody has to sell for it', () => {
    const w = world(), old = mkPerson(w), young = mkPerson(w, { familyId: old.familyId }), stranger = createPerson(w);
    aged(w, old.id, 80);
    aged(w, young.id, 50);
    const c = mkEarning(w, 20 * M);
    issueShares(w, c.id, old.id, 1_000);
    give(w, old.id, 10 * M);
    const plain = structuredClone(w);
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [], familyIds: [old.familyId], drawnNames: {}, taken: { companies: [], people: [] } };
    expect([old, young, stranger].map((one) => estateRules(w, one) !== null)).toEqual([false, false, true]);
    expect(die(w, old.id)).toEqual([]);
    expect([balance(w, young.id), c.shares[young.id], w.taxDue]).toEqual([10 * M, 1_000, []]);
    expect(checkInvariants(w)).toEqual([]);
    // With an invented name they would pay, and owe the rest.
    die(plain, old.id);
    expect(plain.taxDue).toMatchObject([{ personId: young.id }]);
  });

  it('who cannot pay sells nothing at half price to a relative of the player, who has the money: it waits', () => {
    const w = withPlayer('medium', { world: world() }), me = w.playerId!, { spouse } = addFamily(w);
    w.pack.params.estate.reach = 'world';
    w.day += 1;
    w.investorProfiles = {};
    const old = createPerson(w), young = createPerson(w, { familyId: old.familyId }), poor = createPerson(w);
    aged(w, old.id, 80);
    aged(w, young.id, 50);
    const c = mkEarning(w, 20 * M);
    for (const [id, shares] of [[old.id, 600], [me, 1], [spouse, 9], [poor.id, 390]] as const) issueShares(w, c.id, id, shares);
    give(w, spouse, 5_000 * M);
    die(w, old.id);
    expect(w.taxDue).toMatchObject([{ personId: young.id }]);
    w.taxDue[0]!.nextDay = w.day;
    stepTaxDueMonth(w);
    expect([young.id, me, spouse].map((id) => c.shares[id])).toEqual([600, 1, 9]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('who cannot pay sells in the months that follow, and in the end owes nothing', () => {
    const w = world(), old = mkPerson(w), young = mkPerson(w, { familyId: old.familyId });
    const c = mkEarning(w, 20 * M), rich = mkPerson(w).id;
    issueShares(w, c.id, old.id, 600);
    issueShares(w, c.id, rich, 400);
    give(w, rich, 5_000 * M);
    die(w, old.id);
    expect(w.taxDue).toMatchObject([{ personId: young.id, parts: w.pack.params.estate.tax.years }]);
    const before = totalCash(w);
    for (const id of [young.id, rich]) aged(w, id, 30);
    advanceDays(w, (w.pack.params.estate.tax.years + 1) * 366);
    expect(w.taxDue.filter(({ personId }) => personId === young.id)).toEqual([]);
    expect(totalCash(w)).toBe(before);
    expect(checkInvariants(w)).toEqual([]);
  }, 120_000);
});

it('a world where everybody is taxed holds together for forty years, and opens again as it was', () => {
  const w = smallWorld(31, 0.1);
  w.pack.params.estate.reach = 'world';
  const before = totalCash(w);
  let taxed = 0;
  for (let year = 0; year < 40; year++) {
    advanceDays(w, 365);
    expect(checkInvariants(w), `year ${year}`).toEqual([]);
    expect(totalCash(w)).toBe(before);
    taxed += w.taxDue.length;
  }
  expect(taxed).toBeGreaterThan(0);
  expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
}, 300_000);
