/** What somebody leaves: who has it, the tax on it and how it is paid; to the cent and to the share, and so that nobody gains by dying (Task 14, R224). */
import { describe, expect, it } from 'vitest';
import { onProceeds, onPurchase } from '../../src/engine/books';
import { addMonths } from '../../src/engine/calendar';
import { companiesOf, issueShares, transferShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { divide, whoHasTheRest } from '../../src/engine/estate';
import { estateRules, stepTaxDueMonth, taxOn, taxOnGift, taxParts, worthForTax } from '../../src/engine/estateTax';
import { publicWorth } from '../../src/engine/fairPrice';
import { giftTerms } from '../../src/engine/gifts';
import { beginWedding, livingCostM } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf, relationOf } from '../../src/engine/kin';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { payDividend } from '../../src/engine/lifecycle';
import { letGoOfDead, rememberThoseWhoDied } from '../../src/engine/memory';
import { bringKin, settleDeath } from '../../src/engine/people';
import { changeAtOnce, termsToday } from '../../src/engine/reshape';
import { applyCommand } from '../../src/engine/player';
import { openRound } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { buryDead } from '../../src/engine/tick';
import { PUBLIC, RESHAPES, WORLD } from '../../src/engine/types';
import type { Cents, EstatePart, Id, ReshapeWhat, World } from '../../src/engine/types';
import { mkCompany, mkEarning, mkHolding, mkInvestor, mkPerson, mkWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
const yearsAgo = (w: World, n: number) => w.day - Math.ceil(n * 365.2425) - 3;
const sum = (all: readonly number[]) => all.reduce((total, one) => total + one, 0);
/** Somebody of so many years, a child of those. */
function born(w: World, age: number, parents: Id[] = []): Id {
  const familyId = parents.length === 0 ? null : w.persons[w.playerId!]!.familyId;
  const { id } = bringKin(w, { firstName: `Tizio${age}`, lastName: 'Rossi', sex: 'm', birthDay: yearsAgo(w, age), familyId, kin: { parents, partners: [], children: [] } });
  for (const parent of parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
  return id;
}
/** Two people married for so many years. */
function wed(w: World, a: Id, b: Id, years: number): void {
  beginWedding(w, a, b);
  for (const id of [a, b]) w.persons[id]!.wed!.day = yearsAgo(w, years);
}
/** A player of sixty with their parents and nobody else, in a world where no company is founded; they have nothing. */
function alone(seed = 9) {
  const w = withPlayer('medium', { world: mkWorld(seed) });
  for (const sector of w.pack.sectors) sector.foundingRate = 0;
  const me = w.playerId!;
  const [mother, father] = kinOf(w, me).parents as [Id, Id];
  for (const id of [me, mother, father]) w.persons[id]!.birthDay -= 25 * 365;
  for (const id of [me, mother, father]) if (balance(w, id) > 0) transfer(w, id, WORLD, balance(w, id), 'seed');
  return { w, me, mother, father };
}
const give = (w: World, id: Id, cash: Cents) => transfer(w, WORLD, id, cash, 'seed');
/** They die today, and what each has had. */
function die(w: World, id: Id): EstatePart[] {
  w.persons[id]!.deathDay = w.day;
  rememberThoseWhoDied(w, [id]);
  return buryDead(w, id);
}
/** What does not hold together, once the dead are let go as at the end of every day; but for who is played, whom nobody follows yet (Task 16). */
function problems(w: World): string[] {
  const copy = structuredClone(w), me = copy.playerId!, isGone = copy.persons[me]!.deathDay !== null;
  letGoOfDead(copy, Object.values(copy.persons).filter(({ id, deathDay }) => deathDay !== null && id !== me).map(({ id }) => id));
  return checkInvariants(copy).filter((problem) => !isGone || !/player|person \d+ keeps|will of|married|house \d+: led by/.test(problem));
}
const cashOf = (parts: readonly EstatePart[], id: Id) => parts.find(({ personId }) => personId === id)?.cash ?? 0;
/** A company of which those hold so much, worth something to everybody. */
function firm(w: World, holders: [Id, number][], revenueM = 1 * M) {
  const c = mkEarning(w, revenueM);
  for (const [id, shares] of holders) issueShares(w, c.id, id, shares);
  return c;
}

describe('who has what, without a will', () => {
  /** What each of them has of three hundred thousand that the dead had. */
  const split = (w: World, dead: Id, ...ids: Id[]) => {
    give(w, dead, 300_000_00);
    const parts = die(w, dead);
    expect(sum(parts.map(({ cash }) => cash))).toBe(300_000_00);
    return ids.map((id) => cashOf(parts, id));
  };

  it('who they were married to and the children have equal parts, after ten years or with children together', () => {
    const { w } = alone();
    const [a, b] = [born(w, 60), born(w, 58)];
    wed(w, a, b, 2);
    const [one, other] = [born(w, 30, [a, b]), born(w, 28, [a, b])];
    expect(split(w, a, b, one, other)).toEqual([100_000_00, 100_000_00, 100_000_00]);
    const long = alone().w, [c, d] = [born(long, 60), born(long, 58)];
    const mine = born(long, 30, [c]);
    wed(long, c, d, 11);
    expect(split(long, c, d, mine)).toEqual([150_000_00, 150_000_00]);
  });

  it('before that a tenth of it for each year, and the rest to the others by blood', () => {
    const { w } = alone();
    const [a, b] = [born(w, 60), born(w, 58)];
    const one = born(w, 30, [a]);
    wed(w, a, b, 3);
    // Half is an equal part: three tenths of it.
    expect(split(w, a, b, one)).toEqual([45_000_00, 255_000_00]);
    const { w: other } = alone();
    const [mother, child, spouse] = [born(other, 80), 0, born(other, 40)];
    void child;
    const dead = born(other, 45, [mother]);
    wed(other, dead, spouse, 3);
    expect(split(other, dead, spouse, mother)).toEqual([90_000_00, 210_000_00]);
  });

  it('the part of a child who has died goes to theirs; one who has left nobody counts for nothing', () => {
    const { w } = alone();
    const a = born(w, 80);
    const [one, gone, childless] = [born(w, 50, [a]), born(w, 48, [a]), born(w, 46, [a])];
    const [x, y] = [born(w, 20, [gone]), born(w, 9, [gone])];
    for (const id of [gone, childless]) die(w, id);
    expect(split(w, a, one, x, y)).toEqual([150_000_00, 75_000_00, 75_000_00]);
  });

  it('with none of these the parents, then brothers and sisters with the children of who has died, and at last whoever is nearest', () => {
    const { w } = alone();
    const [mother, father] = [born(w, 80), born(w, 82)];
    const [dead, brother, gone] = [born(w, 50, [mother, father]), born(w, 48, [mother, father]), born(w, 46, [mother])];
    const niece = born(w, 20, [gone]);
    die(w, gone);
    const later = structuredClone(w);
    expect(split(w, dead, mother, father, brother, niece)).toEqual([150_000_00, 150_000_00, 0, 0]);
    die(later, mother);
    die(later, father);
    expect(split(later, dead, brother, niece)).toEqual([150_000_00, 150_000_00]);
    const uncle = born(later, 79, []);
    // Of the same family and no more is written.
    expect(relatedAlone(later, uncle)).toEqual([]);
  });
  const relatedAlone = (w: World, id: Id) => {
    w.persons[id]!.deathDay = w.day;
    return divide(w, id);
  };

  it('somebody who dies the same day has nothing of it, in whichever order they are buried', () => {
    for (const first of [0, 1]) {
      const { w } = alone();
      const [a, b] = [born(w, 80), born(w, 79)];
      wed(w, a, b, 40);
      const child = born(w, 40, [a, b]);
      give(w, a, 10_000_00);
      give(w, b, 5_000_00);
      for (const id of [a, b]) w.persons[id]!.deathDay = w.day;
      rememberThoseWhoDied(w, [a, b]);
      for (const id of first === 0 ? [a, b] : [b, a]) buryDead(w, id);
      expect([balance(w, a), balance(w, b), balance(w, child)]).toEqual([0, 0, 15_000_00]);
    }
  });

  it('what does not divide goes to the eldest child of age', () => {
    const { w } = alone();
    const a = born(w, 80);
    const [small, one, other] = [born(w, 9, [a]), born(w, 40, [a]), born(w, 38, [a])];
    give(w, a, 1_00);
    const c = firm(w, [[a, 5], [mkPerson(w).id, 95]]);
    const parts = die(w, a);
    expect([one, other, small].map((id) => cashOf(parts, id))).toEqual([34, 33, 33]);
    expect([one, other, small].map((id) => c.shares[id])).toEqual([3, 1, 1]);
    expect(problems(w)).toEqual([]);
  });

  it('a will says who has what; what it forgets, or cannot be any more, goes as if there were none', () => {
    const { w, me } = alone();
    const [one, other, gone] = [born(w, 30, [me]), born(w, 28, [me]), born(w, 26, [me])];
    const [c, d] = [firm(w, [[me, 1_000], [mkPerson(w).id, 500]]), firm(w, [[me, 90], [mkPerson(w).id, 500]])];
    die(w, gone);
    give(w, me, 100_000_00);
    w.wills[me] = { day: w.day, heirId: other, shares: { [c.id]: [[other, 600], [gone, 400]] }, cash: [[one, 250], [other, 750]], rest: [] };
    const parts = divide(w, me);
    // The first of them is who the will says; two fifths of the first company go by halves.
    expect(parts.map(({ personId }) => personId)).toEqual([other, one]);
    expect(parts.map(({ cash }) => cash)).toEqual([75_000_00, 25_000_00]);
    expect(parts.map(({ shares }) => Object.fromEntries(shares))).toEqual([{ [c.id]: 800, [d.id]: 45 }, { [c.id]: 200, [d.id]: 45 }]);
    // `rest` is of what is not named; not of what was left to somebody who is no more.
    w.wills[me].rest = [[one, 1000]];
    expect(divide(w, me).map(({ shares }) => Object.fromEntries(shares))).toEqual([{ [c.id]: 800 }, { [c.id]: 200, [d.id]: 90 }]);
  });
});

describe('what comes to who is played (R224)', () => {
  /** What the player has of it. */
  const mine = (w: World, dead: Id) => {
    give(w, dead, 90_000_00);
    return cashOf(die(w, dead), w.playerId!);
  };

  it('comes from parents, with their brothers and sisters; from grandparents and childless uncles if who was between has died; from a childless brother', () => {
    const { w, me, mother, father } = alone();
    die(w, father);
    const brother = born(w, 55, [mother]);
    expect(mine(structuredClone(w), mother)).toBe(45_000_00);
    expect(mine(structuredClone(w), brother)).toBe(0);
    const grandmother = born(w, 100);
    setExtra(w.persons[mother]!, 'kin', { ...kinOf(w, mother), parents: [grandmother] });
    setExtra(w.persons[grandmother]!, 'kin', { ...kinOf(w, grandmother), children: [mother] });
    const uncle = born(w, 70, [grandmother]);
    expect(mine(structuredClone(w), grandmother)).toBe(0);
    die(w, mother);
    expect(mine(structuredClone(w), brother)).toBe(90_000_00);
    // Half to the uncle, half to the two children of their mother.
    expect(mine(structuredClone(w), grandmother)).toBe(22_500_00);
    die(w, grandmother);
    expect(mine(structuredClone(w), uncle)).toBe(45_000_00);
    born(w, 20, [uncle]);
    expect(mine(w, uncle)).toBe(0);
    expect(me).toBe(w.playerId);
  });

  it('never from who they have married: theirs goes to the children, or to their own family', () => {
    const { w, me } = alone();
    const theirMother = born(w, 85), spouse = born(w, 58, [theirMother]);
    wed(w, me, spouse, 20);
    const childless = structuredClone(w);
    give(childless, spouse, 90_000_00);
    expect(die(childless, spouse).map(({ personId, cash }) => [personId, cash])).toEqual([[theirMother, 90_000_00]]);
    const child = born(w, 12, [me, spouse]);
    give(w, spouse, 90_000_00);
    expect(die(w, spouse).map(({ personId, cash }) => [personId, cash])).toEqual([[child, 90_000_00]]);
    // And with nobody of theirs left, not to the player either.
    const { w: last, me: widow } = alone();
    const nobody = born(last, 58);
    wed(last, widow, nobody, 20);
    expect(mine(last, nobody)).toBe(0);
    expect(balance(last, nobody)).toBe(0);
  });

  it('never from a child or a grandchild, however alone they were', () => {
    const { w, me } = alone();
    const [child, other] = [born(w, 40, [me]), born(w, 38, [me])];
    const grandchild = born(w, 20, [child]);
    expect(mine(structuredClone(w), grandchild)).toBe(0);
    expect(mine(structuredClone(w), child)).toBe(0);
    die(w, grandchild);
    die(w, other);
    give(w, child, 50_000_00);
    const c = firm(w, [[child, 100], [mkPerson(w).id, 100]]);
    const before = balance(w, me);
    die(w, child);
    expect([balance(w, me), balance(w, child), companiesOf(w, me).includes(c.id)]).toEqual([before, 0, false]);
    expect(problems(w)).toEqual([]);
  });

  it('is told, with the tax; the shares have cost what they are worth that day, or what was known they had; and it is no growth since a wedding', () => {
    const { w, me, mother, father } = alone();
    die(w, father);
    beginWedding(w, me, born(w, 50), { ownWorth: 1_000_00, warmth: 60 });
    const c = firm(w, [[mother, 400], [mkPerson(w).id, 600]], 5 * M), d = firm(w, [[mother, 50], [mkPerson(w).id, 50]]);
    setExtra(w.persons[mother]!, 'basis', { [d.id]: 7_000_00 });
    give(w, mother, 3_000 * M);
    const worth = worthForTax(w, c.id, 400), news = w.news.length;
    const [part] = die(w, mother);
    expect(part).toMatchObject({ personId: me, cash: 3_000 * M, value: 3_000 * M + worth + worthForTax(w, d.id, 50) });
    expect(w.player!.costBasis).toMatchObject({ [c.id]: worth, [d.id]: 7_000_00 });
    expect(w.player!.costDay[c.id]).toBe(w.day);
    expect(w.player!.everHeld).toMatchObject({ [c.id]: w.day, [d.id]: w.day });
    expect(balance(w, me)).toBe(3_000 * M - part!.tax);
    expect(w.persons[me]!.wed!.ownWorth).toBe(1_000_00 + part!.value - part!.tax);
    expect(w.player!.taxPaidTotal).toBe(part!.tax);
    expect(w.news.slice(news).filter(({ kind }) => kind === 'inherited' || kind === 'estateTax').map(({ kind, personId, data }) => [kind, personId, data])).toEqual([
      ['inherited', mother, { cash: 3_000 * M, companies: 2 }], ['estateTax', mother, { tax: part!.tax }],
    ]);
    expect(problems(w)).toEqual([]);
  });
});

describe('the tax', () => {
  it('is nothing up to a million for each, and five in a hundred of what is above', () => {
    const { w } = alone();
    const { tax: rules } = w.pack.params.estate, of = (worth: number) => taxOn(rules, worth * M) / M;
    expect([of(0), of(0.5), of(1), of(2), of(11), of(201)]).toEqual([0, 0, 0, 0.05, 0.5, 10]);
    // Rounded once, to the nearest cent.
    expect([taxOn(rules, 1 * M + 9), taxOn(rules, 1 * M + 10), taxOn(rules, 1 * M + 30)]).toEqual([0, 1, 2]);
  });

  it('is of what each has had: who shares among six pays less than who shares among three, and whoever has had little pays nothing', () => {
    const paid = [1, 3, 6, 60].map((n) => {
      const { w } = alone();
      const dead = born(w, 80);
      const children = Array.from({ length: n }, (_, i) => born(w, 60 - i / 2, [dead]));
      give(w, dead, 60 * M);
      const parts = die(w, dead);
      expect(parts.map(({ personId }) => personId)).toEqual(children);
      expect(sum(children.map((id) => balance(w, id))) + sum(parts.map(({ tax }) => tax))).toBe(60 * M);
      expect(new Set(parts.map(({ tax }) => tax)).size).toBe(1);
      return sum(parts.map(({ tax }) => tax)) / M;
    });
    expect(paid).toEqual([2.95, 2.85, 2.7, 0]);
  });

  it('is the same for whoever has it: a child, a cousin, a child in law', () => {
    const taxes = [0, 1, 2].map((whom) => {
      const { w, me } = alone();
      const child = born(w, 40, [me]), inLaw = born(w, 41), grandchild = born(w, 19, [child]);
      wed(w, child, inLaw, 10);
      give(w, me, 30 * M);
      w.wills[me] = { day: w.day, heirId: null, shares: {}, cash: [], rest: [[[child, inLaw, grandchild][whom]!, 1000]] };
      const parts = divide(w, me);
      taxParts(w, me, parts);
      return parts.map(({ tax }) => tax);
    });
    expect(taxes).toEqual([[1.45 * M], [1.45 * M], [1.45 * M]]);
  });

  it('what somebody was given in the ten years before counts with what they are left, for them and for nobody else; what they were given before is forgotten', () => {
    const { w, me } = alone();
    const [one, other] = [born(w, 30, [me]), born(w, 28, [me])];
    give(w, me, 60 * M);
    const taxed = () => {
      const parts = divide(w, me);
      taxParts(w, me, parts);
      return parts.map(({ personId, tax }) => [personId, tax]);
    };
    const { tax: rules } = w.pack.params.estate;
    // What is given, and the tax on it: that too leaves the giver.
    const value = 19 * M, tax = taxOnGift(w, me, one, value);
    expect(tax).toBe(taxOn(rules, value + tax));
    transfer(w, me, one, value, 'inheritance');
    transfer(w, me, WORLD, tax, 'tax');
    w.gifts.push({ from: me, to: one, day: w.day - 360, companyId: null, shares: 0, value, tax });
    const half = (60 * M - value - tax) / 2;
    expect(taxed()).toEqual([[one, taxOn(rules, half + value + tax) - tax], [other, taxOn(rules, half)]]);
    // The million was used up: of all they are left now, five in a hundred.
    expect(Math.abs(taxed()[0]![1]! - 0.05 * half)).toBeLessThanOrEqual(1);
    w.gifts[0]!.day = addMonths(w.day, -121);
    expect(taxed()).toEqual([[one, taxOn(rules, half)], [other, taxOn(rules, half)]]);
    // Those of somebody else are not of this estate.
    Object.assign(w.gifts[0]!, { day: w.day - 10, from: other });
    expect(taxed()).toEqual([[one, taxOn(rules, half)], [other, taxOn(rules, half)]]);
  });

  it('a gift under the million pays nothing, and the second one to the same person pays for both; to somebody else there is another million', () => {
    const { w, me } = alone();
    const [one, other] = [born(w, 30, [me]), born(w, 28, [me])];
    give(w, me, 60 * M);
    const gift = (to: Id, amount: Cents) => {
      const { tax } = giftTerms(w, me, to, null, amount);
      expect(applyCommand(w, { c: 'give', to, companyId: null, amount, tax })).toEqual({ ok: true });
      w.day += 30;
      return tax;
    };
    expect([gift(one, 0.6 * M), gift(one, 0.4 * M), gift(other, 1 * M)]).toEqual([0, 0, 0]);
    // The tax on a gift is a gift too, or who gives would leave more than who dies.
    const third = gift(one, 1 * M);
    expect(third).toBe(taxOn(w.pack.params.estate.tax, 2 * M + third));
  });

  it('a tax that gifts have paid by the old rates is never given back', () => {
    const { w, me } = alone();
    const one = born(w, 30, [me]);
    give(w, me, 2 * M);
    w.gifts.push({ from: me, to: one, day: w.day - 360, companyId: null, shares: 0, value: 20 * M, tax: 3 * M });
    const parts = divide(w, me);
    taxParts(w, me, parts);
    expect(parts.map(({ tax }) => tax)).toEqual([0]);
  });

  it('a holding does not lower it, however many there are one above the other; nor does its discount', () => {
    const taxes = [0, 1, 5].map((levels) => {
      const { w } = alone();
      const dead = born(w, 80), child = born(w, 50, [dead]);
      const c = firm(w, [[dead, 700], [mkPerson(w).id, 300]], 20 * M);
      if (levels > 0) {
        let top: Id = c.id, part = 0.7;
        for (let i = 0; i < levels; i++, part = 1) top = mkHolding(w, { ceoId: dead, holders: [[dead, 1_000]], owns: [[top, part]] }).id;
        expect(companiesOf(w, dead)).toEqual([top]);
        expect(Math.abs(worthForTax(w, top, 1_000) - worthForTax(w, c.id, 700))).toBeLessThanOrEqual(1);
      }
      const [part] = die(w, dead);
      expect(part!.personId).toBe(child);
      return part!.tax;
    });
    expect(taxes[0]).toBeGreaterThan(0);
    for (const tax of taxes) expect(Math.abs(tax - taxes[0]!)).toBeLessThanOrEqual(1);
  });

  it('never tells what a company is worth: it goes by what everybody can tell, and by nothing else', () => {
    const { w } = alone();
    const dead = born(w, 80);
    born(w, 50, [dead]);
    const c = firm(w, [[dead, 700], [mkPerson(w).id, 300]], 20 * M);
    const listed = mkCompany(w, { listed: true, price: 10_00 });
    issueShares(w, listed.id, dead, 1_000);
    issueShares(w, listed.id, PUBLIC, 9_000);
    expect(worthForTax(w, listed.id, 1_000)).toBe(10_000_00);
    expect(worthForTax(w, c.id, 700)).toBe(Math.floor((publicWorth(w, c) * 700) / 1_000));
    // What only its holders read of the first, and what nobody does of the second.
    const other = structuredClone(w);
    give(other, listed.id, 900 * M);
    other.companies[listed.id]!.quality = 0.01;
    w.persons[dead]!.deathDay = w.day;
    other.persons[dead]!.deathDay = w.day;
    const [mine, theirs] = [w, other].map((one) => {
      const parts = divide(one, dead);
      taxParts(one, dead, parts);
      return parts;
    });
    expect(mine).toEqual(theirs);
  });
});

describe('how it is paid', () => {
  /** Somebody who leaves shares worth a lot and no cash to one child. */
  function heavy(cash = 0) {
    const { w } = alone();
    const dead = born(w, 80), child = born(w, 50, [dead]);
    const c = firm(w, [[dead, 900], [mkPerson(w).id, 100]], 20 * M);
    if (cash > 0) give(w, dead, cash);
    const [part] = die(w, dead);
    return { w, dead, child, c, tax: part!.tax };
  }

  it('at once, if the cash is there and leaves enough to live on for months', () => {
    const { w, child, tax } = heavy(500 * M);
    expect(balance(w, child)).toBe(500 * M - tax);
    expect(w.taxDue).toEqual([]);
  });

  it('otherwise, where at least half is in shares, in five yearly parts, equal and to the cent', () => {
    const { w, dead, child, tax } = heavy();
    expect(tax).toBeGreaterThan(5 * M);
    expect(w.taxDue).toEqual([{ personId: child, fromId: dead, left: tax, parts: 5, nextDay: addMonths(w.day, 12) }]);
    expect(problems(w)).toEqual([]);
    letGoOfDead(w, [dead]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    // Of who is played it is asked in no other way.
    const me = w.playerId!;
    w.taxDue[0]!.personId = me;
    give(w, me, tax);
    const paid: Cents[] = [];
    for (let year = 1; year <= 6; year++) {
      const before = balance(w, me);
      w.day = addMonths(w.day, 12);
      stepTaxDueMonth(w);
      stepTaxDueMonth(w);
      paid.push(before - balance(w, me));
    }
    expect(sum(paid)).toBe(tax);
    expect(paid[5]).toBe(0);
    expect(Math.max(...paid.slice(0, 5)) - Math.min(...paid.slice(0, 5))).toBeLessThanOrEqual(5);
    expect(w.taxDue).toEqual([]);
  });

  it('the parts still due fall on the heirs of who owed them, and lower what these pay on it', () => {
    const { w, dead, child, tax } = heavy();
    const [one, other] = [born(w, 25, [child]), born(w, 22, [child])];
    give(w, child, tax);
    for (let year = 0; year < 2; year++) {
      w.day = addMonths(w.day, 12);
      stepTaxDueMonth(w);
    }
    const { left, nextDay } = w.taxDue[0]!;
    const worth = worthForTax(w, companiesOf(w, child)[0]!, 900) + balance(w, child);
    const parts = die(w, child);
    expect(sum(parts.map(({ value }) => value))).toBe(worth - left);
    expect(w.taxDue.filter(({ fromId }) => fromId === dead).map(({ personId, parts: n, nextDay: day }) => [personId, n, day])).toEqual([[one, 3, nextDay], [other, 3, nextDay]]);
    expect(sum(w.taxDue.filter(({ fromId }) => fromId === dead).map((due) => due.left))).toBe(left);
    expect(problems(w)).toEqual([]);
  });

  it('a relative without the cash sells shares for it, the listed ones first, to whoever buys; and one with nothing left owes nothing', () => {
    const { w, child, c, dead } = heavy();
    const listed = mkCompany(w, { listed: true, price: 10_00 });
    issueShares(w, listed.id, child, 100_000);
    issueShares(w, listed.id, PUBLIC, 900_000);
    w.taxDue = [{ personId: child, fromId: dead, left: 50_000_00, parts: 5, nextDay: w.day }];
    const buyer = mkPerson(w).id;
    give(w, buyer, 100 * M);
    stepTaxDueMonth(w);
    expect(w.taxDue).toMatchObject([{ left: 40_000_00, parts: 4 }]);
    expect(listed.shares[child]).toBeLessThan(100_000);
    expect(c.shares[child]).toBe(900);
    // The market takes only so much in a day: the rest at the next month's.
    w.taxDue = [{ personId: child, fromId: dead, left: 1_500_000_00, parts: 1, nextDay: w.day }];
    stepTaxDueMonth(w);
    expect(w.taxDue).toMatchObject([{ parts: 1, nextDay: addMonths(w.day, 1) }]);
    expect(w.taxDue[0]!.left).toBeLessThan(1_500_000_00);
    expect(balance(w, child)).toBeGreaterThanOrEqual(0);
    const poor = born(w, 40);
    w.taxDue = [{ personId: poor, fromId: dead, left: 1_000_00, parts: 2, nextDay: w.day }];
    stepTaxDueMonth(w);
    expect(w.taxDue).toEqual([]);
    expect(balance(w, poor)).toBe(0);
  });

  it('who is played pays each part whatever they have, and is told; a minor never goes below nothing for it', () => {
    const { w, me } = alone();
    w.taxDue = [{ personId: me, fromId: 1, left: 1_000_00, parts: 2, nextDay: w.day }];
    const minor = structuredClone(w), news = w.news.length;
    stepTaxDueMonth(w);
    expect(balance(w, me)).toBe(-500_00);
    w.day = addMonths(w.day, 12);
    stepTaxDueMonth(w);
    expect([balance(w, me), w.taxDue, w.player!.taxPaidTotal]).toEqual([-1_000_00, [], 1_000_00]);
    expect(w.news.slice(news).map(({ kind, data }) => [kind, data])).toEqual([['taxPart', { part: 500_00, left: 500_00 }], ['taxOver', {}]]);
    minor.persons[me]!.birthDay = yearsAgo(minor, 12);
    stepTaxDueMonth(minor);
    expect(balance(minor, me)).toBe(0);
  });

  /** Who is played is of that age and owes so much, in parts of which one is due today; and has so much in cash, all of it promised: half to a round and half to whoever has private shares. */
  function promising(age: number, cash: Cents, left: Cents) {
    const { w, me } = alone();
    w.persons[me]!.birthDay = yearsAgo(w, age);
    give(w, me, cash);
    const seller = mkPerson(w).id, c = firm(w, [[seller, 1_000]], 20 * M), d = firm(w, [[mkPerson(w).id, 1_000]], 20 * M);
    const round = openRound(w, d.id, cash);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 1, pricePerShare: cash / 2 })).toEqual({ ok: true });
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: cash / 2 })).toEqual({ ok: true });
    expect(balance(w, me)).toBe(0);
    w.taxDue = [{ personId: me, fromId: 1, left, parts: 5, nextDay: w.day }];
    return { w, me };
  }

  it('money promised is still theirs: it is taken back to pay, no more of it than it takes, and nobody is let off for having promised it', () => {
    for (const age of [10, 40]) {
      const some = promising(age, 2 * M, 4 * M);
      stepTaxDueMonth(some.w);
      expect([balance(some.w, some.me), some.w.taxDue]).toEqual([1 * M - 800_000_00, [{ personId: some.me, fromId: 1, left: 4 * M - 800_000_00, parts: 4, nextDay: addMonths(some.w.day, 12) }]]);
      expect(some.w.news.filter(({ kind }) => kind === 'pendingCancelled').map(({ data }) => [data.what, data.reason])).toEqual([['offer', 'tax']]);
      const all = promising(age, 2 * M, 10 * M);
      stepTaxDueMonth(all.w);
      expect([balance(all.w, all.me), all.w.taxDue[0]!.left, all.w.player!.offers]).toEqual([0, 8 * M, {}]);
    }
  });

  it('a minor who has nothing goes on owing: it waits, a year at a time, and falls due at eighteen', () => {
    const { w, me } = alone();
    w.persons[me]!.birthDay = yearsAgo(w, 15);
    const birthday = addMonths(w.persons[me]!.birthDay, 12 * 18), news = w.news.length;
    w.day = addMonths(w.day, 1);
    w.taxDue = [{ personId: me, fromId: 1, left: 10_000_00, parts: 5, nextDay: w.day }];
    stepTaxDueMonth(w);
    expect([balance(w, me), w.taxDue]).toEqual([0, [{ personId: me, fromId: 1, left: 10_000_00, parts: 5, nextDay: addMonths(w.day, 12) }]]);
    give(w, me, 500_00);
    for (let month = 0; month < 60 && w.day < birthday; month++) {
      expect(balance(w, me)).toBeGreaterThanOrEqual(0);
      expect(sum(w.taxDue.map(({ left }) => left))).toBe(10_000_00 - w.player!.taxPaidTotal);
      w.day = addMonths(w.day, 1);
      stepTaxDueMonth(w);
    }
    expect(w.player!.taxPaidTotal).toBeGreaterThan(500_00);
    expect(balance(w, me)).toBeLessThan(-1_000_00);
    expect(w.taxDue).toMatchObject([{ parts: 4 }]);
    // Once a year at most, and never that nothing has been paid.
    const told = w.news.slice(news).map(({ kind, data }) => [kind, data.part ?? data.left]);
    expect(told).toEqual([
      ['taxWaits', 10_000_00], ['taxPart', 500_00], ['taxWaits', 9_500_00], ['taxWaits', 9_500_00], ['taxPart', 1_900_00],
    ]);
  });

  it('a small sum is paid at once, if who is played has it and is left enough to live on; otherwise it is in parts like any other', () => {
    for (const cash of [0, 1 * M]) {
      const { w, me, mother, father } = alone();
      die(w, father);
      const c = mkCompany(w, { listed: true, price: 1_00, ceoId: mkPerson(w).id });
      issueShares(w, c.id, mother, 1_100_000);
      issueShares(w, c.id, PUBLIC, 2_000_000);
      give(w, me, cash);
      const [part] = die(w, mother);
      // Five in a hundred of what is above a million.
      expect(part!.tax).toBe(5_000_00);
      expect(part!.tax).toBeLessThan(6 * livingCostM(w));
      expect([balance(w, me), w.taxDue.length]).toEqual(cash === 0 ? [0, 1] : [cash - 5_000_00, 0]);
      expect(w.news.filter(({ kind }) => kind === 'estateTax').at(-1)!.data).toEqual(cash === 0 ? { tax: 5_000_00, n: 5, part: 1_000_00 } : { tax: 5_000_00 });
    }
  });
});

