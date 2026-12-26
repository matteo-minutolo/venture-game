/** What traits do: each lever where it is read, one way and the other, and never where it would tell a trait nobody has discovered. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { abilityOf, learn } from '../../src/engine/abilities';
import { areaSkill, leadSkill } from '../../src/engine/atWork';
import { issueShares } from '../../src/engine/captable';
import type { Lever } from '../../src/engine/characterPack';
import { loadDataPack } from '../../src/engine/datapack';
import { stepDiscovery } from '../../src/engine/discovery';
import { bumpFame, fameChange, fameOf, stepFameYear } from '../../src/engine/fame';
import { growthParts, monthlyCosts, stepCompanyMonth } from '../../src/engine/financials';
import { leadersFor } from '../../src/engine/founding';
import { aiVote, holderFavours, openMotion } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { skillSeen, workSeen } from '../../src/engine/inside';
import { aiEstimateValue } from '../../src/engine/investors';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { aiBoardVote } from '../../src/engine/meetings';
import { salaryFor } from '../../src/engine/pay';
import { applyCommand, stepPlayerDay } from '../../src/engine/player';
import { attentionCost, attentionOf, focusOf } from '../../src/engine/roles';
import { note } from '../../src/engine/bonds';
import { appointCeo, dismissesAfterMonths, hireExec, quitChanceM, stepTeamMonth, wantedCourse } from '../../src/engine/team';
import { discover, leverOf, publicLever, traitsSeen } from '../../src/engine/traits';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Company, Id, Person, World } from '../../src/engine/types';
import { createSimHandler } from '../../src/worker/handler';
import { asBeforeCharacters, mkBoard, mkCompany, mkPerson, mkTeam, mkWorld, PLAYER, withPlayer } from './helpers';

const { params, traits: catalogue } = loadDataPack(rawFittizioIt);
const { levers } = params.traits;
const NOBODY: string[] = [];

/** A company of that stage led by somebody with those traits, of no team. */
function ledBy(traits: string[], over: Partial<Company> = {}, w = mkWorld(901)): { w: World; c: Company; boss: Person } {
  const boss = mkPerson(w, { traits });
  const c = mkCompany(w, { ceoId: boss.id, stage: 'early', revenueM: 100_000_00, costsM: 80_000_00, employees: 10, foundedDay: w.day - 1000, ...over });
  issueShares(w, c.id, boss.id, 1_000);
  transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
  return { w, c, boss };
}
/** Goes on while `more` says so, and fails rather than for ever. */
function upTo(more: () => boolean, step: () => void): void {
  for (let i = 0; more(); i++) {
    if (i > 20_000) throw new Error('no end to it');
    step();
  }
}

/** What `measure` says with somebody who has the one, the other, and no trait at all. */
const three = (one: string, other: string, measure: (traits: string[]) => number) => [measure([one]), measure([other]), measure(NOBODY)] as const;
/** Somebody who thinks that of the player, from -100 to 100, for something that has happened between them. */
function thinks(w: World, id: Id, opinion: number): Id {
  if (opinion !== 0) note(w, id, w.playerId!, 'event', undefined, { weight: opinion, cardId: 'x' });
  return id;
}
/** One way with the one and the other way with the other, by as much. */
function bothWays([more, less, none]: readonly [number, number, number], by: number, digits = 9) {
  expect(more - none).toBeCloseTo(by, digits);
  expect(none - less).toBeCloseTo(by, digits);
}

