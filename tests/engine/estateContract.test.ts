/** What the rules of what people leave, the views and the screens have agreed on, whoever builds each of them; and what a passage does to every field there is. */
import { existsSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as arrivals from '../../src/engine/arrivals';
import { companiesOf, returnShares, transferShares } from '../../src/engine/captable';
import { packColumns, setExtra, unpackColumns } from '../../src/engine/columns';
import * as estate from '../../src/engine/estate';
import * as estateTax from '../../src/engine/estateTax';
import { ideaQuality } from '../../src/engine/founding';
import * as gifts from '../../src/engine/gifts';
import * as heirVotes from '../../src/engine/heirVotes';
import { livingCostM, livingCosts } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { isTold, relationOf, sharesFamily } from '../../src/engine/kin';
import { estimate } from '../../src/engine/knowledge';
import { balance } from '../../src/engine/ledger';
import { tellEstate } from '../../src/engine/legacy';
import { endCompany } from '../../src/engine/lifecycle';
import { rememberDeath, tidyMemory } from '../../src/engine/memory';
import { MAY_A_MINOR } from '../../src/engine/minors';
import * as pacts from '../../src/engine/pacts';
import { FATES, PASSAGE } from '../../src/engine/passage';
import type { Line } from '../../src/engine/passage';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import * as succession from '../../src/engine/succession';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import { ESTATE_NEWS, WORLD } from '../../src/engine/types';
import type { Command, EstateCommand, EstatePart, Id, World } from '../../src/engine/types';
import { headerView, newsView, passingView, storyView } from '../../src/engine/views';
import * as will from '../../src/engine/will';
import { estateNewsText } from '../../src/i18n/estateNews';
import { alertsOf } from '../../src/worker/alerts';
import { ESTATE_TOLD } from '../ui/samples/estate';
import { addFamily, addLegacy, addPassing, mkCompany, smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/arrivals', { spy: true });
vi.mock('../../src/engine/estate', { spy: true });
vi.mock('../../src/engine/estateTax', { spy: true });
vi.mock('../../src/engine/gifts', { spy: true });
vi.mock('../../src/engine/heirVotes', { spy: true });
vi.mock('../../src/engine/pacts', { spy: true });
vi.mock('../../src/engine/succession', { spy: true });
vi.mock('../../src/engine/will', { spy: true });
beforeEach(() => void vi.resetAllMocks());

const world = (seed = 790) => withPlayer('large', { world: smallWorld(seed, 0.03) });
const scene = () => {
  const w = world();
  return { w, me: w.playerId!, ...addLegacy(w) };
};

describe('the table of a passage', () => {
  /** Every record that a save is made of, with its fields, as types.ts has them today: found by going from `World` to whatever it names. */
  const records = (() => {
    const text = readFileSync(new URL('../../src/engine/types.ts', import.meta.url), 'utf8');
    const file = ts.createSourceFile('types.ts', text, ts.ScriptTarget.Latest, true);
    const all = new Map<string, ts.InterfaceDeclaration | ts.TypeAliasDeclaration>();
    file.forEachChild((node) => {
      if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) all.set(node.name.text, node);
    });
    const fields = (one: ts.InterfaceDeclaration): string[] => [
      ...one.members.map((member) => (member.name as ts.Identifier).text),
      ...(one.heritageClauses ?? []).flatMap(({ types }) => types.flatMap(({ expression }) => fields(all.get((expression as ts.Identifier).text) as ts.InterfaceDeclaration))),
    ];
    const found = new Map<string, string[]>(), seen = new Set<string>();
    const visit = (name: string): void => {
      const one = all.get(name);
      if (one === undefined || seen.has(name)) return;
      seen.add(name);
      if (ts.isInterfaceDeclaration(one)) found.set(name, fields(one));
      const walk = (node: ts.Node): void => {
        if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName)) visit(node.typeName.text);
        node.forEachChild(walk);
      };
      one.forEachChild(walk);
    };
    visit('World');
    return found;
  })();
  const table: Record<string, Record<string, Line>> = PASSAGE;
  const lines = Object.entries(table).flatMap(([name, fields]) => Object.entries(fields).map(([field, line]) => ({ where: `${name}.${field}`, ...line })));

  it('has a line for every field of everything a save is made of, and for nothing else: whoever adds one decides what a death does to it', () => {
    expect(records.size).toBeGreaterThan(60);
    expect([...records.keys()].sort()).toEqual(Object.keys(table).sort());
    for (const [name, fields] of records) expect(Object.keys(table[name]!).sort(), name).toEqual([...fields].sort());
  });

  it('says of each what becomes of it, and who sees to it, who is there', async () => {
    for (const { where, fate, how, by } of lines) {
      expect(FATES, where).toContain(fate);
      expect(how.length, where).toBeGreaterThan(3);
      if (by === undefined) continue;
      const [module, name, ...more] = by.split('.');
      expect(more, where).toEqual([]);
      expect(existsSync(new URL(`../../src/engine/${module}.ts`, import.meta.url)), `${where}: ${by}`).toBe(true);
      const all = await import(`../../src/engine/${module!}.ts`) as Record<string, unknown>;
      expect(typeof all[name!], `${where}: ${by}`).toBe('function');
    }
  }, 60_000);

  it('leaves nothing that ends or is divided to nobody', () => {
    // What is only ever a part of what somebody closes, or of the dead themself, says so.
    expect(lines.filter(({ fate, by }) => (fate === 'ends' || fate === 'divided') && by === undefined).map(({ where }) => where)).toEqual([]);
  });
});

