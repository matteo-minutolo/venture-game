/**
 * What happens to companies and asks for a choice: who decides, how it ends, what it leaves behind, and
 * what it never touches. The cards are four made up here: those of the data pack have a test of their own.
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths, dayFromIso, isMonthStart } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/commands';
import { loadDataPack } from '../../src/engine/datapack';
import type { SetbackDef, SetbackEffect, SetbackNeed } from '../../src/engine/datapack';
import { stepCompanyMonth } from '../../src/engine/financials';
import { mayTrade, mostToSubscribe } from '../../src/engine/inside';
import { checkInvariants } from '../../src/engine/invariants';
import { abilityStars } from '../../src/engine/knowledge';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { addNews } from '../../src/engine/news';
import { addPlayer } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { attentionOf } from '../../src/engine/roles';
import { openRound } from '../../src/engine/rounds';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { chanceOf, lasting, openCardOf, riskWord, stepSetbacksDay, shownOrder, stepSetbacksMonth, subjectOf, tidySetbacks } from '../../src/engine/setbacks';
import { appointCeo, hireExec, vacate } from '../../src/engine/team';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, Setback, World } from '../../src/engine/types';
import { trueValuation } from '../../src/engine/valuation';
import { newWorkId } from '../../src/engine/workIds';
import { createWorld } from '../../src/engine/worldgen';
import { moves } from './fuzz/setbacks';
import { mkCompany, mkPerson, mkTeam, PLAYER, setSkill, withPlayer } from './helpers';

const STAGES = ['seed', 'early', 'growth', 'mature', 'decline'] as const;
const STRIKE: SetbackDef = {
  id: 'sciopero', area: 'operations', stages: [...STAGES], needs: [], weight: 1, prudent: 0,
  options: [
    { base: 0.9, always: [{ k: 'costs', factor: 1.04, months: 4 }], good: [], bad: [] },
    { base: 0.5, always: [], good: [{ k: 'growth', monthly: 0.02, months: 3 }], bad: [{ k: 'growth', monthly: -0.03, months: 6 }] },
  ],
};
const OFFER: SetbackDef = {
  id: 'offerta', area: 'lead', stages: [...STAGES], needs: ['private'], weight: 1, prudent: 0,
  options: [{ base: 0.8, always: [], good: [], bad: [] }, { base: 0.5, always: [{ k: 'seekSale' }], good: [], bad: [] }],
};
const HEAD: SetbackDef = {
  id: 'testa', area: 'lead', stages: [...STAGES], needs: ['exec'], weight: 1, prudent: 0,
  options: [
    { base: 0.8, always: [{ k: 'execPay', factor: 1.5 }], good: [], bad: [] },
    { base: 0.5, always: [], good: [], bad: [{ k: 'execLeaves' }] },
  ],
};
const ORDER: SetbackDef = {
  id: 'ordine', area: 'commercial', stages: [...STAGES], needs: [], weight: 2, prudent: 1,
  options: [
    { base: 0.5, always: [{ k: 'cash', monthsOfCosts: -2 }], good: [{ k: 'cash', monthsOfCosts: 1 }], bad: [{ k: 'quality', delta: -0.05 }] },
    { base: 0.5, always: [{ k: 'fame', delta: 0.01 }], good: [{ k: 'quality', delta: 0.02 }], bad: [] },
    { base: 0.2, always: [], good: [], bad: [{ k: 'fame', delta: -0.03 }] },
  ],
};
const CARDS = [STRIKE, OFFER, HEAD, ORDER];
/** One that does that whatever is decided. */
const sure = (...always: SetbackEffect[]): SetbackDef => ({
  ...STRIKE, id: 'certo', options: [{ base: 1, always, good: [], bad: [] }, { base: 1, always, good: [], bad: [] }],
});

/** A growing company with cash and an average team, whose shares are all of the player, who leads it. */
function led(change: Partial<Company> = {}, defs = CARDS): { w: World; c: Company; player: Id } {
  const w = withPlayer('large');
  w.pack.setbacks = structuredClone(defs);
  const player = w.playerId!;
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, revenueM: 100_000_00, costsM: 80_000_00, employees: 10, ...change });
  mkTeam(w, c);
  issueShares(w, c.id, player, 1_000);
  transfer(w, WORLD, c.id, 1_000_000_00, 'seed');
  for (let i = 0; i < 24; i++) {
    c.history.push({ day: addMonths(w.day, i - 23), revenue: c.revenueM, profit: c.revenueM - c.costsM, cash: 1_000_000_00, valuation: 0 });
  }
  appointCeo(w, c, player, 'founded');
  return { w, c, player };
}

/** Puts that card on the table of the company today. */
function deal(w: World, c: Company, def: string): Setback {
  const card = { id: newWorkId(w), companyId: c.id, def, openedDay: w.day, deadlineDay: w.day + w.pack.params.setbacks.days };
  w.setbacks[card.id] = card;
  return card;
}
const answer = (w: World, card: Setback, option: number) => applyCommand(w, { c: 'answerSetback', setbackId: card.id, option });
const settled = (w: World) => w.news.filter(({ kind }) => kind === 'setbackSettled');
const lastSettled = (w: World) => settled(w).at(-1)!.data;
const priced = ({ nameFactor, marketView, maturity, price, revenueM }: Company) => ({ nameFactor, marketView, maturity, price, revenueM });

