// @vitest-environment jsdom
/** The profile at the top of the page of a company. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { OverviewView, ProfileView, StoryItem } from '../../src/engine/viewTypes';
import { App } from '../../src/ui/App';
import { useStore } from '../../src/ui/store';
import { forgetRemembered } from '../../src/ui/useRemembered';
import { FakeWorker, HEADER, RULES, character, companyView, giveSize } from './helpers';

const initial = useStore.getState();
const QUIET: OverviewView = { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] };
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;

const item = (dateIso: string, kind: StoryItem['kind'], change: Partial<StoryItem> = {}): StoryItem =>
  ({ dateIso, kind, label: null, ordinal: null, name: null, companyId: null, ...change });

function profile(change: Partial<ProfileView> = {}): ProfileView {
  return {
    id: 20, status: 'live', name: 'Alfa', sectorId: 'industria', foundedYear: 2011, town: 'Brescia',
    founders: ['Maria Rossi'],
    line: {
      does: 'produce valvole per impianti idraulici', did: 'produceva valvole per impianti idraulici',
      clients: 'grossisti e installatori', from: 'dalla vendita a catalogo',
    },
    starting: false, stage: 'growth', listed: false, listedYear: null, size: 'small', ageYears: 16, fate: null, endedYear: null,
    acquirer: null, variant: 0,
    story: [
      item('2011-03-02', 'founded'), item('2014-05-10', 'round', { label: 'seed', ordinal: 2 }),
      item('2020-09-01', 'bought', { name: 'Gamma', companyId: 31 }),
    ],
    ...change,
  };
}

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.header = HEADER;
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rules: RULES, character: character(),
    portfolio: [], overview: QUIET, company: companyView(), profile: profile(),
    deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] },
    decisions: { open: [], board: [], asked: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true },
  };
  giveSize(400);
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  forgetRemembered();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

async function open(companyId = 20) {
  render(<App />);
  await act(() => useStore.getState().startGame('Prova', 7, ANNA));
  await act(async () => useStore.getState().go('company', { companyId }));
  await act(async () => new Promise((done) => setTimeout(done)));
}

test('the page of a company tells who it is, then its story, before its chart and the rest', async () => {
  await open();
  const box = screen.getByTestId('profile');
  expect(within(box).getByRole('heading', { name: 'Profilo' })).toBeTruthy();
  expect(screen.getByTestId('profile-summary').textContent).toBe(
    'Alfa nasce a Brescia nel 2011, per iniziativa di Maria Rossi. Produce valvole per impianti idraulici. '
    + 'I clienti sono soprattutto grossisti e installatori; il grosso dei ricavi arriva dalla vendita a catalogo. '
    + 'Oggi è una piccola azienda in piena espansione, e non è in borsa.',
  );
  expect(within(box).getByRole('heading', { name: 'Storia' })).toBeTruthy();
  expect([...screen.getByTestId('story').querySelectorAll('li')].map((li) => li.textContent)).toEqual([
    'mar 2011Nasce a Brescia, fondata da Maria Rossi.',
    'mag 2014Chiude il suo 2° aumento di capitale.',
    'set 2020Acquisisce Gamma.',
  ]);
  // It is the first thing in the wide column, before the chart; what the player can do stays beside it.
  expect(document.querySelector('.company-grid > div > .whole')!.firstElementChild).toBe(box);
  expect(document.querySelector('.company-grid > div')!.firstElementChild).toBe(box.parentElement);
  const chart = screen.getByRole('heading', { name: 'Andamento' });
  expect(box.compareDocumentPosition(chart) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // The company it bought has a page of its own.
  fireEvent.click(within(box).getByRole('link', { name: 'Gamma' }));
  expect(useStore.getState()).toMatchObject({ screen: 'company', params: { companyId: 31 } });
});

test('a long story shows the foundation and the latest facts, and the rest on request', async () => {
  const years = Array.from({ length: 9 }, (_, i) => item(`${2012 + i}-06-01`, 'doubled'));
  FakeWorker.answers.profile = profile({ story: [item('2011-03-02', 'founded'), ...years, item('2024-01-15', 'ipo')] });
  await open();
  const lines = () => [...screen.getByTestId('story').querySelectorAll('li:not(.story-gap)')].map((li) => li.textContent);
  expect(lines()).toHaveLength(6);
  expect(lines()[0]).toContain('Nasce a Brescia');
  expect(lines().at(-1)).toBe('gen 2024Si quota in borsa.');
  const more = screen.getByRole('button', { name: 'Mostra tutta la storia (11)' });
  expect(more.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(more);
  expect(lines()).toHaveLength(11);
  fireEvent.click(screen.getByRole('button', { name: 'Mostra solo gli ultimi fatti' }));
  expect(lines()).toHaveLength(6);
});

test('a company that is no more keeps its profile, told in the past', async () => {
  const tombstone = { id: 20, name: 'Alfa', sectorId: 'industria', foundedDay: 0, endedDay: 4000, fate: 'bankrupt' as const };
  FakeWorker.answers.company = companyView({ status: 'ended', row: null, tombstone });
  FakeWorker.answers.profile = profile({
    status: 'ended', stage: null, size: null, founders: [], fate: 'bankrupt', endedYear: 2030, ageYears: 19,
    story: [item('2011-03-02', 'founded'), item('2030-04-01', 'bankrupt')],
  });
  await open();
  expect(screen.getByTestId('profile-summary').textContent)
    .toBe('Alfa era nata a Brescia nel 2011 e produceva valvole per impianti idraulici. È fallita nel 2030, dopo 19 anni di attività.');
  expect(screen.getByTestId('story').textContent).toContain('apr 2030Fallisce.');
});

test('nothing is shown in its place until the profile is known, nor that of another company', async () => {
  FakeWorker.answers.profile = undefined;
  await open();
  expect(screen.getByTestId('company-name').textContent).toBe('Alfa');
  expect(screen.queryByTestId('profile')).toBeNull();
  cleanup();
  FakeWorker.answers.profile = profile({ id: 99 });
  await open();
  expect(screen.queryByTestId('profile')).toBeNull();
});

test('the profile closes and opens again from its header, and the choice is remembered', async () => {
  await open();
  const box = screen.getByTestId('profile');
  const toggle = () => within(screen.getByTestId('profile')).getByRole('button', { name: /il profilo$/ });
  // Open at first: the button says what it would do, and names what it governs.
  expect(toggle().getAttribute('aria-expanded')).toBe('true');
  expect(toggle().getAttribute('aria-label')).toBe('Nascondi il profilo');
  const body = document.getElementById(toggle().getAttribute('aria-controls')!)!;
  expect(body.contains(screen.getByTestId('profile-summary'))).toBe(true);
  expect(body.contains(screen.getByTestId('story'))).toBe(true);
  expect(body.hidden).toBe(false);

  fireEvent.click(toggle());
  expect(toggle().getAttribute('aria-expanded')).toBe('false');
  expect(toggle().getAttribute('aria-label')).toBe('Mostra il profilo');
  // Only the header is left: the title stays, the summary and the story are hidden with the body.
  expect(body.hidden).toBe(true);
  expect(box.classList.contains('closed')).toBe(true);
  expect(within(box).getByRole('heading', { name: 'Profilo' })).toBeTruthy();
  expect(within(box).queryByRole('heading', { name: 'Storia' })).toBeNull();

  // Another company, then the whole page again: still closed.
  FakeWorker.answers.profile = profile({ id: 31, name: 'Gamma' });
  FakeWorker.answers.company = companyView({ row: { ...companyView().row!, id: 31, name: 'Gamma' } });
  await act(async () => useStore.getState().go('company', { companyId: 31 }));
  await act(async () => new Promise((done) => setTimeout(done)));
  expect(toggle().getAttribute('aria-expanded')).toBe('false');
  cleanup();
  useStore.setState(initial, true);
  await open(31);
  expect(toggle().getAttribute('aria-expanded')).toBe('false');
  expect(document.getElementById(toggle().getAttribute('aria-controls')!)!.hidden).toBe(true);

  // A real button: it opens again, and that is remembered too.
  expect(toggle().tagName).toBe('BUTTON');
  fireEvent.click(toggle());
  expect(toggle().getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByTestId('profile-summary').textContent).toContain('Gamma');
  cleanup();
  useStore.setState(initial, true);
  await open(31);
  expect(toggle().getAttribute('aria-expanded')).toBe('true');
});

test('where the browser keeps nothing, the choice still holds while the page is open', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('storage is off');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('storage is off');
  });
  await open();
  const toggle = () => within(screen.getByTestId('profile')).getByRole('button', { name: /il profilo$/ });
  expect(toggle().getAttribute('aria-expanded')).toBe('true');
  fireEvent.click(toggle());
  expect(toggle().getAttribute('aria-expanded')).toBe('false');
  cleanup();
  useStore.setState(initial, true);
  await open();
  expect(toggle().getAttribute('aria-expanded')).toBe('false');
});
