// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { it as text } from '../../src/i18n/it';
import { importFromFile } from '../../src/storage/file';
import { closeStorage, createGame, listGames, listSaves, readSave, setClock, writeSave } from '../../src/storage/saves';
import type { Slot } from '../../src/storage/saves';
import { App } from '../../src/ui/App';
import { refreshLibrary, useLibrary } from '../../src/ui/library';
import { useStore } from '../../src/ui/store';
import { holdGame, holdNewGame } from '../../src/ui/tabs';
import { balance, transfer } from '../../src/engine/ledger';
import { WORLD } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { loadDataPack } from '../../src/engine/datapack';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { advanceDay } from '../../src/engine/tick';
import { PLAYER } from '../engine/helpers';
import { giveSize, SmallWorker } from './helpers';

const initial = useStore.getState();
const initialLibrary = useLibrary.getState();
const downloads: File[] = [];

beforeEach(() => {
  closeStorage();
  vi.stubGlobal('indexedDB', new IDBFactory());
  // Those of jsdom cannot be read as streams.
  vi.stubGlobal('Blob', NodeBlob);
  vi.stubGlobal('File', NodeFile);
  vi.stubGlobal('Worker', SmallWorker);
  SmallWorker.made = [];
  downloads.length = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => {
    downloads.push(file as File);
    return 'blob:x';
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  giveSize(400);
});
afterEach(async () => {
  cleanup();
  useStore.getState().leaveGame();
  // So that no reading of these games ends during the next test.
  await refreshLibrary();
  useStore.setState(initial, true);
  useLibrary.setState(initialLibrary, true);
  setClock(() => Date.now());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const button = (name: string | RegExp, within_: HTMLElement = document.body) => within(within_).getByRole('button', { name });
const press = async (name: string | RegExp, where?: HTMLElement) => {
  const target = where === undefined ? await screen.findByRole('button', { name }) : button(name, where);
  await act(async () => fireEvent.click(target));
};
const dialog = () => screen.findByRole('dialog');
const confirm = async (name: string) => {
  await press(name, await dialog());
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
};
const state = () => useStore.getState();
const settled = () => waitFor(() => expect(state().saving).toBe('saved'));
const pass = (days: number) => act(async () => {
  SmallWorker.last.pass(days);
  // The page hears of it a moment later.
  await new Promise((resolve) => setTimeout(resolve, 5));
});
/** The page is hidden or closed. */
const leavePage = () => act(async () => void window.dispatchEvent(new Event('pagehide')));
const slot = (n: Slot) => screen.getByTestId(`slot-${n}`);
const today = () => state().header!.dateIso;

function world(seed = 1, days = 0) {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: 0.02 });
  for (let i = 0; i < days; i++) advanceDay(w);
  return w;
}

/** A stored game with a save, made one after the other in the given places. */
async function stored(name: string, slots: Slot[] = ['auto'], days = 0) {
  const g = await createGame(name);
  for (const s of slots) await writeSave(g.id, s, world(1, days), s === 'auto' ? '' : `nota ${s}`, 5_000_00);
  return g;
}

/** A running game with its first automatic save done, on the screen of the games. */
async function playing(player: typeof PLAYER | null = null) {
  render(<App />);
  await act(() => state().startGame('Prova', 7, player));
  await settled();
  await act(async () => state().go('games'));
  await screen.findByTestId('slot-auto');
}

/** From now on no save can be written. */
function fillStorage() {
  const real = IDBObjectStore.prototype.put;
  return vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
    if (this.name === 'saves') throw new DOMException('full', 'QuotaExceededError');
    return real.call(this, value, key);
  });
}

const choose = async (file: Blob, name = 'x.vgsave') => {
  await screen.findByTestId('import-file');
  await act(async () => {
    fireEvent.change(screen.getByTestId('import-file'), { target: { files: [new File([file], name)] } });
  });
};

