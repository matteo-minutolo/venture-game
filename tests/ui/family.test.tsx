// @vitest-environment jsdom
/** The page of the family on its samples: the home, the tree and its arrows, and what leads there. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { dayFromIso, isoFromDay } from '../../src/engine/calendar';
import type { Command } from '../../src/engine/types';
import type { FamilyView } from '../../src/engine/viewTypes';
import { familyNewsText, relations } from '../../src/i18n/family';
import { familyPage } from '../../src/i18n/familyPage';
import { App } from '../../src/ui/App';
import { nearBirthdays, nextBirthday } from '../../src/ui/components/family/Days';
import { joinBranches } from '../../src/ui/components/family/Tree';
import { useStore } from '../../src/ui/store';
import type { Params, Screen } from '../../src/ui/store';
import { FakeWorker, HEADER, RULES, character, giveSize, personView } from './helpers';
import { ADOPTION, BRUNO, FAMILY, FAMILY_ALONE, FAMILY_ASKS, FAMILY_COURTING, FAMILY_TOLD, FAMILY_YOUNG, FOUR_BY_SIX, GREAT_DAYS, GREAT_HOUSE_DAYS, LEO, NINA, PARTNERS, PLACES, TREE, treeOf } from './samples/family';

const initial = useStore.getState();
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
const TODAY = { ...HEADER, dateIso: '2041-05-25', pendingFamily: 4, pendingDecisions: 4 };
const quiet = (view: FamilyView): FamilyView => ({ ...view, asks: [] });

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.header = TODAY;
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rankings: { rows: [], me: null, total: 0 }, rules: RULES, character: { ...character(), id: TREE.rootId, name: 'Anna Bruni', age: 45, choose: null }, portfolio: [],
    overview: { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] }, deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] }, faces: [], person: null,
    family: FAMILY, tree: TREE, partners: PARTNERS, adoption: ADOPTION, places: PLACES,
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
async function play(at: Screen = 'family', params?: Params) {
  render(<App />);
  await act(() => useStore.getState().startGame('Prova', 7, ANNA));
  await act(async () => useStore.getState().go(at, params));
  await settle();
  return FakeWorker.made.at(-1)!;
}
const click = async (el: HTMLElement) => { await act(async () => fireEvent.click(el)); await settle(); };
const commands = (w: FakeWorker) => w.posted.flatMap((m) => (m.t === 'command' ? [m.cmd] : []));
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tab = (name: RegExp) => screen.getByRole('tab', { name });
/** Presses it, and says yes to what it asks. */
async function doIt(name: string | RegExp, confirm = 'Conferma') {
  await click(button(name));
  await click(within(screen.getByRole('dialog')).getByRole('button', { name: confirm }));
  expect(screen.queryByRole('dialog')).toBeNull();
}

