/** What a company does about whoever is overtaking it: how much it spends, what it gets for it, and who can tell. */
import { describe, expect, it } from 'vitest';
import { addMonths } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { stepChallengeMonth } from '../../src/engine/challenges';
import { applyCommand } from '../../src/engine/commands';
import { monthlyCosts, stepCompanyMonth } from '../../src/engine/financials';
import { transfer } from '../../src/engine/ledger';
import { challengeOnPrice } from '../../src/engine/longRun';
import { answerMonth, challengeOutlook } from '../../src/engine/setbacks';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo, hireExec, vacate } from '../../src/engine/team';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { companyView } from '../../src/engine/views';
import { mkCompany, mkPerson, mkTeam, setSkill, withPlayer } from './helpers';

/** A listed company just seen to be at risk, led by the player; it falls after so many months. */
function atRisk(fallsAfter = 20, product = 0.5): { w: World; c: Company; player: Id } {
  const w = withPlayer('large');
  const player = w.playerId!;
  const c = mkCompany(w, {
    stage: 'mature', quality: 0.9, ceoId: mkPerson(w).id, revenueM: 100_000_00, costsM: 80_000_00, employees: 20, listed: true, price: 1_00,
  });
  mkTeam(w, c);
  setSkill(w.persons[c.execs.product!.personId]!, product);
  issueShares(w, c.id, player, 1_000);
  transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 23), revenue: 100_000_00, profit: 20_000_00, cash: 0, valuation: 0 });
  c.challenge = { sinceDay: w.day, fallsOn: addMonths(w.day, fallsAfter), endsOn: addMonths(w.day, fallsAfter + 40), keep: 0.5, fallen: false, answer: 0 };
  appointCeo(w, c, player, 'founded');
  return { w, c, player };
}
const spend = (w: World, c: Company, effort: 0 | 1 | 2) => applyCommand(w, { c: 'answerChallenge', companyId: c.id, effort });
function months(w: World, c: Company, n: number, each: (w: World, c: Company) => void = stepChallengeMonth): void {
  for (let i = 0; i < n; i++) {
    w.day = addMonths(w.day, 1);
    each(w, c);
  }
}

describe('answering who is overtaking', () => {
  it('takes something from all costs, by the effort, from the choice to the fall', () => {
    const { w, c } = atRisk(6);
    const costs = () => monthlyCosts(w, c, w.pack.sectors[0]!);
    const none = costs();
    const [price, value] = [c.price, trueValuation(w, c)];
    for (const [effort, more] of [[1, 1.03], [2, 1.08], [0, 1]] as const) {
      expect(spend(w, c, effort)).toEqual({ ok: true });
      expect(costs() / none).toBeCloseTo(more, 5);
      // Nothing moves on the day of the choice.
      expect([c.price, trueValuation(w, c)]).toEqual([price, value]);
    }
    expect(c.challenge).not.toHaveProperty('effort');
    spend(w, c, 2);
    months(w, c, 6);
    expect(c.challenge).toMatchObject({ fallen: true });
    expect(c.challenge).not.toHaveProperty('effort');
    const { answer } = c.challenge!;
    months(w, c, 3);
    expect(c.challenge!.answer).toBe(answer);
    expect(spend(w, c, 2)).toEqual({ ok: false, error: 'notAllowed' });
  });

  it('with an average head of product, a year and a half of all it can covers a bit more than half', () => {
    const { w, c } = atRisk(24);
    spend(w, c, 2);
    months(w, c, 18);
    expect(c.challenge!.answer).toBeCloseTo(18 * 0.035, 9);
  });

  it('loses fewer customers, and with a very good head of product holds off in twenty months', () => {
    const [idle, busy] = ([0, 2] as const).map((effort) => {
      const { w, c } = atRisk(12);
      w.pack.params.model.noiseSd.mature = 0;
      spend(w, c, effort);
      months(w, c, 36, stepCompanyMonth);
      return c.revenueM;
    });
    expect(busy! / idle!).toBeGreaterThan(1.15);

    const { w, c } = atRisk(20, 0.9);
    spend(w, c, 2);
    months(w, c, 20);
    expect(c.challenge).toBeUndefined();
    expect(c.quality).toBe(0.9);
    expect(w.news.at(-1)).toMatchObject({ kind: 'heldOff', companyId: c.id });
  });

  it('the price of every day before the fall says nothing of how well it goes', () => {
    const [poor, good] = [atRisk(), atRisk()];
    good.c.challenge!.answer = 0.9;
    for (let month = 0; month < 19; month++) {
      for (const { w, c } of [poor, good]) months(w, c, 1, stepCompanyMonth);
      expect(challengeOnPrice(good.w, good.c)).toBe(challengeOnPrice(poor.w, poor.c));
      expect(trueValuation(good.w, good.c)).toBe(trueValuation(poor.w, poor.c));
    }
  });

  it('is for who leads the company alone, and only where there is something to answer', () => {
    const { w, c } = atRisk();
    expect(applyCommand(w, { c: 'answerChallenge', companyId: 9_999, effort: 1 })).toEqual({ ok: false, error: 'notFound' });
    for (const effort of [3, -1, 1.5, NaN, '1']) expect(spend(w, c, effort as 1), String(effort)).toEqual({ ok: false, error: 'invalidAmount' });
    expect(c.challenge).not.toHaveProperty('effort');
    expect(spend(w, mkCompany(w, { ceoId: w.playerId! }), 1)).toEqual({ ok: false, error: 'notAllowed' });
    appointCeo(w, c, mkPerson(w).id, 'dismissed');
    expect(spend(w, c, 1)).toEqual({ ok: false, error: 'noPost' });
  });
});

