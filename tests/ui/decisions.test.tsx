// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Command, MotionKind, ProposableKind, ProposalBlock } from '../../src/engine/types';
import type {
  CompanyView, DecisionsView, MotionView, OverviewView, PortfolioRow,
} from '../../src/engine/viewTypes';
import { fmtMoney } from '../../src/i18n/format';
import { it as text } from '../../src/i18n/it';
import { App } from '../../src/ui/App';
import { DividendVotes } from '../../src/ui/components/DividendVotes';
import { useStore } from '../../src/ui/store';
import type { Params, Screen } from '../../src/ui/store';
import { FakeWorker, HEADER, RULES, character, companyView, fakeClient, giveSize, motion, position } from './helpers';

const initial = useStore.getState();
const QUIET: OverviewView = { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] };
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
/** 20,000 shares of Alfa. */
const HOLDING: PortfolioRow = {
  companyId: 20, name: 'Alfa', sectorId: 'software', stage: 'seed', listed: false, stake: 0.2, shares: 20_000,
  cost: 100_000_00, heldSinceIso: '2025-01-01', heldDays: 730, dividends: 0, costDays: 730, locked: null,
  value: { low: 180_000_00, high: 220_000_00, exact: false },
  gainPct: { low: 0.8, high: 1.2, exact: false },
};

function decisions(change: Partial<DecisionsView>): void {
  FakeWorker.answers.decisions = { open: [], board: [], asked: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true, ...change };
}

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rankings: { rows: [], me: null, total: 0 }, rules: RULES,
    character: character(), portfolio: [HOLDING], overview: QUIET,
    deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] },
  };
  decisions({});
  giveSize(400);
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

async function play(at: Screen, params?: Params) {
  render(<App />);
  await act(() => useStore.getState().startGame('Prova', 7, ANNA));
  await act(async () => useStore.getState().go(at, params));
  return FakeWorker.made.at(-1)!;
}
const settle = () => act(async () => new Promise((done) => setTimeout(done)));
const press = async (name: string, at: HTMLElement = document.body) => {
  await act(async () => fireEvent.click(within(at).getByRole('button', { name })));
  await settle();
};
const commands = (w: FakeWorker): Command[] => w.posted.flatMap((m) => (m.t === 'command' ? [m.cmd] : []));
const speeds = (w: FakeWorker) => w.posted.flatMap((m) => (m.t === 'speed' ? [m.speed] : []));
const card = () => screen.getByTestId('motion-card');

