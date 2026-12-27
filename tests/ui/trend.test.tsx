// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Trend } from '../../src/engine/types';
import type { CompanyRow } from '../../src/engine/viewTypes';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { Market } from '../../src/ui/screens/Market';
import { NewsScreen } from '../../src/ui/screens/NewsScreen';
import { useStore } from '../../src/ui/store';
import { companyView, fakeClient, giveSize, news } from './helpers';

const initial = useStore.getState();
beforeEach(() => giveSize(360));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const LABELS: Record<Trend, string> = {
  boom: 'In forte crescita', growing: 'In crescita', flat: 'Stabile', shrinking: 'In calo',
};

async function page(change: Parameters<typeof companyView>[0]) {
  const { asked } = fakeClient();
  render(<CompanyPage id={20} />);
  const view = companyView(change);
  await act(async () => asked[0]!.answer({ ...view, growthTrend: view.row?.growthTrend ?? null }));
  return screen.queryByTestId('trend');
}

test('the page of a company says how its revenue is going, next to the stars', async () => {
  for (const [trend, label] of Object.entries(LABELS) as [Trend, string][]) {
    const row = { ...companyView().row!, growthTrend: trend };
    const chip = await page({ row, qualityStars: { low: 2, high: 4 } });
    expect(chip!.textContent, trend).toBe(label);
    // In the same panel as the stars, under its own label.
    const panel = chip!.closest('section')!;
    expect(within(panel).getByText('Andamento del fatturato')).toBeTruthy();
    expect(within(panel).getByText('Qualità')).toBeTruthy();
    cleanup();
  }
});

test('seen from outside it is called an impression that may be wrong; from the accounts it is not', async () => {
  const row = { ...companyView().row!, growthTrend: 'boom' as const };
  const outside = await page({ row, access: 'outsider' });
  expect(outside!.getAttribute('title')).toMatch(/impressione da fuori.*può essere sbagliata/);
  cleanup();
  for (const access of ['holder', 'listed'] as const) {
    const chip = await page({ row, access });
    expect(chip!.getAttribute('title'), access).not.toMatch(/impressione/);
    expect(chip!.getAttribute('title'), access).toMatch(/conti/);
    cleanup();
  }
});

test('nothing is said of a company too young to tell, or that has ended', async () => {
  expect(await page({})).toBeNull();
  cleanup();
  const { asked } = fakeClient();
  render(<CompanyPage id={20} />);
  await act(async () => asked[0]!.answer(companyView({
    status: 'ended', row: null,
    tombstone: { id: 20, name: 'Alfa', sectorId: 'software', fate: 'bankrupt', foundedDay: 0, endedDay: 400 },
  })));
  expect(screen.queryByTestId('trend')).toBeNull();
});

const rowOf = (id: number, growthTrend: Trend | null, change: Partial<CompanyRow> = {}): CompanyRow => ({
  ...companyView().row!, id, name: `Azienda ${id}`, growthTrend, ...change,
});

async function market(rows: CompanyRow[]) {
  const fake = fakeClient();
  render(<Market />);
  await act(async () => fake.asked.at(-1)!.answer({ total: rows.length, rows }));
  return fake;
}

test('the list of companies has a column for it, which sorts and filters', async () => {
  const { asked } = await market([rowOf(1, 'boom'), rowOf(2, 'shrinking', { myStake: 0.2 }), rowOf(3, null)]);
  const cells = screen.getAllByTestId('trend');
  expect(cells.map((c) => c.textContent)).toEqual(['In forte crescita', 'In calo']);
  expect(cells[0]!.getAttribute('title')).toMatch(/impressione/);
  expect(cells[1]!.getAttribute('title')).not.toMatch(/impressione/);

  const head = screen.getByRole('columnheader', { name: /Andamento/ });
  await act(async () => fireEvent.click(within(head).getByRole('button')));
  expect(asked.at(-1)!.args.slice(0, 2)).toEqual([{}, { by: 'trend', dir: 'desc' }]);

  await act(async () => fireEvent.click(screen.getByRole('button', { name: /Andamento/, expanded: false })));
  await act(async () => fireEvent.click(screen.getByRole('checkbox', { name: 'In forte crescita' })));
  await act(async () => fireEvent.click(screen.getByRole('checkbox', { name: 'In crescita' })));
  expect(asked.at(-1)!.args[0]).toEqual({ trends: ['boom', 'growing'] });
  expect(screen.getByRole('button', { name: 'Azzera filtri' })).toBeTruthy();
});

test('a company that doubles its revenue is news, with a group of its own and no amounts', async () => {
  const { container } = render(<NewsLine news={news('doubled', { data: { name: 'Alfa' } })} />);
  expect(container.textContent).toBe('Alfa raddoppia il fatturato in un anno.');
  cleanup();

  const fake = fakeClient();
  render(<NewsScreen />);
  const last = () => fake.asked.filter(({ q }) => q === 'news').at(-1)!;
  await act(async () => last().answer({ total: 1, rows: [news('doubled')] }));
  expect(screen.getByText('Crescita', { selector: '.news-tag, .tag, span' })).toBeTruthy();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Crescita' })));
  expect(last().args).toEqual([expect.any(Number), expect.any(Number), false, ['doubled']]);
});

test('under the stars it says that a good name is paid for, while it is, and how to see them better', async () => {
  const paid = /Nel prezzo contano le stelle che vedono tutti.*Il mercato cambia idea piano/;
  const better = /Con almeno l’1% dell’azienda vedi le stelle un po’ meglio.*Se scendi sotto, si ricomincia.*costa un sovrapprezzo/;
  const row = companyView().row!;
  await page({ row });
  expect(screen.getByText(paid).closest('section')!.textContent).toContain('Giudizio');
  expect(screen.getByText(better)).toBeTruthy();
  // Whoever has that much already, or a company that everybody sees well, needs no such advice.
  for (const change of [{ row: { ...row, myStake: 0.01 } }, { row: { ...row, listed: true } }, { row, insiderStake: 0 }]) {
    cleanup();
    await page(change);
    expect(screen.queryByText(better)).toBeNull();
  }
  cleanup();
  await page({ row, nameCounts: false });
  expect(screen.queryByText(paid)).toBeNull();
});

test('how many people work there is said to be rough from outside', async () => {
  await page({ employees: 130, employeesExact: false });
  expect(screen.getByText('circa 130 dipendenti')).toBeTruthy();
  cleanup();
  await page({ employees: 1 });
  expect(screen.getByText('1 dipendente')).toBeTruthy();
});
