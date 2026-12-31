// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { FoundingView, LeaderView } from '../../src/engine/viewTypes';
import '../../src/logos/v2/styles';
import { generateLogo } from '../../src/logos/v2/generate';
import { readSavedLogo, saveLogo } from '../../src/logos/v2/save';
import { FoundCompany } from '../../src/ui/screens/FoundCompany';
import { useStore } from '../../src/ui/store';
import type { Founded } from '../../src/ui/store';
import { answerAll, fakeClient, settle } from './helpers';
import { FOUNDING, FOUNDING_BUSY, FOUNDING_POOR, FOUNDING_LOCKED, LEADERS, moneyMonths } from './samples/founding';

vi.setConfig({ testTimeout: 30_000 });
// The editor is loaded when it is needed.
configure({ asyncUtilTimeout: 10_000 });
const initial = useStore.getState();
beforeEach(() => useStore.setState({ marks: { seed: 2027, sectors: [], byId: new Map(), upTo: 1_000, upToHolding: 0 } }));
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});

const text = () => document.body.textContent!.replaceAll('\u00a0', ' ');
const said = (element: HTMLElement) => element.textContent!.replaceAll('\u00a0', ' ');
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const radio = (name: string | RegExp) => screen.getByRole<HTMLInputElement>('radio', { name });
const nameField = () => screen.getByLabelText<HTMLInputElement>('Come si chiama?');
const amountField = () => screen.getByLabelText<HTMLInputElement>('Quanto ci metti di tasca tua');
const card = () => screen.getByRole('complementary', { name: 'La tua azienda, come sta venendo' });
const cardText = () => card().textContent!.replaceAll('\u00a0', ' ');
const problem = () => screen.getByTestId('found-problem').textContent!.replaceAll('\u00a0', ' ');
const title = () => screen.getByRole('heading', { level: 2 }).textContent;

const TAKEN = 'Beta';
async function open({ view = FOUNDING as FoundingView | null, leaders = LEADERS, answer = { companyId: 77 } as Founded } = {}) {
  const client = fakeClient();
  const known = {
    founding: view, leaders, moneyMonths: moneyMonths as (args: unknown[]) => unknown,
    nameProblem: ([name]: unknown[]) => (name === TAKEN ? 'nameTaken' : String(name).length < 2 ? 'invalidName' : null),
  };
  const found = vi.fn(() => Promise.resolve(answer));
  const show = () => render(<FoundCompany found={found} />);
  const page = show();
  const reply = () => answerAll(client.asked, known);
  await reply();
  const press = async (name: string | RegExp) => {
    fireEvent.click(button(name));
    await reply();
  };
  return {
    ...client, known, found, page, show, reply, press,
    write: async (name: string) => {
      fireEvent.change(nameField(), { target: { value: name } });
      await reply();
    },
    pick: async (name: string | RegExp) => {
      fireEvent.click(radio(name));
      await reply();
    },
  };
}
type Game = Awaited<ReturnType<typeof open>>;

async function toLogo(game: Game, name = 'Alfa', sector = /Software/) {
  await game.write(name);
  await game.pick(sector);
  await game.press('Avanti: il logo');
  await screen.findByRole('radio', { name: 'Proposta 1' });
}
async function toLeader(game: Game) {
  await toLogo(game);
  await game.press('Avanti: chi la guida');
}
async function toMoney(game: Game, leader = 'Tu') {
  await toLeader(game);
  await game.pick(leader);
  await game.press('Avanti: i soldi');
}
const invest = async (game: Game, amount: string) => {
  fireEvent.change(amountField(), { target: { value: amount } });
  await game.reply();
};