describe('an open vote', () => {
  const cases: [MotionKind, MotionView['summary'], string[]][] = [
    ['acquisition', {
      acquirerId: 30, acquirerName: 'Beta', acquirerKind: 'company', pricePerShare: 12_00, myProceeds: 240_000_00,
      premiumLow: 0.09, premiumHigh: 0.33,
    }, ['Beta vuole comprare tutta l’azienda a €\u00a012 per azione', 'imposte€\u00a0240.000', 'quotastima€\u00a0180–220\u00a0mila',
      'stima+9% – +33%', 'anche se hai votato contro']],
    ['acquisition', { pricePerShare: 12_00, myProceeds: 240_000_00 }, ['Un compratore vuole comprare']],
    ['capitalIncrease', { targetAmount: 500_000_00 }, ['raccogliere €\u00a0500.000']],
    ['dividend', { total: 50_000_00, perShare: 50, myGross: 10_000_00 },
      ['distribuire ai soci €\u00a050.000', 'prima delle imposte€\u00a010.000', 'cassa di oggi€\u00a00,50']],
    ['replaceCeo', { ceoId: 9, ceoName: 'Ugo Riva', ceoStarsLow: 2, ceoStarsHigh: 4 }, ['Ugo Riva', '3 su 5 · stima, tra 2 e 4']],
    ['liquidation', { cashPerShareLow: 1_23, cashPerShareHigh: 1_23 }, ['stima~€\u00a025.000', 'stima~€\u00a01,20']],
    ['seekSale', {}, ['qualcuno che compri tutta l’azienda']],
    ['ipo', {}, ['quotarsi in borsa']],
  ];
  test.each(cases)('says in words and money what is decided: %s', async (kind, summary, expected) => {
    decisions({ open: [motion({ kind, summary })] });
    await play('decisions');
    const said = card().textContent!;
    for (const words of expected) expect(said).toContain(words);
    expect(said).not.toMatch(/[{}]|undefined|NaN/);
  });

  test('on who leads the company leads to their card', async () => {
    decisions({ open: [motion({ kind: 'replaceCeo', summary: { ceoId: 9, ceoName: 'Ugo Riva', ceoStarsLow: 2, ceoStarsHigh: 4 } })] });
    await play('decisions');
    expect(within(card()).getByRole('link', { name: 'Ugo Riva' }).getAttribute('href')).toBe('#/persona/9');
  });

  test('to close a company the others must agree too, if one of the shareholders asks for it', async () => {
    const summary = { cashPerShareLow: 1_23, cashPerShareHigh: 1_23 };
    const closing = (proposer: string | null) => decisions({ open: [motion({ kind: 'liquidation', summary, threshold: 'twoThirds', proposer })] });
    closing('Ugo Riva');
    await play('decisions');
    expect(card().textContent).toContain('più della metà delle azioni degli altri soci');
    cleanup();
    closing(null);
    await play('decisions');
    expect(card().textContent).not.toContain('degli altri soci, cioè');
  });

  test('a dividend of a listed company comes off the price of its shares', async () => {
    const summary = { total: 50_000_00, perShare: 50, myGross: 10_000_00 };
    decisions({ open: [motion({ kind: 'dividend', summary })] });
    await play('decisions');
    expect(card().textContent).not.toContain('il prezzo di ogni azione scende');
    cleanup();
    FakeWorker.answers.portfolio = [{ ...HOLDING, listed: true }];
    await play('decisions');
    expect(card().textContent).toContain('il prezzo di ogni azione scende');
  });

  test('says the rules, the weight, the deadline and the votes so far', async () => {
    decisions({
      open: [motion({ threshold: 'twoThirds', yesShare: 0.4, noShare: 0.15, daysLeft: 3, proposer: 'Ugo Riva' })],
    });
    await play('decisions');
    const said = card().textContent!;
    for (const words of [
      'due terzi dei voti espressi', 'Proposta da Ugo Riva', 'pesa 20,0%', 'fra 3 giorni', 'A favore 40,0%',
      'Contro 15,0%', 'Chi non vota non viene contato', 'Non hai ancora votato',
    ]) expect(said).toContain(words);
    expect(said).not.toContain('Con il tuo voto');
  });

  test.each([
    ['yes', 'Con il tuo voto la proposta passa subito: se scegli «Favorevole»'],
    ['no', 'Con il tuo voto la proposta è respinta subito: se scegli «Contrario»'],
    ['both', 'Con il tuo voto la proposta passa subito, o è respinta subito'],
  ] as const)('warns before a click that settles it: %s', async (myVoteDecides, warning) => {
    decisions({ open: [motion({ myVoteDecides })] });
    await play('decisions');
    expect(card().textContent).toContain(warning);
  });

  test.each([
    ['passes', 'già deciso dagli altri soci: passerà. Puoi comunque votare'],
    ['fails', 'già deciso dagli altri soci: non passerà. Puoi comunque votare'],
  ] as const)('says when the others have already settled it: %s', async (decidedWithoutMe, words) => {
    decisions({ open: [motion({ decidedWithoutMe, yesShare: 0.4, noShare: 0.4 })] });
    await play('decisions');
    expect(card().textContent).toContain(words);
    expect(card().textContent).toContain('Puoi votare fino al 15 gen 2027, fra 14 giorni: la votazione ti aspetta.');
    expect(card().textContent).not.toContain('Con il tuo voto');
  });

  test('with a stake too small to be waited for, says that the vote may close first', async () => {
    decisions({ open: [motion({ waitsForMe: false })] });
    await play('decisions');
    expect(card().textContent).toContain('Puoi votare fino al 15 gen 2027, fra 14 giorni, o finché gli altri non hanno già deciso.');
    expect(card().textContent).not.toContain('ti aspetta');
  });

  test('takes one click, shows the vote, and lets it be changed', async () => {
    decisions({ open: [motion()] });
    const worker = await play('decisions');
    decisions({ open: [motion({ myVote: 'yes', yesShare: 0.2 })] });
    await press('Favorevole');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Favorevole' }).getAttribute('aria-pressed')).toBe('true');
    expect(card().textContent).toContain('Puoi cambiare idea');
    await press('Favorevole'); // nothing to change
    await press('Contrario');
    expect(commands(worker)).toEqual([
      { c: 'castVote', motionId: 9, vote: 'yes' }, { c: 'castVote', motionId: 9, vote: 'no' },
    ]);
  });

  test('that the player settles leaves its outcome in its place', async () => {
    decisions({ open: [motion({ myVoteDecides: 'both' })] });
    await play('decisions');
    decisions({ recent: [motion({ status: 'passed', myVote: 'yes', resolvedIso: '2027-01-01' })] });
    await press('Favorevole');
    expect(screen.queryByTestId('motion-card')).toBeNull();
    expect(screen.getByTestId('open-motions').textContent).toContain('la votazione si è chiusa e la proposta è approvata');
  });

  test('lists the items of the boards where the player sits with the votes of the shareholders', async () => {
    decisions({ board: [motion({ id: 11, kind: 'course', body: 'board', seats: 5, heads: { yes: 0, no: 0 }, myVotes: 1, summary: {} })], open: [motion()] });
    await play('decisions');
    expect(screen.getAllByTestId('motion-card')).toHaveLength(2);
    expect(screen.getAllByTestId('motion-card')[0]!.textContent).toContain('Cambio di rotta');
  });

  test('of a board without a seat says only how it ended, and says when an approved decision still waits', async () => {
    decisions({
      recent: [
        motion({ id: 12, kind: 'course', body: 'board', status: 'passed', resolvedIso: '2027-01-01', waitsForMe: false }),
        motion({ id: 13, kind: 'appointIndependent', status: 'passed', resolvedIso: '2027-01-01', yesShare: 0.6, myVote: 'yes', heldForBoardVote: true, summary: {} }),
        motion({ id: 14, kind: 'acquire', body: 'board', status: 'void', voidWhy: 'companyEnded', resolvedIso: '2027-01-01', waitsForMe: false, summary: {} }),
      ],
    });
    await play('decisions');
    const [board, held, nothing] = screen.getAllByTestId('recent-motion');
    expect(board!.textContent).toContain('Lo ha deciso il consiglio, dove non avevi un posto.');
    // What came to nothing was decided by nobody.
    expect(nothing!.textContent).not.toContain('Lo ha deciso');
    expect(nothing!.textContent).toContain('Era una decisione del consiglio, dove non avevi un posto.');
    expect(board!.textContent).not.toContain('A favore');
    expect(held!.textContent).toContain('Approvata: si applica a votazione del consiglio chiusa.');
    expect(held!.textContent).toContain('A favore 60,0%');
  });

  test('says so if it closed before the click', async () => {
    decisions({ open: [motion()] });
    const worker = await play('decisions');
    const post = worker.postMessage.bind(worker);
    worker.postMessage = (m) => {
      if (m.t !== 'command') return post(m);
      decisions({});
      worker.onmessage?.({ data: { t: 'reply', rid: m.rid, ok: true, value: { ok: false, error: 'notFound' } } });
    };
    await press('Contrario');
    expect(screen.getByRole('alert').textContent).toBe('Questa votazione si è già chiusa.');
    // The day alone may last a tenth of a second: there must be time to read it too.
    vi.useFakeTimers();
    await act(async () => useStore.setState({ header: { ...HEADER, day: 1 } }));
    expect(screen.getByRole('alert')).toBeTruthy();
    vi.useRealTimers();
  });

  test('forgets that message once it has been read and a day has passed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    decisions({ open: [motion()] });
    const worker = await play('decisions');
    const post = worker.postMessage.bind(worker);
    worker.postMessage = (m) => {
      if (m.t !== 'command') return post(m);
      worker.onmessage?.({ data: { t: 'reply', rid: m.rid, ok: true, value: { ok: false, error: 'notFound' } } });
    };
    await press('Contrario');
    await act(async () => vi.advanceTimersByTime(10_000));
    expect(screen.getByRole('alert')).toBeTruthy();
    await act(async () => useStore.setState({ header: { ...HEADER, day: 1 } }));
    expect(screen.queryByRole('alert')).toBeNull();
    vi.useRealTimers();
  });

  test('is sent once, however fast the clicks', async () => {
    decisions({ open: [motion({ myVoteDecides: 'both' })] });
    const worker = await play('decisions');
    // The answer on how it ended is slow to come, and the card is still there.
    const post = worker.postMessage.bind(worker);
    const waiting: (() => void)[] = [];
    worker.postMessage = (m) => (m.t === 'query' && m.q === 'decisions' ? void waiting.push(() => post(m)) : post(m));
    await press('Favorevole');
    await press('Contrario');
    expect(commands(worker)).toHaveLength(1);
    decisions({ recent: [motion({ status: 'passed', myVote: 'yes', resolvedIso: '2027-01-01' })] });
    await act(async () => waiting.forEach((answer) => answer()));
    await settle();
    expect(screen.getByTestId('open-motions').textContent).toContain('la proposta è approvata');
  });
});