describe('the first screen', () => {
  test('without games offers a new one or a file', async () => {
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Nuova partita' })).toBeTruthy();
    expect(button('Importa da file')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continua' })).toBeNull();
  });

  test('goes on with the last game played, from its newest save', async () => {
    let now = new Date(2026, 5, 9, 9, 0).getTime();
    setClock(() => (now += 1));
    await stored('Vecchia');
    const g = await stored('Nuova', ['auto']);
    await writeSave(g.id, 3, world(1, 40), 'dopo', 1_234_567_00);
    render(<App />);
    const resume = await screen.findByTestId('resume');
    expect(resume.textContent).toContain('Nuova');
    expect(resume.textContent).toContain('10 feb 2027');
    expect(resume.textContent).toContain('stima~€\u00a01.200.000');
    expect(resume.textContent).toContain('Salvata 9 giu 2026');
    expect(screen.getByText('2 di 10')).toBeTruthy();

    await press('Continua');
    await waitFor(() => expect(state().gameId).toBe(g.id));
    expect(state()).toMatchObject({ gameName: 'Nuova', hasPlayer: false, screen: 'market', speed: 0 });
    expect(today()).toBe('2027-02-10');
  }, 30_000);

  test('knows whether the game loaded has a player', async () => {
    render(<App />);
    await act(() => state().startGame('Prova', 7, PLAYER));
    await settled();
    const { gameId } = state();
    await act(async () => state().leaveGame('title'));
    await press('Continua');
    await waitFor(() => expect(state()).toMatchObject({ gameId, hasPlayer: true, screen: 'overview' }));
  });

  test('when the last save is damaged says so and offers the others of that game', async () => {
    const g = await stored('Prova', [2, 'auto']);
    const db = await openDB('venture-game');
    const record = await db.get('saves', [g.id, 'auto']);
    await db.put('saves', { ...record, data: record.data.slice(0, 40) });
    db.close();
    render(<App />);
    await press('Continua');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(text.errors.saveCorrupt);
    expect(alert.textContent).toContain('Automatico');
    expect(alert.textContent).toContain('Prova con un altro salvataggio di «Prova»');
    expect(state().client).toBeNull();
    await press('Carica: Posto 2');
    await waitFor(() => expect(state().gameId).toBe(g.id));
  }, 30_000);
});

describe('importing a file', () => {
  test.each([
    ['saveCorrupt', new NodeBlob(['ciao'])],
    ['saveTooNew', new NodeBlob(['{"version":999}'])],
    ['saveInvalid', new NodeBlob(['{"version":1}'])],
  ] as const)('that cannot be played says %s and touches nothing', async (code, file) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await stored('Prova');
    const before = [await listGames(), await listSaves((await listGames())[0]!.id)];
    render(<App />);
    await choose(file as unknown as Blob);
    expect((await screen.findByRole('alert')).textContent).toBe(text.errors[code]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect([await listGames(), await listSaves((await listGames())[0]!.id)]).toEqual(before);
    expect(SmallWorker.last.terminated).toBe(true);
  });

  test('adds a game with the name chosen, and leaves the running one alone', async () => {
    await playing();
    const { client } = state();
    await press('Esporta la partita in corso');
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0]!.name).toBe('Prova 2027-01-01.vgsave');
    await choose(downloads[0]!, 'Prova 2027-01-01 (1).vgsave');
    const name = within(await dialog()).getByLabelText<HTMLInputElement>('Nome della partita');
    expect(name.value).toBe('Prova');
    fireEvent.change(name, { target: { value: '   ' } });
    expect(button('Importa', await dialog())).toHaveProperty('disabled', true);
    fireEvent.change(name, { target: { value: ' Copia ' } });
    await confirm('Importa');
    expect(state().client).toBe(client);
    const games = await listGames();
    expect(games.map((g) => g.name).sort()).toEqual(['Copia', 'Prova']);
    expect(JSON.stringify(await readSave(games[0]!.id, 'auto'))).toBe(JSON.stringify(await readSave(games[1]!.id, 'auto')));
    expect(screen.getByTestId('done-notice').textContent).toContain('«Copia»');
  });

  test('leaves no empty game behind if there is no space', async () => {
    const file = await importable();
    render(<App />);
    await choose(file);
    await dialog();
    fillStorage();
    await press('Importa', await dialog());
    expect((await screen.findByRole('alert')).textContent).toBe(text.errors.storageFull);
    expect(await listGames()).toEqual([]);
  });

  test('is refused with ten games, like a new one', async () => {
    for (let i = 0; i < 10; i++) await createGame(`g${i}`);
    render(<App />);
    await choose(await importable());
    expect((await screen.findByRole('alert')).textContent).toBe(text.errors.tooManyGames);
    await press('Nuova partita');
    expect(state().screen).toBe('title');
    expect(await listGames()).toHaveLength(10);
  });

  async function importable(): Promise<Blob> {
    return new NodeBlob([JSON.stringify(world())]) as unknown as Blob;
  }
});

describe('saving by hand', () => {
  test('uses the first free place, then the same one again', async () => {
    await playing();
    await press('Salva');
    await waitFor(() => expect(screen.getByTestId('done-notice').textContent).toBe('Partita salvata nel posto 1'));
    await pass(3);
    const save = (init: KeyboardEventInit) => act(async () => void fireEvent.keyDown(window, { key: 's', ...init }));
    await save({ metaKey: true });
    await waitFor(async () => expect((await listSaves(state().gameId!)).find((s) => s.slot === 1)?.dateIso).toBe('2027-01-04'));
    expect(await listSaves(state().gameId!)).toHaveLength(2);
    // Without the browser's own, and once however long the keys are held.
    const quickSave = vi.fn(async () => {});
    act(() => useStore.setState({ quickSave }));
    for (const repeat of [false, true]) {
      const e = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true, repeat });
      act(() => void window.dispatchEvent(e));
      expect(e.defaultPrevented).toBe(true);
    }
    expect(quickSave).toHaveBeenCalledTimes(1);
  });

  test('asks for the place when all are taken and none was used', async () => {
    const g = await stored('Prova', [1, 2, 3, 4, 5]);
    render(<App />);
    await press('Continua');
    await waitFor(() => expect(state().gameId).toBe(g.id));
    await press('Salva');
    await waitFor(() => expect(state().screen).toBe('games'));
    expect(screen.getByTestId('done-notice').textContent).toBe(text.games.chooseSlot);
    expect((await listSaves(g.id)).map((s) => s.label)).toEqual([1, 2, 3, 4, 5].map((n) => `nota ${n}`));
  }, 30_000);

  test('in a place of choice takes a note, and says what it replaces', async () => {
    await playing();
    await press('Salva qui: Posto 3');
    const note = () => screen.getByLabelText<HTMLInputElement>('Nota (facoltativa)');
    expect((await dialog()).textContent).toContain('Salva nel posto 3');
    fireEvent.change(note(), { target: { value: 'prima di comprare' } });
    await confirm('Salva');
    await waitFor(() => expect(slot(3).textContent).toContain('prima di comprare'));

    await pass(3);
    await press('Salva qui: Posto 3');
    const asked = (await dialog()).textContent;
    expect(asked).toContain('Il salvataggio «prima di comprare» del 1 gen 2027 (salvato oggi alle');
    expect(asked).toContain('com’è oggi, 4 gen 2027');
    await press('Annulla', await dialog());
    expect(slot(3).textContent).toContain('1 gen 2027');
    await press('Salva qui: Posto 3');
    await confirm('Sostituisci');
    await waitFor(() => expect(slot(3).textContent).toContain('4 gen 2027'));
  });

  test('without space says so, and the place still holds what it did', async () => {
    await playing();
    await press('Salva qui: Posto 1');
    await confirm('Salva');
    await pass(3);
    const full = fillStorage();
    await press('Salva qui: Posto 1');
    await press('Sostituisci', await dialog());
    expect((await within(await dialog()).findByRole('alert')).textContent).toBe(text.errors.storageFull);
    await press('Annulla', await dialog());
    full.mockRestore();
    await press('Carica: Posto 1');
    await confirm('Carica');
    await waitFor(() => expect(today()).toBe('2027-01-01'));
  }, 30_000);
});