describe('founding a company', () => {
  test('the page opens whole: nothing comes later that would push down what may be pressed already', async () => {
    const game = await open(), what = () => screen.queryByRole('group', { name: 'Che cosa vuoi creare' });
    expect(what()).toBeTruthy();
    cleanup();
    // Only the page itself has been answered: what else is asked for has not.
    game.show();
    for (const question of game.asked.splice(0)) if (question.q === 'founding') question.answer(FOUNDING);
    await settle();
    expect(radio(/Software/)).toBeTruthy();
    expect(what()).toBeTruthy();
  });

  test('a name that is too long is said to be, and not cut in silence', async () => {
    const game = await open();
    await game.write('Officine Meccaniche Riunite di Verde Oro');
    expect(nameField().value).toBe('Officine Meccaniche Riunite di Verde Oro');
    expect(text()).toContain('È troppo lungo: al massimo 32 caratteri, ora sono 40.');
  });

  test('nothing is asked where nobody can found', async () => {
    await open({ view: null });
    expect(text()).toContain('In questa partita non si possono fondare aziende.');
    expect(screen.queryByRole('radio')).toBeNull();
  });

  test('sends everything that was chosen, and opens the new company', async () => {
    const game = await open();
    await toMoney(game, 'Nora Galli');
    await invest(game, '100.000');
    await game.press('15%');
    await game.press('Fonda Alfa');
    expect(game.found).toHaveBeenCalledExactlyOnceWith({
      c: 'foundCompany', sectorId: 'software', name: 'Alfa', capital: 100_000_00, lead: { personId: 501, payM: 3_200_00, sharesPermille: 60 }, poolPermille: 150,
      logo: saveLogo(generateLogo(2027, 0, 'Alfa', 'software')),
    });
    expect(useStore.getState()).toMatchObject({ screen: 'company', params: { companyId: 77 }, done: { text: expect.stringContaining('Alfa') as string } });
  });

  test('a second press while it is being founded does nothing', async () => {
    const game = await open();
    game.found.mockReturnValue(new Promise(() => {}));
    await toMoney(game);
    await invest(game, '100.000');
    await game.press('Fonda Alfa');
    fireEvent.click(button('Un momento…'));
    expect(game.found).toHaveBeenCalledTimes(1);
  });
});