describe('the commands', () => {
  const asked: [EstateCommand, unknown][] = [
    [{ c: 'writeWill', will: null }, will.carryOutWill], [{ c: 'give', to: 1, companyId: null, amount: 1, tax: 0 }, gifts.carryOutGift],
    [{ c: 'payTaxDue', fromId: 1 }, estateTax.carryOutTax],
    [{ c: 'offerPact', companyId: 1, memberIds: [] }, pacts.carryOutPact], [{ c: 'leavePact', pactId: 1 }, pacts.carryOutPact],
    [{ c: 'retire', heirId: 1, tax: 0 }, succession.carryOutPassage], [{ c: 'chooseHeir', personId: 1 }, succession.carryOutPassage], [{ c: 'recogniseHeirs', names: [] }, arrivals.carryOutArrival],
  ];
  it('are each answered by one module', () => {
    const { w, me } = scene();
    for (const [cmd, answer] of asked) {
      vi.mocked(answer as () => unknown).mockReturnValueOnce({ ok: false, error: 'notAnHeir' });
      expect(applyCommand(w, cmd), cmd.c).toEqual({ ok: false, error: 'notAnHeir' });
      expect(answer, cmd.c).toHaveBeenLastCalledWith(w, me, cmd);
    }
  });

  it('while somebody has died and it is not said who goes on, that alone may be asked', () => {
    const w = world();
    const { son } = addPassing(w);
    for (const cmd of [{ c: 'setLifestyle', level: 0 }, { c: 'writeWill', will: null }, { c: 'castVote', motionId: 1, vote: 'yes', via: 2_000_000_000 }] as Command[]) expect(applyCommand(w, cmd), cmd.c).toEqual({ ok: false, error: 'mustChoose' });
    applyCommand(w, { c: 'chooseHeir', personId: son });
    expect(succession.carryOutPassage).toHaveBeenCalledExactlyOnceWith(w, w.dynasty!.founderId, { c: 'chooseHeir', personId: son });
  });

  it('what a minor may not ask is refused in one place, whatever they own', () => {
    const w = world();
    const young = structuredClone(w);
    young.persons[young.playerId!]!.birthDay = young.day - 12 * 366;
    const bare = (c: string) => ({ c, companyId: young.companyIds[0], area: 'finance', personId: 5, capital: 1, shares: [], will: null, heirId: 1, memberIds: [], how: 'time', post: { companyId: 1, kind: 'ceo', area: null } }) as unknown as Command;
    for (const [c, may] of Object.entries(MAY_A_MINOR)) {
      if (!may) expect(applyCommand(young, bare(c)), c).toEqual({ ok: false, error: 'notOfAge' });
    }
    expect(Object.values(MAY_A_MINOR).filter((may) => !may).length).toBeGreaterThan(25);
    const listed = young.companyIds.find((id) => young.companies[id]!.listed)!;
    expect(applyCommand(young, { c: 'tradeListed', companyId: listed, side: 'buy', shares: 1 })).toEqual({ ok: true });
    expect(applyCommand(w, bare('foundCompany'))).not.toEqual({ ok: false, error: 'notOfAge' });
  });
});

