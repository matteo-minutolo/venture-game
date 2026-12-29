// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CompanyRow, DealsView, ListingView, OverviewView, RankRow, RoundOffer } from '../../src/engine/viewTypes';
import type { Round } from '../../src/engine/types';
import type { GameMeta } from '../../src/storage/saves';
import { App } from '../../src/ui/App';
import { GameList } from '../../src/ui/components/GameList';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { useLibrary } from '../../src/ui/library';
import { useStore } from '../../src/ui/store';
import type { Params, Screen } from '../../src/ui/store';
import { FakeWorker, HEADER, RULES, character, companyView, giveSize, motion, news, position, round } from './helpers';

const initial = useStore.getState();
const initialLibrary = useLibrary.getState();
const NOTHING: DealsView = { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] };
const QUIET: OverviewView = { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] };
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
const HOLDING = {
  companyId: 20, name: 'Alfa', sectorId: 'software', stage: 'seed', listed: false, stake: 0.2, shares: 20_000,
  cost: 100_000_00, heldSinceIso: '2025-01-01', heldDays: 730, dividends: 0, costDays: 730, locked: null,
  value: { low: 180_000_00, high: 220_000_00, exact: false },
  gainPct: { low: 0.8, high: 1.2, exact: false },
} as const;

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rules: RULES, character: character(),
    portfolio: [], overview: QUIET, deals: NOTHING, rankings: { rows: [], me: null, total: 0 },
  };
  giveSize(400);
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
  useLibrary.setState(initialLibrary, true);
});

async function play(at: Screen, params?: Params) {
  render(<App />);
  await act(() => useStore.getState().startGame('Prova', 7, ANNA));
  await act(async () => useStore.getState().go(at, params));
  return FakeWorker.made.at(-1)!;
}
const settle = () => act(async () => new Promise((done) => setTimeout(done)));
const press = async (name: string | RegExp) => {
  await act(async () => fireEvent.click(screen.getByRole('button', { name })));
  await settle();
};
const rows = () => screen.getAllByRole('row').slice(1).map((r) => r.textContent!);

describe('the ranking of people', () => {
  const person = (rank: number, change: Partial<RankRow> = {}): RankRow => ({
    rank, id: 100 + rank, name: `Persona ${rank}`, value: { low: 9_000_00, high: 11_000_00, exact: false },
    isPlayer: false, ...change,
  });
  const me = (rank: number) => person(rank, { name: 'Anna Bruni', isPlayer: true });

  test('marks the player among the first', async () => {
    FakeWorker.answers.rankings = { rows: [person(1), me(2)], me: me(2), total: 5210 };
    await play('rankings');
    const mine = screen.getAllByText('Tu');
    expect(mine[0]!.closest('[role="row"]')!.textContent).toContain('Anna Bruni');
    expect(mine[0]!.closest('[role="row"]')!.className).toContain('mine');
  });

  test('always says where the player stands and what is known of their wealth', async () => {
    FakeWorker.answers.rankings = { rows: [person(1)], me: me(1284), total: 5210 };
    await play('rankings');
    expect(screen.getAllByTestId('my-rank')[0]!.textContent)
      .toBe('La tua posizione: 1.284ª su 5.210stima€\u00a09–11\u00a0mila');
    cleanup();
    FakeWorker.answers.rankings = { rows: [person(1)], me: null, total: 5210 };
    await play('rankings');
    expect(screen.queryByTestId('my-rank')).toBeNull();
  });
});

describe('founders', () => {
  test('are named on the page of the company, if any is left', async () => {
    FakeWorker.answers.company = companyView({ founders: ['Ada Riva', 'Ugo Neri', 'Lia Sala'].map((name, i) => ({ id: 70 + i, name, kind: 'person' })) });
    await play('company', { companyId: 20 });
    expect(screen.getByText(/^Fondatori/).textContent).toBe('Fondatori: Ada Riva, Ugo Neri e Lia Sala');
    expect(screen.getByRole('link', { name: 'Ugo Neri' }).getAttribute('href')).toBe('#/persona/71');
    cleanup();
    FakeWorker.answers.company = companyView();
    await play('company', { companyId: 20 });
    expect(screen.queryByText(/Fondatori/)).toBeNull();
  });

  test('are named in the news of a birth', () => {
    const { container } = render(<NewsLine news={news('founded', { founders: ['Ada Riva', 'Ugo Neri'].map((name, i) => ({ id: 70 + i, name, kind: 'person' })) })} />);
    expect(container.textContent).toBe('Nasce Alfa, fondata da Ada Riva e Ugo Neri.');
  });
});

