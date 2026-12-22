// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { dayFromIso } from '../../src/engine/calendar';
import type { NewsKind } from '../../src/engine/types';
import type { CompanyView, NewsView } from '../../src/engine/viewTypes';
import { it as text } from '../../src/i18n/it';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { useStore } from '../../src/ui/store';
import { useSimQuery } from '../../src/ui/useSimQuery';
import { fakeClient, news } from './helpers';

const initial = useStore.getState();
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  useStore.setState(initial, true);
});

function sentence(n: NewsView): string | null {
  const { container, unmount } = render(<NewsLine news={n} />);
  const line = container.textContent;
  unmount();
  return line;
}

describe('NewsLine', () => {
  test('reads naturally with and without an amount', () => {
    expect(sentence(news('dividend'))).toBe('Alfa distribuisce un dividendo ai soci.');
    expect(sentence(news('dividend', { data: { total: 20_000_000_00 } })))
      .toBe('Alfa distribuisce ai soci € 20,0 mln di dividendi.');
    expect(sentence(news('roundClosed', { data: { label: 'A' } })))
      .toBe('Alfa completa un aumento di capitale (serie A).');
    expect(sentence(news('roundClosed', { data: { label: 'A', raised: 500_000_00 } })))
      .toBe('Alfa raccoglie € 500.000 con un aumento di capitale (serie A).');
  });

  test('links the acquirer only if it has a page', () => {
    const by = (isCompany: boolean) =>
      news('acquired', { acquirer: { id: 30, name: 'Beta', isCompany } });
    expect(sentence(by(true))).toBe('Beta acquisisce Alfa.');
    const { getAllByRole, rerender } = render(<NewsLine news={by(true)} />);
    expect(getAllByRole('link').map((a) => a.textContent)).toEqual(['Beta', 'Alfa']);
    rerender(<NewsLine news={by(false)} />);
    expect(getAllByRole('link').map((a) => a.textContent)).toEqual(['Alfa']);
    expect(sentence(news('acquired'))).toBe('Alfa viene acquisita.');
  });

  test('tells the result of a vote, not that the decision was carried out', () => {
    const data = { motion: 'ipo', outcome: 'passed' };
    expect(sentence(news('motionResolved', { data })))
      .toBe('I soci di Alfa hanno votato sì: quotazione in borsa.');
  });

  test('has a complete sentence for every kind, whatever is missing', () => {
    for (const kind of Object.keys(text.news.text) as NewsKind[]) {
      const line = sentence(news(kind));
      expect(line, kind).toMatch(/^[^{}]+\.$/);
      expect(line, kind).not.toContain('undefined');
    }
  });
});

test('a late answer to an old question is dropped', async () => {
  const { asked } = fakeClient();
  function Probe({ id }: { id: number }) {
    return <p>{useSimQuery<string>('company', id).answer?.value ?? 'niente'}</p>;
  }
  const { rerender } = render(<Probe id={1} />);
  rerender(<Probe id={2} />);
  expect(asked.map((a) => a.args)).toEqual([[1], [2]]);
  await act(async () => asked[1]!.answer('seconda'));
  await act(async () => asked[0]!.answer('prima'));
  expect(screen.getByText('seconda')).toBeTruthy();
});

test('while days pass, a question is asked again at most every half second', async () => {
  vi.useFakeTimers();
  const { asked, tick } = fakeClient();
  function Probe() {
    return <p>{useSimQuery<string>('header').answer?.value ?? 'niente'}</p>;
  }
  render(<Probe />);
  expect(asked).toHaveLength(1);
  await act(async () => asked[0]!.answer('a'));

  // Ten ticks a second for one second.
  for (let i = 0; i < 10; i++) {
    tick();
    await act(async () => vi.advanceTimersByTime(49));
  }
  expect(asked).toHaveLength(1);
  await act(async () => vi.advanceTimersByTime(20));
  expect(asked).toHaveLength(2);

  // No second question while one is waiting; the days passed meanwhile are caught up with after.
  for (let i = 0; i < 20; i++) {
    tick();
    await act(async () => vi.advanceTimersByTime(100));
  }
  expect(asked).toHaveLength(2);
  await act(async () => asked[1]!.answer('b'));
  await act(async () => vi.advanceTimersByTime(1));
  expect(asked).toHaveLength(3);

  // And nothing more once time stops.
  await act(async () => asked[2]!.answer('c'));
  await act(async () => vi.advanceTimersByTime(5000));
  expect(asked).toHaveLength(3);
  expect(screen.getByText('c')).toBeTruthy();
});

test('the page of an acquired company shows how it ended', async () => {
  const { asked } = fakeClient();
  render(<CompanyPage id={20} />);
  const view: CompanyView = {
    status: 'ended', row: null, ceo: null, qualityStars: null, access: 'outsider', profitY: null,
    cash: null, employees: 0, price: null, history: null, holders: [], openRound: null,
    openMotions: [], news: [],
    acquirer: { id: 30, name: 'Beta', isCompany: true },
    tombstone: {
      id: 20, name: 'Alfa', sectorId: 'software', fate: 'acquired', acquirerId: 30,
      foundedDay: dayFromIso('2020-03-01'), endedDay: dayFromIso('2029-03-14'),
    },
  };
  await act(async () => asked[0]!.answer(view));
  expect(screen.getByTestId('company-name').textContent).toBe('Alfa');
  expect(screen.getByRole('link', { name: 'Beta' }).getAttribute('href')).toBe('#/azienda/30');
  for (const shown of ['1 mar 2020', '14 mar 2029', '9 anni']) expect(screen.getByText(shown)).toBeTruthy();
});
