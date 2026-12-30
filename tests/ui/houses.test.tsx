// @vitest-environment jsdom
/** The page of the great families on its samples: who counts and why, how they stand with the player and since when, what may be asked of them, their trees; and a game in which there is only that of the player. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Id } from '../../src/engine/types';
import type { GreatDayView, HousesView, HouseView, OverviewView } from '../../src/engine/viewTypes';
import { alliedText, greatDayText } from '../../src/i18n/greatDays';
import { feudText } from '../../src/i18n/houseFeuds';
import { houseNewsText } from '../../src/i18n/houseNews';
import { App } from '../../src/ui/App';
import { useStore } from '../../src/ui/store';
import type { Params, Screen } from '../../src/ui/store';
import { FakeWorker, HEADER, RULES, character, giveSize, news, personView, settle } from './helpers';
import { FAMILY, TREE } from './samples/family';
import { HOUSE, HOUSE_AT_FEUD, HOUSE_FAR, HOUSE_FREE, HOUSE_MINE, HOUSES, HOUSES_ALONE, HOUSES_GREAT, HOUSES_MANY } from './samples/houses';

const initial = useStore.getState();
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
const PAGES: Record<Id, HouseView> = { [HOUSE.familyId]: HOUSE, [HOUSE_AT_FEUD.familyId]: HOUSE_AT_FEUD, [HOUSE_MINE.familyId]: HOUSE_MINE, [HOUSE_FREE.familyId]: HOUSE_FREE };
let list: HousesView, sorts: unknown[];

beforeEach(() => {
  [list, sorts] = [HOUSES, []];
  FakeWorker.made = [];
  FakeWorker.header = { ...HEADER, dateIso: '2061-05-25', cash: 5_000_000_00 };
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rankings: { rows: [], me: null, total: 0 }, fameRanking: { rows: [], me: null, total: 0 }, rules: RULES, character: { ...character(), id: 900, name: 'Anna Bruni', age: 61, choose: null }, portfolio: [],
    overview: { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] }, deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] }, faces: [], person: null, family: FAMILY,
    houses: (sort: unknown) => { sorts.push(sort); return list; }, house: (id: Id) => PAGES[id] ?? null, tree: (id: Id) => (id === TREE.rootId ? TREE : { rootId: id, nodes: [{ id, name: 'Dino Serpieri', sex: 'm', bornYear: 1994, diedYear: null, relation: null, generation: 0, parents: [], partners: [], hasMore: false }] }),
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

async function play(at: Screen = 'family', params?: Params) {
  render(<App />);
  await act(() => useStore.getState().startGame('Prova', 7, ANNA));
  await act(async () => useStore.getState().go(at, params));
  await settle();
  return FakeWorker.made.at(-1)!;
}
const click = async (el: HTMLElement) => { await act(async () => fireEvent.click(el)); await settle(); };
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const row = (name: RegExp) => screen.getByRole('tab', { name });
const commands = (w: FakeWorker) => w.posted.flatMap((m) => (m.t === 'command' ? [m.cmd] : []));
const page = () => screen.getByTestId('house').textContent!;
async function open() {
  const w = await play();
  await click(button('Grandi famiglie'));
  return w;
}
/** The page with that of the ally looked at. */
async function see(name = /Serpieri/) {
  const w = await open();
  await click(row(name));
  return w;
}

