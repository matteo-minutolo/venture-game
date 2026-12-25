/** What the rules of founding, the views and the screens have agreed on, whoever builds each of them. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rawFittizioIt, rawFittizioItFounder } from '../../src/datapacks/fittizio-it';
import { loadDataPack } from '../../src/engine/datapack';
import type { FounderParams } from '../../src/engine/datapack';
import * as founding from '../../src/engine/founding';
import { applyCommand } from '../../src/engine/player';
import { serialize } from '../../src/engine/save';
import type { FoundingCommand, SavedShape } from '../../src/engine/types';
import * as views from '../../src/engine/views/founding';
import { ELEMENTS_MAX } from '../../src/logos/v2/model';
import type { SavedLogo } from '../../src/logos/v2/save';
import { LOGO_ELEMENTS_MOST } from '../../src/engine/logoShape';
import { createSimHandler } from '../../src/worker/handler';
import { withFounding, withPlayer } from './helpers';

vi.mock('../../src/engine/founding', { spy: true });
vi.mock('../../src/engine/views/founding', { spy: true });
beforeEach(() => void vi.resetAllMocks());

const COMMANDS: FoundingCommand[] = [
  { c: 'foundCompany', sectorId: 'software', name: 'Prova', capital: 30_000_00, lead: { personId: 501, payM: 2_000_00, sharesPermille: 60 }, poolPermille: 100, logo: null },
  { c: 'closeCompany', companyId: 20 },
  { c: 'setLogo', companyId: 20, logo: null },
];

describe('the commands of a founder', () => {
  it.each(COMMANDS)('$c is answered by founding.ts, which says which company was born', (cmd) => {
    const w = withPlayer('medium');
    vi.mocked(founding.carryOutFounding).mockReturnValue({ ok: true, companyId: 77 });
    expect(applyCommand(w, cmd)).toEqual({ ok: true, companyId: 77 });
    expect(founding.carryOutFounding).toHaveBeenCalledExactlyOnceWith(w, w.playerId, cmd);
  });

  it.each(COMMANDS)('$c changes nothing in a game that has no numbers for it', (cmd) => {
    const w = withPlayer('medium');
    const before = serialize(w);
    expect(applyCommand(w, cmd).ok).toBe(false);
    expect(serialize(w)).toBe(before);
  });
});

it('the questions of who founds reach whoever answers them', () => {
  const sent: unknown[] = [];
  const handler = createSimHandler((message) => void sent.push(message));
  const w = withPlayer('medium');
  handler.handle({ t: 'load', world: w });
  vi.mocked(views.leadersView).mockReturnValue([]);
  vi.mocked(founding.nameProblem).mockReturnValue('nameTaken');
  const ask = (q: string, ...args: unknown[]) => {
    handler.handle({ t: 'query', rid: 1, q, args });
    return sent.at(-1);
  };
  expect(ask('founding')).toMatchObject({ ok: true, value: null });
  expect(views.foundingView).toHaveBeenCalledWith(handler.world, w.playerId);
  expect(ask('leaders', 'software')).toMatchObject({ ok: true, value: [] });
  expect(views.leadersView).toHaveBeenCalledWith(handler.world, w.playerId, 'software');
  expect(ask('nameProblem', 'Prova')).toMatchObject({ ok: true, value: 'nameTaken' });
  expect(founding.nameProblem).toHaveBeenCalledWith(handler.world, 'Prova');
});

describe('the numbers of who founds', () => {
  const packWith = (change: (founder: FounderParams) => void = () => {}) => {
    const founder = structuredClone(rawFittizioItFounder) as FounderParams;
    change(founder);
    return () => loadDataPack({ ...rawFittizioIt, params: { ...rawFittizioIt.params, founder } });
  };

  it('fit the pack, but no new game has them until saves can hold what founding writes', () => {
    expect(packWith()().params.founder).toEqual(rawFittizioItFounder);
    expect(loadDataPack(rawFittizioIt).params).not.toHaveProperty('founder');
    expect(founding.founderRules(withFounding(withPlayer('medium')))).toEqual(rawFittizioItFounder);
  });

  it('let a founder sell at once, and take one figure to make them wait', () => {
    expect(packWith()().params.founder!.lock.monthsMost).toBe(0);
    expect(packWith(({ lock }) => { lock.monthsMost = 36; })().params.founder!.lock.monthsMost).toBe(36);
  });

  it.each<[string, (founder: FounderParams) => void]>([
    ['a time that ends before it begins', ({ lock }) => { lock.monthsMost = -1; }],
    ['a stage that does not exist', ({ lock }) => { lock.stages = ['born' as 'idea']; }],
    ['a company given away whole', (founder) => { founder.poolMostPermille = 900; }],
    ['more lost than put in', (founder) => { founder.cost = 1.1; }],
    ['a better idea worth less', ({ idea }) => { idea.worth = [1, 2, 3, 2, 5]; }],
    ['pay from more to less', ({ leaders }) => { leaders.payM = [2, 1]; }],
  ])('are refused with %s', (_, change) => {
    expect(packWith(change)).toThrow('params.founder');
  });
});

it('a logo of the interface and one of a save are the same thing', () => {
  const kept: SavedShape = [2, 'linea', 100, 'ff0000', []] satisfies SavedLogo;
  const drawn: SavedLogo = kept;
  expect(drawn).toBe(kept);
  expect(LOGO_ELEMENTS_MOST).toBe(ELEMENTS_MAX);
});