describe('in the company they lead', () => {
  it('a visionary makes a young one grow faster, somebody methodical slower; an established one feels nothing', () => {
    const { ceoGrowth } = params.model;
    bothWays(three('visionario', 'metodico', (traits) => { const { w, c } = ledBy(traits); return growthParts(w, c).ceo; }), ceoGrowth * levers.youngGrowth);
    for (const stage of ['mature', 'decline'] as const) {
      bothWays(three('visionario', 'metodico', (traits) => { const { w, c } = ledBy(traits, { stage }); return growthParts(w, c).ceo; }), 0);
    }
    // It is no ability: nobody leads better or worse for it.
    bothWays(three('visionario', 'metodico', (traits) => { const { w, c } = ledBy(traits); return leadSkill(w, c); }), 0);
  });

  it('costs are higher or lower', () => {
    const [more, less, none] = three('perfezionista', 'pragmatico', (traits) => { const { w, c } = ledBy(traits); return monthlyCosts(w, c, w.pack.sectors[0]!); });
    expect(more / none).toBeCloseTo(1 + levers.costs, 5);
    expect(less / none).toBeCloseTo(1 - levers.costs, 5);
  });

  it('the product gets better or worse month by month', () => {
    const { productDriftM } = params.team.effects;
    bothWays(three('perfezionista', 'pragmatico', (traits) => {
      const { w, c } = ledBy(traits, { stage: 'mature' });
      const before = c.quality;
      stepCompanyMonth(w, c);
      return c.quality - before;
    }), productDriftM * levers.product);
  });

  it('who works on the product counts too, each for themself, and brings what it costs along', () => {
    const change = (boss: string[], exec: string[]) => {
      const { w, c } = ledBy(boss, { stage: 'mature' });
      hireExec(w, c, 'product', mkPerson(w, { traits: exec }).id, false);
      const before = c.quality;
      stepCompanyMonth(w, c);
      return c.quality - before;
    };
    const by = params.team.effects.productDriftM * levers.product;
    expect(change(NOBODY, ['perfezionista']) - change(NOBODY, NOBODY)).toBeCloseTo(by, 9);
    expect(change(['perfezionista'], ['perfezionista']) - change(NOBODY, NOBODY)).toBeCloseTo(2 * by, 9);
    expect(change(['perfezionista'], ['pragmatico']) - change(NOBODY, NOBODY)).toBeCloseTo(0, 9);

    const costs = (boss: string[], exec: string[], area: 'product' | 'finance' = 'product') => {
      const { w, c } = ledBy(boss, { stage: 'mature' });
      hireExec(w, c, area, mkPerson(w, { traits: exec }).id, false);
      return monthlyCosts(w, c, w.pack.sectors[0]!);
    };
    const plain = costs(NOBODY, NOBODY);
    expect(costs(NOBODY, ['perfezionista']) / plain).toBeCloseTo(1 + levers.costs, 5);
    expect(costs(NOBODY, ['pragmatico']) / plain).toBeCloseTo(1 - levers.costs, 5);
    expect(costs(['perfezionista'], ['perfezionista']) / plain).toBeCloseTo(1 + 2 * levers.costs, 5);
    // Only what comes with the work on the product: how they spend is otherwise for who leads to say.
    for (const other of [['avido'], ['visionario'], ['generoso']]) expect(costs(NOBODY, other) / plain).toBeCloseTo(1, 9);
    expect(costs(NOBODY, ['perfezionista'], 'finance')).toBe(costs(NOBODY, NOBODY, 'finance'));
  });

  it('in a game begun before traits, where they move no ability, who does everything alone does better at operations too', () => {
    const { w, c } = ledBy(NOBODY, {}, asBeforeCharacters(withPlayer('large')));
    const me = w.playerId!;
    appointCeo(w, c, me, 'retired');
    const alone = (traits: string[]) => { w.persons[me]!.traits = traits; return areaSkill(w, c, 'operations'); };
    bothWays(three('accentratore', 'delegante', alone), levers.team);
  });

  it('what a player who leads reads of their company counts what they are like themself', () => {
    const w = withPlayer('large');
    const { c } = ledBy(NOBODY, { stage: 'early' }, w);
    appointCeo(w, c, w.playerId!, 'retired');
    mkTeam(w, c, 0.4);
    const seen = (traits: string[]) => { w.persons[w.playerId!]!.traits = traits; return skillSeen(w, w.playerId!, c, 'finance'); };
    const [more, less, plain] = three('delegante', 'accentratore', seen);
    expect(more).toBeGreaterThan(plain);
    expect(less).toBeLessThan(plain);
    // Of somebody else, nothing that they have not discovered.
    const other = (traits: string[], known: number) => {
      const { w: w2, c: c2, boss } = ledBy(traits, { stage: 'early' }, withPlayer('large'));
      mkTeam(w2, c2, 0.4);
      boss.repIndustry = 0.3;
      if (known > 0) w2.player!.knownTraits[boss.id] = known;
      return skillSeen(w2, w2.playerId!, c2, 'finance');
    };
    expect(other(['delegante'], 0)).toBe(other(NOBODY, 0));
    expect(other(['delegante'], 1)).toBeGreaterThan(other(NOBODY, 0));
  });

  it('more traits of the same kind add up, what they give and what they cost', () => {
    const measure = (traits: string[]) => {
      const { w, c } = ledBy(traits);
      return { costs: monthlyCosts(w, c, w.pack.sectors[0]!), quit: quitChanceM(w, c, mkPerson(w).id, 0.12) * 100 };
    };
    const plain = measure(NOBODY);
    expect(measure(['avido', 'pragmatico']).costs / plain.costs).toBeCloseTo(1 - 2 * levers.costs, 5);
    expect(measure(['avido', 'pragmatico', 'metodico']).costs / plain.costs).toBeCloseTo(1 - 3 * levers.costs, 5);
    expect(measure(['visionario', 'perfezionista', 'generoso']).costs / plain.costs).toBeCloseTo(1 + 3 * levers.costs, 5);
    expect(measure(['avido', 'generoso']).costs).toBe(plain.costs);
    expect(measure(['negoziatore', 'schietto']).quit).toBeCloseTo(1 + 2 * levers.warmth, 9);
    // However many there are, some always go, and nobody waits for ever.
    expect(measure(['leale', 'appagato', 'diplomatico', 'conviviale']).quit).toBeGreaterThan(0.2);
    expect(measure(['spregiudicato', 'ambizioso', 'schietto', 'instancabile']).quit).toBeLessThanOrEqual(2);
    const { w, c } = ledBy(['spregiudicato', 'ambizioso']);
    expect(dismissesAfterMonths(w, c)).toBeCloseTo(params.team.fireAfterMonths * (1 - 2 * levers.loyalty), 9);
  });

  it('as many go in a month as the chance says, also where several traits push the same way', () => {
    const { quitYearly } = params.team;
    const gone = (traits: string[]) => {
      let n = 0;
      const w = mkWorld(77);
      Object.assign(w.pack.params.team, { quitYearly: 6, ceoQuitYearly: 0 });
      for (let i = 0; i < 1500; i++) {
        const { c } = ledBy(traits, { stage: 'mature' }, w);
        const { id } = mkPerson(w, { traits });
        hireExec(w, c, 'finance', id, false);
        stepTeamMonth(w, c);
        if (c.execs.finance?.personId !== id) n++;
      }
      return n / 1500;
    };
    const chance = (traits: string[]) => { const { w, c } = ledBy(traits, { stage: 'mature' }); return quitChanceM(w, c, mkPerson(w, { traits }).id, 6); };
    expect(quitYearly).toBeGreaterThan(0);
    for (const traits of [['spregiudicato', 'ambizioso'], ['leale', 'appagato'], []]) expect(gone(traits), traits.join()).toBeCloseTo(Math.min(1, chance(traits)), 1);
  });

  it('two traits that make posts weigh more count both, also on somebody with little to do', () => {
    const work = (traits: string[], posts: number) => {
      const { w, c, boss } = ledBy(traits);
      for (let i = 0; i < posts; i++) mkBoard(w, mkCompany(w, { ceoId: mkPerson(w).id }), [boss.id]);
      return { work: leadSkill(w, c), points: attentionOf(w, boss.id), plain: abilityOf(w, boss.id, 'lead').now };
    };
    // One has a post in every area of it filled: 60 points of 100 and some seats.
    for (const posts of [0, 1, 2]) {
      const { work: got, points, plain } = work(['conviviale', 'ispirato'], posts);
      expect(got).toBeCloseTo(plain * Math.min(1, params.team.attentionLimit / (points * (1 + 2 * levers.attention))), 9);
    }
  });

  it('who delegates gets more out of a team, who does not does better where nobody is; an area their trait already makes them better at is not counted twice', () => {
    const areas = ['finance', 'operations', 'commercial', 'product'] as const;
    const centre = params.abilities.centre;
    for (const area of areas) {
      const withTeam = (traits: string[]) => { const { w, c } = ledBy(traits); mkTeam(w, c); return areaSkill(w, c, area); };
      // More out of a good executive than out of a poor one: as much as the lever says of somebody average.
      bothWays(three('delegante', 'accentratore', withTeam), levers.team * 0.5 / centre);
      const poor = (traits: string[]) => { const { w, c } = ledBy(traits); mkTeam(w, c, 0.1); return areaSkill(w, c, area); };
      bothWays(three('delegante', 'accentratore', poor), levers.team * 0.1 / centre);
      // `mkPerson` writes abilities down, so that the trait itself moves none here.
      const alone = (traits: string[]) => { const { w, c } = ledBy(traits); return areaSkill(w, c, area); };
      bothWays(three('accentratore', 'delegante', alone), area === 'operations' ? 0 : levers.team);
    }
  });

  it('the bold leave it later to save money, the careful sooner', () => {
    const turnsAt = (traits: string[]) => {
      const { w, c } = ledBy(traits, { stage: 'early', course: 'growth', costsM: 200_000_00 });
      for (let i = 0; i < 6; i++) c.history.push({ day: w.day, revenue: 100_000_00, profit: -100_000_00, cash: 0, valuation: 0 });
      transfer(w, c.id, WORLD, balance(w, c.id), 'costs');
      let cash = 0;
      upTo(() => wantedCourse(w, c) !== 'growth', () => { transfer(w, WORLD, c.id, 1_000_00, 'seed'); cash += 1_000_00; });
      return cash / 100_000_00;
    };
    const months = params.team.courseCashMonths;
    bothWays(three('prudente', 'temerario', turnsAt), months * levers.risk, 1);
  });
});

