// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { it as text } from '../../src/i18n/it';
import { closePacks, importPack, listPacks, removePack } from '../../src/storage/packs';
import { closeStorage } from '../../src/storage/saves';
import { App } from '../../src/ui/App';
import { refreshLibrary, useLibrary } from '../../src/ui/library';
import { forgetLogos } from '../../src/ui/packs';
import { useStore } from '../../src/ui/store';
import { answerTo } from '../../src/worker/pack.worker';
import { inventedPack } from '../pack/invented';
import type { Invented } from '../pack/invented';
import { answerAll, fakeClient, giveSize, SmallWorker } from './helpers';

/** The worker of the simulation, or the one that reads packs, as the address says. */
class AnyWorker {
  constructor(url: URL) {
    if (!String(url).includes('pack.worker')) return new SmallWorker() as unknown as AnyWorker;
  }
  onmessage: ((e: { data: unknown }) => void) | null = null;
  postMessage(file: Blob): void {
    void answerTo(file).then((data) => this.onmessage?.({ data }));
  }
  terminate(): void {}
}

const initial = useStore.getState();
const initialLibrary = useLibrary.getState();
const state = () => useStore.getState();
const t = text.realNames;

beforeEach(() => {
  closeStorage();
  closePacks();
  forgetLogos();
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('Blob', NodeBlob);
  vi.stubGlobal('File', NodeFile);
  vi.stubGlobal('Worker', AnyWorker);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:logo');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  giveSize(400);
});
afterEach(async () => {
  cleanup();
  // The one played by hand has nothing to close.
  if (state().keeper !== null) state().leaveGame();
  await refreshLibrary();
  useStore.setState(initial, true);
  useLibrary.setState(initialLibrary, true);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const fileOf = (what?: Invented) => new NodeFile([inventedPack(what)], 'nomi.zip') as unknown as File;
const box = () => screen.getByRole('checkbox', { name: t.use }) as HTMLInputElement;
const choose = (file: File) => act(async () => void fireEvent.change(screen.getByTestId('pack-file'), { target: { files: [file] } }));

async function openNewGame(): Promise<void> {
  useStore.setState({ screen: 'newGame' });
  render(<App />);
  await waitFor(() => expect(box().disabled).toBe(false));
}

async function observe(): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: text.newGame.observe }));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: text.newGame.start })));
  // A world takes a while to make on a busy machine.
  await screen.findByRole('table', {}, { timeout: 15_000 });
}

test('a file is loaded, told with its counts and what is true, and can be removed', async () => {
  await openNewGame();
  expect(box().checked).toBe(false);
  expect(screen.queryByRole('button', { name: t.remove })).toBeNull();
  await choose(fileOf());
  const chosen = await screen.findByTestId('pack-chosen');
  expect(chosen.textContent).toContain('Mondo di prova');
  expect(chosen.textContent).toContain('aziende: 42 · persone: 14 · loghi: 42');
  expect(chosen.textContent).toContain('24 dic 2026');
  expect(chosen.textContent).toContain('Nomi e loghi sono reali; conti, prezzi e storia sono inventati dal gioco.');
  expect(box().checked).toBe(true);
  await act(async () => fireEvent.click(screen.getByRole('button', { name: t.remove })));
  await waitFor(() => expect(box().checked).toBe(false));
  expect(await listPacks()).toEqual([]);
});

test('one already here is a click away, and which can be chosen among several', async () => {
  await importPack(fileOf());
  await importPack(fileOf({ id: 'altro', title: 'Altro mondo' }));
  await openNewGame();
  fireEvent.click(box());
  const which = screen.getByRole('combobox', { name: t.which });
  expect(within(which).getAllByRole('option').map((o) => o.textContent)).toEqual(['Altro mondo', 'Mondo di prova']);
  fireEvent.change(which, { target: { value: 'mondo-di-prova' } });
  expect(screen.getByTestId('pack-chosen').textContent).toContain('Mondo di prova');
  fireEvent.click(box());
  expect(screen.queryByTestId('pack-chosen')).toBeNull();
});