test('recent votes say how they ended, and why one no longer counts', async () => {
  const closed = { resolvedIso: '2027-01-02', yesShare: 0.7, noShare: 0.1, daysLeft: 0 };
  decisions({
    recent: [
      motion({ ...closed, id: 1, status: 'passed', kind: 'dividend', summary: { total: 5_000_00 }, myVote: 'yes' }),
      motion({ ...closed, id: 2, status: 'rejected', myVote: 'no' }),
      motion({ ...closed, id: 3, status: 'void', voidWhy: 'companyEnded' }),
      motion({ ...closed, id: 4, status: 'void', voidWhy: 'ceoChanged' }),
    ],
  });
  await play('decisions');
  const [passed, rejected, voided, lapsed] = screen.getAllByTestId('recent-motion').map((r) => r.textContent!);
  expect(lapsed).toContain('Annullata');
  expect(lapsed).toContain('l’amministratore delegato di cui si votava ha lasciato l’incarico');
  expect(lapsed).not.toContain('venduta o chiusa');
  expect(passed).toBe('Alfa Dividendo (€\u00a05.000)AssembleaApprovataChiusa il 2 gen 2027. A favore 70,0%, contro 10,0%. Hai votato a favore.');
  expect(rejected).toContain('Respinta');
  expect(voided).toContain('Annullata');
  expect(voided).toContain('Non hai votato.');
  expect(voided).toContain('venduta o chiusa');
  expect(passed).not.toContain('venduta o chiusa');
});