describe('in what they vote', () => {
  /** The least price a share at which that holder sells, against what they think it is worth. */
  const leastPart = (buyerOf: (w: World) => Id, w0: () => World) => (traits: string[]) => {
    const w = w0();
    const { c } = ledBy(NOBODY, { stage: 'mature' }, w);
    const holder = mkPerson(w, { traits }).id;
    issueShares(w, c.id, holder, 400);
    const worth = aiEstimateValue(w, holder, c.id) / c.sharesOutstanding;
    const acquirerId = buyerOf(w);
    let price = Math.floor(worth * 0.8);
    upTo(() => !holderFavours(w, c, { kind: 'acquisition', payload: { acquirerId, pricePerShare: price }, proposerId: null }, holder), () => { price += Math.ceil(worth / 2000); });
    return price / worth;
  };

  it('the patient wait for a better price, the impatient take a worse one', () => {
    const other = (w: World) => ledBy(NOBODY, { stage: 'mature' }, w).c.id;
    bothWays(three('paziente', 'impaziente', leastPart(other, () => mkWorld(902))), levers.patience, 2);
  });

  it('but nobody sells to a company of the player below what they think it is worth', () => {
    const mine = (w: World) => { const { c } = ledBy(NOBODY, { stage: 'mature' }, w); issueShares(w, c.id, w.playerId!, 600); return c.id; };
    const [patient, impatient, none] = three('paziente', 'impaziente', leastPart(mine, () => withPlayer('large')));
    expect(patient).toBeCloseTo(1 + levers.patience, 2);
    expect(impatient).toBeCloseTo(1, 2);
    expect(none).toBeCloseTo(1, 2);
  });

  /** The most months of money with which somebody is still for new capital, as a shareholder and as a director of nobody. */
  const wantsMoneyAt = (as: 'holder' | 'director') => (traits: string[]) => {
    const { w, c } = ledBy(NOBODY, { stage: 'early', costsM: 200_000_00 });
    const voter = mkPerson(w, { traits }).id;
    issueShares(w, c.id, voter, 100);
    mkBoard(w, c, [mkPerson(w).id, voter, mkPerson(w).id]);
    for (let i = 0; i < 6; i++) c.history.push({ day: w.day, revenue: 100_000_00, profit: -100_000_00, cash: 0, valuation: 0 });
    const m = { id: 1, companyId: c.id, kind: 'capitalIncrease', payload: { targetAmount: 1_000_000_00 }, proposerId: null, votes: {}, backers: [] } as never;
    transfer(w, c.id, WORLD, balance(w, c.id), 'costs');
    let cash = 0;
    upTo(() => (as === 'holder' ? aiVote(w, m, voter) : aiBoardVote(w, m, voter)) === 'yes', () => { transfer(w, WORLD, c.id, 1_000_00, 'seed'); cash += 1_000_00; });
    return cash / 100_000_00;
  };
  it.each(['holder', 'director'] as const)('the careful want new capital earlier; nobody is so bold as to refuse it to a company that needs it: as a %s', (as) => {
    const [careful, bold, plain] = three('prudente', 'temerario', wantsMoneyAt(as));
    expect(careful - plain).toBeCloseTo(params.roundRunwayTriggerMonths * levers.risk, 1);
    expect(bold).toBeCloseTo(plain, 9);
  });

  it('the patient ask a better price for new shares; at a price asked by the player nobody takes less than before', () => {
    const least = (askedBy: 'other' | 'player') => (traits: string[]) => {
      const w = withPlayer('large');
      const { c, boss } = ledBy(NOBODY, { stage: 'early' }, w);
      for (let i = 0; i < 6; i++) c.history.push({ day: w.day, revenue: 0, profit: -4_000_000_00, cash: 0, valuation: 0 });
      const holder = mkPerson(w, { traits }).id;
      issueShares(w, c.id, holder, 400);
      const worth = aiEstimateValue(w, holder, c.id) / c.sharesOutstanding;
      let price = Math.floor(worth * 0.6);
      const who = askedBy === 'player' ? w.playerId! : boss.id;
      upTo(() => !holderFavours(w, c, { kind: 'capitalIncrease', payload: { targetAmount: 1_000_00, pricePerShare: price, askedBy: who }, proposerId: who }, holder), () => { price += Math.ceil(worth / 5000); });
      return price / worth;
    };
    const [from] = params.jobs.roundPrice;
    bothWays(three('paziente', 'impaziente', least('other')), from * levers.patience, 2);
    const [patient, impatient, none] = three('paziente', 'impaziente', least('player'));
    expect(patient).toBeCloseTo(from * (1 + levers.patience), 2);
    expect(impatient).toBeCloseTo(none, 9);
  });

  describe('on what the player asks: the others follow more readily who they think well of', () => {
    const played = () => { const w = withPlayer('large'); w.persons[w.playerId!]!.traits = NOBODY; return w; };
    const { moves: { vote }, tilt } = params.bonds;

    it('in new capital', () => {
      const months = (opinion: number) => {
        const w = played();
        const { c } = ledBy(NOBODY, {}, w);
        const voter = thinks(w, mkPerson(w, { traits: NOBODY }).id, opinion);
        issueShares(w, c.id, voter, 100);
        for (let i = 0; i < 6; i++) c.history.push({ day: w.day, revenue: 100_000_00, profit: -100_000_00, cash: 0, valuation: 0 });
        transfer(w, c.id, WORLD, balance(w, c.id), 'costs');
        let cash = 0;
        const m = { kind: 'capitalIncrease', payload: { targetAmount: 1_000_000_00 }, proposerId: w.playerId } as const;
        upTo(() => holderFavours(w, c, m, voter), () => { transfer(w, WORLD, c.id, 1_000_00, 'seed'); cash += 1_000_00; });
        return cash / 100_000_00;
      };
      // Who does not think well of them asks for no less: a company is not left without money for that (R175).
      expect(months(100) - months(0)).toBeCloseTo(params.roundRunwayTriggerMonths * vote * tilt.opinion, 1);
      expect(months(-100)).toBe(months(0));
    });

    it('in buying another company', () => {
      /** The most on top of what the player thinks the shares are worth, in thousandths, to which a director says yes. */
      const premium = (opinion: number) => {
        const w = played();
        const { c } = ledBy(NOBODY, { stage: 'mature' }, w);
        transfer(w, WORLD, c.id, 1_000_000_000_00, 'seed');
        const { c: target } = ledBy(NOBODY, { stage: 'mature', costsM: 50_000_00 }, w);
        const director = thinks(w, mkPerson(w, { traits: NOBODY }).id, opinion);
        mkBoard(w, c, [director, mkPerson(w).id, mkPerson(w).id]);
        let asked = 200;
        const vote = () => aiBoardVote(w, { id: 1, companyId: c.id, kind: 'acquire', payload: { targetId: target.id, premiumPermille: asked }, proposerId: w.playerId, votes: {}, backers: [] } as never, director);
        upTo(() => vote() === 'yes', () => { asked += 1; });
        return asked;
      };
      const [warm, cold, plain] = [premium(100), premium(-100), premium(0)];
      expect(plain).toBeGreaterThan(201);
      expect(cold).toBeLessThan(plain);
      expect(warm).toBeGreaterThan(plain);
    });
  });

  it('a fund has no character', () => {
    const w = mkWorld(903);
    for (const lever of ['risk', 'patience'] as Lever[]) expect(leverOf(w, 99_999, lever, null)).toBe(0);
  });
});

