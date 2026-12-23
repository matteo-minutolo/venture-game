import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { DataPackError, loadDataPack } from '../../src/engine/datapack';
import { mkWorld } from './helpers';

/** A private, freely editable copy of the raw pack. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const broken = (edit: (raw: any) => void): unknown => {
  const raw = structuredClone(rawFittizioIt);
  edit(raw);
  return raw;
};

const problemsOf = (raw: unknown): string[] => {
  try {
    loadDataPack(raw);
  } catch (e) {
    expect(e).toBeInstanceOf(DataPackError);
    return (e as DataPackError).problems;
  }
  return [];
};

describe('data pack', () => {
  it('fittizio-it loads and is coherent', () => {
    const p = loadDataPack(rawFittizioIt);
    expect(p.sectors.length).toBeGreaterThanOrEqual(12);
    expect(new Set(p.sectors.map((s) => s.id)).size).toBe(p.sectors.length);
    expect(p.names.last.length).toBeGreaterThanOrEqual(300);
    expect(p.country).toBe('IT');
    expect(p.currency).toBe('EUR');
  });

  it('has enough distinct names', () => {
    const { names } = loadDataPack(rawFittizioIt);
    const minimum = { male: 150, female: 150, last: 300, companyPrefix: 400, companySuffix: 60 };
    for (const [list, min] of Object.entries(minimum)) {
      const xs = names[list as keyof typeof minimum];
      expect(xs.length, list).toBeGreaterThanOrEqual(min);
      expect(new Set(xs).size, list).toBe(xs.length);
    }
  });

  it('has plausible sector numbers', () => {
    const { sectors } = loadDataPack(rawFittizioIt);
    for (const s of sectors) {
      expect(s.growth >= -0.01 && s.growth <= 0.12, `${s.id} growth`).toBe(true);
      expect(s.margin >= 0.03 && s.margin <= 0.35, `${s.id} margin`).toBe(true);
      expect(s.revenueMultiple >= 0.5 && s.revenueMultiple <= 8, `${s.id} revenue`).toBe(true);
      expect(s.ebitdaMultiple >= 4 && s.ebitdaMultiple <= 14, `${s.id} ebitda`).toBe(true);
    }
    const founded = sectors.reduce((sum, s) => sum + s.foundingRate, 0);
    expect(founded).toBeGreaterThanOrEqual(250);
    expect(founded).toBeLessThanOrEqual(500);
  });

  it('has a mortality that rises with age and is certain by 105', () => {
    const { mortality } = loadDataPack(rawFittizioIt).params.model;
    mortality.slice(1).forEach((band, i) => {
      expect(band.probability).toBeGreaterThanOrEqual(mortality[i]!.probability);
    });
    for (const band of mortality) {
      if (band.fromAge < 50) expect(band.probability).toBeLessThanOrEqual(0.002);
    }
    expect(mortality.at(-1)!.probability).toBe(1);
    expect(mortality.at(-1)!.fromAge).toBeLessThanOrEqual(105);
  });

  it('is carried by the world as plain JSON', () => {
    const w = mkWorld(1);
    expect(w.pack.id).toBe('fittizio-it');
    expect(JSON.parse(JSON.stringify(w.pack))).toStrictEqual(w.pack);
  });

  it('rejects a broken pack with all problems listed', () => {
    expect(() => loadDataPack({ id: 'x', sectors: [{ id: 'a', growth: 'fast' }] })).toThrowError(
      /sectors.*growth/s,
    );
  });

  it('puts every problem in the error and in its message', () => {
    const raw = broken((r) => {
      r.sectors[0].growth = 'fast';
      r.sectors[2].id = r.sectors[1].id;
      r.names.male = [];
      r.params.taxRate = 2;
    });
    const problems = problemsOf(raw);
    expect(problems).toHaveLength(4);
    for (const path of ['sectors.0.growth', 'sectors.2.id', 'names.male', 'params.taxRate']) {
      expect(problems.some((p) => p.startsWith(`${path}: `)), path).toBe(true);
    }
    expect(() => loadDataPack(raw)).toThrowError(problems.join('\n'));
  });

  it.each<[string, (r: any) => void]>([ // eslint-disable-line @typescript-eslint/no-explicit-any
    ['sectors.1.id', (r) => (r.sectors[1].id = r.sectors[0].id)],
    ['sectors', (r) => (r.sectors = [])],
    ['names.last', (r) => (r.names.last = [])],
    ['names.female.0', (r) => (r.names.female[0] = '')],
    ['params.minTicketFloor', (r) => (r.params.minTicketFloor = 10.5)],
    ['params.minTicketFloor', (r) => (r.params.minTicketFloor = -1)],
    ['params.starts.modest.salary', (r) => (r.params.starts.modest.salary = -1)],
    ['params.lifestyles.0', (r) => (r.params.lifestyles[0] = 0.5)],
    ['sectors.0.marketSize', (r) => (r.sectors[0].marketSize = -100)],
    ['sectors.0.margin', (r) => (r.sectors[0].margin = 1.2)],
    ['params.roundMinFill', (r) => (r.params.roundMinFill = -0.1)],
    ['params.ipoFloat.1', (r) => (r.params.ipoFloat = [0.1, 1.5])],
    ['params.ipoFloat', (r) => (r.params.ipoFloat = [0.3, 0.2])],
    ['params.ipoFloat.1', (r) => (r.params.ipoFloat = [1, 1])],
    ['params.ipoFloat.1', (r) => (r.params.ipoFloat = [0.2, 1])],
    ['params.acquisitionPremium', (r) => (r.params.acquisitionPremium = [0.5, 0.2])],
    ['params.starts.large.lifestyle', (r) => (r.params.starts.large.lifestyle = 3)],
    ['params', (r) => (r.params.taxrate = 0.26)],
    ['params.model.reputation.band', (r) => (r.params.model.reputation.band = [2, 1])],
    ['params.model.reputation.perCeoStar', (r) => (r.params.model.reputation.perCeoStar = -1)],
    ['params.knowledge.holderStarsMinStake', (r) => (r.params.knowledge.holderStarsMinStake = 2)],
    ['params.model.monthlyGrowthBand', (r) => (r.params.model.monthlyGrowthBand = [0.4, -0.3])],
    ['params.model.monthlyGrowthBand.0', (r) => (r.params.model.monthlyGrowthBand = [-1.5, 0.4])],
    ['params.model.overheadM.seed', (r) => (r.params.model.overheadM.seed = 0.5)],
    ['params.model.valuationFloor.early', (r) => delete r.params.model.valuationFloor.early],
    ['params.model.growthFactor', (r) => (r.params.model.growthFactor.min = 99)],
    ['params.model.declineYoYThreshold', (r) => (r.params.model.declineYoYThreshold = 1.5)],
    ['params.model.mortality', (r) => (r.params.model.mortality = [])],
    ['params.model.mortality', (r) => (r.params.model.mortality[0].fromAge = 1)],
    ['params.model.mortality', (r) => r.params.model.mortality.reverse()],
    ['params.model.mortality.0.probability', (r) => (r.params.model.mortality[0].probability = 2)],
    ['params.motionDays', (r) => delete r.params.motionDays],
    ['params.model.founding.seedCapital', (r) => (r.params.model.founding.seedCapital = [2, 1])],
    ['params.model.founding.founderCash.0', (r) => (r.params.model.founding.founderCash = [-1, 1])],
    ['params.model.dividendPayout', (r) => (r.params.model.dividendPayout = 1.5)],
    ['params.model.mna.cashCoverage', (r) => (r.params.model.mna.cashCoverage = 0.9)],
    ['params.model.mna.offerProbabilityM.seed', (r) => (r.params.model.mna.offerProbabilityM.seed = 2)],
    ['params.model.worldgen.stageMix', (r) => {
      for (const s in r.params.model.worldgen.stageMix) r.params.model.worldgen.stageMix[s] = 0;
    }],
    ['params.model.worldgen.ageMonths.seed', (r) => (r.params.model.worldgen.ageMonths.seed = [9, 1])],
    ['params.model.worldgen.personCash.0', (r) => (r.params.model.worldgen.personCash = [0, 1])],
    ['params.model.worldgen.roundDilution.1', (r) => (r.params.model.worldgen.roundDilution = [0, 1])],
    ['params.model.worldgen.historyMonths', (r) => (r.params.model.worldgen.historyMonths = 121)],
    ['params.model.worldgen.investors.vc.stages.0',
      (r) => (r.params.model.worldgen.investors.vc.stages = ['late'])],
    ['names.fund.pe', (r) => (r.names.fund.pe = [])],
    ['params.model.mna.priceDailyVol', (r) => (r.params.model.mna.priceDailyVol = -0.1)],
  ])('rejects a bad %s', (path, edit) => {
    const problems = problemsOf(broken(edit));
    expect(problems).toHaveLength(1);
    expect(problems[0]?.startsWith(`${path}: `), problems[0]).toBe(true);
  });

  it('refuses a pack without team or fame parameters', () => {
    for (const key of ['team', 'fame']) {
      const problems = problemsOf(broken((r) => delete r.params[key]));
      expect(problems, key).toHaveLength(1);
      expect(problems[0], key).toMatch(new RegExp(`^params\\.${key}: `));
    }
    // Every key is required, and none is known that the engine does not read.
    expect(problemsOf(broken((r) => delete r.params.team.board.maxSize))[0]).toMatch(/^params\.team\.board\.maxSize: /);
    expect(problemsOf(broken((r) => (r.params.fame.events.typo = 1)))[0]).toMatch(/^params\.fame\.events: /);
  });

  it('reads the attention table of the spec', () => {
    const { team } = loadDataPack(rawFittizioIt).params;
    expect(team.attention).toEqual({ shareholder: 0, director: 5, chair: 10, cLevel: 50, ceo: 60 });
    expect(team.attentionPerVacantPost).toBe(10);
    expect(team.attentionLimit).toBe(100);
    expect(team.board.maxSize).toBe(7);
    expect(team.board.stakePerSeat).toBe(0.2);
  });

  it('rejects input that is not an object', () => {
    expect(problemsOf(null)).not.toHaveLength(0);
  });
});
