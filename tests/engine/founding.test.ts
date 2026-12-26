/** The rules of founding: what it takes, what the idea is worth, who would lead it, when its founder may sell. */
import { describe, expect, it } from 'vitest';
import { abilityOf } from '../../src/engine/abilities';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { stepCompanyMonth } from '../../src/engine/financials';
import {
  MONTHS_TOLD_MOST, foundedValue, founderLock, founderRules, ideaCostsM, ideaQuality, leadPreview, leadProblem, leadersFor, minCapital,
  monthsOfMoney, noteWork, nameProblem, sectorYears,
} from '../../src/engine/founding';
import { issueShares } from '../../src/engine/captable';
import { estimate, publicNetWorth, usualEstimate } from '../../src/engine/knowledge';
import { balance, transfer } from '../../src/engine/ledger';
import { stepPlayerMonth } from '../../src/engine/player';
import { onPlayerPurchase } from '../../src/engine/playerBooks';
import { addRole } from '../../src/engine/roles';
import { serialize } from '../../src/engine/save';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, PastPost, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { characterView, headerView, portfolioView } from '../../src/engine/views';
import { mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

const game = (world?: World) => withPlayer('medium', world === undefined ? {} : { world });
const me = (w: World) => w.playerId!;
const rules = (w: World) => founderRules(w);
const sectors = (w: World) => w.pack.sectors.map(({ id }) => id);
const at = (w: World, iso: string) => { w.day = dayFromIso(iso); };
/** Makes the player that good at everything. */
const gifted = (w: World, now: number) => { w.persons[me(w)]!.abilities = Array.from({ length: 10 }, () => now); };
const founded = (w: World, overrides: Partial<Company> = {}, paidIn = 0) => {
  const c = mkCompany(w, { stage: 'idea', ceoId: WORLD, ...overrides });
  (w.player!.founded ??= {})[c.id] = { id: c.id, day: c.foundedDay, sectorId: c.sectorId, paidIn, own: paidIn, taken: 0, worked: 0 };
  return c;
};
const past = (companyId: Id, from: string, to: string, kind: PastPost['kind'] = 'director'): PastPost =>
  ({ companyId, companyName: 'Prova', kind, area: null, from: dayFromIso(from), to: dayFromIso(to), major: false });

describe('the least that may be put in', () => {
  it('follows the capital that the sector asks for, in round figures', () => {
    const w = game();
    const { base, roundTo } = rules(w).minCapital;
    const byIntensity = [...w.pack.sectors].sort((a, b) => a.capitalIntensity - b.capitalIntensity).map(({ id }) => minCapital(w, id));
    expect(byIntensity).toEqual([...byIntensity].sort((a, b) => a - b));
    expect(new Set(byIntensity).size).toBeGreaterThan(1);
    for (const least of byIntensity) {
      expect(least).toBeGreaterThanOrEqual(base);
      expect(least % roundTo).toBe(0);
    }
  });

  it('is within the modest start in eight sectors at least, and not in all', () => {
    const w = withPlayer('modest');
    const within = sectors(w).filter((id) => minCapital(w, id) <= balance(w, me(w))).length;
    expect(within).toBeGreaterThanOrEqual(8);
    expect(within).toBeLessThan(sectors(w).length);
  });
});

describe('how long the money lasts', () => {
  /** Months paid in full by a company that really lives them, before anybody else puts money in, had it sold nothing. */
  function lived(w: World, sectorId: string, capital: number): number {
    const c = mkCompany(w, { sectorId, stage: 'idea', employees: 1, course: 'growth', ceoId: mkPerson(w, { skill: 0.44 }).id });
    transfer(w, WORLD, c.id, Math.round(capital * (1 - rules(w).cost)), 'investment');
    const from = w.day;
    let months = 0;
    for (; months < MONTHS_TOLD_MOST; months++) {
      w.day = addMonths(from, months + 1);
      stepCompanyMonth(w, c);
      if (months === 0) expect(ideaCostsM(w, sectorId) / c.costsM).toBeCloseTo(1, 1);
      // The count leaves its sales out.
      transfer(w, c.id, WORLD, c.history.at(-1)!.revenue, 'costs');
      if (balance(w, c.id) < 0) break;
    }
    w.day = from;
    return months;
  }

  it.each([1, 2, 4, 6, 12])('is what a company of the game lives through, with %d times the least', (times) => {
    const w = game();
    for (const id of sectors(w)) {
      const capital = times * minCapital(w, id);
      expect(Math.abs(monthsOfMoney(w, id, capital, 0).months - lived(w, id, capital)), id).toBeLessThanOrEqual(1);
    }
  });

  it('is less with somebody to pay, and never a promise beyond two years', () => {
    const w = game();
    expect(monthsOfMoney(w, 'software', 100_000_00, 3_500_00).months).toBeLessThan(monthsOfMoney(w, 'software', 100_000_00).months);
    expect(monthsOfMoney(w, 'software', 100_000_00).orMore).toBe(false);
    expect(monthsOfMoney(w, 'software', 50_000_000_00)).toEqual({ months: MONTHS_TOLD_MOST, orMore: true });
    for (const nothing of [0, -1, NaN]) expect(monthsOfMoney(w, 'software', nothing)).toEqual({ months: 0, orMore: false });
  });
});

describe('the years in a sector', () => {
  const [HERE, ELSEWHERE] = ['software', 'moda'];

  it('are those of the posts held there, today or once, and not of shares', () => {
    const w = game();
    at(w, '2031-01-01');
    const [now, once, other] = [mkCompany(w, { sectorId: HERE }), mkCompany(w, { sectorId: HERE }), mkCompany(w, { sectorId: ELSEWHERE })];
    now.shares[me(w)] = 100;
    expect(sectorYears(w, me(w), HERE)).toBe(0);
    addRole(w, { personId: me(w), companyId: now.id, kind: 'director', area: null, sinceDay: dayFromIso('2030-01-01') });
    w.careers[me(w)] = [past(once.id, '2027-01-01', '2029-01-01'), past(other.id, '2020-01-01', '2026-01-01')];
    expect(sectorYears(w, me(w), HERE)).toBeCloseTo(3, 1);
    expect(sectorYears(w, me(w), ELSEWHERE)).toBeCloseTo(6, 1);
  });

  it('count once the days of two posts, however they overlap', () => {
    const w = game();
    at(w, '2031-01-01');
    const [a, b] = [mkCompany(w, { sectorId: HERE }), mkCompany(w, { sectorId: HERE })];
    w.careers[me(w)] = [
      past(b.id, '2028-01-01', '2029-01-01'), past(a.id, '2026-01-01', '2030-01-01'), past(a.id, '2026-01-01', '2027-01-01', 'chair'),
      past(b.id, '2029-07-01', '2030-07-01'),
    ];
    expect(sectorYears(w, me(w), HERE)).toBeCloseTo(4.5, 1);
  });

  it('remember a company that has ended, not one the world has forgotten', () => {
    const w = game();
    at(w, '2031-01-01');
    w.tombstones[900] = { id: 900, name: 'Finita', sectorId: HERE, foundedDay: 0, endedDay: w.day, fate: 'liquidated' };
    w.careers[me(w)] = [past(900, '2028-01-01', '2030-01-01'), past(901, '2020-01-01', '2027-01-01')];
    expect(sectorYears(w, me(w), HERE)).toBeCloseTo(2, 1);
  });
});

describe('how good the idea is', () => {
  it('the idea of a gifted founder is better by what the pack says', () => {
    const w = game();
    gifted(w, 0.4);
    const plain = ideaQuality(w, me(w), 'software');
    gifted(w, 0.6);
    expect(ideaQuality(w, me(w), 'software') - plain).toBeCloseTo(0.2 * rules(w).quality.byAbility, 10);
  });

  it('counts leading and the product, half each, and nothing else', () => {
    const w = game();
    const withOne = (ability: number) => {
      w.persons[me(w)]!.abilities = Array.from({ length: 10 }, (_, i) => (i === ability ? 0.6 : 0.4));
      const { lead, product } = { lead: abilityOf(w, me(w), 'lead').now, product: abilityOf(w, me(w), 'product').now };
      return { sum: lead + product, quality: ideaQuality(w, me(w), 'software') };
    };
    gifted(w, 0.4);
    const plain = ideaQuality(w, me(w), 'software');
    const gains = [0, 1, 2, 3, 4].map(withOne).map(({ sum, quality }) => ({ counts: sum > 0.9, gain: quality - plain }));
    expect(gains.filter(({ counts }) => counts)).toHaveLength(2);
    for (const { counts, gain } of gains) expect(gain).toBeCloseTo(counts ? 0.1 * rules(w).quality.byAbility : 0, 10);
  });

  it('is worse for who has no attention left', () => {
    const w = game();
    gifted(w, 0.6);
    const free = ideaQuality(w, me(w), 'software');
    for (let i = 0; i < 2; i++) mkCompany(w, { ceoId: me(w), sectorId: 'moda' });
    // Two companies to lead, all their posts empty: twice the attention there is.
    expect(free - ideaQuality(w, me(w), 'software')).toBeCloseTo(0.3 * rules(w).quality.byAbility, 10);
  });

  it('is better for who knows the sector, up to a point', () => {
    const w = game();
    at(w, '2031-06-01');
    const c = mkCompany(w, { sectorId: 'software' });
    const { perSectorYear, sectorYearsMost } = rules(w).quality;
    const plain = ideaQuality(w, me(w), 'moda');
    const after = (from: string) => { w.careers[me(w)] = [past(c.id, from, '2031-01-01')]; return ideaQuality(w, me(w), 'software') - plain; };
    expect(after('2027-01-01')).toBeCloseTo(4 * perSectorYear, 3);
    expect(after('2001-01-01')).toBeCloseTo(sectorYearsMost * perSectorYear, 10);
    expect(ideaQuality(w, me(w), 'moda')).toBe(plain);
  });

  it('is worse for each company of theirs that is still young, or was founded as lately and is no more', () => {
    const w = game();
    const plain = ideaQuality(w, me(w), 'software');
    const [one, two] = [founded(w), founded(w, { stage: 'seed' })];
    founded(w, { stage: 'early' });
    mkCompany(w, { stage: 'idea' });
    expect(plain - ideaQuality(w, me(w), 'software')).toBeCloseTo(2 * rules(w).quality.perYoung, 10);
    for (const { id } of [one, two]) {
      delete w.companies[id];
      w.companyIds.splice(w.companyIds.indexOf(id), 1);
    }
    // Closing them makes the next idea no better, until the years of one luck are over.
    const { perYoung, luck, luckYears } = rules(w).quality;
    expect(plain - ideaQuality(w, me(w), 'software')).toBeCloseTo(2 * perYoung, 10);
    rules(w).quality.luck = 0;
    const from = w.day;
    w.day = addMonths(from, 12 * luckYears) - 1;
    const last = ideaQuality(w, me(w), 'software');
    w.day++;
    expect(ideaQuality(w, me(w), 'software') - last).toBeCloseTo(2 * perYoung, 10);
    rules(w).quality.luck = luck;
  });

  it('fourteen ideas of a year have one luck', () => {
    const w = game();
    const seen = new Set<number>();
    for (const day of ['2028-01-01', '2028-01-02', '2028-11-30', '2029-12-31']) {
      at(w, day);
      for (const id of sectors(w)) seen.add(ideaQuality(w, me(w), id));
    }
    expect(sectors(w)).toHaveLength(14);
    expect(seen.size).toBe(1);
  });

  it('has another luck every two years, as often good as bad and never more than the pack says', () => {
    const w = game();
    gifted(w, w.pack.params.abilities.centre);
    const { mean, luck } = rules(w).quality;
    const lucks = Array.from({ length: 300 }, (_, i) => {
      at(w, `${2028 + 2 * i}-05-01`);
      return ideaQuality(w, me(w), 'software') - mean;
    });
    expect(new Set(lucks).size).toBe(300);
    for (const x of lucks) expect(Math.abs(x)).toBeLessThanOrEqual(luck);
    expect(Math.max(...lucks)).toBeGreaterThan(0.9 * luck);
    expect(Math.min(...lucks)).toBeLessThan(-0.9 * luck);
    expect(Math.abs(lucks.reduce((a, b) => a + b, 0) / 300)).toBeLessThan(0.15 * luck);
  });

  it('stays on the scale', () => {
    const w = game();
    const { quality } = rules(w);
    quality.byAbility = 9;
    gifted(w, 0.98);
    expect(ideaQuality(w, me(w), 'software')).toBe(quality.range[1]);
    gifted(w, 0.05);
    expect(ideaQuality(w, me(w), 'software')).toBe(quality.range[0]);
  });
});

describe('the name', () => {
  it.each(['', '   ', 'A', ' A ', '--', '!?…', 'x'.repeat(33), 'Al\u202Efa', 'Al\u200Bfa', 'Alfa\nBeta', '\u3164\u3164', '\u115F\u1160', '\uFFA0\uFFA0', 'Al\u034Ffa', `A${'\u0301'.repeat(3)}lfa`, 7 as unknown as string])(
    'may not be %j', (name) => expect(nameProblem(game(), name)).toBe('invalidName'),
  );

  it.each(['Io', ' Prova ', '42', 'x'.repeat(32), `${' '.repeat(9)}${'x'.repeat(32)}`, 'Caffè & Figli', '東京', 'Việt Nam', 'Vie\u0323\u0302t'])(
    'may be %j', (name) => expect(nameProblem(game(), name)).toBeNull(),
  );

  it('is not that of a company there is, or was, however it is written', () => {
    const w = game();
    mkCompany(w, { name: 'Perla Nova S.r.l.' });
    w.tombstones[900] = { id: 900, name: 'Città Alta', sectorId: 'moda', foundedDay: 0, endedDay: 1, fate: 'bankrupt' };
    for (const name of ['Perla Nova', 'PERLA  NOVA', 'Perla-Nova SpA', 'citta alta']) expect(nameProblem(w, name), name).toBe('nameTaken');
    expect(nameProblem(w, 'Perla')).toBeNull();
  });

  it('is not that of a real one of the file', () => {
    const w = game();
    w.identities = { source: '', companies: {}, drawnNames: {}, personIds: [], familyIds: [], taken: { companies: ['Zorblax'], people: [] } } as unknown as World['identities'];
    expect(nameProblem(w, 'zorblax spa')).toBe('nameTaken');
  });
});

describe('leading it oneself', () => {
  it('takes the attention of a CEO with four empty posts', () => {
    const w = game();
    expect(leadPreview(w, me(w))).toEqual({ attention: 100, after: 100, focus: 1, focusAfter: 1, salaryLost: 0 });
    mkCompany(w, { ceoId: me(w) });
    expect(leadPreview(w, me(w))).toEqual({ attention: 100, after: 200, focus: 1, focusAfter: 0.5, salaryLost: 0 });
  });
});

describe('who would lead it', () => {
  const real = game(smallWorld(5, 0.2));

  it('are at most five who are free, the best looking first, and there is nearly always somebody', () => {
    const w = structuredClone(real);
    const all = sectors(w).map((id) => leadersFor(w, me(w), id));
    expect(all.filter((list) => list.length > 0).length).toBeGreaterThan(10);
    for (const list of all) {
      expect(list.length).toBeLessThanOrEqual(w.pack.params.team.candidatesPerSearch);
      for (const { personId } of list) {
        expect(w.talent).toContain(personId);
        expect(w.roles[personId] ?? []).toEqual([]);
      }
      // Who looks better asks for more in all: the order of what they ask is that of how they look.
      const [pay, shares] = [rules(w).leaders.payM, rules(w).leaders.sharesPermille];
      const asked = list.map((o) => (o.payM - pay[0]) / (pay[1] - pay[0]) + (o.sharesPermille - shares[0]) / (shares[1] - shares[0]));
      asked.slice(1).forEach((sum, i) => expect(sum).toBeLessThanOrEqual(asked[i]! + 0.05));
    }
  });

  it('are the same all month and others in the next, whoever looks and however often', () => {
    const w = structuredClone(real);
    at(w, '2030-03-01');
    const first = leadersFor(w, me(w), 'software');
    expect(leadersFor(w, me(w), 'moda')).not.toEqual(first);
    at(w, '2030-03-31');
    expect(leadersFor(w, me(w), 'software')).toEqual(first);
    at(w, '2030-04-01');
    expect(leadersFor(w, me(w), 'software')).not.toEqual(first);
  });

  it('ask within what the pack says, each in their own way, the same from every sector', () => {
    const w = structuredClone(real);
    const { payM: [least, most], sharesPermille: [few, many] } = rules(w).leaders;
    let [forPay, forShares] = [0, 0];
    for (let m = 0; m < 12; m++) {
      const ways = new Map<Id, string>();
      w.day = addMonths(dayFromIso('2030-01-01'), m);
      for (const id of sectors(w)) for (const { personId, payM, sharesPermille } of leadersFor(w, me(w), id)) {
        expect(payM).toBeGreaterThanOrEqual(least);
        expect(payM).toBeLessThanOrEqual(most);
        expect(sharesPermille).toBeGreaterThanOrEqual(few);
        expect(sharesPermille).toBeLessThanOrEqual(many);
        expect(Number.isInteger(payM) && Number.isInteger(sharesPermille)).toBe(true);
        const way = `${payM}/${sharesPermille}`;
        expect(ways.get(personId) ?? way).toBe(way);
        ways.set(personId, way);
        const [p, s] = [(payM - least) / (most - least), (sharesPermille - few) / (many - few)];
        if (p > s + 0.3) forPay++;
        if (s > p + 0.3) forShares++;
      }
    }
    expect(forPay).toBeGreaterThan(5);
    expect(forShares).toBeGreaterThan(5);
  });

  it('come on the terms that were shown, or are refused with the reason', () => {
    const w = structuredClone(real);
    const offer = sectors(w).flatMap((id) => leadersFor(w, me(w), id).map((lead) => ({ id, lead })))[0]!;
    const ask = (change: object) => leadProblem(w, me(w), offer.id, { ...offer.lead, ...change });
    expect(ask({})).toBeNull();
    expect(leadProblem(w, me(w), offer.id, null)).toBeNull();
    expect(ask({ payM: offer.lead.payM - 1 })).toBe('termsChanged');
    expect(ask({ sharesPermille: offer.lead.sharesPermille + 1 })).toBe('termsChanged');
    expect(ask({ personId: me(w) })).toBe('candidateGone');
    w.persons[offer.lead.personId]!.deathDay = w.day;
    expect(ask({})).toBe('candidateGone');
  });

  /** An empty world where only these may be asked. */
  const alone = (skill: number) => {
    const w = game();
    const p = mkPerson(w, { skill });
    w.talent = [p.id];
    return { w, p, come: () => leadersFor(w, me(w), 'software').map(({ personId }) => personId) };
  };

  it('leave out who has a seat, who is too good for an idea, and who has died today', () => {
    expect(alone(0.2).come()).toHaveLength(1);
    expect(alone(0.98).come()).toEqual([]);

    const seated = alone(0.2);
    const c = mkCompany(seated.w);
    addRole(seated.w, { personId: seated.p.id, companyId: c.id, kind: 'director', area: null, sinceDay: 0 });
    expect(seated.come()).toEqual([]);

    const dead = alone(0.2);
    dead.p.deathDay = dead.w.day;
    expect(dead.come()).toEqual([]);
  });

  it('say no more of anybody than the player sees: equal in their eyes, equal in what they ask in all', () => {
    const { w, p, come } = alone(0.2);
    expect(come()).toHaveLength(1);
    const before = leadersFor(w, me(w), 'software');
    // Better by less than a glance can tell.
    p.abilities = p.abilities!.map((x) => x + 1e-6);
    expect(leadersFor(w, me(w), 'software')).toEqual(before);
  });
});

describe('until when a founder does not sell', () => {
  it('is at once, by the numbers of today', () => {
    const w = game();
    expect(rules(w).lock.monthsMost).toBe(0);
    expect(founderLock(w, founded(w))).toBeNull();
  });

  it('would be while the company is young, for so many months at most, if the numbers said so', () => {
    const w = game();
    rules(w).lock.monthsMost = 36;
    at(w, '2030-01-31');
    const c = founded(w);
    const until = addMonths(w.day, rules(w).lock.monthsMost);
    expect(founderLock(w, c)).toEqual({ until });
    c.stage = 'seed';
    w.day = until - 1;
    expect(founderLock(w, c)).toEqual({ until });
    w.day = until;
    expect(founderLock(w, c)).toBeNull();
  });

  it('holds back nobody else, nor who has grown, is listed, or by the numbers may sell at once', () => {
    const w = game();
    rules(w).lock.monthsMost = 36;
    expect(founderLock(w, mkCompany(w, { stage: 'idea' }))).toBeNull();
    expect(founderLock(w, founded(w, { stage: 'early' }))).toBeNull();
    expect(founderLock(w, founded(w, { listed: true }))).toBeNull();
    const c = founded(w);
    rules(w).lock.monthsMost = 0;
    expect(founderLock(w, c)).toBeNull();
  });
});

describe('what it counts for', () => {
  it('is the same in the total, the portfolio, the history and the league table, and says that it is by the idea', () => {
    const w = game();
    const c = founded(w, { ceoId: mkPerson(w).id, quality: 0.5 }, 47_500_00);
    issueShares(w, c.id, me(w), 1000);
    onPlayerPurchase(w, me(w), c.id, 50_000_00);
    transfer(w, WORLD, c.id, 47_500_00, 'investment');
    const cash = balance(w, me(w));
    // On the first day it is what is in the till, and everybody can tell.
    const till = { low: 47_500_00, high: 47_500_00, exact: true };
    expect(portfolioView(w, me(w))).toMatchObject([{ value: till, byIdea: true, cost: 50_000_00 }]);
    const total = { low: cash + 47_500_00, high: cash + 47_500_00, exact: true };
    expect(headerView(w, me(w)).netWorth).toEqual(total);
    expect(characterView(w, me(w))!.netWorth).toEqual(total);
    expect(publicNetWorth(w, me(w), (id) => estimate(w, WORLD, w.companies[id]!, 'valuation')).rank).toBeCloseTo(cash + 47_500_00, 0);
    w.day = addMonths(w.day, 1);
    stepPlayerMonth(w);
    expect(w.player!.netWorthHistory.at(-1)!.value).toBeCloseTo(balance(w, me(w)) + 47_500_00, -1);
    // Then it is a range, as for any other company.
    transfer(w, c.id, WORLD, 20_000_00, 'costs');
    noteWork(w, c.id, 20_000_00);
    const [{ value }] = portfolioView(w, me(w)) as [ReturnType<typeof portfolioView>[number]];
    expect(value.exact).toBe(false);
    expect(value.low).toBeLessThan(foundedValue(w, c, trueValuation(w, c)));
    expect(value.high).toBeGreaterThan(foundedValue(w, c, trueValuation(w, c)));
  });

  it('is the usual estimate for one that has grown, and for a company not theirs', () => {
    const w = game();
    const c = founded(w, { ceoId: mkPerson(w).id, stage: 'early' });
    issueShares(w, c.id, me(w), 1000);
    expect(portfolioView(w, me(w))[0]).not.toHaveProperty('byIdea');
    expect(estimate(w, me(w), c, 'valuation')).toEqual(usualEstimate(w, me(w), c, 'valuation'));
    const other = mkCompany(w, { stage: 'idea' });
    expect(estimate(w, me(w), other, 'valuation')).toEqual(usualEstimate(w, me(w), other, 'valuation'));
  });
});

function askAll(w: World): unknown[] {
  const c = Object.values(w.companies)[0]!;
  return sectors(w).concat('nowhere').map((id) => [
    minCapital(w, id), ideaCostsM(w, id), monthsOfMoney(w, id, 90_000_00), ideaQuality(w, me(w), id), sectorYears(w, me(w), id),
    leadersFor(w, me(w), id), leadPreview(w, me(w)), nameProblem(w, 'Prova'), founderLock(w, c),
  ]);
}

it('nothing here touches the generator of the world', () => {
  const w = game(smallWorld(5, 0.05));
  founded(w);
  const before = serialize(w);
  const first = askAll(w);
  expect(askAll(w)).toEqual(first);
  expect(serialize(w)).toBe(before);
});