describe('in what they are paid, and in who goes', () => {
  it('who is greedy is paid more only once everybody knows it', () => {
    const pay = (traits: string[], repIndustry: number) => { const { w, c, boss } = ledBy(traits, { stage: 'mature' }); boss.repIndustry = repIndustry; return salaryFor(w, c, boss.id, 'ceo'); };
    const [more, less, none] = three('avido', 'generoso', (traits) => pay(traits, 0.9));
    expect(more / none).toBeCloseTo(1 + levers.greed, 3);
    expect(less / none).toBeCloseTo(1 - levers.greed, 3);
    bothWays(three('avido', 'generoso', (traits) => pay(traits, 0.3)), 0);
    // Not even if it is the second of their traits, which nobody knows yet.
    expect(pay(['leale', 'avido'], 0.9)).toBe(none);
  });

  it('what the player discovers changes nobody’s pay, and they are paid the same whatever they are like', () => {
    const w = withPlayer('large');
    const { c, boss } = ledBy(['avido'], { stage: 'mature' }, w);
    boss.repIndustry = 0.3;
    const before = salaryFor(w, c, boss.id, 'ceo');
    discover(w, boss.id, 1);
    expect(salaryFor(w, c, boss.id, 'ceo')).toBe(before);
    const mine = (traits: string[]) => { w.persons[w.playerId!]!.traits = traits; return salaryFor(w, c, w.playerId!, 'ceo'); };
    expect(mine(['avido'])).toBe(mine([]));
  });

  it('who would lead a new company asks more, or less, if everybody knows them so', () => {
    const w = withPlayer('large');
    for (let i = 0; i < 40; i++) w.talent.push(mkPerson(w, { skill: 0.35, repIndustry: 0.9}).id);
    const total = (traits: string[]) => {
      for (const id of w.talent) w.persons[id]!.traits = traits;
      return leadersFor(w, w.playerId!, w.pack.sectors[0]!.id).map(({ payM, sharesPermille }) => payM / 1_000_00 + sharesPermille / 10);
    };
    const [plain, greedy, generous] = [total([]), total(['avido']), total(['generoso'])];
    expect(plain.length).toBeGreaterThan(0);
    const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
    expect(sum(greedy)).toBeGreaterThan(sum(plain));
    expect(sum(generous)).toBeLessThan(sum(plain));
  });

  it('the loyal go less often, the others more', () => {
    const { quitYearly } = params.team;
    const chance = (traits: string[]) => { const { w, c } = ledBy(NOBODY); return quitChanceM(w, c, mkPerson(w, { traits }).id, quitYearly); };
    bothWays(three('spregiudicato', 'leale', chance), (quitYearly / 12) * levers.loyalty);
  });

  it('so does the team of who leads, be it the player: it stays with the loyal', () => {
    const { quitYearly } = params.team;
    const chance = (traits: string[]) => {
      const w = withPlayer('large');
      const { c } = ledBy(NOBODY, {}, w);
      appointCeo(w, c, w.playerId!, 'retired');
      w.persons[w.playerId!]!.traits = traits;
      return quitChanceM(w, c, mkPerson(w).id, quitYearly);
    };
    bothWays(three('ambizioso', 'appagato', chance), (quitYearly / 12) * levers.loyalty);
    // Who leads goes by what they are like themself, once.
    const own = (traits: string[]) => { const { w, c, boss } = ledBy(traits); return quitChanceM(w, c, boss.id, 0.12); };
    bothWays(three('ambizioso', 'appagato', own), 0.01 * levers.loyalty);
  });

  it('and with a player they think well of, or who is easy to get on with (R170)', () => {
    const { quitYearly } = params.team;
    const { moves: { resign }, tilt, affinity } = params.bonds;
    const chance = (traits: string[], opinion = 0) => {
      const w = withPlayer('large');
      const { c } = ledBy(NOBODY, {}, w);
      appointCeo(w, c, w.playerId!, 'retired');
      w.persons[w.playerId!]!.traits = traits;
      const exec = mkPerson(w, { traits: NOBODY }).id;
      w.player!.met[exec] = w.day;
      return quitChanceM(w, c, thinks(w, exec, opinion), quitYearly);
    };
    bothWays([chance(NOBODY, -100), chance(NOBODY, 100), chance(NOBODY)], (quitYearly / 12) * resign * tilt.opinion);
    for (const [cold, warm] of [['negoziatore', 'accomodante'], ['instancabile', 'conviviale'], ['avido', 'generoso'], ['schietto', 'diplomatico']] as const) {
      bothWays(three(cold, warm, chance), (quitYearly / 12) * resign * tilt.opinion * affinity / 100);
    }
  });

  it('who leads sends away who does poorly later, or sooner', () => {
    const { fireAfterMonths } = params.team;
    bothWays(three('leale', 'spregiudicato', (traits) => { const { w, c } = ledBy(traits); return dismissesAfterMonths(w, c); }), fireAfterMonths * levers.loyalty);
  });
});