describe('the home', () => {
  test('shows who lives in it, and opens on who waits for an answer', async () => {
    await play();
    expect(screen.getByRole('heading', { name: 'Famiglia Bruni' })).toBeTruthy();
    expect(screen.getAllByRole('tab').map((el) => el.querySelector('.family-frame-name')?.textContent ?? el.textContent)).toEqual(['Anna', 'Bruno', 'Leo', 'Nina', 'Zoe', 'Avere un figlio']);
    expect(tab(/^Bruno/).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').textContent).toContain('Tra voi c’è freddo.');
    expect(within(screen.getByTestId('family-asks')).getAllByRole('listitem')).toHaveLength(FAMILY_ASKS.length);
    expect(screen.queryByText(/in arrivo/i)).toBeNull();
  });

  test('of who is played before they are of age: their own school is theirs to choose, and that of a sister says who pays for it', async () => {
    FakeWorker.answers.family = FAMILY_YOUNG;
    FakeWorker.answers.character = { ...character(), id: TREE.rootId, name: 'Anna Bruni', age: 14 };
    const w = await play();
    expect(screen.getAllByRole('tab').map((el) => el.textContent)).toEqual(['AAnnaTu14 anni', 'ZZoeTua sorella11 anni']);
    expect(screen.getByTestId('family-asks').textContent).toContain('C’è da scegliere la tua scuola.');
    await doIt('Scegli: Scuola privata');
    expect(commands(w).at(-1)).toMatchObject({ c: 'chooseSchool', personId: TREE.rootId, school: 'private' });
    await click(tab(/^Zoe/));
    expect(screen.getByTestId('family-school').textContent).toContain('La paga Zoe, con la sua parte di eredità.');
  });

  test('is walked with the arrows, all around', async () => {
    await play();
    const press = async (key: string) => { await act(async () => fireEvent.keyDown(document.activeElement!, { key })); await settle(); return document.activeElement!.textContent; };
    tab(/^Bruno/).focus();
    expect(await press('ArrowRight')).toContain('Leo');
    expect(await press('ArrowLeft')).toContain('Bruno');
    expect(await press('End')).toBe('Avere un figlio');
    expect(await press('ArrowRight')).toContain('Anna');
    expect(screen.getByTestId('family-costs').textContent).toMatch(/In tutto€\s12\.300 al mese/);
  });

  test('leads from what waits to where it is answered', async () => {
    const w = await play();
    await click(button('Scegli la scuola'));
    expect(tab(/^Nina/).getAttribute('aria-selected')).toBe('true');
    await doIt('Scegli: Scuola pubblica');
    await click(button('Scegli gli studi'));
    await doIt(/^Scegli: laurea/);
    await click(button('Scegli il nome'));
    // The name they have may be kept with a word.
    expect(button('Va bene Zoe')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Oppure un altro'), { target: { value: '  Ada   Maria ' } });
    await doIt('Dai questo nome');
    expect(commands(w)).toEqual<Command[]>([
      { c: 'chooseSchool', personId: NINA.id, school: 'state', costY: 0 },
      { c: 'chooseStudies', personId: LEO.id, level: 'degree', field: 'finance', cost: 0 },
      { c: 'nameChild', personId: 950_000_007, firstName: 'Ada Maria' },
    ]);
  });

  test('every gesture ends with a message, and those that may not be made say why', async () => {
    FakeWorker.answers.family = quiet(FAMILY);
    const w = await play();
    const gestures = within(screen.getByTestId('family-gestures'));
    expect(gestures.getByRole<HTMLButtonElement>('button', { name: 'Un viaggio' }).disabled).toBe(true);
    expect(gestures.getByText('Per questo mese basta così.')).toBeTruthy();
    await doIt('Una serata insieme');
    expect(screen.getAllByRole('status').some((el) => el.textContent === 'Avete passato una serata insieme.')).toBe(true);
    await doIt(/^Scegli: I migliori/);
    expect(screen.getAllByRole('status').some((el) => el.textContent === 'Le cure sono cambiate.')).toBe(true);
    expect(commands(w)).toEqual<Command[]>([{ c: 'court', gesture: 'evening', cost: 250_00 }, { c: 'chooseCare', personId: 950_000_002, care: 2, costM: 15_000_00 }]);
  });

  test('what care buys is said, of the player and of the others, and that it is chosen even to leave things as they are', async () => {
    FakeWorker.answers.family = { ...FAMILY, asks: [{ kind: 'care', person: { id: TREE.rootId, firstName: 'Anna', lastName: 'Bruni', sex: 'f' }, sinceIso: '2041-05-01', untilIso: '2041-06-01', mine: true }] };
    const w = await play();
    expect(screen.getByTestId('family-asks').textContent).toContain('C’è da scegliere come curarti.');
    const mine = screen.getByTestId('family-health').textContent!;
    expect(mine).toContain('guarisci prima');
    expect(mine).toContain('Guarisci prima anche se lavori meno');
    expect(mine).toContain('Ti toglie 10 punti di attenzione');
    // The one of today too, for it waits for an answer.
    await doIt('Scegli: Specialisti');
    expect(commands(w)).toEqual<Command[]>([{ c: 'chooseCare', personId: TREE.rootId, care: 1, costM: 3_000_00 }]);
    await click(tab(/^Bruno/));
    expect(screen.getByTestId('family-health').textContent).toContain('ma nessuna certezza');
  });

  test('of the last stretch nothing is sold, and who is ill elsewhere is told of', async () => {
    const lia = { id: 77, firstName: 'Lia', lastName: 'Bruni', sex: 'f' } as const, one = { sinceIso: '2041-03-01', attention: 0, care: null, rest: null };
    FakeWorker.answers.family = { ...quiet(FAMILY), health: [{ person: BRUNO, relation: 'spouse', conditions: [{ ...one, condition: 'lastStretch' }] }, { person: lia, relation: 'sibling', conditions: [{ ...one, condition: 'serious' }] }] };
    await play();
    expect(within(screen.getByTestId('family-health')).queryByRole('button')).toBeNull();
    expect(screen.getByTestId('family-health').textContent).toContain('Non c’è più niente da comprare.');
    expect(screen.getByTestId('family-asks').textContent).toContain('Tua sorella, Lia, è gravemente malata.');
  });

  test('a refusal stays in the dialog, in words', async () => {
    FakeWorker.answers.family = quiet(FAMILY);
    const w = await play();
    w.refuse = 'enoughThisMonth';
    await click(button('Una serata insieme'));
    await click(button('Conferma'));
    expect(within(screen.getByRole('dialog')).getByRole('alert').textContent).not.toBe('');
  });

  test('says what a separation takes before it is done, and lets the shares be put in order', async () => {
    const share = (companyId: number, companyName: string) => ({ companyId, companyName, shares: 10, value: 20_000_00 });
    FakeWorker.answers.family = { ...quiet(FAMILY), spouse: { ...FAMILY.spouse!, separation: { ...FAMILY.spouse!.separation, released: 15_000_00, shares: [share(20, 'Alfa'), share(21, 'Beta')] } } };
    const w = await play();
    await click(button('Separarsi'));
    const dialog = within(screen.getByRole('dialog'));
    expect(screen.getByRole('dialog').textContent).toMatch(/Quello che Bruno pensa di tescende di \d+ punti/);
    expect(screen.getByRole('dialog').textContent).toMatch(/In denaro€\s60\.000/);
    // Money that was promised to others comes back first: said before, too.
    expect(screen.getByRole('dialog').textContent).toMatch(/Ripresi prima da offerte e aumenti di capitale€\s15\.000/);
    await click(dialog.getByRole('button', { name: 'Dai per prime le quote di Beta' }));
    await click(dialog.getByRole('button', { name: 'Separarsi' }));
    expect(commands(w)).toEqual<Command[]>([{ c: 'separate', settlement: 100_000_00, cash: 60_000_00, shares: [21, 20] }]);
  });

  test('of who has asked to marry, one says yes; and one may stop', async () => {
    FakeWorker.answers.family = FAMILY_COURTING;
    const w = await play();
    expect(screen.queryByRole('button', { name: 'Separarsi' })).toBeNull();
    await doIt('Di’ di sì');
    await doIt(/^Smetti di frequentare/);
    expect(commands(w)).toEqual<Command[]>([{ c: 'marry', cost: 25_000_00 }, { c: 'endCourtship' }]);
  });

  test.each([['f', 'f', 'vi siete sposate', 'Sposate dal', 'innamorate', 'Siete partite'], ['m', 'm', 'vi siete sposati', 'Sposati dal', 'innamorati', 'Siete partiti'], ['f', 'm', 'vi siete sposati', 'Sposati dal', 'innamorati', 'Siete partiti']] as const)(
    'of two who marry (%s and %s) it is spoken as they are', async (mine, theirs, married, since, close, left) => {
      const other = { ...BRUNO, firstName: theirs === 'f' ? 'Gaia' : 'Bruno', sex: theirs }, courtship = { ...FAMILY_COURTING.courtship!, person: other };
      FakeWorker.answers.character = { ...character({ sex: mine }), id: TREE.rootId, name: 'Marta Bruni', choose: null };
      FakeWorker.answers.family = { ...FAMILY_COURTING, asks: [], courtship };
      await play();
      expect(screen.getByRole('tabpanel').textContent).toContain(`Siete molto ${close}.`);
      const said = () => screen.getAllByRole('status').map((el) => el.textContent).join(' ');
      // The day is told by a card of its own, which takes the focus.
      await click(button('Di’ di sì'));
      FakeWorker.answers.family = { ...FAMILY_COURTING, asks: [], courtship: null, spouse: { ...FAMILY.spouse!, person: other }, greatDays: [{ ...GREAT_DAYS[1]!, person: other }] };
      await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
      expect(screen.getByRole('heading', { name: `Tu e ${other.firstName} ${married}.` })).toBeTruthy();
      expect(document.activeElement).toBe(screen.getByTestId('great-day'));
      cleanup();
      FakeWorker.answers.family = { ...FAMILY_COURTING, asks: [], courtship: null, spouse: { ...FAMILY.spouse!, person: other, gestures: FAMILY.spouse!.gestures.map((one) => ({ ...one, block: null })) } };
      await play();
      expect(screen.getByRole('tabpanel').textContent).toContain(since);
      await doIt('Un viaggio');
      expect(said()).toContain(`${left} insieme.`);
      await doIt('Separarsi', 'Separarsi');
      expect(said()).toContain(theirs === 'f' && mine === 'f' ? 'vi siete separate.' : 'vi siete separati.');
      const news = FAMILY_TOLD.find(({ kind, data }) => kind === 'married' && data.by === 'player')!;
      expect(familyNewsText({ ...news, about: other }, mine)).toBe(`Tu e ${other.firstName} Costa ${married}.`);
      // Of two alike none may be born, and the button does not promise it.
      expect(screen.getByRole('tab', { name: mine === theirs ? 'Adottare un bambino' : 'Avere un figlio' })).toBeTruthy();
    });

  test('a great day has a large card, in few words, until it is put away', async () => {
    FakeWorker.answers.family = { ...quiet(FAMILY), greatDays: GREAT_DAYS };
    await play();
    expect(screen.getAllByTestId('great-day').map((card) => [...card.querySelectorAll('h2, h2 + p')].map((el) => el.textContent))).toEqual([
      ['È morta tua madre, Fulvia.', 'Aveva 60 anni.'], ['Tu e Bruno vi siete sposati.', 'Da oggi avete una casa in comune, e tutto il resto da decidere insieme.'],
      ['È nata Zoe, tua figlia.', 'Benvenuta. Per un po’ dormirete poco.'], ['Leo è a casa: è tuo figlio.', 'Benvenuto.'], ['Tuo figlio Leo ha sposato Lia Sala.', 'Lia Sala entra in famiglia.'],
      ['È nata Ingrid, tua nipote.', 'È figlia di Leo.'], ['È morto Bruno.', 'Vi frequentavate. Aveva 41 anni.'],
    ]);
    const [first] = screen.getAllByTestId('great-day');
    expect(first!.querySelector('.portrait-dead')).toBeTruthy();
    await click(within(first!).getByRole('button', { name: 'Chiudi' }));
    expect(screen.queryByText('È morta tua madre, Fulvia.')).toBeNull();
    // And it does not come back with the page.
    await act(async () => useStore.getState().go('news'));
    await act(async () => useStore.getState().go('family'));
    await settle();
    expect(screen.getAllByTestId('great-day')).toHaveLength(6);
  });

  test('of a wedding with a great family it says what it makes of the two; and the day on which their own becomes one leads to the others', async () => {
    FakeWorker.answers.family = { ...quiet(FAMILY), greatDays: GREAT_HOUSE_DAYS };
    await play();
    const cards = screen.getAllByTestId('great-day');
    expect(cards.map((card) => card.querySelector('h2 + p')!.textContent)).toEqual([
      'Da oggi avete una casa in comune, e tutto il resto da decidere insieme. La tua famiglia e gli Orlandi sono alleati: per almeno 15 anni, e finché dura il matrimonio.',
      'Zoe Rocchi entra in famiglia. La tua famiglia e i Rocchi sono alleati: per almeno 15 anni, e finché dura il matrimonio.',
      'In un’azienda importante nessuno ha più voti di te, e sei fra le persone più ricche. Da oggi la tua famiglia è fra le grandi.',
    ]);
    expect(within(cards[2]!).getByRole('heading').textContent).toBe('I Bruni sono una grande famiglia.');
    expect(within(cards[2]!).getByRole('link', { name: 'Vedi le grandi famiglie' })).toBeTruthy();
  });

  test('of who is of a great family it is said where one meets them, before they marry, and before they part', async () => {
    const house = { familyId: 77, name: 'Stefanelli', prestige: 3.5, tie: null, isFull: false, allianceYears: 15, feudYears: 15, restMonths: 12, peace: 11_000_000_00 };
    FakeWorker.answers.partners = { ...PARTNERS, offers: PARTNERS.offers.map((one, i) => (i === 0 ? { ...one, house, block: null } : one)) };
    FakeWorker.answers.family = { ...quiet(FAMILY), spouse: null, courtship: null };
    await play();
    await click(tab(/Conoscere qualcuno/));
    const [offer, other] = screen.getAllByTestId('partner');
    expect(offer!.textContent).toContain('Degli Stefanelli, una grande famiglia');
    expect(other!.textContent).not.toContain('grande famiglia');
    await click(within(offer!).getByRole('button', { name: /^Invita/ }));
    expect(screen.getByRole('dialog').textContent).toContain('Degli Stefanelli, una grande famiglia. Se un giorno vi sposate, le vostre famiglie diventano alleate. Se poi vi separate, entrano in lite. Le famiglie lasciano le aziende a chi porta avanti il loro nome: a chi si sposa in un’altra famiglia va la sua parte dei soldi.');
    cleanup();
    FakeWorker.answers.family = { ...FAMILY_COURTING, asks: [], courtship: { ...FAMILY_COURTING.courtship!, house } };
    await play();
    const says = /le vostre famiglie diventano alleate: per almeno 15 anni, e finché dura il matrimonio\. Le famiglie lasciano le aziende a chi porta avanti il loro nome: a chi si sposa in un’altra famiglia va la sua parte dei soldi\. Se poi vi separate, l’alleanza finisce e comincia una lite che può durare 15 anni\. Fare pace, oggi, costerebbe €.11,0?.?mln\./;
    expect(screen.getByRole('tabpanel').textContent).toMatch(says);
    await click(button('Di’ di sì'));
    expect(screen.getByRole('dialog').textContent).toMatch(says);
    cleanup();
    for (const [tie, begins] of [['alliance', 'L’alleanza fra la tua famiglia e gli Stefanelli finisce, e comincia una lite che può durare 15 anni.'], ['feud', 'La lite fra la tua famiglia e gli Stefanelli ricomincia da capo, e può durare 15 anni.']] as const) {
      FakeWorker.answers.family = { ...quiet(FAMILY), spouse: { ...FAMILY.spouse!, house: { ...house, tie } } };
      await play();
      await click(button('Separarsi'));
      expect(screen.getByRole('dialog').textContent).toContain(begins);
      expect(screen.getByRole('dialog').textContent).toMatch(/Per 12 mesi non vorranno sentir parlare di pace; poi costerebbe circa €.11/);
      cleanup();
    }
  }, 20_000);

  test('time stops for it, a notice says it wherever one is and leads home', async () => {
    const w = await play('news');
    const [death, , birth] = GREAT_DAYS;
    await act(async () => w.onmessage!({ data: { t: 'tick', header: TODAY, autoPaused: true, notices: [{ kind: 'greatDay', days: [death!, birth!], rows: [], stops: true }] } as never }));
    await settle();
    expect(useStore.getState().speed).toBe(0);
    const notice = screen.getByTestId('great-notice');
    expect(notice.textContent).toContain('È morta tua madre, Fulvia.');
    expect(notice.textContent).toContain('È nata Zoe, tua figlia.');
    await click(within(notice).getByRole('link', { name: 'Vai alla famiglia' }));
    expect(useStore.getState().screen).toBe('family');
    expect(screen.queryByTestId('great-notice')).toBeNull();
  });

  test('what a child thinks is said at home in the words of a family, with what was lived together', async () => {
    const lived = (year: number, cardId: string, option: number, mine: boolean) => ({ year, dateIso: `${year}-03-01`, cardId, option, result: 'good', mine, companyName: null }) as const;
    const { value, tie, reasons } = { value: 15, tie: null, reasons: [] };
    FakeWorker.answers.family = quiet(FAMILY);
    FakeWorker.answers.person = personView({ id: NINA.id, opinion: { value, tie, reasons } as never, moments: [lived(2034, 'disegnoSulMuro', 0, true), lived(2036, 'primaBicicletta', 1, false),
      { year: 2039, dateIso: '2039-09-01', day: 'school', detail: 'next private', result: 'good', mine: true, other: null, companyName: null }] });
    await play();
    await click(tab(/^Nina/));
    expect(screen.getByTestId('family-feels').textContent).toContain('Ti vuole bene.');
    expect(screen.getByTestId('family-feels').textContent).toContain('+15');
    const moments = within(screen.getByTestId('moments')).getAllByRole('listitem').map((li) => li.textContent);
    expect(moments).toHaveLength(3);
    expect(moments[2]).toBe('2039Una scuola nuova In una scuola privata');
    expect(moments[0]).toMatch(/^2034\S.+/);
    expect(moments[1]).toContain('Quella volta non hai risposto.');
  });

  test('who has grown and left stands apart, with who they have married', async () => {
    const leo = { ...FAMILY.children[0]!, age: 31, upbringing: null, isHome: false, spouse: { id: 78, firstName: 'Vera', lastName: 'Conti', sex: 'f' } as const };
    FakeWorker.answers.family = { ...quiet(FAMILY), children: [leo, ...FAMILY.children.slice(1)] };
    await play();
    expect(screen.getAllByRole('tab').map((el) => el.querySelector('.family-frame-name')?.textContent ?? '')).toEqual(['Anna', 'Bruno', 'Nina', 'Zoe', 'Leo', '']);
    expect(tab(/^Leo/).dataset.first).toBe('Per conto loro');
    expect(tab(/^Leo/).textContent).toContain('Con Vera');
  });

  test('nothing that the page says of the two together is left in the masculine alone', () => {
    const said = JSON.stringify([familyPage.closeness, familyPage.since, familyPage.gestureDone, familyPage.wedding, familyPage.part, familyPage.wish]);
    // Without what is marked as said in two ways, and what is of one of them or of a child.
    expect(said.replaceAll(/\{[^{}]*\|\|[^{}]*\}/g, '')).not.toMatch(/(siete|voi due|entrambi)[^.]*(ti|ri)\b|spos(ati|ato)\b(?!.*da chi)/);
  });

  test('the first days of two who are getting to know each other are not told as distance', async () => {
    FakeWorker.answers.family = { ...FAMILY_COURTING, asks: [], courtship: { ...FAMILY_COURTING.courtship!, hasProposed: false, sinceIso: '2041-05-20', closeness: 'distant', wedding: { cost: 1, answer: 'no', block: 'notYet' } } };
    await play();
    expect(screen.getByRole('tabpanel').textContent).toContain('Vi state conoscendo.');
    expect(screen.getByTestId('family-wedding').textContent).toContain('È presto per parlarne.');
    expect(screen.getByRole('tabpanel').textContent).not.toMatch(/Siete un po’ lontan|direbbe/);
  });

  test('who one is only courting does not love them yet', async () => {
    const courted = FAMILY_COURTING.courtship!.person;
    FakeWorker.answers.family = { ...FAMILY_COURTING, asks: [] };
    FakeWorker.answers.person = personView({ id: courted.id, opinion: { value: 15, tie: null, reasons: [] } as never });
    await play();
    expect(screen.getByTestId('family-feels').textContent).toContain('Sta bene con te.');
    expect(screen.getByTestId('family-feels').textContent).not.toContain('Ti vuole bene');
  });

  test('of who is grown nobody waits to see what they can do', async () => {
    const [leo] = FAMILY.children;
    for (const upbringing of [leo!.upbringing, null]) {
      cleanup();
      FakeWorker.answers.family = { ...quiet(FAMILY), children: [{ ...leo!, upbringing }] };
      await play();
      await click(tab(/^Leo/));
      expect(screen.getByTestId('family-like').textContent!.includes('Crescendo si capirà')).toBe(upbringing !== null);
    }
  });

  test('the first school, once chosen, is said, and is not undone by the only button there', async () => {
    const zoe = FAMILY.children[2]!, first = (upbringing: object) => ({ ...FAMILY, asks: [], children: [{ ...zoe, age: 5, upbringing: { ...zoe.upbringing!, ...upbringing } }] });
    const state = { school: 'state', costY: 0 } as const;
    FakeWorker.answers.family = first({ school: 'private', fromIso: '2041-06-20', schools: [state] });
    await play();
    await click(tab(/^Zoe/));
    const school = screen.getByTestId('family-school');
    expect(school.textContent).toContain('Dal 20 giu 2041: scuola privata.');
    expect(school.textContent).not.toContain('È ancora presto');
    expect(school.querySelector('details')!.open).toBe(false);
    expect(school.querySelector('details')!.textContent).toContain('Per tornare a una più cara bisogna aspettare la prossima scelta.');
    cleanup();
    // While it is asked it says when it begins, and what happens to who does not answer.
    FakeWorker.answers.family = { ...first({ fromIso: '2041-06-20', schools: [state] }), asks: [{ kind: 'school', person: zoe.person, sinceIso: '2041-06-01', untilIso: '2041-07-01' }] };
    await play();
    expect(screen.getByTestId('family-school').textContent).toContain('Comincia il 20 giu 2041.');
    expect(screen.getByTestId('family-school').textContent).toContain('Se non scegli, andrà alla scuola pubblica.');
  });

  test('a teacher is told of from fourteen, be there anybody or not', async () => {
    const leo = FAMILY.children[0]!;
    FakeWorker.answers.family = { ...quiet(FAMILY), children: [{ ...leo, age: 15, upbringing: { ...leo.upbringing!, mentor: null, mentors: [], mayHaveMentor: true, studiesOffers: [] } }] };
    await play();
    await click(tab(/^Leo/));
    expect(screen.getByTestId('family-mentor').textContent).toContain('Serve qualcuno che abbia stima di te');
  });

  test('alone, one says whom one would like to meet, and where: nothing is chosen for them', async () => {
    FakeWorker.answers.family = FAMILY_ALONE;
    const w = await play();
    await click(tab(/^Conoscere qualcuno/));
    expect(button('Chiunque').getAttribute('aria-pressed')).toBe('true');
    await click(button('Uomini'));
    await click(button('In città'));
    const asked = w.posted.flatMap((m) => (m.t === 'query' && m.q === 'partners' ? [m.args] : []));
    expect(asked[0]).toEqual(['friends', null]);
    expect(asked.at(-1)).toEqual(['town', 'm']);
    expect(screen.getAllByTestId('partner')).toHaveLength(3);
    await doIt('Invita Elio Neri');
    expect(commands(w)).toEqual<Command[]>([{ c: 'meetSomebody', place: 'town', quarter: PARTNERS.quarter, sex: 'm', index: 0, cost: 150_00 }]);
  });

  test('anybody may adopt; to have a child together one is married', async () => {
    FakeWorker.answers.family = FAMILY_ALONE;
    const w = await play();
    // The button says what it leads to.
    expect(screen.queryByRole('tab', { name: /^Avere un figlio/ })).toBeNull();
    await click(tab(/^Adottare un bambino/));
    expect(screen.getByTestId('family-children').textContent).toMatch(/Le spese per adottare sono €\s6\.000, una volta sola\./);
    // No price under the name of a child.
    expect(screen.getByTestId('adoptable').textContent).not.toContain('€');
    expect(screen.queryByTestId('family-wish')).toBeNull();
    await doIt('Adotta Mina');
    expect(commands(w)).toEqual<Command[]>([{ c: 'adopt', year: 2041, index: 0, cost: 6_000_00 }]);
  });

  test('who is grown may be given a post, with what it brings', async () => {
    FakeWorker.answers.family = { ...quiet(FAMILY), children: [{ ...FAMILY.children[0]!, age: 24, upbringing: null }] };
    const w = await play();
    await click(tab(/^Leo/));
    expect(screen.getByTestId('family-work').textContent).toContain('È presto per questo posto');
    expect(screen.getByTestId('family-work').textContent).toContain('Leo è troppo in gamba per questi posti, e non accetterebbe nemmeno da te: Finanza (Beta).');
    await doIt(/^Dai questo incarico: Amministratore delegato/);
    expect(commands(w)).toEqual<Command[]>([{ c: 'putToWork', personId: LEO.id, post: { companyId: 20, kind: 'ceo', area: null }, payM: 8_000_00 }]);
  });

  test('tells the days of the family: what each is doing, the birthdays that are near, and what happened last', async () => {
    const today = dayFromIso(TODAY.dateIso), relative = { sex: 'f', tie: 'parent' } as const;
    FakeWorker.header = { ...TODAY, day: today };
    const role = { companyId: 20, companyName: 'Alfa', kind: 'ceo', area: null, sinceIso: null } as const;
    // The same card is told of everybody here: a mother alive, one who is not, and a post.
    FakeWorker.answers.person = personView({ roles: [role], family: { id: 7, name: 'Bruni', relatives: [{ id: 901, name: 'Rosa Bruni', ...relative }, { id: 902, name: 'Aldo Bruni', ...relative, isDead: true }] } });
    const born = (iso: string) => dayFromIso(iso);
    FakeWorker.answers.faces = [[TREE.rootId, 'x', 'f', born('1996-05-26'), null], [BRUNO.id, 'x', 'm', born('1999-05-25'), null], [NINA.id, 'x', 'f', born('2030-07-01'), null], [LEO.id, 'x', 'm', born('2023-01-10'), null], [950_000_007, 'x', 'f', born('2041-05-12'), null], [901, 'x', 'f', born('1966-12-01'), null], [902, 'x', 'm', born('1960-06-01'), null]];
    FakeWorker.answers.news = { total: 1, rows: FAMILY_TOLD.filter(({ kind }) => kind === 'cameOfAge') };
    await play();
    expect(within(screen.getByTestId('family-doing')).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Bruno CostaAmministratore delegato, Alfa.', 'Leo BruniVa alla scuola pubblica. Impara anche da Lia Sala.', 'Nina BruniVa alla scuola privata.', 'Zoe BruniÈ ancora presto per la scuola.',
    ]);
    expect(within(screen.getByTestId('family-birthdays')).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Bruno Costacompie 42 anni25 mag 2041, oggi', 'Anna Brunicompi 45 anni26 mag 2041, domani', 'Nina Brunicompie 11 anni1 lug 2041, fra 37 giorni',
    ]);
    expect(screen.getByTestId('family-happened').textContent).toContain('Leo Bruni ha diciotto anni.');
  });

  test('with none that is near the next birthday is told, and one of the 29 of February comes every year', () => {
    const day = dayFromIso, one = (id: number, iso: string) => ({ id, name: `${id}`, ...nextBirthday(day(iso), day('2041-01-10')) });
    expect(nearBirthdays([one(1, '2000-12-01'), one(2, '2000-08-01')], day('2041-01-10')).map(({ id, turns }) => [id, turns])).toEqual([[2, 41]]);
    expect(isoFromDay(nextBirthday(day('2020-02-29'), day('2041-01-10')).day)).toBe('2041-02-28');
    // Who was born today has a year to wait for the first.
    expect(nextBirthday(day('2041-01-10'), day('2041-01-10'))).toEqual({ day: day('2042-01-10'), turns: 1 });
  });

  test('in a game begun before characters it leads to the choice of one', async () => {
    FakeWorker.answers.family = null;
    FakeWorker.answers.character = character({ choose: { pairs: [['leale', 'ambizioso']], howMany: [1, 2] } });
    await play();
    expect(screen.getByTestId('family-choose').textContent).toContain('scegli prima il tuo personaggio');
    expect(screen.queryByRole('tab')).toBeNull();
  });
});

