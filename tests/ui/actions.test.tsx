// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { dayFromIso } from '../../src/engine/calendar';
import type { CommandResult, ErrorCode } from '../../src/engine/types';
import type { CompanyView, PositionView } from '../../src/engine/viewTypes';
import { it as text } from '../../src/i18n/it';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { useStore } from '../../src/ui/store';
import { RULES, companyView, fakeClient, position, round } from './helpers';

const initial = useStore.getState();
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});

type Changes = Partial<CompanyView> & { position?: PositionView | null };

/** The page of a company whose view can be changed as if days had passed. */
async function openPage(first: Changes, answers: CommandResult[] = []) {
  const fake = fakeClient(answers);
  let view = companyView(first);
  const settle = async () => {
    await act(async () => {
      for (const q of fake.asked.splice(0)) q.answer(q.q === 'rules' ? RULES : view);
    });
  };
  render(<CompanyPage id={20} />);
  await settle();
  await settle();
  return {
    ...fake,
    settle,
    async become(change: Changes) {
      view = companyView(change);
      // As after a command: what is on show is asked for again at once.
      act(() => useStore.setState((s) => ({ commands: s.commands + 1 })));
      await settle();
    },
  };
}
const write = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const confirm = () => act(async () => press('Conferma'));
const dialog = () => screen.getByRole('dialog');
/** The figures of the dialog, by label. */
const facts = () =>
  Object.fromEntries(
    [...dialog().querySelectorAll('.fact')].map((f) => [
      f.querySelector('dt')!.textContent, f.querySelector('dd')!.textContent,
    ]),
  );

describe('subscribing to a round', () => {
  // 1,000 shares at € 10 each, 100,000 already out.
  const open: Changes = { openRound: round(), position: position({ cash: 50_000_00 }) };

  test('says what it leads to, asks to confirm, then does it', async () => {
    const { commands, settle } = await openPage(open);
    write('Importo', '5.000,00');
    expect(screen.getByText(/^€ 5\.000: 500 azioni,/)).toBeTruthy();
    press('Sottoscrivi');
    expect(dialog().textContent).toContain('Alfa');
    expect(facts()).toEqual({
      Importo: '€ 5.000', 'Azioni, al massimo': '500', 'La tua quota, circa': '0,50%', 'Cassa dopo': '€ 45.000',
    });
    expect(commands).toEqual([]);
    await confirm();
    expect(commands).toEqual([{ c: 'subscribeRound', roundId: 5, amount: 5_000_00 }]);
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('€ 5.000');
    expect(screen.getByLabelText<HTMLInputElement>('Importo').value).toBe('');
  });

  test('wrong amounts are refused with a reason, and nothing is sent', async () => {
    const { commands } = await openPage(open);
    const refused: [string, string][] = [
      ['abc', text.errors.invalidAmount],
      ['0', text.errors.invalidAmount],
      ['-100', text.errors.invalidAmount],
      ['50.000,01', text.errors.insufficientCash],
      ['10.000,01', 'L’azienda cerca soltanto € 10.000.'],
      ['999', 'L’ingresso minimo è € 1.000.'],
    ];
    for (const [typed, reason] of refused) {
      write('Importo', typed);
      expect(screen.getByRole('alert').textContent, typed).toBe(reason);
      expect(button('Sottoscrivi').disabled, typed).toBe(true);
      fireEvent.submit(screen.getByLabelText('Importo').closest('form')!);
      expect(screen.queryByRole('dialog'), typed).toBeNull();
    }
    expect(commands).toEqual([]);
  });

  test('a shareholder may go below the minimum, within their right', async () => {
    await openPage({ ...open, openRound: round({ myPreemption: 300_00, myShares: 3_000 }) });
    write('Importo', '300');
    expect(button('Sottoscrivi').disabled).toBe(false);
    write('Importo', '301');
    expect(screen.getByRole('alert').textContent).toContain('fino a € 300 come socio');
  });

  test('a new subscription counts on the money of the old one, which can be withdrawn', async () => {
    const { commands } = await openPage({
      openRound: round({ myCommitment: 6_000_00 }), position: position({ cash: 1_000_00 }),
    });
    write('Importo', '7.000');
    press('Sottoscrivi');
    expect(dialog().textContent).toContain('Prende il posto dei €\u00a06.000');
    expect(facts()['Cassa dopo']).toBe('€ 0');
    press('Annulla');
    press('Ritira');
    await confirm();
    expect(commands).toEqual([{ c: 'cancelSubscription', roundId: 5 }]);
  });
});

test('every refusal of the engine is explained in the dialog, which stays open', async () => {
  const codes: ErrorCode[] = [
    'gameOver', 'invalidAmount', 'insufficientCash', 'insufficientShares', 'belowMinTicket', 'roundClosed',
    'notListed', 'volumeCap', 'notFound', 'notAllowed', 'alreadyOpen',
  ];
  const answers = codes.map((error) => ({ ok: false as const, error }));
  const { settle } = await openPage({ openRound: round(), position: position() }, answers);
  write('Importo', '5.000');
  press('Sottoscrivi');
  for (const code of codes) {
    await confirm();
    await settle();
    expect(within(dialog()).getByRole('alert').textContent).toBe(text.errors[code]);
  }
  expect(screen.queryByRole('status')).toBeNull();
});