describe('deleting', () => {
  test('a save asks first', async () => {
    const g = await stored('Prova', ['auto', 2]);
    render(<App />);
    await press(/^Salvataggi/);
    await press('Elimina: Posto 2');
    await press('Annulla', await dialog());
    expect(await listSaves(g.id)).toHaveLength(2);
    await press('Elimina: Posto 2');
    expect((await dialog()).textContent).toContain('Posto 2 di «Prova»');
    await confirm('Elimina');
    expect((await listSaves(g.id)).map((s) => s.slot)).toEqual(['auto']);
  });

  test('a game says its name and how many saves go with it', async () => {
    await stored('Altra');
    await stored('Prova', ['auto', 1, 2]);
    render(<App />);
    await press('Salvataggi (3): Prova');
    await press('Elimina la partita');
    expect((await dialog()).textContent).toContain('Eliminare «Prova»?');
    expect((await dialog()).textContent).toContain('i suoi 3 salvataggi');
    await confirm('Elimina tutto');
    expect((await listGames()).map((g) => g.name)).toEqual(['Altra']);
  }, 30_000);

  test('the running game leads back to the first screen', async () => {
    await playing();
    await press('Elimina la partita');
    expect((await dialog()).textContent).toContain(text.games.deleteGameDialog.running);
    await press('Elimina tutto', await dialog());
    await waitFor(async () => expect(await listGames()).toEqual([]));
    expect(state()).toMatchObject({ client: null, screen: 'title' });
  });

  test('a game open in another tab is refused, and so is opening it', async () => {
    const g = await stored('Prova');
    const other = (await holdGame(g.id))!;
    render(<App />);
    await press('Continua');
    expect((await screen.findByRole('alert')).textContent).toContain(text.errors.openElsewhere);
    expect(state().client).toBeNull();
    await press(/^Salvataggi/);
    await press('Elimina la partita');
    await press('Elimina tutto', await dialog());
    expect((await within(await dialog()).findByRole('alert')).textContent).toBe(text.errors.openElsewhere);
    expect(await listGames()).toHaveLength(1);
    other.release();
    await press('Annulla', await dialog());
    await press('Continua');
    await waitFor(() => expect(state().gameId).toBe(g.id));
  });
});

describe('loading while a game is running', () => {
  test('the same game: says what is lost, and does not replace the automatic save meanwhile', async () => {
    await playing();
    await pass(20);
    await press('Carica: Automatico');
    expect((await dialog()).textContent).toContain('progressi non salvati');
    // The page is hidden, a quarter starts: the save to go back to stays.
    await act(async () => void window.dispatchEvent(new Event('pagehide')));
    await pass(100);
    expect((await listSaves(state().gameId!))[0]!.dateIso).toBe('2027-01-01');
    await confirm('Carica');
    await waitFor(() => expect(today()).toBe('2027-01-01'));
    expect(SmallWorker.made[0]!.terminated).toBe(true);
    expect(state().gameName).toBe('Prova');
  });

  test('another game: the running one is saved before leaving it', async () => {
    const other = await stored('Altra');
    await playing();
    const { gameId } = state();
    await pass(20);
    await press('Apri: Altra');
    await waitFor(async () => expect((await dialog()).textContent).toContain(text.games.leaving.saved));
    await confirm('Carica');
    await waitFor(() => expect(state().gameId).toBe(other.id));
    expect((await listSaves(gameId!))[0]!.dateIso).toBe('2027-01-21');
  });

  test('an older save warns that the automatic one will be replaced', async () => {
    const g = await createGame('Prova');
    await writeSave(g.id, 1, world(), 'prima');
    await writeSave(g.id, 'auto', world(1, 40), '');
    render(<App />);
    await press(/^Salvataggi/);
    await press('Carica: Posto 1');
    expect((await dialog()).textContent).toContain('il salvataggio automatico del 10 feb 2027 verrà presto sostituito');
    await confirm('Carica');
    await waitFor(() => expect(today()).toBe('2027-01-01'));
  });

  test('a new game asks first too', async () => {
    await playing();
    await press('Nuova partita');
    expect((await dialog()).textContent).toContain('Lasci «Prova»');
    await confirm('Nuova partita');
    expect(state()).toMatchObject({ client: null, screen: 'newGame' });
  });
});