describe('in a deal with the player', () => {
  /** The least part of what the seller thinks a share is worth at which they sell it to the player. */
  const sellsAt = (seller: string[], mine: string[]) => {
    const w = withPlayer('large');
    w.persons[w.playerId!]!.traits = mine;
    w.pack.params.lifestyles = [0, 0, 0];
    const { c, boss } = ledBy(NOBODY, { stage: 'mature' }, w);
    void boss;
    const holder = mkPerson(w, { traits: seller }).id;
    issueShares(w, c.id, holder, 500);
    const worth = aiEstimateValue(w, holder, c.id) / c.sharesOutstanding;
    transfer(w, WORLD, w.playerId!, 1_000_000_000_00, 'seed');
    for (let part = 0.95; part < 1.6; part += 0.005) {
      expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: holder, shares: 1, pricePerShare: Math.ceil(part * worth) })).toEqual({ ok: true });
      const [offer] = Object.values(w.player!.offers);
      offer!.decidesDay = w.day;
      stepPlayerDay(w);
      if ((c.shares[w.playerId!] ?? 0) > 0) return part;
    }
    throw new Error('never sold');
  };
  it('a player who takes their time gets a slightly better price, and waits longer for an answer', () => {
    bothWays(three('impaziente', 'paziente', (traits) => sellsAt(NOBODY, traits)), 0.2 * levers.patience, 1.9);
    const waits = (traits: string[]) => {
      const w = withPlayer('large');
      w.persons[w.playerId!]!.traits = traits;
      const { c, boss } = ledBy(NOBODY, { stage: 'mature' }, w);
      return Array.from({ length: 200 }, () => {
        expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: boss.id, shares: 1, pricePerShare: 1 })).toEqual({ ok: true });
        const [offer] = Object.values(w.player!.offers);
        delete w.player!.offers[offer!.id];
        return offer!.decidesDay - offer!.openedDay;
      });
    };
    const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;
    const [patient, hasty, plain] = [waits(['paziente']), waits(['impaziente']), waits(NOBODY)];
    expect(mean(patient)).toBeGreaterThan(mean(plain) + 1);
    expect(mean(hasty)).toBeLessThan(mean(plain) - 1);
    for (const days of [...patient, ...hasty, ...plain]) expect(days >= 3 && days <= 10).toBe(true);
  });

  it('who bargains better gets a better price: the seller, or the player', () => {
    // A quarter of the band of what sellers want on top, which is a fifth of the price wide.
    const by = 0.2 * levers.bargain;
    bothWays(three('negoziatore', 'accomodante', (traits) => sellsAt(traits, NOBODY)), by, 1.9);
    bothWays(three('accomodante', 'negoziatore', (traits) => sellsAt(NOBODY, traits)), by, 1.9);
    expect(sellsAt(['accomodante'], ['negoziatore'])).toBeGreaterThanOrEqual(1);
  });
});

describe('in themselves', () => {
  it('some learn faster', () => {
    const learned = (traits: string[]) => {
      const w = mkWorld(904);
      const person = mkPerson(w, { traits });
      person.abilities = ABILITIES.map(() => 0.3).concat(ABILITIES.map(() => 0.8));
      learn(w, person.id, 'lead', 0.2);
      return abilityOf(w, person.id, 'lead').now - 0.3;
    };
    bothWays(three('studioso', 'istintivo', learned), 0.5 * 0.2 * levers.learning, 3);
  });

  it('fame comes and goes faster or slower with what happens, and drifts for all alike', () => {
    const after = (delta: number) => (traits: string[]) => {
      const w = mkWorld(905);
      const { id } = mkPerson(w, { traits, repIndustry: 0.5 });
      const said = fameChange(w, id, delta);
      bumpFame(w, id, delta);
      expect(fameOf(w, id) - 0.5).toBeCloseTo(said, 9);
      return fameOf(w, id);
    };
    bothWays(three('carismatico', 'schivo', after(0.1)), 0.1 * levers.fameUp);
    bothWays(three('schivo', 'carismatico', after(-0.1)), 0.1 * levers.fameDown);
    const drifted = (traits: string[]) => {
      const w = mkWorld(906);
      // Somebody else is the richest, which is a gain like the others.
      transfer(w, WORLD, mkPerson(w).id, 1_000_00, 'seed');
      const { id } = mkPerson(w, { traits, repIndustry: 0.9 });
      stepFameYear(w);
      return fameOf(w, id);
    };
    bothWays(three('carismatico', 'schivo', drifted), 0);
  });

  it('posts weigh more or less on the player, who is told; of the others the figure everybody reads says nothing, and their work does', () => {
    const w = withPlayer('large');
    const me = w.playerId!;
    const { c } = ledBy(NOBODY, {}, w);
    const cost = (traits: string[]) => { w.persons[me]!.traits = traits; return attentionCost(w, { personId: me, companyId: c.id, kind: 'ceo' }); };
    const points = params.team.attention.ceo + 4 * params.team.attentionPerVacantPost;
    bothWays(three('conviviale', 'instancabile', cost), points * levers.attention);
    expect([['instancabile'], ['conviviale'], []].map((traits) => { w.persons[me]!.traits = traits; return attentionCost(w, { personId: me, companyId: c.id, kind: 'director' }); })).toEqual([5, 6, 5]);

    const other = (traits: string[]) => {
      const { w, c, boss } = ledBy(traits);
      for (let i = 0; i < 4; i++) mkBoard(w, mkCompany(w, { ceoId: mkPerson(w).id }), [boss.id]);
      const said = [attentionOf(w, boss.id), focusOf(w, boss.id), workSeen(w, WORLD, boss.id, 'lead')];
      return { said, work: leadSkill(w, c) };
    };
    const [social, tireless, plain] = [other(['conviviale']), other(['instancabile']), other([])];
    expect(social.said).toEqual(plain.said);
    expect(tireless.said).toEqual(plain.said);
    expect(social.work).toBeLessThan(plain.work);
    expect(tireless.work).toBeGreaterThan(plain.work);
  });
});

