// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Command } from '../../src/engine/types';
import type { BidView, DealsView, OverviewView } from '../../src/engine/viewTypes';
import { App } from '../../src/ui/App';
import { useStore } from '../../src/ui/store';
import type { Screen } from '../../src/ui/store';
import type { BidAlert, TickNotice } from '../../src/worker/protocol';
import { FakeWorker, HEADER, RULES, character, giveSize } from './helpers';

const initial = useStore.getState();
const QUIET: OverviewView = { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] };
const NOTHING: DealsView = { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] };
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
const ALFA: BidAlert = { bidId: 7, companyId: 20, companyName: 'Alfa' };
const BETA: BidAlert = { bidId: 8, companyId: 21, companyName: 'Beta' };
const WAITING = { ...HEADER, day: 1, pendingBidIds: [7, 8] };

/**
 * Fondo Uno asks for 1,000 shares of Alfa at € 12, of the 4,000 that cost the player € 10 each two
 * years ago: a tenth of the company.
 */
function bid(change: Partial<BidView> = {}): BidView {
  return {
    id: 7, companyId: 20, companyName: 'Alfa', buyerId: 30, buyerName: 'Fondo Uno', buyerKind: 'fund', shares: 1_000, free: 1_000,
    held: 4_000, cost: 40_000_00, lossCarry: 0, taxRate: 0.26, heldSinceIso: '2025-01-01', heldDays: 730, dividends: 0, costDays: 730, locked: null,
    sharesOutstanding: 40_000, pricePerShare: 12_00,
    estimate: { low: 9_00, high: 11_00, exact: false }, verdict: 'above', expiresIso: '2027-01-15', daysLeft: 14,
    ...change,
  };
}

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.header = HEADER;
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rules: RULES, character: character(),
    portfolio: [], overview: QUIET, deals: { ...NOTHING, bids: [bid()] },
    decisions: { open: [], board: [], asked: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true },
  };
  giveSize(400);
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  FakeWorker.header = HEADER;
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

async function play(at: Screen) {
  render(<App />);
  await act(() => useStore.getState().startGame('Prova', 7, ANNA));
  await act(async () => useStore.getState().go(at));
  return FakeWorker.made.at(-1)!;
}
const settle = () => act(async () => new Promise((done) => setTimeout(done)));
const press = async (name: string | RegExp) => {
  await act(async () => fireEvent.click(screen.getByRole('button', { name })));
  await settle();
};
const commands = (w: FakeWorker): Command[] => w.posted.flatMap((m) => (m.t === 'command' ? [m.cmd] : []));
const tick = (w: FakeWorker, autoPaused: boolean, notices: TickNotice[] = [], header = WAITING) =>
  act(async () => {
    FakeWorker.header = header;
    w.onmessage?.({ data: { t: 'tick', header, autoPaused, notices } });
  });
const notice = () => screen.queryByTestId('bid-notice');

test('the bids received are listed with their terms, next to what the player thinks of the price', async () => {
  await play('deals');
  await press('Offerte ricevute (1)');
  const row = screen.getByTestId('bid-row');
  for (const text of [
    'Alfa', 'Fondo Uno', '1.000', '€\u00a012', '€\u00a012.000', '€\u00a09,00–11,00', 'sopra la tua stima', '14 giorni',
  ]) {
    expect(row.textContent, text).toContain(text);
  }
  expect(within(row).getByRole('button', { name: 'Accetta l’offerta di Fondo Uno per Alfa' }).textContent).toBe('Accetta');
  expect(within(row).getByRole('button', { name: 'Rifiuta l’offerta di Fondo Uno per Alfa' }).textContent).toBe('Rifiuta');
});

test('shares that cannot be sold yet are not said to be up for sale', async () => {
  const locked = { why: 'post' as const, shares: 3_500, untilIso: '2027-09-01' };
  FakeWorker.answers.deals = { ...NOTHING, bids: [bid({ free: 500, locked })] };
  await play('deals');
  await press('Offerte ricevute (1)');
  await press('Accetta l’offerta di Fondo Uno per Alfa');
  const text = screen.getByRole('dialog').textContent;
  expect(text).toContain('Puoi venderne 500. 3.500 azioni ricevute con l’incarico: si possono vendere dal 1 set 2027.');
  expect(text).not.toContain('in vendita');
});