describe('by whose death it is', () => {
  it('goes by these rules of who is played and of their relatives, never of who has a real name, nor before characters or once the game is over', () => {
    const { w, me } = alone();
    const child = born(w, 30, [me]), stranger = mkPerson(w).id;
    const of = (id: Id) => estateRules(w, { id }) !== null;
    expect([of(me), of(child), of(stranger)]).toEqual([true, true, false]);
    w.pack.params.estate.reach = 'world';
    // Not before the game begins (see housesContract.test.ts).
    expect(of(stranger)).toBe(false);
    w.day += 1;
    expect(of(stranger)).toBe(true);
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [stranger, child], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
    expect([of(me), of(child), of(stranger)]).toEqual([true, false, false]);
    // With only the surname of a real person nobody of the world does either. Who has married into the family of the player still does, as before: or all they leave would go to one of the children, untaxed and whatever is written.
    const inLaw = born(w, 58);
    wed(w, me, inLaw, 20);
    w.identities = { ...w.identities, personIds: [], familyIds: [w.persons[stranger]!.familyId, w.persons[inLaw]!.familyId] };
    expect([of(me), of(inLaw), of(stranger)]).toEqual([true, true, false]);
    delete w.identities;
    w.player!.gameOver = true;
    // Then they are as anybody else of the world.
    expect([of(me), of(child)]).toEqual([true, true]);
    w.pack.params.estate.reach = 'player';
    expect([of(me), of(child)]).toEqual([false, false]);
  });

  it('with nobody left the shares are sold, for less than they are worth, to who is after such companies, and the money goes to the world', () => {
    const { w, me, mother, father } = alone();
    die(w, father);
    die(w, mother);
    // Of a child nothing comes to who is played (R224), and there is nobody else.
    const dead = born(w, 40, [me]), partner = mkPerson(w).id;
    const c = firm(w, [[dead, 10], [partner, 10]]), listed = mkCompany(w, { listed: true, price: 10_00, ceoId: mkPerson(w).id });
    issueShares(w, listed.id, dead, 900_000);
    issueShares(w, listed.id, PUBLIC, 100_000);
    give(w, dead, 90 * M);
    give(w, partner, 90 * M);
    const [rng, nextId, news, people] = [{ ...w.rng }, w.nextId, w.news.length, Object.keys(w.persons).length];
    w.persons[dead]!.deathDay = w.day;
    rememberThoseWhoDied(w, [dead]);
    expect(settleDeath(w, dead)).toEqual([]);
    expect([c.shares, listed.shares, balance(w, dead)]).toEqual([{ [partner]: 20 }, { [PUBLIC]: 1_000_000 }, 0]);
    // Whoever is asked pays half of what they think they would sell it for, as with who has to sell.
    expect(balance(w, partner)).toBeLessThan(90 * M);
    expect([w.rng, w.nextId, Object.keys(w.persons).length]).toEqual([rng, nextId, people]);
    expect(w.news.slice(news).filter(({ kind }) => kind === 'estateSold').map(({ personId, data }) => [personId, data])).toEqual([[dead, { companies: 2 }]]);
    expect(problems(w)).toEqual([]);
  });

  it('what nobody in the world can pay for is bought by somebody from outside it, who is no relative and has it for nothing no more than anybody', () => {
    const { w, me } = alone();
    const dead = born(w, 40), c = firm(w, [[dead, 1_000]], 50 * M);
    const [rng, nextId, cash] = [{ ...w.rng }, w.nextId, totalCash(w)];
    w.persons[dead]!.deathDay = w.day;
    rememberThoseWhoDied(w, [dead]);
    settleDeath(w, dead);
    const [buyer] = Object.keys(c.shares).map(Number);
    expect([c.shares[buyer!], balance(w, buyer!), balance(w, dead), totalCash(w)]).toEqual([1_000, 0, 0, cash]);
    expect([w.persons[buyer!]!.familyId === w.persons[me]!.familyId, w.persons[buyer!]!.lastName === 'Rossi', relationOf(w, me, buyer!)]).toEqual([false, false, null]);
    expect([w.rng, w.nextId]).toEqual([rng, nextId]);
    expect(problems(w)).toEqual([]);
  });

  it('who looked for companies is followed by an heir of age, and never by who is played', () => {
    const { w, me, mother, father } = alone();
    die(w, father);
    mkInvestor(w, mother);
    die(w, mother);
    expect(w.investorProfiles).toEqual({});
    const dead = born(w, 80), [small, grown] = [born(w, 10, [dead]), born(w, 9, [dead])];
    w.persons[grown]!.birthDay = yearsAgo(w, 30);
    mkInvestor(w, dead);
    give(w, dead, 1_000_00);
    die(w, dead);
    expect(Object.keys(w.investorProfiles).map(Number)).toEqual([grown]);
    expect([small, me]).not.toContain(grown);
  });

  /** The player is gone, and what they had is divided: nobody goes on as anybody yet (Task 16). */
  const playerDies = (w: World) => {
    w.persons[w.playerId!]!.deathDay = w.day;
    return settleDeath(w, w.playerId!);
  };

  it('of who is played what shares had cost goes to each heir with them: a gain is taxed as if nobody had died', () => {
    const { w, me } = alone();
    const [one, other] = [born(w, 30, [me]), born(w, 28, [me])];
    const c = firm(w, [[me, 1_001], [mkPerson(w).id, 500]]), d = firm(w, [[me, 100], [mkPerson(w).id, 500]]);
    Object.assign(w.player!.costBasis, { [c.id]: 10_000_01 });
    // One of them had some already, bought with their own.
    transferShares(w, c.id, Object.keys(c.shares).map(Number).find((id) => id !== me)!, other, 100);
    const own = worthForTax(w, c.id, 100);
    playerDies(w);
    const cost = (id: Id, companyId: Id) => w.persons[id]!.basis![companyId]!;
    expect(cost(one, c.id) + cost(other, c.id) - own).toBe(10_000_01);
    expect(cost(one, c.id)).toBe(Math.ceil((10_000_01 * 501) / 1_001));
    // What had cost nothing goes on having cost nothing.
    expect([cost(one, d.id), cost(other, d.id)]).toEqual([0, 0]);
  });

  it('what was given away in the last years answers for what the dead owed beyond what they left: a debt does not die with who gives all away first', () => {
    const owing = (yearsBefore: number, gives: boolean) => {
      const { w, me } = alone();
      const [one, other] = [born(w, 30, [me]), born(w, 28, [me])];
      const c = firm(w, [[me, 900], [mkPerson(w).id, 100]], 10 * M);
      give(w, me, 200 * M);
      w.taxDue = [{ personId: me, fromId: 1, left: 30 * M, parts: 5, nextDay: w.day + 100 }];
      if (gives) for (const [to, amount] of [[other, 100], [one, 800]] as const) expect(applyCommand(w, { c: 'give', to, companyId: c.id, amount, tax: giftTerms(w, me, to, c.id, amount).tax })).toEqual({ ok: true });
      const values = w.gifts.map(({ value }) => value);
      for (const gift of w.gifts) gift.day -= yearsBefore * 366;
      transfer(w, me, WORLD, balance(w, me), 'living');
      const money = totalCash(w);
      expect(playerDies(w).length).toBe(gives ? 0 : 2);
      expect([balance(w, me), totalCash(w)]).toEqual([0, money]);
      expect(problems(w)).toEqual([]);
      return { w, one, other, values, owes: (id: Id) => sum(w.taxDue.filter(({ personId }) => personId === id).map(({ left }) => left)) };
    };
    const lately = owing(1, true);
    // Each in proportion to what they had: eight parts of it and one.
    expect(sum(lately.values)).toBeGreaterThan(30 * M);
    expect(lately.owes(lately.one) + lately.owes(lately.other)).toBe(30 * M);
    expect(Math.abs(lately.owes(lately.one) - 8 * lately.owes(lately.other))).toBeLessThanOrEqual(10);
    const long = owing(6, true);
    expect(long.w.taxDue).toEqual([]);
    const kept = owing(1, false);
    expect(kept.owes(kept.one) + kept.owes(kept.other)).toBeGreaterThanOrEqual(30 * M);
  });

  it('a tax still due that comes to more than the shares are worth now passes as far as they go, and what is worth nothing is left as well; who leaves debts alone leaves nothing', () => {
    const { w, me } = alone();
    const child = born(w, 30, [me]), c = firm(w, [[me, 900], [mkPerson(w).id, 100]], 10 * M), none = mkCompany(w, { ceoId: mkPerson(w).id });
    issueShares(w, none.id, me, 100);
    const worth = worthForTax(w, c.id, 900) + worthForTax(w, none.id, 100);
    transfer(w, me, WORLD, 1 * M, 'living');
    w.taxDue = [{ personId: me, fromId: 1, left: 3 * worth, parts: 4, nextDay: w.day + 100 }];
    const poor = structuredClone(w);
    const [part] = playerDies(w);
    expect(part).toMatchObject({ personId: child, value: 0, tax: 0, debt: worth });
    expect(w.taxDue).toEqual(expect.arrayContaining([
      { personId: child, fromId: 1, left: worth - 1 * M, parts: 4, nextDay: w.day + 100 }, { personId: child, fromId: me, left: 1 * M, parts: 5, nextDay: addMonths(w.day, 12) },
    ]));
    expect(sum(w.taxDue.map(({ left }) => left))).toBe(worth);
    expect(companiesOf(w, child)).toEqual([c.id, none.id]);
    for (const { id } of [c, none]) transferShares(poor, id, me, mkPerson(poor).id, poor.companies[id]!.shares[me]!);
    expect([playerDies(poor), poor.taxDue, balance(poor, child), balance(poor, me)]).toEqual([[], [], 0, 0]);
  });

  it('nobody gains by dying before they sell', () => {
    const left = (sellsFirst: boolean) => {
      const { w, me } = alone();
      const child = born(w, 30, [me]);
      const c = mkCompany(w, { listed: true, price: 1_000_00 });
      issueShares(w, c.id, me, 20_000);
      issueShares(w, c.id, PUBLIC, 10_000_000);
      w.player!.costBasis[c.id] = 1 * M;
      give(w, me, 30 * M);
      if (sellsFirst) expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 20_000 })).toEqual({ ok: true });
      playerDies(w);
      // The tax on the gain that is still to come falls on whoever sells.
      const gain = 20_000 * (c.shares[child] === undefined ? 0 : 1_000_00) - (w.persons[child]!.basis?.[c.id] ?? 0);
      return balance(w, child) + (c.shares[child] ?? 0) * 1_000_00 - Math.round(0.26 * gain) - sum(w.taxDue.map((due) => due.left));
    };
    expect(left(false)).toBeLessThan(left(true));
  });

  it('what they owed is owed by their heirs, as far as what they have had goes: with more debts than goods they have the companies, and owe what these are worth', () => {
    const { w, me } = alone();
    const [one, other] = [born(w, 30, [me]), born(w, 28, [me])];
    const c = firm(w, [[me, 1_000], [mkPerson(w).id, 500]], 10 * M);
    const worth = worthForTax(w, c.id, 1_000);
    transfer(w, me, WORLD, 2 * M, 'living');
    const ruined = structuredClone(w);
    const parts = playerDies(w);
    expect(sum(parts.map(({ value }) => value))).toBe(worth - 2 * M);
    expect(balance(w, me)).toBe(0);
    expect(parts.map(({ personId, cash }) => [personId, cash])).toEqual([[one, 0], [other, 0]]);
    expect(sum(w.taxDue.map(({ left }) => left))).toBe(2 * M + sum(parts.map(({ tax }) => tax)));
    transfer(ruined, me, WORLD, 2 * worth, 'living');
    const cash = totalCash(ruined), had = playerDies(ruined);
    expect(had).toMatchObject([one, other].map((personId) => ({ personId, cash: 0, shares: [[c.id, 500]], value: 0, tax: 0, debt: Math.floor(worth / 2) })));
    expect(ruined.taxDue).toMatchObject([one, other].map((personId) => ({ personId, left: Math.floor(worth / 2), parts: 5 })));
    expect([balance(ruined, me), companiesOf(ruined, me), totalCash(ruined)]).toEqual([0, [], cash]);
    // It is what the companies were that day: whoever is played from then on has something to lead, and to pay.
    expect(Object.keys(ruined.companies[c.id]!.shares).map(Number)).toEqual(expect.arrayContaining([one, other]));
  });
});

