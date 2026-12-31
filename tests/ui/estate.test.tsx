// @vitest-environment jsdom
/** The pages of what one leaves, on their samples: the will by keyboard alone, what is given, the day somebody dies, the book of the family. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Command, ErrorCode, Id } from '../../src/engine/types';
import type { EstateView, HeirDayView, PassingView, PortfolioRow, StoryView } from '../../src/engine/viewTypes';
import { Estate } from '../../src/ui/components/estate/Estate';
import { Passage } from '../../src/ui/components/estate/Passage';
import { Story } from '../../src/ui/components/estate/Story';
import { storyFile } from '../../src/ui/components/estate/storyFile';
import { equally, shareOut, toggled, withPart, willOf, draftOf } from '../../src/ui/components/estate/willDraft';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { useStore } from '../../src/ui/store';
import type { SimClient } from '../../src/worker/client';
import { App } from '../../src/ui/App';
import { CAREER } from './samples/career';
import { character, FakeWorker, giveSize, HEADER, RULES, settle } from './helpers';
import { ALFA, ANNA, GROUP, NEED, divided, ESTATE, ESTATE_LARGE, ESTATE_NO_WILL, ESTATE_REFUSED, GIFT, GIFT_REFUSED, HEIR_DAY, HEIR_DAY_FEW, HEIR_DAY_MINOR, HEIR_DAY_SHORT, PACT_OFFERS, PASSING, PASSING_ALONE, RETIREMENT, STORY, STORY_ENDED, STORY_LONG } from './samples/estate';
import { BRUNO, FAMILY, LEO, NINA, TREE } from './samples/family';

const initial = useStore.getState();
let given: Command[] = [], view: EstateView = ESTATE_LARGE, gift = GIFT, refusal: ErrorCode | null = null, day: HeirDayView = HEIR_DAY;
const rowOf = ({ company, part }: EstateView['rules'][number]) => ({ companyId: company.id, name: company.name, stake: part, shares: Math.round(part * 10_000) }) as PortfolioRow;
const answers: Record<string, (...args: never[]) => unknown> = {
  estate: (...args: [Parameters<typeof divided>[1]?]) => (args.length === 0 ? view : { ...divided(view, args[0]!, view.relatives.slice(0, 3).map(({ person }) => person.id)), block: view.block }),
  gift: () => gift, pact: () => PACT_OFFERS, portfolio: () => view.rules.map(rowOf), faces: () => [], estateNow: () => view, retirement: () => ({ ...RETIREMENT, day }), heirDay: (id: Id) => (id === NINA.id ? HEIR_DAY_MINOR : day),
};
const client = {
  query: async (name: string, ...args: never[]) => answers[name]?.(...args) ?? null,
  command: async (command: Command) => { given.push(command); return refusal === null ? { ok: true } : { ok: false, error: refusal }; },
  onTick: () => () => {}, setSpeed() {},
} as unknown as SimClient;

beforeEach(() => {
  [given, view, gift, refusal, day] = [[], ESTATE_LARGE, GIFT, null, HEIR_DAY];
  useStore.setState({ client, header: { ...HEADER, day: 100, cash: 1_000_000_00 }, hasPlayer: true });
});
afterEach(() => { cleanup(); useStore.setState(initial, true); });

let atHome = false;
const press = async (...keys: string[]) => {
  for (const key of keys) { await act(async () => { fireEvent.keyDown(document.activeElement!, { key }); }); await settle(); }
};
/** What a browser does with Space on a button. */
const space = async () => { await act(async () => (document.activeElement as HTMLElement).click()); await settle(); };
const click = async (el: HTMLElement) => { await act(async () => fireEvent.click(el)); await settle(); };
/** By its words, where looking for it by its role among hundreds of boxes would take seconds. */
const sign = () => screen.getByText<HTMLButtonElement>('Firma il testamento');
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const open = async (tab?: string) => { render(<Estate meId={ANNA.id} onHome={() => { atHome = true; }} />); await settle(); await settle(); if (tab !== undefined) await click(screen.getByText(tab)); };
const cell = (at: string) => document.querySelector<HTMLElement>(`[data-cell="${at}"]`)!;
const lastWill = () => given.flatMap((one) => (one.c === 'writeWill' ? [one.will] : [])).at(-1)!;