describe('how a choice ends', () => {
  /** The part that ends well, of 2,000 cards on as many days, for somebody of that ability who leads so many others. */
  function shareOfGood(skill: number, others = 0): number {
    const { w, c, player } = led({}, [sure()]);
    w.pack.setbacks[0]!.options[1] = { base: 0.5, always: [], good: [], bad: [] };
    setSkill(w.persons[player]!, skill);
    for (let i = 0; i < others; i++) mkTeam(w, mkCompany(w, { ceoId: player }));
    let good = 0;
    for (let i = 0; i < 2_000; i++) {
      w.day += 1;
      expect(answer(w, deal(w, c, 'certo'), 1)).toEqual({ ok: true });
      if (lastSettled(w).result === 'good') good += 1;
    }
    return good / 2_000;
  }

  it('depends on the ability of who decides, and on how much else they have to do', () => {
    const [able, not] = [shareOfGood(0.9), shareOfGood(0.1)];
    expect(Math.abs(able - 0.64)).toBeLessThan(0.035);
    expect(Math.abs(able - not - 0.28)).toBeLessThan(0.045);
    // Three companies to lead are 180 points of attention.
    expect(able - shareOfGood(0.9, 2)).toBeGreaterThan(0.08);
  });

  it('is within the range, and depends on who is at the head of the area', () => {
    const { w, c, player } = led();
    const chance = () => chanceOf(w, c, STRIKE, 1, player);
    const average = chance();
    setSkill(w.persons[c.execs.operations!.personId]!, 1);
    expect(chance() - average).toBeCloseTo(0.25 * 0.5, 9);
    setSkill(w.persons[player]!, 1);
    w.pack.params.setbacks.byAbility = 1;
    expect(chance()).toBe(0.95);
    setSkill(w.persons[player]!, 0);
    expect(chanceOf(w, c, ORDER, 2, player)).toBe(0.05);
  });

  it('is the same for the same choice after a reload, whatever else has been done in between', () => {
    const outcomes = [false, true].map((busy) => {
      const { w, c } = led({}, [STRIKE]);
      const results: unknown[] = [];
      for (let i = 0; i < 40; i++) {
        w.day += 30;
        // As one who, back from a save, does something else first: what is created has other numbers.
        if (busy) [w.nextId, w.nextWorkId] = [w.nextId + 7, w.nextWorkId + 3];
        const again = busy ? deserialize(serialize(w)) : w;
        const card = deal(again, again.companies[c.id]!, 'sciopero');
        answer(again, card, 1);
        results.push(lastSettled(again).result);
      }
      return results;
    });
    expect(outcomes[1]).toEqual(outcomes[0]);
    expect(new Set(outcomes[0])).toEqual(new Set(['good', 'bad']));
  });
});

describe('the word on a choice', () => {
  it('follows the estimates of who looks, never what is hidden', () => {
    const { w, c, player } = led();
    const words = (world: World) => CARDS.flatMap((def) => def.options.map((_, i) => riskWord(world, player, world.companies[c.id]!, def, i)));
    const other = structuredClone(w);
    const head = c.execs.operations!.personId;
    // Another truth that gives the same stars to the player.
    let skill = 0.5;
    const stars = JSON.stringify(abilityStars(w, player, head, 'operations'));
    for (let x = 0.4; x < 0.6; x += 0.001) {
      setSkill(other.persons[head]!, x);
      const same = JSON.stringify(abilityStars(other, player, head, 'operations')) === stars;
      if (same && Math.abs(x - 0.5) > Math.abs(skill - 0.5)) skill = x;
    }
    expect(Math.abs(skill - 0.5)).toBeGreaterThan(0.01);
    setSkill(other.persons[head]!, skill);
    expect(chanceOf(other, other.companies[c.id]!, STRIKE, 1, player)).not.toBe(chanceOf(w, c, STRIKE, 1, player));
    expect(words(other)).toEqual(words(w));
    expect(new Set(words(w))).toEqual(new Set(['likely', 'open', 'risky']));
  });

  it('is worse for who has too much to do', () => {
    const { w, c, player } = led();
    const def = { ...STRIKE, options: [{ ...STRIKE.options[0]!, base: 0.6 }] };
    setSkill(w.persons[player]!, 0.9);
    expect(riskWord(w, player, c, def, 0)).toBe('likely');
    for (let i = 0; i < 5; i++) mkCompany(w, { ceoId: player });
    expect(attentionOf(w, player)).toBeGreaterThan(500);
    expect(riskWord(w, player, c, def, 0)).not.toBe('likely');
  });
});

