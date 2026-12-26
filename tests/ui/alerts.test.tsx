// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Command } from '../../src/engine/types';
import type { DecisionsView, OverviewView } from '../../src/engine/viewTypes';
import { App } from '../../src/ui/App';
import { useStore } from '../../src/ui/store';
import type { Screen } from '../../src/ui/store';
import type { RoundAlert, TickNotice } from '../../src/worker/protocol';
import { FakeWorker, HEADER, RULES, character, companyView, giveSize, motion, position, round } from './helpers';

const initial = useStore.getState();
const QUIET: OverviewView = { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] };
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
const PENDING = { ...HEADER, day: 1, pendingDecisions: 1, pendingRoundIds: [5] };
const ALFA: RoundAlert = { roundId: 5, companyId: 20, companyName: 'Alfa', closesIso: '2027-02-16' };
const BETA: RoundAlert = { roundId: 6, companyId: 21, companyName: 'Beta', closesIso: '2027-02-10' };

function decisions(change: Partial<DecisionsView>): void {
  FakeWorker.answers.decisions = {
    open: [], board: [], asked: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true, ...change,
  };
}

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.header = PENDING;
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rules: RULES, character: character(),
    portfolio: [], overview: QUIET, deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] },
    company: companyView({ openRound: round(), position: position({ shares: 10 }) }),
  };
  decisions({});
  giveSize(400);
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  FakeWorker.header = HEADER;
  cleanup();
  vi.useRealTimers();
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
const tick = (w: FakeWorker, autoPaused: boolean, notices: TickNotice[] = [], header = PENDING) =>
  act(async () => {
    FakeWorker.header = header;
    w.onmessage?.({ data: { t: 'tick', header, autoPaused, notices } });
  });
const opened = (...rounds: RoundAlert[]): TickNotice => ({ kind: 'round', stage: 'opened', rounds });
const closing = (...rounds: RoundAlert[]): TickNotice => ({ kind: 'round', stage: 'closing', rounds });
const notice = () => screen.queryByTestId('round-notice');

