/** Rules of the tax that may be chosen (R241): each apart from the others, and none of them unless the pack says so. */
import { describe, expect, it } from 'vitest';
import { addMonths } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import type { TaxVariants } from '../../src/engine/estatePack';
import { duesOf, longHeld, stepTaxDueMonth, taxNeedOf, worthForTax } from '../../src/engine/estateTax';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf } from '../../src/engine/kin';
import { balance, transfer } from '../../src/engine/ledger';
import { letGoOfDead, rememberThoseWhoDied } from '../../src/engine/memory';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { termsOf } from '../../src/engine/reshape';
import { deserialize, serialize } from '../../src/engine/save';
import { buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Command, Id, World } from '../../src/engine/types';
import { mkEarning, mkHolding, mkPerson, mkWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
const RELIEF: TaxVariants = { relief: { part: 0.5, years: 5 } };
const yearsAgo = (w: World, n: number) => w.day - Math.ceil(n * 365.2425) - 3;

/** A relative of eighty who leaves so much of a company, and no cash, to two children, all of it to the first unless they are told otherwise. */
function scene(rules: TaxVariants, { stake = 700, holding = 0, equal = false, bought = 20 } = {}) {
  const w = withPlayer('medium', { world: mkWorld(9) }), me = w.playerId!;
  for (const sector of w.pack.sectors) sector.foundingRate = 0;
  Object.assign(w.pack.params.estate.tax, rules);
  const born = (age: number, parents: Id[]): Id => {
    const { id } = bringKin(w, { firstName: `Tizio${age}`, lastName: 'Rossi', sex: 'm', birthDay: yearsAgo(w, age), familyId: w.persons[me]!.familyId, kin: { parents, partners: [], children: [] } });
    for (const parent of parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
    return id;
  };
  const dead = born(80, []), one = born(50, [dead]), other = equal ? born(48, [dead]) : null, friend = mkPerson(w).id;
  const c = mkEarning(w, 20 * M);
  if (holding === 0) issueShares(w, c.id, dead, stake);
  issueShares(w, c.id, friend, 1_000 - stake);
  const h = holding === 0 ? null : mkHolding(w, { ceoId: dead, holders: [[dead, 1_000]], owns: [[c.id, 0.7]], cash: holding });
  // Theirs for long, unless it is said otherwise.
  for (const key in w.heldSince) w.heldSince[key] = yearsAgo(w, bought);
  if (h !== null) h.holding!.books.costDay[c.id] = yearsAgo(w, bought);
  const die = () => {
    w.persons[dead]!.deathDay = w.day;
    rememberThoseWhoDied(w, [dead]);
    return buryDead(w, dead);
  };
  return { w, dead, one, other, friend, c, h, die };
}
const heldOf = (w: World, id: Id) => w.taxDue.filter((due) => due.personId === id && due.held !== undefined).reduce((sum, { left }) => sum + left, 0);

describe('what waits for who commands', () => {
  it('is half of the tax on the company, and is owed no more once five years have gone by', () => {
    const plain = scene({}), [before] = plain.die(), { w, one, c, die } = scene(RELIEF), [part] = die();
    expect(before!.tax).toBeGreaterThan(5 * M);
    expect(plain.w.taxDue.some((due) => 'held' in due)).toBe(false);
    expect([heldOf(w, one), part!.tax, duesOf(w, one)]).toEqual([Math.floor(before!.tax / 2), Math.ceil(before!.tax / 2), Math.ceil(before!.tax / 2)]);
    expect(taxNeedOf(w, one)!.left).toBe(part!.tax);
    letGoOfDead(w, [w.taxDue[0]!.fromId]);
    expect(checkInvariants(deserialize(serialize(w))).filter((problem) => problem.includes('tax'))).toEqual([]);
    transfer(w, WORLD, one, 200 * M, 'seed');
    const cash = balance(w, one);
    for (let month = 0; month < 61; month++) {
      w.day = addMonths(w.day, 1);
      stepTaxDueMonth(w);
    }
    expect([w.taxDue.filter(({ personId }) => personId === one), cash - balance(w, one), c.shares[one]]).toEqual([[], part!.tax, 700]);
  });

  it('is due from the month in which they do not command any more, whether they have sold or their shares have come to weigh less', () => {
    for (const how of ['sold', 'fewer'] as const) {
      const { w, one, friend, c, die } = scene(RELIEF), waits = (die(), heldOf(w, one));
      w.day = addMonths(w.day, 58);
      stepTaxDueMonth(w);
      expect(heldOf(w, one)).toBe(waits);
      if (how === 'sold') transferShares(w, c.id, one, friend, 250);
      else issueShares(w, c.id, friend, 2_000);
      w.day = addMonths(w.day, 1);
      stepTaxDueMonth(w);
      expect(heldOf(w, one)).toBe(0);
      expect(w.taxDue.find((due) => due.left === waits)).toMatchObject({ personId: one, parts: 5, nextDay: addMonths(w.day, 12) });
    }
  });

  it('is nothing for who has half of it or less, nor for who has the votes of others by a pact', () => {
    const { w, one, other, c, die } = scene(RELIEF, { equal: true });
    die();
    expect([c.shares[one], c.shares[other!], heldOf(w, one), heldOf(w, other!)]).toEqual([350, 350, 0, 0]);
    w.pacts[1] = { id: 1, companyId: c.id, leadId: one, memberIds: [one, other!].sort((a, b) => a - b), since: w.day, until: w.day + 1_000 };
    const less = scene(RELIEF, { stake: 500 });
    less.die();
    expect(heldOf(less.w, less.one)).toBe(0);
  });

  it('is nothing on what was bought less than five years before, in a holding of long ago too', () => {
    for (const holding of [0, 1 * M]) for (const bought of [4, 6]) {
      const { w, one, die } = scene(RELIEF, { holding, bought });
      die();
      expect(heldOf(w, one) > 0).toBe(bought === 6);
    }
  });

  it('is by how long the companies were theirs, whatever is done to the holdings on the eve: put in a new one, in an old one, or two made one', () => {
    const w = withPlayer('large'), me = w.playerId!;
    w.pack.params.estate.tax.relief = RELIEF.relief;
    transfer(w, WORLD, me, 500 * M, 'seed');
    const firm = (years: number): Id => {
      const c = mkEarning(w, 20 * M);
      issueShares(w, c.id, me, 1_000);
      Object.assign(w.player!.costBasis, { [c.id]: 1 * M });
      w.player!.costDay[c.id] = w.heldSince[`${me}:${c.id}`] = yearsAgo(w, years);
      return c.id;
    };
    const run = (cmd: Command): void => expect(applyCommand(w, cmd), JSON.stringify(cmd)).toEqual(expect.objectContaining({ ok: true }));
    const found = (name: string, ids: Id[]): Id => {
      run({ c: 'foundHolding', name, capital: 10 * M, shares: ids.map((id) => [id, 1_000]), logo: null });
      return w.holdingIds.at(-1)!;
    };
    const [old, bought, other, late] = [firm(30), firm(1), firm(20), firm(2)] as [Id, Id, Id, Id];
    expect([...longHeld(w, me)].sort()).toEqual([old, other]);
    const [one, two] = [found('Quercia', [old]), found('Olmo', [other, late])];
    // What is old stays so in a holding of today; what is new does not become old in it.
    expect([...longHeld(w, me)].sort()).toEqual([old, other]);
    for (const id of [one, two]) w.heldSince[`${me}:${id}`] = yearsAgo(w, 12);
    run({ c: 'contribute', holdingId: one, companyId: bought, shares: 1_000, newShares: termsOf(w, one, bought, 1_000, me) });
    expect([...longHeld(w, me)].sort()).toEqual([old, other]);
    run({ c: 'mergeHoldings', fromId: one, intoId: two });
    expect([w.companies[one], w.companies[two]!.shares[me]! > 0, [...longHeld(w, me)].sort()]).toEqual([undefined, true, [old, other]]);
    // Taken out again it is as it was too.
    run({ c: 'handUp', holdingId: two, companyId: bought, shares: 1_000 });
    expect([...longHeld(w, me)].sort()).toEqual([old, other]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('of a holding is only what the companies in it are worth, and never its cash; nor what a company has in hand and does not work with', () => {
    const rich = scene(RELIEF, { holding: 100 * M }), [part] = rich.die(), all = worthForTax(rich.w, rich.h!.id, 1_000), inside = worthForTax(rich.w, rich.c.id, rich.c.shares[rich.h!.id]!);
    const waits = heldOf(rich.w, rich.one), tax = part!.tax + waits;
    expect(waits / tax).toBeCloseTo(0.5 * inside / all, 3);
    const [plain, stuffed] = [0, 100 * M].map((cash) => {
      const s = scene(RELIEF);
      transfer(s.w, WORLD, s.c.id, cash, 'seed');
      s.die();
      return heldOf(s.w, s.one);
    }) as [number, number];
    expect(stuffed).toBeLessThanOrEqual(1.35 * plain);
  });
});

it('ten parts for a tax that is more than a tenth of what was received, and five for a lighter one', () => {
  const heavy = scene({ long: { years: 10, over: 0.1 } }), light = scene({ long: { years: 10, over: 0.5 } });
  heavy.die();
  light.die();
  expect([heavy.w.taxDue.map(({ parts }) => parts), light.w.taxDue.map(({ parts }) => parts)]).toEqual([[10], [5]]);
  expect(checkInvariants(heavy.w).filter((problem) => problem.includes('tax'))).toEqual([]);
});

it('the tax counts as what the shares have cost, and never beyond what they are worth', () => {
  const costAfter = (rules: TaxVariants, cost: number) => {
    const s = scene(rules);
    setExtra(s.w.persons[s.dead]!, 'basis', { [s.c.id]: cost });
    const [part] = s.die();
    return { cost: s.w.persons[s.one]!.basis![s.c.id]!, tax: part!.tax, worth: worthForTax(s.w, s.c.id, 700) };
  };
  expect(costAfter({}, 1 * M).cost).toBe(1 * M);
  const added = costAfter({ addsToCost: 'tax' }, 1 * M);
  expect(added.cost).toBe(1 * M + added.tax);
  expect(costAfter({ addsToCost: 'tax' }, added.worth - 100).cost).toBe(added.worth);
  expect(costAfter({ addsToCost: 'worth' }, 1 * M).cost).toBe(added.worth);
});