describe('a seat on a board', () => {
  test('is told as won or lost, with how many are left', () => {
    const told = (change: string, seats: number) => {
      const { container, unmount } = render(<NewsLine news={news('seatChanged', { data: { change, seats } })} />);
      const text = container.textContent;
      unmount();
      return text;
    };
    expect(told('gained', 1)).toBe('Entri nel consiglio di Alfa.');
    expect(told('gained', 2)).toBe('Hai più posti nel consiglio di Alfa: ora sono 2.');
    expect(told('lost', 1)).toBe('Hai meno posti nel consiglio di Alfa: ora sono 1.');
    expect(told('lost', 0)).toBe('Non hai più un posto nel consiglio di Alfa.');
  });
});

describe('a vote that comes to nothing', () => {
  test('is told as the shareholders’ or as the board’s, whichever it was', () => {
    const told = (body: string) => {
      const { container, unmount } = render(<NewsLine news={news('motionResolved', { data: { outcome: 'void', motion: 'dividend', body } })} />);
      const text = container.textContent;
      unmount();
      return text;
    };
    expect(told('assembly')).toBe('Decade il voto dei soci di Alfa: dividendo.');
    expect(told('board')).toBe('Decade la decisione del consiglio di Alfa: dividendo.');
  });
});

describe('who comes to a post and who leaves it', () => {
  const told = (kind: 'ceoChanged' | 'execLeft' | 'execHired' | 'courseChanged' | 'chairElected', data: Record<string, string | number>) => {
    const { container, unmount } = render(<NewsLine news={news(kind, { personId: 7, personName: 'Lia Sala', data })} />);
    const text = container.textContent;
    unmount();
    return text;
  };

  test('is told with the reason, where it is known', () => {
    expect(told('ceoChanged', { how: 'dismissed' }))
      .toBe('Alfa cambia amministratore delegato: chi c’era è stato rimosso con un voto. Arriva Lia Sala.');
    expect(told('ceoChanged', { how: 'dismissed', proposed: 'Ugo Riva' }))
      .toContain('Era stato scelto il nome di Ugo Riva, che non è più disponibile: arriva Lia Sala.');
    expect(told('ceoChanged', { how: 'retired' })).toContain('chi c’era va in pensione');
    // Not known to who looks from outside: said without a reason.
    expect(told('ceoChanged', {})).toBe('Alfa cambia amministratore delegato: arriva Lia Sala.');
    expect(told('execLeft', { area: 'finance', how: 'dismissed' }))
      .toBe('Alfa toglie l’incarico a Lia Sala, che seguiva la finanza: per chi guida l’azienda non era la persona giusta.');
    expect(told('execLeft', { area: 'commercial', how: 'resigned' })).toBe('Lia Sala dà le dimissioni da Alfa, dove seguiva le vendite.');
    expect(told('execLeft', { area: 'product' })).toBe('Lia Sala lascia Alfa, dove seguiva il prodotto.');
    expect(told('execHired', { area: 'operations' })).toBe('Alfa assume Lia Sala, che seguirà le operazioni.');
    expect(told('chairElected', {})).toBe('Il consiglio di Alfa elegge Presidente Lia Sala.');
    expect(told('courseChanged', { course: 'profit' })).toBe('Alfa cambia rotta: ora punta a fare utile.');
    // News of a game saved before the details were told keep their plain sentence.
    expect(told('execLeft', {})).toBe('Un dirigente lascia Alfa.');
    expect(told('courseChanged', {})).toBe('Alfa cambia rotta.');
  });

  test('who leaves for a company of the player’s is named, with where they go', () => {
    const to = { toId: 21, toName: 'Beta' };
    expect(told('execLeft', { area: 'product', how: 'poached', ...to })).toBe('Lia Sala lascia Alfa, dove seguiva il prodotto, e passa a Beta.');
    expect(told('ceoChanged', { how: 'poached', leftId: 9, leftName: 'Ugo Riva', ...to })).toBe('Ugo Riva lascia la guida di Alfa e passa a Beta. Arriva Lia Sala.');
  });

  test('every reason for leaving has its words', () => {
    for (const how of ['dismissed', 'laidOff', 'resigned', 'poached', 'retired', 'died']) {
      expect(told('execLeft', { area: 'finance', how }), how).not.toBe(told('execLeft', { area: 'finance' }));
    }
  });
});

