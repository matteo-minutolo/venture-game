// @vitest-environment jsdom
/** Founding a company from the game itself, and what its founder then does on its page. */
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { CommandResult, SavedShape } from '../../src/engine/types';
import type { CompanyView } from '../../src/engine/viewTypes';
import '../../src/logos/v2/styles';
import { companyLogo, generateLogo } from '../../src/logos/v2/generate';
import { readSavedLogo, saveLogo } from '../../src/logos/v2/save';
import { App } from '../../src/ui/App';
import { CompanyMark } from '../../src/ui/components/CompanyMark';
import { LayeredMark } from '../../src/ui/components/logos/LayeredMark';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { useStore } from '../../src/ui/store';
import { answerAll, fakeClient, round, RULES, settle } from './helpers';
import { CAREER } from './samples/career';
import { COMPANY_FOUNDED, COMPANY_FOUNDED_LONG_AGO, COMPANY_FOUNDED_WITH_OTHERS, MARKS_WITH_LOGOS, PLAYER_LOGO, UNREADABLE_LOGO } from './samples/founded';
import { FOUNDING, LEADERS, moneyMonths } from './samples/founding';
import { ITEM_FOR_CHAIR } from './samples/motion';

vi.setConfig({ testTimeout: 30_000 });
// The editor and the drawings are loaded when they are needed.
configure({ asyncUtilTimeout: 10_000 });
const initial = useStore.getState();
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});
const state = () => useStore.getState();
const text = () => document.body.textContent!.replaceAll('\u00a0', ' ');
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });

function game(answers: CommandResult[] = [], company: CompanyView = COMPANY_FOUNDED) {
  const client = fakeClient(answers);
  useStore.setState({
    hasPlayer: true, marks: { seed: 2027, sectors: MARKS_WITH_LOGOS.sectors, byId: new Map(MARKS_WITH_LOGOS.companies.map(([id, ...rest]) => [id, rest])), upTo: 76, upToHolding: 0 },
  });
  const known = {
    career: CAREER, portfolio: [], founding: FOUNDING, leaders: LEADERS, moneyMonths: moneyMonths as (args: unknown[]) => unknown, nameProblem: null,
    rules: RULES, company, marks: { ...MARKS_WITH_LOGOS, companies: [[77, 0, 'Lumenova', PLAYER_LOGO]] },
  };
  return { ...client, reply: () => answerAll(client.asked, known) };
}

describe('the way to a new company', () => {
  test.each(['career', 'portfolio'] as const)('begins from the screen %s', async (from) => {
    const { reply } = game();
    useStore.setState({ screen: from });
    render(<App />);
    await reply();
    fireEvent.click(screen.getByRole('link', { name: 'Fonda un’azienda' }));
    expect(state().screen).toBe('found');
    await reply();
    expect(screen.getByTestId('found-company')).toBeTruthy();
    expect(text()).toContain('Come si chiama?');
  });

  const COMMAND = { c: 'foundCompany', sectorId: 'software', name: 'Lumenova', capital: 50_000_00, lead: null, poolPermille: 0, logo: null } as const;

  test('tells which company was born, or why none was', async () => {
    game([{ ok: true, companyId: 77 }, { ok: false, error: 'termsChanged' }, { ok: true }]);
    expect(await act(() => state().found(COMMAND))).toEqual({ companyId: 77 });
    expect(await act(() => state().found(COMMAND))).toEqual({ refusal: 'termsChanged' });
    // It should never happen; the player is told that something went wrong, and is not sent to a page that is not there.
    expect(await act(() => state().found(COMMAND))).toEqual({ refusal: 'failed' });
    // After a refusal too everything on show is asked for again: who would lead it has changed.
    expect(state().commands).toBe(3);
  });

  test('ends on its page, and going back does not open four empty steps', async () => {
    const { reply } = game([{ ok: true, companyId: 77 }]);
    render(<App />);
    act(() => state().go('career'));
    act(() => state().go('found'));
    const before = history.length;
    act(() => state().go('company', { companyId: 77 }, { instead: true }));
    await reply();
    expect(history.length).toBe(before);
    expect(location.hash).toBe('#/azienda/77');
  });

  test('draws the logo of the player on a company born after the marks were told', async () => {
    const { reply } = game();
    render(<CompanyMark id={77} name="Lumenova" size="page" />);
    await reply();
    await waitFor(() => expect(document.querySelector('.mark img')).not.toBeNull());
    expect(state().marks!.byId.get(77)![2]).toEqual(PLAYER_LOGO);
  });
});