describe('who is run by the game', () => {
  const alone = (change: (w: World, c: Company) => void = () => {}) => {
    const { w, c } = atRisk();
    spend(w, c, 2);
    appointCeo(w, c, mkPerson(w).id, 'dismissed');
    change(w, c);
    answerMonth(w, c);
    return c.challenge!;
  };

  it('answers mildly, with a year of cash; not with less', () => {
    expect(alone()).toMatchObject({ effort: 1, answer: 0.015 });
    const short = alone((_w, c) => c.history.forEach((point) => (point.profit = -1_000_000_00)));
    expect(short.answer).toBe(0);
    expect(short).not.toHaveProperty('effort');
  });

  it('does nothing in a game begun before, where only the player answers', () => {
    const old = (w: World) => void (w.pack.params.model.long.overtaken.answer.gameEffort = 0);
    expect(alone(old).answer).toBe(0);
    expect(alone(old)).not.toHaveProperty('effort');
    const { w, c } = atRisk();
    old(w);
    spend(w, c, 1);
    answerMonth(w, c);
    expect(c.challenge).toMatchObject({ effort: 1, answer: 0.015 });
  });
});

describe('how it looks to who leads', () => {
  it('gets better with the effort and with a better head, as far as they can tell', () => {
    const looks = (product: number, effort: 0 | 1 | 2) => {
      const { w, c, player } = atRisk(20, product);
      spend(w, c, effort);
      return challengeOutlook(w, player, c);
    };
    expect(looks(0.5, 0)).toBe('poor');
    expect(looks(0.3, 1)).toBe('poor');
    expect(looks(0.7, 2)).toBe('good');
    // The stars of a head may be below or above what they are worth: of several good ones, some look so.
    const late = [0.75, 0.8, 0.85, 0.9].map((product) => {
      const { w, c, player } = atRisk(24, product);
      spend(w, c, 2);
      months(w, c, 20);
      return challengeOutlook(w, player, c);
    });
    expect(late).toContain('nearSure');
    expect(late).not.toContain('poor');
  });

  it('says nothing of the day of the fall, nor of how bad it is, nor of how good the head really is', () => {
    const { w, c, player } = atRisk(20, 0.6);
    const said = (world: World, change: Partial<NonNullable<Company['challenge']>> = {}) => {
      const company = world.companies[c.id]!;
      Object.assign(company.challenge!, change);
      spend(world, company, 2);
      const words: unknown[] = [];
      months(world, company, 11, (x, y) => {
        stepChallengeMonth(x, y);
        words.push(challengeOutlook(x, player, y));
      });
      return words;
    };
    const words = said(structuredClone(w));
    const { fallsOn, endsOn } = c.challenge!;
    expect(said(structuredClone(w), { fallsOn: fallsOn + 90, endsOn: endsOn + 700, keep: 0.8 })).toEqual(words);
    // Another truth, near enough for the same stars.
    const other = structuredClone(w);
    setSkill(other.persons[c.execs.product!.personId]!, 0.602);
    expect(said(other)).toEqual(words);
  });

  it('says nothing of how far it really is, also after a change of head', () => {
    const { w, c, player } = atRisk(24, 0.2);
    spend(w, c, 2);
    months(w, c, 8);
    vacate(w, c, 'product', 'resigned');
    hireExec(w, c, 'product', mkPerson(w, { skill: 0.8 }).id, false);
    months(w, c, 2);
    const word = challengeOutlook(w, player, c);
    for (const answer of [0, 0.3, 0.6, 0.99]) {
      c.challenge!.answer = answer;
      expect(challengeOutlook(w, player, c), `${answer}`).toBe(word);
    }
  });

  it('counts what was done with what they could tell of who did it, month by month', () => {
    // Nobody any good for ten months, then somebody excellent: what is behind stays little.
    const { w, c, player } = atRisk(24, 0.02);
    const before = () => c.challenge!.seen ?? 0;
    months(w, c, 5);
    expect(before()).toBe(0);
    spend(w, c, 2);
    months(w, c, 5);
    const poor = before();
    expect(poor).toBeGreaterThan(0);
    expect(poor).toBeLessThan(5 * 0.035 * 0.8);
    vacate(w, c, 'product', 'resigned');
    hireExec(w, c, 'product', mkPerson(w, { skill: 0.95 }).id, false);
    expect(before()).toBe(poor);
    expect(challengeOutlook(w, player, c)).not.toBe('nearSure');
    const again = deserialize(serialize(w));
    expect(challengeOutlook(again, player, again.companies[c.id]!)).toBe(challengeOutlook(w, player, c));
    expect(JSON.stringify(companyView(w, player, c.id))).not.toContain('"seen"');
  });

  it('is nothing to look at with nothing coming, or once it has come', () => {
    const { w, c, player } = atRisk(1);
    months(w, c, 1);
    expect(challengeOutlook(w, player, c)).toBeNull();
    delete c.challenge;
    expect(challengeOutlook(w, player, c)).toBeNull();
  });
});
