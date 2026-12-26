// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { dayFromIso } from '../../src/engine/calendar';
import type { CommandResult, ErrorCode } from '../../src/engine/types';
import type { CharacterView, CompanyView, OfferView, PositionView } from '../../src/engine/viewTypes';
import { it as text } from '../../src/i18n/it';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { useStore } from '../../src/ui/store';
import { RULES, character, companyView, fakeClient, position, round } from './helpers';

const initial = useStore.getState();
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});

type Changes = Partial<CompanyView> & { position?: PositionView | null };

/** The page of a company whose view can be changed as if days had passed. */
async function openPage(first: Changes, answers: CommandResult[] = [], rules = RULES, me?: CharacterView) {
  const fake = fakeClient(answers);
  let view = companyView(first);
  const settle = async () => {
    await act(async () => {
      for (const q of fake.asked.splice(0)) q.answer(q.q === 'rules' ? rules : q.q === 'character' && me !== undefined ? me : view);
    });
  };
  const { container } = render(<CompanyPage id={20} />);
  await settle();
  await settle();
  return {
    ...fake,
    container,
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
      Importo: '€\u00a05.000', 'Azioni, al massimo': '500', 'La tua quota, circa': '0,50%', 'Cassa dopo': '€\u00a045.000',
    });
    expect(commands).toEqual([]);
    await confirm();
    expect(commands).toEqual([{ c: 'subscribeRound', roundId: 5, amount: 5_000_00 }]);
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('€\u00a05.000');
    expect(screen.getByLabelText<HTMLInputElement>('Importo').value).toBe('');
  });

  test('wrong amounts are refused with a reason, and nothing is sent', async () => {
    const { commands } = await openPage(open);
    const refused: [string, string][] = [
      ['abc', text.errors.invalidAmount],
      ['0', text.errors.invalidAmount],
      ['-100', text.errors.invalidAmount],
      ['50.000,01', text.errors.insufficientCash],
      ['10.000,01', 'L’azienda cerca soltanto €\u00a010.000.'],
      ['999', 'L’ingresso minimo è €\u00a01.000.'],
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
    expect(screen.getByRole('alert').textContent).toContain('fino a €\u00a0300 come socio');
  });

  test('a new subscription counts on the money of the old one, which can be withdrawn', async () => {
    const { commands } = await openPage({
      openRound: round({ myCommitment: 6_000_00 }), position: position({ cash: 1_000_00 }),
    });
    write('Importo', '7.000');
    press('Sottoscrivi');
    expect(dialog().textContent).toContain('Prende il posto dei €\u00a06.000');
    expect(facts()['Cassa dopo']).toBe('€\u00a00');
    press('Annulla');
    press('Ritira');
    expect(facts()).toEqual({ 'Tornano in cassa': '€\u00a06.000', 'Cassa dopo': '€\u00a07.000' });
    await confirm();
    expect(commands).toEqual([{ c: 'cancelSubscription', roundId: 5 }]);
  });
});