test('the page of the will and that of gifts say the rule of the tax in one sentence, with the numbers of the game', async () => {
  await open();
  expect(screen.getByText('Ogni erede non paga niente fino a 1 milione di euro. Su quello che riceve in più paga il 5%.')).toBeTruthy();
  view = { ...ESTATE_LARGE, taxRule: { exempt: 2_500_000_00, rate: 0.08 } };
  cleanup();
  await open('Donazioni');
  expect(screen.getByText(/^Fino a € 2,5 mln a testa non paghi tasse\. Su quello che doni in più paghi l’8%, e anche la tassa conta come donata\.$/)).toBeTruthy();
  expect(screen.getByText(/^Per 10 anni quello che doni a una persona si somma/)).toBeTruthy();
});

describe('in a game of before', () => {
  test('without anybody to go on as, the page of the will says so and finds them there', async () => {
    view = { ...ESTATE, relatives: [], heirs: [], will: null, arrivals: { most: 3, ages: [25, 45], wouldEnd: true } };
    await open();
    expect(screen.getByRole('status').textContent).toBe('Oggi, dopo di te, non continuerebbe nessuno: la partita finirebbe.');
    await act(async () => fireEvent.change(screen.getByLabelText('Nome 1'), { target: { value: 'Ada' } }));
    await click(button('Ritrovali'));
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
    expect(given).toEqual([{ c: 'recogniseHeirs', names: [{ firstName: 'Ada', sex: 'f' }] }]);
  });
  test('and says nothing of it to who has somebody', async () => {
    view = { ...ESTATE, arrivals: { most: 3, ages: [25, 45], wouldEnd: false } };
    await open();
    expect(screen.queryByTestId('arrivals')).toBeNull();
  });
});

test('the will says before it is signed who has what it does not say', async () => {
  view = { ...ESTATE, omitted: LEO };
  await open();
  expect(screen.getByTestId('will-omitted').textContent).toMatch(/^Quello che non hai deciso va a Leo Bruni/);
});

describe('the parts of a will', () => {
  const [a, b, c] = [1, 2, 3] as Id[] as [Id, Id, Id];
  test('always come to the whole, and whoever is chosen has as much as the others', () => {
    expect([...equally([a, b, c]).values()]).toEqual([334, 333, 333]);
    expect([...shareOut(1000, [[a, 1], [b, 2]]).values()].reduce((x, y) => x + y)).toBe(1000);
    expect([...toggled(equally([a, b, c]), b)]).toEqual([[a, 500], [c, 500]]);
    expect([...toggled(new Map([[a, 1000]]), a)]).toEqual([[a, 1000]]);
  });
  test('leave to the others what is not of one, in the same proportion', () => {
    expect([...withPart(new Map([[a, 200], [b, 200], [c, 600]]), c, 400, null)]).toEqual([[c, 400], [a, 300], [b, 300]]);
    expect([...withPart(new Map([[a, 1000]]), a, 600, b)]).toEqual([[a, 600], [b, 400]]);
    for (let part = 0; part <= 1000; part += 37) expect([...withPart(equally([a, b, c]), a, part, null).values()].reduce((x, y) => x + y)).toBe(1000);
  });
  test('are written as they were read', () => {
    const { heirId, shares, cash, rest } = ESTATE.will!;
    expect(willOf(draftOf(ESTATE.will))).toEqual({ heirId, shares, cash, rest });
    expect(willOf(draftOf(null))).toBeNull();
  });
});