test('the checkbox tells the game whether to stop for a decision', async () => {
  decisions({ autoPauseOnDecision: false });
  const worker = await play('decisions');
  const box = screen.getByLabelText<HTMLInputElement>(text.decisions.autoPause);
  expect(box.checked).toBe(false);
  decisions({ autoPauseOnDecision: true });
  await act(async () => fireEvent.click(box));
  await settle();
  expect(commands(worker)).toEqual([{ c: 'setAutoPause', on: true }]);
  expect(box.checked).toBe(true);
});

test('offers of work have a choice of their own', async () => {
  decisions({ autoPauseOnDecision: false, pauseOnOffers: true, pauseOnLife: true });
  const worker = await play('decisions');
  const box = screen.getByLabelText<HTMLInputElement>('Metti in pausa per le offerte di lavoro');
  expect(box.checked).toBe(true);
  decisions({ autoPauseOnDecision: false, pauseOnOffers: false });
  await act(async () => fireEvent.click(box));
  await settle();
  expect(commands(worker)).toEqual([{ c: 'setOfferPause', on: false }]);
  expect(box.checked).toBe(false);
});

describe('when a decision stops time', () => {
  const PENDING = { ...HEADER, pendingDecisions: 1 };
  beforeEach(() => {
    FakeWorker.header = PENDING;
  });
  afterEach(() => {
    FakeWorker.header = HEADER;
  });
  const tick = (w: FakeWorker, autoPaused: boolean, header = PENDING) =>
    act(async () => w.onmessage?.({ data: { t: 'tick', header, autoPaused, ...(autoPaused && { notices: [{ kind: 'decision' }] }) } }));
  const stopped = async () => {
    const worker = await play('market');
    await act(async () => useStore.getState().setSpeed('max'));
    await tick(worker, true);
    return worker;
  };

  test('says why and leads to it', async () => {
    const worker = await stopped();
    expect(useStore.getState().speed).toBe(0);
    // Again, in case the player changed the speed meanwhile.
    expect(speeds(worker)).toEqual(['max', 0]);
    const notice = screen.getByTestId('decision-notice');
    expect(notice.textContent).toContain('Il gioco è in pausa: c’è una decisione da prendere');
    expect(screen.getByRole('link', { name: '1 decisione in attesa' })).toBeTruthy();
    await act(async () => fireEvent.click(within(notice).getByRole('link', { name: 'Apri Decisioni' })));
    expect(useStore.getState().screen).toBe('decisions');
    expect(screen.queryByTestId('decision-notice')).toBeNull();
  });

  test('the notice goes once time runs again or nothing is left to decide', async () => {
    const worker = await stopped();
    await act(async () => useStore.getState().togglePause());
    expect(useStore.getState().speed).toBe('max');
    expect(screen.queryByTestId('decision-notice')).toBeNull();
    await tick(worker, true);
    await tick(worker, false);
    expect(screen.getByTestId('decision-notice')).toBeTruthy();
    await tick(worker, false, HEADER);
    expect(screen.queryByTestId('decision-notice')).toBeNull();
  });

  test('proposing while time runs leaves it stopped, and says that the vote is awaited', async () => {
    FakeWorker.answers.company = holderPage({});
    const worker = await play('company', { companyId: 20 });
    await act(async () => useStore.getState().setSpeed('max'));
    await press('Proponi: Dividendo');
    await press('Conferma');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useStore.getState().speed).toBe(0);
    expect(speeds(worker).at(-1)).toBe(0);
    expect(screen.getByTestId('decision-notice')).toBeTruthy();
  });

  test('a proposal that is refused or given up lets time run on', async () => {
    FakeWorker.answers.company = holderPage({});
    const worker = await play('company', { companyId: 20 });
    await act(async () => useStore.getState().setSpeed(7));
    const post = worker.postMessage.bind(worker);
    worker.postMessage = (m) => {
      if (m.t !== 'command') return post(m);
      worker.onmessage?.({ data: { t: 'reply', rid: m.rid, ok: true, value: { ok: false, error: 'alreadyOpen' } } });
    };
    await press('Proponi: Dividendo');
    await press('Conferma');
    expect(screen.getByRole('alert').textContent).toBe('Una votazione di questo tipo è già in corso.');
    await press('Annulla');
    expect(useStore.getState().speed).toBe(7);
    expect(screen.queryByTestId('decision-notice')).toBeNull();
  });

  test('closing a dialog that was open does not make time run again', async () => {
    FakeWorker.answers.company = holderPage({});
    const worker = await play('company', { companyId: 20 });
    await act(async () => useStore.getState().setSpeed(7));
    await press('Proponi: Dividendo');
    await tick(worker, true);
    await press('Annulla');
    expect(useStore.getState().speed).toBe(0);
    expect(speeds(worker).at(-1)).toBe(0);
  });
});