describe('deleting what holds the running game', () => {
  test('the automatic save: it is made again, and nothing is called saved meanwhile', async () => {
    await playing();
    const { gameId } = state();
    await press('Elimina: Automatico');
    await confirm('Elimina');
    await waitFor(async () => expect((await listSaves(gameId!)).map((s) => s.slot)).toEqual(['auto']));
    await press('Nuova partita');
    await waitFor(async () => expect((await dialog()).textContent).toContain(text.games.leaving.saved));
    await confirm('Nuova partita');
    expect(await listSaves(gameId!)).toHaveLength(1);
  });

  test('the automatic save, when a new one cannot be made: the player is told', async () => {
    await playing();
    const full = fillStorage();
    await press('Elimina: Automatico');
    await confirm('Elimina');
    await screen.findByTestId('save-trouble');
    await press('Nuova partita');
    await waitFor(async () => expect((await dialog()).textContent).toContain(text.games.leaving.never));
    full.mockRestore();
  });

  test('a save by hand: what it alone held is not called saved, if it cannot be saved again', async () => {
    await playing();
    await pass(5);
    await press('Salva qui: Posto 1');
    await confirm('Salva');
    const full = fillStorage();
    await press('Elimina: Posto 1');
    await confirm('Elimina');
    await press('Carica: Automatico');
    await waitFor(async () => expect((await dialog()).textContent).toContain('progressi non salvati'));
    full.mockRestore();
  });

  const byHand = async () => {
    await act(() => state().quickSave());
    await waitFor(async () => expect(await kept()).toContainEqual([1, '2027-01-06']));
  };
  const kept = async () => (await listSaves(state().gameId!)).map((x) => [x.slot, x.dateIso]);
  const status = () => screen.getByTestId('save-status').textContent;

  test('the automatic save and then the one by hand of the same day: the game never stays without', async () => {
    await playing();
    await pass(5);
    await byHand();
    await press('Elimina: Automatico');
    await confirm('Elimina');
    await waitFor(async () => expect(await kept()).toEqual([['auto', '2027-01-06'], [1, '2027-01-06']]));
    await press('Elimina: Posto 1');
    await confirm('Elimina');
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
    expect(await kept()).toEqual([['auto', '2027-01-06']]);
    expect(status()).toBe('Salvato');
  }, 30_000);

  test('the save by hand that alone held the present: the automatic one takes its place', async () => {
    await playing();
    await pass(5);
    expect(status()).toBe('Ultimo salvataggio: 1 gen 2027');
    await byHand();
    expect(status()).toBe('Salvato');
    await press('Elimina: Posto 1');
    await confirm('Elimina');
    await waitFor(async () => expect(await kept()).toEqual([['auto', '2027-01-06']]));
    await waitFor(() => expect(status()).toBe('Salvato'));
  });

  test('a save of a game open in another tab is refused', async () => {
    const g = await stored('Prova', ['auto', 1]);
    const other = (await holdGame(g.id))!;
    render(<App />);
    await press(/^Salvataggi/);
    await press('Elimina: Posto 1');
    await press('Elimina', await dialog());
    expect((await within(await dialog()).findByRole('alert')).textContent).toBe(text.errors.openElsewhere);
    expect(await listSaves(g.id)).toHaveLength(2);
    other.release();
  });

  test('the game itself, if the browser refuses: says so and goes on', async () => {
    await playing();
    const { client, gameId } = state();
    const refused = vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(() => {
      throw new DOMException('no', 'UnknownError');
    });
    await press('Elimina la partita');
    await press('Elimina tutto', await dialog());
    expect(await within(await dialog()).findByRole('alert')).toBeTruthy();
    refused.mockRestore();
    expect(state()).toMatchObject({ client, gameId, screen: 'games' });
    expect(await listSaves(gameId!)).toHaveLength(1);
    // And it still saves itself.
    await press('Annulla', await dialog());
    await pass(5);
    await leavePage();
    await waitFor(async () => expect((await listSaves(gameId!))[0]!.dateIso).toBe('2027-01-06'));
  });

  test('the game itself, if another tab has it too: says so and keeps this copy', async () => {
    await playing();
    const { client, gameId } = state();
    const other = holdNewGame(gameId!, () => {});
    await press('Elimina la partita');
    await press('Elimina tutto', await dialog());
    expect((await within(await dialog()).findByRole('alert')).textContent).toBe(text.errors.openElsewhere);
    expect(state().client).toBe(client);
    expect(await listGames()).toHaveLength(1);
    other.release();
  });
});

