/** An idea led by who founded it spends less, until others put money in it, it is an idea no more, or somebody else leads it (R152). */
import { describe, expect, it } from 'vitest';
import { addMonths, monthsBetween } from '../../src/engine/calendar';
import { monthlyBurn, runwayMonths, stepCompanyMonth } from '../../src/engine/financials';
import { founderRules, ideaCostsM, leadersFor, monthsOfCash, monthsOfMoney } from '../../src/engine/founding';
import { insidePicture } from '../../src/engine/inside';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { askCostsM, commit, maybeProposeRound, moneyLasts, openRound, usualCostsM } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { WORLD } from '../../src/engine/types';
import { monthsPaid } from '../../src/engine/moneyAhead';
import type { Company, FoundedCompany, World } from '../../src/engine/types';
import { foundedView, foundingView } from '../../src/engine/views/founding';
import { closeNow, mkPerson, smallWorld, withPlayer } from './helpers';

const me = (w: World) => w.playerId!;
const SECTOR = 'software';
const CAPITAL = 200_000_00;
const kept = (w: World, c: Company): FoundedCompany => w.player!.founded![c.id]!;

/** One founded by command, led by the player or by who asks the least. The same in every world but for that. */
function found(byMe = true, leanCosts = 0.7): { w: World; c: Company } {
  const w = withPlayer('large', byMe ? {} : { world: smallWorld(5, 0.1) });
  founderRules(w).leanCosts = leanCosts;
  const leader = byMe ? null : leadersFor(w, me(w), SECTOR)[0]!;
  const answer = applyCommand(w, { c: 'foundCompany', sectorId: SECTOR, name: 'Prova Fondata', capital: CAPITAL, lead: leader, poolPermille: 0, logo: null });
  expect(answer.ok).toBe(true);
  return { w, c: w.companies[w.companyIds.at(-1)!]! };
}
/** What a month costs, without the pay of those at the top. */
function month({ w, c }: { w: World; c: Company }): number {
  w.day = addMonths(w.day, 1);
  const pay = c.ceoPayM;
  stepCompanyMonth(w, c);
  return c.costsM - Math.max(pay, c.ceoPayM);
}
/** Closes a round in which that holder puts everything. */
function raise(w: World, c: Company, holderId: number): void {
  transfer(w, WORLD, holderId, 500_000_00, 'seed');
  const round = openRound(w, c.id, 50_000_00, 10_00);
  expect(commit(w, round.id, holderId, 50_000_00)).toBe('ok');
  closeNow(w, round);
  expect(round.status).toBe('closed');
}

