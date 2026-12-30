/**
 * A company stepped by itself for years, month after month, as it would go on with somebody in its advertising and as it would without: the same draws in both, so that all that tells the two apart is what was changed. Two games
 * part by chance at the first difference, and say only on average what a thing is worth; this says it of each company, of the luckiest too. For who measures: it reads what no player can.
 */
import { seedRng } from '../../src/engine/rng';
import { addMonths, ymd } from '../../src/engine/calendar';
import { asksOf, buyerOf, faceMarket, gainOf } from '../../src/engine/faces';
import { stepCompanyMonth } from '../../src/engine/financials';
import { balance, transfer } from '../../src/engine/ledger';
import { stepMacro, stepMarkets } from '../../src/engine/macro';
import { drawnFlowM, popularityStars, pullOfAll } from '../../src/engine/publicLife';
import { WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, Stage, World } from '../../src/engine/types';
import { annualRevenue, trueValuation } from '../../src/engine/valuation';

export interface AfterYears {
  value: Cents;
  stage: Stage;
  sales: Cents;
  /** What it has made in all, before paying whoever lends it their face; what these have had; and what had to be put in for it never to be below zero. */
  made: Cents;
  paid: Cents;
  added: Cents;
}

/** The company as it would be after so many months, if `change` were done to it at the beginning of each. Nothing of the world is touched. */
export function stepsAlone(w: World, companyId: Id, months: number, change: (u: World, c: Company, month: number) => void = () => {}): AfterYears {
  const c = structuredClone(w.companies[companyId]!);
  const u: World = { ...w, companies: { ...w.companies, [companyId]: c }, cash: { ...w.cash }, holdingCash: { ...w.holdingCash }, markets: structuredClone(w.markets), macro: structuredClone(w.macro), news: [] };
  const paidSoFar = () => (c.faces ?? []).reduce((sum, { paid }) => sum + paid, 0);
  let [made, paid, added] = [0, 0, 0];
  for (let month = 0; month < months; month++) {
    change(u, c, month);
    u.day = addMonths(u.day - ymd(u.day).d + 1, 1);
    u.rng = seedRng(w.seed * 1_000_003 + companyId * 131 + month);
    stepMacro(u);
    stepMarkets(u);
    const before = paidSoFar();
    stepCompanyMonth(u, c);
    const fees = paidSoFar() - before;
    paid += fees;
    made += c.revenueM - c.costsM + fees;
    c.drawn = (c.drawn ?? 0) + drawnFlowM(u, c, pullOfAll(u, c));
    const cash = balance(u, companyId);
    if (cash >= 0) continue;
    transfer(u, WORLD, companyId, -cash, 'seed');
    added -= cash;
  }
  return { value: trueValuation(u, c), stage: c.stage, sales: annualRevenue(c), made, paid, added };
}

/** Of so many of the best known, those who are looked at: beyond them nobody brings as much. */
const LOOKED_AT = 120;
/** Each year the three of all who would bring most, at what they ask, whoever they are and whatever it takes to pay them. */
export function threeBest(w: World): (u: World, c: Company, month: number) => void {
  const known = Object.values(w.persons).filter(({ id, deathDay, repPublic }) => deathDay === null && id !== w.playerId && popularityStars(repPublic) >= 1).sort((a, b) => b.repPublic - a.repPublic).slice(0, LOOKED_AT).map(({ id }) => id);
  const market = faceMarket(w);
  return (u, c, month) => {
    if (month % 12 !== 0) return;
    c.faces = [];
    for (let n = 0; n < u.pack.params.publicLife.faces.most; n++) {
      const [best] = known.filter((id) => !c.faces!.some(({ personId }) => personId === id)).map((id) => ({ id, gain: gainOf(u, c, id) })).sort((a, b) => b.gain - a.gain);
      if (best === undefined || best.gain <= 0) return;
      c.faces.push({ personId: best.id, feeM: asksOf(u, best.id, c, market, buyerOf(u, c)), since: u.day, until: Number.MAX_SAFE_INTEGER, paid: 0 });
    }
  };
}