describe('each step says in words why it does not go on', () => {
  test('without a name and a sector', async () => {
    const game = await open();
    await game.press('Avanti: il logo');
    expect(problem()).toBe('Scrivi il nome dell’azienda. Scegli il settore.');
    await game.write(TAKEN);
    await game.pick(/Software/);
    expect(text()).toContain('C’è già un’azienda con questo nome');
    await game.press('Avanti: il logo');
    expect(title()).toBe('Che azienda vuoi creare?');
    await game.write('Alfa');
    expect(text()).toContain('Il nome è libero.');
    await game.press('Avanti: il logo');
    expect(title()).toBe('Dalle una faccia');
  });

  test('waits for the name to be checked, and then goes on by itself', async () => {
    const game = await open();
    await game.pick(/Software/);
    fireEvent.change(nameField(), { target: { value: ' Alfa ' } });
    fireEvent.keyDown(nameField(), { key: 'Enter' });
    await settle();
    expect(title()).toBe('Che azienda vuoi creare?');
    expect(game.asked.filter(({ q }) => q === 'nameProblem').at(-1)!.args).toEqual(['Alfa']);
    await game.reply();
    expect(title()).toBe('Dalle una faccia');
  });

  test('a sector that costs too much says how much is missing, and cannot be chosen', async () => {
    await open({ view: FOUNDING_POOR });
    expect(radio(/Software/).disabled).toBe(false);
    expect(radio(/Alimentare/).disabled).toBe(true);
    expect(text()).toContain('Ti mancano € 10.000');
    cleanup();
    await open({ view: { ...FOUNDING, cash: 10_000_00 } });
    expect(text()).toContain('Con i soldi che hai non puoi ancora fondare un’azienda: servono almeno € 25.000.');
    fireEvent.click(button('Avanti: il logo'));
    expect(problem()).not.toContain('Scegli il settore');
    expect(problem()).toContain('non puoi ancora');
  });

  test('without somebody to lead it, or if they are no longer there', async () => {
    const game = await open();
    await toLeader(game);
    await game.press('Avanti: i soldi');
    expect(problem()).toBe('Scegli chi guida l’azienda.');
    await game.pick('Nora Galli');
    game.known.leaders = LEADERS.slice(1);
    game.tick();
    await new Promise((r) => setTimeout(r, 600));
    await game.reply();
    await game.press('Avanti: i soldi');
    expect(problem()).toBe('Nora Galli non è più disponibile: scegli di nuovo.');
  });

  test('without enough money', async () => {
    const game = await open();
    await toMoney(game);
    await game.press('Fonda Alfa');
    expect(problem()).toBe('Scrivi quanti soldi ci metti.');
    await invest(game, '20.000');
    expect(text()).toContain('Per questo settore servono almeno € 25.000.');
    await invest(game, '300.000');
    expect(text()).toContain('Non hai abbastanza soldi in cassa.');
    await game.press('Fonda Alfa');
    expect(game.found).not.toHaveBeenCalled();
  });

  test.each([
    ['nameTaken', 'Che azienda vuoi creare?', 'C’è già un’azienda con questo nome'],
    ['invalidLogo', 'Dalle una faccia', 'Questo logo non si può salvare'],
    ['candidateGone', 'Chi la guida ogni giorno?', 'Nora Galli non è più disponibile: scegli di nuovo.'],
    ['termsChanged', 'Chi la guida ogni giorno?', 'Nora Galli ha cambiato quello che chiede: guarda le nuove condizioni, poi scegli.'],
    ['belowMinCapital', 'Quanti soldi le dai?', 'È meno di quanto serve'],
    ['failed', 'Quanti soldi le dai?', ''],
  ] as const)('refused by the game for %s: goes back to where it can be put right', async (refusal, where, why) => {
    const game = await open({ answer: { refusal } });
    await toMoney(game, 'Nora Galli');
    await invest(game, '100.000');
    await game.press('Fonda Alfa');
    expect(title()).toBe(where);
    expect(problem()).toContain(why);
    expect(problem()).not.toBe('');
    expect(useStore.getState().screen).not.toBe('company');
  });

  test('whoever was to lead it asks for something else: the new terms are shown, the old ones no more, and all the rest stays', async () => {
    const game = await open();
    game.found.mockImplementationOnce(() => {
      // As the store does, refused or not: everything on show is asked for again.
      useStore.setState((s) => ({ commands: s.commands + 1 }));
      return Promise.resolve({ refusal: 'termsChanged' });
    });
    await toMoney(game, 'Nora Galli');
    await invest(game, '100.000');
    await game.press('15%');
    fireEvent.click(button('Fonda Alfa'));
    await settle();
    expect(title()).toBe('Chi la guida ogni giorno?');
    expect(text()).not.toContain('€ 3.200');
    expect(cardText()).toContain('Bastano perda scegliere');
    const [nora, ...others] = LEADERS;
    game.known.leaders = [{ ...nora!, payM: 3_900_00, sharesPermille: 75 }, ...others];
    await game.reply();
    expect(text()).toContain('€ 3.900 al mese7,5% delle quote');
    expect(problem()).toContain('Nora Galli ha cambiato quello che chiede');
    // Not chosen for the player: they say yes to what is asked now.
    expect(radio('Nora Galli').checked).toBe(false);
    await game.pick('Nora Galli');
    await game.press('Avanti: i soldi');
    expect(amountField().value).toBe('100.000');
    await game.press('Fonda Alfa');
    expect(game.found).toHaveBeenLastCalledWith(expect.objectContaining({
      name: 'Alfa', capital: 100_000_00, poolPermille: 150, lead: { personId: 501, payM: 3_900_00, sharesPermille: 75 },
    }));
  });
});

describe('what was accepted is what is sent', () => {
  test('terms that change while time runs are never taken for accepted', async () => {
    const game = await open();
    await toMoney(game, 'Nora Galli');
    await invest(game, '100.000');
    const [nora, ...others] = LEADERS;
    game.known.leaders = [{ ...nora!, payM: 3_900_00 }, ...others];
    game.tick();
    await new Promise((r) => setTimeout(r, 600));
    await game.reply();
    expect(button('Fonda Alfa').disabled).toBe(true);
    await game.press('Torna a scegliere chi la guida');
    expect(game.found).not.toHaveBeenCalled();
    expect(title()).toBe('Chi la guida ogni giorno?');
    expect(problem()).toBe('Nora Galli ha cambiato quello che chiede: guarda le nuove condizioni, poi scegli.');
    expect(radio('Nora Galli').checked).toBe(false);
  });

  test('after a refusal on the last step the focus is on the button again', async () => {
    const game = await open();
    expect(document.activeElement).toBe(document.body);
    game.found.mockImplementation(() => {
      // As a browser does to a button that can no longer be pressed, and jsdom does not.
      (document.activeElement as HTMLElement).blur();
      return Promise.resolve({ refusal: 'belowMinCapital' });
    });
    await toMoney(game);
    await invest(game, '100.000');
    button('Fonda Alfa').focus();
    await game.press('Fonda Alfa');
    expect(document.activeElement).toBe(button('Fonda Alfa'));
  });
});