describe('the hooks', () => {
  it('each month, once: the taxes due, the gifts, the pacts, the years that are certain; and nobody who is played has died', () => {
    const w = world(791);
    const every = [estateTax.stepTaxDueMonth, gifts.stepGiftsMonth, pacts.stepPactsMonth, arrivals.stepArrivalsMonth];
    vi.clearAllMocks();
    advanceDays(w, 366);
    expect(every.map((step) => vi.mocked(step).mock.calls.length)).toEqual([12, 12, 12, 12]);
    expect(succession.openPassing).not.toHaveBeenCalled();
    expect(succession.goOnAsFirst).not.toHaveBeenCalled();
  }, 60_000);

  it('what somebody leaves goes by the rules of estates where there are any, once their loans are paid and what they promised is back', () => {
    const { w, son } = scene();
    const parts: EstatePart[] = [{ personId: w.playerId!, cash: 0, shares: [], value: 0, tax: 0 }];
    w.persons[son]!.deathDay = w.day;
    const said = [{ companyId: 1, holders: [son], votes: [{ motionId: 1, vote: 'yes' as const }] }];
    vi.clearAllMocks();
    vi.mocked(estateTax.estateRules).mockReturnValueOnce(w.pack.params.estate);
    vi.mocked(estate.divide).mockReturnValueOnce(parts);
    vi.mocked(estate.settleEstate).mockReturnValueOnce(parts);
    vi.mocked(heirVotes.saidByDead).mockReturnValueOnce(said);
    expect(buryDead(w, son)).toBe(parts);
    expect(estate.settleEstate).toHaveBeenCalledExactlyOnceWith(w, son, parts);
    // What they had said is asked before their seats and shares go, and said again once the boards follow.
    expect(heirVotes.sayAgain).toHaveBeenCalledExactlyOnceWith(w, son, said, parts);
    expect(vi.mocked(heirVotes.saidByDead).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(estate.settleEstate).mock.invocationCallOrder[0]!);
    expect(pacts.leavePactsOf).toHaveBeenCalledWith(w, son, 'died');
  });

  it('elsewhere it goes as it always has, and says nothing', () => {
    const { w, son } = scene();
    w.taxDue = [];
    const nearest = w.persons[w.playerId!]!.kin!.children;
    const before = balance(w, son);
    w.persons[son]!.deathDay = w.day;
    vi.mocked(estateTax.estateRules).mockReturnValue(null);
    expect(buryDead(w, son)).toEqual([]);
    expect(estate.settleEstate).not.toHaveBeenCalled();
    expect([before, balance(w, son), companiesOf(w, son), nearest.length]).toEqual([before, 0, [], 2]);
  });

  it('of who is played the day goes on to its end, then their affairs are closed, what they had is divided, and it is asked who goes on', () => {
    const { w, me } = scene();
    vi.mocked(succession.openPassing).mockImplementationOnce(() => {});
    advanceDay(w);
    vi.mocked(heirVotes.saidByDead).mockClear();
    expect(succession.openPassing).not.toHaveBeenCalled();
    w.persons[me]!.deathDay = w.day + 1;
    // Nobody can go on yet: what is seen is the order alone.
    vi.mocked(succession.isHeadDead).mockReturnValueOnce(true);
    try {
      advanceDay(w);
    } catch { /* with nobody played the end of the day has no player to put in order */ }
    expect(succession.closeAffairs).toHaveBeenCalledExactlyOnceWith(w, me);
    const parts = vi.mocked(estate.settleEstate).mock.results.at(-1)!.value as EstatePart[];
    expect(parts.length).toBeGreaterThan(1);
    expect(succession.openPassing).toHaveBeenCalledExactlyOnceWith(w, me, parts);
    expect(vi.mocked(succession.closeAffairs).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(heirVotes.saidByDead).mock.invocationCallOrder[0]!);
    expect(w.past[me]).toMatchObject({ why: expect.arrayContaining(['player']) as unknown });
  });

  it('if nobody has said by the next day, they go on as the first', () => {
    const w = world();
    addPassing(w);
    vi.mocked(succession.goOnAsFirst).mockImplementationOnce(() => {
      throw new Error('asked');
    });
    const { day } = w;
    expect(() => advanceDay(w)).toThrow('asked');
    expect(w.day).toBe(day);
  });

  it('what the house costs is a part of what living costs', () => {
    const { w } = scene();
    const before = livingCostM(w);
    vi.mocked(succession.houseCostM).mockReturnValue(700_00);
    expect(livingCosts(w).house).toBe(700_00);
    expect(livingCostM(w)).toBe(before + 700_00);
  });
});