describe('what a choice does', () => {
  it('growth and costs count from the next month, for so many months, and leave nothing after', () => {
    const { w, c } = led({}, [sure({ k: 'growth', monthly: 0.02, months: 2 }, { k: 'costs', factor: 1.05, months: 3 })]);
    w.day += 10;
    const before = priced(c);
    answer(w, deal(w, c, 'certo'), 1);
    expect(priced(c)).toEqual(before);
    w.pack.params.setbacks.perYear = 0;
    const felt = [lasting(w, c)];
    for (let month = 0; month < 4; month++) {
      do w.day += 1; while (!isMonthStart(w.day));
      stepSetbacksMonth(w);
      felt.push(lasting(w, c));
    }
    expect(felt).toEqual([
      { growthM: 0, costs: 1 }, { growthM: 0.02, costs: 1.05 }, { growthM: 0.02, costs: 1.05 }, { growthM: 0, costs: 1.05 }, { growthM: 0, costs: 1 },
    ]);
    expect(c.effects).toEqual([]);
  });

  it('growth stays within the usual band of a month', () => {
    const { w, c } = led();
    c.effects = Array.from({ length: 30 }, () => ({ from: w.day, until: w.day + 400, growthM: 0.03 }));
    const [, most] = w.pack.params.model.monthlyGrowthBand;
    stepCompanyMonth(w, c);
    expect(c.revenueM).toBeLessThanOrEqual(Math.ceil(100_000_00 * (1 + most)));
  });

  it('cash goes to and from the world, and never more than the company has', () => {
    const { w, c } = led({}, [sure({ k: 'cash', monthsOfCosts: -3 })]);
    answer(w, deal(w, c, 'certo'), 0);
    expect(balance(w, c.id)).toBe(1_000_000_00 - 240_000_00);
    transfer(w, c.id, WORLD, balance(w, c.id) - 1_00, 'costs');
    answer(w, deal(w, c, 'certo'), 0);
    expect(balance(w, c.id)).toBe(0);
    transfer(w, c.id, WORLD, 5_00, 'costs');
    answer(w, deal(w, c, 'certo'), 0);
    expect(balance(w, c.id)).toBe(-5_00);
    w.pack.setbacks = [sure({ k: 'cash', monthsOfCosts: 0.5 })];
    answer(w, deal(w, c, 'certo'), 0);
    expect(balance(w, c.id)).toBe(40_000_00 - 5_00);
    expect(totalCash(w)).toBe(0);
  });

  it('quality is work done on the product, which fades like any other, within the ends of the scale', () => {
    const { w, c } = led({ quality: 0.96 }, [sure({ k: 'quality', delta: 0.05 })]);
    answer(w, deal(w, c, 'certo'), 0);
    expect(c.quality).toBe(0.98);
    expect(c.polish).toBeCloseTo(0.02, 12);
  });

  it('fame is of who decides', () => {
    const { w, c, player } = led({}, [sure({ k: 'fame', delta: -0.03 })]);
    w.persons[player]!.traits = [];
    const before = w.persons[player]!.repIndustry;
    answer(w, deal(w, c, 'certo'), 0);
    expect(w.persons[player]!.repIndustry).toBeCloseTo(before - 0.03, 12);
  });

  it('an executive is paid more, not without end, or goes; never the player', () => {
    const goes: SetbackDef = { ...sure({ k: 'execLeaves' }), id: 'via', area: 'finance', needs: ['exec'] };
    const { w, c, player } = led({}, [HEAD, { ...sure({ k: 'execPay', factor: 2 }), needs: ['exec'] }, goes]);
    Object.values(c.execs).forEach((exec) => (exec!.salaryM = 1_000_00));
    for (let i = 0; i < 12; i++) answer(w, deal(w, c, 'certo'), 0);
    const pay = c.execs.operations!.salaryM;
    expect(pay).toBeGreaterThan(1_000_00);
    answer(w, deal(w, c, 'certo'), 0);
    expect(c.execs.operations!.salaryM).toBe(pay);
    expect([c.execs.finance, c.execs.product, c.execs.commercial].map((exec) => exec!.salaryM)).toEqual([1_000_00, 1_000_00, 1_000_00]);

    const finance = c.execs.finance!.personId;
    expect(subjectOf(w, c, goes, w.day)).toEqual({ area: 'finance', personId: finance });
    answer(w, deal(w, c, 'via'), 0);
    expect(c.execs.finance).toBeNull();
    expect(w.persons[finance]).toBeDefined();
    // Nobody there any more: nothing happens, and nothing breaks.
    answer(w, deal(w, c, 'via'), 0);
    expect(subjectOf(w, c, HEAD, w.day)!.area).not.toBe('finance');

    appointCeo(w, c, mkPerson(w).id, 'dismissed');
    hireExec(w, c, 'finance', player, false);
    answer(w, deal(w, c, 'via'), 0);
    expect(c.execs.finance?.personId).toBe(player);
    for (const area of ['operations', 'commercial', 'product'] as const) vacate(w, c, area, 'resigned');
    expect(subjectOf(w, c, HEAD, w.day)).toBeNull();
  });

  it('of who leads: any executive but the player, the same for what is said and for all that is done', () => {
    const both: SetbackDef = { ...sure({ k: 'execPay', factor: 1.5 }, { k: 'execLeaves' }), area: 'lead', needs: ['exec'] };
    const named = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const { w, c, player } = led({}, [both]);
      w.day += i;
      vacate(w, c, 'product', 'resigned');
      appointCeo(w, c, mkPerson(w).id, 'dismissed');
      hireExec(w, c, 'product', player, false);
      const pays = Object.fromEntries(Object.entries(c.execs).map(([area, exec]) => [area, exec?.salaryM]));
      const { area, personId } = subjectOf(w, c, both, w.day)!;
      named.add(area);
      expect(personId).not.toBe(player);
      deal(w, c, 'certo');
      tidySetbacks(w);
      expect(lastSettled(w).by).toBe('ceo');
      const after = Object.fromEntries(Object.entries(c.execs).map(([one, exec]) => [one, exec?.salaryM]));
      expect(after).toEqual({ ...pays, [area]: undefined });
    }
    expect(named).toEqual(new Set(['finance', 'operations', 'commercial']));
  });

  it('the shareholders are asked for a buyer, once, and not of a listed company', () => {
    const { w, c } = led();
    w.pack.params.setbacks.perYear = 0;
    const asked = () => Object.values(w.motions).filter(({ kind }) => kind === 'seekSale');
    answer(w, deal(w, c, 'offerta'), 1);
    answer(w, deal(w, c, 'offerta'), 1);
    expect(asked()).toHaveLength(1);
    expect(asked()[0]).toMatchObject({ body: 'assembly', proposerId: null, status: 'open' });
    // Said no: the question rests, as for anybody who asks.
    applyCommand(w, { c: 'castVote', motionId: asked()[0]!.id, vote: 'no' });
    advanceDay(w);
    expect(asked()[0]!.status).toBe('rejected');
    answer(w, deal(w, c, 'offerta'), 1);
    expect(asked()).toHaveLength(1);

    const listed = led({ listed: true, price: 1_00 });
    answer(listed.w, deal(listed.w, listed.c, 'offerta'), 1);
    expect(Object.values(listed.w.motions)).toEqual([]);
  });
});

