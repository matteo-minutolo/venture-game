// @vitest-environment jsdom
/** The page «Gruppo», that of a holding, founding one, acting through it and changing the group, on their samples. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { HOLDING_BLOCKS } from '../../src/engine/types';
import type { Command } from '../../src/engine/types';
import type { ActingView, GroupPreview, HoldingTermsView, NewsView, PayOutView } from '../../src/engine/viewTypes';
import { holdingTold } from '../../src/i18n/group';
import { groupPage } from '../../src/i18n/groupPage';
import { it as words } from '../../src/i18n/it';
import { App } from '../../src/ui/App';
import { refusalText } from '../../src/ui/components/group/ChangePreview';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { dealDayText } from '../../src/ui/components/group/dealDay';
import { figureOf, partText } from '../../src/ui/components/group/knots';
import { useStore } from '../../src/ui/store';
import type { Params, Screen } from '../../src/ui/store';
import { FOUNDING } from './samples/founding';
import { FakeWorker, HEADER, RULES, character, companyView, giveSize, motion, news, position, round } from './helpers';
import { GROUP_BLOCKED, GROUP_OF_A_FRIEND, GROUP_PREVIEW, GROUP_REFUSED, HOLDING, HOLDING_BLOCKED, HOLDING_TERMS, LARGE_GROUP, OWNERS, SMALL_GROUP, VIA } from './samples/group';

const initial = useStore.getState();
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
const TOP = LARGE_GROUP.rootId;
const holdingPage = (holding = HOLDING) => companyView({
  row: { ...companyView().row!, id: TOP, name: 'Bruni Holding', sectorId: 'holding', myStake: holding === HOLDING_BLOCKED ? 0.5 : 1 }, holding, position: position({ shares: 5_000, cash: 260_000_00 }), sharesOutstanding: 10_000,
  cash: { low: 200_000_00, high: 200_000_00, exact: true },
});

/** Of a holding that the player leads, and may do everything with. */
const led = (holding = HOLDING) => ({
  ...holdingPage(holding), delegation: { hiring: false, funding: false }, mandate: Object.fromEntries(['course', 'round', 'dividend', 'purchase', 'ownPay', 'seekSale', 'listing', 'hire', 'dismiss', 'delegate'].map((power) => [power, null])) as never, deciders: null,
});

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.header = { ...HEADER, dateIso: '2041-05-25', cash: 260_000_00 };
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rankings: { rows: [], me: null, total: 0 }, rules: RULES, character: { ...character(), id: 900, name: 'Anna Bruni', age: 45, choose: null }, portfolio: [],
    overview: { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] }, deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] }, faces: [], person: null,
    groups: [LARGE_GROUP], group: null, via: VIA, holdingTerms: HOLDING_TERMS, groupPreview: GROUP_PREVIEW, acting: null, joiners: [], nameProblem: null, company: holdingPage(),
  };
  giveSize(700);
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  cleanup();
  FakeWorker.header = HEADER;
  vi.unstubAllGlobals();
  useStore.setState(initial, true);
});

const settle = () => act(async () => new Promise((done) => setTimeout(done)));
async function play(at: Screen = 'group', params?: Params) {
  render(<App />);
  await act(() => useStore.getState().startGame('Prova', 7, ANNA));
  await act(async () => useStore.getState().go(at, params));
  await settle();
  return FakeWorker.made.at(-1)!;
}
const click = async (el: HTMLElement) => { await act(async () => fireEvent.click(el)); await settle(); };
const type = async (el: HTMLElement, value: string) => { await act(async () => fireEvent.change(el, { target: { value } })); await settle(); };
const commands = (w: FakeWorker): Command[] => w.posted.flatMap((m) => (m.t === 'command' ? [m.cmd] : []));
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const plain = (el: HTMLElement) => el.textContent!.replaceAll('\u00a0', ' ');
const dialog = () => screen.getByRole('dialog');
const confirm = () => within(dialog()).getByRole('button', { name: 'Conferma' });