test('of shares partly up for sale and partly not to be sold yet, both are said', async () => {
  FakeWorker.answers.deals = { ...NOTHING, bids: [bid({ free: 0, locked: { why: 'post', shares: 3_000, untilIso: '2027-09-01' } })] };
  await play('deals');
  await press('Offerte ricevute (1)');
  await press('Accetta l’offerta di Fondo Uno per Alfa');
  expect(screen.getByRole('dialog').textContent).toContain(
    'Oggi non puoi venderne nessuna. 1.000 azioni in vendita: per darle a Fondo Uno, ritira prima la messa in vendita. 3.000 azioni ricevute',
  );
});

/** The figures of a card, by their names. */
const figuresOf = (row: HTMLElement) =>
  Object.fromEntries([...row.querySelectorAll('.fact')].map((f) => [
    f.querySelector('dt')!.textContent, f.querySelector('dd')!.textContent,
  ]));

test('a bid is set against what the shares cost: each and in all, the gain in euro, as a part and by the year', async () => {
  await play('deals');
  await press('Offerte ricevute (1)');
  const row = screen.getByTestId('bid-row');
  expect(row.textContent).toContain('Fondo Uno vuole comprare 1.000 azioni: il 25% delle tue.');
  // 1,000 shares that cost € 10 each, sold at € 12 two years later: 20% more, 9.5% a year; 26% of the gain is tax.
  expect(figuresOf(row)).toEqual({
    'Prezzo medio pagato': '€\u00a010 per azione',
    'Pagate in tutto': '€\u00a010.000',
    'Le possiedi da': '1 anno e 11 mesi',
    'Prezzo offerto': '€\u00a012 per azione',
    Incasso: '€\u00a012.000',
    'Tua stima': '€\u00a09,00–11,00 per azione',
    Guadagno: '€\u00a02.000',
    'Sul prezzo pagato': '+20,0%',
    'Rendimento annuo': '+9,5% l’anno',
    'Imposta stimata': '€\u00a0520',
    'Incasso dopo le imposte': '€\u00a011.480',
    'Dividendi già incassati': 'nessuno',
  });
  // Dividends are no part of the gain: the card says so to whoever asks.
  const help = (label: string) => [...row.querySelectorAll('dt')].find((dt) => dt.textContent === label)!.getAttribute('title');
  expect(help('Dividendi già incassati')).toContain('Non fanno parte del guadagno né del rendimento annuo');
  expect(help('Guadagno')).toContain('dividendi incassati nel frattempo non sono contati');
  expect(help('Rendimento annuo')).toContain('I dividendi incassati non sono contati');
  expect([...row.querySelectorAll('h4')].map((h) => h.textContent)).toEqual([
    'Quanto le hai pagate', 'Quanto ti offrono', 'Cosa ci guadagni',
  ]);
  expect([...row.querySelectorAll('.gain')].map((x) => x.textContent)).toEqual(['€\u00a02.000', '+20,0%', '+9,5% l’anno']);
  expect(row.querySelector('.loss')).toBeNull();
  expect(row.textContent).toContain('Se vendi 1.000 azioni te ne restano 3.000 (7,5% dell’azienda).');
  expect(row.textContent).toContain('Scade fra 14 giorni');
});

test('a bid below what the shares cost shows the loss in red, and no tax', async () => {
  FakeWorker.answers.deals = { ...NOTHING, bids: [bid({ shares: 4_000, free: 4_000, pricePerShare: 7_50, verdict: 'below' })] };
  await play('deals');
  await press('Offerte ricevute (1)');
  const row = screen.getByTestId('bid-row');
  expect(row.textContent).toContain('Fondo Uno vuole comprare tutte le tue azioni: 4.000 azioni.');
  expect(figuresOf(row)).toMatchObject({
    'Pagate in tutto': '€\u00a040.000', Incasso: '€\u00a030.000', Perdita: '€\u00a010.000', 'Sul prezzo pagato': '−25,0%',
    'Rendimento annuo': '−13,4% l’anno', 'Imposta stimata': 'nessuna', 'Incasso dopo le imposte': '€\u00a030.000',
  });
  expect([...row.querySelectorAll('h4')].at(-1)!.textContent).toBe('Cosa ci perdi');
  expect([...row.querySelectorAll('.loss')].map((x) => x.textContent)).toEqual(['€\u00a010.000', '−25,0%', '−13,4% l’anno']);
  expect(row.querySelector('.gain')).toBeNull();
  expect(row.textContent).toContain('Se vendi 4.000 azioni non ti resta nessuna azione di Alfa.');
});