describe('an idea led by who founded it', () => {
  it('spends less, and only that: its work is worth as much, and what is spent is what counts', () => {
    const [lean, full] = [found(), found(true, 1)];
    const [a, b] = [month(lean), month(full)];
    expect(Math.abs(a - 0.7 * b)).toBeLessThanOrEqual(1);
    expect(balance(lean.w, lean.c.id) - balance(full.w, full.c.id)).toBe(b - a);
    expect([lean.c.quality, lean.c.polish, lean.c.employees]).toEqual([full.c.quality, full.c.polish, full.c.employees]);
    expect([kept(lean.w, lean.c).worked, kept(full.w, full.c).worked]).toEqual([a, b]);
    expect(checkInvariants(lean.w)).toEqual([]);
    expect(serialize(deserialize(serialize(lean.w)))).toBe(serialize(lean.w));
  });

  it('is said to spend the same before founding, on its page and to investors', () => {
    const s = found();
    const { w, c } = s;
    const sector = foundingView(w, me(w))!.sectors.find(({ id }) => id === SECTOR)!;
    expect(sector.leanCostsM).toBe(ideaCostsM(w, SECTOR, true));
    expect(sector.costsM).toBe(ideaCostsM(w, SECTOR));
    expect(Math.abs(sector.leanCostsM - 0.7 * sector.costsM)).toBeLessThanOrEqual(1);
    expect(foundedView(w, me(w), c)!.addMoney!.burnM).toBe(sector.leanCostsM);
    const spent = month(s);
    // As somebody average would: the founder may be a little better or worse.
    expect(spent / sector.leanCostsM).toBeCloseTo(1, 1);
  });

  it('asks investors for what it will spend once their money is in, and counts the months left as before it was founded', () => {
    const [lean, full] = [found(), found(true, 1)];
    const [spent] = [month(lean), month(full)];
    expect(usualCostsM(lean.w, lean.c)).toBe(usualCostsM(full.w, full.c));
    expect(Math.abs(askCostsM(lean.w, lean.c) - askCostsM(full.w, full.c))).toBeLessThanOrEqual(2);
    const target = ({ w, c }: typeof lean, cash: number) => {
      w.player!.delegated = {};
      founderRules(w).idea.rounds.chance = [1, 1, 1, 1, 1];
      founderRules(w).idea.rounds.months = [20, 20, 20, 20, 20];
      transfer(w, c.id, WORLD, balance(w, c.id) - cash, 'costs');
      return maybeProposeRound(w, c)!.payload.targetAmount! / askCostsM(full.w, full.c);
    };
    // For fewer months than at what it spends today: it will spend more. For as many as wherever its months are told.
    const { months } = monthsPaid(foundedView(lean.w, me(lean.w), lean.c)!.addMoney!.costsAhead, balance(lean.w, lean.c.id));
    expect(moneyLasts(lean.w, lean.c)).toBe(months);
    expect(months).toBeLessThan(Math.floor(balance(lean.w, lean.c.id) / spent));
    expect(target(lean, 20_000_00)).toBeCloseTo(target(full, 20_000_00), 1);
  });

  it('its picture from inside says that money is short by the months that the page tells, not by what it spends today', () => {
    const { w, c } = found();
    // It is about to begin to sell, and to spend more.
    while (monthsBetween(c.foundedDay, w.day) < w.pack.params.model.stageGates.seed.minAgeMonths - 1) month({ w, c });
    expect(c.stage).toBe('idea');
    const till = (cash: number) => {
      const now = balance(w, c.id);
      if (now > cash) transfer(w, c.id, WORLD, now - cash, 'costs');
      else transfer(w, WORLD, c.id, cash - now, 'investment');
      return insidePicture(w, me(w), c)!.brake;
    };
    const burn = Math.round(monthlyBurn(c));
    expect(till(7 * burn)).toBe('cash');
    expect([monthsOfCash(w, c) < 6, runwayMonths(w, c) < 6]).toEqual([true, false]);
    expect(till(60 * burn)).not.toBe('cash');
  });

  it('what is paid to those at the top is no part of the saving, and hiring brings no more', () => {
    const s = found();
    month(s);
    const before = askCostsM(s.w, s.c);
    s.c.ceoPayM = 5_000_00;
    expect(askCostsM(s.w, s.c)).toBeLessThanOrEqual(before);
  });

  it('makes the money last longer, as it is told', () => {
    const { w } = found();
    const mine = monthsOfMoney(w, SECTOR, 100_000_00).months;
    expect(mine).toBeGreaterThan(monthsOfMoney(w, SECTOR, 100_000_00, 0).months);
    const lived = found();
    transfer(lived.w, lived.c.id, WORLD, balance(lived.w, lived.c.id) - 95_000_00, 'costs');
    let months = 0;
    while (balance(lived.w, lived.c.id) >= 0 && months < 24) { month(lived); if (balance(lived.w, lived.c.id) >= 0) months++; }
    expect(Math.abs(months - mine)).toBeLessThanOrEqual(1);
  });

  it('one led by somebody else spends as always', () => {
    const { w, c } = found(false);
    expect(kept(w, c).lean).toBeUndefined();
    expect(month({ w, c }) / ideaCostsM(w, SECTOR)).toBeCloseTo(1, 1);
    // Nor does it begin when the founder takes the lead later.
    appointCeo(w, c, me(w), 'dismissed');
    expect(kept(w, c).lean).toBeUndefined();
  }, 30_000);
});

describe('it ends for good', () => {
  const ends = ({ w, c }: { w: World; c: Company }) => {
    expect(kept(w, c).lean).toBeUndefined();
    expect(month({ w, c }) / month(found())).toBeGreaterThan(1.3);
    expect(checkInvariants(w)).toEqual([]);
  };

  it('when a round closes with money of others, and not with the founder\'s own', () => {
    const s = found();
    const { w, c } = s;
    raise(w, c, me(w));
    expect(applyCommand(w, { c: 'addOwnMoney', companyId: c.id, amount: 20_000_00 })).toEqual({ ok: true });
    expect(kept(w, c).lean).toBe(true);
    raise(w, c, mkPerson(w).id);
    ends(s);
  });

  it('when somebody else leads it: coming back does not bring it back', () => {
    const s = found();
    appointCeo(s.w, s.c, mkPerson(s.w).id, 'resigned');
    expect(kept(s.w, s.c).lean).toBeUndefined();
    appointCeo(s.w, s.c, me(s.w), 'dismissed');
    ends(s);
  });

  it('when it is an idea no more, which comes with the months', () => {
    const s = found();
    for (let i = 0; i < 24 && s.c.stage === 'idea'; i++) { expect(kept(s.w, s.c).lean).toBe(true); month(s); }
    expect(s.c.stage).toBe('seed');
    expect(kept(s.w, s.c).lean).toBeUndefined();
  });

  it('a save in which it goes on after that is damaged', () => {
    const { w, c } = found();
    c.stage = 'seed';
    expect(checkInvariants(w).join()).toContain('lean');
  });
});
