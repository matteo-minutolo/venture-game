/**
 * What the page advises to who has a post in a company (`src/ui/advice.ts`), followed for years by the rules: the same company, with
 * the same luck, where it is done and where it is not. A sentence that this does not bear out is to be said less strongly, or not at all.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { monthlyBurn, stepCompanyMonth } from '../../src/engine/financials';
import { insidePicture } from '../../src/engine/inside';
import type { Brake } from '../../src/engine/inside';
import { appointCeo, candidatesFor, hireExec, setCourse, vacate } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import type { Company, ExecArea, Id, World } from '../../src/engine/types';
import { companyView } from '../../src/engine/views';
import { stopFigures } from '../../src/ui/advice';
import { smallWorld } from './helpers';

interface Lived { sales: number; profit: number }
type Deed = (w: World, c: Company) => boolean;

function live(from: World, id: Id, deed: Deed, months: number): Lived | null {
  const w = structuredClone(from);
  const c = w.companies[id]!;
  if (!deed(w, c)) return null;
  let profit = 0;
  for (let month = 0; month < months; month++) {
    w.day += 30;
    stepCompanyMonth(w, c);
    profit += c.revenueM - c.costsM;
  }
  return { sales: c.revenueM, profit };
}

const nothing: Deed = () => true;
const hire = (area: ExecArea): Deed => (w, c) => {
  if (c.execs[area] !== null) vacate(w, c, area, 'dismissed');
  const [best] = candidatesFor(w, c, area, c.ceoId);
  if (best !== undefined) hireExec(w, c, area, best, false);
  return best !== undefined;
};
const lead: Deed = (w, c) => {
  const [best] = candidatesFor(w, c, 'ceo', c.ceoId);
  if (best !== undefined) appointCeo(w, c, best, 'dismissed');
  return best !== undefined;
};
const steer = (course: Company['course']): Deed => (w, c) => {
  setCourse(w, c, course);
  return true;
};

interface Case { w: World; id: Id; brake: Brake | null }
const cases: Case[] = [];

beforeAll(() => {
  // Of small companies that lack only who looks after the product there are one or two in each world: in twelve there may be too few to tell.
  for (let seed = 1; seed <= 24; seed++) {
    const w = smallWorld(seed, 0.08);
    for (let day = 0; day < 730 + 130 * ((seed - 1) % 12); day++) advanceDay(w);
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      if (c.listed || c.stage === 'idea' || c.stage === 'mature' || c.stage === 'decline') continue;
      const picture = insidePicture(w, c.ceoId, c);
      if (picture !== null) cases.push({ w, id, brake: picture.brake });
    }
  }
}, 240_000);

/** What part of the companies did better by doing it, and the ratio of their sales half way down the list. */
function follow(brakes: (Brake | null)[] | 'all', deed: Deed, is: (c: Company) => boolean, months = 24) {
  const pairs = cases.filter(({ w, id, brake }) => (brakes === 'all' || brakes.includes(brake)) && is(w.companies[id]!))
    .flatMap(({ w, id }) => {
      const [done, not] = [live(w, id, deed, months), live(w, id, nothing, months)];
      return done === null || not === null ? [] : [{ done, not }];
    });
  const part = (better: (p: (typeof pairs)[number]) => boolean) => pairs.filter(better).length / pairs.length;
  const ratios = pairs.map(({ done, not }) => done.sales / not.sales).sort((a, b) => a - b);
  return {
    n: pairs.length, moreSales: part(({ done, not }) => done.sales > not.sales), betterAccounts: part(({ done, not }) => done.profit > not.profit),
    sales: ratios[ratios.length >> 1]!,
  };
}

const isSmall = ({ stage }: Company) => stage === 'seed' || stage === 'early';

describe('what the page advises about each brake', () => {
  it('who looks after the product, or a better seller, brings more sales; in a small company, at a loss for the first two years', () => {
    const product = follow(['idea', 'product'], hire('product'), (c) => isSmall(c) && c.execs.product === null);
    expect(product.n).toBeGreaterThan(15);
    expect(product.moreSales).toBeGreaterThan(0.6);
    expect(product.sales).toBeGreaterThan(1.02);
    expect(product.betterAccounts).toBeLessThan(0.3);
    const seller = follow(['commercial'], hire('commercial'), (c) => c.execs.commercial !== null);
    expect(seller.n).toBeGreaterThan(15);
    expect(seller.moreSales).toBeGreaterThan(0.6);
    expect(seller.sales).toBeGreaterThan(1.05);
  }, 120_000);

  it('who would save on the costs of a small company costs more than that', () => {
    for (const area of ['finance', 'operations'] as const) {
      const saved = follow('all', hire(area), (c) => isSmall(c) && c.execs[area] === null);
      expect(saved.n, area).toBeGreaterThan(15);
      expect(saved.betterAccounts, area).toBeLessThan(0.3);
    }
  }, 120_000);

  it('somebody abler at the head brings more sales, more often than not', () => {
    const led = follow(['lead'], lead, () => true);
    expect(led.n).toBeGreaterThan(15);
    expect(led.moreSales).toBeGreaterThan(0.55);
    expect(led.sales).toBeGreaterThan(1.05);
  }, 120_000);

  it('the course for profit loses less money, and sells less', () => {
    const steered = follow('all', steer('profit'), (c) => c.course === 'balance' && c.revenueM > 0);
    expect(steered.betterAccounts).toBeGreaterThan(0.9);
    expect(steered.sales).toBeLessThan(1);
  }, 120_000);
});

it('a company that is said not to break even as it is does not, and takes about as much money as is said', () => {
  const told = cases.flatMap(({ w, id }) => {
    const view = companyView(w, w.companies[id]!.ceoId, id);
    const figures = stopFigures(view, view.row!);
    return figures === null ? [] : [{ w, id, figures }];
  });
  expect(told.length).toBeGreaterThan(15);
  const lived = told.map(({ w: from, id, figures }) => {
    const w = structuredClone(from);
    const c = w.companies[id]!;
    expect(figures.need / 12).toBeCloseTo(monthlyBurn(c), 0);
    let [year, breaksEven] = [0, false];
    for (let month = 0; month < 60; month++) {
      w.day += 30;
      stepCompanyMonth(w, c);
      if (month < 12) year += c.costsM - c.revenueM;
      if (c.revenueM >= c.costsM) breaksEven = true;
    }
    return { ratio: year / figures.need, breaksEven };
  });
  expect(lived.filter(({ breaksEven }) => breaksEven).length / lived.length).toBeLessThan(0.05);
  const ratios = lived.map(({ ratio }) => ratio).sort((a, b) => a - b);
  expect(ratios[ratios.length >> 1]!).toBeGreaterThan(0.8);
  expect(ratios[ratios.length >> 1]!).toBeLessThan(1.25);
}, 120_000);