describe('when something happens in the company they lead', () => {
  const chance = 0.6;
  /** How the sales of the months to come move, if it ends well and if it does not, for a player like that. */
  const ends = (traits: string[]) => [true, false].map((well) => {
    const w = withPlayer('large');
    w.persons[w.playerId!]!.traits = traits;
    // Neither who they are nor how the area goes counts: only the odds of the card.
    Object.assign(w.pack.params.setbacks, { byAbility: 0, byArea: 0, range: [0, 1] });
    const { c } = ledBy(NOBODY, { stage: 'growth' }, w);
    appointCeo(w, c, w.playerId!, 'retired');
    w.pack.setbacks = [{
      id: 'prova', area: 'lead', stages: ['growth'], needs: [], weight: 1, prudent: 0,
      options: [{ base: chance, always: [], good: [{ k: 'growth', monthly: 0.02, months: 6 }], bad: [{ k: 'growth', monthly: -0.03, months: 6 }, { k: 'execLeaves' }] }],
    }] as never;
    for (let day = w.day; ; day++) {
      if (day > w.day + 500) throw new Error('it never ends so');
      const copy = structuredClone(w);
      copy.setbacks[1] = { id: 1, companyId: c.id, def: 'prova', openedDay: day, deadlineDay: day + 14 };
      copy.day = day;
      expect(applyCommand(copy, { c: 'answerSetback', setbackId: 1, option: 0 })).toEqual({ ok: true });
      const moved = (copy.companies[c.id]!.effects ?? []).reduce((sum, { growthM = 0 }) => sum + growthM, 0);
      if (moved > 0 === well) return moved;
    }
  }) as [number, number];

  it('the bold gain more and lose more, the careful less of both, and on average it is the same', () => {
    const [bold, careful, plain] = [ends(['temerario']), ends(['prudente']), ends(NOBODY)];
    expect(plain).toEqual([0.02, -0.03]);
    const mean = ([good, bad]: [number, number]) => chance * good + (1 - chance) * bad;
    const apart = 0.05 * levers.risk;
    expect(bold[0]).toBeCloseTo(0.02 + (1 - chance) * apart, 9);
    expect(bold[1]).toBeCloseTo(-0.03 - chance * apart, 9);
    expect(careful[0]).toBeCloseTo(0.02 - (1 - chance) * apart, 9);
    expect(careful[1]).toBeCloseTo(-0.03 + chance * apart, 9);
    for (const one of [bold, careful]) expect(mean(one)).toBeCloseTo(mean(plain), 9);
  });
});

it('a careful head of a company with an empty till loses nothing when it goes badly, and gains nothing either', () => {
  const left = (traits: string[], cash: number) => {
    const w = withPlayer('large');
    w.persons[w.playerId!]!.traits = traits;
    Object.assign(w.pack.params.setbacks, { byAbility: 0, byArea: 0, range: [0, 1] });
    const { c } = ledBy(NOBODY, { stage: 'growth', costsM: 1_000_000_00 }, w);
    appointCeo(w, c, w.playerId!, 'retired');
    transfer(w, c.id, WORLD, balance(w, c.id) - cash, 'costs');
    w.pack.setbacks = [{ id: 'prova', area: 'lead', stages: ['growth'], needs: [], weight: 1, prudent: 0, options: [{ base: 0.5, always: [], good: [], bad: [{ k: 'cash', monthsOfCosts: -0.4 }] }] }] as never;
    for (let day = 0; day < 60; day++) {
      const copy = structuredClone(w);
      copy.day += day;
      copy.setbacks[1] = { id: 1, companyId: c.id, def: 'prova', openedDay: copy.day, deadlineDay: copy.day + 14 };
      expect(applyCommand(copy, { c: 'answerSetback', setbackId: 1, option: 0 })).toEqual({ ok: true });
      if (copy.news.some(({ kind, data }) => kind === 'setbackSettled' && data.result === 'bad')) return balance(copy, c.id);
    }
    throw new Error('it never goes badly');
  };
  for (const traits of [['prudente'], ['temerario'], NOBODY]) expect(left(traits, 0), traits.join()).toBe(0);
  for (const traits of [['prudente'], ['temerario'], NOBODY]) expect(left(traits, 100_00), traits.join()).toBe(0);
});

describe('the catalogue', () => {
  /** The abilities that each formula reads of whoever has the lever. */
  const READS: Partial<Record<Lever, readonly string[]>> = { youngGrowth: ['lead', 'commercial'], costs: ['finance', 'operations'], product: ['product'] };
  it('no trait has two ways into the same formula', () => {
    for (const { id, ability, levers: its } of catalogue) {
      for (const lever of Object.keys(its) as Lever[]) for (const read of READS[lever] ?? []) expect(ability, `${id}: ${lever}`).not.toHaveProperty(read);
    }
  });
});