const can = { available: true, reason: null, threshold: 'simple' } as const;
/** Its majority comes with it. */
const canByTwoThirds = { ...can, threshold: 'twoThirds' } as const;
const cannot = (reason: Exclude<ProposalBlock, 'cashBelowReserve'>) =>
  ({ available: false, reason, threshold: 'simple' }) as const;

function holderPage(change: Partial<CompanyView>): CompanyView {
  const base = companyView();
  return {
    ...base, row: { ...base.row!, myStake: 0.2 }, position: position({ shares: 20_000 }), canPropose: true,
    proposals: {
      replaceCeo: can, dividend: can, seekSale: canByTwoThirds, liquidation: canByTwoThirds,
      appointIndependent: can, revokeIndependent: can,
    },
    ...change,
  };
}

describe('on the page of a company', () => {
  const kinds: ProposableKind[] = ['replaceCeo', 'dividend', 'seekSale', 'liquidation'];
  const box = () => screen.getByTestId('propose-vote');
  const buttons = () => within(box()).getAllByRole<HTMLButtonElement>('button');

  test('the vote can be cast in place', async () => {
    FakeWorker.answers.company = holderPage({ openMotions: [motion()] });
    const worker = await play('company', { companyId: 20 });
    await press('Contrario', card());
    expect(commands(worker)).toEqual([{ c: 'castVote', motionId: 9, vote: 'no' }]);
  });

  test('every kind can be proposed after a confirmation that says the rules', async () => {
    FakeWorker.answers.company = holderPage({});
    const worker = await play('company', { companyId: 20 });
    // The two about independent directors are there too, and need a board.
    expect(buttons()).toHaveLength(6);
    for (const [i, kind] of kinds.entries()) {
      await act(async () => fireEvent.click(buttons()[i]!));
      const said = screen.getByRole('dialog').textContent!;
      expect(said).toContain('ai soci di Alfa');
      expect(said).toContain(i < 2 ? 'maggioranza semplice' : 'due terzi dei voti espressi');
      expect(said).toContain('dovrai votare anche tu');
      expect(said.includes('il sì della maggioranza degli altri soci')).toBe(kind === 'liquidation');
      expect(said).toContain('entro 14 giorni');
      expect(said.includes('il 50% dell’utile dell’ultimo anno, nei limiti della riserva di cassa')).toBe(kind === 'dividend');
      expect(said).not.toContain('il prezzo di ogni azione scende');
      await press('Conferma');
      expect(commands(worker).at(-1)).toEqual({ c: 'proposeMotion', companyId: 20, kind });
    }
  });

  test('what was just proposed is said until the player votes on it, and not of other votes', async () => {
    const proposed = motion({ id: 11, kind: 'dividend', summary: { total: 1, perShare: 1, myGross: 1 } });
    const other = motion({ id: 12, kind: 'seekSale', summary: {} });
    FakeWorker.answers.company = holderPage({});
    await play('company', { companyId: 20 });
    const show = async (openMotions: MotionView[]) => {
      FakeWorker.answers.company = holderPage({ openMotions });
      await act(async () => useStore.setState({ commands: useStore.getState().commands + 1 }));
      await settle();
      return box().textContent!.includes('Ora manca il tuo voto');
    };
    await press('Proponi: Dividendo');
    await press('Conferma');
    expect(await show([proposed])).toBe(true);
    expect(await show([other, proposed])).toBe(true);
    expect(await show([other, { ...proposed, myVote: 'yes' }])).toBe(false);
    expect(await show([other])).toBe(false);
    expect(await show([{ ...proposed, id: 13 }])).toBe(false);
  });

  test('a dividend of a listed company comes off the price, and the dialog says so', async () => {
    const page = holderPage({ price: 10_00 });
    FakeWorker.answers.company = { ...page, row: { ...page.row!, listed: true } };
    await play('company', { companyId: 20 });
    await press('Proponi: Dividendo');
    expect(screen.getByRole('dialog').textContent).toContain('il prezzo di ogni azione scende');
  });

  test('what cannot be proposed says why', async () => {
    for (const reason of ['alreadyOpen', 'noProfit', 'ended', 'dealPending', 'cooldown'] as const) {
      const no = cannot(reason);
      FakeWorker.answers.company = holderPage({
        proposals: {
          replaceCeo: no, dividend: no, seekSale: no, liquidation: no, appointIndependent: no, revokeIndependent: no,
        },
      });
      await play('company', { companyId: 20 });
      for (const [i, kind] of kinds.entries()) {
        const expected = reason === 'cooldown'
          ? text.decisions.cooldown[kind] : text.decisions.block[reason];
        expect(buttons()[i]!.disabled).toBe(true);
        const why = document.getElementById(buttons()[i]!.getAttribute('aria-describedby')!);
        expect(why!.textContent).toBe(expected);
      }
      cleanup();
    }
    expect(text.decisions.cooldown.dividend).toContain('un dividendo è già stato approvato');
  });

  test('a dividend refused for lack of cash says how many months must stay, and what is missing', async () => {
    const why = async (reserve: { months: number; missing: number | null }) => {
      const no = { available: false, reason: 'cashBelowReserve', threshold: 'simple', reserve } as const;
      FakeWorker.answers.company = holderPage({ proposals: { ...holderPage({}).proposals, dividend: no } });
      await play('company', { companyId: 20 });
      const button = buttons()[kinds.indexOf('dividend')]!;
      expect(button.disabled).toBe(true);
      const said = document.getElementById(button.getAttribute('aria-describedby')!)!.textContent;
      cleanup();
      return said;
    };
    expect(await why({ months: 2, missing: 1_234_567_00 }))
      .toBe(`L’utile c’è, ma in cassa devono restare 2 mesi di spese: mancano ${fmtMoney(1_234_567_00)}.`);
    expect(await why({ months: 6, missing: 500_00 })).toContain(`devono restare 6 mesi di spese: mancano ${fmtMoney(500_00)}.`);
    expect(await why({ months: 1, missing: null }))
      .toBe('L’utile c’è, ma in cassa devono restare 1 mese di spese, e oggi non ci sono.');
    expect(text.decisions.block.noProfit).toBe('Non c’è un utile da distribuire.');
    // The number of months comes from the game, never from the text.
    expect(JSON.stringify(text.decisions.cashBelowReserve)).not.toMatch(/\d|sei|due/);
  });

  test('with too small a stake the reason is said once', async () => {
    const page = companyView({ position: position({ shares: 3_000 }) });
    FakeWorker.answers.company = { ...page, row: { ...page.row!, myStake: 0.03 } };
    await play('company', { companyId: 20 });
    expect(box().textContent!.match(/serve almeno il 10% delle quote/g)).toHaveLength(1);
    expect(box().textContent).toContain('La tua quota è 3,0%');
    expect(buttons().every((b) => b.disabled)).toBe(true);
  });

  test('who has no shares has nothing to propose', async () => {
    FakeWorker.answers.company = companyView({ position: position() });
    await play('company', { companyId: 20 });
    expect(screen.queryByTestId('propose-vote')).toBeNull();
    expect(screen.queryByTestId('open-motions')).toBeNull();
  });
});