describe('to the cent and to the share', () => {
  it('every estate closes, whatever it is made of and however many share it', () => {
    let state = 20_260_227;
    const next = (n: number) => {
      state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
      return Math.floor((state / 2 ** 32) * n);
    };
    const { w: start, me } = alone();
    const stranger = mkPerson(start).id;
    const all = Array.from({ length: 60 }, (_, i) => (i % 3 === 0 ? mkCompany(start, { listed: true, price: 1 + next(90_000), ceoId: mkPerson(start).id }) : mkEarning(start, 1 + next(20 * M))).id);
    for (const id of all) issueShares(start, id, stranger, 1 + next(5_000));
    let taxed = 0, inParts = 0, below = 0;
    for (let i = 0; i < 2_500; i++) {
      const w = structuredClone({ ...start, pack: undefined }) as unknown as World;
      w.pack = start.pack;
      const children = Array.from({ length: next(9) }, (_, n) => born(w, 8 + next(60) + n, [me]));
      if (next(2) === 0) wed(w, me, born(w, 50), next(14));
      for (const id of all) if (next(60) < next(60)) issueShares(w, id, me, next(3) === 0 ? 1 : 1 + next(100_000));
      const cash = next(6) === 0 ? -next(next(3) === 0 ? 30_000 * M : 300 * M) : next(next(2) === 0 ? 100 : 400 * M);
      if (cash >= 0) give(w, me, cash); else transfer(w, me, WORLD, -cash, 'living');
      if (children.length > 1 && next(2) === 0) {
        const part = 1 + next(999);
        w.wills[me] = { day: w.day, heirId: children[1]!, shares: {}, cash: [], rest: [[children[0]!, part], [children[1]!, 1000 - part]] };
      }
      const held = companiesOf(w, me).map((id) => [id, w.companies[id]!.shares[me]!] as const);
      const money = sum([...Object.values(w.cash), ...Object.values(w.holdingCash)]), before = new Map(Object.keys(w.persons).map((id) => [Number(id), balance(w, Number(id))]));
      w.persons[me]!.deathDay = w.day;
      const parts = settleDeath(w, me);
      expect(sum([...Object.values(w.cash), ...Object.values(w.holdingCash)])).toBe(money);
      expect([balance(w, me), companiesOf(w, me)]).toEqual([0, []]);
      for (const { personId, cash: had, shares, value, tax, debt: said = 0 } of parts) {
        const owed = sum(w.taxDue.filter((due) => due.personId === personId).map(({ left }) => left));
        // Of a debt of the dead each has their part too.
        const debt = sum(shares.map(([id, n]) => worthForTax(w, id, n))) + had - value;
        expect(balance(w, personId) - before.get(personId)!).toBeGreaterThanOrEqual(had - tax - Math.max(0, debt) - 100 + owed);
        expect(tax).toBeLessThanOrEqual(value);
        // Nobody is asked for more than they have had, but for the cents that do not divide.
        expect(said).toBeLessThanOrEqual(debt + 100);
        below += Number(said > 0 && value === 0);
        expect(balance(w, personId)).toBeGreaterThanOrEqual(0);
        taxed += Number(tax > 0);
        inParts += Number(owed > 0);
      }
      if (parts.length > 0) {
        expect(sum(parts.map((part) => part.cash))).toBe(Math.max(0, cash));
        for (const [id, n] of held) expect(sum(parts.flatMap(({ shares }) => shares.filter(([one]) => one === id).map(([, had]) => had)))).toBe(n);
      }
      if (i % 50 === 0) expect(problems(w)).toEqual([]);
    }
    expect([taxed > 1_000, inParts > 300, below > 20]).toEqual([true, true, true]);
  }, 300_000);
});