describe('nothing is lost', () => {
  test('an amount comes back as it was written, cents and mistakes included', async () => {
    const game = await open();
    await toMoney(game);
    for (const written of ['60.000,50', '20.000']) {
      await invest(game, written);
      game.page.unmount();
      cleanup();
      game.show();
      await game.reply();
      expect(amountField().value).toBe(written);
    }
    await game.press('Fonda Alfa');
    expect(problem()).toBe('Correggi l’importo.');
  });

  test('going back and forth, and to another screen', async () => {
    const game = await open();
    await toMoney(game, 'Tito Serra');
    await invest(game, '80.000');
    await game.press('20%');
    for (let i = 0; i < 3; i++) await game.press('Indietro');
    expect(nameField().value).toBe('Alfa');
    expect(radio(/Software/).checked).toBe(true);
    game.page.unmount();
    game.show();
    await game.reply();
    expect(nameField().value).toBe('Alfa');
    await game.press(/Passo 3 di 4/);
    expect(radio('Tito Serra').checked).toBe(true);
    await game.press(/Passo 4 di 4/);
    expect(amountField().value).toBe('80.000');
    expect(button('20%').getAttribute('aria-pressed')).toBe('true');
  });

  test('an amount that no longer fits stays written, and counts again when it does', async () => {
    const game = await open();
    await toMoney(game);
    await invest(game, '30.000');
    await game.press(/Passo 1 di 4/);
    await game.pick(/Alimentare/);
    await game.press(/Passo 3 di 4/);
    await game.press('Avanti: i soldi');
    expect(amountField().value).toBe('30.000');
    expect(text()).toContain('servono almeno € 40.000');
    await game.press(/Passo 1 di 4/);
    await game.pick(/Software/);
    await game.press(/Passo 4 di 4/);
    await game.press('Fonda Alfa');
    expect(game.found).toHaveBeenCalledWith(expect.objectContaining({ capital: 30_000_00 }));
  });

  test('another game starts from nothing', async () => {
    const game = await open();
    await game.write('Alfa');
    cleanup();
    await open();
    expect(nameField().value).toBe('');
  });
});