describe('when a company of the player opens a round', () => {
  test('time stops, and a notice says until when and leads to the company', async () => {
    const worker = await play('market');
    await act(async () => useStore.getState().setSpeed(30));
    await tick(worker, true, [opened(ALFA)]);
    expect(useStore.getState().speed).toBe(0);
    expect(notice()!.textContent)
      .toContain('Alfa ha aperto un aumento di capitale: puoi sottoscrivere la tua parte entro il 16 feb 2027');
    // It is not a vote.
    expect(screen.queryByTestId('decision-notice')).toBeNull();
    fireEvent.click(within(notice()!).getByRole('link', { name: 'Vai all’azienda' }));
    expect(useStore.getState()).toMatchObject({ screen: 'company', params: { companyId: 20 } });
    expect(notice()).toBeNull();
  });

  test('with a vote of the same day there is one line for both, until one of them is over', async () => {
    const worker = await play('market');
    await tick(worker, true, [{ kind: 'decision' }, opened(ALFA)], { ...PENDING, pendingDecisions: 2 });
    expect(screen.getByTestId('pause-notice').querySelector('p')!.textContent)
      .toBe('Il gioco è in pausa: una decisione da prendere e un aumento di capitale in Alfa.');
    expect(screen.getAllByRole('link', { name: 'Apri Decisioni' })).toHaveLength(1);
    expect([screen.queryByTestId('decision-notice'), notice()]).toEqual([null, null]);
    // The vote is over, the round is not.
    await tick(worker, false);
    expect(screen.queryByTestId('decision-notice')).toBeNull();
    expect(notice()).toBeTruthy();
  });

  test('several at once are counted, and lead to where they are all listed', async () => {
    const worker = await play('market');
    await tick(worker, true, [opened(BETA, ALFA)], { ...PENDING, pendingRoundIds: [6, 5], pendingDecisions: 2 });
    expect(notice()!.textContent).toContain('2 tue aziende hanno aperto un aumento di capitale');
    expect(notice()!.textContent).toContain('Il primo si chiude il 10 feb 2027');
    fireEvent.click(within(notice()!).getByRole('link', { name: 'Apri Decisioni' }));
    expect(useStore.getState().screen).toBe('decisions');
  });

  test('the notice goes once time runs again, and comes back before the end without stopping it', async () => {
    const worker = await play('market');
    await act(async () => useStore.getState().setSpeed(30));
    await tick(worker, true, [opened(ALFA)]);
    await act(async () => useStore.getState().togglePause());
    expect(notice()).toBeNull();
    await tick(worker, false, [closing(ALFA)]);
    expect(notice()!.textContent).toContain('L’aumento di capitale di Alfa si chiude il 16 feb 2027');
    expect(useStore.getState().speed).toBe(30);
    // It stays while days pass, and even if the speed changes, but not past the end of the round.
    await tick(worker, false);
    await act(async () => useStore.getState().setSpeed(7));
    expect(notice()).toBeTruthy();
    await tick(worker, false, [], { ...HEADER, dateIso: '2027-02-12' });
    expect(notice()).toBeNull();
  });

  test('at high speed there is time to read it, even if the round has closed meanwhile', async () => {
    const worker = await play('market');
    vi.useFakeTimers();
    await act(async () => useStore.getState().setSpeed('max'));
    await tick(worker, false, [closing(ALFA)]);
    const after = { ...HEADER, dateIso: '2027-02-20' };
    await tick(worker, false, [], after);
    expect(notice()!.textContent).toContain('si è chiuso il 16 feb 2027: non avevi sottoscritto la tua parte');
    await act(async () => vi.advanceTimersByTime(5_000));
    expect(notice()).toBeTruthy();
    // It goes even if no more days pass.
    await act(async () => vi.advanceTimersByTime(2_000));
    expect(notice()).toBeNull();
  });

  test.each([['opened', opened], ['closing', closing]] as const)(
    'a notice (%s) that did not stop time goes by itself after a while', async (_, kind) => {
      const worker = await play('market');
      vi.useFakeTimers();
      await act(async () => useStore.getState().setSpeed(7));
      await tick(worker, false, [kind(ALFA)]);
      await act(async () => vi.advanceTimersByTime(11_000));
      await tick(worker, false);
      expect(notice()).toBeTruthy();
      // It goes even if no more days pass.
      await act(async () => vi.advanceTimersByTime(1_100));
      expect(notice()).toBeNull();
    });

  test('a notice that stopped time waits for the player', async () => {
    const worker = await play('market');
    vi.useFakeTimers();
    await act(async () => useStore.getState().setSpeed(7));
    await tick(worker, true, [opened(ALFA)]);
    await act(async () => vi.advanceTimersByTime(60_000));
    await tick(worker, false);
    expect(notice()).toBeTruthy();
  });

  test('going on leaves the reminder of another round, which is not said again', async () => {
    const worker = await play('market');
    await act(async () => useStore.getState().setSpeed(30));
    const both = { ...PENDING, pendingRoundIds: [5, 6], pendingDecisions: 2 };
    await tick(worker, true, [opened(ALFA), closing(BETA)], both);
    await act(async () => useStore.getState().togglePause());
    expect(screen.getAllByTestId('round-notice').map((n) => n.textContent)).toEqual([
      expect.stringContaining('L’aumento di capitale di Beta si chiude il 10 feb 2027'),
    ]);
  });

  test('it can be closed, and does not stop time if the game does not', async () => {
    const worker = await play('market');
    await act(async () => useStore.getState().setSpeed(7));
    await tick(worker, false, [opened(ALFA)]);
    expect(useStore.getState().speed).toBe(7);
    await act(async () => fireEvent.click(within(notice()!).getByRole('button', { name: 'Chiudi' })));
    expect(notice()).toBeNull();
  });

  test('a dialog closed after it opened does not make time run again', async () => {
    const worker = await play('market');
    await act(async () => useStore.getState().setSpeed(7));
    const goOn = useStore.getState().holdTime();
    await tick(worker, true, [opened(ALFA)]);
    await act(async () => goOn());
    expect(useStore.getState().speed).toBe(0);
  });

  test('it is among what there is to decide, on the overview and on the page of the decisions', async () => {
    const mine = round({ myPreemption: 2_000_00, closesIso: '2027-02-16', daysLeft: 45 });
    FakeWorker.answers.overview = { ...QUIET, pendingRounds: [mine] };
    decisions({ rounds: [mine] });
    await play('overview');
    expect(screen.getByTestId('pending').textContent).toContain('Alfa');
    expect(screen.getByTestId('pending').textContent).toContain('Aumento di capitale');
    fireEvent.click(within(screen.getByTestId('pending')).getByRole('link', { name: 'Vedi e sottoscrivi' }));
    expect(useStore.getState()).toMatchObject({ screen: 'company', params: { companyId: 20 } });
    await act(async () => useStore.getState().go('decisions'));
    await settle();
    const said = screen.getByTestId('open-rounds').textContent!;
    for (const words of ['Alfa', 'La tua parte: €\u00a02.000', 'si chiude il 16 feb 2027, fra 45 giorni']) {
      expect(said).toContain(words);
    }
  });
});

