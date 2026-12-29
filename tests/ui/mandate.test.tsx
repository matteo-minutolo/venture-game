// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { POWERS } from '../../src/engine/types';
import type { CommandResult, PowerBlock } from '../../src/engine/types';
import type { CandidateView, CompanyView } from '../../src/engine/viewTypes';
import { mandate as text } from '../../src/i18n/mandate';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { useStore } from '../../src/ui/store';
import { exec, RULES, ability, answerAll, companyView, fakeClient, giveSize, governance, motion, position, round, settle } from './helpers';
import { CAREER } from './samples/career';
import { COMPANY_FROM_INSIDE } from './samples/company';
import { ITEM_FOR_CHAIR } from './samples/motion';
import { COMPANY_AS_FINANCE, COMPANY_LED } from './samples/mandate';

// One of them draws the page once for each reason.
vi.setConfig({ testTimeout: 30_000 });

const initial = useStore.getState();
beforeEach(() => giveSize(400));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const every = (block: PowerBlock | null) => Object.fromEntries(POWERS.map((power) => [power, block])) as NonNullable<CompanyView['mandate']>;
const free = every(null);
const board = governance().board!;
/** Alfa, worth € 10 a share, led by the player, who holds a fifth of it; everything can be done. */
const LED: CompanyView = {
  ...COMPANY_LED, row: { ...COMPANY_LED.row!, myStake: 0.2 }, mandate: free, delegation: { hiring: true, funding: true }, position: position({ shares: 20_000 }),
  profitY: { low: 100_000_00, high: 100_000_00, exact: true }, cash: { low: 400_000_00, high: 400_000_00, exact: true },
};
const ALONE: CompanyView = { ...LED, governance: governance({ board: null }) };
const SEVEN: CandidateView[] = Array.from({ length: 7 }, (_, i) => ({
  person: { id: 501 + i, name: `Persona ${i + 1}`, fameStars: 1 }, age: 40 + i, ability: ability('operations', { at: 2.5, upTo: 4 }), payM: (8_000 + i) * 100, post: null,
}));

async function page(view: CompanyView, answers: CommandResult[] = [], more: Record<string, unknown> = {}) {
  const client = fakeClient(answers);
  render(<CompanyPage id={20} />);
  await answerAll(client.asked, {
    company: view, rules: RULES, portfolio: [], candidates: SEVEN, news: { total: 0, rows: [] },
    career: { ...CAREER, posts: [{ companyId: 20, companyName: 'Alfa', kind: 'cLevel', area: 'finance', sinceIso: '2029-01-01', attention: 50, payM: 0 }] }, ...more,
  });
  return client;
}
const desk = () => within(screen.getByTestId('mandate'));
const button = (name: string | RegExp) => desk().getByRole('button', { name }) as HTMLButtonElement;
const press = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string, value: string) => fireEvent.change(desk().getByLabelText(label), { target: { value } });
const confirm = async () => {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
  await settle();
};
const why = (b: HTMLElement) => document.getElementById(b.getAttribute('aria-describedby')!)!.textContent;
const clean = () => expect(document.body.textContent).not.toMatch(/[{}]|undefined|NaN/);

describe('who has the desk', () => {
  test('nobody without a post that decides: not who only sits on the board', async () => {
    await page(companyView({ governance: governance() }));
    expect(screen.queryByTestId('mandate')).toBeNull();
    cleanup();
    await page({ ...COMPANY_FROM_INSIDE, mandate: { ...every('boardDecides'), hire: 'noPost', delegate: 'noPost' } });
    expect(screen.queryByTestId('mandate')).toBeNull();
  });

  test('who leads it finds the desk first, and the rest of the page one press away', async () => {
    await page(LED);
    expect(desk().getByRole('heading', { level: 2 }).textContent).toBe('Guidi questa azienda');
    expect(screen.queryByTestId('governance')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'L’azienda' }));
    expect(screen.queryByTestId('mandate')).toBeNull();
    expect(screen.getByTestId('governance')).toBeTruthy();
    // Whoever leads does not ask for a course as a shareholder too.
    expect(screen.queryByTestId('course-control')).toBeNull();
    clean();
  });

  test('a head of finance may ask for capital and a dividend, and is told once who decides the rest', async () => {
    for (const rest of ['noPost', 'otherArea'] as const) {
      await page({ ...COMPANY_AS_FINANCE, mandate: { ...every(rest), round: null, dividend: null } });
      expect(desk().getByRole('heading', { level: 2 }).textContent).toBe('Il tuo incarico: Finanza');
      expect(desk().getAllByRole('button').map((b) => b.textContent)).toEqual(['Chiedi capitale', 'Proponi un dividendo']);
      expect(screen.getByTestId('mandate').textContent).toContain('Il resto lo decide chi guida l’azienda');
      expect(screen.getByTestId('governance')).toBeTruthy();
      cleanup();
    }
  });

  test('the head of another area has no command, and is told what they decide', async () => {
    await page({ ...COMPANY_AS_FINANCE, mandate: every('otherArea') });
    expect(desk().queryAllByRole('button')).toEqual([]);
    expect(screen.getByTestId('mandate').textContent).toContain('scegli tu che cosa fare');
  });
});

