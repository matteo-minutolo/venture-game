// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { SectorPhase } from '../../src/engine/types';
import type { CompanyRow, SectorView } from '../../src/engine/viewTypes';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { Market } from '../../src/ui/screens/Market';
import { Sectors } from '../../src/ui/screens/Sectors';
import { useStore } from '../../src/ui/store';
import { companyView, fakeClient, giveSize, news } from './helpers';

const initial = useStore.getState();
beforeEach(() => giveSize(720));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const sector = (id: string, phase: SectorPhase, change: Partial<SectorView> = {}): SectorView => ({
  id, phase, sinceIso: '2025-03-01', index: Array.from({ length: 120 }, (_, i) => 100 + i), companies: 150, ...change,
});

async function sectors(rows: SectorView[]) {
  const { asked } = fakeClient();
  render(<Sectors />);
  await act(async () => asked[0]!.answer(rows));
}

test('the screen of the sectors says how each is going, since when, and how far it has come', async () => {
  await sectors([sector('fintech', 'boom'), sector('energia', 'crisis', { index: [100, 90] })]);
  const [, first, second] = screen.getAllByRole('row');
  expect(first!.textContent).toBe('Fintech' + 'Boom' + '1 mar 2025' + '+5,8%' + '150');
  expect(first!.querySelector('polyline')!.getAttribute('points')!.split(' ')).toHaveLength(120);
  expect(second!.textContent).toContain('Crisi');
  // Less than a year of index says nothing about the last year.
  expect(second!.textContent).not.toMatch(/%/);
  // Never when it will end.
  expect(screen.getByText(/Quando finiranno non lo sa nessuno/)).toBeTruthy();
});

test('a click on a sector shows its companies', async () => {
  await sectors([sector('fintech', 'boom')]);
  await act(async () => fireEvent.click(screen.getByRole('link', { name: 'Fintech' })));
  expect(useStore.getState().screen).toBe('market');
  expect(useStore.getState().market.filter).toEqual({ sectorIds: ['fintech'] });
});

test('a game begun before the cycles says so', async () => {
  await sectors([]);
  expect(screen.getByText(/prima che i settori avessero i loro cicli/)).toBeTruthy();
});

test('the list of companies marks the phase next to the sector, and filters by it', async () => {
  const { asked } = fakeClient();
  render(<Market />);
  const row = (id: number, sectorPhase: SectorPhase | null): CompanyRow => ({ ...companyView().row!, id, name: `Azienda ${id}`, sectorPhase });
  await act(async () => asked.at(-1)!.answer({ total: 2, rows: [row(1, 'crisis'), row(2, null)] }));
  expect(screen.getAllByTestId('phase').map((x) => x.getAttribute('title'))).toEqual(['Settore: crisi']);

  await act(async () => fireEvent.click(screen.getByRole('button', { name: /^Momento/, expanded: false })));
  await act(async () => fireEvent.click(screen.getByRole('checkbox', { name: 'Boom' })));
  expect(asked.at(-1)!.args[0]).toEqual({ sectorPhases: ['boom'] });
});

test('the page of a company says it in words, unless the game has no cycles', async () => {
  for (const [sectorPhase, words] of [['slowdown', 'Settore: rallentamento'], [null, null]] as const) {
    const { asked } = fakeClient();
    render(<CompanyPage id={20} />);
    await act(async () => asked[0]!.answer(companyView({ row: { ...companyView().row!, sectorPhase } })));
    expect(screen.queryByTestId('phase')?.textContent ?? null).toBe(words);
    cleanup();
  }
});

test('a new phase is news, told in a sentence', () => {
  const told = (phase: SectorPhase) => {
    const { container } = render(<NewsLine news={news('sectorPhase', { companyId: null, companyName: null, data: { sectorId: 'energia', phase } })} />);
    const text = within(container).getByText(/settore/).textContent;
    cleanup();
    return text;
  };
  expect(told('crisis')).toBe('Energia: il settore entra in crisi.');
  expect(told('boom')).toBe('Energia: il settore è in pieno boom.');
});
