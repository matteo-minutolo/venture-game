// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { NewsView } from '../../src/engine/viewTypes';
import { DataTable } from '../../src/ui/components/DataTable';
import { Link } from '../../src/ui/components/Link';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { NewsScreen } from '../../src/ui/screens/NewsScreen';
import { useStore } from '../../src/ui/store';
import { fakeClient, giveSize, news } from './helpers';

const initial = useStore.getState();
beforeEach(() => giveSize(360));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

/** 60 events on 2 January, after which come (going back in time) 60 on 1 December. */
const FLOOD: NewsView[] = Array.from({ length: 120 }, (_, i) =>
  news('founded', { id: i, companyId: 100 + i, companyName: `Azienda ${i}`, dateIso: i < 60 ? '2030-01-02' : '2029-12-01' }),
);

async function openNews(rows = FLOOD) {
  const fake = fakeClient();
  const view = render(<NewsScreen />);
  await act(async () => lastNews(fake.asked)!.answer({ total: rows.length, rows }));
  return { ...fake, view };
}
/** Whether there are great families is asked too, once. */
function lastNews(asked: ReturnType<typeof fakeClient>['asked']) { return asked.filter(({ q }) => q === 'news').at(-1); }
const list = () => screen.getByRole('group', { name: 'Notizie' });
const scrollTo = (top: number) =>
  act(async () => {
    list().scrollTop = top;
    fireEvent.scroll(list());
  });

test('the day of the first news in view is always written above the list', async () => {
  await openNews();
  const day = () => screen.getByTestId('news-day').textContent;
  expect(day()).toBe('2 gen 2030');
  await scrollTo(36 * 30);
  expect(screen.queryByText('Azienda 0')).toBeNull();
  expect(day()).toBe('2 gen 2030');
  await scrollTo(36 * 59 + 10);
  expect(day()).toBe('2 gen 2030');
  await scrollTo(36 * 60);
  expect(day()).toBe('1 dic 2029');
});

test('news keep their group and place while another screen is open', async () => {
  const { asked, view } = await openNews();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Nascite' })));
  await act(async () => lastNews(asked)!.answer({ total: 120, rows: FLOOD }));
  await scrollTo(1440);
  view.unmount();

  render(<NewsScreen />);
  expect(screen.getByRole('button', { name: 'Nascite' }).getAttribute('aria-pressed')).toBe('true');
  expect(lastNews(asked)!.args[3]).toEqual(['founded']);
  await act(async () => lastNews(asked)!.answer({ total: 120, rows: FLOOD }));
  expect(list().scrollTop).toBe(1440);

  // Another group starts from its top.
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Acquisizioni' })));
  expect(list().scrollTop).toBe(0);
});

test('news that cannot be read say so', async () => {
  const { asked } = fakeClient();
  render(<NewsScreen />);
  await act(async () => asked[0]!.fail());
  expect(screen.getByText('Dati non disponibili.')).toBeTruthy();
});

/** A click of the mouse: `detail` tells it from one made with the keyboard. */
const release = (e: Element) => fireEvent.click(e, { detail: 1 });
const opened = () => useStore.getState().params.companyId;

test('a link opens what was pressed, even if it changes before the release', () => {
  const link = (id: number) => <Link to="company" params={{ companyId: id }}>nome</Link>;
  const { rerender } = render(link(1));
  const a = screen.getByRole('link');
  fireEvent.pointerDown(a);
  rerender(link(2));
  release(a);
  expect(opened()).toBe(1);
  // With the keyboard there is no press to remember.
  fireEvent.click(a, { detail: 0 });
  expect(opened()).toBe(2);
});

test('so does the link of a news item whose sentence changes', () => {
  const { rerender } = render(<NewsLine news={news('founded', { companyId: 1 })} />);
  const a = screen.getByRole('link');
  fireEvent.pointerDown(a);
  rerender(<NewsLine news={news('bankrupt', { companyId: 2 })} />);
  release(screen.getByRole('link'));
  expect(opened()).toBe(1);
});

test('a row opens what was pressed, even if rows are sorted again before the release', async () => {
  const onOpen = vi.fn();
  const table = (rows: (string | undefined)[]) => (
    <DataTable
      label="Prova"
      columns={[{ id: 'a', title: 'A', width: '1fr', cell: (r: string) => r }]}
      total={rows.length}
      rowAt={(i) => rows[i]}
      onOpen={onOpen}
    />
  );
  const { rerender } = render(table(['uno', 'due', undefined]));
  await act(async () => {}); // the table finds out its size
  const first = () => screen.getAllByRole('row')[1]!;
  fireEvent.pointerDown(first());
  rerender(table(['due', 'uno', 'tre']));
  release(first());
  expect(onOpen.mock.calls).toEqual([['uno']]);

  // A row still empty when pressed opens nothing.
  rerender(table(['due', undefined]));
  fireEvent.pointerDown(screen.getAllByRole('row')[2]!);
  rerender(table(['due', 'uno']));
  release(screen.getAllByRole('row')[2]!);
  expect(onOpen).toHaveBeenCalledTimes(1);

  expect(screen.getByRole('region', { name: 'Prova' }).tabIndex).toBe(0);
});