describe('the great families', () => {
  test('are there at once, with who leads each, what they are worth, and how they stand with that of the player', async () => {
    await see();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(row(/Serpieri/).textContent).toMatch(/Dino.*66 anni.*mld.*6.*Alleati dal 2055/);
    expect(row(/Morandi/).textContent).toMatch(/Ivo.*In lite dal 2058/);
    expect(row(/Bruni/).textContent).toContain('La tua');
    // And why each counts.
    expect(page()).toMatch(/Contano perché hanno la parte più grande dei voti in 6 aziende, possiedono circa €.950.mln e il loro nome vale 4 stelle su 5/);
    expect(page()).toContain('dal 1998');
    // Also with less than half of the votes, and why.
    expect(page()).toMatch(/non serve più di metà dei voti: basta averne almeno il 20%, se nessun altro ne ha di più/);
  });

  test('say what there is between them, since when, why, what comes of it, and until when', async () => {
    await see();
    expect(page()).toContain('Siete alleati dal 12 maggio 2055, dopo un matrimonio.');
    expect(page()).toMatch(/Quando sono in dubbio.*dalla tua parte.*Mai contro un loro interesse chiaro/);
    expect(page()).toContain('12 maggio 2070');
    // What they have with others leads there.
    await click(within(screen.getByTestId('house')).getByRole('button', { name: /Morandi/ }));
    expect(row(/Morandi/).getAttribute('aria-selected')).toBe('true');
    expect(page()).toContain('Siete in lite dal 1º febbraio 2058, per un’azienda passata di mano contro il voto di una delle due.');
    expect(page()).toContain('Il loro nome si sta spegnendo');
    expect(page()).not.toMatch(/in 0 aziende|possiedono circa €.0/);
  });

  test('who has married into another family is marked, and what that means is said; not of the player’s own, who divide as they say', async () => {
    await open();
    await click(row(/Serpieri/));
    expect(page()).toMatch(/figlia di Dino, 34 anni, sposata in un’altra famiglia/);
    expect(page()).toContain('a chi si sposa in un’altra famiglia va la sua parte dei soldi');
    await click(row(/Bruni/));
    expect(page()).not.toContain('va la sua parte dei soldi');
  });

  test('peace has a price, said before, and is asked for once more', async () => {
    const w = await open();
    await click(row(/Morandi/));
    await click(button(/^Offri la pace/));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toMatch(/€.300\.000/);
    await click(within(dialog).getByRole('button', { name: 'Conferma' }));
    expect(commands(w)).toEqual([{ c: 'offerPeace', familyId: 88, cost: 300_000_00 }]);
  });

  test.each([['feudFresh', /troppo fresca.*Potrai offrirla dal 1º febbraio 2059/], ['houseBitter', /ti stima troppo poco per fare la pace.*Prima bisogna che cambi idea.*chiedi di fare pace, o di passare del tempo insieme/], [null, /in cassa/i]] as const)('peace that cannot be made says why (%s)', async (block, says) => {
    PAGES[88] = { ...HOUSE_AT_FEUD, may: { alliance: 'houseTied', peace: { cost: block === null ? 9_000_000_00 : 300_000_00, block, ...(block === 'feudFresh' && { fromIso: '2059-02-01' }) } } };
    await open();
    await click(row(/Morandi/));
    expect((button(/^Offri la pace/) as HTMLButtonElement).disabled).toBe(true);
    expect(page()).toMatch(says);
    // A price is no use to who may not pay it yet: it is there only where it is the money that is missing.
    expect(button(/^Offri la pace/).textContent!.includes('€')).toBe(block === null);
    PAGES[88] = HOUSE_AT_FEUD;
  });

  test('where it is their esteem that is missing, the way there is their card, where one may ask', async () => {
    PAGES[88] = { ...HOUSE_AT_FEUD, may: { alliance: 'houseTied', peace: { cost: 300_000_00, block: 'houseBitter' } } };
    await open();
    await click(row(/Morandi/));
    await click(within(screen.getByTestId('house')).getByRole('link', { name: 'Vai alla scheda di Ivo Morandi' }));
    expect(useStore.getState()).toMatchObject({ screen: 'person', params: { personId: HOUSE_AT_FEUD.head.person.id, ask: true } });
    PAGES[88] = HOUSE_AT_FEUD;
  });

  test('a new game names them among the first things to do, with the way there; one of before does not', async () => {
    const QUIET = FakeWorker.answers.overview as OverviewView;
    FakeWorker.answers.overview = { ...QUIET, houseId: HOUSE_MINE.familyId };
    await play('overview');
    const steps = screen.getByText('Da dove cominciare').closest('section')!;
    expect(within(steps).getAllByRole('listitem')).toHaveLength(4);
    expect(steps.textContent).toContain('Conosci le grandi famiglie');
    await click(within(steps).getByRole('link', { name: 'Vedi le grandi famiglie' }));
    expect(screen.getAllByRole('tab').length).toBeGreaterThan(1);
    expect(screen.getByTestId('house')).toBeTruthy();
    cleanup();
    FakeWorker.answers.overview = QUIET;
    await play('overview');
    expect(within(screen.getByText('Da dove cominciare').closest('section')!).getAllByRole('listitem')).toHaveLength(3);
    expect(document.body.textContent).not.toContain('grandi famiglie');
  });

  test('a feud over a market says which, and between which companies; an alliance that one has worn says so too', async () => {
    const market = { sectorId: 'moda', taker: 'Tessuti Alba', loser: 'Alfa', isFirst: true };
    PAGES[88] = { ...HOUSE_AT_FEUD, tie: { ...HOUSE_AT_FEUD.tie!, why: 'market', market } };
    await open();
    await click(row(/Morandi/));
    expect(page()).toContain('per il mercato «Moda e lusso»: Tessuti Alba ha tolto il primo posto a Alfa.');
    cleanup();
    PAGES[88] = { ...HOUSE_AT_FEUD, may: { alliance: 'houseTied', peace: null }, tie: { ...HOUSE_AT_FEUD.tie!, kind: 'alliance', why: 'wedding', market: { ...market, isFirst: false, loser: null } } };
    await open();
    await click(row(/Morandi/));
    expect(page()).toContain('Si è incrinata per il mercato «Moda e lusso»: altre sfide così e finisce.');
    PAGES[88] = HOUSE_AT_FEUD;
  });

  test('a family led by somebody under age says who answers for it, or that nobody can', async () => {
    const { head } = HOUSE_AT_FEUD, speaker = head.person;
    for (const [who, says] of [[{ ...speaker, firstName: 'Zoe' }, /Per ora risponde Zoe Morandi, al posto suo\./], [null, /nessun adulto può rispondere/]] as const) {
      PAGES[88] = { ...HOUSE_AT_FEUD, head: { ...head, age: 12 }, speaker: who };
      await open();
      await click(row(/Morandi/));
      expect(page()).toMatch(says);
      cleanup();
    }
    PAGES[88] = HOUSE_AT_FEUD;
  });

  test('an alliance is asked for where there is a reason, and where there is none it is said how one is born', async () => {
    list = HOUSES_MANY;
    const w = await open();
    await click(row(/Aldrovandi/));
    expect(page()).toContain('Fra le vostre famiglie non c’è né un’alleanza né una lite.');
    await click(button('Proponi un’alleanza'));
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
    expect(commands(w)).toEqual([{ c: 'proposeAlliance', familyId: 200 }]);
  });

  test('where there is no reason for one it is said how one comes to know them, by the name of companies, and what there was before', async () => {
    [list, PAGES[200]] = [HOUSES_MANY, HOUSE_FAR];
    await see(/Aldrovandi/);
    expect(page()).toMatch(/un matrimonio.*10 anni da soci/i);
    // The way in, with its number, by the name of companies one may buy a part of; and what there was between them.
    expect(page()).toMatch(/compra almeno il 5% di un’azienda dove hanno una parte anche loro/);
    expect(page()).toMatch(/Alfa da un socio che venda, circa €.4,3.mln.*Beta in borsa, circa €.61.*mln/);
    expect(screen.getByRole('link', { name: 'Beta' })).toBeTruthy();
    expect(page()).toContain('Eravate in lite: avete fatto pace il 2 giugno 2041.');
    PAGES[200] = { ...HOUSE_FAR, way: { ...HOUSE_FAR.way!, companies: [], partner: { id: 20, name: 'Alfa', sinceIso: '2055-02-01', allyFromIso: '2065-02-01' } } };
    await click(row(/Serpieri/));
    await click(row(/Aldrovandi/));
    expect(page()).toMatch(/Siete soci in Alfa dal 2055: ti presentano la loro gente.*allearvi dal 2065/);
    PAGES[200] = HOUSE_FREE;
  });

  test('of the doors a third is there where neither of the two opens on somebody to marry', async () => {
    const door = { familyId: 88, name: 'Morandi', company: { id: 20, name: 'Alfa' }, cost: 40_000_00, isListed: false, isYoung: true as const, hasFree: false };
    PAGES[HOUSE_MINE.familyId] = { ...HOUSE_MINE, begin: { part: 0.05, years: 10, nearest: door, free: { ...door, familyId: 77, name: 'Serpieri', company: { id: 21, name: 'Beta' }, cost: 58_000_00, hasFree: true } } };
    await open();
    const start = screen.getByTestId('house-start').textContent!;
    expect(start).toMatch(/Con qualcuno da sposareBeta, dei Serpieri: da un socio che venda, circa €.58.mila/);
    expect(start).toContain('Fra i Serpieri oggi c’è qualcuno che potresti sposare.');
    PAGES[HOUSE_MINE.familyId] = HOUSE_MINE;
  });

  test('with all that it takes, it is said when it will be one; and with something missing it is not', async () => {
    PAGES[HOUSE_MINE.familyId] = { ...HOUSE_MINE, rise: { ...HOUSE_MINE.rise!, counts: true, known: true } };
    await open();
    expect(screen.getByTestId('house-rise').textContent).toContain('Se niente cambia, lo diventa il primo giorno del mese prossimo.');
    cleanup();
    PAGES[HOUSE_MINE.familyId] = HOUSE_MINE;
    await open();
    expect(screen.getByTestId('house-rise').textContent).not.toContain('mese prossimo');
  });

  test('open with that of the player, apart from the list while it is not a great one: why the others matter, how one begins, and what it still takes', async () => {
    await open();
    expect(row(/Bruni/).getAttribute('aria-selected')).toBe('true');
    expect(row(/Bruni/).closest('.house-apart')!.textContent).toContain('La tua famiglia, che oggi non è fra le grandi');
    expect(page()).toContain('Non è ancora una grande famiglia.');
    expect(page()).not.toMatch(/Una grande famiglia dal/);
    expect(screen.getByTestId('house-start').textContent).toMatch(/può far pendere un voto o un prezzo.*Perché contano.*Che cosa fa un’alleata.*Come si comincia.*almeno il 5% di un’azienda.*Con un matrimonio siete subito alleati, da soci dopo 10 anni.*La meno cara oggi.*Alfa, degli Aldrovandi: da un socio che venda, circa €.37.*\./);
    expect(screen.getByTestId('house-rise').textContent).toMatch(/Fatto Avere più voti.*almeno il 20%.*Manca Essere fra le 500 persone più ricche, oppure avere 3 stelle di fama: oggi ne hai 2,5/);
    cleanup();
    [list, PAGES[901]] = [HOUSES_GREAT, { ...HOUSE_MINE, isGreat: true, sinceIso: '2044-03-01', rise: { ...HOUSE_MINE.rise!, known: true } }];
    await open();
    expect(row(/Bruni/).closest('.house-apart')).toBeNull();
    expect(page()).toContain('Una grande famiglia dal 2044.');
    expect(screen.queryByTestId('house-rise')).toBeNull();
    // With nothing to hold it up it is said what would, and that wealth and fame do not.
    cleanup();
    PAGES[901] = { ...PAGES[901]!, isFading: true };
    await open();
    expect(page()).toMatch(/Il nome della tua famiglia si sta spegnendo.*tutti insieme, più voti.*almeno il 20%.*Va bene anche un’azienda che pesa poco.*Soldi e fama non bastano/);
    PAGES[901] = HOUSE_MINE;
  });

  test('that of the player says what their name is worth, and nothing is asked of oneself', async () => {
    await open();
    await click(row(/Bruni/));
    expect(page()).toMatch(/La tua famiglia/);
    expect(page()).toMatch(/2,5 stelle su 5/);
    expect(screen.queryByRole('button', { name: /alleanza|pace/i })).toBeNull();
  });

  test('the page of the player’s says what the company has to weigh, and that any grown one holds the family up, and nothing else', async () => {
    PAGES[HOUSE_MINE.familyId] = { ...HOUSE_MINE, isGreat: false };
    await open();
    expect(page()).toContain('almeno lo 0,25% di quello che si vende');
    // Where it would cost least, only while it is what is missing.
    expect(page()).not.toContain('costa circa');
    cleanup();
    PAGES[HOUSE_MINE.familyId] = { ...HOUSE_MINE, isGreat: false, rise: { ...HOUSE_MINE.rise!, counts: false }, led: [{ id: 21, name: 'Beta', isHolding: false, isLight: true }] };
    await open();
    expect(page()).toMatch(/Oggi la meno cara è Beta: il 20% costa circa €.61.*mln, in borsa\./);
    expect(page()).toContain('Beta pesa ancora poco nel suo settore');
    cleanup();
    PAGES[HOUSE_MINE.familyId] = { ...HOUSE_MINE, isGreat: true, isFading: true };
    await open();
    expect(page()).toContain('Va bene anche un’azienda che pesa poco nel suo settore. Soldi e fama non bastano.');
    PAGES[HOUSE_MINE.familyId] = HOUSE_MINE;
  });

  test('how far the name can go is said by its stars, with the companies of today', async () => {
    for (const [prestige, nameLimit, line] of [[1, 2, 'Con le aziende di oggi, se vanno bene, può arrivare a 2 stelle.'], [3, 2, 'Con le aziende di oggi non può salire di più'], [3.5, 3.5, 'non può salire di più'], [1, 1, 'resta a una stella'], [2, null, 'Oggi nessuna azienda lo fa salire.']] as const) {
      PAGES[HOUSE_MINE.familyId] = { ...HOUSE_MINE, prestige, nameLimit };
      await open();
      expect(page()).toContain(line);
      cleanup();
    }
    PAGES[HOUSE_MINE.familyId] = HOUSE_MINE;
  });

  test('the cheapest way in says what may become of it, the cheapest that has grown, and whether anybody of theirs is free', async () => {
    const door = { familyId: 200, name: 'Aldrovandi', company: { id: 20, name: 'Alfa' }, cost: 27_000_00, isListed: false };
    PAGES[HOUSE_MINE.familyId] = { ...HOUSE_MINE, begin: { part: 0.05, years: 10, nearest: { ...door, isYoung: true, hasFree: false }, grown: { ...door, familyId: 77, name: 'Serpieri', company: { id: 21, name: 'Beta' }, cost: 120_000_00, hasFree: true } } };
    await open();
    for (const line of ['È ancora piccola: può fallire, o la tua parte può scendere sotto il 5% quando entrano altri soci.', 'Fra gli Aldrovandi oggi nessuno è libero di sposarti.', 'Già cresciutaBeta, dei Serpieri', 'Fra i Serpieri oggi c’è qualcuno che potresti sposare.']) expect(page()).toContain(line);
    expect(page()).not.toMatch(/[{}]|undefined/);
    cleanup();
    PAGES[HOUSE_MINE.familyId] = { ...HOUSE_MINE, begin: { part: 0.05, years: 10, nearest: door } };
    await open();
    expect(page()).not.toMatch(/ancora piccola|Già cresciuta|sposar/);
    PAGES[HOUSE_MINE.familyId] = HOUSE_MINE;
  });

  test('in the list it is said with whom an alliance has only to be asked for, and how much of theirs is of who plays', async () => {
    list = { ...HOUSES, mine: { ...HOUSES.mine!, worth: { low: 500_000_000_00, high: 520_000_000_00 }, own: { low: 16_000_000_00, high: 18_000_000_00 } }, rows: HOUSES_MANY.rows.map((one) => (one.tie === null && !one.isMine ? { ...one, mayAlly: true } : one)) };
    await open();
    expect(screen.getAllByText('Potete allearvi').length).toBeGreaterThan(0);
    expect(row(/Bruni/).textContent).toMatch(/tuoi circa €.17(,0)?.mln/);
    cleanup();
    list = { ...HOUSES, mine: { ...HOUSES.mine!, worth: { low: 500, high: 520 }, own: { low: 500, high: 500 } } };
    await open();
    expect(row(/Bruni/).textContent).not.toContain('di cui tuoi');
  });

  test('once an alliance is made the keyboard goes on from what there is between the two', async () => {
    list = HOUSES_MANY;
    await see(/Aldrovandi/);
    PAGES[HOUSE_FREE.familyId] = { ...HOUSE_FREE, tie: { ...HOUSE.tie!, familyId: HOUSE_FREE.familyId, sinceIso: '2061-01-08', untilIso: '2076-01-11' }, may: { alliance: 'houseTied', peace: null } };
    await click(button('Proponi un’alleanza'));
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
    await settle();
    expect(document.activeElement?.textContent).toBe('Fra voi');
    // And before the eighth, or the eleventh, the article loses its vowel.
    expect(page()).toContain('Siete alleati dall’8 gennaio 2061');
    expect(page()).toContain('almeno fino all’11 gennaio 2076');
    PAGES[HOUSE_FREE.familyId] = HOUSE_FREE;
  });

  test('are walked with the arrows, and put in another order', async () => {
    list = HOUSES_MANY;
    await open();
    const press = async (key: string) => { await act(async () => fireEvent.keyDown(document.activeElement!, { key })); await settle(); return document.activeElement!.textContent; };
    await click(row(/Serpieri/));
    row(/Serpieri/).focus();
    expect(await press('ArrowDown')).toContain('Morandi');
    expect(row(/Morandi/).getAttribute('aria-selected')).toBe('true');
    expect(await press('ArrowUp')).toContain('Serpieri');
    expect(await press('End')).toContain('Vendramin');
    expect(await press('ArrowDown')).toContain('Bruni');
    expect(await press('End')).toContain('Vendramin');
    expect(await press('Home')).toContain('Bruni');
    expect(await press('ArrowDown')).toContain('Serpieri');
    expect(sorts.at(-1)).toBe('worth');
    await click(button(/Aziende/));
    expect(sorts.at(-1)).toBe('companies');
    expect(button(/Aziende/).getAttribute('aria-pressed')).toBe('true');
    // Whoever was looked at is looked at still.
    expect(row(/Serpieri/).getAttribute('aria-selected')).toBe('true');
  });

  test('the tree of any of them opens in the place of the list, is walked with the arrows, and leads back', async () => {
    await see();
    await click(button('Vedi il loro albero'));
    expect(screen.getByTestId('family-tree')).toBeTruthy();
    // The button is gone: the arrows are for the tree at once.
    expect(document.activeElement!.getAttribute('data-id')).toBe(String(HOUSE.head.person.id));
    expect(document.querySelector('.tree-card[aria-current="true"]')!.getAttribute('data-id')).toBe(String(HOUSE.head.person.id));
    await click(button(/Torna alle grandi famiglie/));
    expect(row(/Serpieri/).getAttribute('aria-selected')).toBe('true');
  });

  test('in a game begun before them there is that of the player alone, and it is said why, with no list and nothing to wait for', async () => {
    list = HOUSES_ALONE;
    await open();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    const text = screen.getByTestId('houses-alone').textContent!;
    expect(text).toContain('In questa partita c’è solo la tua famiglia');
    expect(text).toMatch(/partita nuova/);
    expect(text).not.toMatch(/in arrivo|presto|per ora|alleanz|lite|prestigio|stell/i);
    await click(button('Vedi il tuo albero'));
    expect(screen.getByTestId('family-tree')).toBeTruthy();
  });

  test('from the card of somebody of one of them it opens on theirs, and is no news of who is of none', async () => {
    FakeWorker.answers.person = { ...personView({ id: 410, name: 'Dino Serpieri' }), house: { familyId: 77, name: 'Serpieri', prestige: 4, part: 0.05 } };
    await play('person', { personId: 410 });
    await click(screen.getByRole('link', { name: /grande famiglia/i }));
    expect(row(/Serpieri/).getAttribute('aria-selected')).toBe('true');
  });

  test('what is told of them can be found among the news, but in a game with none', async () => {
    const w = await play('news');
    await click(button('Grandi famiglie'));
    expect(w.posted.flatMap((m) => (m.t === 'query' && m.q === 'news' ? [m.args] : [])).at(-1)!.at(-1)).toEqual(expect.arrayContaining(['feudBegun', 'houseRose', 'houseWedding']));
    cleanup();
    list = HOUSES_ALONE;
    await play('news');
    expect(screen.queryByRole('button', { name: 'Grandi famiglie' })).toBeNull();
  });

  test('stand among the rankings too', async () => {
    list = HOUSES_MANY;
    await play('rankings');
    await click(button('Famiglie'));
    expect(screen.getByRole('heading', { name: 'Le grandi famiglie' })).toBeTruthy();
    expect(screen.getByTestId('house-ranking').textContent).toMatch(/Serpieri/);
  });

  test('what comes to be between theirs and another is said on the day, and leads to the other', async () => {
    const w = await play('overview');
    const row = { ...news('feudBegun', { data: { houseId: 901, house: 'Bruni', withId: 88, with: 'Morandi', why: 'takeover' } }), about: null, otherHouse: 88 };
    await act(async () => w.onmessage?.({ data: { t: 'tick', header: FakeWorker.header, autoPaused: false, notices: [{ kind: 'lifeNews', rows: [row] }] } }));
    expect(screen.getByTestId('work-notice').textContent).toContain('I Bruni e i Morandi sono in lite');
    await click(screen.getByRole('link', { name: 'Vedi chi sono' }));
    expect(screen.getByRole('tab', { name: /Morandi/ }).getAttribute('aria-selected')).toBe('true');
  });

  test('nobody can introduce the player to one of them: it is said who could, and what else opens their door', async () => {
    FakeWorker.answers.person = { ...personView({ id: 410, name: 'Zoe Orlandi' }), house: { familyId: 77, name: 'Orlandi', prestige: 4, part: 0.05 }, opinion: { value: 0, reasons: [], tie: null, met: null }, gestures: [{ how: 'introduction', ability: null, via: null, cost: 0, attention: 0, months: 1, likely: 'risky', block: 'noWay' }] };
    await play('person', { personId: 410 });
    expect(screen.getByRole('link', { name: 'Gli Orlandi sono una grande famiglia' })).toBeTruthy();
    expect(screen.getByTestId('person-gestures').textContent).toMatch(/Può farlo chi lavora con questa persona.*compra almeno il 5% di un’azienda dove gli Orlandi hanno una parte anche loro/);
  });

  test('a feud that something would begin is said before it: with whom, whether it is sure, and what it would put an end to', () => {
    const one = { names: ['Capobianco'], isSure: true, tie: null, years: 15 };
    expect(feudText('dismissal', one)).toBe('Chi la guida è a capo di una grande famiglia. Se passa con il tuo sì, la tua famiglia e i Capobianco entrano in lite, fino a 15 anni.');
    expect(feudText('dismissal', { ...one, isSure: false })).toContain('potrebbero entrare in lite');
    expect(feudText('takeover', { ...one, isSure: false, names: ['Capobianco', 'Aldrovandi'] })).toBe('Ne hanno una parte i Capobianco e gli Aldrovandi. Se votano contro e la vendita passa lo stesso, le vostre famiglie entrano in lite, fino a 15 anni.');
    expect(feudText('against', { ...one, tie: 'alliance' })).toBe('A comprare sono i Capobianco, una grande famiglia. Se voti contro e la vendita passa lo stesso, le vostre famiglie entrano in lite, fino a 15 anni, e la vostra alleanza finisce.');
    expect(feudText('against', { ...one, tie: 'feud' })).toContain('ricomincia da capo');
  });

  test('that an alliance may be asked for, who has married, and that their families are allies, are said in a line', () => {
    expect(houseNewsText({ kind: 'mayAlly', about: null, data: { houseId: 1, house: 'Orlandi', withId: 2, with: 'Bruni', company: 'Alfa' } })).toBe('Sei socio degli Orlandi da abbastanza tempo in Alfa: ora puoi proporre un’alleanza.');
    const person = { id: 1, firstName: 'Vito', lastName: 'Bruni', sex: 'm' } as const, other = { id: 2, firstName: 'Celeste', lastName: 'Urso', sex: 'f' } as const;
    const day: GreatDayView = { newsId: 1, kind: 'childWedding', dateIso: '2061-05-25', person, other, relation: 'child', age: null, how: null, house: { familyId: 9, name: 'Urso' }, allianceYears: 15 };
    expect(greatDayText(day, 'f').title).toBe('Tuo figlio Vito ha sposato Celeste Urso.');
    expect(alliedText(day)).toBe('La tua famiglia e gli Urso ora sono alleati.');
    expect(alliedText({ ...day, house: undefined })).toBeNull();
    expect(greatDayText({ ...day, other: null }, 'f').title).toBe('Tuo figlio Vito si è sposato.');
  });

  test('a name is said to be worth one star, or so many', () => {
    const said = (stars: number) => houseNewsText({ kind: 'prestigeChanged', about: null, data: { stars, way: 'down' } });
    expect([said(1), said(2.5)]).toEqual(['Il nome della tua famiglia vale di meno: una stella di prestigio.', 'Il nome della tua famiglia vale di meno: 2,5 stelle di prestigio.']);
  });
});