describe('the logo', () => {
  test('is one of the proposals made for the name, until another is chosen', async () => {
    const game = await open();
    await toLogo(game);
    expect(radio('Proposta 1').checked).toBe(true);
    await game.pick('Proposta 3');
    await game.press('Altre proposte');
    expect(radio('Scelto prima').checked).toBe(true);
    await game.press('Avanti: chi la guida');
    await game.pick('Tu');
    await game.press('Avanti: i soldi');
    await invest(game, '100.000');
    await game.press('Fonda Alfa');
    expect(game.found).toHaveBeenCalledWith(expect.objectContaining({ logo: saveLogo(generateLogo(2027, 2, 'Alfa', 'software')) }));
  });

  test('after the name changes: one never chosen is made again, of one chosen the player is asked', async () => {
    const game = await open();
    await toLogo(game);
    await game.press('Indietro');
    await game.write('Gamma');
    await game.press('Avanti: il logo');
    expect(screen.queryByRole('button', { name: 'Tieni questo logo' })).toBeNull();
    await game.pick('Proposta 2');
    await game.press('Indietro');
    await game.write('Delta');
    await game.press('Avanti: il logo');
    expect(text()).toContain('Ora l’azienda si chiama Delta, ma questo logo l’hai scelto per Gamma');
    await game.press('Avanti: chi la guida');
    expect(problem()).toBe('Decidi se tenere il logo o farne uno nuovo.');
    await game.press('Tieni questo logo');
    expect(screen.queryByRole('button', { name: 'Fanne uno nuovo' })).toBeNull();
    expect(radio('Scelto prima').checked).toBe(true);
    await game.press('Avanti: chi la guida');
    expect(title()).toBe('Chi la guida ogni giorno?');
  });

  test('the first proposal, never touched, is not lost by asking for others', async () => {
    const game = await open();
    await toLogo(game);
    await game.press('Altre proposte');
    await game.pick('Proposta 2');
    await game.pick('Scelto prima');
    await game.press('Avanti: chi la guida');
    await game.pick('Tu');
    await game.press('Avanti: i soldi');
    await invest(game, '100.000');
    await game.press('Fonda Alfa');
    expect(game.found).toHaveBeenCalledWith(expect.objectContaining({ logo: saveLogo(generateLogo(2027, 0, 'Alfa', 'software')) }));
  });

  test('made by the player, it stays among the choices whatever is chosen after', async () => {
    const game = await open();
    await toLogo(game);
    await game.press(/Disegnalo tu/);
    const layer = await screen.findAllByRole('button', { name: /^(Togli|Elimina)/ });
    fireEvent.click(layer[0]!);
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Usa questo logo' });
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);
    await settle();
    expect(radio('Il tuo').checked).toBe(true);
    const drawn = radio('Il tuo').parentElement!.querySelector('img')!.src;
    await game.pick('Proposta 2');
    await game.press('Altre proposte');
    expect(radio('Scelto prima').checked).toBe(true);
    await game.pick('Proposta 4');
    expect(radio('Scelto prima')).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(8);
    await game.press('Indietro');
    await game.press('Avanti: il logo');
    await game.pick('Il tuo');
    expect(radio('Il tuo').checked).toBe(true);
    expect(radio('Il tuo').parentElement!.querySelector('img')!.src).toBe(drawn);
  });

  test('chosen for another sector: the player is asked', async () => {
    const game = await open();
    await toLogo(game);
    await game.pick('Proposta 2');
    await game.press('Indietro');
    await game.pick(/Alimentare/);
    await game.press('Avanti: il logo');
    expect(text()).toContain('Ora il settore è Alimentare, ma questo logo l’hai scelto per Software');
    await game.press('Tieni questo logo');
    await game.press('Avanti: chi la guida');
    expect(title()).toBe('Chi la guida ogni giorno?');
  });

  test('drawn by hand becomes the one of the company, and the focus comes back', async () => {
    const game = await open();
    await toLogo(game);
    const opener = button(/Disegnalo tu/);
    opener.focus();
    await game.press(/Disegnalo tu/);
    const save = await screen.findByRole<HTMLButtonElement>('button', { name: 'Usa questo logo' });
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    // Taken as it was, it is still the first of the proposals.
    expect(radio('Proposta 1').checked).toBe(true);
  });

  test('can be described in words', async () => {
    const game = await open();
    await toLogo(game);
    await game.press(/Descrivilo a parole/);
    expect(await screen.findByLabelText('Che cosa fa l’azienda e che logo immagini')).toBeTruthy();
  });

  test('is always one that can be read again', async () => {
    const game = await open();
    await toMoney(game);
    await invest(game, '100.000');
    await game.press('Fonda Alfa');
    const { logo } = (game.found.mock.lastCall as unknown as [{ logo: unknown }])[0];
    expect(readSavedLogo(logo)).not.toBeNull();
  });
});