describe('a seat on a board', () => {
  test('tells of a seat won or lost', async () => {
    const w = await play('overview');
    await act(async () => useStore.getState().setSpeed(30));
    const seats: TickNotice = {
      kind: 'seat',
      changes: [
        { companyId: 20, companyName: 'Alfa', change: 'gained', seats: 1 },
        { companyId: 21, companyName: 'Beta', change: 'lost', seats: 0 },
      ],
    };
    await tick(w, false, [seats]);
    const notices = screen.getAllByTestId('seat-notice');
    expect(notices.map((n) => n.querySelector('p')!.textContent)).toEqual([
      'Hai ottenuto un posto nel consiglio di Alfa.', 'Hai perso il posto nel consiglio di Beta.',
    ]);
    // It is news, not a question: time goes on.
    expect(useStore.getState().speed).toBe(30);
    expect(within(notices[0]!).getByRole('link', { name: 'Vai all’azienda' }).getAttribute('href')).toBe('#/azienda/20');
    // Closing one leaves the other; going to the company takes its notice away.
    await act(async () => fireEvent.click(within(notices[0]!).getByRole('button', { name: 'Chiudi' })));
    expect(screen.getAllByTestId('seat-notice')).toHaveLength(1);
    await act(async () => fireEvent.click(within(screen.getByTestId('seat-notice')).getByRole('link', { name: 'Vai all’azienda' })));
    expect(screen.queryByTestId('seat-notice')).toBeNull();
    expect(useStore.getState().params.companyId).toBe(21);
  });

  test('says how many seats are left when one of several goes, and how many there are when one more comes', async () => {
    const w = await play('overview');
    const seats: TickNotice = {
      kind: 'seat',
      changes: [
        { companyId: 20, companyName: 'Alfa', change: 'lost', seats: 1 },
        { companyId: 21, companyName: 'Beta', change: 'gained', seats: 2 },
      ],
    };
    await tick(w, false, [seats]);
    expect(screen.getAllByTestId('seat-notice').map((n) => n.querySelector('p')!.textContent)).toEqual([
      'Hai meno posti nel consiglio di Alfa: ora ne hai 1.', 'Hai più posti nel consiglio di Beta: ora sono 2.',
    ]);
  });

  test('tells of the rules that come into a game begun without them until it is read, once, and of nothing in any other', async () => {
    const w = await play('overview');
    expect(screen.queryByTestId('rules-notice')).toBeNull();
    await tick(w, false, [], { ...PENDING, newRules: true });
    const notice = screen.getByTestId('rules-notice');
    expect(notice.textContent).toContain('in trent’anni di gioco');
    act(() => fireEvent.click(within(notice).getByRole('button', { name: 'Chiudi' })));
    expect(screen.queryByTestId('rules-notice')).toBeNull();
    // The same month goes on: it has been read.
    await tick(w, false, [], { ...PENDING, newRules: true });
    expect(screen.queryByTestId('rules-notice')).toBeNull();
  });

  test('the latest about a company takes the place of what was said of it before', async () => {
    const w = await play('overview');
    await tick(w, false, [{ kind: 'seat', changes: [{ companyId: 20, companyName: 'Alfa', change: 'gained', seats: 1 }] }]);
    await tick(w, false, [{ kind: 'seat', changes: [{ companyId: 20, companyName: 'Alfa', change: 'lost', seats: 0 }] }]);
    expect(screen.getAllByTestId('seat-notice').map((n) => n.querySelector('p')!.textContent)).toEqual([
      'Hai perso il posto nel consiglio di Alfa.',
    ]);
  });
  test('goes by itself after a while, even if no more days pass, and each one by its own time', async () => {
    const w = await play('overview');
    vi.useFakeTimers();
    const told = () => screen.queryAllByTestId('seat-notice').map((n) => n.querySelector('p')!.textContent);
    await tick(w, false, [{ kind: 'seat', changes: [{ companyId: 20, companyName: 'Alfa', change: 'gained', seats: 1 }] }]);
    await act(async () => vi.advanceTimersByTime(8_000));
    await tick(w, false, [{ kind: 'seat', changes: [{ companyId: 21, companyName: 'Beta', change: 'lost', seats: 0 }] }]);
    expect(told()).toHaveLength(2);
    // The first has been there for twelve seconds, the second for four.
    await act(async () => vi.advanceTimersByTime(4_100));
    expect(told()).toEqual(['Hai perso il posto nel consiglio di Beta.']);
    await act(async () => vi.advanceTimersByTime(8_000));
    expect(told()).toEqual([]);
  });
});

