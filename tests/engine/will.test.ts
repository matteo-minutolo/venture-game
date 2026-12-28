/** What who is played decides of what they leave: the will, what it comes to before it is carried out, who holds it against whom; and what they give while alive, which saves nobody anything (Task 15, R227). */
import { describe, expect, it } from 'vitest';
import { addMonths, quarterStart } from '../../src/engine/calendar';
import { companiesOf, issueShares, transferShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { askThoseGiven, divide } from '../../src/engine/estate';
import { stepTaxDueMonth, taxNeedOf, taxParts, worthForTax } from '../../src/engine/estateTax';
import { giftTerms, stepGiftsMonth } from '../../src/engine/gifts';
import { beginWedding, livingCostM } from '../../src/engine/household';
import { LAST_MONTH, settleShortfall } from '../../src/engine/insolvency';
import { mayTrade } from '../../src/engine/inside';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf } from '../../src/engine/kin';
import { balance, transfer } from '../../src/engine/ledger';
import { letGoOfDead } from '../../src/engine/memory';
import { bringKin, settleDeath } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Bequest, Cents, Id, Will, World } from '../../src/engine/types';
import { WHOLE } from '../../src/engine/legacy';
import { estateView } from '../../src/engine/views';
import { MOST_HEIRS, whoDecides, willBlock, willPreview } from '../../src/engine/will';
import { mkCompany, mkEarning, mkHolding, mkPerson, mkWorld, withPlayer } from './helpers';

