// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CommandResult } from '../../src/engine/types';
import type { CompanyView, DecisionsView, NewsView, OverviewView, SetbackView } from '../../src/engine/viewTypes';
import { setbackText } from '../../src/i18n/setbacks';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { Decisions } from '../../src/ui/screens/Decisions';
import { Overview } from '../../src/ui/screens/Overview';
import { useStore } from '../../src/ui/store';
import { RULES, answerAll, character, fakeClient, giveSize, motion, news, settle } from './helpers';
import { COMPANY_ANSWERING, COMPANY_AS_FINANCE, COMPANY_LED } from './samples/mandate';
import { COMPANY_FROM_INSIDE } from './samples/company';
import { CHALLENGE, SETBACK, SETBACK_LATE } from './samples/setbacks';

const initial = useStore.getState();
beforeEach(() => giveSize(400));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const words = (card: SetbackView) => setbackText(card.def, { company: card.companyName, executive: card.executive?.name })!;
const NO_DECISIONS: DecisionsView = {
  open: [], board: [], asked: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true,
};
const settled = (data: NewsView['data'], change: Partial<NewsView> = {}) =>
  news('setbackSettled', { id: -70, dateIso: '2026-12-31', data: { def: SETBACK.def, option: 1, result: 'good', by: 'player', ...data }, concernsPlayer: true, ...change });
const told = (...rows: NewsView[]) => ({ total: rows.length, rows });