test('nothing can be deleted while a save is being opened', async () => {
  await playing(PLAYER);
  const { gameId } = state();
  SmallWorker.last.handler.world!.player!.gameOver = true;
  await pass(5);
  await press('Carica un salvataggio');
  const post = SmallWorker.prototype.postMessage;
  vi.spyOn(SmallWorker.prototype, 'postMessage').mockImplementation(function (this: SmallWorker, m) {
    if (m.t === 'load') setTimeout(() => post.call(this, m), 800);
    else post.call(this, m);
  });
  await press('Carica: Automatico');
  expect(state().loading).toBe(true);
  for (const name of ['Elimina: Automatico', 'Elimina la partita']) expect(button(name)).toHaveProperty('disabled', true);
  // Nor by any other way.
  expect(await state().deleteSave(gameId!, 'auto')).toBe('loading');
  expect(await state().deleteGame(gameId!)).toBe('loading');
  await waitFor(() => expect(state().loading).toBe(false), { timeout: 3000 });
  expect((await listSaves(gameId!)).map((s) => s.slot)).toEqual(['auto']);
  expect(state().header?.gameOver).toBe(false);
});

describe('when the list cannot be read', () => {
  const failToRead = (method: 'getAll' | 'index') =>
    vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(() => {
      throw new DOMException('no', 'InvalidStateError');
    });

  test('the games on show stay, and Ctrl+S replaces nothing', async () => {
    const g = await stored('Prova', [1, 2]);
    render(<App />);
    await press('Continua');
    await waitFor(() => expect(state().gameId).toBe(g.id));
    const failing = failToRead('getAll');
    await act(refreshLibrary);
    failing.mockRestore();
    expect(useLibrary.getState().games).toHaveLength(1);
    expect(useLibrary.getState().problem).toBe('listFailed');
    await act(async () => void fireEvent.keyDown(window, { key: 's', ctrlKey: true }));
    await waitFor(async () => expect((await listSaves(g.id)).map((s) => s.slot)).toEqual([1, 2, 3]));
    expect((await listSaves(g.id)).map((s) => s.label)).toEqual(['nota 1', 'nota 2', '']);
  });

  test('Ctrl+S refuses if it cannot tell which places are free', async () => {
    await playing();
    const { gameId } = state();
    const failing = failToRead('index');
    await act(() => state().quickSave());
    failing.mockRestore();
    expect((await screen.findByTestId('save-trouble')).textContent).toContain(text.errors.slotsUnreadable);
    expect((await listSaves(gameId!)).map((s) => s.slot)).toEqual(['auto']);
  });

  test('the first screen says that the games are not lost', async () => {
    await stored('Prova');
    const failing = failToRead('getAll');
    render(<App />);
    expect(await screen.findByText(text.errors.listFailed)).toBeTruthy();
    failing.mockRestore();
  });

  test('Partite says so inside a running game too, if it never could', async () => {
    const failing = failToRead('getAll');
    render(<App />);
    await act(() => state().startGame('Prova', 7, null));
    await act(async () => state().go('games'));
    expect(await screen.findByText(text.errors.listFailed)).toBeTruthy();
    expect(screen.queryByText(text.games.none)).toBeNull();
    failing.mockRestore();
  });

  test('a place filled meanwhile is not replaced without asking', async () => {
    await playing();
    await press('Salva qui: Posto 1');
    await dialog();
    await writeSave(state().gameId!, 1, world(1, 9), 'altro');
    await press('Salva', await dialog());
    expect((await within(await dialog()).findByRole('alert')).textContent).toBe(text.errors.slotChanged);
    expect((await listSaves(state().gameId!)).find((s) => s.slot === 1)?.label).toBe('altro');
    await waitFor(async () => expect((await dialog()).textContent).toContain('Sostituire il posto 1?'));
  });
});

describe('two games in a row', () => {
  test('a tab that answers late about the game being opened does not touch the running one', async () => {
    const b = await stored('Altra');
    await playing();
    const { gameId } = state();
    const asleep = new BroadcastChannel(`venture-game/${b.id}`);
    asleep.onmessage = (e) => {
      const { from } = (e as MessageEvent<{ from: string }>).data;
      setTimeout(() => asleep.postMessage({ t: 'held', from: 'x', to: from }), 350);
    };
    const post = SmallWorker.prototype.postMessage;
    vi.spyOn(SmallWorker.prototype, 'postMessage').mockImplementation(function (this: SmallWorker, m) {
      if (m.t === 'load') setTimeout(() => post.call(this, m), 300);
      else post.call(this, m);
    });
    expect(await act(() => state().loadSave(b.id, 'auto'))).toBe('openElsewhere');
    asleep.close();
    expect(state()).toMatchObject({ gameId, isTaken: false });
    // The first worker: that of the other game has been closed.
    await act(async () => SmallWorker.made[0]!.pass(5));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    await leavePage();
    await waitFor(async () => expect((await listSaves(gameId!))[0]!.dateIso).toBe('2027-01-06'));
  });

  test('a save by hand still under way in the first does not hold back the second', async () => {
    const b = await stored('Altra');
    await playing();
    state().client!.pack = () => new Promise(() => {});
    void state().quickSave();
    await act(() => state().loadSave(b.id, 'auto'));
    await act(() => state().quickSave());
    expect((await listSaves(b.id)).map((s) => s.slot)).toEqual(['auto', 1]);
  });

  test('a world that opens but does not answer leaves no worker behind', async () => {
    const g = await stored('Prova');
    render(<App />);
    const post = SmallWorker.prototype.postMessage;
    vi.spyOn(SmallWorker.prototype, 'postMessage').mockImplementation(function (this: SmallWorker, m) {
      if (m.t !== 'query') return post.call(this, m);
      this.onmessage?.({ data: { t: 'reply', rid: m.rid, ok: false, error: 'no' } });
    });
    expect(await act(() => state().loadSave(g.id, 'auto'))).toBe('loadFailed');
    expect(SmallWorker.last.terminated).toBe(true);
    await expect(state().loadGame('x', world())).rejects.toThrow();
    expect(SmallWorker.last.terminated).toBe(true);
  });

  test('an imported game does not take the place of the one played last', async () => {
    await stored('Giocata');
    render(<App />);
    await choose(new NodeBlob([JSON.stringify(world(1, 40))]) as unknown as Blob, 'Copia.vgsave');
    await confirm('Importa');
    expect(screen.getAllByTestId('game')).toHaveLength(2);
    expect(screen.getByTestId('resume').textContent).toContain('Giocata');
  });
});

