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
import { CompanyMark } from '../../src/ui/components/CompanyMark';
import { refreshLibrary, useLibrary } from '../../src/ui/library';
import { forgetLogos } from '../../src/ui/packs';
import { useCreation } from '../../src/ui/screens/NewGame';
import { useStore } from '../../src/ui/store';
import { createPackHandler } from '../../src/worker/packHandler';
import type { ToPackWorker } from '../../src/worker/packHandler';
import { company, inventedPack, person } from '../pack/invented';
import type { Invented } from '../pack/invented';
import { answerAll, fakeClient, giveSize, SmallWorker } from './helpers';

/** The worker of the simulation, or the one that reads packs, as the address says. */
class AnyWorker {
  constructor(url: URL) {
    if (!String(url).includes('pack.worker')) return new SmallWorker(url) as unknown as AnyWorker;
  }
  onmessage: ((e: { data: unknown }) => void) | null = null;
  private readonly handle = createPackHandler((data) => queueMicrotask(() => this.onmessage?.({ data })));
  postMessage(m: ToPackWorker): void {
    this.handle(m);
  }
  terminate(): void {}
}

// Files are read and worlds are made here, on machines that may be busy.
configure({ asyncUtilTimeout: 10_000 });

/** Enough of a picture: there is nothing here to draw one with. */
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 1, 0, 0, 0, 1, 0]);
vi.mock('../../src/ui/logoPicture', () => ({ drawLogo: async () => ({ png: PNG.slice(), dark: false }) }));
const draw = async () => ({ png: PNG.slice(), dark: false });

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
}, 30_000);

test('says how many logos were left out, one or more, and which companies take the names', async () => {
  /** Trusts one picture and no other. */
  const drawOne = () => {
    let drawn = 0;
    return async () => (drawn++ === 0 ? draw() : null);
  };
  await importPack(fileOf({ id: 'uno', title: 'Uno', companies: [company(0), company(1)], people: [] }), drawOne());
  await importPack(fileOf({ id: 'due', title: 'Due', companies: [company(0), company(1), company(2)], people: [] }), drawOne());
  await openNewGame();
  fireEvent.click(radio('Uno'));
  const cards = screen.getAllByTestId('world').map((card) => card.textContent!);
  expect(cards.find((card) => card.startsWith('Uno'))).toContain('loghi: 1 (1 scartato) ·');
  expect(cards.find((card) => card.startsWith('Due'))).toContain('loghi: 1 (2 scartati) ·');
  // As they are given: see `gives the largest names of a sector to its largest companies, listed ones first`.
  expect(cards.find((card) => card.startsWith('Uno'))).toContain('In ogni settore i nomi vanno prima alle aziende in borsa, poi alle più grandi');
});

test('a world takes the place of another, even with an id of its own', async () => {
  await importPack(fileOf(), draw);
  await importPack(fileOf({ id: 'altro', title: 'Altro mondo' }), draw);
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
}, 30_000);

test('going back to the world loses nothing of what has been written', async () => {
  await useCreation.load();
  await importPack(fileOf(), draw);
  await openNewGame();
  await click(t.next);
  const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
  const written = { [text.newGame.firstName]: 'Ada', [text.newGame.lastName]: 'Neri', [text.newGame.age]: '41' };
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
}, 30_000);

test('a file that is no pack is refused in words, and the game can start without it', async () => {
  await openNewGame();
  await choose(new NodeFile(['ciao'], 'foto.zip') as unknown as File);
  expect((await screen.findByRole('alert')).textContent).toBe(t.problems.notZip);
  expect(radio(t.invented).checked).toBe(true);
  await observe();
  expect(state().identities).toBeNull();
  // Only the game's own logos: nobody is real here.
  await waitFor(() => expect(document.querySelector('.mark-square .layered-mark')).not.toBeNull());
  expect(document.querySelector('.mark-initials, .mark-tile')).toBeNull();
}, 30_000);

test('worlds are kept among the games too, and the logos on show follow them', async () => {
  await importPack(fileOf(), draw);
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
}, 30_000);

test('the game begun with it has its names and its marks, and says what is real on its pages', async () => {
  await openNewGame();
  await choose(fileOf());
  await waitFor(() => expect(radio('Mondo di prova').checked).toBe(true));
  await observe();
  await waitFor(() => expect(state().identities).not.toBeNull());
  await waitFor(() => expect(screen.getAllByTestId('company-logo').length).toBeGreaterThan(0));
  const { logos } = state().identities!;
  const { personIds } = SmallWorker.last.handler.world!.identities!;
  const all = screen.getByRole('table');
  expect(all.textContent).toContain('Zorblax');
  // The others are the game's own, and have the logos it makes.
  // Asked of the page as it is by then, and on a slow machine they take a while to be drawn.
  await waitFor(() => expect(screen.getByRole('table').querySelector('.layered-mark')).not.toBeNull(), { timeout: 10_000 });
  expect(screen.getByRole('table').querySelector('.mark-initials')).toBeNull();

  const companyId = Number(Object.keys(logos)[0]);
  act(() => state().go('company', { companyId }));
  expect((await screen.findByTestId('real-company')).textContent!.trim()).toBe(real.company.nameAndLogo);
  act(() => state().go('person', { personId: personIds[0]! }));
  expect((await screen.findByTestId('real-person')).textContent).toBe(real.person.whole);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/^Quixo\d+ Brambazza\d+$/);

  // Whoever the game has put in the family of a real person bears their surname, and is made up.
  const { persons } = SmallWorker.last.handler.world!;
  const relative = Object.values(persons).find((p) =>
    !personIds.includes(p.id) && personIds.some((id) => persons[id]!.familyId === p.familyId));
  if (relative !== undefined) {
    act(() => state().go('person', { personId: relative.id }));
    await waitFor(() => expect(screen.getByTestId('real-person').textContent).toBe(real.person.surname));
  }

  const { row } = await state().client!.query<{ row: { id: number } }>('company', companyId);
  const other = SmallWorker.last.handler.world!.companyIds.find((id) => !Object.hasOwn(logos, id))!;
  expect(row.id).toBe(companyId);
  act(() => state().go('company', { companyId: other }));
  await screen.findByTestId('company-name');
  expect(screen.queryByTestId('real-company')).toBeNull();
}, 30_000);