test('every refusal of the engine is explained in the dialog, which stays open', async () => {
  const codes: ErrorCode[] = [
    'gameOver', 'invalidAmount', 'insufficientCash', 'insufficientShares', 'belowMinTicket', 'roundClosed',
    'notListed', 'volumeCap', 'notFound', 'notAllowed', 'alreadyOpen',
    'insiderPeriod', 'tooLate', 'alreadyDeferred', 'protected',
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
    expect(screen.getByTestId('action-panel').textContent).toContain('Prezzo di oggi€\u00a012,50');
    press('Massimo');
    press('Compra');
    expect(facts()).toEqual({ Totale: '€\u00a010.000', 'La tua quota dopo': '1,2%', 'Cassa dopo': '€\u00a00' });
    await confirm();
    expect(commands).toEqual([{ c: 'tradeListed', companyId: 20, side: 'buy', shares: 800 }]);
  });

  test('the cost of a trade is shown, counted in what is paid and in what is received, and leaves room for itself', async () => {
    await openPage(listed, [], { ...RULES, dealingCost: 0.005 });
    expect(screen.getByTestId('action-panel').textContent).toContain('Ogni scambio in borsa costa lo 0,50% dell’importo.');
    press('Massimo');
    press('Compra');
    expect(facts()).toEqual({
      Commissione: '€\u00a049,75', Totale: '€\u00a09.999,75', 'La tua quota dopo': '1,2%', 'Cassa dopo': '€\u00a00,25',
    });
  });

  test('says when it is the market that has no more shares, not the day', async () => {
    const publicHolds = (shares: number): Changes => ({
      ...listed,
      holders: shares === 0 ? [] : [{ holderId: 0, name: 'public', kind: 'public', stake: shares / 100_000 }],
      position: position({ buyableToday: Math.min(shares, 1_000) }),
    });
    const { become } = await openPage(publicHolds(0));
    write('Numero di azioni', '1');
    expect(screen.getByRole('alert').textContent).toBe('Sul mercato non ci sono azioni da comprare.');
    await become(publicHolds(70));
    write('Numero di azioni', '71');
    expect(screen.getByRole('alert').textContent).toBe('Sul mercato restano soltanto 70 azioni.');
    await become(publicHolds(5_000));
    write('Numero di azioni', '1.001');
    expect(screen.getByRole('alert').textContent).toBe(text.errors.volumeCap);
  });

  test('what is held is told with what each share cost and since when, and a sale with its yearly return', async () => {
    const held = position({
      cash: 10_000_00, shares: 400, cost: 2_000_00, sellableToday: 300, heldSinceIso: '2024-09-23', heldDays: 830, costDays: 730,
    });
    await openPage({ ...listed, position: held });
    // Said to whoever is about to sell; elsewhere the panel has no room for a line more.
    expect(screen.getByTestId('action-panel').textContent).toContain('Possiedi 400 azioni (0,40%), pagate €\u00a02.000.');
    expect(screen.getByTestId('action-panel').textContent).not.toContain('In media');
    press('Vendi azioni');
    expect(screen.getByTestId('action-panel').textContent)
      .toContain('Possiedi 400 azioni (0,40%), pagate €\u00a02.000. In media €\u00a05 l’una. Le possiedi da 2 anni e 3 mesi.');
    write('Numero di azioni', '200');
    press('Vendi');
    // Sold for 2,500 what cost 1,000 two years ago: two and a half times, 58% a year.
    expect(facts()).toMatchObject({ 'Sul prezzo pagato': '+150,0%', 'Rendimento annuo': '+58,1% l’anno' });
    expect(dialog().querySelector('.gain')!.textContent).toBe('€\u00a01.500');
  });

  test('selling tells the tax on the gain, once past losses are used up', async () => {
    const { commands } = await openPage(listed);
    press('Vendi azioni');
    write('Numero di azioni', '301');
    expect(screen.getByRole('alert').textContent).toBe(text.errors.volumeCap);
    write('Numero di azioni', '200');
    press('Vendi');
    // Sold for 2,500 what cost 1,000, € 5 a share: 26% of 1,500 - 500. When they were bought is not known.
    expect(facts()).toEqual({
      'Prezzo medio pagato': '€\u00a05 per azione', 'Pagate in tutto': '€\u00a01.000',
      Incasso: '€\u00a02.500', Guadagno: '€\u00a01.500', 'Sul prezzo pagato': '+150,0%', 'Rendimento annuo': 'non disponibile',
      'Imposta stimata': '€\u00a0260', 'La tua quota dopo': '0,20%', 'Cassa dopo': '€\u00a012.240',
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
    write('Numero di azioni', '100');
    write('Prezzo per azione', '1');
    expect(button('Fai l’offerta').disabled).toBe(true); // to nobody in particular
    fireEvent.change(screen.getByLabelText('A chi'), { target: { value: '32' } });
    write('Numero di azioni', '501');
    expect(screen.getByRole('alert').textContent).toBe('Fondo Uno possiede soltanto 500 azioni.');
    write('Numero di azioni', '500');
    write('Prezzo per azione', '10,01');
    expect(screen.getByRole('alert').textContent).toBe(text.errors.insufficientCash);
    write('Prezzo per azione', '9,50');
    press('Fai l’offerta');
    expect(facts()).toMatchObject({ 'Da mettere da parte': '€\u00a04.750', 'Cassa dopo': '€\u00a0250' });
    await confirm();
    expect(commands).toEqual([
      { c: 'offerBuyPrivate', companyId: 20, sellerId: 32, shares: 500, pricePerShare: 9_50 },
    ]);
  });

  test('an offer never changes hands by itself: a seller who is gone is told and cleared', async () => {
    const { commands, become } = await openPage({ openRound: null, position: position({ sellers }) });
    fireEvent.change(screen.getByLabelText('A chi'), { target: { value: '32' } });
    write('Numero di azioni', '100');
    write('Prezzo per azione', '9');
    press('Fai l’offerta');
    await become({ openRound: null, position: position({ sellers: sellers.slice(0, 1) }) });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('Fondo Uno non è più disponibile: scegli un altro socio.');
    expect(screen.getByLabelText<HTMLSelectElement>('A chi').value).toBe('');
    expect(button('Fai l’offerta').disabled).toBe(true);
    // Coming back does not choose them again.
    await become({ openRound: null, position: position({ sellers }) });
    expect(screen.getByLabelText<HTMLSelectElement>('A chi').value).toBe('');
    expect(commands).toEqual([]);
  });

  const offer = {
    id: 9, companyId: 20, companyName: 'Alfa', sellerId: 31, sellerName: 'Anna Bruni', sellerKind: 'person', shares: 100,
    pricePerShare: 5_00, decidesIso: '2027-01-08',
  };

  test('who already has an offer cannot be chosen, and withdrawing it says the cash after', async () => {
    const { commands } = await openPage({
      openRound: null, position: position({ cash: 1_000_00, sellers, offers: [offer] }),
    });
    const options = within(screen.getByLabelText('A chi')).getAllByRole<HTMLOptionElement>('option');
    expect(options.map((o) => [o.textContent, o.disabled])).toEqual([
      ['Scegli un socio', true], ['Anna Bruni, offerta in corso', true], ['Fondo Uno, 0,50%', false],
    ]);
    press('Ritira');
    expect(facts()).toEqual({ 'Tornano in cassa': '€\u00a0500', 'Cassa dopo': '€\u00a01.500' });
    await confirm();
    expect(commands).toEqual([{ c: 'cancelOffer', offerId: 9 }]);
  });

  test('what was just done is told of that operation only, with its figures', async () => {
    const at = (offers: OfferView[]) => (
      { openRound: null, position: position({ sellers, offers }) });
    const newest = { ...offer, id: 12, sellerId: 32, sellerName: 'Fondo Uno', sellerKind: 'fund', shares: 200, pricePerShare: 9_00 };
    const { become, commands } = await openPage(at([offer]));
    fireEvent.change(screen.getByLabelText('A chi'), { target: { value: '32' } });
    write('Numero di azioni', '200');
    write('Prezzo per azione', '9');
    press('Fai l’offerta');
    await confirm();
    // Until the new offer shows up, the box of the old one does not speak for it.
    expect(document.querySelector('.pending-item')!.textContent).not.toContain('Fatto');
    expect(screen.getByRole('status').textContent).toContain('Fondo Uno');

    await become(at([offer, newest]));
    const status = screen.getByRole('status').textContent;
    for (const part of ['Fatto', 'Fondo Uno', '200 azioni', '€\u00a09', '€\u00a01.800']) expect(status).toContain(part);

    await become(at([offer]));
    expect(screen.queryByRole('status')).toBeNull();
    const box = document.querySelector('.pending-item')!.textContent;
    for (const part of ['Anna Bruni', '100 azioni', '€\u00a05', '€\u00a0500']) expect(box).toContain(part);
    press('Ritira');
    await confirm();
    expect(commands.at(-1)).toEqual({ c: 'cancelOffer', offerId: 9 });
  });

  test('the other operations under way open on their own list', async () => {
    const listing = {
      id: 40, companyId: 20, companyName: 'Alfa', shares: 10, pricePerShare: 12_00, openedIso: '2027-01-01',
      isAboveEstimate: false, isOld: false,
    };
    await openPage({
      openRound: null,
      position: position({
        shares: 1_000, sellers, offers: [offer, { ...offer, id: 10 }],
        listings: [listing, { ...listing, id: 41 }, { ...listing, id: 42 }],
      }),
    });
    expect(screen.getByTestId('action-panel').textContent).not.toContain('può darsi che nessuno compri mai');
    fireEvent.click(screen.getByRole('link', { name: '+2 altre' }));
    expect(useStore.getState()).toMatchObject({ screen: 'deals', dealsTab: 'listings' });
    press('Offri a un socio');
    fireEvent.click(screen.getByRole('link', { name: '+1 altra' }));
    expect(useStore.getState().dealsTab).toBe('offers');
  });

  test('a listing warns that it may take long, and estimates the tax at the asked price', async () => {
    const { commands } = await openPage({ openRound: null, position: position({ shares: 1_000, cost: 4_000_00, lossCarry: 800_00, forSale: 400 }) });
    expect(screen.getByTestId('action-panel').textContent).toContain('può darsi che nessuno compri mai');
    write('Numero di azioni', '601');
    expect(screen.getByRole('alert').textContent).toBe('Puoi mettere in vendita ancora 600 azioni.');
    write('Numero di azioni', '600');
    write('Prezzo per azione', '12');
    press('Metti in vendita');
    // Cost 2,400: 26% of 4,800 - 800.
    expect(facts()).toMatchObject({ 'Totale richiesto': '€\u00a07.200', Guadagno: '€\u00a04.800', 'Imposta stimata': '€\u00a01.040' });
    expect(dialog().textContent).toContain('possono cambiarla');
    await confirm();
    expect(commands).toEqual([{ c: 'listForSale', companyId: 20, shares: 600, pricePerShare: 12_00 }]);
  });

  test('shares that came with a post are not offered for sale before their day, which is said', async () => {
    const locked = { why: 'post' as const, shares: 300, untilIso: '2028-01-01' };
    const line = '300 azioni ricevute con l’incarico: si possono vendere dal 1 gen 2028. Se te ne vai prima, tornano all’azienda.';
    await openPage({ openRound: null, position: position({ shares: 1_000, forSale: 400, locked }) });
    expect(screen.getByTestId('action-panel').textContent).toContain(line);
    write('Numero di azioni', '301');
    expect(screen.getByRole('alert').textContent).toBe('Puoi mettere in vendita ancora 300 azioni.');
    cleanup();
    await openPage({ openRound: null, position: position({ shares: 300, locked }) });
    expect(screen.getByTestId('action-panel').textContent).toContain(line);
    expect(screen.queryByRole('button', { name: 'Metti in vendita' })).toBeNull();
  });

  test('nor those of a company the player has just founded, for a reason of its own', async () => {
    await openPage({ openRound: null, position: position({ shares: 300, locked: { why: 'founder', shares: 300, untilIso: '2030-01-01' } }) });
    const text = screen.getByTestId('action-panel').textContent;
    expect(text).toContain('300 azioni non si possono ancora vendere: l’azienda l’hai fondata tu');
    expect(text).toContain('al più tardi dal 1 gen 2030');
    expect(text).not.toContain('incarico');
  });
});

test('pressing twice sends one command, and after a refusal the keyboard still works', async () => {
  const { commands } = await openPage(
    { openRound: round(), position: position() }, [{ ok: false, error: 'roundClosed' }],
  );
  write('Importo', '5.000');
  press('Sottoscrivi');
  const yes = button('Conferma');
  yes.focus();
  await act(async () => {
    yes.click();
    yes.click();
  });
  expect(commands).toHaveLength(1);
  expect(within(dialog()).getByRole('alert')).toBeTruthy();
  expect(document.activeElement).toBe(dialog());
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a round that closes under the open dialog says so', async () => {
  const { commands, become } = await openPage({ openRound: round(), position: position() });
  write('Importo', '5.000');
  press('Sottoscrivi');
  await become({ openRound: null, position: position() });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('L’aumento di capitale si è chiuso.');
  expect(commands).toEqual([]);
});

test('a share is singular', async () => {
  await openPage({ openRound: null, position: position({ shares: 1, cost: 5_00 }) });
  write('Numero di azioni', '1');
  write('Prezzo per azione', '6');
  press('Metti in vendita');
  expect(dialog().textContent).toContain('Metti in vendita 1 azione di Alfa, a €\u00a06 per azione.');
  expect(dialog().textContent).not.toMatch(/tutte insieme|se le vendi/);
  await confirm();
  expect(screen.getByRole('status').textContent).toBe('Fatto: hai messo in vendita 1 azione.');
});

test('the chart of a private company shows its value as a rough estimate, the rest exactly', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const history = ['2027-01-01', '2027-02-01'].map((dateIso) => (
    { dateIso, revenue: 12_345_00, profit: -1_234_00, valuation: 1_625_074_00 }));
  const { container, become } = await openPage({ history });
  const readout = () => container.querySelector('.chart-readout strong')!.textContent;
  expect(readout()).toBe('stima~€\u00a01.600.000');
  press('Fatturato mensile');
  expect(readout()).toBe('€\u00a012.345');
  press('Valutazione');
  const row = companyView().row!;
  await become({ history, row: { ...row, listed: true }, price: 10_00 });
  expect(readout()).toBe('€\u00a01.625.074');
  vi.unstubAllGlobals();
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


describe('while the shareholders decide on a sale or a listing', () => {
  const NOTICE = 'Gli scambi privati su questa azienda sono sospesi';
  const held = position({ shares: 1_000, cost: 10_000_00, sellers: [{ holderId: 7, name: 'Ugo Riva', shares: 500 }] });

  test('private trades give way to a notice, and come back after it', async () => {
    const page = await openPage({ dealFrozen: true, position: held });
    const panel = () => screen.getByTestId('action-panel').textContent;
    expect(panel()).toContain(NOTICE);
    expect(screen.queryByRole('button', { name: 'Metti in vendita' })).toBeNull();
    press('Offri a un socio');
    expect(panel()).toContain(NOTICE);
    expect(screen.queryByRole('button', { name: 'Fai l’offerta' })).toBeNull();
    await page.become({ position: held });
    expect(panel()).not.toContain(NOTICE);
    expect(button('Fai l’offerta')).toBeTruthy();
  });

  test('an offer far below what the player thinks says that a person may take it badly, where people keep things in mind', async () => {
    const sellers = [{ holderId: 7, name: 'Ugo Riva', shares: 500, isPerson: true }, { holderId: 8, name: 'Fondo Arno', shares: 500 }];
    // [who, how much of the least they are thought to be worth, whether the character has been chosen, whether it is said]
    for (const [who, part, choose, isSaid] of [[7, 0.5, null, true], [7, 0.9, null, false], [8, 0.5, null, false], [7, 0.5, { least: 2, most: 3 }, false]] as const) {
      const view = companyView({ position: { ...held, sellers } });
      const low = view.row!.valuation.low / view.sharesOutstanding / 100;
      const page = await openPage({ position: { ...held, sellers } }, [], RULES, character({ choose: choose as never }));
      press('Offri a un socio');
      await page.settle();
      fireEvent.change(screen.getByLabelText('A chi'), { target: { value: String(who) } });
      write('Numero di azioni', '100');
      write('Prezzo per azione', (low * part).toFixed(2).replace('.', ','));
      press('Fai l’offerta');
      expect(dialog().textContent!.includes('potrebbe prendersela'), `${who} ${part}`).toBe(isSaid);
      cleanup();
    }
  });

  test('an offer or a listing still open stays in sight, and can be withdrawn', async () => {
    const offer: OfferView = {
      id: 31, companyId: 20, companyName: 'Alfa', sellerId: 7, sellerName: 'Ugo Riva', sellerKind: 'person', shares: 100,
      pricePerShare: 5_00, decidesIso: '2027-01-08',
    };
    const listing = {
      id: 32, companyId: 20, companyName: 'Alfa', shares: 40, pricePerShare: 12_00, openedIso: '2027-01-01',
      isAboveEstimate: false, isOld: false,
    };
    const panel = () => screen.getByTestId('action-panel').textContent;
    const { commands } = await openPage({
      dealFrozen: true, position: { ...held, offers: [offer], listings: [listing] },
    });
    expect(panel()).toContain('40 azioni a €\u00a012, €\u00a0480 in tutto');
    expect(panel()).toContain(NOTICE);
    expect(screen.queryByLabelText('Numero di azioni')).toBeNull();
    press('Ritira');
    await confirm();

    press('Offri a un socio');
    expect(panel()).toContain('Offerta a Ugo Riva: 100 azioni a €\u00a05, €\u00a0500 da parte');
    expect(panel()).toContain(NOTICE);
    expect(screen.queryByLabelText('A chi')).toBeNull();
    press('Ritira');
    await confirm();
    expect(commands).toEqual([{ c: 'cancelListing', listingId: 32 }, { c: 'cancelOffer', offerId: 31 }]);
  });

  test('a round can still be subscribed, and listed shares traded', async () => {
    await openPage({ dealFrozen: true, position: held, openRound: round() });
    expect(button('Sottoscrivi')).toBeTruthy();
    expect(screen.getByTestId('action-panel').textContent).not.toContain(NOTICE);
    cleanup();
    await openPage({ dealFrozen: true, price: 10_00, position: position({ shares: 10, sellableToday: 10 }) });
    expect(button('Compra')).toBeTruthy();
  });

  test('an operation refused because it has just begun says so', async () => {
    const answers = [{ ok: false as const, error: 'notAllowed' as const }];
    const page = await openPage({ position: held }, answers);
    write('Numero di azioni', '10');
    write('Prezzo per azione', '5');
    press('Metti in vendita');
    await confirm();
    expect(within(dialog()).getByRole('alert').textContent).toContain('un’operazione straordinaria');
    await page.become({ dealFrozen: true, position: held });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('action-panel').textContent).toContain(NOTICE);

    cleanup();
    await openPage({ position: { ...held, shares: 0 } }, answers);
    fireEvent.change(screen.getByLabelText('A chi'), { target: { value: '7' } });
    write('Numero di azioni', '10');
    write('Prezzo per azione', '5');
    press('Fai l’offerta');
    await confirm();
    expect(within(dialog()).getByRole('alert').textContent).toContain('un’operazione straordinaria');
  });
});
