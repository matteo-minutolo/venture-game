// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Command, CommandResult } from '../../src/engine/types';
import type { CompanyView, MotionView, SoughtQuery, SoughtView, WhatWouldDo } from '../../src/engine/viewTypes';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { FoundCompany } from '../../src/ui/screens/FoundCompany';
import { answerWords, whatHelps } from '../../src/ui/components/search/words';
import { MotionCard } from '../../src/ui/components/MotionCard';
import { useStore } from '../../src/ui/store';
import { listenToShortcuts } from '../../src/ui/shortcuts';
import { HEADER, answerAll, companyView, fakeClient, giveSize, governance, motion, position, RULES, seat, settle } from './helpers';
import { CANDIDATES, CAREER } from './samples/career';
import { COMPANY_FOUNDED } from './samples/founded';
import { FOUNDING, LEADERS, moneyMonths } from './samples/founding';
import { COMPANY_LED } from './samples/mandate';
import { KNOWN, MARKET, soughtIn } from './samples/search';

vi.setConfig({ testTimeout: 30_000 });
const initial = useStore.getState();
beforeEach(() => {
  giveSize(400);
  history.replaceState(null, '');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const [FRIEND, FREE, NOT_NOW] = KNOWN as [SoughtView, SoughtView, SoughtView];
const text = (element: Element) => element.textContent!.replaceAll('\u00a0', ' ');
const box = () => within(screen.getByTestId('people-search'));
const names = () => box().getAllByTestId('sought').map((row) => within(row).getAllByRole('link')[0]!.textContent);
const dialog = () => screen.getAllByRole('dialog').at(-1)!;
const clean = () => expect(text(document.body)).not.toMatch(/[{}]|undefined|NaN/);

/** Nobody but the player in it, who leads it. */
const LED: CompanyView = {
  ...COMPANY_LED, row: { ...COMPANY_LED.row!, myStake: 1 }, governance: governance({ board: null, ceo: null }), position: position({ shares: 100_000 }), openMotions: [],
};
const seats = [seat(300, 'Ugo Riva'), seat(1, 'Anna Bruni', { isMe: true, mine: true })];
const onBoard = { size: 3, seats, blocs: { size: 3, founders: 1, investors: 1, independent: 1, vacant: 0, majority: 'none' as const }, mine: 1 };
const free = { available: true, reason: null, threshold: 'simple' } as const;
const yes = { available: true, reason: null } as const;
const SEATED = companyView({ access: 'insider', governance: governance({ board: onBoard, successor: yes }), row: { ...companyView().row!, myStake: 0.55 }, position: position({ shares: 55_000 }) });

async function company(view: CompanyView, { answers = [] as CommandResult[], sought = soughtIn(), candidates = CANDIDATES } = {}) {
  const client = fakeClient(answers);
  const known: Record<string, unknown> = { company: view, rules: RULES, portfolio: [], candidates, news: { total: 0, rows: [] }, career: CAREER, character: { choose: null }, sought };
  render(<CompanyPage id={20} />);
  const reply = () => answerAll(client.asked, known);
  await reply();
  return { ...client, reply, known };
}
type Page = { reply(): Promise<void> };
const press = async ({ reply }: Page, name: string | RegExp, where: { getByRole: typeof screen.getByRole } = screen) => {
  fireEvent.click(where.getByRole('button', { name }));
  await reply();
};
/** Once whoever writes has stopped. */
const write = async ({ reply }: Page, name: string) => {
  fireEvent.change(box().getByLabelText('Cerca una persona o un’azienda'), { target: { value: name } });
  await act(() => new Promise((done) => setTimeout(done, 300)));
  await reply();
};
const wasAsked = (asked: { q: string; args: unknown[] }[]) => asked.filter(({ q }) => q === 'sought').map(({ args }) => args[0] as SoughtQuery);

describe('the words of the answers', () => {
  const say = (row: Partial<SoughtView>, companyId: number | null = null) => answerWords({ ...FREE, ...row }, companyId);
  test('of who comes: what they leave, and the company itself is not left by who works there', () => {
    expect(say({}).verdict).toBe('Verrebbe.');
    expect(say(FRIEND).verdict).toBe('Lascerebbe Sarvuna Tech e 2 posti in consiglio.');
    expect(say(FRIEND, 88).verdict).toBe('Verrebbe: lavora già qui, e il suo posto resterebbe vuoto.');
    expect(say({ answer: { comes: true, leaves: null, seats: 1 } }).verdict).toBe('Verrebbe, ma lascerebbe un posto in consiglio.');
    expect(say({ answer: { comes: true, leaves: null, seats: 0, isUnwanted: true } }).more).toBe('Avrebbe voluto un’altra vita: accetterebbe, ma se lo ricorderebbe.');
  });

  test('what helps is said if anybody on show needs it, by itself or with the other', () => {
    const no = (unless: WhatWouldDo) => ({ answer: { comes: false, why: 'tooGood', unless } as const });
    expect(whatHelps([FRIEND, no({})])).toEqual({ friend: false, fame: false });
    expect(whatHelps([FRIEND, no({ friend: true })])).toEqual({ friend: true, fame: false });
    expect(whatHelps([no({ fameStars: 4 })])).toEqual({ friend: false, fame: true });
    expect(whatHelps([no({ together: 4 })])).toEqual({ friend: true, fame: true });
  });

  test('of who does not: why, and what would change their mind', () => {
    expect(say(NOT_NOW)).toEqual({ verdict: 'Direbbe di no: sta meglio dov’è adesso.', more: 'Verrebbe se ci fosse amicizia fra voi, o se tu avessi 3,5 stelle di fama.', way: 'friend' });
    const no = (answer: Extract<SoughtView['answer'], { comes: false }>) => say({ answer });
    expect(no({ comes: false, why: 'tooGood', unless: { fameStars: 4 } }).more).toBe('Verrebbe se tu avessi 4 stelle di fama.');
    expect(no({ comes: false, why: 'tooGood', unless: {} }).more).toBe('Né l’amicizia né la fama basterebbero, per ora.');
    // The one and the other together, and what is between them now comes before both.
    expect(no({ comes: false, why: 'tooGood', unless: { together: 4.5 } })).toMatchObject({ more: 'Ci vorrebbero tutte e due le cose: amicizia fra voi, e 4,5 stelle di fama per te.', way: 'friend' });
    expect(no({ comes: false, why: 'dislikes', unless: {} })).toEqual({ verdict: 'Direbbe di no: non ha una buona opinione di te.', more: 'Prima dovreste fare pace.', way: 'peace' });
    expect(no({ comes: false, why: 'rival', unless: {} })).toEqual({ verdict: 'Direbbe di no: fra voi c’è una rivalità.', more: 'Prima dovreste fare pace.', way: 'peace' });
    expect(no({ comes: false, why: 'tooGood', unless: { fameStars: 4 } }).way).toBeUndefined();
    expect(no({ comes: false, why: 'wantsPart', unless: {} })).toEqual({ verdict: 'Direbbe di no: vuole una parte dell’azienda, e tu non hai abbastanza quote da dare.', more: '' });
    expect(no({ comes: false, why: 'tooOld', unless: {} }).more).toBe('');
    // Of a feud, which family it is, with the article its name asks for.
    for (const [name, of] of [['Benedetti', 'i Benedetti'], ['Orlandi', 'gli Orlandi']] as const) {
      expect(no({ comes: false, why: 'feud', unless: {}, house: { familyId: 77, name } })).toEqual({ verdict: `Direbbe di no: ${of}, la sua famiglia, sono in lite con la tua.`, more: 'Prima devono fare pace le vostre famiglie.', way: 'feud' });
    }
  });
});

describe('the window', () => {
  const open = async (options?: Parameters<typeof company>[1]) => {
    const page = await company(LED, options);
    await press(page, 'Cerca chi la guidi');
    return page;
  };

  test('begins with those the player knows who would come, and tells of each what there is to know', async () => {
    await open();
    expect(names()).toEqual(['Livia Serra', 'Aldo Pini']);
    const [first] = box().getAllByTestId('sought');
    for (const part of ['51 anni', 'Sarvuna Tech', '+62', '€ 9.000 al mese', '45% dell’azienda', 'Lascerebbe Sarvuna Tech e 2 posti in consiglio.']) expect(text(first!)).toContain(part);
    expect(box().getByRole('status').textContent).toBe('2 persone verrebbero');
    clean();
  });

  test('shows who says no once asked, with nothing to choose there', async () => {
    const page = await open();
    fireEvent.click(box().getByLabelText('Solo chi verrebbe'));
    await page.reply();
    expect(names()).toEqual(['Livia Serra', 'Aldo Pini', 'Rita Mori']);
    expect(box().getByRole('status').textContent).toBe('3 persone, 2 verrebbero');
    expect(box().queryByRole('button', { name: 'Scegli Rita Mori' })).toBeNull();
    expect(box().getByRole('button', { name: 'Scegli Aldo Pini' })).toBeTruthy();
  });

  test('whoever knows nobody who would come begins with all the others, and may go back', async () => {
    const page = await open({ sought: soughtIn([NOT_NOW]) });
    expect(box().getByRole('button', { name: 'Tutto il mercato' }).getAttribute('aria-pressed')).toBe('true');
    expect(names()[0]).toBe('Persona 1');
    await press(page, 'Persone che conosci', box());
    expect(text(screen.getByTestId('people-search'))).toContain('Fra le persone che conosci oggi nessuna verrebbe.');
  });

  test('a name, an order: asked once the writing stops, and from the top', async () => {
    const page = await open();
    fireEvent.change(box().getByLabelText('Cerca una persona o un’azienda'), { target: { value: 'ald' } });
    await settle();
    expect(wasAsked(page.asked)).toEqual([]);
    await write(page, 'aldo');
    expect(names()).toEqual(['Aldo Pini']);
    fireEvent.change(box().getByRole('combobox'), { target: { value: 'pay' } });
    await settle();
    expect(wasAsked(page.asked)).toMatchObject([{ among: 'known', name: 'aldo', sort: 'pay', onlyComing: true, offset: 0, post: { kind: 'ceo', companyId: 20 } }]);
    await page.reply();
    await write(page, 'nessuno');
    expect(text(screen.getByTestId('people-search'))).toContain('Nessuno con questo nome, o di un’azienda che si chiama così, verrebbe.');
  });

  test('of a long list only what is near the rows on show is asked for', async () => {
    const page = await open();
    await press(page, 'Tutto il mercato', box());
    const list = screen.getByTestId('people-search').querySelector('.table-scroll')!;
    act(() => list.scrollTo({ top: 74 * 150 }));
    await settle();
    expect(wasAsked(page.asked).at(-1)).toMatchObject({ offset: 100, limit: 100 });
    await page.reply();
    expect(names()).toContain('Persona 151');
  });

  test('is left with Escape, and the focus is back on what opened it; Tab and Escape are of nobody else', async () => {
    const page = await company(LED), heard = vi.fn((e: KeyboardEvent) => e.key);
    window.addEventListener('keydown', heard);
    const button = screen.getByRole('button', { name: 'Cerca chi la guidi' });
    button.focus();
    fireEvent.click(button);
    await page.reply();
    const field = box().getByLabelText('Cerca una persona o un’azienda');
    fireEvent.keyDown(field, { key: 'Tab' });
    fireEvent.keyDown(field, { key: 'Escape' });
    await settle();
    expect(screen.queryByTestId('people-search')).toBeNull();
    expect(heard).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button);
    window.removeEventListener('keydown', heard);
  });

  test('time is stopped, started and hurried from here too, and it is said; not while something is being confirmed, nor by who writes', async () => {
    const page = await open(), stop = listenToShortcuts();
    const said = () => text(box().getByTestId('search-time'));
    act(() => useStore.setState({ speed: 0, header: { ...HEADER, dateIso: '2027-02-01' } }));
    expect(said()).toBe('1 feb 2027, il tempo è fermo');
    const at = screen.getByTestId('people-search');
    const press = (target: Element, key: string) => act(() => void fireEvent.keyDown(target, { key }));
    press(at, '2');
    expect(page.speeds.at(-1)).toBe(7);
    expect(said()).toBe('1 feb 2027, il tempo corre');
    press(at, ' ');
    expect(page.speeds.at(-1)).toBe(0);
    const before = page.speeds.length;
    press(box().getByLabelText('Cerca una persona o un’azienda'), '3');
    press(box().getByLabelText('Solo chi verrebbe'), ' ');
    fireEvent.click(box().getByRole('button', { name: 'Scegli Aldo Pini' }));
    await page.reply();
    press(dialog(), '3');
    press(dialog(), ' ');
    expect(page.speeds.slice(before).filter((speed) => speed !== 0)).toEqual([]);
    stop();
  });

  test('says once how a friendship is born, only where it would do, and the way there is on their card', async () => {
    const page = await open();
    const how = () => text(screen.getByTestId('people-search')).includes('L’amicizia nasce passando del tempo insieme');
    expect(how()).toBe(false);
    fireEvent.click(box().getByLabelText('Solo chi verrebbe'));
    await page.reply();
    expect(how()).toBe(true);
    expect(text(screen.getByTestId('people-search'))).toContain('quando riesce');
    fireEvent.click(box().getByRole('link', { name: 'Come si fa con Rita Mori' }));
    expect(useStore.getState()).toMatchObject({ screen: 'person', params: { personId: 603, ask: true } });
  });

  test('of who is of a family at feud with that of the player, the way there is on the page of that family', async () => {
    const page = await open({ sought: soughtIn([FRIEND, { ...NOT_NOW, answer: { comes: false, why: 'feud', unless: {}, house: { familyId: 77, name: 'Orlandi' } } }]) });
    fireEvent.click(box().getByLabelText('Solo chi verrebbe'));
    await page.reply();
    expect(text(screen.getByTestId('people-search'))).toContain('Direbbe di no: gli Orlandi, la sua famiglia, sono in lite con la tua.');
    fireEvent.click(box().getByRole('link', { name: 'Come si fa con Rita Mori' }));
    expect(useStore.getState()).toMatchObject({ screen: 'family', params: { houseId: 77 } });
  });

  test('of who asks for nothing it is said in words, in the list and before it is done', async () => {
    const page = await open({ sought: soughtIn([{ ...FREE, payM: 0, sharesPermille: 0, asksNothing: true }]) });
    expect(text(box().getAllByTestId('sought')[0]!)).toContain('Non chiede niente');
    await press(page, 'Scegli Aldo Pini', box());
    expect(text(dialog())).toContain('Non chiede niente');
    expect(text(dialog())).not.toMatch(/€ 0|Lo paga l’azienda|Compenso/);
  });

  test('whoever opens the card of somebody finds the search as it was on coming back', async () => {
    const page = await open();
    fireEvent.click(box().getByLabelText('Solo chi verrebbe'));
    await write(page, 'r');
    fireEvent.click(box().getByRole('link', { name: 'Rita Mori' }));
    expect(useStore.getState()).toMatchObject({ screen: 'person', params: { personId: 603 } });
    cleanup();
    act(() => useStore.setState({ screen: 'company', params: { companyId: 20, search: { post: { kind: 'ceo', companyId: 20 }, among: 'known', name: 'r', sort: 'pay', onlyComing: false, personId: 603, scroll: { key: '', top: 0 } } } }));
    render(<CompanyPage id={20} />);
    await page.reply();
    await page.reply();
    expect(box().getByLabelText<HTMLInputElement>('Cerca una persona o un’azienda').value).toBe('r');
    expect(box().getByLabelText<HTMLInputElement>('Solo chi verrebbe').checked).toBe(false);
    expect(box().getByRole<HTMLSelectElement>('combobox').value).toBe('pay');
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Rita Mori'));
    // Closed, it does not open again by itself.
    await press(page, 'Chiudi la ricerca');
    expect(useStore.getState().params.search).toBeUndefined();
  });

  test('who is of a great family is told from who has only its surname', async () => {
    const [one, two] = [{ ...FREE, person: { id: 691, name: 'Rosa Badalamenti', fameStars: 2 }, house: { familyId: 9, name: 'Badalamenti' } }, { ...FREE, person: { id: 692, name: 'Ada Badalamenti', fameStars: 2 } }];
    await open({ sought: soughtIn([one, two]) });
    const [of, not] = box().getAllByTestId('sought');
    expect(of!.textContent).toContain('I Badalamenti sono una grande famiglia');
    expect(of!.querySelector('.family-mark')).not.toBeNull();
    expect(not!.textContent).not.toContain('grande famiglia');
    expect(not!.querySelector('.family-mark')).toBeNull();
  });

  test('somebody with a real name and no face is there like anybody', async () => {
    const real: SoughtView = { ...FRIEND, person: { id: 690, name: 'Ernesto Valdarni', fameStars: 5 } };
    await open({ sought: soughtIn([real]) });
    const [row] = box().getAllByTestId('sought');
    expect(names()).toEqual(['Ernesto Valdarni']);
    expect(row!.querySelector('img')).toBeNull();
    expect(text(row!)).toContain('Lascerebbe Sarvuna Tech');
  });
});

describe('before it is done', () => {
  const take = async (view: CompanyView, name: string, options?: Parameters<typeof company>[1], opens: string | RegExp = 'Cerca chi la guidi') => {
    const page = await company(view, options);
    await press(page, opens);
    await press(page, `Scegli ${name}`, box());
    return page;
  };
  const RESIGN = { fameLost: 0, leftEarly: false, inCrisis: false, sharesBack: 0, trades: { block: null, open: null } };
  const LEADS = { ...CAREER, posts: [{ ...CAREER.posts[0]!, companyId: 20, companyName: 'Alfa', kind: 'ceo' as const, area: null, payM: 0, resign: RESIGN }] };

  test('whoever hands over a company of their own reads what it costs them, and it is done today', async () => {
    const page = await take(LED, 'Livia Serra');
    const said = text(dialog());
    for (const part of [
      'Livia Serra guida Alfa da oggi.', 'Oggi stesso lascia Sarvuna Tech, che cercherà qualcun altro.', 'Non avrà più tempo per 2 posti in consiglio, e li lascia.',
      'Le quote che chiede escono dalle tue.', 'nasce un consiglio', '€ 9.000', '45%', 'da 100,0% a 55,0%',
    ]) expect(said).toContain(part);
    expect(said).not.toContain('Non avrai più della metà');
    clean();
    await press(page, 'Conferma', within(dialog()));
    expect(page.commands.at(-1)).toEqual({ c: 'proposeMotion', companyId: 20, kind: 'replaceCeo', personId: 601, payM: 9_000_00, sharesPermille: 450 } satisfies Command);
    expect(screen.queryByTestId('people-search')).toBeNull();
    expect(useStore.getState().done).toEqual({ kind: 'done', text: 'Livia Serra guida ora Alfa.' });
  });

  test('says that they leave the head of it, and that most of it would no longer be theirs', async () => {
    const view = { ...LED, row: { ...LED.row!, myStake: 0.52 } };
    const page = await company(view);
    page.known.career = LEADS;
    await press(page, 'Cerca chi la guidi');
    await press(page, 'Scegli Aldo Pini', box());
    expect(text(dialog())).toContain('Tu lasci la guida oggi.');
    expect(text(dialog())).toContain('Non avrai più della metà delle quote');
    // With a board, when they may trade is another matter than what is known today.
    expect(text(dialog())).not.toContain('Potrai comprare e vendere');
  });

  test('whoever works there already leaves nobody but their own post', async () => {
    await take(LED, 'Livia Serra', { sought: soughtIn([{ ...FRIEND, answer: { comes: true, leaves: { kind: 'cLevel', companyId: 20, companyName: 'Alfa' }, seats: 0 } }]) });
    expect(text(dialog())).toContain('Lavora già in questa azienda: il suo posto di oggi resta vuoto.');
    expect(text(dialog())).not.toContain('lascia Alfa');
  });

  test('while it cannot be asked the reason is there, and nothing opens', async () => {
    await company({ ...LED, governance: governance({ board: onBoard, ceo: null, successor: { available: false, reason: 'cooldown' } }) });
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Cerca chi la guidi' });
    expect(button.disabled).toBe(true);
    expect(document.getElementById(button.getAttribute('aria-describedby')!)!.textContent).not.toMatch(/Oggi la guidi tu|^$/);
  });

  test('half of it may go also with the shares kept for executives, and it is said', async () => {
    const view = { ...LED, founded: { ...COMPANY_FOUNDED.founded!, pool: { shares: 5_000, stake: 0.05 } }, row: { ...LED.row!, myStake: 0.6 } };
    await take(view, 'Aldo Pini');
    expect(text(dialog())).toContain('Quando avrai dato via anche le quote messe da parte per i dirigenti, non avrai più della metà');
    cleanup();
    await take({ ...view, row: { ...view.row, myStake: 0.7 } }, 'Aldo Pini');
    expect(text(dialog())).not.toContain('non avrai più della metà');
    cleanup();
    // Whoever has less than half of it already loses nothing of the kind.
    await take({ ...view, row: { ...view.row, myStake: 0.4 } }, 'Aldo Pini');
    expect(text(dialog())).not.toMatch(/[Nn]on avrai più della metà/);
  });

  test('what is in a holding all theirs counts as theirs, and it is said that the part comes out of it too', async () => {
    await take({ ...LED, row: { ...LED.row!, myStake: 0.1 }, partThrough: 0.85 }, 'Livia Serra');
    for (const part of ['Le quote che chiede escono dalle tue, e da quelle della tua holding.', 'da 95,0% a 50,0%', 'Non avrai più della metà delle quote']) expect(text(dialog())).toContain(part);
    cleanup();
    await take({ ...LED, row: { ...LED.row!, myStake: 0.6 }, partThrough: 0.3 }, 'Livia Serra');
    expect(text(dialog())).toContain('Le quote che chiede escono dalle tue. ');
    expect(text(dialog())).toContain('da 90,0% a 45,0%');
  });

  test('an executive put forward by the board asks for a part of a small company: all of it is said before, as in the search', async () => {
    const rising = { ...CANDIDATES[0]!, payM: 4_000_00, sharesPermille: 120, post: { kind: 'cLevel' as const, companyId: 20, companyName: 'Alfa' } };
    const page = await company(SEATED, { candidates: [rising] });
    await press(page, 'Vedi chi verrebbe a guidarla');
    expect(text(screen.getByTestId('candidates-ceo'))).toContain('chiede € 4.000 al mese e 12% dell’azienda');
    await press(page, `Proponi: ${rising.person.name}`);
    for (const part of ['€ 4.000', '12%', 'da 55,0% a 43,0%', 'Le quote che chiede escono dalle tue.', 'Non avrai più della metà delle quote']) expect(text(dialog())).toContain(part);
    await press(page, 'Conferma', within(dialog()));
    expect(page.commands.at(-1)).toEqual({ c: 'proposeMotion', companyId: 20, kind: 'replaceCeo', personId: rising.person.id, payM: 4_000_00, sharesPermille: 120 });
  });

  test('where the company chooses by itself it is said that no executive of a small one is chosen, and how to have one', async () => {
    const view = companyView({
      row: { ...companyView().row!, myStake: 0.6 }, position: position({ shares: 60_000 }), canPropose: true, governance: governance({ board: { ...onBoard, seats: [seats[0]!] } }), proposals: { ...companyView().proposals, replaceCeo: free },
    });
    const ask = async (one: CompanyView) => {
      const page = await company(one);
      await press(page, 'Proponi: Cambio dell’amministratore delegato');
    };
    await ask({ ...view, leadAsksPart: true, someAskPart: true });
    expect(text(dialog())).toContain('Non sceglierà i dirigenti che avevi cercato per nome: per guidarla chiederebbero una parte delle tue quote, e quella la puoi dare solo tu.');
    cleanup();
    await ask({ ...view, leadAsksPart: true });
    expect(text(dialog())).not.toContain('Non sceglierà i dirigenti');
  });

  test('if who leads it is at the head of a great family, the feud that would begin is said on every road, and on none where there is none', async () => {
    const feud = { names: ['Capobianco'], isSure: true, tie: null, years: 15 }, words = 'la tua famiglia e i Capobianco entrano in lite, fino a 15 anni';
    const view = { ...SEATED, dismissFeud: feud }, holder = { canPropose: true, proposals: { ...companyView().proposals, replaceCeo: free } };
    const roads: ((page: Page) => Promise<void>)[] = [
      async (page) => { await press(page, 'Vedi chi verrebbe a guidarla'); await press(page, 'Cerca qualcun altro'); await press(page, 'Scegli Aldo Pini', box()); },
      async (page) => { await press(page, 'Vedi chi verrebbe a guidarla'); await press(page, `Proponi: ${CANDIDATES[0]!.person.name}`); },
      async (page) => { await press(page, 'Proponi te'); },
      async (page) => { await press(page, 'Proponi: Cambio dell’amministratore delegato'); },
    ];
    for (const [i, road] of roads.entries()) {
      for (const one of [view, SEATED]) {
        const page = await company({ ...one, ...(i === 3 && holder) }, { sought: soughtIn(KNOWN, MARKET, 'vote') });
        page.known.jobPreview = null;
        await road(page);
        // On a line of its own, as a warning: not among the grey ones.
        if (one === view) expect(text(dialog().querySelector('.dialog-warning')!), `road ${i}`).toContain(words);
        else expect(text(dialog()), `road ${i}`).not.toContain('in lite');
        cleanup();
      }
    }
  });

  test('where the board decides it is only asked, with the pay they want', async () => {
    const plain = KNOWN.map((row) => ({ ...row, sharesPermille: 0 }));
    const page = await company(SEATED, { sought: soughtIn(plain, MARKET, 'vote') });
    await press(page, 'Vedi chi verrebbe a guidarla');
    await press(page, 'Cerca qualcun altro');
    await press(page, 'Scegli Aldo Pini', box());
    expect(text(dialog())).toContain('Decide il consiglio, alla prossima riunione.');
    expect(text(dialog())).not.toContain('Le tue quote');
    await press(page, 'Conferma', within(dialog()));
    expect(page.commands.at(-1)).toEqual({ c: 'proposeMotion', companyId: 20, kind: 'replaceCeo', personId: 602, payM: 2_000_00 });
    expect(text(document.body)).toContain('Hai proposto Aldo Pini: il consiglio ne discuterà alla prossima riunione.');
  });

  test('whoever has most of it and no seat asks from the votes; whoever has less does not', async () => {
    const view = companyView({
      row: { ...companyView().row!, myStake: 0.6 }, position: position({ shares: 60_000 }), canPropose: true, governance: governance({ board: { ...onBoard, seats: [seats[0]!] } }), proposals: { ...companyView().proposals, replaceCeo: free },
    });
    const page = await take(view, 'Aldo Pini', { sought: soughtIn(KNOWN, MARKET, 'vote') });
    expect(text(dialog())).toContain('Proponi Aldo Pini per guidare Alfa.');
    await press(page, 'Annulla', within(dialog()));
    expect(screen.getByTestId('people-search')).toBeTruthy();
    cleanup();
    await company({ ...view, row: { ...view.row!, myStake: 0.4 } });
    expect(screen.queryByRole('button', { name: 'Cerca chi la guidi' })).toBeNull();
  });

  test.each([
    ['termsChanged', 'Nel frattempo ha cambiato quello che chiede.'], ['candidateGone', 'Nel frattempo ha cambiato idea, o ha preso un altro posto'],
  ] as const)('a refusal is said in words: %s', async (error, words) => {
    const page = await take(LED, 'Aldo Pini', { answers: [{ ok: false, error }] });
    await press(page, 'Conferma', within(dialog()));
    expect(text(dialog())).toContain(words);
    clean();
  });

  test('an executive is hired from today, for the pay of the row', async () => {
    const page = await company({ ...LED, governance: governance({ board: null, ceo: null, execs: { finance: null, operations: null, commercial: null, product: null } }) });
    fireEvent.click(screen.getAllByRole('button', { name: /^Scegli chi assumere/ })[0]!);
    await page.reply();
    await press(page, 'Cerca qualcun altro');
    expect(box().getByRole('heading', { level: 2 }).textContent).toMatch(/^Chi vuoi assumere per l’area /);
    await press(page, 'Scegli Aldo Pini', box());
    expect(text(dialog())).toContain('Aldo Pini comincia oggi in Alfa, area ');
    await press(page, 'Conferma', within(dialog()));
    expect(page.commands.at(-1)).toMatchObject({ c: 'hireExec', companyId: 20, personId: 602, payM: 2_000_00 });
  });

  test('of a small company it is said, before hiring who is sought by name, that to lead it they would ask for a part; not of the month’s few', async () => {
    const empty: CompanyView = { ...LED, leadAsksPart: true, governance: governance({ board: null, ceo: null, execs: { finance: null, operations: null, commercial: null, product: null } }) };
    const words = 'Per guidarla, un giorno, chiederebbe una parte delle tue quote.';
    const page = await company(empty);
    fireEvent.click(screen.getAllByRole('button', { name: /^Scegli chi assumere/ })[0]!);
    await page.reply();
    fireEvent.click(screen.getAllByRole('button', { name: /^Assumi: / })[0]!);
    await page.reply();
    expect(text(dialog())).not.toContain(words);
    await press(page, 'Annulla', within(dialog()));
    await press(page, 'Cerca qualcun altro');
    await press(page, 'Scegli Aldo Pini', box());
    expect(text(dialog())).toContain(words);
    cleanup();
    // Not of a relative, who asks for nothing.
    const again = await company(empty, { sought: soughtIn([{ ...FREE, tie: 'relative' }]) });
    fireEvent.click(screen.getAllByRole('button', { name: /^Scegli chi assumere/ })[0]!);
    await again.reply();
    await press(again, 'Cerca qualcun altro');
    await press(again, 'Scegli Aldo Pini', box());
    expect(text(dialog())).not.toContain(words);
  });
});

async function toLeader(sought = soughtIn()) {
  useStore.setState({ marks: { seed: 2027, sectors: [], byId: new Map(), upTo: 1_000, upToHolding: 0 } });
  const client = fakeClient(), found = vi.fn(() => Promise.resolve({ companyId: 77 }));
  const known: Record<string, unknown> = { founding: FOUNDING, leaders: LEADERS, moneyMonths: moneyMonths as (args: unknown[]) => unknown, nameProblem: null, sought };
  render(<FoundCompany found={found} />);
  const page = { ...client, known, found, reply: () => answerAll(client.asked, known) };
  await page.reply();
  fireEvent.change(screen.getByLabelText('Come si chiama?'), { target: { value: 'Alfa' } });
  fireEvent.click(screen.getByRole('radio', { name: /Software/ }));
  await page.reply();
  await press(page, 'Avanti: il logo');
  await screen.findByRole('radio', { name: 'Proposta 1' }, { timeout: 10_000 });
  await press(page, 'Avanti: chi la guida');
  return page;
}

describe('a company to be founded', () => {
  test('whoever is found is chosen beside the few of the month, and leads it on their terms', async () => {
    const page = await toLeader();
    expect(screen.getAllByRole('radio').length).toBe(1 + LEADERS.length);
    await press(page, 'Cerca qualcun altro');
    await press(page, 'Scegli Livia Serra', box());
    expect(text(dialog())).toContain('Quel giorno lascia Sarvuna Tech');
    expect(text(dialog())).toContain('45%');
    // With what is kept for executives it all adds up to the whole.
    const parts = [...text(dialog()).matchAll(/(\d+(?:,\d+)?)%/g)].map(([, part]) => Number(part!.replace(',', '.')));
    expect(parts.length).toBe(3);
    expect(parts.reduce((sum, part) => sum + part, 0)).toBe(100);
    await press(page, 'Scegli', within(dialog()));
    await page.reply();
    expect(screen.queryByTestId('people-search')).toBeNull();
    const chosen = screen.getByRole<HTMLInputElement>('radio', { name: 'Livia Serra' });
    expect(chosen.checked).toBe(true);
    expect(text(chosen.closest('li')!)).toContain('Hai cercato tu questa persona');
    clean();
    await press(page, 'Avanti: i soldi');
    expect(screen.getByRole('heading', { level: 2 }).textContent).not.toBe('Chi la guida ogni giorno?');
  });

  test('if they ask for something else in the meantime, or come no more, it is said before going on', async () => {
    for (const [answer, words] of [
      [{ ...FREE, payM: 2_500_00 }, 'Aldo Pini ha cambiato quello che chiede'], [{ ...FREE, answer: NOT_NOW.answer }, 'Aldo Pini non è più disponibile'],
    ] as const) {
      const page = await toLeader();
      await press(page, 'Cerca qualcun altro');
      await press(page, 'Scegli Aldo Pini', box());
      page.known.sought = soughtIn([answer]);
      await press(page, 'Scegli', within(dialog()));
      await page.reply();
      await press(page, 'Avanti: i soldi');
      expect(text(screen.getByTestId('found-problem'))).toContain(words);
      cleanup();
    }
  });
});

test('at the last step who comes no more is said at once, and nothing can be founded until somebody else is chosen', async () => {
  const page = await toLeader();
  await press(page, 'Cerca qualcun altro');
  await press(page, 'Scegli Aldo Pini', box());
  await press(page, 'Scegli', within(dialog()));
  await page.reply();
  await press(page, 'Avanti: i soldi');
  const found = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Fonda Alfa' });
  expect(found().disabled).toBe(false);
  page.known.sought = soughtIn([{ ...FREE, answer: NOT_NOW.answer }]);
  page.tick();
  await act(() => new Promise((done) => setTimeout(done, 600)));
  await page.reply();
  expect(text(screen.getByTestId('found-problem'))).toBe('Aldo Pini non è più disponibile: scegli di nuovo.');
  expect(found().disabled).toBe(true);
  await press(page, 'Torna a scegliere chi la guida');
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Chi la guida ogni giorno?');
});

test('at the last step half of it may go with the shares kept for executives', async () => {
  const half = 'non avrai più della metà';
  const page = await toLeader(soughtIn([{ ...FREE, sharesPermille: 420 }]));
  await press(page, 'Cerca qualcun altro');
  await press(page, 'Scegli Aldo Pini', box());
  await press(page, 'Scegli', within(dialog()));
  await page.reply();
  await press(page, 'Avanti: i soldi');
  fireEvent.change(screen.getByLabelText('Quanto ci metti di tasca tua'), { target: { value: '100.000' } });
  await page.reply();
  expect(text(document.body)).toContain(half);
  await press(page, '0%');
  expect(text(document.body)).not.toContain(half);
});

test('a vote that may begin a feud says so, beside what is voted', () => {
  const card = (feud?: MotionView['feud']) => render(<MotionCard holding={undefined} showCompany={false} onVote={() => {}} motion={motion({ ...(feud !== undefined && { feud }) })} />).container;
  expect(text(card({ what: 'dismissal', names: ['Capobianco'], isSure: false, tie: null, years: 15 }))).toContain('potrebbero entrare in lite');
  cleanup();
  expect(text(card())).not.toContain('in lite');
});

test('a vote on who is to lead says what they ask, and from whose shares', () => {
  const vote = (summary: object) => render(<MotionCard holding={undefined} showCompany={false} onVote={() => {}} motion={motion({ summary: { ceoName: 'Ugo Riva', successorId: 601, successorName: 'Livia Serra', ...summary } })} />).container;
  expect(text(vote({ payM: 9_000_00, sharesPermille: 450 }))).toContain('Chiede € 9.000 al mese e una parte dell’azienda: 45%, dalle quote di chi propone.');
  cleanup();
  expect(text(vote({ payM: 9_000_00 }))).toContain('Chiede € 9.000 al mese.');
  cleanup();
  expect(text(vote({}))).not.toContain('Chiede');
});