async function decisions(change: Partial<DecisionsView>, rows: NewsView[] = [], answers: CommandResult[] = []) {
  const client = fakeClient(answers);
  render(<Decisions />);
  await answerAll(client.asked, { decisions: { ...NO_DECISIONS, ...change }, news: told(...rows), portfolio: [] });
  return client;
}
async function company(view: CompanyView, setbacks: SetbackView[] = [], rows: NewsView[] = []) {
  const client = fakeClient();
  render(<CompanyPage id={20} />);
  await answerAll(client.asked, { company: view, rules: RULES, portfolio: [], decisions: { ...NO_DECISIONS, setbacks }, news: told(...rows) });
  return client;
}
const cards = () => screen.queryAllByTestId('setback-card');
const confirm = async () => {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' }));
  await settle();
};
const clean = () => expect(document.body.textContent).not.toMatch(/[{}]|undefined|NaN/);
const isBefore = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe('the card of a setback', () => {
  test('says what has happened, where, by when to answer and what comes of silence', async () => {
    await decisions({ setbacks: [SETBACK] });
    const [card] = cards();
    const text = words(SETBACK);
    expect(card!.textContent).toContain('Alfa');
    expect(within(card!).getByRole('heading', { level: 3 }).textContent).toContain(text.title);
    expect(card!.textContent).toContain(text.situation);
    expect(card!.textContent).toContain('Rispondi entro il 15 feb 2030 (fra 14 giorni).');
    expect(card!.textContent).toContain(`Se non rispondi, si fa la scelta più prudente: «${text.options[0]!.label}».`);
    clean();
  });

  test('gives each choice its risk in words, marks the prudent one, and tells no outcome before it comes', async () => {
    await decisions({ setbacks: [{ ...SETBACK, prudent: 1 }] });
    const choices = within(cards()[0]!).getAllByRole('listitem');
    const text = words(SETBACK);
    expect(choices).toHaveLength(3);
    expect(choices.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Esito incerto'), expect.stringContaining('Buon esito probabile'), expect.stringContaining('Rischioso'),
    ]);
    expect(choices.map((li) => li.textContent!.includes('Se non rispondi'))).toEqual([true, false, false]);
    // The words are those of the number of the option, wherever it is shown.
    choices.forEach((li, i) => expect(li.textContent).toContain(text.options[SETBACK.options[i]!.option]!.label));
    for (const { good, bad } of text.options) {
      expect(document.body.textContent).not.toContain(good);
      expect(document.body.textContent).not.toContain(bad);
    }
    expect(cards()[0]!.textContent).not.toContain('%');
  });

  test('says what each choice costs however it ends, and whom it is about', async () => {
    await decisions({ setbacks: [SETBACK, SETBACK_LATE] });
    const said = (i: number) => within(cards()[i]!).getAllByRole('listitem').map((li) => li.querySelector('.setback-cost')!.textContent!.replace(/\s/g, ' '));
    expect(said(0)).toEqual(['Spesa certa: € 900 in più al mese finché resta Lia Sala.', 'Nessuna spesa certa.']);
    expect(said(1)).toEqual(['Spesa certa: € 20.000 subito.', 'Spesa certa: € 3.000 in più al mese per 6 mesi.', 'Nessuna spesa certa.']);
    fireEvent.click(within(cards()[1]!).getAllByRole('button')[0]!);
    expect(screen.getByRole('dialog').textContent).toMatch(/Spesa certa: €\s20\.000 subito/);
    clean();
  });

  test('shows beside a choice of theirs the trait that opens it, in the word for who has it, and says it to who cannot see', async () => {
    const card: SetbackView = { ...SETBACK, options: [...SETBACK.options, { option: 4, trait: 'spregiudicato', risk: 'open', cost: { once: 0, monthly: [] } }] };
    const client = fakeClient();
    render(<Decisions />);
    await answerAll(client.asked, { decisions: { ...NO_DECISIONS, setbacks: [card] }, news: told(), portfolio: [], character: character({ sex: 'f' }) });
    const [mark, ...more] = screen.getAllByTestId('setback-trait');
    expect(more).toEqual([]);
    expect(mark!.textContent!.trim()).toBe('Puoi farlo perché sei Spregiudicata');
    expect(mark!.querySelector('svg')).not.toBeNull();
    const choice = mark!.closest('li')!;
    expect(choice.textContent).toContain('Fagli capire che senza di voi resterebbe a mani vuote');
    const described = within(choice).getByRole('button').getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)!.textContent).join(' ');
    expect(described).toMatch(/Spregiudicata.*Esito incerto/);
    clean();
  });

  test('is told apart from a vote, and comes before it', async () => {
    await decisions({ setbacks: [SETBACK], open: [motion()] });
    const [card] = cards();
    expect(within(card!).getByText('Imprevisto')).toBeTruthy();
    expect(within(screen.getByTestId('motion-card')).queryByText('Imprevisto')).toBeNull();
    expect(within(card!).queryByRole('button', { name: 'Favorevole' })).toBeNull();
    expect(isBefore(card!, screen.getByTestId('motion-card'))).toBe(true);
  });

  test('is answered after a question, and then says how it went', async () => {
    const { commands, asked } = await decisions({ setbacks: [SETBACK, SETBACK_LATE] });
    const text = words(SETBACK);
    // The one that waits least comes first, and this is the other.
    expect(cards()[0]!.textContent).toContain(words(SETBACK_LATE).title);
    const choose = within(cards()[1]!).getByRole('button', { name: `Scegli: ${text.options[1]!.label}` });
    fireEvent.click(choose);
    expect(commands).toEqual([]);
    expect(screen.getByRole('dialog').textContent).toContain(text.options[1]!.label);
    expect(screen.getByRole('dialog').textContent).toContain('Esito incerto');
    await confirm();
    expect(commands).toEqual([{ c: 'answerSetback', setbackId: 950, option: 1 }]);
    await answerAll(asked, { decisions: { ...NO_DECISIONS, setbacks: [SETBACK_LATE] }, news: told(settled({})), portfolio: [] });
    expect(cards()).toHaveLength(1);
    const said = screen.getByRole('status');
    expect(said.textContent).toContain('È andata bene');
    expect(said.textContent).toContain(text.options[1]!.good);
    expect(document.activeElement).toBe(said);
    clean();
  });

  test('says why when it is too late', async () => {
    await decisions({ setbacks: [SETBACK] }, [], [{ ok: false, error: 'notFound' }]);
    fireEvent.click(within(cards()[0]!).getAllByRole('button')[0]!);
    await confirm();
    expect(within(screen.getByRole('dialog')).getByRole('alert').textContent).toContain('già chiuso');
  });

  test('of a kind without words can still be answered', async () => {
    await decisions({ setbacks: [{ ...SETBACK, def: 'mai-vista' }] });
    expect(within(cards()[0]!).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Scegli: Scelta 2', 'Scegli: Scelta 1', 'Scegli: Scelta 3']);
    clean();
  });
});