describe('before the crisis', () => {
  /** A player whose money has gone, some days after the last automatic save. */
  async function broke() {
    render(<App />);
    await act(() => state().startGame('Prova', 7, PLAYER));
    await settled();
    const w = SmallWorker.last.handler.world!;
    transfer(w, w.playerId!, WORLD, balance(w, w.playerId!) + 100_000_00, 'seed');
    return w;
  }

  test('the last automatic save is kept in a free place, and the end leads back to it', async () => {
    const w = await broke();
    // The automatic save itself is replaced by one already in the red.
    await pass(5);
    await leavePage();
    await waitFor(async () => expect((await listSaves(state().gameId!))[0]!.dateIso).toBe('2027-01-06'));
    await pass(30);
    const kept = async () => (await listSaves(state().gameId!)).filter((s) => s.slot !== 'auto');
    await waitFor(async () => expect(await kept()).toMatchObject([{ slot: 1, label: 'Prima della crisi', dateIso: '2027-01-01' }]));
    await pass(30);
    expect(await kept()).toHaveLength(1);

    w.player!.gameOver = true;
    await pass(1);
    expect((await screen.findByTestId('game-over')).textContent).toContain('1 gen 2027');
    await press('Torna a prima della crisi');
    await waitFor(() => expect(state().header).toMatchObject({ gameOver: false, dateIso: '2027-01-01', cash: 500_000_00 }));
  });

  test('a game opened again when already in the red says that there is no way back', async () => {
    await broke();
    const { gameId } = state();
    await pass(5);
    await leavePage();
    await waitFor(async () => expect((await listSaves(gameId!))[0]!.dateIso).toBe('2027-01-06'));
    await act(() => state().loadSave(gameId!, 'auto'));
    expect(screen.getByTestId('save-status').textContent).toContain(text.save.noEarlier);
    expect(text.save.noEarlier).toBe('Il gioco non ha conservato una copia automatica precedente alla crisi');
  });

  test('a game opened again in the red says nothing if the player has a good save of their own', async () => {
    await broke();
    const { gameId } = state();
    await writeSave(gameId!, 1, world(), 'mio');
    await pass(5);
    await leavePage();
    await waitFor(async () => expect((await listSaves(gameId!))[0]!.dateIso).toBe('2027-01-06'));
    await act(refreshLibrary);
    await act(() => state().loadSave(gameId!, 'auto'));
    expect(state().header!.cash).toBeLessThan(0);
    expect(screen.getByTestId('save-status').textContent).toBe('Salvato');
  });

  test('without a free place nothing is replaced, and the player is told', async () => {
    await broke();
    const { gameId } = state();
    for (const n of [1, 2, 3, 4, 5] as const) await writeSave(gameId!, n, world(), `nota ${n}`);
    await pass(33);
    await waitFor(() => expect(screen.getByTestId('save-status').textContent).toContain(text.save.noPlace));
    expect((await listSaves(gameId!)).slice(1).map((s) => s.label)).toEqual([1, 2, 3, 4, 5].map((n) => `nota ${n}`));
  }, 30_000);
});