describe('a failure', () => {
  /** A company that somebody has led for so many days goes bankrupt. */
  const fails = (over: Partial<Company>, w = mkWorld(907)) => {
    const { c, boss } = ledBy(['metodico', 'generoso'], { stage: 'growth', ceoSinceDay: w.day - 800, ...over }, w);
    endCompany(w, c.id, 'bankrupt');
    return boss.traits;
  };
  it('changes who has led for a while a company that had grown', () => {
    expect(fails({})).toEqual(['metodico', 'generoso', 'temprato']);
  });
  it('not of an idea or a seed, nor of who has just come', () => {
    for (const over of [{ stage: 'idea' }, { stage: 'seed' }] as const) expect(fails(over)).toEqual(['metodico', 'generoso']);
    expect(fails({ ceoSinceDay: mkWorld(907).day - 200 })).toEqual(['metodico', 'generoso']);
  });
  it('is told to the player, once', () => {
    const w = withPlayer('large');
    const me = w.playerId!;
    for (let i = 0; i < 2; i++) {
      const { c } = ledBy(NOBODY, { stage: 'growth' }, w);
      appointCeo(w, c, me, 'retired');
      c.ceoSinceDay = w.day - 800;
      endCompany(w, c.id, 'bankrupt');
    }
    expect(w.persons[me]!.traits!.filter((id) => id === 'temprato')).toHaveLength(1);
    expect(w.news.filter(({ kind }) => kind === 'traitGained')).toHaveLength(1);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('what the player comes to know of the others', () => {
  const together = () => {
    const w = withPlayer('large');
    w.player!.knownTraits = {};
    const { c, boss } = ledBy(['leale', 'avido', 'creativo'], { stage: 'mature' }, w);
    const director = mkPerson(w, { traits: ['prudente', 'paziente'] }).id;
    const stranger = mkPerson(w, { traits: ['prudente', 'paziente'] }).id;
    return { w, c, boss: boss.id, director, stranger, me: w.playerId! };
  };
  const seen = (w: World, id: Id) => traitsSeen(w, w.playerId!, id).known.length;

  it('one trait of whoever they work or sit with, and one more for each full year, up to all; it stays when they part', () => {
    const { w, c, boss, director, stranger, me } = together();
    mkBoard(w, c, [me, director]);
    stepDiscovery(w);
    expect([boss, director, stranger].map((id) => seen(w, id))).toEqual([1, 1, 0]);
    w.day += 364;
    stepDiscovery(w);
    expect(seen(w, boss)).toBe(1);
    w.day += 1;
    stepDiscovery(w);
    expect([boss, director].map((id) => seen(w, id))).toEqual([2, 2]);
    w.day += 3_000;
    stepDiscovery(w);
    expect(traitsSeen(w, me, boss)).toEqual({ known: ['leale', 'avido', 'creativo'], more: false });
    c.board = null;
    delete w.roles[me];
    stepDiscovery(w);
    expect(seen(w, boss)).toBe(3);
  });

  it('counts from when both were there', () => {
    const { w, c, director, me } = together();
    mkBoard(w, c, [me]);
    w.day += 1_000;
    c.board!.seats.push({ personId: director, kind: 'independent', holderId: null, sinceDay: w.day });
    stepDiscovery(w);
    expect(seen(w, director)).toBe(1);
  });

  it('one of whoever would come to the company they lead', () => {
    const { w, c, me } = together();
    for (let i = 0; i < 5; i++) w.talent.push(mkPerson(w, { skill: 0.4, traits: ['prudente', 'paziente'] }).id);
    w.pack.params.team.appeal.slack = 1;
    stepDiscovery(w);
    expect(w.talent.map((id) => seen(w, id))).toEqual([0, 0, 0, 0, 0]);
    appointCeo(w, c, me, 'retired');
    stepDiscovery(w);
    expect(w.talent.map((id) => seen(w, id))).toEqual([1, 1, 1, 1, 1]);
  });

  it('that of somebody famous they have met, also once the fame is gone', () => {
    const { w, stranger, me } = together();
    w.persons[stranger]!.repIndustry = 0.9;
    w.player!.met[stranger] = w.day;
    w.day += 1;
    upTo(() => new Date(Date.UTC(1970, 0, 1 + w.day)).getUTCDate() !== 1, () => { w.day += 1; });
    stepDiscovery(w);
    w.persons[stranger]!.repIndustry = 0.2;
    expect(traitsSeen(w, me, stranger).known).toEqual(['prudente']);
  });

  it('nothing in a game begun before traits, until they have chosen theirs', () => {
    const { w, c, director, me } = together();
    mkBoard(w, c, [me, director]);
    asBeforeCharacters(w);
    stepDiscovery(w);
    expect(w.player!.knownTraits).toEqual({});
    w.persons[me]!.traits = ['metodico', 'generoso'];
    stepDiscovery(w);
    expect(Object.keys(w.player!.knownTraits)).toHaveLength(2);
  });
});

describe('nobody is told a trait they have not discovered', () => {
  /** The same world but for the traits of who leads the company, works there, sits on its board, holds its shares and is looking for a post. */
  const world = (traits: string[]) => {
    const w = withPlayer('large');
    const { c } = ledBy(traits, { stage: 'growth' }, w);
    for (const person of mkTeam(w, c)) person.traits = traits;
    const holder = mkPerson(w, { traits }).id;
    issueShares(w, c.id, holder, 300);
    issueShares(w, c.id, w.playerId!, 200);
    mkBoard(w, c, [mkPerson(w, { traits }).id, holder, mkPerson(w, { traits }).id]);
    for (let i = 0; i < 8; i++) w.talent.push(mkPerson(w, { skill: 0.4, traits }).id);
    // Fame of nobody is such that everybody knows them.
    for (const person of Object.values(w.persons)) person.repIndustry = 0.4;
    w.player!.knownTraits = {};
    return { w, c, holder };
  };
  const everything = ({ w, c, holder }: ReturnType<typeof world>) => {
    let value: unknown;
    const handler = createSimHandler((m) => { if (m.t === 'reply') value = m.ok ? m.value : m.error; });
    handler.handle({ t: 'load', world: structuredClone(w) });
    const ask = (q: string, args: unknown[]) => { handler.handle({ t: 'query', rid: 1, q, args }); return JSON.stringify([q, value]); };
    const people = [c.ceoId, holder, ...w.talent, ...c.board!.seats.map(({ personId }) => personId)];
    return [
      ask('company', [c.id]), ask('profile', [c.id]), ask('decisions', []), ask('deals', []), ask('career', []), ask('openPosts', [null]), ask('character', []), ask('overview', []),
      ask('founding', []), ask('leaders', [c.sectorId]), ask('moneyMonths', [c.sectorId, 100_000_00, 0]), ask('fameRanking', [50]), ask('rankings', ['persons', 50]),
      ...['ceo', 'director', 'finance', 'product'].map((post) => ask('candidates', [c.id, post])),
      ...['ceo', 'director', 'chair'].map((kind) => ask('jobPreview', [{ companyId: c.id, kind, area: null }])),
      ...people.map((id) => ask('person', [id])),
    ];
  };
  it('whatever the player asks, the day before anything has come of it', () => {
    const before = everything(world([]));
    for (const { id, opposite } of catalogue) {
      if (opposite === null) continue;
      // Two each, so that only what is hidden is of another kind.
      const here = everything(world([id])).map((text) => text.replaceAll('"moreTraits":true', '"moreTraits":false'));
      expect(here, id).toEqual(before);
    }
  });
  /** The player chairs the board of a company whose head, or whose directors, are like that; there is an item on the table. */
  const chairing = (traits: string[], kind: 'course' | 'capitalIncrease' | 'acquire', whose: 'boss' | 'directors', cash: number) => {
    const w = withPlayer('large');
    w.player!.knownTraits = {};
    const { c, boss } = ledBy(whose === 'boss' ? traits : [], { stage: 'early', course: 'growth', courseSinceDay: w.day - 800, costsM: 200_000_00 }, w);
    boss.repIndustry = 0.4;
    for (let i = 0; i < 6; i++) c.history.push({ day: w.day, revenue: 100_000_00, profit: -100_000_00, cash: 0, valuation: 0 });
    transfer(w, c.id, WORLD, balance(w, c.id), 'costs');
    transfer(w, WORLD, c.id, cash, 'seed');
    const directors = [1, 2].map(() => mkPerson(w, { traits: whose === 'directors' ? traits : [], repIndustry: 0.4 }).id);
    mkBoard(w, c, [w.playerId!, ...directors], w.playerId!);
    const target = kind === 'acquire' ? ledBy([], { stage: 'mature' }, w).c.id : 0;
    const payload: Record<string, number> = kind === 'course' ? { course: 1 } : kind === 'acquire' ? { targetId: target, premiumPermille: 520 } : { targetAmount: 1_000_000_00 };
    const m = openMotion(w, c.id, kind, kind === 'course' ? null : boss.id, payload, { atNextMeeting: true });
    return { w, c, m };
  };
  const told = ({ w, m }: ReturnType<typeof chairing>) => {
    const answers: unknown[] = [];
    const handler = createSimHandler((message) => { if (message.t === 'reply') answers.push(message.ok ? message.value : message.error); });
    handler.handle({ t: 'load', world: structuredClone(w) });
    handler.handle({ t: 'query', rid: 1, q: 'decisions', args: [] });
    handler.handle({ t: 'command', rid: 2, cmd: { c: 'deferItem', motionId: m.id } });
    return JSON.stringify(answers);
  };
  it('nor does what the game foretells, nor its answer to a Chair who would put an item off, say what somebody is like', { timeout: 120_000 }, () => {
    let apart = 0;
    for (const [one, other] of [['prudente', 'temerario'], ['accomodante', 'negoziatore'], ['paziente', 'impaziente']] as const) {
      for (const kind of ['course', 'capitalIncrease', 'acquire'] as const) for (const whose of ['boss', 'directors'] as const) {
        // Around the months of money at which people of one kind and of the other begin to think otherwise.
        for (let months = 5; months <= 7; months += 0.25) {
          const [a, b, plain] = [[one], [other], []].map((traits) => chairing(traits, kind, whose, Math.round(months * 100_000_00)));
          expect(told(a!), `${one} ${kind} ${whose} ${months}`).toBe(told(plain!));
          expect(told(b!), `${other} ${kind} ${whose} ${months}`).toBe(told(plain!));
          const votes = ({ w, m, c }: ReturnType<typeof chairing>) => c.board!.seats.map(({ personId }) => aiBoardVote(w, m, personId)).join();
          if (votes(a!) !== votes(b!)) apart++;
        }
      }
    }
    // They do vote otherwise when the time comes.
    expect(apart).toBeGreaterThan(3);
  });
  it('but what the player knows of somebody counts in what they are told', () => {
    const at = (known: number) => {
      const scene = chairing(['prudente'], 'course', 'boss', Math.round(6.2 * 100_000_00));
      scene.w.player!.knownTraits = known === 0 ? {} : { [scene.c.ceoId]: known };
      return told(scene).replaceAll(/"traits":\[[^\]]*\],?/g, '');
    };
    expect(at(1)).not.toBe(at(0));
  });

  it('and the lever that everybody may read is that of the traits everybody knows', () => {
    const w = mkWorld(908);
    const { id } = mkPerson(w, { traits: ['avido', 'temerario'], repIndustry: 0.9 });
    expect([publicLever(w, id, 'greed', null), publicLever(w, id, 'risk', null)]).toEqual([levers.greed, 0]);
    w.persons[id]!.repIndustry = 0.3;
    expect(publicLever(w, id, 'greed', null)).toBe(0);
  });
});

it('in a game begun before traits nobody is told what somebody is like until the player has chosen: it counts for nothing yet', () => {
  const w = asBeforeCharacters(withPlayer('large'));
  const { id } = mkPerson(w, { traits: ['avido', 'temerario'], repIndustry: 0.95 });
  for (const observer of [w.playerId!, WORLD]) expect(traitsSeen(w, observer, id)).toEqual({ known: [], more: false });
  w.persons[w.playerId!]!.traits = ['metodico', 'generoso'];
  for (const observer of [w.playerId!, WORLD]) expect(traitsSeen(w, observer, id)).toEqual({ known: ['avido'], more: true });
});

it('in a game begun before traits nothing moves, not even for the player, until they have chosen', () => {
  const w = asBeforeCharacters(withPlayer('large', { ...PLAYER }));
  const me = w.playerId!;
  const { c, boss } = ledBy(['visionario', 'accentratore', 'conviviale'], {}, w);
  const all = () => [growthParts(w, c).ceo, areaSkill(w, c, 'finance'), monthlyCosts(w, c, w.pack.sectors[0]!), quitChanceM(w, c, boss.id, 0.1), attentionCost(w, { personId: me, companyId: c.id, kind: 'chair' })];
  const before = all();
  boss.traits = [];
  expect(all()).toEqual(before);
});