describe('the tree', () => {
  const card = (name: RegExp) => within(screen.getByTestId('family-tree')).getByRole('button', { name });
  const here = () => document.activeElement!.getAttribute('aria-label')!;
  const press = async (key: string) => { await act(async () => fireEvent.keyDown(document.activeElement!, { key })); await settle(); return here(); };
  async function openTree() {
    const w = await play();
    await click(button('Albero'));
    return w;
  }

  test('the tree is walked with the arrows alone', async () => {
    await openTree();
    act(() => card(/^Anna Bruni, Tu/).focus());
    expect(await press('ArrowUp')).toMatch(/^Rosa Bruni, madre|^Aldo Bruni, padre/);
    expect(await press('ArrowDown')).toMatch(/^Anna Bruni/);
    expect(await press('ArrowRight')).toMatch(/^Bruno Costa, marito/);
    expect(await press('ArrowDown')).toMatch(/^Nina Bruni, figlia/);
    expect(await press('ArrowLeft')).toMatch(/^Leo Bruni, figlio/);
    // At the end of a row, and below the last, one stays.
    expect(await press('ArrowLeft')).toMatch(/^Leo/);
    expect(await press('ArrowDown')).toMatch(/^Leo/);
  });

  test('a branch opens where the arrows go, and closes', async () => {
    const ugo = TREE.nodes.find(({ relation }) => relation === 'former')!;
    const branch = { rootId: ugo.id, nodes: [{ ...ugo, hasMore: false, parents: [77] }, { ...ugo, id: 77, name: 'Remo Prati', generation: 1, relation: 'relative', parents: [], partners: [], hasMore: false }] };
    const w = await openTree();
    act(() => card(/^Ugo Prati, ex marito.*ha altri parenti/).focus());
    FakeWorker.answers.tree = branch;
    expect(await press('ArrowUp')).toMatch(/^Remo Prati, parente/);
    expect(w.posted.some((m) => m.t === 'query' && m.q === 'tree' && m.args[0] === ugo.id)).toBe(true);
    await press('ArrowDown');
    await click(button('Chiudi il ramo'));
    expect(screen.queryByRole('button', { name: /^Remo Prati/ })).toBeNull();
  });

  test('from anybody to their card and to their own tree, and back', async () => {
    const w = await openTree();
    act(() => card(/^Aldo Bruni, padre/).focus());
    const foot = within(screen.getByTestId('tree-chosen'));
    expect(foot.getByRole('link', { name: 'Apri la scheda' }).getAttribute('href')).toBe('#/persona/902');
    FakeWorker.answers.tree = { ...TREE, rootId: 902 };
    await click(foot.getByRole('button', { name: 'Il suo albero' }));
    expect(w.posted.flatMap((m) => (m.t === 'query' && m.q === 'tree' ? [m.args[0]] : [])).at(-1)).toBe(902);
    expect(screen.getByText('L’albero di Aldo Bruni')).toBeTruthy();
    await click(button('Torna al tuo albero'));
    expect(w.posted.flatMap((m) => (m.t === 'query' && m.q === 'tree' ? [m.args[0]] : [])).at(-1)).toBe(TREE.rootId);
  });

  test('five hundred people open in 100 ms, and only those on show are drawn', async () => {
    FakeWorker.answers.tree = treeOf(500);
    FakeWorker.answers.character = { ...character(), id: 1, choose: null };
    await play();
    const start = performance.now();
    await click(button('Albero'));
    const took = performance.now() - start;
    const drawn = screen.getByTestId('family-tree').querySelectorAll('.tree-card').length;
    expect(drawn).toBeGreaterThan(4);
    expect(drawn).toBeLessThan(120);
    // A hundred in a browser; jsdom on a busy machine is given more, and would take some seconds with them all.
    expect(took).toBeLessThan(1_000);
  });

  test('the dead are told by their years', async () => {
    await openTree();
    expect(card(/^Aldo Bruni, padre, \d{4}–2036/).className).toContain('dead');
  });

  test('every relation has a word, for both sexes', () => {
    for (const words of Object.values(relations)) for (const word of [words.m, words.f]) expect(word).toMatch(/^[a-z ]+$/);
  });

  test('branches join whatever the order they come in, and once only', () => {
    const one = (id: number, generation: number, parents: number[] = []) => ({ ...FOUR_BY_SIX.nodes[0]!, id, generation, parents, partners: [], hasMore: true });
    const tree = { rootId: 1, nodes: [one(1, 0)] }, up = { rootId: 1, nodes: [one(1, 0, [2]), one(2, 1)] }, more = { rootId: 2, nodes: [one(2, 0, [3]), one(3, 1), one(1, -1, [2])] };
    for (const branches of [[up, more], [more, up]]) {
      const all = joinBranches(tree, branches);
      expect(all.map(({ id, generation, parents, hasMore }) => [id, generation, parents, hasMore]).sort()).toEqual([[1, 0, [2], false], [2, 1, [3], false], [3, 2, [], true]]);
    }
  });
});

describe('what leads there', () => {
  test('the menu counts what waits, and the decisions send home', async () => {
    FakeWorker.answers.decisions = {
      open: [], board: [], asked: [], recent: [], rounds: [], setbacks: [], challenges: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true, life: [],
    };
    await play('decisions');
    const nav = within(screen.getByRole('navigation'));
    expect(nav.getByRole('link', { name: /^Famiglia/ }).textContent).toBe('Famiglia4');
    expect(nav.getByRole('link', { name: /^Decisioni/ }).textContent).toBe('Decisioni');
    await click(within(screen.getByTestId('family-waiting')).getByRole('link', { name: 'Vai alla famiglia' }));
    expect(useStore.getState().screen).toBe('family');
  });

  test('the tree of somebody opens from their card', async () => {
    await play('family', { personId: 902 });
    expect(button('Albero').getAttribute('aria-pressed')).toBe('true');
  });
});