describe('what shares had cost goes with them wherever they go (R225)', () => {
  const RATE = 0.26;
  /** A child of the player who has been given shares that had cost a thousand, and are worth far more; and somebody with a company of their own. */
  function given() {
    const { w, me } = alone();
    const child = born(w, 30, [me]), friend = mkPerson(w).id;
    const c = firm(w, [[child, 600], [friend, 400]], 5 * M);
    setExtra(w.persons[child]!, 'basis', { [c.id]: 1_000_00 });
    give(w, friend, 500 * M);
    return { w, me, child, friend, c };
  }
  /** What all have paid in tax, by who has it now. */
  const taxedBy = (w: World, what: () => void) => {
    const before = balance(w, WORLD);
    what();
    return balance(w, WORLD) - before;
  };
  /** Carried out as if all who are asked had said yes. */
  const settleReshapeOf = (w: World, { what, ...change }: { what: ReshapeWhat; companyId: Id; otherId: Id; fromId: Id; shares: number }) => {
    const d = { ...change, what: RESHAPES.indexOf(what), newShares: 0 }, terms = termsToday(w, d);
    if (!terms.ok) throw new Error(terms.error);
    changeAtOnce(w, change.fromId, d, terms.newShares, terms.cash ?? 0);
  };
  const contributeTo = (w: World, child: Id, holdingId: Id, companyId: Id, shares: number) => {
    const c = w.companies[companyId]!, worth = Math.round((publicWorth(w, c) * shares) / c.sharesOutstanding);
    settleReshapeOf(w, { what: 'contribute', companyId, otherId: holdingId, fromId: child, shares });
    return worth;
  };

  it('a relative who sells them pays on the gain what the player would have; of shares of their own, nothing', () => {
    const { w, child, friend, c } = given();
    transfer(w, friend, child, 100_000_00, 'purchase');
    const tax = taxedBy(w, () => onProceeds(w, child, c.id, 'sale', 100_000_00, 300, friend));
    transferShares(w, c.id, child, friend, 300);
    expect(tax).toBe(RATE * (100_000_00 - 500_00));
    expect(w.persons[child]!.basis).toEqual({ [c.id]: 500_00 });
    // What they pay for more of them is added; and a loss takes nothing.
    onPurchase(w, child, c.id, 9_500_00, 10);
    transferShares(w, c.id, friend, child, 10);
    expect(w.persons[child]!.basis).toEqual({ [c.id]: 10_000_00 });
    expect(taxedBy(w, () => onProceeds(w, child, c.id, 'sale', 1_00, 310, friend))).toBe(0);
    const own = firm(w, [[child, 100], [friend, 100]]);
    expect(taxedBy(w, () => onProceeds(w, child, own.id, 'sale', 100_000_00, 100, friend))).toBe(0);
  });

  it('brought into a holding, they have cost it what they had cost, and so have the shares of it that the relative has for them', () => {
    const { w, child, friend, c } = given();
    const h = mkHolding(w, { ceoId: child, holders: [[child, 500], [friend, 500]], cash: 10 * M });
    const worth = contributeTo(w, child, h.id, c.id, 600);
    expect(worth).toBeGreaterThan(1 * M);
    expect(h.holding.books.costBasis[c.id]).toBe(1_000_00);
    // Those of the holding they had count for what they were worth.
    expect(w.persons[child]!.basis).toEqual({ [h.id]: 1_000_00 + 5 * M });
    expect(problems(w)).toEqual([]);
    // The holding sells: it pays its little part, and the relative the rest once it comes to them.
    transfer(w, friend, h.id, worth, 'purchase');
    expect(taxedBy(w, () => onProceeds(w, h.id, c.id, 'sale', worth, 600, friend))).toBeGreaterThan(0);
    transferShares(w, c.id, h.id, friend, 600);
    const paidOut = 1 * M;
    expect(taxedBy(w, () => payDividend(w, h.id, paidOut, { isForced: true }))).toBe(Math.round(RATE * Math.floor((h.shares[child]! * Math.floor(paidOut / h.sharesOutstanding)))));
  });

  it('handed out again, or had by who leaves with a branch, they cost a part of what the shares of the holding had, and no more', () => {
    const { w, child, friend, c } = given();
    const h = mkHolding(w, { ceoId: child, holders: [[child, 1_000]], owns: [] });
    contributeTo(w, child, h.id, c.id, 600);
    // The thousand they had was worth nothing.
    expect(w.persons[child]!.basis).toEqual({ [h.id]: 1_000_00 });
    const twin = structuredClone(w);
    settleReshapeOf(w, { what: 'handUp', companyId: c.id, otherId: child, fromId: h.id, shares: 300 });
    expect(c.id in w.persons[child]!.basis!).toBe(true);
    expect(sum(Object.values(w.persons[child]!.basis!))).toBe(1_000_00);
    expect(Math.abs(w.persons[child]!.basis![c.id]! - 500_00)).toBeLessThanOrEqual(1);
    // Dissolved: all of it is again of what comes out.
    settleReshapeOf(twin, { what: 'dissolve', companyId: h.id, otherId: child, fromId: child, shares: 0 });
    expect(twin.persons[child]!.basis).toEqual({ [c.id]: 1_000_00 });
    expect(twin.companies[h.id]).toBeUndefined();
    // A branch, for a part of their shares.
    const { w: other, child: leaver, c: sub } = given();
    const wide = mkHolding(other, { ceoId: friend, holders: [[friend, 1_000], [leaver, 1_000]], cash: 40 * M });
    contributeTo(other, leaver, wide.id, sub.id, 600);
    // Not what has just come in.
    other.day += 731;
    const all = other.persons[leaver]!.basis![wide.id]!, held = wide.shares[leaver]!;
    settleReshapeOf(other, { what: 'branch', companyId: sub.id, otherId: leaver, fromId: wide.id, shares: Math.floor(held / 4) });
    expect(other.persons[leaver]!.basis![wide.id]! + other.persons[leaver]!.basis![sub.id]!).toBeLessThanOrEqual(all);
    expect(other.persons[leaver]!.basis![wide.id]! + other.persons[leaver]!.basis![sub.id]!).toBeGreaterThan(0.98 * all);
    expect(problems(other)).toEqual([]);
  });

  it('of two holdings that become one, the new shares have cost what those of the other had', () => {
    const { w, child, friend, c } = given();
    const one = mkHolding(w, { ceoId: child, holders: [[child, 1_000]] }), other = mkHolding(w, { ceoId: child, holders: [[friend, 1_000], [child, 1_000]], cash: 20 * M });
    contributeTo(w, child, one.id, c.id, 600);
    settleReshapeOf(w, { what: 'merge', companyId: one.id, otherId: other.id, fromId: child, shares: 0 });
    expect(w.persons[child]!.basis).toEqual({ [other.id]: 1_000_00 + 10 * M });
    expect(other.holding.books.costBasis[c.id]).toBe(1_000_00);
    expect(problems(w)).toEqual([]);
  });

  it('left by a relative to another, and to one whom nobody had heard of, too', () => {
    const { w, child, c } = given();
    const grandchild = born(w, 5, [child]);
    die(w, child);
    expect(w.persons[grandchild]!.basis).toEqual({ [c.id]: 1_000_00 });
    die(w, w.playerId!);
  });

  it('a gain is taxed in the end whichever way it takes, and never less than if the player had sold', () => {
    // Given and sold; given, brought in, taken out and sold; given, left to a child, and sold.
    const ways: ((w: World, child: Id, companyId: Id) => Id)[] = [
      (_, child) => child,
      (w, child, companyId) => {
        const h = mkHolding(w, { ceoId: child, holders: [[child, 1_000]] });
        contributeTo(w, child, h.id, companyId, 600);
        settleReshapeOf(w, { what: 'dissolve', companyId: h.id, otherId: child, fromId: child, shares: 0 });
        return child;
      },
      (w, child) => {
        const grandchild = born(w, 25, [child]);
        die(w, child);
        w.taxDue = [];
        return grandchild;
      },
    ];
    for (const [i, way] of ways.entries()) {
      const { w, child, friend, c } = given();
      const holder = way(w, child, c.id);
      expect(c.shares[holder], `${i}`).toBe(600);
      transfer(w, friend, holder, 3 * M, 'purchase');
      expect(taxedBy(w, () => onProceeds(w, holder, c.id, 'sale', 3 * M, 600, friend)), `${i}`).toBe(RATE * (3 * M - 1_000_00));
    }
  });
});