describe('what may not be done now', () => {
  test('is there, off, with the reason in words, whatever the reason', async () => {
    const commands = ['Cambia rotta', 'Chiedi capitale', 'Proponi un dividendo', 'Cerca un’azienda', 'Cerca un compratore', 'Proponi la borsa', 'Chiedi di cambiarlo'];
    const powers = ['course', 'round', 'dividend', 'purchase', 'seekSale', 'listing', 'ownPay'] as const;
    for (const block of Object.keys(text.block) as PowerBlock[]) {
      await page({ ...LED, mandate: { ...every(block), delegate: null } });
      commands.forEach((name, i) => {
        expect(button(name).disabled, `${name} ${block}`).toBe(true);
        const said = why(button(name));
        expect(said).toContain(text.blockOf[powers[i]!]?.[block] ?? text.block[block]);
      });
      clean();
      cleanup();
    }
  });
});

describe('who decides', () => {
  test('the board, the shareholders or the player, by what it is and who sits there', async () => {
    const leads = () => ['Cambia rotta', 'Chiedi capitale', 'Proponi un dividendo', 'Cerca un’azienda', 'Cerca un compratore', 'Proponi la borsa', 'Chiedi di cambiarlo']
      .map((name) => /Decidono i soci/.test(why(button(name))!) ? 'soci' : /Decide il consiglio/.test(why(button(name))!) ? 'consiglio' : /Decidi tu/.test(why(button(name))!) ? 'tu' : '?');
    await page(LED);
    expect(leads()).toEqual(['consiglio', 'consiglio', 'consiglio', 'consiglio', 'soci', 'soci', 'consiglio']);
    cleanup();
    await page({ ...ALONE, deciders: { ...LED.deciders!, course: 'leader', round: 'leader', dividend: 'leader', purchase: 'leader', ownPay: 'leader' } });
    expect(leads()).toEqual(['tu', 'tu', 'tu', 'tu', 'soci', 'soci', 'tu']);
    cleanup();
    // A board where nobody sits: the course is theirs, and money is for the shareholders.
    await page({ ...LED, governance: governance({ board: { ...board, seats: [] } }), mandate: { ...free, purchase: 'boardDecides', ownPay: 'boardDecides' }, deciders: { ...LED.deciders!, course: 'leader', round: 'shareholders', dividend: 'shareholders' } });
    expect(leads().slice(0, 3)).toEqual(['tu', 'soci', 'soci']);
  });

  test('a head of finance never decides alone', async () => {
    await page({ ...COMPANY_AS_FINANCE, deciders: { ...COMPANY_AS_FINANCE.deciders!, round: 'shareholders' }, mandate: { ...every('otherArea'), round: null, dividend: null }, governance: governance({ board: null }) });
    expect(why(button('Chiedi capitale'))).toContain('Decidono i soci');
  });
});

describe('what is asked for from the desk', () => {
  test('is not proposed a second time as a vote', async () => {
    const asks = () => within(screen.getByTestId('propose-vote')).getAllByRole('button').length;
    await page({ ...LED, delegation: null, mandate: null });
    const all = asks();
    cleanup();
    await page(LED);
    // The desk has its own: a dividend, and somebody to buy the company.
    expect(asks()).toBe(all - 2);
    expect(button('Proponi un dividendo')).toBeTruthy();
    expect(button('Cerca un compratore')).toBeTruthy();
  });
});