describe('who decides', () => {
  it('the player as CEO decides everything, as an executive only what is of their area', () => {
    const { w, c, player } = led();
    expect(answer(w, deal(w, c, 'sciopero'), 1)).toEqual({ ok: true });
    appointCeo(w, c, mkPerson(w).id, 'dismissed');
    vacate(w, c, 'operations', 'resigned');
    hireExec(w, c, 'operations', player, false);
    expect(answer(w, deal(w, c, 'sciopero'), 1)).toEqual({ ok: true });
    expect(lastSettled(w).by).toBe('player');
    expect(answer(w, deal(w, c, 'ordine'), 0)).toEqual({ ok: false, error: 'notAllowed' });
  });

  it('sees the options in an order of that card, which says nothing of which is prudent and stays the same', () => {
    const { w, c } = led({}, [ORDER]);
    const first = [0, 0, 0];
    const orders = new Set<string>();
    for (let i = 0; i < 600; i++) {
      w.day += 1;
      const card = { ...deal(w, c, 'ordine') };
      const order = shownOrder(w, card);
      expect([...order].sort()).toEqual([0, 1, 2]);
      first[order[0]!]! += 1;
      orders.add(order.join());
      // Later, after a reload, or with another id.
      const again = deserialize(serialize(w));
      again.day += 5;
      expect(shownOrder(again, { ...card, id: card.id + 9 })).toEqual(order);
      w.setbacks = {};
    }
    expect(orders.size).toBe(6);
    for (const n of first) expect(Math.abs(n - 200)).toBeLessThan(50);
  }, 60_000);

  it('refuses choices there are not, and cards that are no more', () => {
    const { w, c } = led();
    const card = deal(w, c, 'sciopero');
    const before = JSON.stringify(w);
    for (const option of [2, -1, 0.5, NaN, '0' as unknown as number]) expect(answer(w, card, option), String(option)).toEqual({ ok: false, error: 'notAllowed' });
    expect(applyCommand(w, { c: 'answerSetback', setbackId: 9_999, option: 0 })).toEqual({ ok: false, error: 'notFound' });
    expect(JSON.stringify(w)).toBe(before);
    answer(w, card, 0);
    expect(answer(w, card, 0)).toEqual({ ok: false, error: 'notFound' });
    const second = deal(w, c, 'sciopero');
    w.player!.gameOver = true;
    expect(answer(w, second, 0)).toEqual({ ok: false, error: 'gameOver' });
  });

  it('whoever does not answer in time takes the prudent one, and one save later too', () => {
    const { w, c } = led({}, [ORDER]);
    w.pack.params.setbacks.perYear = 0;
    const card = deal(w, c, 'ordine');
    advanceDays(w, 13);
    const again = deserialize(serialize(w));
    for (const world of [w, again]) {
      expect(world.setbacks[card.id]).toBeDefined();
      advanceDay(world);
      expect(world.setbacks).toEqual({});
      expect(lastSettled(world)).toMatchObject({ def: 'ordine', option: 1, by: 'silence' });
    }
    expect(serialize(again)).toBe(serialize(w));
  });

  it('whoever lets the days go by costs the company more sales than who takes the prudent one in time', () => {
    const { silence } = loadDataPack(rawFittizioIt).params.setbacks;
    const left = (inTime: boolean) => {
      const { w, c } = led({}, [ORDER]);
      w.pack.params.setbacks.perYear = 0;
      const card = deal(w, c, 'ordine');
      if (inTime) answer(w, card, 1);
      advanceDays(w, 14);
      return (w.companies[c.id]!.effects ?? []).map(({ growthM }) => growthM ?? 0);
    };
    expect(silence.growthM).toBeLessThan(0);
    expect(left(false)).toEqual([...left(true), silence.growthM]);
  });

  it('a post lost while the card is open: whoever leads decides the same day', () => {
    const { w, c } = led();
    w.pack.params.setbacks.perYear = 0;
    const card = deal(w, c, 'sciopero');
    const next = deserialize(serialize(w));
    for (const world of [w, next]) {
      appointCeo(world, world.companies[c.id]!, mkPerson(world).id, 'dismissed');
      advanceDay(world);
      expect(world.setbacks[card.id]).toBeUndefined();
      expect(lastSettled(world)).toMatchObject({ def: 'sciopero', by: 'ceo' });
    }
  });

  it('the player who has lost the game decides nothing any more', () => {
    const { w, c } = led();
    deal(w, c, 'sciopero');
    w.player!.gameOver = true;
    advanceDay(w);
    expect(w.setbacks).toEqual({});
    expect(lastSettled(w).by).toBe('ceo');
  });

  it.each(['acquired', 'bankrupt', 'liquidated'] as const)('a company that ends (%s) takes its card with it', (fate) => {
    const { w, c } = led();
    deal(w, c, 'sciopero');
    endCompany(w, c.id, fate, fate === 'acquired' ? mkCompany(w, { ceoId: mkPerson(w).id }).id : undefined);
    expect(w.setbacks).toEqual({});
    advanceDay(w);
    expect(settled(w)).toEqual([]);
  });

  it('who is run by the game takes what looks best to them, and the prudent choice when short of cash', () => {
    const { w, c } = led({}, [{ ...STRIKE, options: [STRIKE.options[0]!, { base: 0.9, always: [], good: [{ k: 'growth', monthly: 0.03, months: 6 }], bad: [] }] }]);
    appointCeo(w, c, mkPerson(w).id, 'dismissed');
    deal(w, c, 'sciopero');
    advanceDay(w);
    expect(lastSettled(w).option).toBe(1);
    for (const point of c.history) Object.assign(point, { profit: -500_000_00, cash: 1_000_000_00 });
    deal(w, c, 'sciopero');
    advanceDay(w);
    expect(lastSettled(w).option).toBe(0);
  });
});