describe('what a will does not say, where nobody has it by the rule', () => {
  /** Somebody with no relatives left, two to whom they were married once and who are heirs only by a will, and two companies, one far larger. */
  const scene = () => {
    const { w, mother, father } = alone(71);
    for (const id of [mother, father]) w.persons[id]!.deathDay = w.day;
    letGoOfDead(w, [mother, father]);
    const uncle = born(w, 60), [ada, bea] = [born(w, 58), born(w, 50)];
    setExtra(w.persons[uncle]!, 'kin', { parents: [], partners: [ada, bea], children: [], former: [ada, bea] });
    const [small, large] = [firm(w, [[uncle, 100]], 100_000), firm(w, [[uncle, 100]])];
    give(w, uncle, 5 * M);
    const write = (will: Partial<World['wills'][Id]>) => {
      w.wills[uncle] = { day: w.day, heirId: null, shares: {}, cash: [], rest: [], ...will };
      return divide(w, uncle).find(({ shares }) => shares.some(([id]) => id === large.id))!.personId;
    };
    return { w, uncle, ada, bea, small, large, write };
  };

  it('is of whom the will wants to go on, and nothing stays with the dead', () => {
    const { w, uncle, ada, bea, small, large, write } = scene();
    expect(write({ heirId: ada, cash: [[bea, 1000]] })).toBe(ada);
    w.wills[uncle] = { day: w.day, heirId: ada, shares: { [small.id]: [[ada, 1000]] }, cash: [], rest: [] };
    expect(whoHasTheRest(w, uncle)).toBe(ada);
    expect(divide(w, uncle)).toMatchObject([{ personId: ada, cash: 5 * M, shares: [[small.id, 100], [large.id, 100]] }]);
  });

  it('or else of who is left most by it, whatever comes first; and of two who are left as much, of the elder', () => {
    const { ada, bea, small, write } = scene();
    // Named first, for next to nothing; and then with one part of the money in a hundred.
    expect(write({ shares: { [small.id]: [[ada, 1000]] }, cash: [[bea, 1000]] })).toBe(bea);
    expect(write({ cash: [[ada, 10], [bea, 990]] })).toBe(bea);
    expect([write({ cash: [[bea, 500], [ada, 500]] }), write({ cash: [[ada, 500], [bea, 500]] })]).toEqual([ada, ada]);
  });
});