const M = 1_000_000_00, OK = { ok: true }, refused = (error: string) => ({ ok: false, error });
const yearsAgo = (w: World, n: number) => w.day - Math.ceil(n * 365.2425) - 3;
const sum = (all: readonly number[]) => all.reduce((total, one) => total + one, 0);
const give = (w: World, id: Id, cash: Cents) => transfer(w, WORLD, id, cash, 'seed');
function born(w: World, age: number, parents: Id[] = []): Id {
  const { id } = bringKin(w, { firstName: `Tizio${age}`, lastName: 'Rossi', sex: 'm', birthDay: yearsAgo(w, age), familyId: parents.length === 0 ? null : w.persons[w.playerId!]!.familyId, kin: { parents, partners: [], children: [] } });
  for (const parent of parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
  return id;
}
/** A player of sixty with three children, the last still small, and nothing but so much cash. */
function parent(cash: Cents = 0) {
  const w = withPlayer('medium', { world: mkWorld(9) }), me = w.playerId!;
  for (const id of [me, ...kinOf(w, me).parents]) w.persons[id]!.birthDay -= 25 * 365;
  transfer(w, me, WORLD, balance(w, me), 'seed');
  if (cash > 0) give(w, me, cash);
  const [one, other, small] = [born(w, 30, [me]), born(w, 28, [me]), born(w, 9, [me])];
  return { w, me, one, other, small };
}
function firm(w: World, holders: [Id, number][], revenueM = 1 * M) {
  const c = mkEarning(w, revenueM);
  for (const [id, shares] of holders) issueShares(w, c.id, id, shares);
  return c;
}
const only = (id: Id): Bequest[] => [[id, WHOLE]];
const willOf = (more: Partial<Will> = {}): Omit<Will, 'day'> => ({ heirId: null, shares: {}, cash: [], rest: [], ...more });
const dies = (w: World) => {
  w.persons[w.playerId!]!.deathDay = w.day;
  return settleDeath(w, w.playerId!);
};
const slightOf = (w: World, from: Id, to: Id) => (w.bonds[from] ?? []).find((bond) => bond.to === to)?.notes.find(([kind]) => kind === 'slighted')?.[2] ?? 0;

describe('writing a will', () => {
  it('may be done, changed and torn up as often as one likes, and is told', () => {
    const { w, me, one, other } = parent();
    const c = firm(w, [[me, 100]]);
    const will = willOf({ heirId: other, shares: { [c.id]: [[one, 400], [other, 600]] }, rest: only(one) });
    expect(applyCommand(w, { c: 'writeWill', will })).toEqual(OK);
    expect(w.wills).toEqual({ [me]: { day: w.day, ...will } });
    // What was sent is not what is kept.
    will.rest.length = 0;
    expect(w.wills[me]!.rest).toEqual(only(one));
    expect(applyCommand(w, { c: 'writeWill', will: willOf({ rest: only(other) }) })).toEqual(OK);
    expect(w.news.filter(({ kind }) => kind === 'willWritten').map(({ data }) => data.how)).toEqual(['first', 'changed']);
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    expect(applyCommand(w, { c: 'writeWill', will: null })).toEqual(OK);
    expect(w.wills).toEqual({});
  });

  it('is of relatives alone, each once, in parts that come to the whole; a small child may have it all', () => {
    const { w, me, one, other, small } = parent();
    const stranger = mkPerson(w).id, dead = born(w, 40, [me]);
    w.persons[dead]!.deathDay = w.day;
    const ask = (more: Partial<Will>) => applyCommand(w, { c: 'writeWill', will: willOf(more) });
    const before = JSON.stringify(w);
    for (const id of [stranger, dead, me, 424_242]) expect(ask({ rest: only(id) }), `${id}`).toEqual(refused('notAnHeir'));
    expect(ask({ heirId: stranger })).toEqual(refused('notAnHeir'));
    const parts: Bequest[][] = [[[one, 999]], [[one, 500], [one, 500]], [[one, 1_100], [other, -100]], [[one, 500.5], [other, 499.5]], [[one, 1000], [other, 0]]];
    for (const cash of parts) expect(ask({ cash }), JSON.stringify(cash)).toEqual(refused('willParts'));
    expect(ask({ rest: Array.from({ length: MOST_HEIRS + 1 }, (_, i): Bequest => [i, 1]) })).toEqual(refused('willParts'));
    for (const bad of [{ shares: null }, { cash: 'x' }, { rest: [[one]] }] as unknown as Will[]) expect(applyCommand(w, { c: 'writeWill', will: { ...willOf(), ...bad } })).toMatchObject({ ok: false });
    expect(JSON.stringify(w)).toBe(before);
    expect(ask({ heirId: small, rest: only(small) })).toEqual(OK);
    expect(willBlock(w, me, willOf({ rest: only(small) }))).toBeNull();
  });

  it('says nothing of what they do not have: those lines are left out; and those of what is there no more the day it counts go as if there were none, and it is told', () => {
    const { w, me, one, other, small } = parent(30_000_00);
    const [c, theirs] = [firm(w, [[me, 90], [mkPerson(w).id, 10]]), firm(w, [[mkPerson(w).id, 10]])];
    expect(applyCommand(w, { c: 'writeWill', will: willOf({ shares: { [c.id]: only(one), [theirs.id]: only(one) }, rest: only(other) }) })).toEqual(OK);
    expect(Object.keys(w.wills[me]!.shares)).toEqual([String(c.id)]);
    const sold = structuredClone(w);
    transferShares(sold, c.id, me, Object.keys(theirs.shares).map(Number)[0]!, 90);
    dies(sold);
    expect(sold.news.filter(({ kind }) => kind === 'willMended')).toHaveLength(1);
    expect(balance(sold, other)).toBe(30_000_00);
    w.persons[one]!.deathDay = w.day;
    const parts = dies(w);
    // Of `one` nobody is left: theirs is for the two others by halves.
    expect(parts.map(({ personId, shares }) => [personId, shares])).toEqual([[other, [[c.id, 45]]], [small, [[c.id, 45]]]]);
    expect(w.news.some(({ kind }) => kind === 'willMended')).toBe(true);
    const whole = parent(1_00);
    applyCommand(whole.w, { c: 'writeWill', will: willOf({ rest: only(whole.one) }) });
    dies(whole.w);
    expect(whole.w.news.some(({ kind }) => kind === 'willMended')).toBe(false);
  });
});

describe('what a will comes to', () => {
  it('is what happens: shares, money, tax, what is still due, and who decides, in groups too', () => {
    let state = 7;
    const next = (n: number) => {
      state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
      return Math.floor((state / 2 ** 32) * n);
    };
    const { w: start, me } = parent();
    const spouse = born(start, 55);
    beginWedding(start, me, spouse, { ownWorth: 0, warmth: 50 });
    const friend = mkPerson(start).id;
    for (let i = 0; i < 4; i++) firm(start, [[me, 1 + next(900)], [friend, 1 + next(900)]], 1 + next(9 * M));
    const sub = mkHolding(start, { ceoId: me, holders: [[me, 600], [friend, 400]], owns: [[start.companyIds[0]!, 0.6]], cash: 2 * M });
    mkHolding(start, { ceoId: me, holders: [[me, 100]], owns: [[sub.id, 0.55]], cash: 1 * M });
    let blocked = 0, inYears = 0;
    for (let i = 0; i < 300; i++) {
      const w = structuredClone({ ...start, pack: undefined }) as unknown as World;
      w.pack = start.pack;
      give(w, me, next(next(2) === 0 ? 100 : 60 * M));
      const heirs = [...kinOf(w, me).children, spouse];
      const line = (): Bequest[] => {
        const [a, b] = [heirs[next(4)]!, heirs[next(4)]!], part = next(2) === 0 ? 500 : 1 + next(998);
        return next(4) === 0 ? [] : a === b ? only(a) : [[a, part], [b, WHOLE - part]];
      };
      const will = willOf({ heirId: heirs[next(4)]!, shares: Object.fromEntries(companiesOf(w, me).map((id) => [id, line()])), cash: line(), rest: line() });
      const before = JSON.stringify([w.companies, w.cash, w.persons, w.news.length, w.bonds]);
      const shown = willPreview(w, will);
      expect(JSON.stringify([w.companies, w.cash, w.persons, w.news.length, w.bonds])).toBe(before);
      expect(applyCommand(w, { c: 'writeWill', will })).toEqual(OK);
      const parts = dies(w);
      expect(parts).toEqual(shown.parts);
      expect(sum(parts.map(({ tax }) => tax))).toBe(shown.tax);
      expect(w.taxDue).toEqual(shown.due);
      expect(willPreview({ ...w }, null)).toBeDefined();
      for (const { companyId, after } of shown.rules) expect(whoDecides(w, companyId), `${companyId}`).toBe(after);
      blocked += Number(shown.rules.some(({ companyId, now, after }) => w.companies[companyId]!.holding !== undefined && now === me && after === null));
      inYears += Number(shown.due.length > 0);
    }
    expect([blocked > 10, inYears > 10]).toEqual([true, true]);
  }, 240_000);

});

it('says beforehand whether whoever has it will have the cash for the tax, and from which day they will not', () => {
  const heirOf = (cash: Cents) => {
    const { w, me, one } = parent(cash);
    firm(w, [[me, 900], [mkPerson(w).id, 100]], 20 * M);
    return { w, one, shown: willPreview(w, willOf({ heirId: one, rest: only(one) })) };
  };
  const { w, one, shown } = heirOf(3 * M);
  const [need] = shown.needs;
  expect(need).toEqual({ personId: one, left: shown.tax, part: Math.ceil(shown.tax / 5), cash: 3 * M, shortFrom: expect.any(Number) });
  expect(need!.left).toBeGreaterThan(3 * M);
  // As many parts as the cash is enough for are paid, and then one is not.
  const paid = Math.floor(3 * M / need!.part);
  expect(need!.shortFrom).toBe(addMonths(w.day, 12 * (paid + 1)));
  // Once it has happened it is the same of who is played, their promises included.
  const after = shown.after;
  expect(taxNeedOf(after, one)).toEqual({ left: need!.left, part: need!.part, cash: need!.cash, shortFrom: need!.shortFrom });
  after.day = addMonths(w.day, 12);
  for (let year = 1; year <= paid; year++) {
    stepTaxDueMonth(after);
    after.day = addMonths(after.day, 12);
  }
  expect(after.taxDue).toMatchObject([{ parts: 5 - paid }]);
  const rich = heirOf(400 * M).shown;
  expect(rich.needs.every(({ shortFrom }) => shortFrom === null)).toBe(true);
  expect(taxNeedOf(w, one)).toBeNull();
});

describe('who feels left out', () => {
  it('is whoever has less than half of what would have been theirs, the more the less it is, and against who has the most', () => {
    const slight = (part: number) => {
      const { w, one, other, small } = parent(9 * M);
      w.persons[small]!.deathDay = w.day;
      applyCommand(w, { c: 'writeWill', will: willOf({ rest: part === 0 ? only(one) : [[one, WHOLE - part], [other, part]] }) });
      dies(w);
      expect(slightOf(w, one, other)).toBe(0);
      return slightOf(w, other, one);
    };
    expect([slight(500), slight(250)]).toEqual([0, 0]);
    expect(slight(249)).toBe(-20);
    expect(slight(125)).toBe(-40);
    expect(slight(0)).toBe(-60);
  });

  it('is nobody without a will; nor a small child; and what they were given while alive counts, for them and against them', () => {
    const { w, me, one, other, small } = parent(40 * M);
    const plain = structuredClone(w);
    dies(plain);
    expect([one, other, small].flatMap((a) => [one, other, small].map((b) => slightOf(plain, a, b))).every((n) => n === 0)).toBe(true);
    applyCommand(w, { c: 'writeWill', will: willOf({ rest: only(one) }) });
    const all = structuredClone(w);
    dies(all);
    expect([slightOf(all, other, one), slightOf(all, small, one)]).toEqual([-60, 0]);
    // Nearly as much as their brother has, given the year before.
    const terms = giftTerms(w, me, other, null, 12 * M);
    expect(applyCommand(w, { c: 'give', to: other, companyId: null, amount: 12 * M, tax: terms.tax })).toEqual(OK);
    dies(w);
    expect(slightOf(w, other, one)).toBe(0);
    // Given away before, and nothing left but equal parts: whoever has had nothing of it knows.
    const late = parent(40 * M);
    const first = giftTerms(late.w, late.me, late.one, null, 30 * M);
    expect(applyCommand(late.w, { c: 'give', to: late.one, companyId: null, amount: 30 * M, tax: first.tax })).toEqual(OK);
    dies(late.w);
    expect(slightOf(late.w, late.other, late.one)).toBeLessThan(-20);
  });
});

describe('giving while alive', () => {
  it('moves the money or the shares, with what they had cost, and takes the tax as it was shown', () => {
    const { w, me, one, small } = parent(20 * M);
    const c = firm(w, [[me, 1_000], [mkPerson(w).id, 200]], 2 * M);
    w.player!.costBasis[c.id] = 9_000_00;
    const all = sum([...Object.values(w.cash), ...Object.values(w.holdingCash)]), terms = giftTerms(w, me, small, c.id, 600);
    expect(terms).toMatchObject({ value: worthForTax(w, c.id, 600), block: null });
    expect(terms.tax).toBeGreaterThan(0);
    expect(applyCommand(w, { c: 'give', to: small, companyId: c.id, amount: 600, tax: terms.tax })).toEqual(OK);
    expect([c.shares[me], c.shares[small]]).toEqual([400, 600]);
    expect([w.player!.costBasis[c.id], w.persons[small]!.basis]).toEqual([3_600_00, { [c.id]: 5_400_00 }]);
    expect(balance(w, me)).toBe(20 * M - terms.tax);
    expect(w.player!.taxPaidTotal).toBe(terms.tax);
    expect(w.gifts).toEqual([{ from: me, to: small, day: w.day, companyId: c.id, shares: 600, value: terms.value, tax: terms.tax }]);
    expect(applyCommand(w, { c: 'give', to: one, companyId: null, amount: 1 * M, tax: giftTerms(w, me, one, null, 1 * M).tax })).toEqual(OK);
    expect(balance(w, one)).toBe(1 * M);
    expect(sum([...Object.values(w.cash), ...Object.values(w.holdingCash)])).toBe(all);
    expect(w.news.filter(({ kind }) => kind === 'giftMade').map(({ personId, data }) => [personId, data.cash ?? data.companies])).toEqual([[small, 1], [one, 1 * M]]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is refused in words, and then changes nothing', () => {
    const { w, me, one } = parent(3 * M);
    const c = firm(w, [[me, 100], [mkPerson(w).id, 20]]), idea = mkCompany(w, { stage: 'idea' });
    issueShares(w, idea.id, me, 100);
    (w.player!.founded ??= {})[idea.id] = { id: idea.id, day: w.day, sectorId: idea.sectorId, logo: null, paidIn: 0, own: 0, taken: 0, worked: 0 } as never;
    const stranger = mkPerson(w).id, ask = (to: Id, companyId: Id | null, amount: number, tax?: Cents) => {
      const before = JSON.stringify(w);
      const result = applyCommand(w, { c: 'give', to, companyId, amount, tax: tax ?? giftTerms(w, me, to, companyId, amount).tax });
      if (!result.ok) expect(JSON.stringify(w)).toBe(before);
      return result;
    };
    for (const to of [stranger, me, 424_242]) expect(ask(to, null, 1_00)).toEqual(refused('notAnHeir'));
    for (const amount of [0, -5, 1.5, NaN]) expect(ask(one, null, amount, 0)).toEqual(refused('invalidAmount'));
    expect(ask(one, 424_242, 5)).toEqual(refused('notFound'));
    expect(ask(one, c.id, 101)).toEqual(refused('insufficientShares'));
    expect(ask(one, idea.id, 5)).toMatchObject({ ok: false });
    // Nor of a company whose shares they may not sell today, for what they know of it.
    const led = mkCompany(w, { listed: true, price: 1_00, ceoId: me });
    issueShares(w, led.id, me, 1_000);
    issueShares(w, led.id, PUBLIC, 9_000);
    const day = w.day;
    w.day = quarterStart(day) + 80;
    expect(mayTrade(w, me, led)).toMatchObject({ ok: false });
    expect(ask(one, led.id, 5)).toEqual(refused('insiderPeriod'));
    w.day = quarterStart(w.day) + 3;
    expect([mayTrade(w, me, led), ask(one, led.id, 5)]).toEqual([OK, OK]);
    w.gifts = [];
    w.day = day;
    transfer(w, WORLD, me, 3 * M - balance(w, me), 'seed');
    // Enough is left to live on for months.
    expect(ask(one, null, 3 * M)).toEqual(refused('insufficientCash'));
    const most = 3 * M - w.pack.params.estate.tax.keepMonths * livingCostM(w);
    expect(ask(one, null, most, 0)).toMatchObject(giftTerms(w, me, one, null, most).tax > 0 ? { ok: false } : OK);
    const rich = parent(50 * M);
    const { tax } = giftTerms(rich.w, rich.me, rich.one, null, 9 * M);
    expect(applyCommand(rich.w, { c: 'give', to: rich.one, companyId: null, amount: 9 * M, tax: tax - 1 })).toEqual(refused('termsChanged'));
    for (let i = 0; i < 12; i++) {
      rich.w.day += 1;
      expect(applyCommand(rich.w, { c: 'give', to: rich.one, companyId: null, amount: 1_00, tax: M })).toEqual(OK);
      expect(applyCommand(rich.w, { c: 'give', to: rich.one, companyId: null, amount: 1_00, tax: M })).toEqual(OK);
    }
    rich.w.day += 1;
    expect(rich.w.gifts).toHaveLength(12);
    expect(applyCommand(rich.w, { c: 'give', to: rich.one, companyId: null, amount: 1_00, tax: M })).toEqual(refused('enoughGifts'));
  });

  it('the day before one dies is worth nothing to anybody: the same tax, to a few cents, whatever is given, to whom and in how many pieces', () => {
    for (const pieces of [[20], [5, 5, 10], [1, 1, 1, 1], [59]]) {
      for (const crumbs of [false, true]) {
        const { w, me, one, other, small } = parent(100 * M);
        const plain = structuredClone(w);
        const heirs = [one, other, small], total = (x: World) => sum(heirs.map((id) => balance(x, id))) - sum(x.taxDue.map(({ left }) => left));
        dies(plain);
        pieces.forEach((size, i) => {
          const to = heirs[i % 3]!, { tax } = giftTerms(w, me, to, null, size * M);
          expect(applyCommand(w, { c: 'give', to, companyId: null, amount: size * M, tax })).toEqual(OK);
        });
        // A cent to each of the others does not make as many heirs.
        if (crumbs) for (const id of kinOf(w, me).parents) applyCommand(w, { c: 'give', to: id, companyId: null, amount: 1, tax: M });
        w.day += 1;
        dies(w);
        expect(total(w), JSON.stringify([pieces, crumbs])).toBeLessThanOrEqual(total(plain) + 100);
        expect(total(w)).toBeGreaterThanOrEqual(total(plain) - 100);
      }
    }
  });

  it('counts for ten years, and then is forgotten', () => {
    const { w, me, one } = parent(50 * M);
    applyCommand(w, { c: 'give', to: one, companyId: null, amount: 5 * M, tax: M });
    w.day = addMonths(w.day, 119);
    stepGiftsMonth(w);
    expect(w.gifts).toHaveLength(1);
    w.day = addMonths(w.day, 1);
    stepGiftsMonth(w);
    expect(w.gifts).toEqual([]);
    expect(me).toBe(w.playerId);
  });

  it('comes back for debts, the last first, within five years and only as far as it takes; and then who gave it may go on', () => {
    const ruin = (years: number) => {
      const { w, me, one, other } = parent(20 * M);
      for (const to of [one, other]) expect(applyCommand(w, { c: 'give', to, companyId: null, amount: 2 * M, tax: M })).toEqual(OK);
      transfer(w, me, WORLD, balance(w, me) + 3 * M, 'living');
      w.day = addMonths(w.day, 12 * years);
      w.player!.negativeMonths = LAST_MONTH;
      settleShortfall(w);
      return { w, me, one, other };
    };
    const { w, me, one, other } = ruin(4);
    expect([balance(w, me), balance(w, one), balance(w, other), w.player!.gameOver]).toEqual([0, 1 * M, 0, false]);
    expect(w.gifts.map(({ to, value }) => [to, value])).toEqual([[one, 1 * M]]);
    expect(w.news.filter(({ kind }) => kind === 'giftAnswers').map(({ personId, data }) => [personId, data])).toEqual([[other, { cash: 2 * M }], [one, { cash: 1 * M }]]);
    const late = ruin(6);
    expect([balance(late.w, late.one), late.w.player!.gameOver]).toEqual([2 * M, true]);
  });

  it('nothing else ever comes back from a relative: what they owe or lose is theirs', () => {
    const { w, me, one } = parent(20 * M);
    const c = firm(w, [[me, 1_000], [mkPerson(w).id, 200]]);
    expect(applyCommand(w, { c: 'give', to: one, companyId: c.id, amount: 900, tax: 20 * M })).toEqual(OK);
    transfer(w, me, WORLD, balance(w, me) + 1_000_00, 'living');
    settleShortfall(w);
    // Not as long as there is something of their own to sell.
    expect([balance(w, one), c.shares[one]]).toEqual([0, 900]);
  });
});

describe('what R227 decides', () => {
  /** The mother of who is played leaves them shares worth a lot, and so much cash. */
  function heir(cash: Cents) {
    const { w, me } = parent();
    const [mother, father] = kinOf(w, me).parents as [Id, Id];
    for (const id of [mother, father]) if (balance(w, id) > 0) transfer(w, id, WORLD, balance(w, id), 'seed');
    w.persons[father]!.deathDay = w.day;
    firm(w, [[mother, 900], [mkPerson(w).id, 100]], 20 * M);
    if (cash > 0) give(w, mother, cash);
    w.persons[mother]!.deathDay = w.day;
    const [part] = settleDeath(w, mother);
    return { w, me, mother, tax: part!.tax };
  }

  it('an heir who is played owes in five equal parts what is in shares, even with the cash there, and may pay it all whenever they like', () => {
    const { w, me, mother, tax } = heir(400 * M);
    expect(balance(w, me)).toBe(400 * M);
    expect(w.taxDue).toEqual([{ personId: me, fromId: mother, left: tax, parts: 5, nextDay: addMonths(w.day, 12) }]);
    const later = structuredClone(w);
    expect(applyCommand(w, { c: 'payTaxDue', fromId: 424_242 })).toEqual(refused('notFound'));
    expect(applyCommand(w, { c: 'payTaxDue', fromId: mother })).toEqual(OK);
    expect([balance(w, me), w.taxDue, w.player!.taxPaidTotal]).toEqual([400 * M - tax, [], tax]);
    expect(w.news.at(-1)).toMatchObject({ kind: 'taxOver' });
    // Nothing is asked of who is played before its day.
    later.day = addMonths(later.day, 11);
    stepTaxDueMonth(later);
    expect(balance(later, me)).toBe(400 * M);
    later.day = addMonths(later.day, 1);
    stepTaxDueMonth(later);
    expect(balance(later, me)).toBe(400 * M - Math.ceil(tax / 5));
    transfer(later, me, WORLD, balance(later, me), 'living');
    expect(applyCommand(later, { c: 'payTaxDue', fromId: mother })).toEqual(refused('insufficientCash'));
  });

  it('a relative pays with the cash they have, but for what they live on, at once and each month after; the parts are for the rest', () => {
    const { w } = parent();
    const dead = born(w, 80), child = born(w, 50, [dead]);
    firm(w, [[dead, 900], [mkPerson(w).id, 100]], 20 * M);
    give(w, dead, 10 * M);
    w.persons[dead]!.deathDay = w.day;
    const [part] = settleDeath(w, dead), keeps = 6 * w.pack.params.lifestyles[1];
    expect(balance(w, child)).toBe(keeps);
    expect(w.taxDue).toMatchObject([{ left: part!.tax - (10 * M - keeps), parts: 5 }]);
    give(w, child, 3 * M);
    const { left } = w.taxDue[0]!;
    stepTaxDueMonth(w);
    expect([balance(w, child), w.taxDue[0]!.left, w.taxDue[0]!.parts]).toEqual([keeps, left - 3 * M, 5]);
  });

  it('on a separation what the shares had cost goes to who has them, and the gain is taxed the day they sell', () => {
    const { w, me } = parent(200_000_00);
    const spouse = born(w, 50);
    beginWedding(w, me, spouse, { ownWorth: 0, warmth: 50 });
    const c = mkCompany(w, { listed: true, price: 100_00, ceoId: mkPerson(w).id });
    issueShares(w, c.id, me, 400_000);
    issueShares(w, c.id, PUBLIC, 600_000);
    w.player!.costBasis[c.id] = 4_000_00;
    const all = w.player!.costBasis[c.id]!;
    expect(applyCommand(w, { c: 'separate', settlement: 100 * M, shares: [c.id] })).toEqual(OK);
    const had = c.shares[spouse]!;
    expect(had).toBeGreaterThan(0);
    expect(w.persons[spouse]!.basis![c.id]! + w.player!.costBasis[c.id]!).toBe(all);
    expect(checkInvariants(w)).toEqual([]);
  });
});

it('taxes a gift as a part of an estate: what is given and what is paid for it, together', () => {
  const { w, me, one } = parent(100 * M);
  const { tax } = giftTerms(w, me, one, null, 20 * M);
  // Of twenty and of the tax itself, but for the first million: t = 5% of (19 + t).
  expect(tax).toBe(1 * M);
  applyCommand(w, { c: 'give', to: one, companyId: null, amount: 20 * M, tax });
  const parts = divide(w, me);
  taxParts(w, me, parts);
  expect(sum(parts.map((part) => part.tax))).toBeGreaterThan(0);
});

it('the page says beforehand who has what the will does not say, where nobody has it by the rule; and nothing where there is nothing to say', () => {
  const w = withPlayer('medium', { world: mkWorld(77) }), me = w.playerId!, parents = kinOf(w, me).parents;
  for (const id of parents) w.persons[id]!.deathDay = w.day;
  letGoOfDead(w, parents);
  // One who is theirs by marriage alone, as somebody's widow.
  const inLaw = bringKin(w, { firstName: 'Ada', lastName: 'Rossi', sex: 'f', birthDay: w.day - 40 * 366, familyId: null, kin: { parents: [], partners: [parents[0]!], children: [] } }).id;
  const line: Bequest[] = [[inLaw, 1000]], none = { heirId: null, shares: {}, cash: [] as Bequest[], rest: [] as Bequest[] };
  const said = (will: Omit<Will, 'day'> | null) => estateView(w, me, will)!.omitted?.id ?? null;
  expect(said(null)).toBeNull();
  // All of what they have is money.
  expect([said({ ...none, cash: line }), said({ ...none, heirId: inLaw }), said({ ...none, rest: line })]).toEqual([null, inLaw, null]);
});

it('for the debts of who has died, whoever was given something answers in proportion, to the cent and never beyond it', () => {
  const answer = (given: readonly Cents[], debt: Cents) => {
    const { w, me } = parent(0);
    const people = given.map(() => mkPerson(w).id);
    given.forEach((value, i) => w.gifts.push({ from: me, to: people[i]!, day: w.day - 10, companyId: null, shares: 0, value, tax: 0 }));
    w.taxDue = [{ personId: me, fromId: people[0]!, left: debt, parts: 5, nextDay: w.day + 100 }];
    w.persons[me]!.deathDay = w.day;
    askThoseGiven(w, me);
    return people.map((id) => w.taxDue.filter(({ personId, fromId }) => personId === id && fromId === me).reduce((sum, { left }) => sum + left, 0));
  };
  expect(answer([30, 20, 10], 6)).toEqual([3, 2, 1]);
  expect(sum(answer([100, 100, 100], 200))).toBe(200);
  expect(answer([100, 100, 100], 200).every((one) => one === 66 || one === 67)).toBe(true);
  // No more than there was: the rest is owed by nobody.
  expect(answer([100, 1, 50], 1_000)).toEqual([100, 1, 50]);
  expect(answer([1, 1, 1], 2).sort()).toEqual([0, 1, 1]);
  // Of two gifts to the same person, together.
  const { w, me, one, other } = parent(0);
  for (const [to, value] of [[one, 10], [other, 20], [one, 30]] as const) w.gifts.push({ from: me, to, day: w.day - 10, companyId: null, shares: 0, value, tax: 0 });
  w.taxDue = [{ personId: me, fromId: one, left: 30, parts: 5, nextDay: w.day + 100 }];
  w.persons[me]!.deathDay = w.day;
  askThoseGiven(w, me);
  expect(w.taxDue.filter(({ fromId }) => fromId === me).map(({ personId, left }) => [personId, left])).toEqual([[one, 20], [other, 10]]);
});