describe('while the card is open', () => {
  it.each([false, true])('its shares are not traded by who must choose (listed: %s), nor once they have chosen', (listed) => {
    const { w, c, player } = led(listed ? { listed, price: 1_00 } : {});
    expect(mayTrade(w, player, c)).toEqual({ ok: true });
    const card = deal(w, c, 'sciopero');
    expect(mayTrade(w, player, c)).toMatchObject({ ok: false, why: 'setback', left: false });
    const cmd = listed
      ? { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 1 } as const
      : { c: 'listForSale', companyId: c.id, shares: 1, pricePerShare: 1_00 } as const;
    expect(applyCommand(w, cmd)).toMatchObject({ ok: false, error: 'insiderPeriod' });
    answer(w, card, 0);
    expect(mayTrade(w, player, c)).toMatchObject({ ok: false, why: 'setbackSettled' });
    expect(applyCommand(w, cmd)).toMatchObject({ ok: false, error: 'insiderPeriod' });
  });

  it('a round at a price below what they think: no more than their part, for them and for a company of theirs', () => {
    const { w, c, player } = led();
    const [other, theirs] = [mkPerson(w), mkCompany(w)];
    issueShares(w, theirs.id, player, 10);
    issueShares(w, c.id, theirs.id, 1_000);
    const round = openRound(w, c.id, 100_000_00, 10);
    expect([player, theirs.id, other.id].map((id) => mostToSubscribe(w, round, id))).toEqual([null, null, null]);
    round.askedBelow = player;
    expect([player, theirs.id, other.id].map((id) => mostToSubscribe(w, round, id))).toEqual([50_000_00, 50_000_00, null]);
    // Through another company, or through any number of them, one of which holds the first.
    const [above, top] = [mkCompany(w), mkCompany(w)];
    issueShares(w, theirs.id, above.id, 10);
    issueShares(w, above.id, top.id, 10);
    issueShares(w, top.id, theirs.id, 10);
    delete theirs.shares[player];
    expect(mostToSubscribe(w, round, theirs.id)).toBeNull();
    issueShares(w, top.id, player, 10);
    expect(mostToSubscribe(w, round, theirs.id)).toBe(50_000_00);
  });

  describe.each([true, false])('once it is settled (listed: %s)', (listed) => {
    /** One led by the player with a card on its table, on that day. */
    const on = (iso: string) => {
      const all = led(listed ? { listed, price: 1_00 } : {}, [sure({ k: 'growth', monthly: 0.02, months: 3 })]);
      all.w.pack.params.setbacks.perYear = 0;
      all.w.day = dayFromIso(iso);
      all.w.player!.everHeld[all.c.id] = all.w.day;
      return { ...all, card: deal(all.w, all.c, 'certo') };
    };
    const boundTo = (w: World, player: Id, c: Company, iso: string) => {
      const again = deserialize(serialize(w));
      for (const world of [w, again]) {
        const company = world.companies[c.id]!;
        const today = world.day;
        world.day = dayFromIso(iso) - 1;
        expect(mayTrade(world, player, company).ok, 'the day before').toBe(false);
        world.day = dayFromIso(iso);
        expect(mayTrade(world, player, company), 'that day').toEqual({ ok: true });
        world.day = today;
      }
    };

    it('who has answered waits for the next accounts, also in the days in which they could trade', () => {
      const { w, c, player, card } = on('2031-04-05');
      answer(w, card, 0);
      expect(mayTrade(w, player, c)).toMatchObject({ ok: false, day: dayFromIso('2031-07-01'), dayIs: listed ? 'earliest' : 'exact' });
      boundTo(w, player, c, '2031-07-01');
    });

    it('of the day of the accounts themselves, for the next ones', () => {
      const { w, c, player, card } = on('2031-04-01');
      answer(w, card, 0);
      boundTo(w, player, c, '2031-07-01');
    });

    it('and so who has let the days go by', () => {
      const { w, c, player } = on('2031-04-02');
      advanceDays(w, 14);
      expect(lastSettled(w).by).toBe('silence');
      expect(mayTrade(w, player, c).ok).toBe(false);
      boundTo(w, player, c, '2031-07-01');
    });

    it('and who leaves, before the answer or after it, with another post there or none', () => {
      for (const answers of [true, false]) {
        for (const stays of [true, false]) {
          const { w, c, player, card } = on('2031-04-05');
          if (answers) answer(w, card, 0);
          appointCeo(w, c, mkPerson(w).id, 'resigned');
          if (stays) {
            vacate(w, c, 'finance', 'resigned');
            hireExec(w, c, 'finance', player, false);
          }
          advanceDay(w);
          expect(w.setbacks).toEqual({});
          expect(mayTrade(w, player, c).ok, `answers ${answers}, stays ${stays}`).toBe(false);
          boundTo(w, player, c, '2031-07-01');
        }
      }
    });

    it('and who leaves a small company of which they hold nothing, and would buy', () => {
      const { w, c, player } = on('2031-04-05');
      w.player!.everHeld = {};
      transferShares(w, c.id, player, mkPerson(w).id, 1_000);
      c.stage = 'seed';
      appointCeo(w, c, mkPerson(w).id, 'resigned');
      advanceDay(w);
      expect(mayTrade(w, player, c).ok).toBe(false);
      boundTo(w, player, c, '2031-07-01');
    });

    it('nobody else, nor by what a CEO of the game has settled before their eyes', () => {
      const { w, c, player } = on('2031-04-05');
      w.setbacks = {};
      appointCeo(w, c, mkPerson(w).id, 'dismissed');
      w.careers[player] = [];
      vacate(w, c, 'finance', 'resigned');
      hireExec(w, c, 'finance', player, false);
      deal(w, c, 'certo');
      advanceDay(w);
      expect(lastSettled(w).by).toBe('ceo');
      expect(mayTrade(w, player, c)).toEqual({ ok: true });
    });
  });

  it('no price moves, neither when it comes nor when it is settled', () => {
    const { w, c } = led({ listed: true, price: 1_00 });
    const [before, value] = [priced(c), trueValuation(w, c)];
    const card = deal(w, c, 'sciopero');
    answer(w, card, 1);
    expect(priced(c)).toEqual(before);
    expect(trueValuation(w, c)).toBe(value);
  });

  it('a save with numbers that no card could have left does not open', () => {
    const { w, c } = led();
    deal(w, c, 'sciopero');
    c.effects = [{ from: w.day, until: w.day + 90, growthM: 0.03 }, { from: w.day, until: addMonths(w.day, 12), costs: 1.1 }];
    expect(problemsInSave(w)).toEqual([]);
    const spoiled: [string, (w: World, c: Company) => void][] = [
      ['growthM', (_, x) => (x.effects![0]!.growthM = 1e300)], ['growthM', (_, x) => (x.effects![0]!.growthM = -0.04)],
      ['costs', (_, x) => (x.effects![1]!.costs = 1e300)], ['costs', (_, x) => (x.effects![1]!.costs = 0.5)],
      ['until', (_, x) => (x.effects![0]!.until = 1e15)], ['from', (_, x) => (x.effects![0]!.from = -1e15)],
      ['from', (_, x) => Object.assign(x.effects![0]!, { from: 1e15, until: 1e15 + 30 })],
      ['deadlineDay', (x) => (Object.values(x.setbacks)[0]!.deadlineDay = 1e15)],
      ['days', (x) => (x.pack.params.setbacks.days = 1e15)],
      ['costs', (x) => (x.pack.params.model.long.overtaken.answer.costs = [0, 1])],
    ];
    for (const [named, spoil] of spoiled) {
      const other = structuredClone(w);
      spoil(other, other.companies[c.id]!);
      expect(problemsInSave(other).join(), named).toContain(named);
    }
  });

  it('a save with a card that makes no sense is found out', () => {
    const problemsOf = (change: (w: World, c: Company, card: Setback) => void) => {
      const { w, c } = led();
      change(w, c, deal(w, c, 'sciopero'));
      return checkInvariants(w).filter((problem) => /setback|effect|effort/.test(problem)).join('\n');
    };
    expect(problemsOf(() => {})).toBe('');
    expect(problemsOf((w, c) => void deal(w, c, 'ordine'))).toContain('more than one');
    expect(problemsOf((_w, _c, card) => void (card.companyId = 9_999))).toContain('missing company');
    expect(problemsOf((_w, _c, card) => void (card.def = 'altro'))).toContain('altro');
    expect(problemsOf((w, _c, card) => void (card.deadlineDay = w.day))).toContain('deadline');
    expect(problemsOf((w, c) => void appointCeo(w, c, mkPerson(w).id, 'dismissed'))).toContain('not for the player');
    expect(problemsOf((w, c) => void (c.effects = [{ from: w.day, until: w.day, growthM: 0.01 }]))).toContain('effect');
    expect(problemsOf((w, c) => void (c.effects = [{ from: w.day, until: w.day + 9 }]))).toContain('effect');
  });
});