describe('what it says', () => {
  test('the card takes shape with each choice', async () => {
    const game = await open();
    expect(cardText()).toContain('Senza nome');
    await game.write('Alfa');
    await game.pick(/Software/);
    expect(cardText()).toContain('Alfa');
    expect(cardText()).toContain('Software');
    await game.press('Avanti: il logo');
    await game.press('Avanti: chi la guida');
    await game.pick('Nora Galli');
    expect(cardText()).toContain('Nora Galli');
    await game.press('Avanti: i soldi');
    await invest(game, '100.000');
    expect(cardText()).toContain('€ 95.000');
    expect(cardText()).toContain('circa 5 mesi');
    expect(cardText()).toContain('Tua84%');
    expect(cardText()).toContain('Nora Galli6%');
    expect(cardText()).toContain('Per i dirigenti10%');
  });

  test('to lead it: attention before and after, and what too much of it costs', async () => {
    const game = await open({ view: FOUNDING_BUSY });
    await toLeader(game);
    expect(text()).toContain('Oggi ne usi60 su 100');
    expect(text()).toContain('Dopo ne useresti160 su 100');
    await game.pick('Tu');
    await game.press('Avanti: i soldi');
    await invest(game, '100.000');
    expect(text()).toContain('Avrai troppo da fare: renderai solo il 63% di quanto rendi oggi.');
  });

  test('there may be nobody who would lead it', async () => {
    const game = await open({ leaders: [] as LeaderView[] });
    await toLeader(game);
    expect(text()).toContain('Questo mese nessuno è disposto a guidarla.');
    expect(screen.getAllByRole('radio')).toHaveLength(1);
  });

  test('ready amounts say how long each lasts, and write themselves', async () => {
    const game = await open();
    await toMoney(game);
    expect(said(button(/€\s25\.000/))).toBe('€ 25.000 circa 2 mesi');
    await game.press(/€\s200\.000/);
    expect(amountField().value).toBe('200.000');
    expect(said(screen.getByTestId('money-lasts'))).toBe('All’inizio spende circa € 8.106 al mese, poi di più: senza vendite i soldi bastano per circa 14 mesi.');
    expect(text()).toContain('finché la guidi tu, spende meno');
    game.known.moneyMonths = () => ({ months: 24, orMore: true });
    await invest(game, '210.000');
    expect(said(screen.getByTestId('money-lasts'))).toContain('per almeno 24 mesi');
    expect(cardText()).toContain('almeno 24 mesi');
  });

  test('money for less than six months: other money will be needed soon', async () => {
    const game = await open();
    await toMoney(game, 'Nora Galli');
    await invest(game, '60.000');
    expect(text()).not.toContain('spende meno');
    expect(said(screen.getByTestId('money-lasts'))).toBe(
      'All’inizio spende circa € 14.780 al mese, poi di più: senza vendite i soldi bastano per circa 3 mesi. Sono pochi: presto ne serviranno altri, e non è detto che qualcuno voglia investire. Finché hai più di metà dell’azienda puoi metterne altri tu.',
    );
    expect(game.known.moneyMonths(['software', 60_000_00, 3_200_00])).toEqual({ months: 3, orMore: false });
    await invest(game, '25.000');
    game.known.moneyMonths = () => ({ months: 0, orMore: false });
    await invest(game, '26.000');
    expect(said(screen.getByTestId('money-lasts'))).toContain('meno di un mese');
  });

  test('if how long it lasts cannot be known, it says so and what it spends', async () => {
    const game = await open();
    game.known.moneyMonths = () => Promise.reject(new Error('no'));
    await toMoney(game);
    await invest(game, '200.000');
    expect(said(screen.getByTestId('money-lasts'))).toBe('All’inizio spende circa € 8.106 al mese. Per quanto bastano i soldi, ora non riesco a dirlo.');
    expect(cardText()).toContain('non si sa');
  });

  test('while how long it lasts is being worked out, the answer of before is not shown', async () => {
    const game = await open();
    await toMoney(game);
    await invest(game, '200.000');
    fireEvent.change(amountField(), { target: { value: '30.000' } });
    await settle();
    expect(said(screen.getByTestId('money-lasts'))).toBe('Sto calcolando per quanto bastano…');
    expect(cardText()).not.toContain('12 mesi');
    expect(game.asked.map(({ q, args }) => [q, args])).toContainEqual(['moneyMonths', ['software', 30_000_00, null]]);
    await game.reply();
    expect(said(screen.getByTestId('money-lasts'))).toContain('circa 3 mesi');
  });

  test('at the end, what they will own, what they keep and what they risk', async () => {
    const game = await open();
    await toMoney(game);
    await invest(game, '100.000');
    const all = text();
    expect(all).toContain('Quote tue: 90%.');
    expect(all).toContain('Quote per i dirigenti: 10%. Finché non le dai, contano come tue.');
    expect(all).toContain('€ 150.000 ancora in tasca.');
    expect(all).toContain('perdi tutti i € 100.000 che ci metti');
    expect(all).toContain('€ 5.000 di spese non tornano comunque.');
    expect(all).toContain('se non convince, può non farsi avanti nessuno.');
    expect(all).toContain('All’inizio l’azienda vale i soldi che ha in cassa e quello che gli altri pensano dell’idea.');
    expect(all).not.toMatch(/[{}]|undefined|NaN/);
  });

  test('the shares are counted as on the card, and the pay of who leads it is said', async () => {
    const game = await open();
    await toMoney(game, 'Nora Galli');
    await invest(game, '100.000');
    expect(text()).toContain('Quote tue: 84%.');
    expect(text()).toContain('Quote di Nora Galli: 6%, dal giorno dopo.');
    expect(text()).toContain('L’azienda paga € 3.200 al mese a Nora Galli.');
    expect(cardText()).toContain('Tua84%');
    await game.press('Indietro');
    await game.pick('Tu');
    await game.press('Avanti: i soldi');
    await game.press('0%');
    expect(text()).toContain('Un’idea nasce tutta tua.');
    expect(cardText()).toContain('Tua100%');
  });

  test('never says there is more money than there is', async () => {
    const game = await open({ view: { ...FOUNDING, cash: 249_999_70 } });
    await toMoney(game);
    expect(text()).toContain('Hai € 249.999');
    await invest(game, '249.999');
    expect(cardText()).not.toContain('Soldi in cassada scegliere');
  });

  test('says that they may sell, and that at the beginning nobody may turn up', async () => {
    const game = await open();
    await toMoney(game);
    await invest(game, '100.000');
    expect(text()).toContain('Puoi vendere le tue quote quando vuoi, ma all’inizio chi compra guarda soprattutto all’idea');
    expect(text()).not.toContain('Chi fonda non vende');
  });

  test('says that a founder must wait to sell, where the numbers want it', async () => {
    const game = await open({ view: FOUNDING_LOCKED });
    await toMoney(game);
    await invest(game, '100.000');
    expect(text()).toContain('al massimo per 3 anni');
    expect(text()).not.toContain('Puoi vendere le tue quote');
  });
});