describe('trouble', () => {
  test('the end is told on the screen of the games too', async () => {
    await playing(PLAYER);
    SmallWorker.last.handler.world!.player!.gameOver = true;
    await pass(5);
    expect(await screen.findByTestId('game-over')).toBeTruthy();
    await press('Carica un salvataggio');
    await screen.findByTestId('slot-auto');
  });

  test('Ctrl+S after the end replaces nothing, and shows the games', async () => {
    render(<App />);
    await act(() => state().startGame('Prova', 7, PLAYER));
    await settled();
    await act(() => state().quickSave());
    SmallWorker.last.handler.world!.player!.gameOver = true;
    await pass(5);
    await screen.findByTestId('game-over');
    await act(async () => void fireEvent.keyDown(window, { key: 's', ctrlKey: true }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    expect((await listSaves(state().gameId!)).find((s) => s.slot === 1)?.dateIso).toBe('2027-01-01');
    expect(state().screen).toBe('games');
  });

  test('without space the game goes on, says so, and recovers', async () => {
    await playing();
    const full = fillStorage();
    await pass(100);
    await leavePage();
    const trouble = await screen.findByTestId('save-trouble');
    expect(trouble.textContent).toContain(text.errors.storageFull);
    expect(screen.getByTestId('save-status').textContent).toBe('Non salvato');
    expect((await readSave(state().gameId!, 'auto')).day).toBe((await importedDay('2027-01-01')));
    await pass(1);
    expect(state().crash).toBeNull();
    full.mockRestore();
    await pass(100);
    await leavePage();
    await waitFor(() => expect(screen.queryByTestId('save-trouble')).toBeNull());
    expect(screen.getByTestId('save-status').textContent).toBe('Salvato');
  });
  const importedDay = async (iso: string) => Date.parse(iso) / 86_400_000 - Date.parse('2027-01-01') / 86_400_000 + world().day;

  test('without storage the game can be played, exported and imported', async () => {
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    render(<App />);
    expect(await screen.findByText(text.errors.storageUnavailable)).toBeTruthy();
    await act(() => state().startGame('Prova', 7, PLAYER));
    const trouble = await screen.findByTestId('save-trouble');
    expect(trouble.textContent).toContain(text.errors.storageUnavailable);
    await pass(5);
    await press('Esporta la partita', trouble);
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect((await importFromFile(downloads[0]!)).playerId).not.toBeNull();

    await act(async () => state().leaveGame('title'));
    await choose(downloads[0]!, downloads[0]!.name);
    expect((await dialog()).textContent).toContain('la apro subito');
    await press('Apri', await dialog());
    await waitFor(() => expect(state()).toMatchObject({ gameName: 'Prova', hasPlayer: true, gameId: null }));
    expect(today()).toBe('2027-01-06');
  });

  test('after a crash the last good save stays, and can be loaded', async () => {
    await playing();
    await pass(5);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 });
    await act(async () => SmallWorker.last.crash());
    vi.useRealTimers();
    await act(async () => void window.dispatchEvent(new Event('pagehide')));
    expect(state().crash).not.toBeNull();
    expect(button('Salva')).toHaveProperty('disabled', true);
    expect(screen.queryByRole('button', { name: 'Esporta la partita in corso' })).toBeNull();
    const before = SmallWorker.last;
    await press('Carica l’ultimo salvataggio');
    await waitFor(() => expect(state().crash).toBeNull());
    expect(today()).toBe('2027-01-01');
    expect(before.terminated).toBe(true);
    await pass(3);
    expect(today()).toBe('2027-01-04');
  });

  test('after the end a save can be loaded, and the automatic one is from before it', async () => {
    render(<App />);
    await act(() => state().startGame('Prova', 7, PLAYER));
    await settled();
    SmallWorker.last.handler.world!.player!.gameOver = true;
    await pass(100);
    await screen.findByTestId('game-over');
    await act(async () => void window.dispatchEvent(new Event('pagehide')));
    await press('Carica un salvataggio');
    await screen.findByTestId('slot-auto');
    expect(slot('auto').textContent).toContain('1 gen 2027');
    // The end itself can still be kept, by hand.
    await press('Salva qui: Posto 1');
    await confirm('Salva');
    await press('Carica: Automatico');
    await waitFor(() => expect(state().header?.gameOver).toBe(false));
    expect(today()).toBe('2027-01-01');
  });
});

