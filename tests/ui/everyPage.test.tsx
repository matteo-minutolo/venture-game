// @vitest-environment jsdom
/** The page of every company, holding and person of ready-made worlds opens, with the answers of the real simulation: one that breaks used to take the whole game with it. */
import type { ReactNode } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Id, World } from '../../src/engine/types';
import { WORLDS } from '../../e2e/worlds';
import { companiesOf, holdersOf } from '../../src/engine/captable';
import { PageGuard } from '../../src/ui/components/PageGuard';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { Group } from '../../src/ui/screens/Group';
import { PersonPage } from '../../src/ui/screens/PersonPage';
import { useStore } from '../../src/ui/store';
import type { SimClient } from '../../src/worker/client';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker } from '../../src/worker/protocol';
import { addGroups, smallWorld, withPlayer } from '../engine/helpers';
import { HEADER } from './helpers';

vi.setConfig({ testTimeout: 600_000 });

beforeEach(() => {
  vi.stubGlobal('Worker', class { postMessage() {} addEventListener() {} terminate() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useStore.setState(useStore.getInitialState(), true);
});

/** A client that asks the real simulation, which answers at once; what it answers with an error is kept. */
function realClient(w: World): { errors: string[] } {
  let reply: FromWorker | null = null;
  const errors: string[] = [], { handle } = createSimHandler((m) => { if (m.t === 'reply') reply = m; });
  handle({ t: 'load', world: w });
  const query = (q: string, ...args: unknown[]) => {
    handle({ t: 'query', rid: 1, q, args });
    const { ok, value, error } = reply as unknown as { ok: boolean; value: unknown; error: string };
    if (ok) return Promise.resolve(value);
    errors.push(`${q} ${JSON.stringify(args)}: ${error}`);
    return Promise.reject(new Error(error));
  };
  useStore.setState({ client: { query, onTick: () => () => undefined, setSpeed() {}, close() {}, command: () => Promise.resolve({ ok: true }) } as unknown as SimClient, header: HEADER });
  return { errors };
}

/** Opens the pages one after the other; says which of them break, or stay without a title. */
async function broken(ids: Id[], page: (id: Id) => ReactNode): Promise<string[]> {
  const told: string[] = [];
  for (const id of ids) {
    const { container } = render(<PageGuard>{page(id)}</PageGuard>);
    // What a page asks once it knows the first answers too.
    for (let i = 0; i < 2; i++) await act(async () => { for (let n = 0; n < 6; n++) await Promise.resolve(); });
    const guard = screen.queryByTestId('broken-page');
    if (guard !== null) told.push(`${id}: ${guard.textContent}`);
    else if ((container.querySelector('h1')?.textContent ?? '') === '') told.push(`${id}: no title in «${container.textContent}»`);
    cleanup();
  }
  return told;
}

/** Every holding of a world, and those companies and people. */
async function opensAll(w: World, companies: Id[], people: Id[]): Promise<void> {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const { errors } = realClient(w);
  expect(await broken([...w.holdingIds, ...companies], (id) => <CompanyPage id={id} />)).toEqual([]);
  expect(await broken(w.holdingIds, (id) => <Group at={id} />)).toEqual([]);
  expect(await broken(people, (id) => <PersonPage id={id} />)).toEqual([]);
  expect(errors).toEqual([]);
}

describe('every page opens', () => {
  test('of a small world with groups of every shape: all its companies, holdings and people', async () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.1) });
    addGroups(w);
    expect(w.holdingIds.length).toBeGreaterThan(10);
    await opensAll(w, w.companyIds, Object.keys(w.persons).map(Number));
  });

  // Thousands of companies and people live there: every holding, everybody and everything of its groups, and the first of the others.
  test.each(['group', 'groupLarge', 'groupBlocked'])('of the ready-made world «%s»: all that is of its groups', async (name) => {
    const w = WORLDS[name]!(), inGroup = new Set(w.holdingIds.flatMap((id) => companiesOf(w, id)));
    const near = [...w.holdingIds, ...inGroup].flatMap((id) => [w.companies[id]!.ceoId, ...holdersOf(w, id).map(({ holderId }) => holderId)]);
    const first = (ids: Id[]) => ids.slice(0, 30), only = (ids: Id[], of: Record<Id, unknown>) => [...new Set(ids)].filter((id) => of[id] !== undefined);
    await opensAll(w, only([...inGroup, ...first(w.companyIds)], w.companies).filter((id) => !w.holdingIds.includes(id)), only([...near, ...first(Object.keys(w.persons).map(Number))], w.persons));
  });
});

test('a page that breaks leaves the menu, and another one opens', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const Broken = () => { if (useStore((s) => s.screen) === 'market') throw new Error('a name was missing'); return <h1>Un’altra pagina</h1>; };
  useStore.setState({ screen: 'market', params: {} });
  render(<><nav>menu</nav><PageGuard><Broken /></PageGuard></>);
  expect(screen.getByRole('alert').textContent).toContain('Questa pagina non si apre: torna indietro');
  expect(screen.getByText('menu')).toBeTruthy();
  await act(async () => screen.getByRole('button', { name: 'Vai alla Panoramica' }).click());
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('heading').textContent).toBe('Un’altra pagina');
});
