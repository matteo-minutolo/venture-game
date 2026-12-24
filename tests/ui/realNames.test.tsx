// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
import { company, inventedPack, person } from '../pack/invented';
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

// Files are read and worlds are made here, on machines that may be busy.
configure({ asyncUtilTimeout: 10_000 });

const initial = useStore.getState();
const initialLibrary = useLibrary.getState();
const state = () => useStore.getState();
const t = text.worlds;
const real = text.realNames;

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
const radio = (name: string) => screen.getByRole('radio', { name }) as HTMLInputElement;
const click = (name: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole('button', { name })));
const give = (testId: string, file: File) => act(async () => void fireEvent.change(screen.getByTestId(testId), { target: { files: [file] } }));
const choose = (file: File) => give('pack-file', file);

async function openNewGame(): Promise<void> {
  useStore.setState({ screen: 'newGame' });
  render(<App />);
  await waitFor(() => expect((screen.getByRole('button', { name: t.load }) as HTMLButtonElement).disabled).toBe(false));
}

async function observe(): Promise<void> {
  await click(t.next);
  await click(text.newGame.observe);
  await click(text.newGame.start);
  await screen.findByRole('table');
}

test('the invented world is chosen already, and one key goes on', async () => {
  await openNewGame();
  expect(radio(t.invented).checked).toBe(true);
  expect(document.activeElement).toBe(radio(t.invented));
  await act(async () => void fireEvent.submit(radio(t.invented).form!));
  expect(screen.getByTestId('world-chosen').textContent).toContain(t.invented);
});

test('a file is loaded, told with its values and what the game makes of them, and can be removed', async () => {
  await openNewGame();
  await choose(fileOf({ companies: [company(0, { revenueUsd: 5 }), company(1), company(2)], people: [person(0, 'zorb-0')] }));
  await waitFor(() => expect(radio('Mondo di prova').checked).toBe(true));
  expect(document.activeElement).toBe(radio('Mondo di prova'));
  const card = screen.getByTestId('world').textContent!;
  expect(card).toContain('Aziende: 3 · persone: 1 · loghi: 3 · file del 24 dic 2026');
  expect(card).toContain('valore di borsa per 3 aziende su 3 · ricavi per 1 azienda su 3 · utili per nessuna azienda');
  expect(card).toContain('patrimonio per nessuna persona · anno di nascita per 1 persona su 1.');
  expect(card).toContain('Per ora il gioco usa solo nomi, loghi e persone. I valori reali arriveranno più avanti.');
  expect(card).toContain('Nomi e loghi sono reali; conti, prezzi e storia sono inventati dal gioco.');
  await click('Rimuovi Mondo di prova');
  await waitFor(() => expect(radio(t.invented).checked).toBe(true));
  expect(screen.queryByTestId('world')).toBeNull();
  expect(await listPacks()).toEqual([]);
});

test('a world takes the place of another, even with an id of its own', async () => {
  await importPack(fileOf());
  await importPack(fileOf({ id: 'altro', title: 'Altro mondo' }));
  await openNewGame();
  fireEvent.click(radio('Mondo di prova'));
  await act(async () => void fireEvent.change(screen.getAllByTestId('replace-file')[1]!, { target: { files: [fileOf({ id: 'terzo', title: 'Terzo mondo' })] } }));
  await waitFor(() => expect(radio('Terzo mondo').checked).toBe(true));
  expect((await listPacks()).map((p) => p.id)).toEqual(['altro', 'terzo']);
  // One that is refused changes nothing.
  await act(async () => void fireEvent.change(screen.getAllByTestId('replace-file')[1]!, { target: { files: [new NodeFile(['ciao'], 'x.zip')] } }));
  expect((await screen.findByRole('alert')).textContent).toBe(t.problems.notZip);
  expect(radio('Terzo mondo').checked).toBe(true);
  expect(await listPacks()).toHaveLength(2);
});

test('going back to the world loses nothing of what has been written', async () => {
  await importPack(fileOf());
  await openNewGame();
  await click(t.next);
  const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
  const written = { [text.newGame.firstName]: 'Ada', [text.newGame.lastName]: 'Neri', [text.newGame.age]: '41', [text.newGame.seed]: '77' };
  for (const [name, value] of Object.entries(written)) fireEvent.change(field(name), { target: { value } });
  fireEvent.click(screen.getByTestId('start-large').querySelector('input')!);
  // Nothing about files among what is asked of the character.
  expect(document.querySelector('input[type=file]')).toBeNull();
  await click(text.newGame.changeWorld);
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Mondo di prova' })).toBeTruthy());
  fireEvent.click(radio('Mondo di prova'));
  await click(t.next);
  expect(screen.getByTestId('world-chosen').textContent).toContain('Mondo di prova');
  for (const [name, value] of Object.entries(written)) expect(field(name).value).toBe(value);
  expect(screen.getByTestId('start-large').querySelector('input')!.checked).toBe(true);
});

test('a file that is no pack is refused in words, and the game can start without it', async () => {
  await openNewGame();
  await choose(new NodeFile(['ciao'], 'foto.zip') as unknown as File);
  expect((await screen.findByRole('alert')).textContent).toBe(t.problems.notZip);
  expect(radio(t.invented).checked).toBe(true);
  await observe();
  expect(state().identities).toBeNull();
  expect(document.querySelector('.mark')).toBeNull();
});

test('worlds are kept among the games too, and the logos on show follow them', async () => {
  await importPack(fileOf());
  render(<App />);
  await act(() => state().startGame('Prova', 7, null, 'mondo-di-prova'));
  await waitFor(() => expect(screen.getAllByTestId('company-logo').length).toBeGreaterThan(0));
  act(() => state().go('games'));
  await click(t.manage);
  const shelf = await screen.findByTestId('world-shelf');
  await within(shelf).findByText('Mondo di prova');
  expect(within(shelf).queryByRole('radio')).toBeNull();
  await click('Rimuovi Mondo di prova');
  await within(shelf).findByText(t.none);
  act(() => state().go('market'));
  await waitFor(() => expect(document.querySelector('.mark-initials')).not.toBeNull());
  expect(screen.queryByTestId('company-logo')).toBeNull();
  act(() => state().go('games'));
  await click(t.manage);
  await choose(fileOf());
  await within(await screen.findByTestId('world-shelf')).findByText('Mondo di prova');
  act(() => state().go('market'));
  await waitFor(() => expect(screen.getAllByTestId('company-logo').length).toBeGreaterThan(0));
});

test('the game begun with it has its names and its marks, and says what is real on its pages', async () => {
  await openNewGame();
  await choose(fileOf());
  await waitFor(() => expect(radio('Mondo di prova').checked).toBe(true));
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
  expect((await screen.findByTestId('real-company')).textContent!.trim()).toBe(real.truth);
  act(() => state().go('person', { personId: personIds[0]! }));
  expect((await screen.findByTestId('real-person')).textContent).toBe(real.person);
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
  fireEvent.click(radio('Mondo di prova'));
  await click(t.next);
  await removePack('mondo-di-prova');
  await click(text.newGame.observe);
  await click(text.newGame.start);
  expect((await screen.findByRole('alert')).textContent).toBe(t.gone);
  expect(state().client).toBeNull();
  await click(text.newGame.changeWorld);
  await waitFor(() => expect(radio(t.invented).checked).toBe(true));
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