describe('what the board has on its table', () => {
  const item = { companyId: 20, companyName: 'Alfa', motionId: 70, kind: 'dividend', summary: { total: 5_000_000_00 }, meetingIso: '2030-04-01' } as const;
  test('stands by the power it is about, with its figures and its day, and nowhere else', async () => {
    await page({ ...LED, agenda: [item, { ...item, motionId: 71, kind: 'course', summary: { course: 'growth' }, meetingIso: null }] });
    const rows = [...screen.getByTestId('mandate').querySelectorAll('.on-agenda')].map((p) => [p.closest('li')!.querySelector('h3')!.textContent, p.textContent!.replace(/\s/g, ' ')]);
    expect(rows).toEqual([
      ['Rotta', 'In agenda: rotta «Crescita». Il consiglio lo sta votando.'],
      ['Dividendo', 'In agenda: € 5.000.000. Il consiglio ne discute il 1 apr 2030.'],
    ]);
    clean();
  });

  test('is told also to who sits there and has a vote: what they asked for, and when it is discussed', async () => {
    const asked = motion({
      kind: 'capitalIncrease', body: 'board', waitsForMeeting: true, votingFromIso: '2030-04-01', summary: { targetAmount: 100_000_00, pricePerShare: 9_50 },
    });
    await page({ ...LED, mandate: { ...free, round: 'pending' }, openMotions: [asked] });
    const row = button('Chiedi capitale').closest('li')!.textContent!.replace(/\s/g, ' ');
    expect(row).toContain('Il consiglio ha già una richiesta di questo tipo.');
    expect(row).toContain('In agenda: € 100.000, a € 9,50 per azione. Il consiglio ne discute il 1 apr 2030.');
    clean();
  });
});

