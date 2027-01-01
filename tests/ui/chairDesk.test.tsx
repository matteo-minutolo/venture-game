// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CommandResult } from '../../src/engine/types';
import type { ChairStanding, CompanyView, DecisionsView, MotionView, SeatView } from '../../src/engine/viewTypes';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { Deals } from '../../src/ui/screens/Deals';
import { Decisions } from '../../src/ui/screens/Decisions';
import { useStore } from '../../src/ui/store';
import { RULES, answerAll, companyView, fakeClient, giveSize, governance, motion, position, round, seat, settle } from './helpers';
import { CANDIDATES, CAREER } from './samples/career';
import { POST_PREVIEW } from './samples/jobs';
import { COMPANY_BLOCKED, COMPANY_BLOCKED_AT_RISK, COMPANY_BLOCKED_BY_ITEM, COMPANY_FROM_INSIDE } from './samples/company';
import { ITEM_FOR_CHAIR, PROTECTED_ITEM } from './samples/motion';

const initial = useStore.getState();
beforeEach(() => giveSize(400));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const PAY: MotionView = {
  ...ITEM_FOR_CHAIR, id: 12, kind: 'dividend', summary: { total: 50_000_00, perShare: 50, myGross: 10_000_00 },
  deferred: true, deferral: { available: false, reason: 'alreadyDeferred' },
};
const LATER: MotionView = { ...ITEM_FOR_CHAIR, id: 14, kind: 'ceoPay', votingFromIso: '2027-07-01', deadlineIso: '2027-07-15' };
const yes = { available: true, reason: null, threshold: 'simple' } as const;

/** Alfa as Anna Bruni sees it from her own seat there; `me` null for who has none. */
function alfa(me: Partial<SeatView> | null, change: Partial<CompanyView> = {}, vacant = 0, standing: ChairStanding = { available: true, reason: null }): CompanyView {
  const seats = [seat(300, 'Ugo Riva'), ...(me === null ? [] : [seat(1, 'Anna Bruni', { isMe: true, mine: true, ...me })])];
  const board = { size: 3, seats, blocs: { size: 3, founders: 1, investors: 1, independent: 1 - vacant, vacant, majority: 'none' as const }, mine: 1 };
  return companyView({
    ...(me !== null && { access: 'insider' as const }), governance: governance({ board, standing: me?.isMe === false || me === null || me.isChair ? null : standing }), position: position({ shares: 20_000 }),
    proposals: { ...companyView().proposals, replaceCeo: yes }, ...change,
  });
}

async function page(view: CompanyView, answers: CommandResult[] = []) {
  const client = fakeClient(answers);
  render(<CompanyPage id={20} />);
  await answerAll(client.asked, { company: view, rules: RULES, portfolio: [], candidates: CANDIDATES });
  return client;
}
const desk = () => within(screen.getByTestId('chair-desk'));
const confirm = async () => {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
  await settle();
};
const clean = () => expect(document.body.textContent).not.toMatch(/[{}]|undefined|NaN/);