/** The picture of a logo as large as beside a title. */
async function picture(logo: ReturnType<typeof readSavedLogo>): Promise<string> {
  const { container, unmount } = render(<LayeredMark logo={logo!} size={56} />);
  await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
  const { src } = container.querySelector('img')!;
  unmount();
  return src;
}

describe('the logo of a founded company', () => {
  const shown = async (id: number, name: string) => {
    const { container, unmount } = render(<CompanyMark id={id} name={name} size="page" />);
    await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
    const { src } = container.querySelector('img')!;
    unmount();
    return src;
  };

  test('is the one the player gave it; the automatic one if that cannot be read', async () => {
    game();
    expect(await shown(20, 'Alfa')).toBe(await picture(readSavedLogo(PLAYER_LOGO)));
    expect(await shown(30, 'Beta')).toBe(await picture(companyLogo(2027, 30, 'Beta', 'software', 1)));
    expect(await shown(40, 'Gamma')).toBe(await picture(companyLogo(2027, 40, 'Gamma', 'software', 1)));
  });

  test('never becomes markup of the page', async () => {
    game();
    const nasty: SavedShape = [2, 'linea', 100, 'ff0000', [['t', '"><img src=x onerror=alert(1)>', 50, 50, 20, '0', 0, 0, 0, 'x']]];
    act(() => useStore.setState({ marks: { ...state().marks!, byId: new Map([[20, [0, 'Alfa', nasty] as const]]) } }));
    expect(await shown(20, 'Alfa')).toBe(await picture(companyLogo(2027, 20, 'Alfa', 'software', 1)));
  });

  test('changes everywhere as soon as another is chosen, and not if the game says no', async () => {
    const { reply, commands } = game([{ ok: true }, { ok: false, error: 'notAllowed' }]);
    render(<CompanyPage id={20} />);
    await reply();
    await waitFor(() => expect(button('Cambia logo').disabled).toBe(false));
    const choose = async () => {
      fireEvent.click(button('Cambia logo'));
      const dialog = screen.getByRole('dialog', { name: 'Il logo di Alfa' });
      fireEvent.click(await within(dialog).findByRole('button', { name: 'Usa questo logo' }));
      await settle();
    };
    await choose();
    expect(commands).toEqual([{ c: 'setLogo', companyId: 20, logo: PLAYER_LOGO }]);
    expect(state().done).toMatchObject({ text: 'Il logo nuovo è al suo posto.' });
    const other = saveLogo(generateLogo(2027, 9, 'Alfa', 'software'));
    await act(() => state().run({ c: 'setLogo', companyId: 20, logo: other }));
    expect(state().marks!.byId.get(20)![2]).toEqual(PLAYER_LOGO);
    await act(() => state().run({ c: 'setLogo', companyId: 20, logo: other }));
    expect(state().marks!.byId.get(20)![2]).toEqual(other);
    await act(() => state().run({ c: 'setLogo', companyId: 20, logo: null }));
    expect(state().marks!.byId.get(20)).toHaveLength(2);
  });

  test('is opened from the automatic one if the one kept cannot be read', async () => {
    const { reply, commands } = game([], { ...COMPANY_FOUNDED, row: { ...COMPANY_FOUNDED.row!, id: 30, name: 'Beta' } });
    expect(state().marks!.byId.get(30)![2]).toBe(UNREADABLE_LOGO);
    render(<CompanyPage id={30} />);
    await reply();
    await waitFor(() => expect(button('Cambia logo').disabled).toBe(false));
    fireEvent.click(button('Cambia logo'));
    fireEvent.click(await screen.findByRole('button', { name: 'Usa questo logo' }));
    await settle();
    expect(commands).toEqual([{ c: 'setLogo', companyId: 30, logo: saveLogo(companyLogo(2027, 30, 'Beta', 'software', 1)) }]);
  });
});

test('who has led only companies just born reads why nobody offers them another', async () => {
  const words = 'Hai guidato solo aziende appena nate';
  for (const ledOnlyNewborn of [true, false]) {
    const { asked } = game();
    useStore.setState({ screen: 'career' });
    render(<App />);
    await answerAll(asked, { rules: RULES, career: { ...CAREER, ledOnlyNewborn } });
    expect(screen.getByTestId('job-search').textContent!.includes(words)).toBe(ledOnlyNewborn);
    cleanup();
  }
});