describe('the choice of when to stop', () => {
  test('covers decisions and rounds, from a stake the player chooses', async () => {
    const worker = await play('decisions');
    const box = screen.getByLabelText<HTMLInputElement>(
      'Metti in pausa per decisioni, aumenti di capitale e imprevisti');
    expect(box.checked).toBe(true);
    const choice = within(screen.getByRole('group', { name: 'Fermati' }));
    expect(choice.getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')]))
      .toEqual([['sempre', 'false'], ['con almeno l’1%', 'true'], ['con almeno il 10%', 'false']]);
    await press('con almeno il 10%');
    await press('sempre');
    expect(commands(worker)).toEqual([
      { c: 'setPauseThreshold', stake: 0.1 }, { c: 'setPauseThreshold', stake: 0 },
    ]);
  });

  test('has no stake to choose while pauses are off', async () => {
    decisions({ autoPauseOnDecision: false });
    await play('decisions');
    expect(screen.queryByRole('group', { name: 'Fermati' })).toBeNull();
  });
});

describe('many dividends at once', () => {
  const dividend = (id: number, change = {}) =>
    motion({ id, companyId: id, kind: 'dividend', summary: { total: 9_00, perShare: 1, myGross: 100_00 }, ...change });
  const ALL = /^Vota a favore di tutte le distribuzioni di dividendi in attesa/;

  test('are voted together after a confirmation that says how many, and nothing else is', async () => {
    decisions({ open: [dividend(1), dividend(2, { myVote: 'no' }), dividend(3), motion({ id: 4 }), dividend(5)] });
    const worker = await play('decisions');
    expect(screen.getByRole('button', { name: ALL }).textContent).toContain('(3)');
    await press(ALL);
    const said = screen.getByRole('dialog').textContent!;
    expect(said).toContain('3');
    expect(said).toContain('€\u00a0300');
    expect(commands(worker)).toEqual([]);
    await press('Vota a favore');
    await settle();
    expect(commands(worker)).toEqual([1, 3, 5].map((motionId) => ({ c: 'castVote', motionId, vote: 'yes' })));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Hai votato a favore di 3 dividendi.')).toBeTruthy();
  });

  test('need no such button when there is one or none', async () => {
    decisions({ open: [dividend(1), motion()] });
    await play('decisions');
    expect(screen.queryByRole('button', { name: ALL })).toBeNull();
  });

  test('say so if some could not be voted', async () => {
    decisions({ open: [dividend(1), dividend(3)] });
    const worker = await play('decisions');
    const post = worker.postMessage.bind(worker);
    worker.postMessage = (m) => {
      if (m.t !== 'command' || (m.cmd.c === 'castVote' && m.cmd.motionId === 1)) return post(m);
      worker.onmessage?.({ data: { t: 'reply', rid: m.rid, ok: true, value: { ok: false, error: 'notFound' } } });
    };
    await press(ALL);
    await press('Vota a favore');
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Voti registrati: 1 su 2. Le altre votazioni si erano già chiuse.')).toBeTruthy();
  });
});
