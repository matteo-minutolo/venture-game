// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { loadDataPack } from '../../src/engine/datapack';
import type { DealsView, OverviewView, PortfolioRow } from '../../src/engine/viewTypes';
import { fmtMoney } from '../../src/i18n/format';
import { it as text } from '../../src/i18n/it';
import { App } from '../../src/ui/App';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { useCreation } from '../../src/ui/screens/NewGame';
import { useStore } from '../../src/ui/store';
import type { Screen } from '../../src/ui/store';
import { FakeWorker, HEADER, RULES, character, giveSize, news, round } from './helpers';

const initial = useStore.getState();
const NOTHING: DealsView = { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] };
const QUIET: OverviewView = { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] };

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rankings: { rows: [], me: null, total: 0 }, rules: RULES,
    character: character(), deals: NOTHING, portfolio: [], overview: QUIET,
  };
  giveSize(400);
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const press = (name: string) => act(async () => fireEvent.click(screen.getByRole('button', { name })));
const write = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;

/** A game with a player, on the given screen. */
async function play(at?: Screen) {
  render(<App />);
  await act(() => useStore.getState().startGame('Prova', 7, ANNA));
  if (at !== undefined) await act(async () => useStore.getState().go(at));
}

describe('a new game', () => {
  beforeAll(useCreation.load);
  const openWorlds = async () => {
    render(<App />);
    // Once the browser has been asked for the stored games.
    await screen.findByRole('button', { name: 'Nuova partita' });
    await press('Nuova partita');
  };

  test('each start says what it gives, from the parameters of the game', async () => {
    await openWorlds();
    await press('Avanti');
    const { creation: { families, ready } } = loadDataPack(rawFittizioIt).params;
    for (const start of ['modest', 'medium', 'large'] as const) {
      expect(screen.getByTestId(`start-${start}`).textContent).toContain(fmtMoney(families[ready[start].family].cash));
    }
  }, 30_000);

  test('begins with the character, then opens on the overview', async () => {
    await openWorlds();
    write('Numero del mondo', '77');
    await press('Avanti');
    write('Nome', ' Anna ');
    write('Cognome', 'Bruni');
    await press('Donna');
    write('Età', '44');
    fireEvent.click(within(screen.getByTestId('start-large')).getByRole('radio'));
    expect(FakeWorker.made).toEqual([]);
    await press('Inizia subito');
    expect(FakeWorker.made[0]!.posted[0]).toMatchObject({
      t: 'new', options: { seed: 77 }, player: { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 44, start: 'large', character: { family: 'famous' } },
    });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Panoramica');
    const nav = within(screen.getByRole('navigation')).getAllByRole('link').map((a) => a.textContent);
    expect(nav).toEqual([
      'Panoramica', 'Portafoglio', 'Gruppo', 'Mercato', 'Settori', 'Operazioni', 'Decisioni', 'Notizie', 'Classifiche', 'Personaggio', 'Famiglia', 'Carriera',
      'Persone', 'Partite',
    ]);
  }, 30_000);

  test('does not begin in a world whose number is no number', async () => {
    await openWorlds();
    write('Numero del mondo', 'otto');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Avanti' }).disabled).toBe(true);
    expect(screen.getByText('Scrivi un numero intero, al massimo di 9 cifre.')).toBeTruthy();
  });

  test('can still be only watched', async () => {
    await openWorlds();
    await press('Osserva soltanto');
    await press('Inizia');
    expect(FakeWorker.made[0]!.posted[0]).toMatchObject({ t: 'new', player: null });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Mercato');
    expect(screen.queryByTestId('cash')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Portafoglio' })).toBeNull();
  });
});

test('the top bar shows cash, net worth as a range, and the red flag', async () => {
  await play();
  const header = (change: object) => act(async () => useStore.setState({ header: { ...HEADER, ...change } }));
  await header({ cash: 500_000_00, netWorth: { low: 900_000_00, high: 1_600_000_00, exact: false } });
  expect(screen.getByTestId('cash').textContent).toBe('€\u00a0500.000');
  expect(screen.getByTestId('net-worth').textContent).toBe('stima€\u00a00,9–1,6\u00a0mln');
  expect(screen.getByRole('link', { name: '0 decisioni in attesa' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'In rosso' })).toBeNull();
  await header({ cash: -1_00 });
  expect(screen.getByRole('link', { name: 'In rosso' })).toBeTruthy();
});

test('the net worth over time is only roughly known while it rests on estimates', async () => {
  const netWorthSeries = [
    { dateIso: '2027-01-01', value: 500_000_00 }, { dateIso: '2027-02-01', value: 1_234_567_00 },
  ];
  FakeWorker.answers.overview = { ...QUIET, netWorthSeries };
  const readout = () => document.querySelector('.chart-readout strong')!.textContent;
  await play();
  expect(readout()).toBe('€\u00a01.234.567');
  cleanup();
  FakeWorker.answers.character = character({ netWorth: { low: 1_000_000_00, high: 1_500_000_00, exact: false } });
  await play();
  expect(readout()).toBe('stima~€\u00a01.200.000');
});

test('the bids that await an answer are counted next to Operazioni', async () => {
  await play();
  const deals = () => within(screen.getByRole('navigation')).getByRole('link', { name: /^Operazioni/ }).textContent;
  await act(async () => useStore.setState({ header: { ...HEADER, pendingBidIds: [] } }));
  expect(deals()).toBe('Operazioni');
  await act(async () => useStore.setState({ header: { ...HEADER, pendingBidIds: [7, 8] } }));
  expect(deals()).toBe('Operazioni2');
});

test('with cash again, but months in the red still counted, the flag says that it is not over', async () => {
  FakeWorker.answers.character = character({ negativeMonths: 1 });
  await play();
  await act(async () => useStore.setState({ header: { ...HEADER, cash: 50_00 } }));
  expect(screen.getByRole('link', { name: 'Allarme cassa' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'In rosso' })).toBeNull();
  await act(async () => useStore.setState({ header: { ...HEADER, cash: -50_00 } }));
  expect(screen.getByRole('link', { name: 'In rosso' })).toBeTruthy();
});

test('the overview says how close a forced sale is', async () => {
  const cases: [Partial<Parameters<typeof character>[0]>, string][] = [
    [{ cash: -50_00, negativeMonths: 0 }, 'dopo 3 fine mese in rosso'],
    [{ cash: -50_00, negativeMonths: 1 }, 'per 1 fine mese su 3'],
    [{ cash: -50_00, negativeMonths: 2 }, 'Alla prossima fine mese il gioco vende'],
    [{ cash: -50_00, negativeMonths: 4 }, 'arrivi a 12 fine mese in rosso'],
    [{ cash: 50_00, negativeMonths: 1 }, 'ora la cassa è positiva'],
  ];
  const alfa: PortfolioRow = {
    companyId: 20, name: 'Alfa', sectorId: 'software', stage: 'seed', listed: false, stake: 0.1, shares: 10,
    cost: 1_00, heldSinceIso: '2026-01-01', heldDays: 365, dividends: 0, costDays: 365, locked: null,
    value: { low: 1_00, high: 2_00, exact: false }, gainPct: { low: 0, high: 1, exact: false },
  };
  FakeWorker.answers.portfolio = [alfa];
  for (const [change, expected] of cases) {
    FakeWorker.answers.character = character(change);
    await play();
    expect(screen.getByRole('alert').textContent, expected).toContain(expected);
    cleanup();
  }
  FakeWorker.answers.character = character();
  await play();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('a subscription can be withdrawn from the list, without opening the company', async () => {
  FakeWorker.answers.deals = { ...NOTHING, mySubscriptions: [round({ myCommitment: 5_000_00 })] };
  await play('deals');
  await press('Tue sottoscrizioni (1)');
  await act(async () => useStore.setState({ header: { ...HEADER, cash: 1_000_00 } }));
  await press('Ritira');
  expect(screen.getByRole('dialog').textContent).toContain('Cassa dopo€\u00a06.000');
  expect(screen.getByRole('dialog').textContent).toContain('€\u00a05.000');
  await press('Conferma');
  const sent = FakeWorker.made[0]!.posted.flatMap((m) => (m.t === 'command' ? [m.cmd] : []));
  expect(sent).toEqual([{ c: 'cancelSubscription', roundId: 5 }]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(useStore.getState().screen).toBe('deals');
});

test('the portfolio shows gains as ranges and sums them up', async () => {
  const row = (change: Partial<PortfolioRow>): PortfolioRow => ({
    companyId: 20, name: 'Alfa', sectorId: 'software', stage: 'seed', listed: false, stake: 0.0123,
    shares: 1_000, cost: 10_000_00, heldSinceIso: '2026-01-01', heldDays: 365, dividends: 0, costDays: 365, locked: null,
    value: { low: 8_800_00, high: 10_800_00, exact: false },
    gainPct: { low: -0.12, high: 0.08, exact: false }, ...change,
  });
  const beta = row({
    companyId: 21, name: 'Beta', listed: true, cost: 1_000_00,
    value: { low: 1_500_00, high: 1_500_00, exact: true }, gainPct: { low: 0.5, high: 0.5, exact: true },
  });
  FakeWorker.answers.portfolio = [beta, row({})];
  await play('portfolio');
  const [first, second] = screen.getAllByRole('row').slice(1).map((r) => r.textContent);
  expect(first).toContain('Alfa');
  expect(first).toContain('−12% – +8%');
  expect(second).toContain('+50,0%');
  // What each share cost on average: € 10,000 for 1,000 shares, € 1,000 for 1,000.
  expect(screen.getByRole('columnheader', { name: 'Per azione' })).toBeTruthy();
  expect(first).toContain('€\u00a010.000€\u00a010');
  expect(second).toContain('€\u00a01.000€\u00a01');
  expect(screen.getByTestId('portfolio-table').querySelector('.figures')!.textContent).toContain('€\u00a011.000');
});

test('the lifestyle is changed after a confirmation that says the cost, with all that the family takes', async () => {
  FakeWorker.answers.character = character({ salaryM: 8_500_00, livingM: 11_300_00, livingAtM: [7_000_00, 11_300_00, 24_000_00] });
  await play('character');
  await act(async () => fireEvent.click(screen.getAllByRole('button', { name: 'Scegli' })[0]!));
  const said = screen.getByRole('dialog').textContent!.replaceAll('\u00a0', ' ');
  for (const text of ['spendi € 7.000 al mese', 'Spese di adesso€ 11.300', 'Spese nuove€ 7.000', 'Bilancio del mese, dopo€ 1.500']) expect(said).toContain(text);
  await press('Conferma');
  expect(FakeWorker.made[0]!.posted).toContainEqual({ t: 'command', rid: expect.any(Number), cmd: { c: 'setLifestyle', level: 0 } });
});

test('when the game is over a notice takes the place of everything, and leads to a new game', async () => {
  await play();
  act(() => useStore.setState({ header: { ...HEADER, gameOver: true } }));
  expect(screen.getByTestId('game-over').textContent).toContain('Bancarotta');
  expect(screen.queryByRole('navigation')).toBeNull();
  await press('Nuova partita');
  expect(FakeWorker.made[0]!.terminated).toBe(true);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(text.newGame.title);
});

test('news about the player say what happened to their money', () => {
  const line = (n: Parameters<typeof news>) => {
    const { container, unmount } = render(<NewsLine news={news(...n)} />);
    const written = container.textContent;
    unmount();
    return written;
  };
  expect(line(['playerTrade', { data: { side: 'sell', shares: 1_000, pricePerShare: 9_50 } }]))
    .toBe('Vendi 1.000 azioni di Alfa a €\u00a09,50 per azione.');
  expect(line(['pendingCancelled', { data: { what: 'offer', reason: 'refused', amount: 4_750_00 } }]))
    .toBe('Il socio rifiuta la tua offerta per Alfa: ti tornano €\u00a04.750. Di solito è perché il prezzo era troppo basso per lui, oppure perché è un fondatore e gli sarebbe rimasto meno del 10% dell’azienda.');
  const allotted = (shares: number, paid: number, refunded: number) =>
    line(['playerAllotment', { data: { shares, paid, refunded } }]);
  expect(allotted(100, 500_00, 0)).toBe('Ricevi 100 azioni di Alfa per €\u00a0500.');
  expect(allotted(1, 5_00, 95_00)).toBe('Ricevi 1 azione di Alfa per €\u00a05: ti tornano €\u00a095.');
  expect(allotted(0, 0, 100_00)).toBe('Non ricevi azioni di Alfa: ti tornano €\u00a0100.');
  expect(line(['playerDividend', { data: { gross: 100_00, tax: 26_00, net: 74_00 } }]))
    .toBe('Ricevi da Alfa €\u00a074 di dividendi, tolte le imposte.');
  const year = { year: 2031, net: 74_00, tax: 26_00, bought: 500_00, sold: 0 };
  expect(line(['playerYear', { data: year }]))
    .toBe('Il tuo 2031 in Alfa: dividendi €\u00a074, tolte le imposte (€\u00a026), acquisti per €\u00a0500.');
  expect(line(['playerYear', { data: { ...year, net: 0, tax: 0, bought: 0, sold: 90_00 } }]))
    .toBe('Il tuo 2031 in Alfa: vendite per €\u00a090.');
  expect(line(['playerYear', { data: { year: 2031, sold: 90_00, forced: 40_00 } }]))
    .toBe('Il tuo 2031 in Alfa: vendite per €\u00a090, vendite forzate per €\u00a040.');
  expect(line(['split', { data: { name: 'Alfa', ratio: 100 } }]))
    .toBe('Alfa divide le sue azioni: ognuna di quelle che avevi ora sono 100, e ognuna vale in proporzione di meno. Quello che possiedi non cambia.');
  const forced = (covers?: string) =>
    line(['playerForcedSale', { data: { shares: 10, amount: 100_00, ...(covers !== undefined && { covers }) } }]);
  const sold = 'Eri in rosso: il gioco vende al posto tuo 10 azioni di Alfa, per €\u00a0100.';
  expect(forced()).toBe(sold);
  expect(forced('part')).toBe(`${sold} Non basta ancora: sei sempre in rosso.`);
  expect(forced('hole')).toBe(`${sold} Così non sei più in rosso, ma ti resta poca liquidità.`);
  expect(forced('months')).toBe(`${sold} Così non torni subito in rosso.`);
  expect(line(['pendingCancelled', { data: { what: 'listing', reason: 'outOfCash', shares: 1 } }]))
    .toBe('Eri in rosso: la messa in vendita di 1 azione di Alfa è annullata.');
});