describe('the team', () => {
  test('compares at most five candidates: ability, reach, age and pay', async () => {
    const { commands, asked } = await page(LED);
    expect(asked.some(({ q }) => q === 'candidates')).toBe(false);
    press('Scegli chi assumere: Operazioni');
    expect(asked.find(({ q }) => q === 'candidates')!.args).toEqual([20, 'operations']);
    await answerAll(asked, { candidates: SEVEN });
    const table = within(desk().getByRole('table'));
    expect(table.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Persona', 'Età', 'Capacità', 'Compenso al mese', 'Scelta']);
    const rows = table.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(5);
    expect(rows[0]!.textContent).toMatch(/Persona 1.*40.*2,5 su 5, può arrivare a 4.*8\.000/s);
    fireEvent.click(table.getByRole('button', { name: 'Assumi: Persona 2' }));
    await confirm();
    expect(commands).toEqual([{ c: 'hireExec', companyId: 20, area: 'operations', personId: 502 }]);
    expect(desk().getByRole('status').textContent).toContain('Persona 2 lavora ora');
    expect(desk().queryByRole('table')).toBeNull();
    clean();
  });

  test('to hire it takes the months of expenses that the rules of the game say', async () => {
    await page({ ...LED, mandate: { ...free, hire: 'hireMonths' } }, [], { rules: { ...RULES, hireMonths: 7 } });
    expect(screen.getByTestId('mandate').textContent).toContain('Per assumere servono in cassa soldi per 7 mesi di spese, e ora bastano per meno.');
  });

  test('says when nobody would come, and why nobody can be hired', async () => {
    const { asked } = await page(LED);
    press('Scegli chi assumere: Prodotto');
    await answerAll(asked, { candidates: [] });
    expect(screen.getByTestId('mandate').textContent).toContain('nessuno è disposto a venire');
    cleanup();
    await page({ ...LED, mandate: { ...free, hire: 'noCash' } });
    expect(button('Scegli chi assumere: Prodotto').disabled).toBe(true);
    expect(why(button('Scegli chi assumere: Prodotto'))).toContain('non ha abbastanza soldi per pagare');
  });

  test('somebody is sent away after a question that says what comes of it', async () => {
    const { commands } = await page(LED);
    press('Manda via: Lia Sala');
    expect(screen.getByRole('dialog').textContent).toContain('Finché resta vuoto lo copri tu');
    await confirm();
    expect(commands).toEqual([{ c: 'dismissExec', companyId: 20, area: 'finance' }]);
  });

  test.each([[undefined, 'Lia Sala se la prenderà con te.'], [true as const, 'Lia Sala non ha fatto male il suo lavoro: non te lo perdonerà.']])(
    'before somebody is sent away it says how they will take it, and warns when it is without cause (%s)', async (noCause, said) => {
      await page({ ...LED, governance: governance({ execs: { ...LED.governance!.execs, finance: exec(noCause && { noCause }) } }) }, [], { character: { choose: null } });
      press('Manda via: Lia Sala');
      expect(screen.getByRole('dialog').textContent).toContain(said);
      expect(screen.getByRole('dialog').textContent).not.toContain(noCause ? 'se la prenderà' : 'perdonerà');
    },
  );

  test('hiring and raising capital can be left to the company, and taken back', async () => {
    const { commands } = await page({ ...LED, delegation: { hiring: true, funding: false } });
    const [hiring, funding] = [/assuma e mandi via da sola/, /chieda capitale da sola/].map((name) => desk().getByRole('checkbox', { name }) as HTMLInputElement);
    expect([hiring!.checked, funding!.checked]).toEqual([true, false]);
    fireEvent.click(hiring!);
    fireEvent.click(funding!);
    await settle();
    expect(commands).toEqual([
      { c: 'setDelegation', companyId: 20, what: 'hiring', on: false }, { c: 'setDelegation', companyId: 20, what: 'funding', on: true },
    ]);
  });
});

describe('what they ask for', () => {
  test('one form at a time, and it can be closed', async () => {
    await page(LED);
    press('Chiedi capitale');
    expect(desk().getByLabelText('Prezzo per azione')).toBeTruthy();
    press('Proponi un dividendo');
    expect(desk().queryByLabelText('Prezzo per azione')).toBeNull();
    expect(button('Chiudi').getAttribute('aria-expanded')).toBe('true');
    press('Chiudi');
    expect(desk().queryByRole('group', { name: 'Parte dell’utile da distribuire' })).toBeNull();
  });

  test('another course', async () => {
    const { commands } = await page(LED);
    press('Cambia rotta');
    press('Passa a «Crescita»');
    expect(screen.getByRole('dialog').textContent).toContain('spende di più per crescere in fretta');
    await confirm();
    expect(commands).toEqual([{ c: 'setCourse', companyId: 20, course: 'growth' }]);
    expect(desk().getByRole('status').textContent).toContain('il consiglio ne discuterà');
  });

  test('capital: their own estimate, the price next to it, what it costs, and the limit of a cheap one', async () => {
    const { commands } = await page(LED);
    press('Chiedi capitale');
    const form = () => screen.getByTestId('mandate').textContent!;
    // Told before anything is written: how much may be asked for, at what price, and what they think a share is worth.
    expect(form().replace(/\s/g, ' ')).toContain('da € 8 a € 16');
    expect(form()).toMatch(/La tua stima di oggi: .*9,00–11,00/);
    type('Quanto raccogliere', '100.000');
    type('Prezzo per azione', '8');
    expect(form()).toContain('sotto la tua stima');
    expect(form()).toContain('Potrai comprare solo la tua parte');
    // Inside their estimate and below its middle: one sentence, which says both.
    type('Prezzo per azione', '9,50');
    expect(form()).toContain('nella tua stima, ma sotto la metà');
    expect(form()).toContain('potrai comprare solo la tua parte');
    expect(form()).not.toContain('in linea con la tua stima');
    type('Prezzo per azione', '10');
    expect(form()).toContain('in linea con la tua stima');
    expect(form()).not.toMatch(/potrai comprare solo la tua parte/i);
    // 10,000 new shares beside 100,000.
    expect(form()).toMatch(/Nuove azioni\s*10\.000/);
    expect(form()).toMatch(/9,1%/);
    type('Prezzo per azione', '12');
    expect(form()).toContain('sopra la tua stima');
    press('Continua');
    await confirm();
    expect(commands).toEqual([{ c: 'askRound', companyId: 20, targetAmount: 100_000_00, pricePerShare: 12_00 }]);
    clean();
  });

  test('capital starts from what the company would ask for by itself, near their estimate, and says what more would cost', async () => {
    const { commands } = await page(LED);
    press('Chiedi capitale');
    expect(['Quanto raccogliere', 'Prezzo per azione'].map((label) => (desk().getByLabelText(label) as HTMLInputElement).value)).toEqual(['400.000', '10']);
    const text = screen.getByTestId('mandate').textContent!;
    expect(text).toContain('Le aziende chiedono di solito quanto basta per circa 20 mesi, a un prezzo vicino alla stima. Più chiedi e più alto è il prezzo, più è facile che nessuno risponda: dopo un no passano 90 giorni.');
    expect(text).toContain('in linea con la tua stima');
    press('Continua');
    await confirm();
    expect(commands).toEqual([{ c: 'askRound', companyId: 20, targetAmount: 400_000_00, pricePerShare: 10_00 }]);
  });

  const BY_AMOUNT = {
    ...LED, sharesOutstanding: 10_000, row: { ...LED.row!, valuation: { low: 52_300_00, high: 60_300_00, exact: false } },
    // At most 30% to whoever invests, and not more than what it counts for.
    roundTerms: {
      ...LED.roundTerms!, usual: undefined, estimate: 5_61, minPrice: 21_08, maxPrice: 21_08, minTarget: 20_000_00, maxTarget: 90_327_80,
      byAmount: { least: 4_49, before: 21_08 * 10_000, shares: 10_000, newMost: 4_285, partMost: 0.3 },
    },
  };

  test('capital for an idea: the price follows the amount, and where it is only one it is written already', async () => {
    const { commands } = await page(BY_AMOUNT);
    press('Chiedi capitale');
    const form = () => screen.getByTestId('mandate').textContent!.replace(/\s/g, ' ');
    expect(form()).toContain('Scrivi prima quanto raccogliere');
    expect(form()).not.toContain('Le aziende chiedono di solito');
    expect(desk().queryByLabelText('Prezzo per azione')).toBeNull();
    type('Quanto raccogliere', '90.327');
    expect(form()).toContain('Il prezzo è € 21,08 per azione.');
    expect(form()).toContain('chi investe avrebbe più del 30% dell’azienda');
    expect(form()).toContain('È più della tua stima di oggi');
    expect(form()).not.toContain('più difficile trovare i soldi');
    press('Continua');
    await confirm();
    expect(commands).toEqual([{ c: 'askRound', companyId: 20, targetAmount: 90_327_00, pricePerShare: 21_08 }]);
  });

  test('capital for an idea: less money for less of the company, from the most they pay, and what a lower price means', async () => {
    await page({ ...BY_AMOUNT, roundTerms: { ...BY_AMOUNT.roundTerms, estimate: 25_00, byAmount: { ...BY_AMOUNT.roundTerms.byAmount, least: 20_00 } }, row: { ...LED.row!, valuation: { low: 230_000_00, high: 270_000_00, exact: false } } });
    press('Chiedi capitale');
    const form = () => screen.getByTestId('mandate').textContent!.replace(/\s/g, ' ');
    type('Quanto raccogliere', '30.000');
    expect((desk().getByLabelText('Prezzo per azione') as HTMLInputElement).value).toBe('21,08');
    expect(form()).toContain('Chi investe paga fino a € 21,08 per azione, qualunque cifra chiedi: se chiedi meno soldi, cedi una parte più piccola.');
    // More than their part would take a price that nobody pays.
    expect(form()).toContain('Per comprarne di più dovresti chiedere almeno € 25, ma oggi chi investe non paga più di € 21,08.');
    expect(form()).not.toContain('Per comprare più della tua parte chiedi');
  });

  test('capital already being voted on: it says where to vote', async () => {
    const vote = { ...ITEM_FOR_CHAIR, kind: 'capitalIncrease' as const, body: 'assembly' as const, status: 'open' as const, waitsForMeeting: false };
    await page({ ...LED, mandate: { ...LED.mandate!, round: 'pending' }, openMotions: [vote] });
    expect(button('Chiedi capitale').closest('li')!.textContent).toContain('lo trovi in questa pagina');
  });

  test('with cash for less than six months the board votes at once, and it is said before and after', async () => {
    await page({ ...LED, roundTerms: { ...LED.roundTerms!, isUrgent: true } });
    expect(button('Chiedi capitale').closest('li')!.textContent).toContain('vota subito: i soldi bastano per meno di sei mesi');
    press('Chiedi capitale');
    type('Quanto raccogliere', '100.000');
    type('Prezzo per azione', '10');
    press('Continua');
    await confirm();
    expect(desk().getByRole('status').textContent).toContain('il consiglio vota da subito');
  });

  test('a figure out of the limits says how to come back in', async () => {
    await page(LED, [{ ok: false, error: 'outOfRange' }]);
    press('Chiedi capitale');
    type('Quanto raccogliere', '100.000');
    type('Prezzo per azione', '90');
    expect(desk().getByRole('alert').textContent!.replace(/\s/g, ' ')).toBe('Deve stare tra € 8 e € 16.');
    expect(button('Continua').disabled).toBe(true);
    // What is within them may be so no more by the time it is asked for.
    type('Prezzo per azione', '15');
    press('Continua');
    await confirm();
    expect(within(screen.getByRole('dialog')).getByRole('alert').textContent).toContain('avvicinali alla tua stima');
  });

  test('a dividend: what goes out, and what comes to them', async () => {
    const { commands } = await page(LED);
    press('Proponi un dividendo');
    press('metà');
    expect(screen.getByTestId('mandate').textContent).toMatch(/50\.000.*10\.000/s);
    press('Continua');
    expect(screen.getByRole('dialog').textContent).toContain('metà dell’utile');
    await confirm();
    expect(commands).toEqual([{ c: 'askDividend', companyId: 20, payout: 0.5 }]);
  });

  test('a purchase: only possible targets, never one the player has shares of', async () => {
    const { commands, asked } = await page(LED);
    press('Cerca un’azienda');
    const { args } = asked.find(({ q }) => q === 'purchaseTargets')!;
    expect(args.slice(0, 3)).toEqual([20, '', 200]);
    const row = { ...companyView().row!, stage: 'early' as const };
    await answerAll(asked, { purchaseTargets: { total: 3, rows: [
      { row: { ...row, id: 40, name: 'Gamma' }, canPay: true, block: null, feud: { names: ['Capobianco'], isSure: false, tie: null, years: 15 } },
      { row: { ...row, id: 30, name: 'Beta', myStake: 0.1 }, canPay: true, block: 'conflict' },
      { row: { ...row, id: 41, name: 'Delta' }, canPay: false, block: 'noCash' },
    ] } });
    const radios = desk().getAllByRole('radio') as HTMLInputElement[];
    expect(radios.map((r) => [r.parentElement!.textContent!.includes('Beta'), r.disabled])).toEqual([[false, false], [true, true], [false, false]]);
    expect(radios[2]!.parentElement!.textContent).toContain('costa più di quanto c’è in cassa');
    expect(screen.getByTestId('mandate').textContent).toContain('non puoi farla comprare');
    fireEvent.click(radios[0]!);
    press('Continua');
    // A family with a part of it may take offence: it is said before it is asked.
    expect(screen.getByRole('dialog').querySelector('.dialog-warning')!.textContent).toContain('Ne hanno una parte i Capobianco. Se votano contro e la vendita passa lo stesso, le vostre famiglie entrano in lite');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Annulla' }));
    press('30%');
    press('Continua');
    expect(screen.getByRole('dialog').textContent).toContain('Gamma');
    await confirm();
    expect(commands).toEqual([{ c: 'askPurchase', companyId: 20, targetId: 40, premiumPermille: 300 }]);
    clean();
  });

  test('a sale and the exchange go to the shareholders, after a question', async () => {
    const { commands } = await page(LED);
    press('Cerca un compratore');
    expect(screen.getByRole('dialog').textContent).toContain('perdi il tuo incarico');
    await confirm();
    press('Proponi la borsa');
    await confirm();
    expect(commands).toEqual([{ c: 'askShareholders', companyId: 20, kind: 'seekSale' }, { c: 'askShareholders', companyId: 20, kind: 'ipo' }]);
  });

  test('their own pay', async () => {
    const { commands } = await page(LED);
    expect(screen.getByTestId('mandate').textContent).toMatch(/Oggi €\s15\.000 al mese/);
    press('Chiedi di cambiarlo');
    type('Nuovo compenso al mese', '16.000');
    press('Continua');
    await confirm();
    expect(commands).toEqual([{ c: 'askOwnPay', companyId: 20, payM: 16_000_00 }]);
  });
});

test('who has asked for a cheap price is told why they may only take their part', async () => {
  const open = round({ most: 2_000_00, myPreemption: 2_000_00, myShares: 20_000 });
  await page({ ...LED, openRound: open });
  const action = screen.getByTestId('action-panel');
  expect(action.textContent).toContain('Il prezzo lo hai chiesto tu');
  fireEvent.change(within(action).getByLabelText('Importo'), { target: { value: '3.000' } });
  expect(within(action).getByRole('alert').textContent).toContain('Il prezzo di questo aumento lo hai chiesto tu');
  cleanup();
  await page({ ...LED, openRound: { ...open, most: 0, myPreemption: 0, myShares: 0 } });
  expect((within(screen.getByTestId('action-panel')).getByRole('button', { name: 'Sottoscrivi' }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByTestId('action-panel').textContent).toContain('nemmeno un’azione');
});