describe('by keyboard and by ear', () => {
  test('each step takes the focus to its title, and says which it is', async () => {
    const game = await open();
    await toLogo(game);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }));
    expect(button(/Passo 2 di 4: Logo/).getAttribute('aria-current')).toBe('step');
    expect(button(/Passo 3 di 4/).disabled).toBe(true);
    expect(button(/Passo 1 di 4/).disabled).toBe(false);
  });

  test('time waits, and then goes on as before', async () => {
    const release = vi.fn();
    useStore.setState({ holdTime: () => release });
    const game = await open();
    expect(release).not.toHaveBeenCalled();
    game.page.unmount();
    expect(release).toHaveBeenCalledTimes(1);
  });

  test('if the player starts time again themself, leaving changes nothing', async () => {
    const release = vi.fn();
    useStore.setState({ holdTime: () => release });
    const game = await open();
    useStore.setState({ speed: 30 });
    game.page.unmount();
    expect(release).not.toHaveBeenCalled();
  });

  test('every word is in the dictionary', () => {
    const folder = 'src/ui/components/founding';
    const files = [
      ...readdirSync(folder).filter((name) => name.endsWith('.tsx')).map((name) => `${folder}/${name}`),
      'src/ui/screens/FoundCompany.tsx', 'src/ui/components/LogoDialog.tsx',
    ];
    for (const file of files) {
      const written = readFileSync(file, 'utf8').replaceAll(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
      expect(written, file).not.toMatch(/(?:aria-label|title|placeholder)="|<(?:p|h\d|span|strong|button|dt|dd|legend)(?:\s+[\w-]+(?:="[^"]*"|=\{[^{}]*\})?)*\s*>\s*[A-Za-zÀ-ù]/);
    }
  });
});
