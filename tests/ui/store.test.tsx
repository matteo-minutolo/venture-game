// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/ui/App';
import { useStore } from '../../src/ui/store';
import { FakeWorker, giveSize } from './helpers';

const initial = useStore.getState();

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rankings: [],
  };
  giveSize(400);
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

async function crashedGame() {
  render(<App />);
  await act(() => useStore.getState().startGame('Prova', 7, null));
  act(() => useStore.getState().setSpeed('max'));
  const worker = FakeWorker.made[0]!;
  await act(async () => worker.crash('Uncaught Error: conti sbagliati'));
  return worker;
}

const speeds = (w: FakeWorker) => w.posted.flatMap((m) => (m.t === 'speed' ? [m.speed] : []));

test('a crash stops the worker for good and says why', async () => {
  const worker = await crashedGame();
  expect(speeds(worker)).toEqual(['max', 0]);
  expect(useStore.getState().speed).toBe(0);
  expect(screen.getByRole('alert').textContent).toContain('Uncaught Error: conti sbagliati');

  fireEvent.keyDown(window, { key: '4' });
  fireEvent.keyDown(window, { key: ' ' });
  // Another error, as from the answer to the message above, does not start a loop.
  await act(async () => worker.crash('di nuovo'));
  expect(speeds(worker)).toEqual(['max', 0]);
  expect(useStore.getState().speed).toBe(0);
});

test('after a crash the player can look around, then start a new game', async () => {
  const worker = await crashedGame();
  await act(async () => fireEvent.click(screen.getByRole('link', { name: 'Notizie' })));
  expect(worker.posted.at(-1)).toMatchObject({ t: 'query', q: 'news' });
  expect(screen.getByText('0 notizie')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Nuova partita' }));
  fireEvent.click(screen.getByRole('button', { name: 'Avanti' }));
  expect(worker.terminated).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Osserva soltanto' }));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Inizia' })));
  expect(FakeWorker.made).toHaveLength(2);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(useStore.getState()).toMatchObject({ screen: 'market', speed: 0, hasRun: false, crash: null });
});