describe('how setbacks have gone', () => {
  test('what silence has chosen is told, for some weeks', async () => {
    await decisions({}, [
      settled({ option: 0, result: 'bad', by: 'silence' }),
      settled({}, { id: 60, dateIso: '2026-06-01' }),
    ]);
    const said = screen.getByTestId('setback-outcomes');
    expect(within(said).getAllByRole('listitem')).toHaveLength(1);
    expect(said.textContent).toContain('È andata male');
    expect(said.textContent).toContain('Non hai risposto');
    expect(said.textContent).toContain(words(SETBACK).options[0]!.bad);
    clean();
  });

  test('nothing is there without any, nor of what somebody else has chosen', async () => {
    await decisions({}, [settled({ by: 'ceo' })]);
    expect(screen.queryByTestId('setbacks')).toBeNull();
  });
});

describe('on the page of the company', () => {
  test('only its own cards, above everything but the votes', async () => {
    await company(COMPANY_LED, [SETBACK, SETBACK_LATE]);
    expect(cards()).toHaveLength(1);
    expect(isBefore(cards()[0]!, screen.getByTestId('mandate'))).toBe(true);
    clean();
  });

  test('who has no post that decides asks nothing of it', async () => {
    const { asked } = await company(COMPANY_FROM_INSIDE);
    expect(asked.some(({ q }) => q === 'decisions')).toBe(false);
    cleanup();
    await company(COMPANY_AS_FINANCE, [{ ...SETBACK, area: 'finance' }]);
    expect(cards()).toHaveLength(1);
  });

  test('a company that may be overtaken asks how much to spend, with cost and outlook in words', async () => {
    const { commands } = await company(COMPANY_ANSWERING, [SETBACK]);
    const card = within(screen.getByTestId('challenge-card'));
    expect(screen.getByTestId('setbacks').contains(screen.getByTestId('challenge-card'))).toBe(true);
    const efforts = card.getAllByRole('radio') as HTMLInputElement[];
    expect(efforts.map((r) => r.checked)).toEqual([false, true, false]);
    expect(screen.getByTestId('challenge-card').textContent).toMatch(/spese salgono un po’.*spese salgono molto.*Possibilità di resistere: scarsa/s);
    expect(screen.getByTestId('challenge-card').textContent).not.toMatch(/\d/);
    // Nobody looks after the product of Alfa.
    expect(screen.getByTestId('challenge-card').textContent).toContain('è vuoto');
    fireEvent.click(efforts[2]!);
    await settle();
    expect(commands).toEqual([{ c: 'answerChallenge', companyId: 20, effort: 2 }]);
    clean();
  });
});

describe('a company that may be overtaken', () => {
  test('is among the decisions too, by name, and is answered there', async () => {
    const { commands } = await decisions({ challenges: [CHALLENGE] });
    const card = screen.getByTestId('challenge-card');
    expect(within(card).getByRole('link', { name: 'Alfa' })).toBeTruthy();
    fireEvent.click(within(card).getAllByRole('radio')[2]!);
    await settle();
    expect(commands).toEqual([{ c: 'answerChallenge', companyId: 20, effort: 2 }]);
    clean();
  });
});

describe('what boards discuss without a vote of the player', () => {
  test('is told among the decisions: where, what and when', async () => {
    await decisions({ agenda: [{ companyId: 20, companyName: 'Alfa', motionId: 70, kind: 'capitalIncrease', summary: { targetAmount: 2_000_000_00 }, meetingIso: '2030-04-01' }] });
    expect(screen.getByTestId('told-agenda').textContent).toMatch(/Alfa.*2\.000\.000.*Il consiglio ne discute il 1 apr 2030\./s);
    clean();
  });
});

describe('in the overview', () => {
  test('a card that waits is among what is to be decided, first', async () => {
    const { asked } = fakeClient();
    render(<Overview />);
    const overview: OverviewView = { netWorthSeries: [], pending: [motion()], pendingRounds: [], news: [], warnings: [] };
    await answerAll(asked, {
      character: character(), overview, portfolio: [], rules: RULES,
      deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] }, decisions: { ...NO_DECISIONS, setbacks: [SETBACK] },
    });
    const [first] = within(screen.getByTestId('pending')).getAllByRole('listitem');
    expect(first!.textContent).toContain(words(SETBACK).title);
    expect(first!.textContent).toContain('entro il 15 feb 2030');
    fireEvent.click(within(first!).getByText('Rispondi'));
    expect(useStore.getState().screen).toBe('decisions');
  });
});
