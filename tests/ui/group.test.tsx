// @vitest-environment jsdom
/** The page «Gruppo», that of a holding, founding one, acting through it and changing the group, on their samples. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { HOLDING_BLOCKS } from '../../src/engine/types';
import type { Command } from '../../src/engine/types';
import type { ActingView, GroupPreview } from '../../src/engine/viewTypes';
import { groupPage } from '../../src/i18n/groupPage';
import { it as words } from '../../src/i18n/it';
import { App } from '../../src/ui/App';
import { refusalText } from '../../src/ui/components/group/ChangePreview';
import { dealDayText } from '../../src/ui/components/group/dealDay';
import { figureOf, partText } from '../../src/ui/components/group/knots';
import { useStore } from '../../src/ui/store';
import type { Params, Screen } from '../../src/ui/store';
import { FOUNDING } from './samples/founding';
import { FakeWorker, HEADER, RULES, character, companyView, giveSize, motion, position } from './helpers';
import { GROUP_BLOCKED, GROUP_OF_A_FRIEND, GROUP_PREVIEW, GROUP_REFUSED, HOLDING, HOLDING_BLOCKED, HOLDING_TERMS, LARGE_GROUP, OWNERS, SMALL_GROUP, VIA } from './samples/group';

const initial = useStore.getState();
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
const TOP = LARGE_GROUP.rootId;
const holdingPage = (holding = HOLDING) => companyView({
  row: { ...companyView().row!, id: TOP, name: 'Bruni Holding', sectorId: 'holding', myStake: holding === HOLDING_BLOCKED ? 0.5 : 1 }, holding, position: position({ shares: 5_000, cash: 260_000_00 }), sharesOutstanding: 10_000,
  cash: { low: 200_000_00, high: 200_000_00, exact: true },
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
    expect(page).toContain('solo il 1,2% di tasse, invece del 26%');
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
    expect(document.body.textContent).toContain('Corvo Software È ancora un’idea');
    await click(screen.getByRole('checkbox', { name: /Beta Energia/ }));
    expect(within(screen.getByTestId('holding-picture')).getAllByRole('listitem')).toHaveLength(1);
    await click(button('Guarda com’è'));
    const page = plain(screen.getByTestId('found-holding'));
    expect(page).toContain('Ogni anno€ 28.000');
    expect(page).toContain('Tasse adessoNiente');
    expect(page).toContain('Tasse rimandatecirca € 156.000');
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

describe('the page of a holding', () => {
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

describe('changing the group', () => {
  test('shows before and after, the tax now and the tax put off, and does it on those terms', async () => {
    FakeWorker.answers.groups = [SMALL_GROUP];
    const w = await play('company', { companyId: TOP });
    await click(button('Metti dentro un’azienda: Scegli quale'));
    expect((confirm() as HTMLButtonElement).disabled).toBe(true);
    await type(within(dialog()).getByLabelText('Quale'), '21');
    await settle();
    const shown = plain(screen.getByTestId('change-preview'));
    expect(shown).toContain('Tasse adessoNiente');
    expect(shown).toContain('Tasse rimandate~€ 10.400');
    expect(shown).toContain('Costo del gruppo, ogni anno€ 28.000€ 36.000'.replace('28.000', '36.000'));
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
  const acting: ActingView = { via: VIA[1]!, position: position({ cash: 1_500_000_00, sellers: [{ holderId: 301, name: 'Lia Sala', shares: 50_000, isPerson: true }] }), openRound: null, taxRate: 0.012, block: null };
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