test('dividends received are shown apart, and a gain that past losses cover says why it pays no tax', async () => {
  FakeWorker.answers.deals = { ...NOTHING, bids: [bid({ dividends: 1_480_00, lossCarry: 5_000_00 })] };
  await play('deals');
  await press('Offerte ricevute (1)');
  expect(figuresOf(screen.getByTestId('bid-row'))).toMatchObject({
    Guadagno: '€\u00a02.000', 'Imposta stimata': 'nessuna: la coprono le perdite passate',
    'Incasso dopo le imposte': '€\u00a012.000', 'Dividendi già incassati': '€\u00a01.480',
  });
  await press(/^Accetta/);
  const dialog = screen.getByRole('dialog');
  expect(dialog.textContent).toContain('Imposta stimatanessuna: la coprono le perdite passate');
  expect(dialog.textContent).toContain('Dividendi già incassati€\u00a01.480');
});

test('no yearly return is made up for shares bought before the game kept the day, or too lately', async () => {
  FakeWorker.answers.deals = { ...NOTHING, bids: [bid({ costDays: null }), bid({ id: 8, costDays: 40, locked: null, heldDays: 40 })] };
  await play('deals');
  await press('Offerte ricevute (2)');
  const [old, late] = screen.getAllByTestId('bid-row');
  expect(figuresOf(old!)).toMatchObject({ 'Rendimento annuo': 'non disponibile', 'Sul prezzo pagato': '+20,0%', 'Le possiedi da': '1 anno e 11 mesi' });
  expect(figuresOf(late!)).toMatchObject({ 'Rendimento annuo': 'troppo presto per dirlo', 'Le possiedi da': '1 mese' });
});

test('the figures are of the shares that can go, when some are up for sale', async () => {
  FakeWorker.answers.deals = { ...NOTHING, bids: [bid({ free: 300 })] };
  await play('deals');
  await press('Offerte ricevute (1)');
  const row = screen.getByTestId('bid-row');
  expect(figuresOf(row)).toMatchObject({ 'Pagate in tutto': '€\u00a03.000', Incasso: '€\u00a03.600', Guadagno: '€\u00a0600' });
  expect(row.textContent).toContain('I conti sono fatti su 300 azioni, quelle che puoi vendere adesso');
});

test('a high price is good news for who sells, a low one bad', async () => {
  FakeWorker.answers.deals = { ...NOTHING, bids: [bid(), bid({ id: 8, verdict: 'below' }), bid({ id: 9, verdict: 'within' })] };
  await play('deals');
  await press('Offerte ricevute (3)');
  const tones = screen.getAllByTestId('bid-row').map((r) => r.querySelector('.verdict')!.className);
  expect(tones).toEqual(['verdict verdict-good', 'verdict verdict-poor', 'verdict']);
  expect(screen.getAllByTestId('bid-row')[0]!.querySelector('.verdict')!.getAttribute('title')).toContain('conta già le stelle');
});

test('says so when there are none', async () => {
  FakeWorker.answers.deals = NOTHING;
  await play('deals');
  await press('Offerte ricevute (0)');
  expect(screen.getByText(/Nessuna offerta ricevuta/)).toBeTruthy();
});

test('accepting sells all the shares asked for unless the player writes fewer', async () => {
  const worker = await play('deals');
  await press('Offerte ricevute (1)');
  await press(/^Accetta/);
  const dialog = screen.getByRole('dialog');
  const field = within(dialog).getByLabelText('Azioni da vendere') as HTMLInputElement;
  expect(field.value).toBe('1.000');
  // € 12,000 for shares that cost € 10,000: the gain is taxed at 26%.
  for (const text of [
    'Fondo Uno', 'Incasso€\u00a012.000', 'Guadagno€\u00a02.000', 'Imposta stimata€\u00a0520',
    'Prezzo medio pagato€\u00a010 per azione', 'Pagate in tutto€\u00a010.000', 'Sul prezzo pagato+20,0%', 'Rendimento annuo+9,5% l’anno',
  ]) {
    expect(dialog.textContent, text).toContain(text);
  }
  await act(async () => fireEvent.change(field, { target: { value: '250' } }));
  expect(dialog.textContent).toContain('Incasso€\u00a03.000');
  expect(dialog.textContent).toContain('Pagate in tutto€\u00a02.500');
  await act(async () => fireEvent.change(field, { target: { value: '1001' } }));
  expect(within(dialog).getByRole('alert').textContent).toContain('1.000');
  expect((within(dialog).getByRole('button', { name: 'Vendi' }) as HTMLButtonElement).disabled).toBe(true);
  await act(async () => fireEvent.change(field, { target: { value: '250' } }));
  await press('Vendi');
  expect(commands(worker)).toEqual([{ c: 'acceptBid', bidId: 7, shares: 250 }]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByTestId('done-notice').textContent).toBe('Hai venduto 250 azioni di Alfa a Fondo Uno.');
});

