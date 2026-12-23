/** What an observer can tell of the skill of a person: one opinion per person, not per post. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { issueShares } from '../../src/engine/captable';
import { aiVote, openMotion } from '../../src/engine/governance';
import { skillStars, stars, stepNameFactor, nameTarget } from '../../src/engine/knowledge';
import { addRole, removeRole } from '../../src/engine/roles';
import { deserialize } from '../../src/engine/save';
import { WORLD } from '../../src/engine/types';
import type { Company, ExecArea, Id, MonthPoint, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { mkCompany, mkFund, mkPerson, mkWorld, withPlayer } from './helpers';

const YEAR = 366;
const middle = ({ low, high }: { low: number; high: number }) => (low + high) / 2;
const width = ({ low, high }: { low: number; high: number }) => high - low;

/** People of every skill, from the worst to the best. */
function people(w: World, n: number): { id: Id; skill: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const skill = 0.02 + (0.96 * ((i * 37) % n)) / (n - 1);
    return { id: mkPerson(w, { skill }).id, skill };
  });
}

/** A company led by the person, of which the observer holds 2%, since `years` years. */
function ledBy(w: World, ceoId: Id, observerId: Id, years = 0): Company {
  const c = mkCompany(w, { ceoId, ceoSinceDay: w.day - years * YEAR, foundedDay: w.day - 10 * YEAR });
  issueShares(w, c.id, mkPerson(w).id, 980_000);
  issueShares(w, c.id, observerId, 20_000);
  if (observerId !== w.playerId) w.heldSince[`${observerId}:${c.id}`] = w.day - years * YEAR;
  else w.player!.insiderSince[c.id] = w.day - years * YEAR;
  return c;
}

function makeExec(w: World, c: Company, area: ExecArea, personId: Id, years: number): void {
  const sinceDay = w.day - years * YEAR;
  c.execs[area] = { personId, sinceDay, salaryM: 0 };
  addRole(w, { personId, companyId: c.id, kind: 'cLevel', area, sinceDay });
}