describe('the map of the group', () => {
  test('says at first sight what is theirs, what they decide for with it, and what it costs', async () => {
    await play();
    const page = plain(document.querySelector('.group-screen')!);
    expect(page).toContain('7 holding e 30 aziende. Costano € 436.000 l’anno.');
    expect(page).toMatch(/Di tuo ci sono circa € 84,0 mln, e con questi comandi aziende per circa € 180 mln\./);
    expect(page).not.toMatch(/in arrivo|undefined|NaN|\{/i);
  });

  test('has a box for each holding and a line for each of what they have, with what is truly theirs', async () => {
    await play();
    const map = screen.getByTestId('group-map');
    expect(map.querySelectorAll('.box-head')).toHaveLength(7);
    expect(map.querySelectorAll('.box-line')).toHaveLength(LARGE_GROUP.links.length);
    for (const node of LARGE_GROUP.nodes.filter(({ isHolding }) => !isHolding)) {
      const [line] = within(map).getAllByRole('button', { name: new RegExp(`^${node.name},`) });
      expect(line!.textContent).toBe(`${node.name}${partText(node.mine)}`);
      expect(line!.getAttribute('aria-label')).toContain(node.isMine ? 'Comandi tu' : 'Bloccata');
    }
    await click(button('Quanto vale'));
    const [first] = LARGE_GROUP.nodes.filter(({ isHolding }) => !isHolding);
    expect(within(map).getByRole('button', { name: new RegExp(`^${first!.name},`) }).textContent).toContain(figureOf(first!, 'value').replace('≈ ', ''));
  });

  test('is walked with the arrows alone, to every company there is', async () => {
    await play();
    const key = () => document.activeElement!.getAttribute('data-key')!;
    const press = async (name: string) => { await act(async () => fireEvent.keyDown(document.activeElement!, { key: name })); };
    act(() => document.querySelector<HTMLElement>('[data-key]')!.focus());
    const all = new Set([...document.querySelectorAll('[data-key]')].map((el) => el.getAttribute('data-key')!)), seen = new Set([key()]), left = [key()];
    while (left.length > 0) {
      const from = left.pop()!;
      for (const arrow of ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft']) {
        act(() => document.querySelector<HTMLElement>(`[data-key="${from}"]`)!.focus());
        await press(arrow);
        if (!seen.has(key())) { seen.add(key()); left.push(key()); }
      }
    }
    expect(seen).toEqual(all);
    // From a line to the box it opens, and back to the line.
    const moda = LARGE_GROUP.nodes.find(({ name }) => name === 'Bruni Moda')!.id;
    act(() => document.querySelector<HTMLElement>(`[data-key="l-${TOP}-${moda}"]`)!.focus());
    await press('ArrowRight');
    expect(key()).toBe(`b-${moda}`);
    await press('-');
    expect(document.querySelectorAll('.box-head')).toHaveLength(4);
    await press('+');
    await press('ArrowLeft');
    expect(key()).toBe(`l-${TOP}-${moda}`);
    await press('Enter');
    await settle();
    expect(useStore.getState()).toMatchObject({ screen: 'company', params: { companyId: moda } });
  }, 30_000);

  test('says of the one that is looked at how little is put in to decide for it, and by which ways', async () => {
    await play('group', { companyId: LARGE_GROUP.nodes.find(({ name }) => name === 'Tela Moda')!.id });
    const knot = plain(screen.getByTestId('knot'));
    expect(knot).toContain('Ci metti 6 euro su 100 e decidi tu.');
    expect(knot).toContain('Tu, con il 51% dei voti');
    expect(knot).toMatch(/Tu ?Bruni Holding51% Bruni Moda60% Seta e Lana51% Lana del Nord70% Filati Riuniti51% Tela Moda/);
    expect(knot).toContain('4 arrivano a te');
  });

  test('has the same facts in a list, which puts them in order', async () => {
    await play();
    await click(button('Elenco'));
    const table = screen.getByTestId('group-table');
    expect(within(table).getByRole('table').getAttribute('aria-rowcount')).toBe(String(LARGE_GROUP.nodes.length + 1));
    expect(plain(table)).toContain('Bruni Holding 51%');
    await click(within(table).getByRole('button', { name: 'La tua parte' }));
    expect(within(table).getAllByRole('row')[1]!.textContent).toContain('100%');
  });

  test('keeps apart a group of somebody else, in which they have a part', async () => {
    FakeWorker.answers.groups = [SMALL_GROUP, { ...GROUP_OF_A_FRIEND, rootId: 5, nodes: GROUP_OF_A_FRIEND.nodes.map((one) => (one.id === GROUP_OF_A_FRIEND.rootId ? { ...one, id: 5 } : one)), links: GROUP_OF_A_FRIEND.links.map((one) => ({ ...one, ownerId: 5 })) }];
    await play();
    await click(button('Di Ugo Prati'));
    const page = plain(document.querySelector('.group-screen')!);
    expect(page).toContain('Comanda Ugo Prati.');
    expect(page).toContain('tuo 32%');
    expect(screen.queryByRole('button', { name: 'Sposta' })).toBeNull();
  });

  test('tells who has none what one is, with their companies in it already, and what it costs', async () => {
    FakeWorker.answers.groups = [];
    await play();
    const page = plain(screen.getByTestId('first-holding'));
    expect(page).toContain('sul guadagno paga l’1,2% di tasse. Tu da solo paghi il 26%. Vale se ne ha almeno il 10%, e da almeno un anno.');
    expect(page).toContain('Con 3 aziende si ripaga solo se vendite e dividendi ti danno più di circa € 180 mila l’anno.');
    expect(page).toContain('Crearla costa € 5.000. Poi costa € 20.000 l’anno, più € 8.000 per ogni azienda');
    expect(within(screen.getByTestId('holding-picture')).getAllByRole('listitem').map((el) => el.textContent)).toEqual(['Alfa Tessuti100%', 'Beta Energia60%']);
    await click(screen.getByRole('link', { name: 'Crea la tua prima holding' }));
    expect(screen.getByTestId('found-holding')).toBeTruthy();
  });
});

describe('founding a holding', () => {
  test('asks for a name, for what goes in it, and shows what it costs before it is done', async () => {
    FakeWorker.answers.via = [];
    const w = await play('foundHolding');
    await click(button('Scegli che cosa metterci'));
    expect(screen.getByRole('alert').textContent).toBe('Scrivi il nome della holding.');
    await type(screen.getByRole('textbox', { name: 'Nome' }), 'Bruni Holding');
    await click(button('Scegli che cosa metterci'));
    // Whatever may go in is in already, and what may not says why.
    expect(screen.getAllByRole('checkbox').map((el) => (el as HTMLInputElement).checked)).toEqual([true, true]);
    expect(document.body.textContent).toContain('Corvo Software È ancora troppo giovane: può entrare in una holding quando arriva alla fase «Prima crescita»');
    await click(screen.getByRole('checkbox', { name: /Beta Energia/ }));
    expect(within(screen.getByTestId('holding-picture')).getAllByRole('listitem')).toHaveLength(1);
    await click(button('Guarda com’è'));
    const page = plain(screen.getByTestId('found-holding'));
    expect(page).toContain('Ogni anno€ 28.000');
    expect(page).toContain('Tasse adessoNiente');
    expect(page).toContain('Tasse rimandatecirca € 156 mila');
    expect(page).toContain('Non devi chiedere niente a nessuno.');
    await click(button('Crea Bruni Holding'));
    expect(commands(w)).toEqual([{ c: 'foundHolding', name: 'Bruni Holding', capital: 56_000_00, shares: [[20, 10_000]], logo: null }]);
  });

  test('says how much is missing to who cannot pay for it', async () => {
    FakeWorker.answers.holdingTerms = { ...HOLDING_TERMS, cash: 24_000_00 };
    await play('foundHolding');
    expect(plain(screen.getByTestId('found-holding'))).toContain('servono almeno € 25.000');
  });

  test('is one of the two things that one may found', async () => {
    FakeWorker.answers.founding = FOUNDING;
    await play('found');
    await click(button('Una holding'));
    expect(useStore.getState().screen).toBe('foundHolding');
  });
});

describe('founding one under another', () => {
  const MOTHER = { ...HOLDING_TERMS, mother: { id: TOP, name: 'Bruni Holding', isShared: false }, companies: HOLDING_TERMS.companies.slice(0, 2) };
  const toInside = async (terms: HoldingTermsView) => {
    FakeWorker.answers.holdingTerms = terms;
    const w = await play('foundHolding', { companyId: TOP });
    await type(screen.getByRole('textbox', { name: 'Nome' }), 'Bruni Tecnica');
    await click(button('Scegli che cosa metterci'));
    return w;
  };

  test('begins under the one it was asked from, and offers what is in her with nothing chosen', async () => {
    const w = await toInside(MOTHER);
    expect((screen.getByLabelText(/^Dove sta/) as HTMLSelectElement).value).toBe(String(TOP));
    expect(document.body.textContent).toContain('Quello che c’è in Bruni Holding');
    expect(screen.getAllByRole('checkbox').map((el) => (el as HTMLInputElement).checked)).toEqual([false, false]);
    await click(screen.getByRole('checkbox', { name: /Beta Energia/ }));
    await click(button('Guarda com’è'));
    await click(button('Crea Bruni Tecnica'));
    expect(commands(w)).toEqual([{ c: 'foundHolding', name: 'Bruni Tecnica', capital: 56_000_00, shares: [[21, 6_000]], logo: null, under: TOP }]);
  });

  test('where others are in her, says that they are asked first', async () => {
    await toInside({ ...MOTHER, mother: { ...MOTHER.mother, isShared: true }, companies: [] });
    expect(document.body.textContent).toContain('In Bruni Holding ci sono altri soci, e devono dire di sì a questa nuova holding.');
    expect(screen.queryAllByRole('checkbox')).toEqual([]);
  });

  test('on top, puts no holding of theirs in the new one unless they want it', async () => {
    FakeWorker.answers.holdingTerms = { ...HOLDING_TERMS, companies: [{ ...HOLDING_TERMS.companies[0]!, companyId: TOP, name: 'Bruni Holding', isHolding: true }, HOLDING_TERMS.companies[1]!] };
    FakeWorker.answers.via = [];
    await play('foundHolding');
    await type(screen.getByRole('textbox', { name: 'Nome' }), 'Bruni Casa');
    await click(button('Scegli che cosa metterci'));
    expect(screen.getAllByRole('checkbox').map((el) => [el.closest('li')!.querySelector('.going-name')!.textContent, (el as HTMLInputElement).checked])).toEqual([['Beta Energia', true], ['Bruni Holding', false]]);
  });
});

describe('the page of a holding', () => {
  test('that is blocked says it once, and what the price is worth beside it', async () => {
    FakeWorker.answers.company = holdingPage(HOLDING_BLOCKED);
    await play('company', { companyId: TOP });
    expect(plain(screen.getByTestId('holding-blocked'))).toContain('Per ogni azione, quello che c’è dentro vale');
    expect(document.body.textContent!.split(words.errors.groupBlocked).length - 1).toBe(0);
    expect(screen.getByTestId('change-group').querySelectorAll('li')).toHaveLength(3);
    expect(button('Compra le sue').className).not.toContain('primary');
  });

  test('says what it has, why it goes for less, and that to them it is worth all of it', async () => {
    await play('company', { companyId: TOP });
    const page = plain(document.querySelector('.page')!);
    expect(page).toContain('Per questo la paga il 13% in meno.');
    expect(page).toContain('hai abbastanza voti per scioglierla quando vuoi');
    expect(within(screen.getByTestId('holding-owned')).getAllByRole('row')).toHaveLength(3);
    expect(page).not.toMatch(/Prodotto|dipendent|Rotta|\{|undefined/);
  });

  test('shows the way out where its holders disagree, and answers a price', async () => {
    FakeWorker.answers.company = holdingPage(HOLDING_BLOCKED);
    const w = await play('company', { companyId: TOP });
    expect(plain(screen.getByTestId('holding-blocked'))).toContain('Ugo Prati ha fatto un prezzo: € 134 per azione. Scegli tu, entro il 20 giu 2041');
    await click(button('Vendi le tue'));
    expect(plain(dialog())).toContain('Ricevi € 670.000 per le tue 5.000 azioni');
    await click(confirm());
    expect(commands(w)).toEqual([{ c: 'answerBuyout', holdingId: TOP, how: 'sell' }]);
  });

  test('says who has a company up to who is at the top', async () => {
    FakeWorker.answers.company = companyView({ owners: OWNERS, position: position() });
    await play('company', { companyId: 20 });
    expect(plain(screen.getByTestId('whose'))).toContain('Tu28,1%Bruni Holding › Bruni Moda');
  });
});

describe('what a holding pays, and going public', () => {
  test('shows what the engine says would be paid, with the tax and what comes to the player, and asks for that', async () => {
    FakeWorker.answers.payOut = { total: 100_000_00, keeps: 60_000_00, to: [{ id: 1, name: 'Anna Bruni', isMe: true, gross: 80_000_00, tax: 20_800_00, net: 59_200_00 }, { id: TOP + 1, name: 'Bruni Moda', isMe: false, gross: 20_000_00, tax: 240_00, net: 19_760_00 }] } satisfies PayOutView;
    FakeWorker.answers.company = led();
    const w = await play('company', { companyId: TOP });
    await click(document.querySelector<HTMLElement>('#power-dividend')!);
    expect(screen.getAllByRole('button', { name: /^(Un quarto|Metà|Tre quarti|Tutto)$/ }).map((el) => el.textContent)).toEqual(['Un quarto', 'Metà', 'Tutto']);
    await click(button('Tutto'));
    expect(w.posted.some((m) => m.t === 'query' && m.q === 'payOut' && m.args[1] === 1)).toBe(true);
    const form = plain(document.querySelector('.mandate-form')!);
    for (const said of ['Ai soci, in tutto€ 100.000', 'A te, prima delle tasse€ 80.000', 'Tasse che paghi tu€ 20.800', 'Nelle tue tasche€ 59.200', 'A Bruni Moda, tolte le tasse€ 19.760', 'Resta in cassa€ 60.000']) expect(form).toContain(said);
    await click(button('Continua'));
    expect(plain(dialog())).toContain('Bruni Holding distribuisce ai soci tutto quello che può dare: € 100.000.');
    await click(confirm());
    expect(commands(w)).toEqual([{ c: 'askDividend', companyId: TOP, payout: 1 }]);
  });

  test('offers no dividend where there is nothing to pay', async () => {
    FakeWorker.answers.payOut = null;
    FakeWorker.answers.company = led();
    await play('company', { companyId: TOP });
    await click(document.querySelector<HTMLElement>('#power-dividend')!);
    expect(plain(document.querySelector('.mandate-form')!)).toContain('Oggi non c’è niente da distribuire.');
    expect((button('Continua') as HTMLButtonElement).getAttribute('aria-disabled') === 'true' || (button('Continua') as HTMLButtonElement).disabled).toBe(true);
  });

  test('says what going public takes from the player, and that there is no way back', async () => {
    for (const staysMine of [true, false]) {
      FakeWorker.answers.company = led({ ...HOLDING, deeds: { ...HOLDING.deeds, list: null }, ifListed: { float: 0.25, before: 0.973, after: 0.73, staysMine, hasPrivate: true } });
      await play('company', { companyId: TOP });
      await click(button('Proponi la borsa'));
      const said = plain(dialog());
      expect(said).toContain('il 25% della holding va a chi compra in borsa');
      expect(said).toContain('La tua parteda 97% a 73%');
      expect(said).toContain('una holding in borsa non si può più sciogliere');
      expect(said).toContain(staysMine ? 'Chi comandaSempre tu' : 'Attenzione: non avrai più la maggioranza.');
      cleanup();
    }
  });
});

describe('a holding short of money', () => {
  const red = { owed: 0, forYear: 20_000_00, sells: true, dayIso: '2041-09-01', dividendFrom: [{ companyId: 20, name: 'Alfa Tessuti' }] };

  test('says on its page from which day it sells, and what can be done before', async () => {
    FakeWorker.answers.company = holdingPage({ ...HOLDING, red });
    const w = await play('company', { companyId: TOP });
    const said = plain(screen.getByTestId('holding-short'));
    expect(said).toContain('Bruni Holding ha soldi per meno di sei mesi. Se non ne arrivano altri, il 1 set 2041 dovrà vendere una parte di quello che possiede');
    expect(said).toContain('Con altri € 20.000 va avanti un anno.');
    expect(said).toContain('Falle arrivare un dividendo da Alfa Tessuti.');
    // Once only on the page.
    expect(screen.getAllByRole('button', { name: 'Metti altri soldi tuoi' })).toHaveLength(1);
    await click(button('Scioglila'));
    await settle();
    await click(confirm());
    expect(commands(w)).toEqual([{ c: 'dissolveHolding', holdingId: TOP }]);
  });

  test('says of an empty one that it fails', async () => {
    FakeWorker.answers.company = holdingPage({ ...HOLDING, owned: [], red: { ...red, sells: false, dividendFrom: [] } });
    await play('company', { companyId: TOP });
    const said = plain(screen.getByTestId('holding-short'));
    expect(said).toContain('se non ne arrivano altri, il 1 set 2041 fallisce');
    expect(said).not.toContain('dividendo');
  });
});

describe('a price between partners', () => {
  const rows = (data: NewsView['data']) => [news('buyoutNamed', { id: 77, companyId: TOP, companyName: 'Bruni Holding', data: { pricePerShare: 60_00, otherId: 9, otherName: 'Ugo Prati', otherKind: 'person', ...data } })];
  const tell = (w: FakeWorker, data: NewsView['data']) => act(async () => w.onmessage?.({ data: { t: 'tick', header: FakeWorker.header, autoPaused: true, notices: [{ kind: 'buyout', rows: rows(data) }] } }));

  test('is told in large, whatever came of it, and time stands still', async () => {
    const w = await play();
    await tell(w, { how: 'noMoney', mine: 1 });
    expect(plain(screen.getByTestId('buyout-notice'))).toContain('Ugo Prati dice di no al tuo prezzo per Bruni Holding. Non ha i soldi per comprare, e il prezzo è troppo basso per vendere.');
    expect(useStore.getState().workNews.every(({ stopped }) => stopped)).toBe(true);
    await tell(w, { how: 'bought', mine: 1, shares: 5_000 });
    expect(screen.getAllByTestId('buyout-notice')).toHaveLength(1);
    expect(plain(screen.getByTestId('buyout-notice'))).toContain('Ugo Prati ha comprato le tue quote di Bruni Holding al prezzo che avevi fatto: € 60 per azione.');
    await click(screen.getByRole('link', { name: 'Vedi la holding' }));
    expect([useStore.getState().screen, screen.queryByTestId('buyout-notice')]).toEqual(['company', null]);
  });

  test('has words for whatever comes of it', () => {
    for (const how of Object.keys(holdingTold.buyout)) {
      const { container } = render(<NewsLine news={rows({ how, mine: 1 })[0]!} />);
      if (how !== 'lateYours') expect(container.textContent, how).toMatch(/Ugo Prati/);
      cleanup();
    }
    const { container } = render(<NewsLine news={rows({ how: 'late', mine: 0 })[0]!} />);
    expect(container.textContent).toContain('Non hai risposto in tempo');
  });

  test('is named knowing from how much the other sells, and what it takes to pay', async () => {
    FakeWorker.answers.company = holdingPage({ ...HOLDING, isAlone: false, deeds: { ...HOLDING.deeds, branch: null, buyout: null }, sellsFrom: 129_98 });
    await play('company', { companyId: TOP });
    await click(button(/^Fai un prezzo/));
    expect(plain(dialog())).toContain('ti vende le sue, ma solo da € 129,98 per azione in su');
    await type(within(dialog()).getByLabelText('Prezzo di un’azione'), '6000');
    expect(plain(dialog())).toContain('ti servirebbero € 30.000.000, e hai € 260.000');
  });
});

describe('what a real game has shown', () => {
  test('of a company that may not go in it is said so on the map, and one born empty is not said to have any', async () => {
    FakeWorker.answers.groups = [{ ...SMALL_GROUP, nodes: SMALL_GROUP.nodes.slice(0, 1), links: [] }];
    FakeWorker.answers.portfolio = [{ companyId: 22, name: 'Corvo Software', sectorId: 'software', stage: 'seed', listed: false, shares: 100, stake: 0.5, cost: 0, value: { low: 1, high: 1, exact: true }, gainPct: { low: 0, high: 0, exact: true }, byIdea: true }];
    useStore.setState({ justFounded: null });
    render(<App />);
    await act(() => useStore.getState().startGame('Prova', 7, ANNA));
    useStore.setState({ justFounded: TOP });
    await act(async () => useStore.getState().go('group'));
    await settle();
    expect(document.body.textContent).toContain('Benvenuta, Bruni Holding! Per ora ha solo i suoi soldi');
    const loose = document.querySelector('.group-loose')!;
    expect(loose.textContent).toContain('non ancora');
    expect(loose.querySelector('[title]')!.getAttribute('title')).toContain('«Prima crescita»');
    expect(loose.querySelector('button')).toBeNull();
  });

  test('one begun under a holding that is no more goes on top', async () => {
    FakeWorker.answers.holdingTerms = { ...HOLDING_TERMS, mother: { id: TOP, name: 'Bruni Holding', isShared: false } };
    await play('foundHolding', { companyId: TOP });
    await type(screen.getByRole('textbox', { name: 'Nome' }), 'Bruni Tecnica');
    FakeWorker.answers.holdingTerms = HOLDING_TERMS;
    FakeWorker.answers.via = [];
    await act(async () => useStore.getState().go('market'));
    await act(async () => useStore.getState().go('foundHolding'));
    await settle();
    await click(button('Scegli che cosa metterci'));
    expect(document.body.textContent).toContain('Le tue aziende');
    expect(document.body.textContent).not.toMatch(/In\s+non c’è|Quello che c’è in/);
  });
});

describe('changing the group', () => {
  test('warns as strongly as at a round when command is lost, and says what a first partner changes', async () => {
    const small = SMALL_GROUP.nodes[0]!, top = { ...small, mine: 0.38, isMine: false, decides: { id: 9, name: 'Ugo Prati', kind: 'person' } };
    FakeWorker.answers.groupPreview = { ...GROUP_PREVIEW, before: [SMALL_GROUP], after: [{ ...SMALL_GROUP, nodes: [top, ...SMALL_GROUP.nodes.slice(1)] }], hands: [], opened: [{ holdingId: TOP, name: 'Bruni Holding', hasBoard: true }] } satisfies GroupPreview;
    FakeWorker.answers.joiners = [{ person: { id: 9, name: 'Ugo Prati' }, isRelative: false, companyId: 21, companyName: 'Beta Energia', shares: 800, part: 0.08, value: { low: 1, high: 2, exact: false } }];
    await play('company', { companyId: TOP });
    await click(button(/^Invita un socio/));
    await type(within(dialog()).getByLabelText('Chi'), '9-21');
    await settle();
    const preview = screen.getByTestId('change-preview'), said = plain(preview);
    expect(preview.querySelector('.majority-lost')!.textContent).toContain('Attenzione: non comanderai più Bruni Holding.');
    // The holding first, and then what comes into it.
    expect(said).toMatch(/OggiDopoBruni HoldingLa tua parte100%38%Chi comandaComandi tuComanda Ugo Prati.*Beta EnergiaLa tua parte/);
    expect(said).toContain('Da quel giorno in Bruni Holding non sei più solo tu. Per cambiare il gruppo servirà anche il sì degli altri soci. Nasce un consiglio');
    expect(said).toContain('Ugo Prati riceve 2.667 azioni di Bruni Holding.');
    // What is not theirs to command any more goes on costing.
    expect(said).not.toContain('€ 0');
  });

  test('says what is in the hands of who leaves with a branch', async () => {
    FakeWorker.answers.company = holdingPage({ ...HOLDING, isAlone: false, deeds: { ...HOLDING.deeds, branch: null } });
    FakeWorker.answers.groupPreview = {
      ...GROUP_PREVIEW, before: [SMALL_GROUP], after: [{ ...SMALL_GROUP, nodes: SMALL_GROUP.nodes.filter(({ id }) => id !== 21), links: SMALL_GROUP.links.filter(({ companyId }) => companyId !== 21) }],
      hands: [{ companyId: 21, name: 'Beta Energia', before: 0, after: 3_000, whole: 10_000, wholeAfter: 10_000 }, { companyId: TOP, name: 'Bruni Holding', before: 5_000, after: 4_000, whole: 10_000, wholeAfter: 9_000 }],
    } satisfies GroupPreview;
    await play('company', { companyId: TOP });
    await click(button(/^Esci con un ramo/));
    await type(within(dialog()).getByLabelText('Quale ramo'), '21');
    await settle();
    const said = plain(screen.getByTestId('change-preview'));
    expect(said).toContain('Dopoin mano tua, fuori dalle holding: ne hai il 30%');
    expect(said).toMatch(/Beta EnergiaLa tua parte60%30%Chi comandaComandi tuNon comandi tu/);
    expect(plain(screen.getByTestId('change-hands'))).toBe('Nelle tue maniRicevi 3.000 azioni di Beta Energia: ne avrai il 30%Dai 1.000 azioni di Bruni Holding: te ne resta il 44%');
  });

  test('does not offer to unite one with that which is above it, and says how to have it back in there', async () => {
    FakeWorker.answers.company = holdingPage({ ...HOLDING, over: [{ holdingId: TOP + 7, name: 'Madre' }], mergeWith: [] });
    await play('company', { companyId: TOP });
    expect((button(/^Unisci due holding/) as HTMLButtonElement).disabled).toBe(true);
    expect(plain(screen.getByTestId('change-group'))).toContain('Per farla rientrare in Madre, che le sta sopra, usa «Scioglila».');
  });

  test('says what is true of a refusal in each of the changes', () => {
    const names = { company: 'Vento e Sole', owner: 'Bruni Holding', most: 5 };
    expect(refusalText('circle', names, 'mergeHoldings')).toBe('Vento e Sole e Bruni Holding stanno già una sopra l’altra. Per togliere quella sotto usa «Scioglila»: quello che ha torna a chi la possiede.');
    expect(refusalText('hasPrivate', { ...names, owner: 'Vento e Sole' }, 'dissolveHolding')).toMatch(/^Vento e Sole è in borsa e possiede aziende che non lo sono/);
    expect(refusalText('partnerBarred', names, 'askToJoin')).toMatch(/^Chi vuoi invitare/);
    expect(refusalText('insufficientCash', names, 'takeBranch')).toContain('Bruni Holding non ha in cassa la differenza');
  });

  test('has chosen already where there is one place only', async () => {
    FakeWorker.answers.groups = [SMALL_GROUP];
    FakeWorker.answers.via = VIA.slice(0, 1);
    FakeWorker.answers.portfolio = [{ companyId: 30, name: 'Fuori', sectorId: 'software', stage: 'growth', listed: false, shares: 100, stake: 0.5, cost: 0, value: { low: 1, high: 1, exact: true }, gainPct: { low: 0, high: 0, exact: true }, byIdea: false }];
    await play();
    await click(button('Metti dentro Fuori'));
    expect((within(dialog()).getByLabelText('Dove') as HTMLSelectElement).value).toBe(String(VIA[0]!.holdingId));
    expect(screen.getByTestId('change-preview')).toBeTruthy();
  });

  test('shows before and after, the tax now and the tax put off, and does it on those terms', async () => {
    FakeWorker.answers.groups = [SMALL_GROUP];
    const w = await play('company', { companyId: TOP });
    await click(button('Metti dentro un’azienda: Scegli quale'));
    expect((confirm() as HTMLButtonElement).disabled).toBe(true);
    await type(within(dialog()).getByLabelText('Quale'), '21');
    await settle();
    const shown = plain(screen.getByTestId('change-preview'));
    expect(shown).toContain('Tasse adessoNiente');
    expect(shown).toContain('Tasse rimandatecirca € 10 mila');
    // What does not change of all of it is left out; of the holding it is always said.
    expect(shown).not.toContain('Costo del gruppo');
    expect(shown).toContain('In Bruni Holding non cambia niente: la tua parte resta il 100%, e comandi sempre tu.');
    expect(plain(screen.getByTestId('change-hands'))).toBe('Nelle tue maniRicevi 2.667 azioni di Bruni Holding: ne avrai il 100%Dai 6.000 azioni di Beta Energia: non te ne resta nessuna');
    expect(shown).toContain('Non devi chiedere niente a nessuno');
    await click(confirm());
    expect(commands(w)).toEqual([{ c: 'contribute', holdingId: TOP, companyId: 21, shares: 6_000, newShares: GROUP_PREVIEW.newShares }]);
  });

  test('says who must agree, and that it is done only then', async () => {
    FakeWorker.answers.groupPreview = { ...GROUP_PREVIEW, asks: [{ holdingId: TOP, name: 'Bruni Holding', rule: 'both' }] } satisfies GroupPreview;
    const w = await play('company', { companyId: TOP });
    await click(button(/^Scioglila/));
    expect(plain(dialog())).toContain('Devono dire di sì i soci di Bruni Holding');
    await click(confirm());
    expect(commands(w)).toEqual([{ c: 'dissolveHolding', holdingId: TOP }]);
    expect(document.body.textContent).toContain('Ora votano i soci di Bruni Holding.');
  });

  test('says what is to be paid first to close one below zero, and sends it back', async () => {
    FakeWorker.answers.groupPreview = { ...GROUP_PREVIEW, topUp: { holdingId: TOP + 1, name: 'Bruni Moda', amount: 12_000_00 } } satisfies GroupPreview;
    const w = await play('company', { companyId: TOP });
    await click(button(/^Scioglila/));
    expect(plain(dialog())).toContain('metti tu € 12.000 nella sua cassa.');
    await click(confirm());
    expect(commands(w)).toEqual([{ c: 'dissolveHolding', holdingId: TOP, topUp: 12_000_00 }]);
  });

  test('does nothing that cannot be done, and says which link forbids it', async () => {
    FakeWorker.answers.groupPreview = GROUP_REFUSED;
    await play('company', { companyId: TOP });
    await click(button('Sposta Alfa Tessuti'));
    await type(within(dialog()).getByLabelText('Dove'), String(TOP + 1));
    await settle();
    const refused = screen.getByTestId('change-refused').textContent!;
    expect(refused).toContain('Alfa Tessuti possiede già una parte di Bruni Moda');
    expect((confirm() as HTMLButtonElement).disabled).toBe(true);
  });

  test('has words for every refusal, with the names of the two between whom it stands', () => {
    const names = { company: 'Alfa', owner: 'Rossi Holding', most: 5 };
    for (const block of HOLDING_BLOCKS) expect(refusalText(block, names)).toMatch(/^[A-ZÈ][^{}]*\.$/);
    for (const block of ['circle', 'tooManyLevels', 'stillAnIdea', 'worksItself', 'hasPrivate'] as const) expect(refusalText(block, names), block).toMatch(/Alfa|Rossi Holding/);
    expect(refusalText('tooManyLevels', names)).toContain('al massimo 5');
    expect(refusalText('circle', { ...names, owner: '' })).toBe(words.errors.circle);
  });
});

describe('with whose money', () => {
  const acting: ActingView = { via: VIA[1]!, position: position({ cash: 1_500_000_00, sellers: [{ holderId: 301, name: 'Lia Sala', shares: 50_000, isPerson: true }] }), openRound: null, taxRate: 0.012, saleTax: { why: 'lasting', fromIso: null, low: 0.012, high: 0.26, leastPart: 0.1 }, block: null };
  beforeEach(() => {
    FakeWorker.answers.company = companyView({ position: position({ sellers: [{ holderId: 301, name: 'Lia Sala', shares: 50_000, isPerson: true }] }), sharesOutstanding: 100_000 });
    FakeWorker.answers.acting = acting;
  });
  const offer = async (price: string) => {
    const panel = screen.getByTestId('action-panel');
    await type(within(panel).getByLabelText('Con quali soldi'), String(VIA[1]!.holdingId));
    await type(within(screen.getByTestId('action-panel')).getByLabelText('A chi'), '301');
    await type(within(screen.getByTestId('action-panel')).getByLabelText('Numero di azioni'), '1000');
    await type(within(screen.getByTestId('action-panel')).getByLabelText('Prezzo per azione'), price);
    await click(within(screen.getByTestId('action-panel')).getByRole('button', { name: 'Fai l’offerta' }));
  };

  test('says beside a sale why it pays so much, and from which day it would pay less', async () => {
    const held = (saleTax: ActingView['saleTax']) => ({ ...acting, position: position({ shares: 5_000, cost: 100_00 }), taxRate: saleTax.why === 'lasting' ? 0.012 : 0.26, saleTax });
    FakeWorker.answers.acting = held({ why: 'young', fromIso: '2041-03-14', low: 0.012, high: 0.26, leastPart: 0.1 });
    await play('company', { companyId: 20 });
    await type(within(screen.getByTestId('action-panel')).getByLabelText('Con quali soldi'), String(VIA[1]!.holdingId));
    expect(plain(screen.getByTestId('sale-tax'))).toBe('Oggi sul guadagno paga il 26%. Dal 14 mar 2041 pagherebbe l’1,2%.');
    cleanup();
    FakeWorker.answers.acting = held({ why: 'lasting', fromIso: null, low: 0.012, high: 0.26, leastPart: 0.1 });
    await play('company', { companyId: 20 });
    await type(within(screen.getByTestId('action-panel')).getByLabelText('Con quali soldi'), String(VIA[1]!.holdingId));
    expect(plain(screen.getByTestId('sale-tax'))).toBe('Tasse sul guadagno: l’1,2%. Ne ha almeno il 10%, e da più di un anno.');
  });

  test('says between what prices it may buy from a relative, and lets no other through', async () => {
    const sister = { holderId: 301, name: 'Lia Sala', shares: 50_000, isPerson: true, isNear: true as const };
    const buying = async (even: { low: number; high: number; paid?: number }, price: string) => {
      cleanup();
      FakeWorker.answers.acting = { ...acting, position: position({ cash: 1_500_000_00, sellers: [{ ...sister, even }] }) };
      const w = await play('company', { companyId: 20 });
      await offer(price);
      return w;
    };
    const panel = () => plain(screen.getByTestId('action-panel')), even = { low: 97_00, high: 103_00 };
    await buying(even, '120');
    expect(panel()).toContain('Da € 97 a € 103');
    expect(panel()).toContain('Lia Sala è dalla tua parte: con i soldi di una holding il prezzo va da € 97 a € 103 per azione.');
    expect(panel()).not.toContain('Può rifiutare');
    expect(screen.queryByRole('dialog')).toBeNull();
    const w = await buying(even, '103');
    expect(plain(dialog())).toContain('a un prezzo fra questi accetta');
    await click(confirm());
    expect(commands(w).at(-1)).toMatchObject({ c: 'offerBuyPrivate', pricePerShare: 103_00, via: VIA[1]!.holdingId });
    await buying({ ...even, paid: 100_00 }, '98');
    expect(panel()).toContain('il prezzo va da € 100 a € 103 per azione');
    await buying({ ...even, paid: 110_00 }, '103');
    expect(panel()).toContain('Lia Sala ha pagato € 110 ad azione e non le vende a meno, ma una holding può pagarle al massimo € 103.');
  });

  test('buys with that of a holding, and says whose cash is left', async () => {
    const w = await play('company', { companyId: 20 });
    expect(plain(screen.getByTestId('action-panel'))).toContain('Con quali soldi');
    await offer('100');
    expect(plain(dialog())).toContain('In cassa a Bruni Moda dopo€ 1.400.000');
    await click(confirm());
    expect(commands(w)).toEqual([{ c: 'offerBuyPrivate', companyId: 20, sellerId: 301, shares: 1_000, pricePerShare: 100_00, via: VIA[1]!.holdingId }]);
  });

  test('says beforehand that the others are asked, where it is much of what the holding has', async () => {
    await play('company', { companyId: 20 });
    await offer('1000');
    expect(plain(dialog())).toContain('Devono essere d’accordo anche gli altri soci di Bruni Moda');
  });

  test('says that the others are asked for any new share of a company of the player\'s, before and after, and never that the money is set aside', async () => {
    const open = round({ companyId: 20, minTicket: 1_000_00, targetAmount: 200_000_00 });
    FakeWorker.answers.company = companyView({ openRound: open, position: position() });
    FakeWorker.answers.acting = { ...acting, position: position({ cash: 1_500_000_00 }), openRound: open, asksForNew: true };
    const w = await play('company', { companyId: 20 });
    const panel = () => screen.getByTestId('action-panel');
    await type(within(panel()).getByLabelText('Con quali soldi'), String(VIA[1]!.holdingId));
    expect(plain(panel())).toContain('Per mettere soldi in questo aumento devono essere d’accordo anche gli altri soci di Bruni Moda');
    expect(plain(panel())).not.toContain('Oltre €');
    await type(within(panel()).getByLabelText(words.action.amount), '10000');
    await click(within(panel()).getByRole('button', { name: words.action.subscribe }));
    expect(plain(dialog())).toContain('Devono essere d’accordo anche gli altri soci di Bruni Moda');
    await click(confirm());
    expect(commands(w)).toEqual([{ c: 'subscribeRound', roundId: open.id, amount: 10_000_00, via: VIA[1]!.holdingId }]);
    expect(plain(panel())).toContain('Lo hai chiesto agli altri soci di Bruni Moda: i soldi vanno nell’aumento solo se dicono di sì.');
    expect(plain(panel())).not.toContain('hai messo da parte');
  });

  test('tells what the others have answered, by the name of the company it was about', () => {
    const told = (data: NewsView['data']) => plain(render(<NewsLine news={news('motionResolved', { companyId: TOP, companyName: 'Bruni Holding', data: { motion: 'related', ...data } })} />).container);
    const alfa = { dealId: 20, dealName: 'Alfa Tessuti' };
    expect(told({ outcome: 'rejected', isNew: 1, ...alfa })).toContain('Bruni Holding: gli altri soci hanno detto di no. La holding non mette soldi nell’aumento di capitale di Alfa Tessuti.');
    expect(told({ outcome: 'passed', isNew: 1, ...alfa })).toContain('la holding mette i soldi nell’aumento di capitale di Alfa Tessuti.');
    expect(told({ outcome: 'rejected', ...alfa })).toContain('hanno detto di no all’affare con le quote di Alfa Tessuti.');
    // A game saved before does not say of what.
    expect(told({ outcome: 'rejected' })).toContain('Votazione conclusa: respinta. Bruni Holding, affare della holding.');
  });

  test('says why the holding may not have any', async () => {
    FakeWorker.answers.acting = { ...acting, block: 'circle' };
    await play('company', { companyId: 20 });
    await type(within(screen.getByTestId('action-panel')).getByLabelText('Con quali soldi'), String(VIA[1]!.holdingId));
    expect(plain(screen.getByTestId('action-panel'))).toContain('Bruni Moda non può averne: così una società finirebbe per possedere sé stessa.');
  });
});

describe('what the others vote on', () => {
  test('is told in words, and nobody is asked to vote on a deal of their own', async () => {
    FakeWorker.answers.decisions = {
      open: [
        motion({ id: 1, companyId: TOP, companyName: 'Bruni Holding', kind: 'related', myStake: 0, waitsForMe: false, summary: { targetId: 20, targetName: 'Alfa Tessuti', fromId: 901, fromName: 'Ugo Prati', toId: TOP, toName: 'Bruni Holding', shares: 1_000, pricePerShare: 12_00 } }),
        motion({ id: 2, companyId: TOP, companyName: 'Bruni Holding', kind: 'reshape', threshold: 'twoThirds', summary: { reshape: 'contribute', targetId: 20, targetName: 'Alfa Tessuti', toId: TOP + 1, toName: 'Bruni Moda', shares: 1_000, newShares: 10 } }),
      ],
      board: [], asked: [], agenda: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true,
      buyouts: [{ companyId: TOP, companyName: 'Bruni e Prati', by: { id: 901, name: 'Ugo Prati', kind: 'person' }, pricePerShare: 134_00, untilIso: '2041-06-20', daysLeft: 26 }],
    };
    await play('decisions');
    const [deal, change] = screen.getAllByTestId('motion-card');
    expect(plain(deal!)).toContain('I soci decidono se la holding compra 1.000 azioni di Alfa Tessuti a € 12 l’una. Le vende Ugo Prati. In tutto: € 12.000.');
    expect(plain(deal!)).toContain('Qui tu non voti');
    expect(within(deal!).queryByRole('button', { name: 'Favorevole' })).toBeNull();
    expect(plain(change!)).toContain('I soci decidono se mettere Alfa Tessuti sotto Bruni Moda.');
    expect(plain(screen.getByTestId('buyouts'))).toContain('Ugo Prati ha fatto un prezzo: € 134 per azione.');
  });

  test('has no box for a group on which nobody decides that hides it', async () => {
    FakeWorker.answers.groups = [GROUP_BLOCKED];
    await play();
    expect(plain(document.querySelector('.group-screen')!)).toContain('Oggi non comanda nessuno.');
  });
});

test('a deal that has to wait for its day says so before it is asked, while it is voted and once it waits', () => {
  const days = { fromIso: '2027-04-01', fromIs: 'earliest', lastIso: '2027-01-30', untilIso: null } as const;
  expect(dealDayText(days, true)).toBe('Le azioni di cui si tratta non si possono scambiare tutti i giorni: ora sì, fino al 30 gen 2027, e poi di nuovo dal 1 apr 2027, se niente cambia. Se il sì arriva nel mezzo, l’affare aspetta.');
  expect(dealDayText({ ...days, lastIso: null, fromIs: 'exact' }, false)).toBe('Le azioni di cui si tratta oggi non si possono scambiare: si potrà dal 1 apr 2027.');
  expect(dealDayText({ ...days, lastIso: null, untilIso: '2027-05-10' }, true)).toContain('Se non succede entro il 10 mag 2027, la votazione non conta più.');
  for (const fromIso of [null, '2027-04-01']) for (const lastIso of [null, '2027-01-30']) for (const untilIso of [null, '2027-05-10']) for (const fromIs of ['exact', 'earliest', 'latest', null] as const) {
    expect(dealDayText({ fromIso, fromIs, lastIso, untilIso }, true)).toMatch(/^[A-Z][^{}]*\.$/);
  }
});

test('the words of the group have nothing left to fill in, and promise nothing', () => {
  const all = JSON.stringify(groupPage);
  expect(all).not.toMatch(/in arrivo|\bda sol[oa] e\b/i);
  expect(all).not.toMatch(/subsidiar|look-through|cap table|equity/i);
});