describe('what comes, and when', () => {
  /** The cards that come to the company in so many months: the player answers none, and nothing is felt. */
  function come(w: World, c: Company, months: number): { month: number; def: string }[] {
    const seen: { month: number; def: string }[] = [];
    for (let month = 0; month < months; month++) {
      w.day = addMonths(w.day, 1);
      const before = w.news.length;
      stepSetbacksMonth(w);
      for (const { data } of w.news.slice(before)) seen.push({ month, def: String(data.def) });
      w.setbacks = {};
      delete c.effects;
    }
    return seen;
  }
  const many = Array.from({ length: 24 }, (_, i): SetbackDef => ({ ...sure(), id: `c${i}`, area: i % 2 === 0 ? 'lead' : 'operations' }));

  it('about three times a year, by the weight of each, and never the same within two years', () => {
    const { w, c } = led({}, many.map((def, i) => ({ ...def, weight: i < 12 ? 1 : 2 })));
    const cards = come(w, c, 12 * 200);
    expect(cards.length / 200).toBeGreaterThan(2.6);
    expect(cards.length / 200).toBeLessThan(3.4);
    const last = new Map<string, number>();
    for (const { month, def } of cards) {
      if (last.has(def)) expect(month - last.get(def)!, def).toBeGreaterThanOrEqual(24);
      last.set(def, month);
    }
    const light = cards.filter(({ def }) => Number(def.slice(1)) < 12).length;
    expect(light / cards.length).toBeGreaterThan(0.27);
    expect(light / cards.length).toBeLessThan(0.42);
  });

  it('never the same within two years, also across a change at the head', () => {
    const { w, c, player } = led({}, many);
    const heads = [player, mkPerson(w).id];
    const months = new Map<string, number>();
    for (let half = 0; half < 60; half++) {
      const next = heads[half % 2]!;
      if (c.ceoId !== next) appointCeo(w, c, next, 'founded');
      for (const { month, def } of come(w, c, 6)) {
        const at = 6 * half + month;
        if (months.has(def)) expect(at - months.get(def)!, def).toBeGreaterThanOrEqual(24);
        months.set(def, at);
      }
    }
    expect(months.size).toBeGreaterThan(20);
  });

  it('not at all with nothing a year for the player, and as often as in the others where they do not work', () => {
    const { w, c } = led({}, many);
    w.pack.params.setbacks.perYear = 0;
    expect(come(w, c, 60)).toEqual([]);
    appointCeo(w, c, mkPerson(w).id, 'dismissed');
    expect(come(w, c, 60).length).toBeGreaterThan(5);
    Object.assign(w.pack.params.setbacks, { perYear: 3, worldPerYear: 0 });
    expect(come(w, c, 60)).toEqual([]);
  });

  it('for the player, one at a time, with its days to answer and an entry in the log', () => {
    const { w, c, player } = led({}, many);
    w.pack.params.setbacks.perYear = 12;
    for (let month = 0; month < 24 && Object.keys(w.setbacks).length === 0; month++) {
      w.day = addMonths(w.day, 1);
      stepSetbacksMonth(w);
    }
    const [card] = Object.values(w.setbacks);
    expect(card).toMatchObject({ companyId: c.id, openedDay: w.day, deadlineDay: w.day + 14 });
    expect(openCardOf(w, player, c)).toBe(card);
    expect(w.news.at(-1)).toMatchObject({ kind: 'setbackOpened', companyId: c.id, concernsPlayer: true, data: { def: card!.def } });
    stepSetbacksMonth(w);
    expect(Object.values(w.setbacks)).toEqual([card]);
  });

  it('takes no id of the world and draws nothing, for the player or for the others, until the player acts', () => {
    for (const leads of [true, false]) {
      const { w, c } = led({}, [STRIKE, ORDER, { ...STRIKE, id: 'altro' }]);
      w.pack.params.setbacks = { ...w.pack.params.setbacks, perYear: 12, worldPerYear: 12 };
      if (!leads) appointCeo(w, c, mkPerson(w).id, 'dismissed');
      const before = JSON.stringify([w.nextId, w.rng]);
      for (let month = 0; month < 60; month++) {
        w.day = addMonths(w.day, 1);
        stepSetbacksDay(w);
        stepSetbacksMonth(w);
      }
      expect(settled(w).length).toBeGreaterThan(2);
      expect(new Set(w.news.map(({ id }) => id)).size).toBe(w.news.length);
      expect(JSON.stringify([w.nextId, w.rng])).toBe(before);
    }
  });

  describe.each(['v8-f96b31a.vgsave', 'v8-presidente.vgsave'])('in a game begun before (%s)', (name) => {
    /** That game 800 days on with a player who does nothing, with these cards for them or with none. */
    function goesOn(defs: SetbackDef[], leads: boolean) {
      const w = deserialize(gunzipSync(readFileSync(new URL(`../fixtures/${name}`, import.meta.url))).toString('utf8'));
      // Not the offers of jobs, which have a test of their own.
      Object.assign(w.pack.params.jobs, { offersPerYear: 0, perFameStar: 0 });
      w.pack.setbacks = defs;
      Object.assign(w.pack.params.setbacks, { perYear: 12, silence: { growthM: 0, months: 6 } });
      if (leads) for (const id of w.companyIds.slice(0, 5)) appointCeo(w, w.companies[id]!, w.playerId!, 'dismissed');
      advanceDays(w, 800);
      const { companies, rounds, motions, persons, funds, rng, nextId, cash } = w;
      return { cards: settled(w).length, world: JSON.stringify({ companies, rounds, motions, persons, funds, rng, nextId, cash }) };
    }

    it('the companies where the player does not work go on the same', () => {
      expect(goesOn(CARDS, false)).toEqual(goesOn([], false));
    }, 60_000);

    it('and so do those the player leads, but for what a choice does, or making none', () => {
      const nothing = CARDS.map((def) => ({ ...def, options: def.options.map(({ base }) => ({ base, always: [], good: [], bad: [] })) }));
      const [some, none] = [goesOn(nothing, true), goesOn([], true)];
      expect(some.cards).toBeGreaterThan(2);
      expect(some.world).toBe(none.world);
    }, 60_000);
  });

  it('only what fits the company', () => {
    const { w, c, player } = led();
    const comes = (need: SetbackNeed, change: Partial<SetbackDef> = {}) => {
      w.pack.setbacks = [{ ...sure(), needs: [need], ...change }];
      w.pack.params.setbacks.perYear = 12;
      return come(w, c, 60).length > 0;
    };
    const accounts = (profit: number, cash: number) => c.history.forEach((point) => Object.assign(point, { revenue: 80_000_00 + profit, profit, cash }));
    expect(comes('exec', { stages: ['seed'] })).toBe(false);
    for (const need of ['exec', 'exec2', 'profit', 'private'] as const) expect(comes(need), need).toBe(true);
    for (const need of ['shortCash', 'boom', 'crisis', 'outsider'] as const) expect(comes(need), need).toBe(false);
    w.markets[c.sectorId]!.phase = 'boom';
    expect(comes('boom')).toBe(true);
    accounts(-100_000_00, 200_000_00);
    expect([comes('shortCash'), comes('richCash'), comes('profit')]).toEqual([true, false, false]);
    accounts(20_000_00, 80_000_00 * 11);
    expect(comes('richCash')).toBe(false);
    accounts(20_000_00, 80_000_00 * 13);
    expect([comes('shortCash'), comes('richCash')]).toEqual([false, true]);
    for (const area of ['finance', 'commercial', 'product'] as const) vacate(w, c, area, 'resigned');
    expect([comes('exec'), comes('exec2'), comes('exec', { area: 'finance' })]).toEqual([true, false, false]);
    Object.assign(c, { listed: true, price: 1_00 });
    expect(comes('private')).toBe(false);
    w.day += 1;
    issueShares(w, c.id, mkPerson(w).id, 10);
    expect(comes('outsider')).toBe(true);
    expect(player).toBe(c.ceoId);
  });

  it('of a listed company, by the accounts everybody has read', () => {
    const { w, c } = led({ listed: true, price: 1_00 });
    w.pack.setbacks = [{ ...sure(), needs: ['shortCash'] }];
    w.pack.params.setbacks.worldPerYear = 12;
    appointCeo(w, c, mkPerson(w).id, 'dismissed');
    const start = w.day;
    // Out of money since after the start of the quarter: nobody outside knows yet.
    const late = [1, 2].map((n) => ({ day: addMonths(start, n), revenue: 1, profit: -900_000_00, cash: 1_00, valuation: 0 }));
    const comesWithin = (months: number[]) => Array.from({ length: 40 }, (_, seed) => seed).some((seed) => {
      const world = structuredClone(w);
      world.seed = seed;
      world.companies[c.id]!.history.push(...late);
      return months.some((n) => {
        world.day = addMonths(start, n);
        stepSetbacksMonth(world);
        return settled(world).length > 0;
      });
    });
    expect(comesWithin([1, 2])).toBe(false);
    expect(comesWithin([3, 4, 5])).toBe(true);
  });

  it('of a listed company is told to all once, when it ends; to who holds shares or works there, also when it comes', () => {
    for (const [holds, works] of [[true, true], [false, true]] as const) {
      const { w, c, player } = led({ listed: true, price: 1_00 }, many);
      w.pack.params.setbacks.perYear = 12;
      const boss = mkPerson(w);
      if (!holds) {
        issueShares(w, c.id, boss.id, 1_000);
        delete c.shares[player];
      }
      expect(c.ceoId === player).toBe(works);
      while (Object.keys(w.setbacks).length === 0) {
        w.day = addMonths(w.day, 1);
        stepSetbacksMonth(w);
      }
      const [card] = Object.values(w.setbacks);
      const told = () => w.news.filter(({ kind }) => kind.startsWith('setback')).map(({ kind, concernsPlayer }) => [kind, concernsPlayer]);
      expect(told()).toEqual([['setbackOpened', true]]);
      answer(w, card!, 0);
      expect(told()).toEqual([['setbackOpened', true], ['setbackSettled', true]]);
    }
    // Of a company of others, that is all there is.
    const { w, c, player } = led({ listed: true, price: 1_00 }, many);
    const boss = mkPerson(w);
    issueShares(w, c.id, boss.id, 1_000);
    delete c.shares[player];
    appointCeo(w, c, boss.id, 'dismissed');
    w.news = [];
    come(w, c, 36);
    expect(new Set(w.news.map(({ kind }) => kind))).toEqual(new Set(['setbackSettled']));
  });

  it('the log keeps within its bound, whatever comes to the listed companies', () => {
    const { w, c, player } = led({ listed: true, price: 1_00 }, many);
    const boss = mkPerson(w);
    issueShares(w, c.id, boss.id, 1_000);
    delete c.shares[player];
    appointCeo(w, c, boss.id, 'dismissed');
    for (let i = 0; i < 5_000; i++) addNews(w, { kind: 'founded', companyId: c.id, personId: null, data: {} }, false, -1 - i);
    const others = () => w.news.length - w.playerNewsCount;
    expect(others()).toBe(5_000);
    come(w, c, 36);
    expect(others()).toBe(5_000);
    expect(settled(w).length).toBeGreaterThan(2);
  });

  it('of others is told who holds shares or works there, and everybody only if it is listed', () => {
    const told = (change: Partial<Company>, holds: boolean, works: boolean) => {
      const { w, c, player } = led(change, many);
      const boss = mkPerson(w);
      if (!holds) {
        issueShares(w, c.id, boss.id, 1_000);
        delete c.shares[player];
      }
      appointCeo(w, c, boss.id, 'dismissed');
      if (works) {
        vacate(w, c, 'finance', 'resigned');
        hireExec(w, c, 'finance', player, false);
      }
      come(w, c, 36);
      return new Set(settled(w).map(({ concernsPlayer }) => concernsPlayer));
    };
    const listed = { listed: true, price: 1_00 };
    expect(told({}, false, false)).toEqual(new Set());
    expect(told({}, true, false)).toEqual(new Set([true]));
    expect(told({}, false, true)).toEqual(new Set([true]));
    expect(told(listed, false, false)).toEqual(new Set([false]));
  });
});

