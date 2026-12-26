// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { BidView, BoardPreviewView, CompanyView, PositionView } from '../../src/engine/viewTypes';
import { BidActions } from '../../src/ui/components/actions/BidActions';
import { BoardPreview } from '../../src/ui/components/BoardPreview';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { useStore } from '../../src/ui/store';
import { RULES, answerAll, boardPreview, companyView, fakeClient, position, round, sketch } from './helpers';

const initial = useStore.getState();
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});

type Changes = Partial<CompanyView> & { position?: PositionView | null };

/** The page of Alfa; `preview` is what the board would become, asked about any deal. */
async function openPage(change: Changes, preview: BoardPreviewView | null = boardPreview()) {
  const fake = fakeClient();
  const answers = { rules: RULES, company: companyView(change), profile: undefined, boardPreview: preview };
  render(<CompanyPage id={20} />);
  await answerAll(fake.asked, answers);
  const previews = () => fake.asked.filter((a) => a.q === 'boardPreview');
  return { ...fake, answers, previews, settle: () => answerAll(fake.asked, answers) };
}
const write = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const confirm = () => act(async () => fireEvent.click(button('Conferma')));

describe('asking for a seat with a subscription', () => {
  // 1,000 new shares at € 10 each, 100,000 already out; the seat goes to who takes at least a quarter of them.
  const open: Changes = { openRound: round(), position: position({ cash: 50_000_00 }) };

  test('asking for a seat shows the board before and after where it is confirmed, and who has the majority', async () => {
    const { previews, settle } = await openPage(open);
    const box = screen.getByLabelText('Chiedi un posto in consiglio');
    const hint = 'Lo ottieni se sottoscrivi più di tutti e almeno il 25% delle nuove quote. Resta tuo finché tieni almeno metà delle quote comprate.';
    // What it means is on the label, for who points at it, and in the confirmation: the form stays short.
    expect(box.closest('label')!.getAttribute('title')).toBe(hint);
    write('Importo', '5.000');
    fireEvent.click(box);
    await act(async () => {});
    // Nothing is added to the form, and nothing is asked, until the player goes on: the button stays in the window.
    expect(screen.getByTestId('action-panel').textContent).not.toContain(hint);
    expect(screen.queryByTestId('board-preview')).toBeNull();
    expect(previews()).toEqual([]);
    expect(button('Sottoscrivi').disabled).toBe(false);
    fireEvent.click(button('Sottoscrivi'));
    expect(previews().at(-1)!.args).toEqual([20, { sharesDelta: 0, viaRoundId: 5, amount: 5_000_00, wantsSeat: true, otherId: null }]);
    await settle();
    const preview = within(screen.getByRole('dialog')).getByTestId('board-preview');
    expect(within(preview).getByText('Il consiglio oggi')).toBeTruthy();
    expect(within(preview).getByText('Il consiglio dopo')).toBeTruthy();
    const [before, after] = within(preview).getAllByText(/^Maggioranza:/).map((el) => el.textContent);
    expect([before, after]).toEqual(['Maggioranza: fondatori', 'Maggioranza: investitori']);
    expect(preview.textContent).toContain('Se la tua richiesta viene accolta per intero e nessuno sottoscrive più di te.');
    expect(preview.textContent).toContain('Tuoi: 2');
    // Whether that board is voting now is not theirs to know: it is said as an if.
    expect(preview.textContent).toContain('Se il consiglio sta votando, il cambiamento arriva a votazione chiusa.');
    expect(preview.textContent).not.toContain('dopo la votazione in corso');
    // Another amount is another question.
    fireEvent.click(button('Annulla'));
    write('Importo', '8.000');
    fireEvent.click(button('Sottoscrivi'));
    expect(previews().at(-1)!.args[1]).toMatchObject({ amount: 8_000_00, wantsSeat: true });
  });

  test('who would get no seat is shown the board all the same, unchanged', async () => {
    const { settle } = await openPage(open, boardPreview({ after: sketch(3, 2, 1), changed: false }));
    fireEvent.click(screen.getByLabelText('Chiedi un posto in consiglio'));
    write('Importo', '2.000');
    fireEvent.click(button('Sottoscrivi'));
    await settle();
    expect(within(screen.getByRole('dialog')).getByTestId('board-preview').textContent).toContain('Il consiglio dopo');
  });

  test('the command carries the request', async () => {
    const { commands, settle } = await openPage(open);
    write('Importo', '5.000');
    fireEvent.click(screen.getByLabelText('Chiedi un posto in consiglio'));
    await settle();
    fireEvent.click(button('Sottoscrivi'));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('Posto in consigliorichiesto');
    // What is true: the lead of the round wins the seat, even if their request was cut.
    expect(dialog.textContent).toContain('Il posto in consiglio lo ottieni se, alla chiusura, sei chi ha ottenuto più quote nuove e ne hai almeno il 25%: anche se la tua richiesta è stata ridotta.');
    expect(dialog.textContent).not.toContain('solo se');
    await confirm();
    expect(commands).toEqual([{ c: 'subscribeRound', roundId: 5, amount: 5_000_00, wantsSeat: true }]);
  });

  test('says when the amount is too small for the seat, whatever is asked', async () => {
    const { settle } = await openPage(open, boardPreview({ after: sketch(3, 2, 1), changed: false }));
    fireEvent.click(screen.getByLabelText('Chiedi un posto in consiglio'));
    write('Importo', '2.000');
    await settle();
    expect(screen.getByTestId('action-panel').textContent).toContain('Con questo importo non arrivi al 25% delle nuove quote: il posto non lo ottieni.');
    write('Importo', '2.500');
    await settle();
    expect(screen.getByTestId('action-panel').textContent).not.toContain('Con questo importo non arrivi');
  });

  test('no checkbox where the round offers no seat', async () => {
    const { commands, previews } = await openPage({ ...open, openRound: round({ seat: { offered: false, asked: false, minPart: 0.25 } }) });
    expect(screen.queryByLabelText('Chiedi un posto in consiglio')).toBeNull();
    write('Importo', '5.000');
    fireEvent.click(button('Sottoscrivi'));
    await confirm();
    expect(commands).toEqual([{ c: 'subscribeRound', roundId: 5, amount: 5_000_00 }]);
    expect(previews()).toEqual([]);
  });

  test('a request made already is still ticked, and said with the subscription', async () => {
    await openPage({ ...open, openRound: round({ myCommitment: 5_000_00, seat: { offered: true, asked: true, minPart: 0.25 } }) });
    expect(screen.getByLabelText<HTMLInputElement>('Chiedi un posto in consiglio').checked).toBe(true);
    expect(screen.getByTestId('action-panel').textContent).toContain('Hai chiesto anche un posto in consiglio.');
  });

  test('cancelling the subscription says the request goes with it', async () => {
    const { commands } = await openPage({ ...open, openRound: round({ myCommitment: 5_000_00, seat: { offered: true, asked: true, minPart: 0.25 } }) });
    fireEvent.click(button('Ritira'));
    expect(screen.getByRole('dialog').textContent).toContain('Con la sottoscrizione ritiri anche la richiesta del posto in consiglio.');
    await confirm();
    expect(commands).toEqual([{ c: 'cancelSubscription', roundId: 5 }]);
  });
});