describe('what shares had cost whoever gave them', () => {
  it('goes with them, in proportion, whatever takes them away', () => {
    const { w, son, companyId } = scene();
    transferShares(w, companyId, son, WORLD + 1, 50);
    expect(w.persons[son]!.basis).toEqual({ [companyId]: 1_125_00 });
    returnShares(w, companyId, son, 50);
    expect(w.persons[son]!.basis).toEqual({ [companyId]: 750_00 });
    w.pacts = {};
    const gone = structuredClone(w);
    transferShares(w, companyId, son, WORLD + 1, 100);
    expect(w.persons[son]).not.toHaveProperty('basis');
    endCompany(gone, companyId, 'bankrupt');
    expect(gone.persons[son]).not.toHaveProperty('basis');
  });

  it('a company that is no more ends its pacts; a will goes on naming it', () => {
    const { w, me, companyId } = scene();
    endCompany(w, companyId, 'liquidated');
    expect(w.pacts).toEqual({});
    expect(w.wills[me]!.shares[companyId]).toHaveLength(2);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('what is of the dynasty, and not of who is played', () => {
  it('the luck of an idea, and the eyes that judge a company', () => {
    const { w, son } = scene();
    const c = mkCompany(w, { stage: 'growth', revenueM: 100_000_00 });
    const sectorId = w.pack.sectors[0]!.id;
    const before = [estimate(w, w.playerId!, c, 'valuation'), ideaQuality(w, w.playerId!, sectorId)];
    // Somebody else is played: with the abilities, the days at work and the studies of the first.
    const next = structuredClone(w);
    next.playerId = son;
    for (const key of ['abilities', 'schooling', 'traits'] as const) setExtra(next.persons[son]!, key, structuredClone(w.persons[w.playerId!]![key]));
    next.careers = {};
    w.careers = {};
    expect([estimate(next, son, next.companies[c.id]!, 'valuation'), ideaQuality(next, son, sectorId)]).toEqual(before);
    // It is that of who began it: with another it would be otherwise.
    next.dynasty!.founderId = 424_242;
    expect(estimate(next, son, next.companies[c.id]!, 'valuation')).not.toEqual(before[0]);
    expect(ideaQuality(next, son, sectorId)).not.toBe(before[1]);
  });

  it('who takes a draw of the world on 1 January does not change with who is played', () => {
    const { w, me, spouse } = scene();
    const [parent] = w.persons[me]!.kin!.parents;
    expect([sharesFamily(w, parent!), sharesFamily(w, spouse)]).toEqual([true, false]);
    w.playerId = spouse;
    expect([sharesFamily(w, parent!), sharesFamily(w, spouse)]).toEqual([true, true]);
  });

  it('who has been played is remembered for it whenever they die, with what they were like and came from', () => {
    const { w, me, son } = scene();
    const { origin } = w.persons[me]!;
    w.dynasty!.heads = [{ personId: me, from: w.startDay, to: w.day, why: 'founded' }, { personId: son, from: w.day, to: null, why: 'retired' }];
    w.persons[me]!.traits = ['prudente'];
    for (const [id, why] of [[me, ['player']], [w.companies[w.companyIds[0]!]!.ceoId, ['leader']]] as const) {
      w.persons[id]!.deathDay = w.day;
      rememberDeath(w, id, null, [...why]);
    }
    expect(w.past[me]).toMatchObject({ traits: ['prudente'], origin });
    expect(Object.keys(w.past).filter((id) => w.past[Number(id)]!.traits !== undefined)).toEqual([String(me)]);
    const again = JSON.parse(JSON.stringify(packColumns(w))) as Record<string, unknown>;
    unpackColumns(again);
    expect((again.past as World['past'])[me]).toEqual(w.past[me]);
  });
});

it('who is found to come from somebody very old is a descendant of theirs, and their own children too, once they are dead as well', () => {
  const { w, me, son, daughter } = scene();
  for (const id of [son, daughter]) setExtra(w.persons[id]!, 'kin', { parents: [], partners: [], children: [], from: me });
  setExtra(w.persons[me]!, 'kin', { ...w.persons[me]!.kin!, children: [] });
  expect([relationOf(w, me, son), relationOf(w, son, me), isTold(w, son)]).toEqual(['descendant', 'ancestor', true]);
  const again = deserialize(serialize(Object.assign(w, { pacts: {}, wills: {} })));
  expect(again.persons[son]!.kin!.from).toBe(me);
  w.persons[son]!.deathDay = w.day;
  rememberDeath(w, son, null, ['kin']);
  delete w.persons[son];
  expect(w.past[son]!.fromId).toBe(me);
  expect(relationOf(w, me, son)).toBe('descendant');
});

describe('what is open', () => {
  it('holds together, is the same once saved, and keeps whom it names from being forgotten', () => {
    const { w, son } = scene();
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    const stranger = Number(Object.keys(w.persons).find((id) => w.roles[Number(id)] === undefined && w.holdings[Number(id)] === undefined && !isTold(w, Number(id)) && w.investorProfiles[Number(id)] === undefined && !w.talent.includes(Number(id)))
      ?? w.talent[0]);
    w.taxDue.push({ personId: son, fromId: stranger, left: 1, parts: 1, nextDay: w.day + 200 });
    w.persons[stranger]!.deathDay = w.day;
    buryDead(w, stranger);
    tidyMemory(w);
    expect(w.past[stranger]).toBeDefined();
  });

  it('who dies or sells is out of a pact: with three it goes on, led by who has most of the others; with one it ends', () => {
    const { w, me, son, spouse, daughter, companyId, pact } = scene();
    for (const [id, shares] of [[spouse, 40], [daughter, 60]] as const) transferShares(w, companyId, me, id, shares);
    w.pacts[pact]!.memberIds = [me, son, spouse, daughter].sort((a, b) => a - b);
    transferShares(w, companyId, me, w.companyIds.length + 5_000_000, w.companies[companyId]!.shares[me]!);
    pacts.tidyPacts(w);
    expect(w.pacts[pact]).toMatchObject({ leadId: son, memberIds: [son, spouse, daughter].sort((a, b) => a - b) });
    pacts.leavePactsOf(w, son, 'died');
    // One of age before the daughter, who is not, and has more.
    expect(w.pacts[pact]).toMatchObject({ leadId: spouse, memberIds: [spouse, daughter].sort((a, b) => a - b) });
    pacts.leavePactsOf(w, spouse, 'chose');
    expect(w.pacts).toEqual({});
  });

  it('is no more once the game is over', () => {
    const { w } = scene();
    w.player!.gameOver = true;
    advanceDay(w);
    expect([w.wills, w.gifts, w.taxDue, w.pacts, w.passing]).toEqual([{}, [], [], {}, null]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('the day somebody dies the world is whole, can be saved, and stops for the choice', () => {
    const w = world();
    const { son, daughter } = addPassing(w);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    expect(headerView(w, w.playerId!)).toMatchObject({ choosing: true, gameOver: false });
    expect(alertsOf(w)).toMatchObject({ stops: true, notices: expect.arrayContaining([{ kind: 'passing' }]) as unknown });
    expect(passingView(w, w.playerId!)).toMatchObject({ choices: [{ person: { id: son }, relation: 'child', isMinor: false }, { person: { id: daughter }, relation: 'child', isMinor: true }] });
    expect([passingView(w, son), passingView(world(), w.playerId!)]).toEqual([null, null]);
    expect(storyView(w, w.playerId!)).toMatchObject({ endedIso: null, chapters: [{ person: { id: w.playerId }, why: 'founded', toIso: null }] });
  });
});

describe('what is told', () => {
  it('has words for each thing there is, with what the engine says of it, and is told to nobody but the player', () => {
    expect(ESTATE_TOLD.map(({ kind }) => kind).sort()).toEqual([...ESTATE_NEWS].sort());
    const w = world();
    const { nextId } = w, me = w.playerId!, [companyId] = w.companyIds as [Id];
    for (const { kind, about, data, companyName } of ESTATE_TOLD) {
      const said = estateNewsText({ kind: kind as (typeof ESTATE_NEWS)[number], about, companyName, data: data as Record<string, string | number> });
      expect(said, kind).toMatch(/^[^{}|]+\.$/);
      tellEstate(w, kind as 'willWritten', { personId: me, companyId: companyName === null ? null : companyId }, data as { how: 'first' });
      const [row] = newsView(w, me, 0, 1, true, [kind]).rows;
      expect(row!.data, kind).toEqual(data);
      expect(newsView(w, w.companies[companyId]!.ceoId, 0, 50, false, [kind]).rows, kind).toEqual([]);
    }
    expect(w.nextId).toBe(nextId);
  });
});

it('a family without any of it pays nothing, and nothing changes by asking for what there is not, or what nobody answers yet', () => {
  const w = world();
  addFamily(w);
  const before = JSON.stringify({ ...w, attention: null });
  for (const [cmd, error] of [
    [{ c: 'offerPact', companyId: 1, memberIds: [] }, 'notFound'], [{ c: 'leavePact', pactId: 1 }, 'notAllowed'], [{ c: 'retire', heirId: 1, tax: 0 }, 'notOldEnough'], [{ c: 'chooseHeir', personId: 1 }, 'notAllowed'],
  ] as [Command, string][]) expect(applyCommand(w, cmd), cmd.c).toEqual({ ok: false, error });
  expect(applyCommand(w, { c: 'give', to: 1, companyId: null, amount: 1, tax: 0 })).toEqual({ ok: false, error: 'notAnHeir' });
  expect(applyCommand(w, { c: 'payTaxDue', fromId: 1 })).toEqual({ ok: false, error: 'notFound' });
  expect(applyCommand(w, { c: 'recogniseHeirs', names: [] })).toEqual({ ok: false, error: 'nobodyToFind' });
  expect(JSON.stringify({ ...w, attention: null })).toBe(before);
});