test('shares up for sale cannot go to the bidder, and the dialog says why', async () => {
  FakeWorker.answers.deals = { ...NOTHING, bids: [bid({ free: 300 })] };
  const worker = await play('deals');
  await press('Offerte ricevute (1)');
  await press(/^Accetta/);
  const dialog = screen.getByRole('dialog');
  expect((within(dialog).getByLabelText('Azioni da vendere') as HTMLInputElement).value).toBe('300');
  expect(dialog.textContent).toContain('Puoi venderne 300');
  await press('Vendi');
  expect(commands(worker)).toEqual([{ c: 'acceptBid', bidId: 7, shares: 300 }]);
});

test('a refusal of the game is explained in the dialog, which stays open', async () => {
  const worker = await play('deals');
  await press('Offerte ricevute (1)');
  await press(/^Accetta/);
  const alert = () => within(screen.getByRole('dialog')).getByRole('alert').textContent;
  worker.refuse = 'notAllowed';
  await press('Vendi');
  expect(alert()).toContain('i soci stanno decidendo');
  expect(alert()).not.toContain('meno azioni');
  worker.refuse = 'buyerShort';
  await press('Vendi');
  expect(alert()).toBe('Fondo Uno non ha più i soldi per tutte queste azioni. Prova con meno azioni.');
});

test('refusing asks first, then sends the bid away', async () => {
  const worker = await play('deals');
  await press('Offerte ricevute (1)');
  await press(/^Rifiuta/);
  expect(screen.getByRole('dialog').textContent).toContain('Fondo Uno');
  await press('Conferma');
  expect(commands(worker)).toEqual([{ c: 'refuseBid', bidId: 7 }]);
});

test('time stops when a bid arrives, and a notice leads to it', async () => {
  const worker = await play('market');
  await act(async () => useStore.getState().setSpeed(30));
  await tick(worker, true, [{ kind: 'bid', bids: [ALFA] }]);
  expect(useStore.getState().speed).toBe(0);
  expect(notice()!.textContent).toContain('Hai ricevuto un’offerta per le tue azioni di Alfa');
  expect(screen.queryByTestId('decision-notice')).toBeNull();
  fireEvent.click(within(notice()!).getByRole('link', { name: 'Vedi l’offerta' }));
  expect(useStore.getState()).toMatchObject({ screen: 'deals', dealsTab: 'received' });
  expect(notice()).toBeNull();
});

test('a bid below the stake that stops time is told all the same, and several are counted', async () => {
  const worker = await play('market');
  await act(async () => useStore.getState().setSpeed(30));
  await tick(worker, false, [{ kind: 'bid', bids: [ALFA, BETA] }]);
  expect(useStore.getState().speed).toBe(30);
  expect(notice()!.textContent).toContain('Hai ricevuto 2 offerte per le tue azioni');
  // One is answered or lapses: the notice is about the other.
  await tick(worker, false, [], { ...WAITING, day: 2, pendingBidIds: [8] });
  expect(notice()!.textContent).toContain('tue azioni di Beta');
  await press('Chiudi');
  expect(notice()).toBeNull();
  await tick(worker, false, [{ kind: 'bid', bids: [ALFA] }], { ...WAITING, day: 3, pendingBidIds: [] });
  expect(notice()).toBeNull();
});

test('going on with time is an answer to the stop, not to the bid', async () => {
  const worker = await play('market');
  await act(async () => useStore.getState().setSpeed(30));
  await tick(worker, true, [{ kind: 'bid', bids: [ALFA] }]);
  await act(async () => useStore.getState().setSpeed(30));
  expect(useStore.getState().speed).toBe(30);
  expect(notice()).not.toBeNull();
});
