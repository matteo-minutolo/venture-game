// @vitest-environment jsdom
/** The page of the great families on its samples: who counts and why, how they stand with the player and since when, what may be asked of them, their trees; and a game in which there is only that of the player. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Id } from '../../src/engine/types';
import type { HousesView, HouseView } from '../../src/engine/viewTypes';
import { houseNewsText } from '../../src/i18n/houseNews';
import { App } from '../../src/ui/App';
import { useStore } from '../../src/ui/store';
import type { Params, Screen } from '../../src/ui/store';
import { FakeWorker, HEADER, RULES, character, giveSize, news, personView, settle } from './helpers';
import { FAMILY, TREE } from './samples/family';
import { HOUSE, HOUSE_AT_FEUD, HOUSE_FREE, HOUSE_MINE, HOUSES, HOUSES_ALONE, HOUSES_MANY } from './samples/houses';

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

describe('the great families', () => {
  test('are there at once, with who leads each, what they are worth, and how they stand with that of the player', async () => {
    await open();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(row(/Serpieri/).textContent).toMatch(/Dino.*66 anni.*mld.*6.*Alleati dal 2055/);
    expect(row(/Morandi/).textContent).toMatch(/Ivo.*In lite dal 2058/);
    expect(row(/Bruni/).textContent).toContain('La tua');
    // It opens on the first that is not theirs, and says why it counts.
    expect(row(/Serpieri/).getAttribute('aria-selected')).toBe('true');
    expect(page()).toMatch(/Contano perché hanno la parte più grande dei voti in 6 aziende, possiedono circa €.950.mln e il loro nome vale 4 stelle su 5/);
    expect(page()).toContain('dal 1998');
    // Also with less than half of the votes, and why.
    expect(page()).toMatch(/non serve più di metà dei voti: basta averne almeno il 20%, se nessun altro ne ha di più/);
  });

  test('say what there is between them, since when, why, what comes of it, and until when', async () => {
    await open();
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

  test('peace has a price, said before, and is asked for once more', async () => {
    const w = await open();
    await click(row(/Morandi/));
    await click(button(/^Offri la pace/));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toMatch(/€.300\.000/);
    await click(within(dialog).getByRole('button', { name: 'Conferma' }));
    expect(commands(w)).toEqual([{ c: 'offerPeace', familyId: 88, cost: 300_000_00 }]);
  });

  test.each([['feudFresh', /troppo fresca/], ['houseBitter', /ti stima troppo poco per fare la pace/], [null, /in cassa/i]] as const)('peace that cannot be made says why (%s)', async (block, says) => {
    PAGES[88] = { ...HOUSE_AT_FEUD, may: { alliance: 'houseTied', peace: { cost: block === null ? 9_000_000_00 : 300_000_00, block } } };
    await open();
    await click(row(/Morandi/));
    expect((button(/^Offri la pace/) as HTMLButtonElement).disabled).toBe(true);
    expect(page()).toMatch(says);
    PAGES[88] = HOUSE_AT_FEUD;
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
    PAGES[200] = { ...HOUSE_FREE, may: { alliance: 'nothingInCommon', peace: null } };
    await click(row(/Serpieri/));
    await click(row(/Aldrovandi/));
    expect(screen.queryByRole('button', { name: 'Proponi un’alleanza' })).toBeNull();
    expect(page()).toMatch(/un matrimonio.*anni da soci/i);
    PAGES[200] = HOUSE_FREE;
  });

  test('that of the player says what their name is worth, and nothing is asked of oneself', async () => {
    await open();
    await click(row(/Bruni/));
    expect(page()).toMatch(/La tua famiglia/);
    expect(page()).toMatch(/2,5 stelle su 5/);
    expect(screen.queryByRole('button', { name: /alleanza|pace/i })).toBeNull();
  });

  test('are walked with the arrows, and put in another order', async () => {
    list = HOUSES_MANY;
    await open();
    const press = async (key: string) => { await act(async () => fireEvent.keyDown(document.activeElement!, { key })); await settle(); return document.activeElement!.textContent; };
    row(/Serpieri/).focus();
    expect(await press('ArrowDown')).toContain('Morandi');
    expect(row(/Morandi/).getAttribute('aria-selected')).toBe('true');
    expect(await press('ArrowUp')).toContain('Serpieri');
    expect(await press('End')).toContain('Vendramin');
    expect(await press('ArrowDown')).toContain('Serpieri');
    expect(await press('Home')).toContain('Serpieri');
    expect(sorts.at(-1)).toBe('prestige');
    await click(button(/Aziende/));
    expect(sorts.at(-1)).toBe('companies');
    expect(button(/Aziende/).getAttribute('aria-pressed')).toBe('true');
    // Whoever was looked at is looked at still.
    expect(row(/Serpieri/).getAttribute('aria-selected')).toBe('true');
  });

  test('the tree of any of them opens in the place of the list, is walked with the arrows, and leads back', async () => {
    await open();
    await click(button('Vedi il loro albero'));
    expect(screen.getByTestId('family-tree')).toBeTruthy();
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
    FakeWorker.answers.person = { ...personView({ id: 410, name: 'Dino Serpieri' }), house: { familyId: 77, name: 'Serpieri', prestige: 4 } };
    await play('person', { personId: 410 });
    await click(screen.getByRole('link', { name: /grande famiglia/i }));
    expect(row(/Serpieri/).getAttribute('aria-selected')).toBe('true');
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

  test('a name is said to be worth one star, or so many', () => {
    const said = (stars: number) => houseNewsText({ kind: 'prestigeChanged', about: null, data: { stars, way: 'down' } });
    expect([said(1), said(2.5)]).toEqual(['Il nome della tua famiglia vale di meno: una stella di prestigio.', 'Il nome della tua famiglia vale di meno: 2,5 stelle di prestigio.']);
  });
});