describe('a damaged game', () => {
  /** Everything stored of the saves, their data included. */
  const allSaves = async () => {
    const db = await openDB('venture-game');
    const saves = await db.getAll('saves');
    db.close();
    return JSON.stringify(saves.map((s) => ({ ...s, data: Buffer.from(s.data).toString('base64') })));
  };
  /** A cent too many: enough for the check before a save. */
  const damage = () => {
    const w = SmallWorker.last.handler.world!;
    w.cash[w.companyIds[0]!]! += 1;
  };
  const COPY = 'Scarica la copia danneggiata';
  const BACK = 'Torna all’ultimo salvataggio buono';
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));

  test('says so, gives a copy that cannot be imported and never touches the saves', async () => {
    await playing();
    const before = await allSaves();
    damage();
    await pass(100);
    await leavePage();
    const trouble = await screen.findByTestId('save-trouble');
    expect(trouble.textContent).toContain(text.errors.gameDamaged);
    expect(trouble.textContent).toContain('arriva al 1 gen 2027');

    await press(COPY, trouble);
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0]!.name).toBe(`Prova ${today()} DANNEGGIATA.vgsave`);
    // By hand, and after another automatic attempt.
    await act(async () => void (await state().quickSave()));
    await press('Salva qui: Posto 2');
    await press('Salva', await dialog());
    await waitFor(async () => expect((await dialog()).textContent).toContain(text.errors.gameDamaged));
    await press('Annulla', await dialog());
    await leavePage();
    expect(await allSaves()).toBe(before);

    const games = (await listGames()).length;
    await choose(downloads[0]!, downloads[0]!.name);
    expect(await screen.findByText(text.errors.saveDamaged)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await listGames()).toHaveLength(games);
    expect(await allSaves()).toBe(before);
  });

  test('goes back to the last good save once the player has confirmed', async () => {
    await playing();
    damage();
    await pass(100);
    await leavePage();
    await press(BACK, await screen.findByTestId('save-trouble'));
    expect((await dialog()).textContent).toContain('progressi non salvati');
    await confirm('Carica');
    await waitFor(() => expect(today()).toBe('2027-01-01'));
    expect(screen.queryByTestId('save-trouble')).toBeNull();
    await pass(100);
    await leavePage();
    await settled();
  });

  test('is found out by an ordinary export too, which then offers the copy', async () => {
    await playing();
    damage();
    expect(screen.queryByTestId('save-trouble')).toBeNull();
    await press('Esporta la partita in corso');
    const trouble = await screen.findByTestId('save-trouble');
    expect(screen.getAllByText(text.errors.gameDamaged, { exact: false })).toHaveLength(1);
    expect(downloads).toHaveLength(0);
    await press(COPY, trouble);
    await waitFor(() => expect(downloads).toHaveLength(1));
  });

  test('without a good save promises none', async () => {
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    render(<App />);
    await act(() => state().startGame('Prova', 7, PLAYER));
    damage();
    await press('Esporta la partita', await screen.findByTestId('save-trouble'));
    await waitFor(() => expect(screen.getByTestId('save-trouble').textContent).toContain(text.save.damaged.noneGood));
    expect(screen.queryByRole('button', { name: BACK })).toBeNull();
    expect(button(COPY)).toBeTruthy();
  });

  test('with damage that only loading would find replaces no save either', async () => {
    await playing();
    const before = await allSaves();
    await pass(1);
    SmallWorker.last.handler.world!.rng.a = NaN;
    await leavePage();
    expect((await screen.findByTestId('save-trouble')).textContent).toContain(text.errors.gameDamaged);
    expect(await allSaves()).toBe(before);
  });

  test('is not what a game too large to be saved is called', async () => {
    await playing();
    const { handler } = SmallWorker.last;
    const real = handler.handle;
    handler.handle = (m) => {
      if (m.t !== 'pack') return real(m);
      SmallWorker.last.onmessage?.({ data: { t: 'reply', rid: m.rid, ok: false, error: 'x', unfit: 'tooLarge', problems: ['x'] } });
    };
    await press('Esporta la partita in corso');
    const trouble = await screen.findByTestId('save-trouble');
    expect(trouble.textContent).toContain(text.errors.gameTooLarge);
    expect(trouble.textContent).not.toMatch(/danneggiat/);
    expect(button(BACK, trouble)).toBeTruthy();
    await press('Scarica una copia', trouble);
    await waitFor(() => expect(downloads).toHaveLength(1));
  });

  test('says so when the simulation does not answer any more, and going back works', async () => {
    await playing();
    damage();
    await pass(100);
    await leavePage();
    const trouble = await screen.findByTestId('save-trouble');
    const { handler } = SmallWorker.last;
    handler.handle = () => {};
    // A save that will never end must not keep the player from going back.
    act(() => state().autosave!.acted());
    await act(async () => void window.dispatchEvent(new Event('pagehide')));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fireEvent.click(button(COPY, trouble));
    await act(() => vi.advanceTimersByTimeAsync(89_000));
    expect(button('Preparo la copia…')).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    vi.useRealTimers();
    const crash = screen.getByRole('alert');
    expect(crash.textContent).toContain(text.save.damaged.noAnswer);
    expect(downloads).toHaveLength(0);
    await press('Carica l’ultimo salvataggio');
    await waitFor(() => expect(state().crash).toBeNull());
    expect(today()).toBe('2027-01-01');
  });

  test('that is open in another tab too says why there is no going back from here', async () => {
    await playing();
    damage();
    await pass(100);
    await leavePage();
    const trouble = await screen.findByTestId('save-trouble');
    act(() => useStore.setState({ isTaken: true }));
    expect(trouble.textContent).toContain(text.save.damaged.elsewhere);
    expect(screen.queryByRole('button', { name: BACK })).toBeNull();
  });

  test('says that there is no good save only once it knows', async () => {
    await playing();
    act(() => {
      useLibrary.setState({ games: null, saves: {} });
      useStore.setState({ saveProblem: 'gameDamaged' });
    });
    const trouble = screen.getByTestId('save-trouble');
    expect(trouble.textContent).not.toContain(text.save.damaged.noneGood);
    act(() => useLibrary.setState({ games: [] }));
    expect(trouble.textContent).toContain(text.save.damaged.noneGood);
  });

  test('can be taken out after a crash and after the end', async () => {
    await playing();
    await act(async () => SmallWorker.last.crash());
    const crash = await screen.findByRole('alert');
    expect(crash.textContent).toContain('arriva al 1 gen 2027');
    expect(crash.textContent).toContain(text.save.damaged.copyWhy);
    await press(COPY, crash);
    await waitFor(() => expect(downloads).toHaveLength(1));

    await act(() => state().startGame('Altra', 7, PLAYER));
    await settled();
    SmallWorker.last.handler.world!.player!.gameOver = true;
    damage();
    await pass(1);
    await press('Carica un salvataggio');
    await press('Esporta la partita in corso');
    await press(COPY, await screen.findByTestId('save-trouble'));
    await waitFor(() => expect(downloads).toHaveLength(2));
  });
});