describe('the desk of the Chair', () => {
  test('is for who sits there in person, and says so', async () => {
    await page(alfa(null));
    expect(screen.queryByTestId('chair-desk')).toBeNull();
    cleanup();
    await page(alfa({}));
    expect(desk().getByRole('heading', { level: 2 }).textContent).toBe('Il tuo posto in consiglio');
    expect(desk().queryByText('Ordine dei punti')).toBeNull();
    cleanup();
    await page(alfa({ isChair: true }));
    expect(desk().getByRole('heading', { level: 2 }).textContent).toBe('Il tavolo del Presidente');
    expect(desk().queryByRole('button', { name: 'Candidati alla presidenza' })).toBeNull();
    clean();
  });

  test('is not there for who only has somebody sitting in their right: only the seat they may take back', async () => {
    await page(alfa({ isMe: false }));
    expect(screen.queryByTestId('chair-desk')).toBeNull();
    expect(screen.getByTestId('seat-delegated')).toBeTruthy();
  });

  test('comes after a vote that is open now, and before the items that wait for their meeting', async () => {
    const sale = motion({ id: 30, kind: 'seekSale' });
    const { asked } = await page(alfa({ isChair: true }, { openMotions: [ITEM_FOR_CHAIR, sale] }));
    const order = ['open-motions', 'chair-desk', 'waiting-motions'].map((id) => screen.getByTestId(id));
    expect(order.slice(1).map((el, i) => order[i]!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)).toEqual([4, 4]);
    expect(order[0]!.textContent).not.toContain('Cambio di rotta');
    // What came of a vote is still told when no other can be cast.
    fireEvent.click(within(order[0]!).getByRole('button', { name: 'Contrario' }));
    await settle();
    await answerAll(asked, {
      company: alfa({ isChair: true }, { openMotions: [ITEM_FOR_CHAIR] }), portfolio: [], rules: RULES,
      decisions: {
        open: [], board: [], asked: [], rounds: [], recent: [{ ...sale, status: 'rejected' }], setbacks: [], challenges: [], life: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0, pauseOnOffers: true, pauseOnLife: true,
      },
    });
    expect(screen.queryByRole('button', { name: 'Contrario' })).toBeNull();
    expect(screen.getByTestId('open-motions').textContent).toContain('la votazione si è chiusa');
  });

  test('orders the items of one meeting, and only those', async () => {
    const { commands } = await page(alfa({ isChair: true }, { openMotions: [ITEM_FOR_CHAIR, PAY, LATER, motion({ id: 30, kind: 'seekSale' })] }));
    const items = desk().getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Cambio di rotta'), expect.stringContaining('Dividendo'), expect.stringContaining('Compenso'),
    ]);
    const up = desk().getByRole('button', { name: 'Sposta prima: Cambio di rotta' });
    expect(up.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(up);
    expect(commands).toEqual([]);
    // The one alone at its meeting has nothing to change places with.
    expect(within(items[2]!).queryAllByRole('button')).toEqual([]);
    fireEvent.click(desk().getByRole('button', { name: 'Sposta dopo: Cambio di rotta' }));
    await settle();
    expect(commands).toEqual([{ c: 'orderItems', companyId: 20, motionIds: [12, 9, 14] }]);
    expect(desk().getByRole('status').textContent).toContain('«Cambio di rotta» è ora il punto 2');
  });

  test('says why an order was not taken', async () => {
    await page(alfa({ isChair: true }, { openMotions: [ITEM_FOR_CHAIR, PAY] }), [{ ok: false, error: 'notAllowed' }]);
    fireEvent.click(desk().getByRole('button', { name: 'Sposta prima: Dividendo' }));
    await settle();
    expect(desk().getByRole('alert').textContent).toContain('l’ordine non si può cambiare');
  });

  test('puts an item off after asking, and says why the others cannot be', async () => {
    const { commands } = await page(alfa({ isChair: true }, { openMotions: [ITEM_FOR_CHAIR, PAY, PROTECTED_ITEM] }));
    const cards = screen.getAllByTestId('motion-card').map((card) => within(card));
    const buttons = cards.map((card) => card.getByRole('button', { name: /^Rinvia/ }) as HTMLButtonElement);
    expect(buttons.map((b) => b.disabled)).toEqual([false, true, true]);
    const why = (b: HTMLElement) => document.getElementById(b.getAttribute('aria-describedby')!)!.textContent;
    expect(why(buttons[1]!)).toContain('già stato rinviato');
    expect(why(buttons[2]!)).toContain('non si può rinviare');
    fireEvent.click(buttons[0]!);
    expect(screen.getByRole('dialog').textContent).toContain('una volta sola');
    await confirm();
    expect(commands).toEqual([{ c: 'deferItem', motionId: 9 }]);
  });

  test('shows who would lead the company, and proposes one of them by name', async () => {
    const { commands, asked } = await page(alfa({}));
    expect(asked.some(({ q }) => q === 'candidates')).toBe(false);
    fireEvent.click(desk().getByRole('button', { name: 'Vedi chi verrebbe a guidarla' }));
    expect(asked.find(({ q }) => q === 'candidates')!.args).toEqual([20, 'ceo']);
    await answerAll(asked, { candidates: CANDIDATES });
    const [first, second] = within(screen.getByTestId('candidates-ceo')).getAllByRole('listitem');
    expect(first!.textContent).toMatch(/Nora Galli.*48 anni.*Delta.*3,5 su 5, può arrivare a 4.*2,5 su 5.*14\.000/);
    expect(second!.textContent).toContain('senza incarichi');
    fireEvent.click(desk().getByRole('button', { name: 'Proponi: Nora Galli' }));
    expect(screen.getByRole('dialog').textContent).toContain('Nora Galli');
    await confirm();
    expect(commands).toEqual([{ c: 'proposeMotion', companyId: 20, kind: 'replaceCeo', personId: 501 }]);
    clean();
  });

  test('lets them put themself forward to lead it, saying what it takes', async () => {
    const { commands, asked } = await page(alfa({}));
    fireEvent.click(desk().getByRole('button', { name: 'Proponi te' }));
    await answerAll(asked, { jobPreview: POST_PREVIEW, career: CAREER });
    const said = screen.getByRole('dialog').textContent!;
    expect(said).toContain('il consiglio di Alfa voterà se affidarti la guida');
    expect(said).toContain('Attenzione che prende');
    await confirm();
    expect(commands).toEqual([{ c: 'proposeMotion', companyId: 20, kind: 'replaceCeo', personId: 1 }]);
    expect(desk().getByRole('status').textContent).toContain('Hai proposto te');
    clean();
  });

  test('says what was just done that day, not once the meeting has been held', async () => {
    await page(alfa({}));
    fireEvent.click(desk().getByRole('button', { name: 'Candidati alla presidenza' }));
    await confirm();
    expect(desk().getByRole('status').textContent).toContain('andrà al voto alla prossima riunione');
    act(() => useStore.setState(({ header }) => ({ header: { ...header!, day: header!.day + 1 } })));
    expect(desk().queryByRole('status')).toBeNull();
  });

  test('says when nobody would come, and why no successor can be proposed now', async () => {
    const { asked } = await page(alfa({}));
    fireEvent.click(desk().getByRole('button', { name: 'Vedi chi verrebbe a guidarla' }));
    await answerAll(asked, { candidates: [] });
    expect(desk().getByText(/Questo mese nessuno/)).toBeDefined();
    cleanup();
    // By what a director may do: what a shareholder with so little may not is another matter.
    const view = alfa({}, { proposals: { ...companyView().proposals, replaceCeo: { available: false, reason: 'belowThreshold', threshold: 'simple' } } });
    await page({ ...view, governance: { ...view.governance!, successor: { available: false, reason: 'cooldown' } } });
    const button = desk().getByRole('button', { name: 'Vedi chi verrebbe a guidarla' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(document.getElementById(button.getAttribute('aria-describedby')!)!.textContent).toContain('È troppo presto');
  });

  test('lets the Chair alone fill the free seat of an independent', async () => {
    const { commands, asked } = await page(alfa({ isChair: true }, {}, 1));
    fireEvent.click(desk().getByRole('button', { name: 'Vedi chi entrerebbe in consiglio' }));
    expect(asked.find(({ q }) => q === 'candidates')!.args).toEqual([20, 'director']);
    await answerAll(asked, { candidates: CANDIDATES });
    fireEvent.click(desk().getByRole('button', { name: 'Proponi: Tito Serra' }));
    await confirm();
    expect(commands).toEqual([{ c: 'proposeMotion', companyId: 20, kind: 'appointIndependent', personId: 502 }]);
    cleanup();
    await page(alfa({}, {}, 1));
    expect(desk().queryByRole('button', { name: 'Vedi chi entrerebbe in consiglio' })).toBeNull();
  });

  test('lets a director stand for Chair', async () => {
    const { commands } = await page(alfa({}), [{ ok: false, error: 'alreadyOpen' }, { ok: true }]);
    fireEvent.click(desk().getByRole('button', { name: 'Candidati alla presidenza' }));
    await confirm();
    // An election begun while the dialog was open.
    expect(within(screen.getByRole('dialog')).getByRole('alert').textContent).toContain('deve già votare chi lo presiede');
    await confirm();
    expect(commands).toEqual([{ c: 'standForChair', companyId: 20 }, { c: 'standForChair', companyId: 20 }]);
    expect(desk().getByRole('status').textContent).toContain('candidatura');
  });

  test.each([
    ['alreadyOpen', 'deve già votare chi lo presiede'],
    ['cooldown', 'ti ha detto di no da poco'],
  ] as const)('says why a director cannot stand for Chair now: %s', async (reason, said) => {
    await page(alfa({}, {}, 0, { available: false, reason }));
    const button = desk().getByRole('button', { name: 'Candidati alla presidenza' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(document.getElementById(button.getAttribute('aria-describedby')!)!.textContent).toContain(said);
  });

  test('lets them leave the chair or the seat, saying what follows', async () => {
    const { commands } = await page(alfa({ isChair: true, kind: 'independent' }));
    fireEvent.click(desk().getByRole('button', { name: 'Lascia la presidenza' }));
    expect(screen.getByRole('dialog').textContent).toContain('resti nel consiglio');
    await confirm();
    fireEvent.click(desk().getByRole('button', { name: 'Lascia il consiglio' }));
    expect(screen.getByRole('dialog').textContent).toMatch(/anche la presidenza.*resta libero/);
    await confirm();
    expect(commands).toEqual([{ c: 'leaveSeat', companyId: 20, what: 'chair' }, { c: 'leaveSeat', companyId: 20, what: 'seat' }]);
    cleanup();
    await page(alfa({}));
    expect(desk().queryByRole('button', { name: 'Lascia la presidenza' })).toBeNull();
    fireEvent.click(desk().getByRole('button', { name: 'Lascia il consiglio' }));
    expect(screen.getByRole('dialog').textContent).toContain('che vota sì a quello che chiedi tu e sul resto decide con la sua testa. Potrai riprenderlo di persona finché avrai le azioni che ti danno il posto, ma non prima dei voti della prossima riunione.');
  });

  test.each([
    ['private and safe', { block: null, open: null }, 'Potrai comprare e vendere le sue azioni quando vuoi.'],
    ['in the window', { block: null, open: { untilIso: '2027-01-30', againIso: '2027-04-01' } }, 'fino al 30 gen 2027, poi di nuovo dal 1 apr 2027'],
    ['out of it', { block: { why: 'quarter', left: true, dayIso: '2027-04-01', dayIs: 'exact' }, open: null }, 'Non potrai comprare o vendere le sue azioni fino al 1 apr 2027'],
    ['with an open item', { block: { why: 'item', left: true, dayIso: '2027-04-15', dayIs: 'latest' }, open: null }, /decisione aperta.*Al più tardi potrai farlo dal 15 apr 2027/],
    ['with a company at risk', { block: { why: 'atRisk', left: true, dayIso: '2027-04-15', dayIs: 'latest' }, open: null }, /superata da un’altra.*Al più tardi potrai farlo dal 15 apr 2027/],
    ['talked about', { block: { why: 'talk', left: true, dayIso: '2027-04-01', dayIs: 'exact' }, open: null }, /Si parla di te, e l’azienda ne perde clienti.*trimestrali\. Potrai farlo dal 1 apr 2027/],
    ['with a face that is talked about', { block: { why: 'talk', left: true, dayIso: '2027-04-01', dayIs: 'exact', said: 'face' }, open: null }, /Si parla male di chi fa pubblicità all’azienda.*trimestrali\. Potrai farlo dal 1 apr 2027/],
    ['after who was talked about', { block: { why: 'talk', left: true, dayIso: '2027-04-01', dayIs: 'exact', said: 'before' }, open: null }, /Si è parlato di chi c’era prima di te.*trimestrali\. Potrai farlo dal 1 apr 2027/],
    ['before they have answered', { block: { why: 'talk', left: true, dayIso: '2027-04-01', dayIs: 'exact', said: 'waits' }, open: null }, /può perdere clienti: finché non rispondi.*Se non perde niente, potrai farlo dopo avere risposto; se perde clienti, dopo i prossimi conti/],
    ['after a setback they knew of', { block: { why: 'setbackSettled', left: true, dayIso: '2027-04-01', dayIs: 'exact' }, open: null }, /imprevisto prima degli altri.*trimestrali\. Potrai farlo dal 1 apr 2027/],
    ['the same, with an open item', { block: { why: 'setbackSettled', left: true, dayIso: '2027-04-15', dayIs: 'latest' }, open: null }, /imprevisto prima degli altri.*Al più tardi potrai farlo dal 15 apr 2027/],
    ['with another post there', { block: { why: 'quarter', left: false, dayIso: '2027-04-01', dayIs: 'earliest' }, open: null }, 'Hai anche un altro incarico qui'],
  ] as const)('says before they leave whether they will be able to trade, and when: %s', async (_, ifSeatLeft, said) => {
    await page(alfa({}, { ifSeatLeft }));
    fireEvent.click(desk().getByRole('button', { name: 'Lascia il consiglio' }));
    expect(screen.getByRole('dialog').textContent).toMatch(typeof said === 'string' ? new RegExp(said) : said);
    clean();
  });

  test('does not ask who leads it who should', async () => {
    await page(alfa({}));
    expect(screen.getByTestId('chair-desk').textContent).toContain('Chi deve guidarla');
    cleanup();
    await page(alfa({}, { delegation: { hiring: true, funding: true } }));
    expect(screen.getByTestId('chair-desk').textContent).not.toMatch(/chi deve guidar/i);
  });

  test('tells who works there too that they go on seeing it from inside', async () => {
    const leaving = () => screen.getByRole('dialog').textContent;
    await page(alfa({}));
    fireEvent.click(desk().getByRole('button', { name: 'Lascia il consiglio' }));
    expect(leaving()).toContain('non vedrai più l’azienda da dentro');
    cleanup();
    await page(alfa({}, { delegation: { hiring: true, funding: true } }));
    fireEvent.click(desk().getByRole('button', { name: 'Lascia il consiglio' }));
    expect(leaving()).not.toContain('non vedrai più l’azienda da dentro');
  });

  test('keeps the keyboard at the desk once something has been done: on what is said of it', async () => {
    const { asked } = await page(alfa({}));
    fireEvent.click(desk().getByRole('button', { name: 'Vedi chi verrebbe a guidarla' }));
    await answerAll(asked, { candidates: CANDIDATES });
    const propose = desk().getByRole('button', { name: 'Proponi: Nora Galli' });
    propose.focus();
    fireEvent.click(propose);
    await confirm();
    expect(propose.isConnected).toBe(false);
    expect(document.activeElement).toBe(desk().getByRole('status'));
    cleanup();
    await page(alfa({}));
    // Coming to the page moves nothing.
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(desk().getByRole('button', { name: 'Lascia il consiglio' }));
    await confirm();
    expect(document.activeElement!.textContent).toBe('Hai lasciato il consiglio.');
  });

  test('orders the items from the decisions too, where the player chairs', async () => {
    const { asked, commands } = fakeClient();
    render(<Decisions />);
    const view: DecisionsView = {
      open: [], board: [ITEM_FOR_CHAIR, PAY, { ...PAY, id: 40, companyId: 30, companyName: 'Beta', deferral: null }], asked: [], agenda: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [],
      autoPauseOnDecision: true, pauseThreshold: 0, pauseOnOffers: true, pauseOnLife: true,
    };
    await answerAll(asked, { decisions: view, portfolio: [] });
    const agendas = screen.getAllByTestId('agenda');
    expect(agendas).toHaveLength(1);
    expect(agendas[0]!.textContent).toContain('Alfa');
    fireEvent.click(screen.getByRole('button', { name: 'Sposta prima: Dividendo' }));
    await act(async () => {});
    expect(commands).toEqual([{ c: 'orderItems', companyId: 20, motionIds: [12, 9] }]);
  });

  test('says who would take over, when the change of CEO names them', async () => {
    const named = { ...PROTECTED_ITEM, summary: { ...PROTECTED_ITEM.summary, successorId: 501, successorName: 'Nora Galli' } };
    await page(alfa({ isChair: true }, { openMotions: [named] }));
    const card = screen.getByTestId('motion-card');
    expect(card.textContent).toContain('al suo posto arriva Nora Galli');
    expect(card.textContent).not.toContain('non puoi scegliere');
  });
});

describe('the reserved picture', () => {
  test('is for who has a post there, in words', async () => {
    await page(COMPANY_FROM_INSIDE);
    const text = screen.getByTestId('inside-picture').textContent!;
    expect(text).toContain('Quadro riservato');
    expect(text).toContain('4 su 5 · stima molto buona');
    expect(text).toContain('Le vendite dovrebbero crescere');
    expect(text).toMatch(/Che cosa frena l’azienda.*le vendite/i);
    expect(text).toContain('Da fuori la stimano meno di quanto vedi tu');
    // Said once: the picture has it.
    expect(screen.getAllByText('Qualità')).toHaveLength(1);
    cleanup();
    await page(companyView());
    expect(screen.queryByTestId('inside-picture')).toBeNull();
  });

  test('says when nothing holds it back, and nothing of an opinion that no longer counts', async () => {
    await page({ ...COMPANY_FROM_INSIDE, inside: { ...COMPANY_FROM_INSIDE.inside!, brake: null, opinion: null } });
    const text = screen.getByTestId('inside-picture').textContent!;
    expect(text).toContain('niente in particolare');
    expect(text).not.toContain('Da fuori');
    clean();
  });
});

describe('the block on trades of who has a post', () => {
  const RULE = 'solo nei primi 30 giorni di ogni trimestre';
  const listed = (view: CompanyView): CompanyView =>
    ({ ...view, row: { ...view.row!, listed: true }, position: position({ shares: 100, buyableToday: 50, sellableToday: 50 }) });
  const panel = () => within(screen.getByTestId('action-panel'));
  const expectBlocked = (name: string, said: string) => {
    const button = panel().getByRole('button', { name }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(document.getElementById(button.getAttribute('aria-describedby')!)!.textContent).toContain(said);
    expect(panel().queryByRole('textbox')).toBeNull();
  };

  test('stops purchases and sales on the market, with the reason and the day before which it cannot end', async () => {
    await page(listed(COMPANY_BLOCKED));
    expectBlocked('Compra', RULE);
    expect(screen.getByTestId('trading-block').textContent).toMatch(/Non prima del 1 apr 2027.*decisioni aperte/);
    fireEvent.click(panel().getByRole('button', { name: 'Vendi azioni' }));
    expectBlocked('Vendi', RULE);
  });

  test('gives no day, and not the rule of the quarter, when nobody can say how long it lasts', async () => {
    await page(listed(COMPANY_BLOCKED_AT_RISK));
    expectBlocked('Compra', 'potrebbe essere superata');
    expect(screen.getByTestId('trading-block').textContent).not.toContain(RULE);
  });

  test('gives the reason of an open decision for what it is, and says what must happen first', async () => {
    await page(listed(COMPANY_BLOCKED_BY_ITEM));
    expectBlocked('Compra', 'Il consiglio ha una decisione aperta');
    expect(screen.getByTestId('trading-block').textContent).toContain('Potrai farlo quando sarà chiusa');
    expect(screen.getByTestId('trading-block').textContent).not.toMatch(/superata|\d{4}/);
  });

  test.each([
    ['quarter', '2027-04-01', 'exact', /Hai lasciato da poco.*Potrai farlo dal 1 apr 2027\./],
    ['item', '2027-04-15', 'latest', /Quando hai lasciato il tuo incarico.*Potrai farlo al più tardi dal 15 apr 2027\./],
    ['atRisk', '2027-04-15', 'latest', /Quando hai lasciato.*superata.*Potrai farlo al più tardi dal 15 apr 2027\./],
  ] as const)('tells who has left what is true of them: %s', async (why, dayIso, dayIs, said) => {
    await page(listed({ ...COMPANY_BLOCKED, tradingBlock: { why, left: true, dayIso, dayIs } }));
    expectBlocked('Compra', '');
    expect(screen.getByTestId('trading-block').textContent).toMatch(said);
    expect(screen.getByTestId('trading-block').textContent).not.toContain('Chi siede');
  });

  test.each([
    [undefined, /Si parla di te, e questa azienda ne perde clienti.*Potrai farlo dal 1 apr 2027\./], ['face', /Si parla male di chi fa pubblicità a questa azienda.*Potrai farlo dal 1 apr 2027\./],
    ['before', /Si è parlato di chi c’era prima di te, e questa azienda ne perde clienti.*Potrai farlo dal 1 apr 2027\./],
  ] as const)('tells who has left, and who came after, of what is said there: %s', async (said, words) => {
    await page(listed({ ...COMPANY_BLOCKED, tradingBlock: { why: 'talk', left: true, dayIso: '2027-04-01', dayIs: 'exact', ...(said !== undefined && { said }) } }));
    expectBlocked('Compra', '');
    expect(screen.getByTestId('trading-block').textContent).toMatch(words);
  });

  test('stops private deals and the rounds of a listed company, not what is already under way', async () => {
    const risky = { ...COMPANY_BLOCKED_AT_RISK, price: null };
    const sellers = [{ holderId: 300, name: 'Ugo Riva', shares: 5_000 }];
    await page({ ...risky, position: position({ shares: 100, sellers, listings: [{ id: 5, companyId: 20, companyName: 'Alfa', shares: 10, pricePerShare: 500, openedIso: '2027-01-01', mark: 500 } as never] }) });
    expectBlocked('Metti in vendita', 'potrebbe essere superata');
    expect(panel().getByRole('button', { name: 'Ritira' })).toBeDefined();
    fireEvent.click(panel().getByRole('button', { name: 'Offri a un socio' }));
    expectBlocked('Fai l’offerta', 'potrebbe essere superata');
    // What they may still do is said: an offer that comes to them can be taken.
    expect(screen.getByTestId('trading-block').textContent).toContain('Puoi accettare un’offerta che ti arriva.');
    expect(screen.getByTestId('trading-block').textContent).not.toContain('né venderne');
    cleanup();
    await page({ ...listed(COMPANY_BLOCKED), openRound: round({ most: 0 }) });
    expectBlocked('Sottoscrivi', RULE);
  });

  test('lets them take their part of a round and no more, and says so', async () => {
    const part = { myPreemption: 2_000_00, most: 2_000_00 };
    const { commands } = await page({ ...listed(COMPANY_BLOCKED), openRound: round(part) });
    const button = panel().getByRole('button', { name: 'Sottoscrivi' }) as HTMLButtonElement;
    const note = screen.getByTestId('trading-block').textContent!;
    expect(note).toContain(RULE);
    expect(note).toMatch(/Puoi però sottoscrivere la tua parte, fino a [^:]*2\.000/);
    const write = (value: string) => fireEvent.change(panel().getByLabelText('Importo'), { target: { value } });
    write('2.001');
    expect(panel().getByRole('alert').textContent).toContain('al massimo la tua parte');
    expect(button.disabled).toBe(true);
    write('2.000');
    fireEvent.click(button);
    expect(screen.getByRole('dialog').textContent).toContain('non potrai ritirare i soldi');
    await confirm();
    expect(commands).toEqual([{ c: 'subscribeRound', roundId: 5, amount: 2_000_00 }]);
    cleanup();
    // What is in already can be raised, not lowered; once it is all in, there is nothing to do.
    await page({ ...listed(COMPANY_BLOCKED), openRound: round({ ...part, myCommitment: 1_500_00 }) });
    write('1.000');
    expect(panel().getByRole('alert').textContent).toContain('non puoi ridurre');
    cleanup();
    await page({ ...listed(COMPANY_BLOCKED), openRound: round({ ...part, myCommitment: 2_000_00 }) });
    expectBlocked('Sottoscrivi', RULE);
  });

  test('says it among the decisions and in the list of what they have subscribed', async () => {
    const { asked } = fakeClient();
    render(<Decisions />);
    const rounds = [round({ myPreemption: 2_000_00, most: 2_000_00 })];
    await answerAll(asked, { decisions: { open: [], board: [], asked: [], recent: [], rounds, setbacks: [], challenges: [], life: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0, pauseOnOffers: true, pauseOnLife: true }, portfolio: [] });
    expect(screen.getByTestId('open-rounds').textContent).toContain('Per il tuo incarico ora non puoi sottoscrivere di più.');
    cleanup();
    const deals = fakeClient();
    act(() => useStore.setState({ dealsTab: 'subscriptions' }));
    render(<Deals />);
    const mySubscriptions = [round({ myCommitment: 1_000_00, most: 2_000_00 }), round({ id: 6, companyName: 'Beta', myCommitment: 1_000_00 })];
    await answerAll(deals.asked, { deals: { openRounds: [], mySubscriptions, myOffers: [], myListings: [], bids: [] }, rules: RULES });
    const [held, free] = screen.getAllByRole('button', { name: 'Ritira' }) as HTMLButtonElement[];
    expect([held!.disabled, free!.disabled]).toEqual([true, false]);
    expect(document.getElementById(held!.getAttribute('aria-describedby')!)!.textContent).toContain('Per un incarico');
  });

  test('keeps what was subscribed where it is, in the round of a private company too', async () => {
    const at = { ...COMPANY_BLOCKED_AT_RISK, price: null, position: position({}), openRound: round({ myCommitment: 50_000_00, most: 0 }) };
    await page(at);
    expectBlocked('Sottoscrivi', 'potrebbe essere superata');
    expect((panel().getByRole('button', { name: 'Ritira' }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    await page({ ...at, tradingBlock: null });
    expect((panel().getByRole('button', { name: 'Ritira' }) as HTMLButtonElement).disabled).toBe(false);
  });
});