describe('listed shares', () => {
  const listed: Changes = {
    price: 12_50, openRound: null,
    position: position({
      cash: 10_000_00, shares: 400, cost: 2_000_00, lossCarry: 500_00, buyableToday: 1_000, sellableToday: 300,
    }),
  };

  test('buying is limited by cash and by the cap of the day', async () => {
    const { commands } = await openPage(listed);
    write('Numero di azioni', '801');
    expect(screen.getByRole('alert').textContent)
      .toBe('Non hai abbastanza soldi in cassa: puoi comprarne al massimo 800.');
    press('Massimo');
    press('Compra');
    expect(facts()).toEqual({ Totale: '€ 10.000', 'La tua quota dopo': '1,2%', 'Cassa dopo': '€ 0' });
    await confirm();
    expect(commands).toEqual([{ c: 'tradeListed', companyId: 20, side: 'buy', shares: 800 }]);
  });

  test('selling tells the tax on the gain, once past losses are used up', async () => {
    const { commands } = await openPage(listed);
    press('Vendi azioni');
    write('Numero di azioni', '301');
    expect(screen.getByRole('alert').textContent).toBe(text.errors.volumeCap);
    write('Numero di azioni', '200');
    press('Vendi');
    // Sold for 2,500 what cost 1,000: 26% of 1,500 - 500.
    expect(facts()).toEqual({
      Incasso: '€ 2.500', Guadagno: '€ 1.500', 'Imposta stimata': '€ 260', 'La tua quota dopo': '0,20%',
      'Cassa dopo': '€ 12.240',
    });
    await confirm();
    expect(commands).toEqual([{ c: 'tradeListed', companyId: 20, side: 'sell', shares: 200 }]);
  });
});

describe('private shares', () => {
  const sellers = [
    { holderId: 31, name: 'Anna Bruni', shares: 60_000 },
    { holderId: 32, name: 'Fondo Uno', shares: 500 },
  ];

  test('an offer goes to the chosen shareholder', async () => {
    const { commands } = await openPage({ openRound: null, position: position({ cash: 5_000_00, sellers }) });
    fireEvent.change(screen.getByLabelText('A chi'), { target: { value: '32' } });
    write('Numero di azioni', '501');
    expect(screen.getByRole('alert').textContent).toBe('Fondo Uno possiede soltanto 500 azioni.');
    write('Numero di azioni', '500');
    write('Prezzo per azione', '10,01');
    expect(screen.getByRole('alert').textContent).toBe(text.errors.insufficientCash);
    write('Prezzo per azione', '9,50');
    press('Fai l’offerta');
    expect(facts()).toMatchObject({ 'Da mettere da parte': '€ 4.750', 'Cassa dopo': '€ 250' });
    await confirm();
    expect(commands).toEqual([
      { c: 'offerBuyPrivate', companyId: 20, sellerId: 32, shares: 500, pricePerShare: 9_50 },
    ]);
  });

  test('a listing warns that it may take long, and says when the tax is worked out', async () => {
    const { commands } = await openPage({ openRound: null, position: position({ shares: 1_000, forSale: 400 }) });
    expect(screen.getByTestId('action-panel').textContent).toContain('può darsi che nessuno compri mai');
    write('Numero di azioni', '601');
    expect(screen.getByRole('alert').textContent).toBe('Puoi mettere in vendita ancora 600 azioni.');
    write('Numero di azioni', '600');
    write('Prezzo per azione', '12');
    press('Metti in vendita');
    expect(facts()).toMatchObject({ 'Totale richiesto': '€ 7.200', Imposta: 'calcolata alla vendita' });
    await confirm();
    expect(commands).toEqual([{ c: 'listForSale', companyId: 20, shares: 600, pricePerShare: 12_00 }]);
  });
});

test('only what is possible is offered, and nothing to who watches', async () => {
  const { become } = await openPage({ openRound: null, position: position() });
  expect(screen.getByTestId('action-panel').textContent).toContain(text.action.nothing);
  await become({ openRound: round(), position: null });
  expect(screen.queryByTestId('action-panel')).toBeNull();
  expect(screen.getByText(text.company.round)).toBeTruthy();
});

describe('a company that ends while its page is open', () => {
  const ended: Changes = {
    status: 'ended', row: null, position: null, openRound: null,
    tombstone: {
      id: 20, name: 'Alfa', sectorId: 'software', fate: 'bankrupt',
      foundedDay: dayFromIso('2020-03-01'), endedDay: dayFromIso('2029-03-14'),
    },
  };

  test('shows how it ended, takes the actions away and sends nothing', async () => {
    const { commands, become } = await openPage({ openRound: round(), position: position() });
    write('Importo', '5.000');
    press('Sottoscrivi');
    expect(dialog()).toBeTruthy();
    await become(ended);
    expect(screen.getByTestId('company-ended').textContent).toContain('fallita');
    expect(screen.queryByTestId('action-panel')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(commands).toEqual([]);
  });

  test('if it ended just before the confirmation, says so and then shows the end', async () => {
    const { become } = await openPage(
      { openRound: round(), position: position() }, [{ ok: false, error: 'notFound' }],
    );
    write('Importo', '5.000');
    press('Sottoscrivi');
    await confirm();
    expect(within(dialog()).getByRole('alert').textContent).toBe(text.errors.notFound);
    await become(ended);
    expect(screen.getByTestId('company-ended')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

test('time waits while the player confirms, and the keyboard does not start it', async () => {
  const { speeds } = await openPage({ openRound: round(), position: position() });
  useStore.setState({ speed: 30 });
  write('Importo', '5.000');
  press('Sottoscrivi');
  expect(speeds).toEqual([0]);
  fireEvent.keyDown(dialog(), { key: '4' });
  fireEvent.keyDown(window, { key: ' ' });
  expect(speeds).toEqual([0]);
  fireEvent.keyDown(dialog(), { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(speeds).toEqual([0, 30]);
});