test('the overview leads to the card of each vote', async () => {
  FakeWorker.answers.overview = { ...QUIET, pending: [motion()] };
  decisions({ open: [motion({ id: 8 }), motion()] });
  await play('overview');
  const scrolled: Element[] = [];
  HTMLElement.prototype.scrollIntoView = function () {
    scrolled.push(this);
  };
  await act(async () => fireEvent.click(screen.getByRole('link', { name: 'Vedi e vota' })));
  await settle();
  expect(useStore.getState()).toMatchObject({ screen: 'decisions', params: { motionId: 9 } });
  expect(scrolled).toEqual([screen.getAllByTestId('motion-card')[1]]);
});

test('a vote on all the dividends that fails halfway says what was cast, and does not cast it again', async () => {
  const refused = { ok: false, error: 'failed' } as const;
  const { commands: sent } = fakeClient([{ ok: true }, { ok: true }, refused as never]);
  render(<DividendVotes motions={[1, 2, 3, 4, 5].map((id) =>
    motion({ id, kind: 'dividend', summary: { total: 9_00, perShare: 1, myGross: 100_00 } }))} />);
  await press('Vota a favore di tutte le distribuzioni di dividendi in attesa (5)');
  await press('Vota a favore', screen.getByRole('dialog'));
  expect(screen.getByRole('dialog').textContent).toContain(`${text.errors.failed} Voti registrati: 2 su 5.`);
  await press('Vota a favore', screen.getByRole('dialog'));
  expect(sent.map((c) => c.c === 'castVote' && c.motionId)).toEqual([1, 2, 3, 3, 4, 5]);
  expect(screen.getByRole('status').textContent).toBe('Hai votato a favore di 5 dividendi.');
});