test('a file that is no pack is refused in words, and the game can start without it', async () => {
  await openNewGame();
  await choose(new NodeFile(['ciao'], 'foto.zip') as unknown as File);
  expect((await screen.findByRole('alert')).textContent).toBe(t.problems.notZip);
  expect(box().checked).toBe(false);
  await observe();
  expect(state().identities).toBeNull();
  expect(document.querySelector('.mark')).toBeNull();
});

test('the game begun with it has its names and its marks, and says what is real on its pages', async () => {
  await openNewGame();
  await choose(fileOf());
  await screen.findByTestId('pack-chosen');
  await observe();
  await waitFor(() => expect(state().identities).not.toBeNull());
  await waitFor(() => expect(screen.getAllByTestId('company-logo').length).toBeGreaterThan(0));
  const { logos, personIds } = state().identities!;
  const all = screen.getByRole('table');
  expect(all.textContent).toContain('Zorblax');
  // The others have their initials.
  expect(all.querySelector('.mark-initials')!.textContent).toMatch(/^\p{Lu}/u);

  const companyId = Number(Object.keys(logos)[0]);
  act(() => state().go('company', { companyId }));
  expect((await screen.findByTestId('real-company')).textContent!.trim()).toBe(t.truth);
  act(() => state().go('person', { personId: personIds[0]! }));
  expect((await screen.findByTestId('real-person')).textContent).toBe(t.person);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/^Quixo\d+ Brambazza\d+$/);

  const { row } = await state().client!.query<{ row: { id: number } }>('company', companyId);
  const other = SmallWorker.last.handler.world!.companyIds.find((id) => !Object.hasOwn(logos, id))!;
  expect(row.id).toBe(companyId);
  act(() => state().go('company', { companyId: other }));
  await screen.findByTestId('company-name');
  expect(screen.queryByTestId('real-company')).toBeNull();
});

test('without the file the names stay, the initials take the place of the logos, and the page says why', async () => {
  await importPack(fileOf());
  render(<App />);
  await act(() => state().startGame('Prova', 7, null, 'mondo-di-prova'));
  await waitFor(() => expect(state().autosave!.hasUnsaved()).toBe(false));
  const gameId = state().gameId!;
  act(() => state().leaveGame('title'));
  await removePack('mondo-di-prova');
  forgetLogos();
  await act(async () => expect(await state().loadSave(gameId, 'auto')).toBeNull());
  await waitFor(() => expect(state().identities).not.toBeNull());
  const companyId = Number(Object.keys(state().identities!.logos)[0]);
  act(() => state().go('company', { companyId }));
  const name = await screen.findByTestId('company-name');
  await waitFor(() => expect(name.querySelector('.mark-initials')!.textContent).toMatch(/^Z\d$/));
  expect(name.textContent).toContain('Zorblax');
  await waitFor(() => expect(screen.getByTestId('real-company').textContent).toContain('manca il file «Mondo di prova»'));
});

test('a game does not start with a file that is gone meanwhile', async () => {
  await importPack(fileOf());
  await openNewGame();
  fireEvent.click(box());
  await removePack('mondo-di-prova');
  fireEvent.click(screen.getByRole('button', { name: text.newGame.observe }));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: text.newGame.start })));
  expect((await screen.findByRole('alert')).textContent).toBe(t.gone);
  expect(state().client).toBeNull();
});

test('the portfolio shows the marks of what the player owns', async () => {
  const { asked } = fakeClient();
  useStore.setState({ hasPlayer: true, screen: 'portfolio', identities: { packId: 'x', title: 'X', logos: { 20: null }, personIds: [] } });
  const value = { low: 1_000_00, high: 1_000_00, exact: true };
  const rows = [{ companyId: 20, name: 'Zorblax Uno', stage: 'mature', listed: true, stake: 0.1, shares: 10, cost: 1_000_00, value, gainPct: { low: 0, high: 0 } }];
  render(<App />);
  await answerAll(asked, { portfolio: rows });
  expect(screen.getByTestId('portfolio-table').querySelector('.mark-initials')!.textContent).toBe('ZU');
});