describe('what a founder reads on the page', () => {
  const open = async (company: CompanyView) => {
    const client = game([], company);
    render(<CompanyPage id={20} />);
    await client.reply();
    return client;
  };

  test('alone, they may close it at once, after being told what it means', async () => {
    const { commands } = await open({ ...COMPANY_FOUNDED, canPropose: true, governance: { ...COMPANY_FOUNDED.governance!, board: null } });
    const desk = screen.getByTestId('founder-desk');
    expect(desk.textContent).toContain('per i dirigenti');
    // Not also by a vote with nobody to vote, and nobody is asked for anything.
    expect(screen.getByTestId('propose-vote').textContent).toContain('lo decidi tu');
    expect(screen.getByTestId('propose-vote').textContent).not.toContain('Liquidazione');
    fireEvent.click(within(desk).getByRole('button', { name: 'Chiudi l’azienda' }));
    const dialog = screen.getByRole('dialog', { name: 'Vuoi chiudere Alfa?' });
    expect(dialog.textContent).toContain('non si torna indietro');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Conferma' }));
    await settle();
    expect(commands).toEqual([{ c: 'closeCompany', companyId: 20 }]);
    expect(state().done).toMatchObject({ text: 'Alfa ha chiuso.' });
  });

  const own = { ...COMPANY_FOUNDED, position: { ...COMPANY_FOUNDED.position!, cash: 90_000_00 } };

  test('they put more of their own money in it, knowing how long it lasts and what part they then have', async () => {
    const { commands } = await open({ ...own, sharesOutstanding: 125_000 });
    const desk = screen.getByTestId('founder-desk');
    fireEvent.click(within(desk).getByRole('button', { name: 'Metti altri soldi tuoi' }));
    const field = within(desk).getByLabelText('Quanto ci metti ancora');
    const submit = within(desk).getByRole<HTMLButtonElement>('button', { name: 'Mettili' });
    fireEvent.change(field, { target: { value: '0,1' } });
    expect(desk.textContent).toContain('il prezzo di un’azione');
    fireEvent.change(field, { target: { value: '100.000' } });
    expect(desk.textContent).toContain('Non hai abbastanza soldi in cassa.');
    expect(submit.disabled).toBe(true);
    fireEvent.change(field, { target: { value: '30.000,20' } });
    expect(text()).toContain('€ 30.000,20: senza vendite, circa 5 mesi in più.');
    fireEvent.click(submit);
    const dialog = screen.getByRole('dialog', { name: 'Vuoi mettere altri soldi?' });
    const said = dialog.textContent!.replaceAll('\u00a0', ' ');
    // The cents that do not make a share stay where they are.
    for (const part of ['€ 30.000 passano dalle tue tasche alla cassa di Alfa', '100.000', 'da 80,0% a 88,9%', 'circa 5 mesi', '€ 60.000', 'li perdi']) expect(said).toContain(part);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Conferma' }));
    await settle();
    expect(commands).toEqual([{ c: 'addOwnMoney', companyId: 20, amount: 30_000_20 }]);
    expect(within(desk).getByRole('status').textContent!.replaceAll('\u00a0', ' ')).toBe('Fatto: € 30.000 sono nella cassa di Alfa.');
    expect(within(desk).queryByLabelText('Quanto ci metti ancora')).toBeNull();
  });

  test.each([['notMajority', 'solo quando hai più di metà'], ['voteOpen', 'I soci stanno votando']] as const)('or why they cannot: %s', async (block, words) => {
    await open({ ...own, founded: { ...own.founded!, addMoney: { pricePerShare: 30, burnM: 0, costsAhead: [], cash: 0, block } } });
    expect(screen.getByTestId('founder-desk').textContent).toContain(words);
    expect(screen.queryByRole('button', { name: 'Metti altri soldi tuoi' })).toBeNull();
  });

  test('money that ends a vote on new capital says that it does', async () => {
    const vote = { ...ITEM_FOR_CHAIR, kind: 'capitalIncrease' as const, status: 'open' as const, waitsForMeeting: false };
    const { asked } = await open({ ...own, openMotions: [vote] });
    const desk = screen.getByTestId('founder-desk');
    fireEvent.click(within(desk).getByRole('button', { name: 'Metti altri soldi tuoi' }));
    fireEvent.change(within(desk).getByLabelText('Quanto ci metti ancora'), { target: { value: '30.000' } });
    fireEvent.click(within(desk).getByRole('button', { name: 'Mettili' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
    await settle();
    expect(within(desk).getByRole('status').textContent).not.toContain('ritirata');
    await answerAll(asked, { company: { ...own, openMotions: [] }, rules: RULES });
    expect(within(desk).getByRole('status').textContent).toContain('la richiesta di nuovo capitale su cui si votava è ritirata.');
  });

  test('while new capital is being raised it cannot be closed, and says why', async () => {
    await open({ ...own, founded: { ...own.founded!, close: null, closeBlock: 'raising' } });
    expect(screen.getByTestId('founder-desk').textContent).toContain('finché non finisce, l’azienda non si può chiudere.');
    expect(screen.queryByRole('button', { name: 'Chiudi l’azienda' })).toBeNull();
  });

  test('where nobody else would put money in it, it points to their own', async () => {
    await open({ ...own, mandate: { ...own.mandate!, round: 'notReady' } });
    expect(screen.getByTestId('mandate').textContent).toContain('Intanto puoi mettere altri soldi tuoi: il pulsante è in «La tua azienda».');
  });

  test('in a round priced below their estimate they take their part alone, and may put in less than before', async () => {
    const openRound = round({ most: 2_000_00, myPreemption: 2_000_00, myShares: 100_000, myCommitment: 1_500_00, cheapForFounder: true });
    await open({ ...own, openRound });
    expect(text()).toContain('l’azienda l’hai fondata e la guidi tu: puoi sottoscrivere solo la tua parte, fino a € 2.000');
    expect(text()).not.toContain('Il prezzo lo hai chiesto tu');
    const field = screen.getByLabelText('Importo');
    fireEvent.change(field, { target: { value: '2.500' } });
    expect(text()).toContain('puoi sottoscrivere al massimo € 2.000, cioè la tua parte.');
    fireEvent.change(field, { target: { value: '1.000' } });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Sottoscrivi' }).disabled).toBe(false);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Ritira' }).disabled).toBe(false);
  });

  test('who takes most of a round of their own company is told that it leaves no room for the money of others', async () => {
    await open({ ...own, openRound: round({ myShares: 100_000 }) });
    const field = screen.getByLabelText('Importo');
    fireEvent.change(field, { target: { value: '4.000' } });
    expect(text()).not.toContain('prendono il posto dei loro');
    fireEvent.change(field, { target: { value: '9.000' } });
    expect(text()).toContain('Se anche altri vogliono investire, i tuoi soldi prendono il posto dei loro.');
  });

  test('new capital that would leave them half or less says what they lose', async () => {
    await open({ ...own, sharesOutstanding: 180_000, position: { ...own.position, shares: 100_000 } });
    fireEvent.click(within(screen.getByTestId('mandate')).getByRole('button', { name: 'Chiedi capitale' }));
    const price = own.roundTerms!.maxPrice;
    const ask = (shares: number) => {
      fireEvent.change(within(screen.getByTestId('mandate')).getByLabelText('Quanto raccogliere'), { target: { value: String((shares * price) / 100).replace('.', ',') } });
      fireEvent.change(within(screen.getByTestId('mandate')).getByLabelText('Prezzo per azione'), { target: { value: String(price / 100).replace('.', ',') } });
      fireEvent.click(screen.getByRole('button', { name: 'Continua' }));
    };
    ask(30_000);
    expect(screen.getByRole('dialog').textContent).toContain('non avresti più la metà delle azioni');
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    ask(10_000);
    expect(screen.getByRole('dialog').textContent).not.toContain('non avresti più la metà');
  });

  test.each([[14, 'I soldi bastano ancora per circa 14 mesi: gli investitori ti ascolteranno quando basteranno per meno di 6 mesi.'], [null, 'per ora non perde soldi']])('while its money lasts, investors do not listen: %s', async (months, words) => {
    await open({ ...own, mandate: { ...own.mandate!, round: 'moneyLasts' }, roundTerms: { ...own.roundTerms!, moneyLasts: { months, below: 6 } } });
    expect(screen.getByTestId('mandate').textContent!.replaceAll('\u00a0', ' ')).toContain(words);
  });

  test('in the red: what it takes to get past the end of the month, by when, when it fails, and that less than that does not save it', async () => {
    const red = { needs: { total: 16_000_00, owed: 10_963_00, costs: 5_037_00 }, dueIso: '2028-01-01', failsIso: '2028-01-01' };
    await open({ ...own, red, founded: { ...own.founded!, addMoney: { ...own.founded!.addMoney!, burnM: 5_000_00, cash: -10_963_00, costsAhead: [5_000_00, 10_000_00, 16_000_00, 23_000_00], block: null } } });
    const said = () => screen.getByTestId('founder-desk').textContent!.replaceAll('\u00a0', ' ');
    expect(said()).toContain('La cassa è sotto zero. Servono almeno € 16.000 prima del 1 gen 2028: € 10.963 di debito e circa € 5.037 di spese del mese. Se nessuno li mette, il 1 gen 2028 fallisce.');
    fireEvent.click(screen.getByRole('button', { name: 'Metti altri soldi tuoi' }));
    const field = screen.getByLabelText('Quanto ci metti ancora');
    fireEvent.change(field, { target: { value: '11.000' } });
    expect(said()).toContain('€ 11.000: non bastano, e senza altri soldi il 1 gen 2028 l’azienda fallisce lo stesso. Servono almeno € 16.000 prima del 1 gen 2028.');
    fireEvent.click(screen.getByRole('button', { name: 'Mettili' }));
    expect(screen.getByRole('dialog').textContent!.replaceAll('\u00a0', ' ')).toContain('se non ne arrivano altri, l’azienda fallisce lo stesso il 1 gen 2028.');
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    fireEvent.change(field, { target: { value: '22.000' } });
    expect(said()).toContain('la cassa torna sopra zero, ma basta per circa 2 mesi');
  });

  test.each([
    [{ total: 4_000_00, owed: 0, costs: 5_000_00 }, 'La cassa è sopra zero, ma non basta per le spese del mese. Servono almeno altri € 4.000 prima del 1 dic 2027. Se nessuno li mette, il 1 gen 2028 fallisce.'],
    [{ total: 300_00, owed: 300_00, costs: 0 }, 'La cassa è sotto zero. Servono almeno € 300 prima del 1 dic 2027, per tornare sopra zero.'],
    [null, 'Servono soldi prima del 1 dic 2027, per tornare sopra zero e pagare le spese del mese.'],
  ])('and once the debt is paid, where it loses nothing, or where it cannot be told', async (needs, words) => {
    await open({ ...own, red: { needs, dueIso: '2027-12-01', failsIso: '2028-01-01' } });
    expect(screen.getByTestId('in-red').textContent!.replaceAll('\u00a0', ' ')).toContain(words);
  });

  test('in its first month it says to wait, not that nobody would', async () => {
    await open({ ...own, history: [], mandate: { ...own.mandate!, round: 'notReady' } });
    expect(screen.getByTestId('mandate').textContent).toContain('aspetta che passi il primo mese');
    expect(screen.getByTestId('mandate').textContent).not.toContain('nessun investitore');
  });

  test('whoever paid for their shares does not sell them for less, and it is said before asking', async () => {
    const seller = { holderId: 88, name: 'Fondo Aurora', shares: 25_000 };
    await open({ ...own, sharesOutstanding: 125_000, position: { ...own.position, sellers: [seller] }, founded: { ...own.founded!, paidBy: [{ holderId: seller.holderId, pricePerShare: 5_00 }] } });
    fireEvent.click(screen.getByRole('button', { name: 'Offri a un socio' }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: String(seller.holderId) } });
    fireEvent.change(screen.getByLabelText('Prezzo per azione'), { target: { value: '4' } });
    expect(text()).toContain(`${seller.name} ha pagato € 5 ad azione: finché l’azienda è piccola non te le vende a meno.`);
    fireEvent.change(screen.getByLabelText('Prezzo per azione'), { target: { value: '5' } });
    expect(text()).not.toContain('non te le vende a meno');
  });

  test('with others, it takes a vote, and theirs is not enough', async () => {
    await open(COMPANY_FOUNDED_WITH_OTHERS);
    const desk = screen.getByTestId('founder-desk');
    expect(within(desk).queryByRole('button')).toBeNull();
    expect(desk.textContent).toContain('Serve anche il sì di chi ha comprato azioni. Lo dà se riprende almeno quanto ha pagato');
    expect(screen.getByTestId('propose-vote').textContent).toContain('Liquidazione');
  });

  test('of a company that has gone its own way there is nothing left of all this', async () => {
    await open(COMPANY_FOUNDED_LONG_AGO);
    expect(screen.queryByTestId('founder-desk')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cambia logo' })).toBeNull();
  });
});