test('without the file the names stay, the initials take the place of the logos, and the page says why', async () => {
  await importPack(fileOf(), draw);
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
}, 30_000);

test('a game does not start with a file that is gone meanwhile', async () => {
  await importPack(fileOf(), draw);
  await openNewGame();
  fireEvent.click(radio('Mondo di prova'));
  await removePack('mondo-di-prova');
  await click(text.newGame.observe);
  await click(text.newGame.start);
  expect((await screen.findByRole('alert')).textContent).toBe(t.gone);
  expect(state().client).toBeNull();
  // What is there to choose is looked at again.
  await waitFor(() => expect(radio(t.invented).checked).toBe(true));
});

test('the portfolio shows the marks of what the player owns', async () => {
  const { asked } = fakeClient();
  useStore.setState({ hasPlayer: true, screen: 'portfolio', identities: { packId: 'x', title: 'X', logos: { 20: null } } });
  const value = { low: 1_000_00, high: 1_000_00, exact: true };
  const rows = [{ companyId: 20, name: 'Zorblax Uno', stage: 'mature', listed: true, stake: 0.1, shares: 10, cost: 1_000_00, value, gainPct: { low: 0, high: 0 } }];
  render(<App />);
  await answerAll(asked, { portfolio: rows });
  expect(screen.getByTestId('portfolio-table').querySelector('.mark-initials')!.textContent).toBe('ZU');
});

test('every screen where names are read in passing says that the facts are invented', async () => {
  await importPack(fileOf(), draw);
  render(<App />);
  await act(() => state().startGame('Prova', 7, null, 'mondo-di-prova'));
  await waitFor(() => expect(state().identities).not.toBeNull());
  for (const place of ['news', 'market', 'rankings', 'overview', 'portfolio', 'deals', 'decisions', 'sectors'] as const) {
    act(() => state().go(place));
    expect(screen.getByTestId('invented-notice').textContent).toBe(real.notice);
  }
  // Their pages say more.
  act(() => state().go('company', { companyId: Number(Object.keys(state().identities!.logos)[0]) }));
  expect(screen.queryByTestId('invented-notice')).toBeNull();
  act(() => state().leaveGame('title'));
  await act(() => state().startGame('Altra', 7, null));
  act(() => state().go('news'));
  expect(screen.queryByTestId('invented-notice')).toBeNull();
}, 30_000);

test('a real company without a logo has its initials and nothing else: any other mark would pass for its own', async () => {
  useStore.setState({ identities: { packId: 'x', title: 'X', logos: { 20: null, 21: 'logos/perso.png' } } });
  for (const id of [20, 21]) {
    for (const size of ['row', 'page', 'text'] as const) {
      const { container, unmount } = render(<CompanyMark id={id} name="Zorblax Uno" size={size} />);
      await waitFor(() => expect(container.textContent).toBe('ZU'));
      expect(container.querySelector('img, svg, canvas, picture, object')).toBeNull();
      expect(container.innerHTML).not.toMatch(/url\(/);
      unmount();
    }
  }
});

test('whoever exports a game with real names is told to keep it private, also of one not being played', async () => {
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await importPack(fileOf(), draw);
  await openNewGame();
  fireEvent.click(radio('Mondo di prova'));
  await observe();
  await waitFor(() => expect(state().saving).toBe('saved'));
  await waitFor(() => expect(state().identities).not.toBeNull());
  await act(async () => state().go('games'));
  const said = () => screen.getByTestId('done-notice').textContent;
  await click(text.games.exportRunning);
  await waitFor(() => expect(said()).toContain('Contiene nomi reali: tienilo per te.'));
  await act(async () => {
    state().tellDone(null);
    state().leaveGame('title');
  });
  // One of the game's own invention beside it, of which nothing is said.
  await act(() => state().startGame('Inventata', 7, null));
  await waitFor(() => expect(state().saving).toBe('saved'));
  await act(async () => state().go('games'));
  await click(text.games.exportRunning);
  await waitFor(() => expect(said()).toContain(text.games.exported));
  expect(said()).not.toContain('nomi reali');
  await act(async () => state().tellDone(null));
  const other = screen.getAllByTestId('game').find((game) => !game.textContent!.includes('Inventata'))!;
  await act(async () => fireEvent.click(within(other).getByRole('button', { name: /^Salvataggi/ })));
  await act(async () => fireEvent.click(within(other).getByRole('button', { name: /^Esporta/ })));
  await waitFor(() => expect(said()).toContain('Contiene nomi reali: tienilo per te.'));
}, 30_000);