describe('the stars of a person', () => {
  it('always contains the truth and is at least a star wide', () => {
    const w = withPlayer('medium');
    const fund = mkFund(w).id;
    const rng = JSON.stringify(w.rng);
    for (const { id, skill } of people(w, 300)) {
      const within = ledBy(w, id, fund, id % 5);
      for (const observer of [w.playerId!, WORLD, fund, id + 1]) {
        const { low, high } = skillStars(w, observer, id);
        expect([low * 2, high * 2].every(Number.isInteger)).toBe(true);
        expect(low).toBeGreaterThanOrEqual(1);
        expect(high).toBeLessThanOrEqual(5);
        expect(low).toBeLessThanOrEqual(1 + 4 * skill);
        expect(high).toBeGreaterThanOrEqual(1 + 4 * skill);
        expect(high - low).toBeGreaterThanOrEqual(1);
        expect(stars(w, observer, within, 'ceo')).toEqual({ low, high });
      }
    }
    expect(JSON.stringify(w.rng)).toBe(rng);
  });

  it('is the same from outside whichever company the person leads', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    for (const { id } of people(w, 40)) {
      const a = mkCompany(w, { ceoId: id });
      const before = skillStars(w, player, id);
      expect(stars(w, player, a, 'ceo')).toEqual(before);

      removeRole(w, id, a.id, 'ceo');
      a.ceoId = mkPerson(w).id;
      expect(skillStars(w, player, id)).toEqual(before);
      const b = mkCompany(w, { ceoId: id });
      expect(skillStars(w, player, id)).toEqual(before);
      expect(stars(w, player, b, 'ceo')).toEqual(before);
    }
  });

  it('is one opinion of who holds two posts', () => {
    const w = mkWorld(1);
    const fund = mkFund(w).id;
    for (const { id } of people(w, 40)) {
      const led = ledBy(w, id, fund);
      const served = ledBy(w, mkPerson(w).id, fund);
      makeExec(w, served, 'finance', id, 0);
      expect(stars(w, fund, led, 'ceo')).toEqual(skillStars(w, fund, id));
      // Both companies seen from within: the same draw, not two to be crossed.
      const one = skillStars(w, fund, id);
      removeRole(w, id, served.id, 'cLevel', 'finance');
      served.execs.finance = null;
      expect(skillStars(w, fund, id)).toEqual(one);
    }
  });

  it('is one public opinion for the player outside', () => {
    const w = withPlayer('medium');
    const fund = mkFund(w).id;
    const all = people(w, 50);
    for (const { id } of all) mkCompany(w, { ceoId: id });
    for (const { id } of all) expect(skillStars(w, w.playerId!, id)).toEqual(skillStars(w, WORLD, id));
    expect(all.some(({ id }) => middle(skillStars(w, fund, id)) !== middle(skillStars(w, WORLD, id)))).toBe(true);
  });

  it('draws again from within, so that two views cannot be crossed', () => {
    const w = withPlayer('medium');
    const player = w.playerId!;
    let differ = 0;
    for (const { id } of people(w, 200)) {
      const outside = skillStars(w, player, id);
      const c = mkCompany(w, { ceoId: id });
      expect(skillStars(w, player, id)).toEqual(outside);
      issueShares(w, c.id, mkPerson(w).id, 980_000);
      issueShares(w, c.id, player, 20_000);
      const within = skillStars(w, player, id);
      if (middle(within) !== middle(outside)) differ += 1;
    }
    expect(differ).toBeGreaterThan(150);
  });

  it('sees from outside a person who holds no operative post there', () => {
    const w = mkWorld(1);
    const fund = mkFund(w).id;
    for (const { id } of people(w, 40)) {
      const outside = skillStars(w, fund, id);
      const c = ledBy(w, mkPerson(w).id, fund, 5);
      c.board = {
        size: 3, chairId: id, investorRights: [],
        seats: [{ personId: id, kind: 'independent', holderId: null, sinceDay: w.day }],
      };
      addRole(w, { personId: id, companyId: c.id, kind: 'chair', area: null, sinceDay: w.day });
      expect(skillStars(w, fund, id)).toEqual(outside);
    }
  });

  it('sharpens after three years together', () => {
    const w = mkWorld(1);
    const { holderStarsHalfWidth: half } = w.pack.params.knowledge;
    expect(half).toBe(0.75);
    const fund = mkFund(w).id;
    const sharp = 2 * Math.max(0.5, half - 0.5) + 0.5;
    const plain: number[] = [];
    for (const { id } of people(w, 100)) {
      const [old, fresh, late] = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
      // Holder and executive for four years; an executive come a year ago; a holder come a year ago.
      makeExec(w, ledBy(w, id, fund, 4), 'finance', old, 4);
      makeExec(w, ledBy(w, mkPerson(w).id, fund, 4), 'product', fresh, 1);
      makeExec(w, ledBy(w, mkPerson(w).id, fund, 1), 'product', late, 4);

      expect(width(skillStars(w, fund, old))).toBeLessThanOrEqual(sharp);
      expect(width(skillStars(w, fund, id))).toBeLessThanOrEqual(sharp);
      for (const junior of [fresh, late]) {
        const seen = width(skillStars(w, fund, junior));
        expect(seen).toBeLessThanOrEqual(2 * half + 0.5);
        plain.push(seen);
      }
    }
    expect(sharp).toBe(1.5);
    // The plain holder's width, not the sharper one.
    expect(plain.filter((seen) => seen > 1).length).toBeGreaterThan(plain.length / 2);
  });

  it('takes the sharpest of the views the observer has of the person', () => {
    const w = mkWorld(1);
    const fund = mkFund(w).id;
    for (const { id } of people(w, 40)) {
      // Led for a year where the fund has just come; an executive for four where it has been for four.
      ledBy(w, id, fund, 1);
      const alone = skillStars(w, fund, id);
      makeExec(w, ledBy(w, mkPerson(w).id, fund, 4), 'operations', id, 4);
      expect(width(skillStars(w, fund, id))).toBe(1);
      expect(width(alone)).toBeGreaterThanOrEqual(1);
    }
  });

  it('a new opinion of a CEO moves no price at once', () => {
    const w = mkWorld(1);
    const { monthlyStep, perCeoStar } = w.pack.params.model.reputation;
    expect(perCeoStar).toBeGreaterThan(0);
    const history: MonthPoint[] = Array.from({ length: 12 }, (_, i) => ({
      day: w.day - 30 * (12 - i), revenue: 5_000_00, profit: 0, cash: 0, valuation: 0,
    }));
    const poor = mkPerson(w, { skill: 0.1 }).id;
    const c = mkCompany(w, { ceoId: poor, stage: 'early', history });
    c.nameFactor = nameTarget(w, c);
    const before = { ...c };
    const value = trueValuation(w, c);
    expect(value).toBeGreaterThan(0);

    const good = mkPerson(w, { skill: 0.9 }).id;
    expect(middle(skillStars(w, WORLD, good)) - middle(skillStars(w, WORLD, poor))).toBeGreaterThanOrEqual(2);
    removeRole(w, poor, c.id, 'ceo');
    c.ceoId = good;
    addRole(w, { personId: good, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day });

    expect(nameTarget(w, c)).toBeGreaterThan(before.nameFactor * Math.exp(monthlyStep));
    expect(trueValuation(w, c)).toBe(value);
    expect(c).toMatchObject({
      nameFactor: before.nameFactor, marketView: before.marketView, maturity: before.maturity, price: before.price,
    });
    stepNameFactor(w, c);
    expect(c.nameFactor).toBeGreaterThan(before.nameFactor);
    expect(c.nameFactor / before.nameFactor).toBeLessThanOrEqual(Math.exp(monthlyStep) + 1e-12);
  });

  it('opening a game of the last layer-1 version leaves every price of a name as saved', () => {
    const text = gunzipSync(readFileSync(new URL('../fixtures/v4-5237c85.vgsave', import.meta.url))).toString('utf8');
    const saved = JSON.parse(text).companies as Record<string, Pick<Company, 'nameFactor' | 'marketView' | 'maturity' | 'price'>>;
    const w = deserialize(text);
    expect(w.pack.params.model.reputation.perCeoStar).toBeGreaterThan(0);
    expect(Object.keys(w.companies)).toEqual(Object.keys(saved));
    for (const c of Object.values(w.companies)) {
      const { nameFactor, marketView, maturity, price } = saved[c.id]!;
      expect(c).toMatchObject({ nameFactor, marketView, maturity, price });
    }
    // The opinion of some CEO is new, all the same: the belief will follow by its monthly step.
    const moved = Object.values(w.companies).filter((c) => Math.abs(Math.log(nameTarget(w, c) / c.nameFactor)) > 1e-9);
    expect(moved.length).toBeGreaterThan(0);
  });

  it('tells the player their own skill exactly', () => {
    const w = withPlayer('medium');
    expect(skillStars(w, w.playerId!, w.playerId!)).toEqual({ low: 3, high: 3 });
    // Everybody else sees a range.
    expect(width(skillStars(w, WORLD, w.playerId!))).toBeGreaterThanOrEqual(1);
  });

  it('tells nobody else their own skill exactly: they see themself as an old insider would', () => {
    const w = withPlayer('medium');
    const half = Math.max(0.5, w.pack.params.knowledge.holderStarsHalfWidth - 0.25);
    const seen = people(w, 60).map(({ id, skill }) => ({ skill, own: skillStars(w, id, id) }));
    for (const { skill, own } of seen) {
      // A range like any other, with the truth inside.
      expect(width(own)).toBeGreaterThanOrEqual(1);
      expect(width(own)).toBeLessThanOrEqual(2 * half + 0.5);
      expect(own.low).toBeLessThanOrEqual(1 + 4 * skill);
      expect(own.high).toBeGreaterThanOrEqual(1 + 4 * skill);
    }
    // Its middle is not the truth: it strays as that of anybody who has long been inside.
    const exact = seen.filter(({ skill, own }) => middle(own) === Math.round((1 + 4 * skill) * 2) / 2);
    expect(exact.length).toBeLessThan(seen.length * 0.8);
    // Leading a company, alone or with others, does not sharpen it into the truth either.
    const { id } = mkPerson(w, { skill: 0.3 });
    const before = skillStars(w, id, id);
    ledBy(w, id, id, 5);
    expect(skillStars(w, id, id)).toEqual(before);
    // The player still knows themself.
    expect(skillStars(w, w.playerId!, w.playerId!)).toEqual({ low: 3, high: 3 });
  });

  it('a CEO who holds shares votes on their own removal without knowing their true skill', () => {
    const w = mkWorld(4);
    const POOR = 2.5;
    let [votes, wrong, yes] = [0, 0, 0];
    for (const { id, skill } of people(w, 300)) {
      const c = ledBy(w, id, id, 5);
      const motion = openMotion(w, c.id, 'replaceCeo', null, {});
      const vote = aiVote(w, motion, id);
      const deserved = Math.round((1 + 4 * skill) * 2) / 2 < POOR;
      votes += 1;
      if (vote === 'yes') yes += 1;
      if ((vote === 'yes') !== deserved) wrong += 1;
    }
    // Some of them think themselves poor, but the vote does not tell who truly is.
    expect(yes).toBeGreaterThan(0);
    expect(wrong).toBeGreaterThan(votes * 0.02);
  });

  it('takes for average whoever is nobody', () => {
    const w = mkWorld(1);
    const fund = mkFund(w).id;
    const c = ledBy(w, 9999, fund, 5);
    for (const observer of [fund, WORLD, 77]) {
      const { low, high } = skillStars(w, observer, 9999);
      expect(low).toBeLessThanOrEqual(3);
      expect(high).toBeGreaterThanOrEqual(3);
      expect(stars(w, observer, c, 'ceo')).toEqual({ low, high });
    }
  });
});