describe('the will', () => {
  test('the will is written by keyboard alone', async () => {
    await open();
    expect(document.querySelectorAll('thead th')).toHaveLength(8);
    expect(document.querySelectorAll('tbody tr')).toHaveLength(22);
    // One stop for the keyboard in the whole table, and the arrows from there.
    expect([...document.querySelectorAll('[data-cell]')].filter((el) => (el as HTMLElement).tabIndex === 0)).toHaveLength(1);
    cell('0-0').focus();
    await press('ArrowRight', '6');
    fireEvent.change(document.activeElement!, { target: { value: '60' } });
    await press('Enter');
    expect(document.activeElement).toBe(cell('1-1'));
    expect(cell('0-1').textContent).toBe('60%');
    expect(cell('0-0').closest('tr')!.textContent).toContain('Leo Bruni');
    await press('End');
    await space();
    expect(cell('1-5').getAttribute('aria-pressed')).toBe('true');
    await press('PageDown', 'Home', 'ArrowDown');
    expect(document.activeElement).toBe(cell('21-0'));
    await space();
    sign().focus();
    await space();
    const will = lastWill();
    expect(will.shares[GROUP.id]!.find(([id]) => id === LEO.id)).toEqual([LEO.id, 600]);
    for (const parts of [...Object.values(will.shares), will.rest]) expect(parts.reduce((sum, [, n]) => sum + n, 0)).toBe(1000);
  }, 20_000);

  test('says what would be blocked, and mends it with one press', async () => {
    view = ESTATE_NO_WILL;
    await open();
    expect(screen.getByTestId('will-alerts').textContent).toContain(`${GROUP.name} resterebbe divisa, e nessuno deciderebbe`);
    expect(sign().disabled).toBe(true);
    await click(button(/^Lascia più di metà/));
    expect(screen.getByTestId('will-alerts').textContent).not.toContain('resterebbe divisa');
    await click(button('Annulla le modifiche'));
    expect(screen.getByTestId('will-alerts').textContent).toContain('resterebbe divisa');
    expect(given).toEqual([]);
  });

  test('gives everything to one, to all alike, or to whom the rule says', async () => {
    view = ESTATE_NO_WILL;
    await open();
    await act(async () => fireEvent.change(screen.getByLabelText('Tutto a…'), { target: { value: String(NINA.id) } }));
    await settle();
    // Who has nothing holds it against her all the same.
    expect(screen.getByTestId('will-alerts').textContent).toMatch(/Così Bruno.* se la prenderebbero molto male/);
    await click(sign());
    expect(lastWill()).toEqual({ heirId: NINA.id, shares: {}, cash: [], rest: [[NINA.id, 1000]] });
    await click(button('Parti uguali'));
    await click(sign());
    expect(lastWill().rest.length).toBeGreaterThan(1);
  });

  test('is torn only after having been asked, and a refusal stays beside the name', async () => {
    view = ESTATE;
    await open();
    await click(screen.getByText('Strappa il testamento'));
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
    expect(given).toEqual([{ c: 'writeWill', will: null }]);
    refusal = 'willParts';
    await click(cell('0-0'));
    await click(sign());
    expect(screen.getAllByRole('status').some((el) => el.classList.contains('loss'))).toBe(true);
  });

  test('warns of a tax that whoever goes on could not pay, and says what can be done', async () => {
    view = divided({ ...ESTATE_LARGE, needs: [{ personId: LEO.id, ...NEED }, { personId: NINA.id, ...NEED }] }, { heirId: LEO.id, shares: {}, cash: [], rest: [] });
    await open();
    const warning = screen.getByTestId('will-need');
    expect(warning.textContent).toMatch(/Se succedesse oggi, per la tassa a Leo servirebbero circa €.4,1.mln: in cassa ne avrebbe €.1,3.mln\. Dal 2062/);
    // On a small window they would push the table away: past three the others are asked for.
    expect(within(screen.getByTestId('will-alerts')).queryByText(/Anche a Nina/)).toBeNull();
    await click(button(/^Altri \d avvisi$/));
    expect(screen.getByTestId('will-alerts').textContent).toContain('Anche a Nina mancherebbero i soldi');
    await click(within(warning).getByRole('button', { name: 'Che cosa si può fare' }));
    expect(within(warning).getAllByRole('listitem').map((el) => el.textContent!.split(/[ :,]/)[0])).toEqual(['Nel', 'Farsi', 'Vendere', 'Usare']);
  });

  test('says nothing of a tax that what the shares pay is enough for', async () => {
    view = divided({ ...ESTATE_LARGE, needs: [{ personId: LEO.id, ...NEED, earnedY: NEED.part }] }, { heirId: LEO.id, shares: {}, cash: [], rest: [] });
    await open();
    expect(screen.queryByTestId('will-need')).toBeNull();
  });

  test('names who would command by leading it alone, and mends it as well', async () => {
    view = { ...ESTATE_NO_WILL, rules: ESTATE_NO_WILL.rules.map((rule) => ({ ...rule, after: { id: 930, name: 'Elio Neri', kind: 'person' } })) };
    await open();
    expect(cell('0-0').closest('tr')!.textContent).toContain('Elio Neri');
    expect(screen.getByTestId('will-alerts').textContent).toContain('comanderebbe Elio Neri, ma nessuno avrebbe più di metà');
    expect(button(/^Lascia più di metà/)).toBeTruthy();
  });

  test('counts all there is, with what is owed beside it, and gives hundredths that come to a hundred', async () => {
    view = { ...ESTATE_NO_WILL, heirs: ESTATE_NO_WILL.heirs.map((one) => ({ ...one, value: one.value - 1_000_000_00, debt: 1_000_000_00 })), total: 9_000_000_00 };
    await open();
    expect(screen.getByText(/lasci/).textContent).toMatch(/lasci €.12,0.mln, con €.3,0.mln ancora da pagare\. La tassa è di €.900.mila/);
    const row = [...cell('0-0').closest('tr')!.querySelectorAll('[data-cell]')].map((el) => Number(/\d+/.exec(el.textContent!)?.[0] ?? 0));
    expect(row.reduce((a, b) => a + b)).toBe(100);
    expect(document.querySelector('tfoot')!.textContent).toMatch(/^Ricevedi cui tassadi cui debiti€.4,0.mln€.300.mila€.1,0.mln/);
  });

  test('says that the story would end, and leads home', async () => {
    view = { ...ESTATE_NO_WILL, relatives: [], heirs: [], isLast: true };
    await open();
    expect(screen.getByTestId('line-ends').textContent).toContain('dopo di te non continuerebbe nessuno');
    await click(button('Vai a Casa'));
    expect(atHome).toBe(true);
  });

  test('of who may not write one cannot be signed', async () => {
    view = ESTATE_REFUSED;
    await open();
    await click(cell('0-0'));
    expect(sign().disabled).toBe(true);
  });
});