describe('a world of companies led by themselves', () => {
  const raw = () => loadDataPack({ ...structuredClone(rawFittizioIt), setbacks: CARDS });
  const world = () => createWorld(raw(), { seed: 712, scale: 0.03 });
  let w: World;
  let felt = 0;
  const problems: string[] = [];
  beforeAll(() => {
    w = world();
    for (let month = 0; month < 60; month++) {
      advanceDays(w, addMonths(w.day, 1) - w.day);
      problems.push(...checkInvariants(w));
      felt = Math.max(felt, Object.values(w.companies).filter((c) => c.effects !== undefined).length);
    }
  }, 120_000);

  it('has them too, all settled the same day, and stays whole for five years', () => {
    expect(problems).toEqual([]);
    expect(felt).toBeGreaterThan(5);
    expect(w.setbacks).toEqual({});
    expect(settled(w).length).toBeGreaterThan(0);
    expect(settled(w).every(({ data }) => data.by === 'ceo')).toBe(true);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('goes the same whether it is saved in the middle or not', () => {
    const [a, b] = [world(), world()];
    advanceDays(a, 400);
    advanceDays(b, 170);
    const again = deserialize(serialize(b));
    advanceDays(again, 230);
    expect(serialize(again)).toBe(serialize(a));
  }, 60_000);

  it('is whole after every answer of a player who leads some of them, and comes and goes', () => {
    const play = () => {
      const game = createWorld(raw(), { seed: 713, scale: 0.03 });
      const player = addPlayer(game, { ...PLAYER, start: 'large' });
      game.pack.params.lifestyles = [0, 0, 0];
      game.pack.params.setbacks.perYear = 12;
      game.pack.setbacks = [...CARDS, ...CARDS.map((def) => ({ ...def, id: `${def.id}2` })), ...CARDS.map((def) => ({ ...def, id: `${def.id}3` }))];
      const done: Record<string, number> = {};
      const whole = (when: string) => expect(checkInvariants(game), `day ${game.day}, ${when}`).toEqual([]);
      for (let day = 0; day < 500; day++) {
        advanceDay(game);
        whole('in the morning');
        // In and out of the head of companies: cards are left open behind them.
        if (day % 20 === 0) {
          const c = game.companies[game.companyIds[(day * 7) % game.companyIds.length]!]!;
          const mine = game.companyIds.map((id) => game.companies[id]!).filter(({ ceoId }) => ceoId === player);
          if (mine.length > 5) appointCeo(game, mine[0]!, null, 'dismissed');
          if (c.ceoId !== player) appointCeo(game, c, player, 'founded');
          if (c.stage === 'mature' && c.challenge === undefined) {
            c.challenge = { sinceDay: game.day, fallsOn: game.day + 300, endsOn: game.day + 900, keep: 0.5, fallen: false, answer: 0 };
          }
          applyCommand(game, { c: 'setLifestyle', level: 0 });
          whole('after a change');
        }
        moves(game, (cmd) => {
          const { ok } = applyCommand(game, cmd);
          whole(`after ${JSON.stringify(cmd)}`);
          if (ok) done[cmd.c] = (done[cmd.c] ?? 0) + 1;
        }, (...key) => hash01(game.seed, game.day, ...key, 991));
      }
      return { game, done };
    };
    const { game, done } = play();
    expect(done.answerSetback).toBeGreaterThan(5);
    expect(done.answerChallenge).toBeGreaterThan(0);
    expect(new Set(settled(game).map(({ data }) => data.by))).toEqual(new Set(['player', 'silence', 'ceo']));
    expect(serialize(play().game)).toBe(serialize(game));
  }, 120_000);
});