describe('the number of the world', () => {
  test('can be read and copied on the page of the character', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
    await play('character');
    expect(screen.getByText('Mondo n. 2027')).toBeTruthy();
    await press('Copia il numero del mondo');
    expect(writeText).toHaveBeenCalledWith('2027');
    expect(screen.getByText('Copiato')).toBeTruthy();
  });
});

describe('the list of games', () => {
  const game = (id: string, change: Partial<GameMeta>): GameMeta => ({
    id, name: id, createdAt: 1, lastPlayedAt: 1, dateIso: '2030-01-01', netWorth: 3_021_346_00, ...change,
  });

  test('tells the number of each world, and the worth as the game does', () => {
    useLibrary.setState({
      games: [
        game('a', { seed: 2027, worth: { low: 2_900_000_00, high: 3_400_000_00, exact: false } }),
        game('b', { seed: 7, netWorth: -3_404_00, worth: { low: -3_404_00, high: -3_404_00, exact: true } }),
        // Saved before these were kept.
        game('c', {}),
        game('d', { netWorth: 0, seed: 8, worth: { low: 0, high: 0, exact: true } }),
      ],
      saves: {},
    });
    render(<GameList />);
    const [a, b, c, d] = screen.getAllByTestId('game').map((g) => g.textContent!);
    expect(a).toContain('Mondo n. 2027');
    expect(a).toContain('stima€\u00a02,9–3,4\u00a0mln');
    expect(b).toContain('−€\u00a03.404');
    expect(b).not.toMatch(/~|stima/);
    expect(c).not.toContain('Mondo');
    expect(c).toContain('stima~€\u00a03.000.000');
    expect(d).toContain('—');
  });

  test('tells a worth that is a range around zero', () => {
    useLibrary.setState({
      games: [game('a', { netWorth: 0, worth: { low: -200_000_00, high: 200_000_00, exact: false } })],
      saves: {},
    });
    render(<GameList />);
    const said = screen.getByTestId('game').textContent!;
    expect(said).toContain('stima−€\u00a0200.000\u00a0– €\u00a0200.000');
    expect(said).not.toContain('—');
  });
});