describe('a purchase or a sale that moves a seat', () => {
  const SELLER = { holderId: 31, name: 'Ugo Riva', shares: 30_000 };
  const offer = () => {
    fireEvent.change(screen.getByLabelText('A chi'), { target: { value: '31' } });
    write('Numero di azioni', '25.000');
    write('Prezzo per azione', '1');
    fireEvent.click(button('Fai l’offerta'));
  };

  test('shows the preview too, before it is confirmed, with who sells on the other side', async () => {
    const { previews, settle } = await openPage({ position: position({ sellers: [SELLER] }) });
    // Nothing is asked while the fields are being filled.
    expect(previews()).toEqual([]);
    offer();
    expect(previews().at(-1)!.args).toEqual([20, { sharesDelta: 25_000, viaRoundId: null, amount: 0, wantsSeat: false, otherId: 31 }]);
    await settle();
    const preview = within(screen.getByRole('dialog')).getByTestId('board-preview');
    expect(preview.textContent).toContain('Il consiglio oggi');
    expect(preview.textContent).toContain('Un posto ogni 20% di quote; con più della metà delle quote, la maggioranza dei posti.');
    // An offer is not a round: nothing is said of other subscribers.
    expect(preview.textContent).not.toContain('nessuno sottoscrive');
  });

  test('shows nothing where no seat moves', async () => {
    const { previews, settle } = await openPage(
      { position: position({ sellers: [SELLER] }) }, boardPreview({ after: sketch(3, 2, 1), changed: false }),
    );
    offer();
    expect(previews().length).toBeGreaterThan(0);
    await settle();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.queryByTestId('board-preview')).toBeNull();
  });

  test('a lot put up for sale says which seat would go, with no buyer known', async () => {
    const lost = boardPreview({ before: sketch(3, 1, 0, 1), after: sketch(3, 1, 0, 0) });
    const { previews, settle } = await openPage({ position: position({ shares: 20_000 }) }, lost);
    write('Numero di azioni', '10.000');
    write('Prezzo per azione', '1');
    fireEvent.click(button('Metti in vendita'));
    expect(previews().at(-1)!.args).toEqual([20, { sharesDelta: -10_000, viaRoundId: null, amount: 0, wantsSeat: false, otherId: null }]);
    await settle();
    expect(within(screen.getByRole('dialog')).getByTestId('board-preview').textContent).toContain('Tuoi: 0');
  });

  test('on the market the other side is the public', async () => {
    const { previews, settle } = await openPage({ price: 10_00, position: position({ cash: 100_000_000_00, buyableToday: 50_000 }) });
    write('Numero di azioni', '25.000');
    fireEvent.click(button('Compra'));
    expect(previews().at(-1)!.args).toEqual([20, { sharesDelta: 25_000, viaRoundId: null, amount: 0, wantsSeat: false, otherId: 1 }]);
    await settle();
    expect(within(screen.getByRole('dialog')).getByTestId('board-preview')).toBeTruthy();
  });

  test('accepting a bid shows it in the dialog, with the buyer on the other side', async () => {
    const fake = fakeClient();
    const bid: BidView = {
      id: 7, companyId: 20, companyName: 'Alfa', buyerId: 30, buyerName: 'Fondo Uno', buyerKind: 'fund', shares: 1_000, free: 1_000,
      held: 4_000, cost: 40_000_00, lossCarry: 0, taxRate: 0.26, heldSinceIso: '2025-01-01', heldDays: 730, dividends: 0, costDays: 730, locked: null,
      sharesOutstanding: 20_000, pricePerShare: 12_00,
      estimate: { low: 9_00, high: 11_00, exact: false }, verdict: 'above', expiresIso: '2027-01-15', daysLeft: 14,
    };
    render(<BidActions bid={bid} rules={RULES} />);
    fireEvent.click(button('Accetta l’offerta di Fondo Uno per Alfa'));
    const lost = boardPreview({ before: sketch(3, 1, 0, 1), after: sketch(3, 1, 1, 0) });
    await answerAll(fake.asked, { boardPreview: lost });
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByTestId('board-preview').textContent).toContain('Tuoi: 0');
    expect(fake.asked.length).toBe(0);
  });
});