describe('gifts, pacts and retiring', () => {
  test('a gift says its tax and what does not come back before it is made', async () => {
    view = ESTATE;
    await open('Donazioni');
    expect(screen.getByTestId('gift-form').textContent).toContain('È per sempre');
    await click(screen.getByRole('radio', { name: new RegExp(NINA.firstName) }));
    await act(async () => fireEvent.change(screen.getByLabelText('Quanto'), { target: { value: '200000' } }));
    await settle();
    await click(button('Dona'));
    expect(screen.getByRole('dialog').textContent).toContain('Non si torna indietro.');
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
    expect(given).toEqual([{ c: 'give', to: NINA.id, companyId: null, amount: 200_000_00, tax: GIFT.tax }]);
  });
  test('one that cannot be made says why', async () => {
    [view, gift] = [ESTATE, GIFT_REFUSED];
    await open('Donazioni');
    await act(async () => fireEvent.change(screen.getByLabelText('Quanto'), { target: { value: '10000' } }));
    await settle();
    expect((button('Dona') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('gift-form').querySelector('[role=alert]')).not.toBeNull();
  });
  test('a pact is made only with who would vote so', async () => {
    view = ESTATE_NO_WILL;
    await open('Patti');
    await act(async () => fireEvent.change(screen.getByLabelText('In quale azienda'), { target: { value: String(ALFA.id) } }));
    await settle();
    expect((screen.getByRole('checkbox', { name: new RegExp(BRUNO.firstName) }) as HTMLInputElement).disabled).toBe(true);
    await click(button('Proponi il patto'));
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
    expect(given).toEqual([{ c: 'offerPact', companyId: ALFA.id, memberIds: [PACT_OFFERS[0]!.person.id] }]);
  });
  test('retiring asks once more, and nobody under age is offered', async () => {
    [view, day] = [ESTATE_NO_WILL, HEIR_DAY_FEW];
    await open('Ritirarsi');
    const minors = view.relatives.filter(({ age }) => age < 18);
    for (const { person } of minors) expect(screen.queryByRole('radio', { name: new RegExp(person.firstName) })).toBeNull();
    await click(screen.getByRole('radio', { name: new RegExp(LEO.firstName) }));
    // Before anything is done: what he would have, who would command, and the way to change it.
    expect(screen.getByTestId('retire-finds').textContent).toMatch(/Che cosa trova Leo.*Chi comanda dopo.*comanda Elio Neri/);
    await click(button(`Ritirati, e continua come ${LEO.firstName}`));
    expect(given).toEqual([]);
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
    expect(given).toEqual([{ c: 'retire', heirId: LEO.id, tax: RETIREMENT.tax }]);
    expect(useStore.getState().justRetired).toEqual(HEIR_DAY_FEW);
  });
  test('where the other would not command, the will is one press away', async () => {
    [view, day] = [ESTATE_NO_WILL, HEIR_DAY_FEW];
    await open('Ritirarsi');
    await click(button('Vai al testamento'));
    expect(screen.getByTestId('will-table')).toBeTruthy();
  });
  test('and of a woman it is said as of a woman', async () => {
    for (const [sex, word] of [['f', 'lasciarle'], ['m', 'lasciargli']] as const) {
      const person = { ...LEO, sex };
      view = { ...ESTATE_NO_WILL, relatives: ESTATE_NO_WILL.relatives.map((one) => (one.person.id === LEO.id ? { ...one, person } : one)) };
      day = { ...HEIR_DAY_FEW, person, isLeftOut: true, held: [], others: [], value: 0, tax: 0, need: null };
      await open('Ritirarsi');
      expect(screen.getByTestId('retire-finds').textContent).toContain(`puoi ${word} tutto`);
      await click(button(`Ritirati, e continua come ${LEO.firstName}`));
      expect(screen.getByRole('dialog').textContent).toContain(`puoi ${word} tutto`);
      cleanup();
    }
  });
  test('who would have nothing of it is said to, before and in what is asked once more, with the way to change it (R267)', async () => {
    [view, day] = [ESTATE_NO_WILL, { ...HEIR_DAY_FEW, isLeftOut: true, held: [], others: [], value: 0, tax: 0, need: null }];
    await open('Ritirarsi');
    expect(screen.getByTestId('retire-finds').textContent).toMatch(/A Leo non arriva niente di tuo: per legge non è fra i tuoi eredi.*Vai al testamento/);
    expect(screen.getByTestId('retire').textContent).toMatch(/Nessuno è tuo erede.*resta a te/);
    expect(screen.getByTestId('retire').textContent).not.toMatch(/tutto si divide/);
    await click(button(`Ritirati, e continua come ${LEO.firstName}`));
    expect(screen.getByRole('dialog').textContent).toContain('A Leo non arriva niente di tuo');
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Annulla' }));
    await click(button('Vai al testamento'));
    expect(screen.getByTestId('will-table')).toBeTruthy();
  });
});

describe('the day somebody who is played dies', () => {
  const chosen: Id[] = [];
  const show = async (passing: PassingView, why: string | null = null) => {
    chosen.length = 0;
    const { dead: person, leaves, choices, bornIso, dayIso, age, years, life } = passing, gone = { bornIso, dayIso, age, years, life };
    render(<Passage gone={{ person, ...gone }} leaves={leaves.map((one) => one.firstName)} choices={choices} onGoOn={async (id) => { chosen.push(id); return why; }} />);
    await settle();
  };
  test('first tells of who has gone, and then who goes on; by keyboard', async () => {
    await show(PASSING);
    // No button has the keyboard: a key pressed for something else skips nothing.
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Anna Bruni' }));
    expect(screen.getByTestId('passage').textContent).toContain('1991 – 2060');
    button('Continua').focus();
    await space();
    expect(document.activeElement!.textContent).toBe('Leo Bruni');
    expect(screen.getByText('Continui tu')).toBeTruthy();
    await click(screen.getByRole('radio', { name: 'Nina' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Nina Bruni');
    await click(button('Torna ad Anna'));
    await click(button('Continua'));
    await click(button('Continua come Leo'));
    expect(chosen).toEqual([LEO.id]);
  });
  test('speaks of no game over, and says so if the game does not go on', async () => {
    await show(PASSING, 'Non si può.');
    await click(button('Continua'));
    expect(screen.getByTestId('passage').textContent).not.toMatch(/partita finita|hai perso|game over/i);
    await click(button('Continua come Leo'));
    expect(screen.getByRole('alert').textContent).toBe('Non si può.');
    expect((button('Continua come Leo') as HTMLButtonElement).disabled).toBe(false);
  });
  test('alliances and feuds of the family are said to go on, by name', async () => {
    const tie = { why: 'wedding', sinceIso: '2055-05-12', untilIso: '2070-05-12', isMine: false } as const;
    day = { ...HEIR_DAY, ties: [{ ...tie, familyId: 1, name: 'Urso', kind: 'alliance' }, { ...tie, familyId: 2, name: 'Nanni', kind: 'alliance' }, { ...tie, familyId: 3, name: 'Capobianco', kind: 'feud', why: 'dismissal' }] };
    await show(PASSING);
    await click(button('Continua'));
    const waits = document.querySelector('.block-waits')!.textContent;
    expect(waits).toContain('La tua famiglia resta alleata con gli Urso e i Nanni.');
    expect(waits).toContain('La tua famiglia resta in lite con i Capobianco.');
  });

  test('who was known by everybody: how many go on, that they fall and what keeps them, and that the contracts are over; of who has retired they go on; nothing where there was nothing', async () => {
    const [waits, ended] = ['.block-waits', '.block-ended'].map((at) => () => document.querySelector(at)!.textContent!.replaceAll('\u00a0', ' ')) as [() => string, () => string];
    const see = async (known: HeirDayView['known'], of = HEIR_DAY) => { cleanup(); day = { ...of, ...(known !== undefined && { known }) }; await show(PASSING); await click(button('Continua')); };
    await see({ had: 112_000, followers: 36_960, faceOf: [ALFA] });
    expect(waits()).toContain('Ti segue circa un terzo di chi seguiva lei: 37 mila persone. Calano piano: se vuoi tenerle, scegli una presenza in «Vita pubblica».');
    expect(ended()).toContain('Il contratto di pubblicità con Alfa finisce.');
    await see({ had: 112_000, followers: 0, faceOf: [ALFA, GROUP] }, HEIR_DAY_MINOR);
    expect(waits()).toContain('Chi seguiva lei per ora non segue te: hai meno di 18 anni.');
    expect(ended()).toContain('I contratti di pubblicità con Alfa e Bruni Partecipazioni finiscono.');
    await see(undefined);
    expect(waits() + ended()).not.toMatch(/segu|pubblicità/);
    cleanup();
    render(<Passage gone={HEIR_DAY.gone} leaves={[]} choices={[HEIR_DAY]} known={{ ...HEIR_DAY, known: { had: 9_000, followers: 2_970, faceOf: [ALFA] } }} onGoOn={async () => null} />);
    await click(button('Continua'));
    expect(ended()).toContain('Il contratto di pubblicità con Alfa resta suo.');
    // A third, as it is said.
    expect(rawFittizioIt.params.publicLife.heir).toBeCloseTo(1 / 3, 2);
  });

  test('says what is theirs, by the figure of every other page, and what is owed beside it and not taken from it', async () => {
    day = HEIR_DAY_SHORT;
    await show(PASSING);
    await click(button('Continua'));
    const page = screen.getByTestId('passage-yours').textContent!;
    expect(screen.getByTestId('heir-worth').textContent).toMatch(/stima.*29.*34.*di patrimonio, e €.4,1.mln da pagare/);
    expect(page).not.toMatch(/tolte le tasse/i);
    expect(page).toMatch(/Tassa per Anna€.4,1.mlnLa prossima rata, 1º giugno 2061€.820.mila.*dal 2062 i soldi non bastano/);
    expect(page).toContain('In cassa');
    expect(page).toContain('comandi tu');
    expect(page).toContain('la guida Nina Bruni');
    expect(page).toContain('La casa di famiglia costa circa');
    expect(page).toMatch(/Nina riceve €.6,0.mln, con €.450.mila di tassa/);
    expect(screen.getByRole('heading', { name: 'Che cosa si può fare' })).toBeTruthy();
    // Whoever owes nothing is not troubled with it; and nobody of seventeen sits on a board.
    await click(screen.getByRole('radio', { name: 'Nina' }));
    expect(screen.queryByTestId('tax-need')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Che cosa si può fare' })).toBeNull();
    expect(screen.getByTestId('passage-yours').textContent).toContain('In consiglio, al posto tuo, siede qualcun altro');
    expect(screen.getByTestId('passage-yours').textContent).not.toContain('passa a te');
  });
  test('says by name who commands, what a pact would do, and of two taxes which is of today', async () => {
    day = HEIR_DAY_FEW;
    await show(PASSING);
    await click(button('Continua'));
    const page = screen.getByTestId('passage-yours').textContent!;
    expect(page).toContain('comanda Elio Neri');
    expect(page).toMatch(/Tassa per Anna, di oggi€.4,1.mlnResta per Ugo, da prima€.900.mila/);
    expect(page).toContain('Fare un patto: con Nina e Bruno avresti più di metà di Bruni Partecipazioni.');
    expect(page).not.toMatch(/perdere il comando|per comandare basta/);
  });
  test('says what part is theirs, that the first month is not covered, and why the figures of the tax are others', async () => {
    day = { ...HEIR_DAY, need: null, tax: 0, cash: 0, firstMonth: { comesIn: 2_500_00, goesOut: 4_000_00 } };
    await show({ ...PASSING, leaves: [BRUNO, LEO, NINA] });
    // Also who has had nothing is left.
    expect(screen.getByTestId('passage').textContent).toContain('Lascia Bruno, Leo e Nina.');
    await click(button('Continua'));
    const page = screen.getByTestId('passage-yours').textContent!;
    expect(page).toContain('Alfa 60%comandi tu');
    expect(page).toMatch(/Il primo mese entrano €.2\.500 ed escono €.4\.000: servono subito altri soldi/);
    expect(page).toMatch(/la tua parte conta €.6,0.mln/);
    expect(page).toContain('Non c’è nessuna tassa di successione da pagare');
    expect(page).not.toContain('già pagata');
  });
  test('with one only there is nothing to choose', async () => {
    await show(PASSING_ALONE);
    await click(button('Continua'));
    expect(screen.queryByRole('radio')).toBeNull();
  });
});

describe('the book of the family', () => {
  const show = async (story: StoryView) => { render(<Story story={story} onKeep={() => {}} />); await settle(); };
  test('is turned with the arrows, a generation at a time', async () => {
    await show(STORY);
    expect(screen.getByRole('article').textContent).toContain('La storia della famiglia');
    await press('ArrowRight');
    expect(within(screen.getByRole('article')).getByRole('heading', { level: 2 }).textContent).toBe('Anna Bruni');
    await press('ArrowRight', 'ArrowRight', 'ArrowRight');
    expect(screen.getByRole('article').textContent).toContain('la storia continua');
    await press('Home');
    expect((button('Pagina precedente') as HTMLButtonElement).disabled).toBe(true);
  });
  test('tells what was lived with others, with whom, in the order of the days, and no more than three', async () => {
    await show(STORY);
    await press('ArrowRight');
    const list = within(screen.getByRole('article')).getByRole('list', { name: 'Momenti insieme' });
    expect(within(list).getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual(['2039Un disegno sul muro del corridoio Nina', '2040Il primo giorno di scuola Leo', '2058Il primo lavoro Leo']);
    await press('ArrowRight');
    expect(within(screen.getByRole('article')).queryByRole('list', { name: 'Momenti insieme' })).toBeNull();
  });
  test('ends with who came after whom', async () => {
    await show(STORY_ENDED);
    await press('End');
    expect(screen.getByRole('article').textContent).toContain('Qui finisce la storia dei Bruni.');
  });
  test('is kept in a page that needs nothing from outside, whatever the names', () => {
    const [first] = STORY_LONG.chapters, page = storyFile({ ...STORY_LONG, chapters: [{ ...first!, person: { ...first!.person, lastName: '<b>Bruni' } }, ...STORY_LONG.chapters.slice(1)] }, new Map());
    expect(page).not.toMatch(/<script|src=|href=|https?:/);
    expect(page).toContain('&lt;b&gt;Bruni');
    expect(page.match(/<h2>/g)).toHaveLength(STORY_LONG.chapters.length + 1);
  });
});

describe('in the game', () => {
  const ANNA_BORN = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
  async function play(answers: Record<string, unknown>, header: Partial<typeof HEADER>) {
    FakeWorker.made = [];
    FakeWorker.header = { ...HEADER, ...header };
    FakeWorker.answers = {
      companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rankings: { rows: [], me: null, total: 0 }, rules: RULES, character: { ...character(), choose: null }, portfolio: [], faces: [], person: null, family: FAMILY, tree: TREE,
      overview: { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] }, deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] }, ...answers,
    };
    vi.stubGlobal('Worker', FakeWorker);
    giveSize(700);
    useStore.setState(initial, true);
    render(<App />);
    await act(() => useStore.getState().startGame('Prova', 7, ANNA_BORN));
    await settle();
    return FakeWorker.made.at(-1)!;
  }
  afterEach(() => { FakeWorker.header = HEADER; vi.unstubAllGlobals(); });
  const commands = (w: FakeWorker) => w.posted.flatMap((m) => (m.t === 'command' ? [m.cmd] : []));

  test('the day of a death there is nothing else on show, and the keys of time are asleep', async () => {
    const w = await play({ passing: PASSING, heirDay: HEIR_DAY }, { choosing: true });
    expect(screen.getByTestId('passage')).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
    const speeds = w.posted.filter(({ t }) => t === 'speed').length;
    fireEvent.keyDown(document.activeElement!, { key: '4' });
    fireEvent.keyDown(document.activeElement!, { key: ' ' });
    expect(w.posted.filter(({ t }) => t === 'speed')).toHaveLength(speeds);
    await click(button('Continua'));
    FakeWorker.header = HEADER;
    await click(button('Continua come Leo'));
    expect(commands(w)).toEqual([{ c: 'chooseHeir', personId: LEO.id }]);
  });

  test('the page of the family has the will and the story', async () => {
    await play({ estateNow: ESTATE, estate: ESTATE, story: STORY }, {});
    await act(async () => useStore.getState().go('family'));
    await settle();
    await click(button('Eredità'));
    expect(screen.getByTestId('will-table')).toBeTruthy();
    // What is owed for what others have left can be paid at once, if there is enough.
    expect(screen.getByTestId('tax-due').textContent).toContain('Ugo Bruni');
    await click(button('Storia'));
    expect(screen.getByTestId('story')).toBeTruthy();
  });

  test('with nobody left the story is there to be read and kept, and nothing says that one has lost', async () => {
    await play({ story: STORY_ENDED }, { gameOver: true, ended: true });
    // First the page of who has gone, as for anybody.
    expect(screen.getByTestId('passage').textContent).toMatch(/È mort[oa] il .*finisce la famiglia Bruni\./);
    await click(button('Apri il loro libro'));
    const page = screen.getByTestId('dynasty-end');
    expect(page.textContent).toContain('Qui finisce la storia dei Bruni.');
    expect(page.textContent).not.toMatch(/crisi|hai perso|finita/i);
    await click(button('Leggila dall’inizio'));
    expect(screen.getByRole('article').textContent).toContain('La storia della famiglia');
    expect(button('Conserva il libro')).toBeTruthy();
  });

  test('and who goes on with nothing of it is told on that day', async () => {
    await play({}, {});
    act(() => useStore.setState({ justRetired: { ...HEIR_DAY_FEW, isLeftOut: true } }));
    await settle();
    await click(button('Continua'));
    expect(screen.getByTestId('passage-yours').textContent).toMatch(/Quello che aveva Anna non viene a te: non eri tra i suoi eredi/);
  });
  test('whoever retires is taken leave of as well, and nothing is asked again', async () => {
    const w = await play({}, {});
    act(() => useStore.setState({ justRetired: HEIR_DAY_FEW }));
    await settle();
    expect(screen.getByTestId('passage').textContent).toMatch(/Si è ritirata il 1º giugno 2060.*Tutti i giorni fin qui.*Resta in famiglia/);
    await click(button('Continua'));
    expect(screen.getByTestId('passage-yours').textContent).toContain('comanda Elio Neri');
    await click(button('Continua come Leo'));
    expect(screen.queryByTestId('passage')).toBeNull();
    expect(commands(w)).toEqual([]);
  });

  test('the tax still to pay is at the top of every page, beside the wealth, and in Panoramica by name and date', async () => {
    const taxDue = HEIR_DAY_SHORT.need!.dues;
    await play({ character: { ...character({ taxDue, cashLasts: { months: 11, tax: { part: 820_000_00, dayIso: '2061-06-01' } } }), choose: null } }, {});
    expect(screen.getByTestId('owed').textContent).toMatch(/€.4,1.mln/);
    expect(document.querySelector('main')!.textContent).toMatch(/La cassa basta fino al 1 giu 2061: quel giorno la rata della tassa è di €.820.mila/);
    expect(document.querySelector('main')!.textContent).toMatch(/Da pagare.*per Anna, prossima rata il 1 giu 2061/);
  });

  test('of somebody under age it is said at once that they may not found, nor look for a post, with none of the steps', async () => {
    const child = { ...character({ age: 9 }), choose: null };
    await play({ character: child, career: { ...CAREER, abilities: [] } }, {});
    act(() => useStore.getState().go('found'));
    await settle();
    expect(screen.getByTestId('too-young').textContent).toContain('Prima dei 18 anni');
    expect(screen.queryByRole('textbox')).toBeNull();
    act(() => useStore.getState().go('career'));
    await settle();
    expect(screen.getByTestId('career-too-young').textContent).toContain('Prima dei 18 anni');
    expect(screen.queryByTestId('job-search')).toBeNull();
    expect(screen.queryByText('Capacità')).toBeNull();
  });

  test('without money it ends as it always has', async () => {
    await play({ story: STORY }, { gameOver: true });
    expect(screen.getByTestId('game-over')).toBeTruthy();
  });
});