describe('what has just been put up for sale', () => {
  const listing = (id: number): ListingView => ({
    id, companyId: 20, companyName: 'Alfa', shares: 10, pricePerShare: 12_00, openedIso: '2027-01-01',
    isAboveEstimate: false, isOld: false,
  });
  test('is said to be done for a few seconds of the player’s, however fast the days go by', async () => {
    FakeWorker.answers.company = companyView({ position: position({ shares: 1_000 }) });
    await play('company', { companyId: 20 });
    fireEvent.change(screen.getByLabelText('Numero di azioni'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Prezzo per azione'), { target: { value: '12' } });
    await press('Metti in vendita');
    FakeWorker.answers.company = companyView({ position: position({ shares: 1_000, forSale: 10, listings: [listing(40)] }) });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Conferma' })));
    await act(async () => vi.advanceTimersByTime(50));
    const box = () => document.querySelector('.pending-item')!.textContent!;
    expect(box()).toMatch(/^Fatto\. In vendita/);
    await act(async () => vi.advanceTimersByTime(3_000));
    expect(box()).toMatch(/^Fatto/);
    await act(async () => vi.advanceTimersByTime(4_000));
    expect(box()).toMatch(/^In vendita/);
  });
});

describe('without holdings', () => {
  test('the warnings do not speak of selling them', async () => {
    const said: string[] = [];
    for (const negativeMonths of [0, 1, 2]) {
      FakeWorker.answers.character = character({ cash: -50_00, negativeMonths });
      await play('overview');
      said.push(screen.getByRole('alert').textContent!);
      cleanup();
    }
    for (const text of said) {
      expect(text).toContain('non hai partecipazioni da vendere');
      expect(text).toContain('è bancarotta');
      expect(text).not.toMatch(/il gioco vende|vendere azioni/);
    }
    FakeWorker.answers.portfolio = [HOLDING];
    await play('overview');
    expect(screen.getByRole('alert').textContent).toContain('il gioco vende le tue partecipazioni');
    expect(screen.getByRole('alert').textContent).toContain('vendere azioni');
  });

  test('nor does the page of the end, unless some have just been sold or are left', async () => {
    const end = async () => {
      await play('overview');
      FakeWorker.header = { ...HEADER, dateIso: '2028-06-01', gameOver: true };
      await act(async () => useStore.setState({ header: FakeWorker.header }));
      await settle();
      const said = screen.getByTestId('game-over').textContent!;
      cleanup();
      FakeWorker.header = HEADER;
      return said;
    };
    expect(await end()).toContain('non avevi partecipazioni da vendere');
    FakeWorker.answers.news = { total: 1, rows: [news('playerForcedSale', { dateIso: '2028-04-01' })] };
    expect(await end()).toContain('Il gioco ha venduto quello che poteva');
    FakeWorker.answers.news = { total: 1, rows: [news('playerForcedSale', { dateIso: '2027-01-01' })] };
    expect(await end()).toContain('non avevi partecipazioni da vendere');
    FakeWorker.answers.portfolio = [HOLDING];
    expect(await end()).toContain('Il gioco ha venduto quello che poteva');
  });
});

describe('a company the player has founded, still judged for its idea', () => {
  const why = 'quello che gli altri pensano dell’idea';

  test('the portfolio says what it counts for, as long as it is so', async () => {
    const cost = { low: 100_000_00, high: 100_000_00, exact: true };
    FakeWorker.answers.portfolio = [{ ...HOLDING, value: cost, gainPct: { low: 0, high: 0, exact: true }, byIdea: true }];
    await play('portfolio');
    expect(document.querySelector('.portfolio')!.textContent).toContain(`Alfa: i soldi in cassa e ${why}`);
    cleanup();
    FakeWorker.answers.portfolio = [HOLDING];
    await play('portfolio');
    expect(document.querySelector('.portfolio')!.textContent).not.toContain(why);
  });

  test('its page says how many might ask for its shares, and why nobody does', async () => {
    const founded = { close: 'now', mayChangeLogo: true, hire: { gives: 'maybe', startsBoard: true }, pool: { shares: 0, stake: 0 } } as const;
    FakeWorker.answers.company = companyView({ position: position({ shares: 1_000 }), founded: { ...founded, interest: { idea: 'weak', expected: 'nobody', why: 'idea' } } });
    await play('company', { companyId: 20 });
    expect(screen.getByTestId('action-panel').textContent).toContain('L’idea non convince. Per ora è difficile che qualcuno voglia comprare le tue quote. Chi compra così presto cerca un’idea più forte. Il prezzo cresce');
  });

  test('its page says so too', async () => {
    const founded = { close: 'now', mayChangeLogo: true, hire: { gives: 'maybe', startsBoard: true }, pool: { shares: 0, stake: 0 } } as const;
    FakeWorker.answers.company = companyView({ position: position({ shares: 1_000 }), founded: { ...founded, byIdea: true } });
    await play('company', { companyId: 20 });
    expect(screen.getByTestId('action-panel').textContent).toContain(why);
    cleanup();
    FakeWorker.answers.company = companyView({ position: position({ shares: 1_000 }), founded });
    await play('company', { companyId: 20 });
    expect(screen.getByTestId('action-panel').textContent).not.toContain(why);
  });
});

describe('open rounds', () => {
  const offer = (agreed: number, verdict: RoundOffer['verdict'], dearness: number): RoundOffer => ({
    agreed, verdict, dearness, estimate: { low: 900_000_00, high: 1_100_000_00, exact: false },
  });
  const [cheap, fair, dear] = [
    offer(700_000_00, 'below', 0.4), offer(1_000_000_00, 'within', 1.5), offer(1_300_000_00, 'above', 2.6),
  ];

  test('put the agreed value next to the estimate, and can be sorted by how they compare', async () => {
    FakeWorker.answers.deals = {
      ...NOTHING,
      openRounds: [
        round({ id: 1, companyId: 1, companyName: 'Cara', offer: dear }), round({ id: 2, companyId: 2, companyName: 'Giusta', offer: fair }),
        round({ id: 3, companyId: 3, companyName: 'Buona', offer: cheap }),
      ],
    };
    await play('deals');
    expect(rows()[0]).toContain('€\u00a01.300.000');
    expect(rows()[0]).toContain('€\u00a00,9–1,1\u00a0mln');
    expect(rows()[0]).toContain('sopra la tua stima');
    await press('Confronto');
    expect(rows().map((r) => r.match(/(sotto la|nella|sopra la) tua stima/)![0]))
      .toEqual(['sotto la tua stima', 'nella tua stima', 'sopra la tua stima']);
  });

  test('do the same in the market, when only they are shown', async () => {
    const row = (change: Partial<CompanyRow>): CompanyRow => ({ ...companyView().row!, ...change });
    FakeWorker.answers.companies = { total: 1, rows: [row({ offer: cheap })] };
    const worker = await play('market');
    expect(screen.queryByRole('button', { name: 'Confronto' })).toBeNull();
    await press('Aumento aperto');
    expect(rows()[0]).toContain('€\u00a0700.000');
    expect(rows()[0]).toContain('sotto la tua stima');
    await press('Confronto');
    const asked = () => worker.posted.flatMap((m) => (m.t === 'query' && m.q === 'companies' ? [m.args[1]] : [])).at(-1);
    expect(asked()).toEqual({ by: 'offer', dir: 'asc' });
    // Back to all of them, what is no longer on show cannot decide their order.
    await press('Azzera filtri');
    expect(asked()).toEqual({ by: 'valuation', dir: 'desc' });
  });

  test('say before the player subscribes that they may get less, or nothing', async () => {
    FakeWorker.answers.company = companyView({ openRound: round(), position: position() });
    await play('company', { companyId: 20 });
    expect(screen.getByTestId('action-panel').textContent).toContain(
      'Se le richieste superano l’offerta, ricevi solo una parte; se l’aumento non raggiunge metà dell’obiettivo, fallisce e riprendi i soldi.');
  });

  test.each([
    [0.7, 'il 70%'], [0.8, 'l’80%'], [0.08, 'l’8%'], [0.11, 'l’11%'], [0.075, 'il 7,5%'],
  ])('say the part below which it fails as the rules of the game have it: %s', async (roundMinFill, part) => {
    FakeWorker.answers.rules = { ...RULES, roundMinFill };
    FakeWorker.answers.company = companyView({ openRound: round(), position: position() });
    await play('company', { companyId: 20 });
    expect(screen.getByTestId('action-panel').textContent).toContain(`non raggiunge ${part} dell’obiettivo`);
  });
});

describe('an estimate that rounds to the price of the round', () => {
  const offer: RoundOffer = {
    agreed: 1_328_546_00, estimate: { low: 1_348_000_00, high: 2_300_000_00, exact: false }, verdict: 'below', dearness: 0.4,
  };
  const FINER = '€\u00a01,35–2,30\u00a0mln';

  test('has one more decimal among the operations', async () => {
    FakeWorker.answers.deals = { ...NOTHING, openRounds: [round({ offer })] };
    await play('deals');
    expect(rows()[0]).toContain(FINER);
  });

  test('has one more decimal on the market', async () => {
    const { row } = companyView();
    FakeWorker.answers.companies = { total: 1, rows: [{ ...row, valuation: offer.estimate, offer }] };
    await play('market');
    await act(async () => useStore.getState().setMarket({ filter: { openRound: true } }));
    await settle();
    expect(rows()[0]).toContain(FINER);
  });
});

test('shares for sale at too high a price, or for too long, say so', async () => {
  const listing: ListingView = {
    id: 1, companyId: 20, companyName: 'Alfa', shares: 10, pricePerShare: 12_00, openedIso: '2027-01-01',
    isAboveEstimate: false, isOld: false,
  };
  FakeWorker.answers.deals = {
    ...NOTHING,
    myListings: [listing, { ...listing, id: 2, isAboveEstimate: true }, { ...listing, id: 3, isAboveEstimate: true, isOld: true }],
  };
  await play('deals');
  await press('Tue vendite (3)');
  const [fine, high, both] = rows();
  expect(fine).not.toMatch(/stima|anno/);
  expect(high).toContain('Prezzo sopra la tua stima: difficile che qualcuno compri.');
  expect(high).not.toContain('più di un anno');
  expect(both).toContain('Prezzo sopra la tua stima');
  expect(both).toContain('In vendita da più di un anno');
});

test('an offer for the whole company says what the shares were paid and what would be gained', async () => {
  const summary = { pricePerShare: 12_00, myProceeds: 240_000_00 };
  const show = async (cost: number) => {
    FakeWorker.answers.portfolio = [{ ...HOLDING, cost }];
    FakeWorker.answers.decisions = {
      open: [motion({ kind: 'acquisition', summary })], board: [], asked: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true,
    };
    await play('decisions');
    const said = screen.getByTestId('motion-card').textContent!;
    cleanup();
    return said;
  };
  const gain = await show(100_000_00);
  expect(gain).toContain('Quanto le hai pagate€\u00a0100.000');
  expect(gain).toContain('Guadagno, prima delle imposte€\u00a0140.000');
  // 20,000 shares bought two years ago at € 5 each and sold at € 12: 140% more, 55% a year.
  expect(gain).toContain('Prezzo medio pagato€\u00a05 per azione');
  expect(gain).toContain('Sul prezzo pagato+140,0%');
  expect(gain).toContain('Rendimento annuo+54,9% l’anno');
  const loss = await show(300_000_00);
  expect(loss).toContain('Perdita€\u00a060.000');
  expect(loss).toContain('Sul prezzo pagato−20,0%');
});

describe('how grown a company is, and how many rounds it has raised', () => {
  test('are said in words that cannot be taken for each other', async () => {
    FakeWorker.answers.company = companyView({ openRound: round({ label: 'B' }), position: position() });
    await play('company', { companyId: 20 });
    expect(screen.getByText('Fase: avvio')).toBeTruthy();
    expect(screen.getByTestId('action-panel').textContent).toContain('4° aumento di capitale');
    expect(document.body.textContent).not.toMatch(/serie B/i);
  });

  test.each([
    ['roundFailed', { over: 'amount' }, 'Alfa non trova abbastanza investitori per un aumento di capitale. Può aver pesato la cifra: era più di quanto un’azienda così chiede di solito.'],
    ['roundFailed', { over: 'price' }, 'Alfa non trova abbastanza investitori per un aumento di capitale. Può aver pesato il prezzo: era sopra la tua stima.'],
    ['roundFailed', { why: 'closing' }, 'Alfa non apre l’aumento di capitale: i soci stanno votando se chiudere l’azienda.'],
    ['liquidated', { alone: 1 }, 'Hai chiuso Alfa: quello che restava in cassa è tornato a te.'],
  ] as const)('what became of a company of theirs is told in the news: %s', (kind, data, words) => {
    const { container } = render(<NewsLine news={news(kind, { data })} />);
    expect(container.textContent).toBe(words);
  });

  test('is told by number in the news too', () => {
    const say = (label: Round['label'], data = {}) => {
      const { container, unmount } = render(<NewsLine news={news('roundOpened', { data: { label, ...data } })} />);
      const line = container.textContent;
      unmount();
      return line;
    };
    expect(say('pre-seed')).toBe('Alfa apre il suo 1° aumento di capitale.');
    expect(say('A', { targetAmount: 500_000_00 })).toBe('Alfa cerca €\u00a0500.000 con il suo 3° aumento di capitale.');
    expect(say('D+')).toBe('Alfa apre un aumento di capitale successivo al 5°.');
  });
});