describe('the board before and after', () => {
  test('says to a director what waits for the vote under way, and what goes at once', () => {
    const selling = boardPreview({
      before: sketch(5, 2, 1, 2), atOnce: sketch(5, 2, 1, 1), after: sketch(5, 2, 2, 1), afterVote: true,
    });
    render(<BoardPreview preview={selling} conditional={false} stakePerSeat={0.2} />);
    const preview = screen.getByTestId('board-preview');
    expect(within(preview).getByText('Il consiglio subito')).toBeTruthy();
    expect(within(preview).getByText('Il consiglio dopo la votazione in corso')).toBeTruthy();
    expect(preview.textContent).toContain('Il posto che perdi vendendo se ne va subito, anche se il consiglio sta votando.');
    expect(preview.textContent).toContain('Il consiglio sta votando: cambia solo dopo la votazione in corso.');
    expect(preview.textContent).not.toContain('Se il consiglio sta votando');
    expect(within(preview).getAllByText(/^Tuoi:/).map((el) => el.textContent)).toEqual(['Tuoi: 2', 'Tuoi: 1', 'Tuoi: 1']);
  });

  test('promises no control: it counts seats, and names the majority as it would be', () => {
    // Most of the shares of a mature company, and three seats of seven.
    render(<BoardPreview preview={boardPreview({ before: sketch(7, 2, 2), after: sketch(7, 1, 2, 3) })} conditional={false} stakePerSeat={0.2} />);
    const preview = screen.getByTestId('board-preview');
    expect(within(preview).getAllByText(/^Maggioranza:/).map((el) => el.textContent)).toEqual(['Maggioranza: nessuno', 'Maggioranza: investitori']);
    expect(preview.textContent).toContain('Tuoi: 3');
    expect(preview.textContent).not.toMatch(/controll|comandi|decidi tu/i);
  });

  test('says what sitting there would keep them from, only where it would', () => {
    const shown = (limits: BoardPreviewView['limits']) => {
      const { container, unmount } = render(<BoardPreview preview={boardPreview({ limits })} conditional={false} stakePerSeat={0.2} />);
      const text = container.textContent!;
      unmount();
      return text;
    };
    expect(shown('window')).toContain('solo nei primi 30 giorni di ogni trimestre, e mai mentre il consiglio ha una decisione aperta');
    expect(shown('atRisk')).toContain('finché non si sa se sarà superata');
    expect(shown(null)).not.toContain('Se entri in consiglio');
  });

  test('is shown for a round too, when the subscription alone would give a seat', async () => {
    const big = round({ targetAmount: 1_000_000_00, seat: { offered: false, asked: false, minPart: 0.25 } });
    const { previews } = await openPage({ openRound: big, position: position({ cash: 900_000_00 }) });
    write('Importo', '200.000');
    fireEvent.click(button('Sottoscrivi'));
    expect(previews()).toEqual([]);
    fireEvent.click(button('Annulla'));
    write('Importo', '600.000');
    fireEvent.click(button('Sottoscrivi'));
    expect(previews().at(-1)!.args).toEqual([20, { sharesDelta: 0, viaRoundId: 5, amount: 600_000_00, wantsSeat: false, otherId: null }]);
  });

  test('copes with a company that has no board yet, or would have none', () => {
    render(<BoardPreview preview={boardPreview({ before: null, after: sketch(3, 2, 0, 1) })} conditional stakePerSeat={0.2} />);
    expect(screen.getByTestId('board-preview').textContent).toContain('Nessun consiglio');
    expect(screen.getByTestId('board-preview').textContent).not.toMatch(/[{}]|undefined|NaN/);
  });
});

test('a seat that goes at once, with nothing left to wait for, is shown once', () => {
  const sold = boardPreview({ before: sketch(5, 2, 1, 1), atOnce: sketch(5, 2, 1, 0), after: sketch(5, 2, 1, 0), afterVote: false });
  render(<BoardPreview preview={sold} conditional={false} stakePerSeat={0.2} />);
  const preview = screen.getByTestId('board-preview');
  expect(within(preview).getAllByRole('heading').map((h) => h.textContent)).toEqual(['Il consiglio oggi', 'Il consiglio subito']);
  expect(preview.textContent).toContain('Il posto che perdi vendendo se ne va subito');
});
