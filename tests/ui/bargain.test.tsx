// @vitest-environment jsdom
/** Bargaining with whoever is to be hired, in the confirmation itself, on every road; and the same piece where it is the others who pay. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AskTerms, Command, SoughtPost } from '../../src/engine/types';
import type { CompanyView, SoughtView } from '../../src/engine/viewTypes';
import { BargainConfirm } from '../../src/ui/components/bargain/BargainConfirm';
import { TalksWith } from '../../src/ui/components/bargain/TalksLines';
import { Work, WorkOnCard } from '../../src/ui/components/family/Work';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { FoundCompany } from '../../src/ui/screens/FoundCompany';
import type { Autosave } from '../../src/ui/autosave';
import { useStore } from '../../src/ui/store';
import { answerAll, companyView, fakeClient, giveSize, governance, position, RULES, seat, settle } from './helpers';
import { LEFT, tableIn } from './samples/bargain';
import type { Says } from './samples/bargain';
import { CANDIDATES, CAREER } from './samples/career';
import { PLACES } from './samples/family';
import { FOUNDING, LEADERS, moneyMonths } from './samples/founding';
import { COMPANY_LED } from './samples/mandate';
import { KNOWN, soughtIn } from './samples/search';

vi.setConfig({ testTimeout: 30_000 });
const initial = useStore.getState();
beforeEach(() => {
  giveSize(400);
  history.replaceState(null, '');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const text = (element: Element) => element.textContent!.replaceAll('\u00a0', ' ');
const dialog = () => screen.getAllByRole('dialog').at(-1)!;
const inside = () => within(dialog());
const pay = () => inside().getByRole<HTMLInputElement>('textbox', { name: 'Compenso al mese' });
const part = () => inside().getByRole<HTMLInputElement>('textbox', { name: 'Quote dell’azienda' });
const button = (name: string | RegExp) => inside().getByRole<HTMLButtonElement>('button', { name });
const named = (commands: Command[]) => commands.filter(({ c }) => c === 'nameTerms');
const shown = (value: number) => value.toLocaleString('it-IT').replaceAll('\u00a0', ' ');

const POST: SoughtPost = { kind: 'ceo', companyId: 20 };
const FIRST: AskTerms = { payM: 6_000_00, sharesPermille: 300 };

/** The confirmation alone, about somebody who says `says` in turn. */
async function table(says: Says[] = [], { first = FIRST, change = {}, ...props }: { first?: AskTerms; change?: Parameters<typeof tableIn>[3] } & Partial<Parameters<typeof BargainConfirm>[0]> = {}) {
  const client = fakeClient(), onDone = vi.fn(), onCancel = vi.fn();
  const engine = tableIn(client.commands, first, says, change, props.payer);
  render(
    <BargainConfirm
      post={POST} person={{ id: 602, name: 'Aldo Pini' }} asked={first} onDone={onDone} onCancel={onCancel}
      about={({ payM, sharesPermille }) => ({ title: 'Aldo Pini alla guida?', text: 'Guida Alfa da oggi.', facts: [], command: { c: 'proposeMotion', companyId: 20, kind: 'replaceCeo', personId: 602, payM, sharesPermille }, done: 'Fatto.' })}
      {...props}
    />,
  );
  const reply = () => answerAll(client.asked, { bargain: engine.bargain, talksShut: engine.talksShut, talks: [], character: { choose: null } });
  await reply();
  const press = async (name: string | RegExp) => { button(name).focus(); fireEvent.click(button(name)); await reply(); };
  const write = async (field: HTMLElement, value: string) => { fireEvent.change(field, { target: { value } }); await reply(); };
  return { ...client, onDone, onCancel, reply, press, write };
}

describe('the confirmation', () => {
  test('to take what they first ask is one press, as without bargaining', async () => {
    const page = await table();
    expect(dialog().querySelector('[data-testid="bargain"]')).toBeNull();
    expect(button('Tratta con Aldo Pini')).toBeTruthy();
    await page.press('Conferma');
    expect(page.commands).toEqual([{ c: 'proposeMotion', companyId: 20, kind: 'replaceCeo', personId: 602, payM: 6_000_00, sharesPermille: 300 }]);
    expect(page.onDone).toHaveBeenCalledWith('Fatto.', FIRST);
  });

  test('«Tratta» opens it there, in the same window, says first that they may leave, and begins with a proposal already written', async () => {
    const page = await table();
    await page.press('Tratta con Aldo Pini');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(document.activeElement).toBe(pay());
    expect(text(dialog())).toContain('Chiede € 6.000 al mese e il 30% dell’azienda');
    expect(text(dialog())).toContain('Se lascia perdere, potrete riparlarne solo il mese prossimo.');
    expect(text(dialog())).toContain('Puoi fare ancora 2 proposte.');
    expect([pay().value, part().value].every((value) => value !== '')).toBe(true);
    // What they have in mind to give is told nowhere.
    expect(text(dialog())).not.toMatch(/[{}]|undefined|NaN|in mente/);
    await page.press('Fai la proposta');
    const [cmd] = named(page.commands) as [Extract<Command, { c: 'nameTerms' }>];
    expect(cmd).toMatchObject({ post: POST, personId: 602 });
    expect(cmd.payM).toBeLessThan(6_000_00);
    // Not far: where to ask so much is no great risk yet.
    expect(cmd.payM).toBeGreaterThanOrEqual(5_600_00);
    expect(cmd.sharesPermille).toBeLessThan(300);
  });

  test('as one writes it is said how it looks; and what is no proposal cannot be made', async () => {
    const page = await table();
    await page.press('Tratta con Aldo Pini');
    const word = () => text(inside().getByTestId('likely'));
    await page.write(part(), '30');
    await page.write(pay(), '5.900');
    expect(word()).toBe('Probabile che accetti');
    await page.write(pay(), '5.400');
    expect(word()).toBe('Incerto');
    await page.write(pay(), '5.000');
    await page.write(part(), '25');
    expect(word()).toBe('Rischioso: può lasciar perdere');
    expect(button('Fai la proposta').getAttribute('aria-disabled')).toBe('false');
    // Below what nobody would take one is told so, and stopped.
    await page.write(pay(), '3.000');
    expect(text(dialog())).toContain('Scegli da € 4.800 a € 6.720');
    expect(button('Fai la proposta').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button('Fai la proposta'));
    // Nor is more money for a part hardly less: it would be worth more than what they ask.
    await page.write(pay(), '6.700');
    await page.write(part(), '29,5');
    expect(word()).toBe('Così non guadagni niente: chiedi qualcosa in meno.');
    expect(button('Fai la proposta').getAttribute('aria-disabled')).toBe('true');
    // Nor is what they ask already a proposal.
    await page.write(pay(), '6.000');
    await page.write(part(), '30');
    expect(word()).toBe('Così non guadagni niente: chiedi qualcosa in meno.');
    fireEvent.click(button('Fai la proposta'));
    await page.reply();
    expect(named(page.commands)).toEqual([]);
  });

  test('the slider and the figure are the same', async () => {
    const page = await table();
    await page.press('Tratta con Aldo Pini');
    fireEvent.change(inside().getByRole('slider', { name: 'Compenso al mese' }), { target: { value: String(5_500_00) } });
    await page.reply();
    expect(pay().value).toBe('5.500');
    await page.write(part(), '27,5');
    expect(inside().getByRole<HTMLInputElement>('slider', { name: 'Quote dell’azienda' }).value).toBe('275');
    await page.press('Fai la proposta');
    expect(named(page.commands)).toMatchObject([{ payM: 5_500_00, sharesPermille: 275 }]);
  });

  test('the slider and the figure begin from the same least, a round one, whatever they ask', async () => {
    const first = { payM: 2_933_00, sharesPermille: 131 }, page = await table([], { first });
    await page.press('Tratta con Aldo Pini');
    for (const [field, label] of [[pay(), 'Compenso al mese'], [part(), 'Quote dell’azienda']] as const) {
      const slider = inside().getByRole<HTMLInputElement>('slider', { name: label });
      fireEvent.change(slider, { target: { value: slider.min } });
      await page.reply();
      expect(field.getAttribute('aria-invalid')).toBe('false');
      const least = field.value;
      await page.write(field, '1');
      expect(text(dialog())).toContain(`Scegli da ${label === 'Compenso al mese' ? '€ ' : ''}${least}`);
      await page.write(field, least);
      expect([field.getAttribute('aria-invalid'), slider.value]).toEqual(['false', slider.min]);
      expect(Number(slider.min) % Number(slider.step)).toBe(0);
    }
  });

  test('a yes: said in plain words, with why, under the keyboard; what is confirmed is what was agreed', async () => {
    const page = await table(['yes']);
    await page.press('Tratta con Aldo Pini');
    await page.write(pay(), '5.700');
    await page.write(part(), '28');
    await page.press('Fai la proposta');
    const said = inside().getByRole('status');
    expect(text(said)).toContain('Aldo Pini accetta: € 5.700 al mese e il 28% dell’azienda.');
    expect(text(said)).toContain('oggi non è dirigente di nessuna azienda');
    expect(document.activeElement).toBe(said);
    expect(inside().queryByRole('textbox')).toBeNull();
    expect(text(dialog())).toContain('Vale fino al 31 gen 2027.');
    expect(text(dialog())).not.toContain('tirato sul prezzo');
    await page.press('Conferma');
    expect(page.commands.at(-1)).toMatchObject({ c: 'proposeMotion', payM: 5_700_00, sharesPermille: 280 });
    expect(page.onDone).toHaveBeenCalledWith('Fatto.', { payM: 5_700_00, sharesPermille: 280 });
  });

  test('until the answer is saved nothing of it is seen, and nothing else may be named', async () => {
    let saved = () => {};
    useStore.setState({ autosave: { settled: () => new Promise<void>((resolve) => { saved = resolve; }), acted() {}, atOnce() {}, paused() {} } as unknown as Autosave });
    const page = await table(['halfway']);
    await page.press('Tratta con Aldo Pini');
    await page.write(pay(), '5.400');
    await page.press('Fai la proposta');
    expect(text(dialog())).toContain('Chiede € 6.000 al mese e il 30% dell’azienda.');
    expect(text(dialog())).not.toContain('5.700');
    expect(pay().value).toBe('5.400');
    expect(button('Ci pensa…').getAttribute('aria-disabled')).toBe('true');
    // Nor is anything said of what is written there: it has been asked.
    expect(text(inside().getByTestId('likely'))).toBe('');
    fireEvent.click(button('Ci pensa…'));
    saved();
    await page.reply();
    expect(text(inside().getByRole('status'))).toContain('Aldo Pini ti viene incontro: € 5.700 al mese');
    expect(button('Fai la proposta').getAttribute('aria-disabled')).toBe('false');
    expect(named(page.commands)).toHaveLength(1);
  });

  test('halfway, and a second round; then take it or leave it', async () => {
    const page = await table(['halfway', 'stays']);
    await page.press('Tratta con Aldo Pini');
    await page.write(pay(), '5.400');
    await page.write(part(), '27');
    await page.press('Fai la proposta');
    expect(text(inside().getByRole('status'))).toContain('Aldo Pini ti viene incontro: € 5.700 al mese e il 28,5% dell’azienda.');
    expect(document.activeElement).toBe(inside().getByRole('status'));
    expect(text(dialog())).toContain('Puoi fare ancora una proposta.');
    expect(text(inside().getByRole('status'))).toContain('Se vi accordate, si ricorderà un po’ che hai tirato sul prezzo.');
    // The next begins between what was named and what they have come to.
    expect(pay().value).toBe('5.550');
    expect(button('Accetta quello che chiede')).toBeTruthy();
    await page.press('Fai la proposta');
    expect(text(inside().getByRole('status'))).toContain('Aldo Pini non scende oltre: € 5.700 al mese e il 28,5% dell’azienda.');
    expect(text(dialog())).toContain('Non puoi fare altre proposte: accetti, o lasci stare.');
    expect(inside().queryByRole('button', { name: /Fai la proposta|Tratta/ })).toBeNull();
    await page.press('Conferma');
    expect(page.commands.at(-1)).toMatchObject({ payM: 5_700_00, sharesPermille: 285 });
  });

  test('who leaves is said to have left, until when, and nothing is left to confirm', async () => {
    const page = await table(['left']);
    await page.press('Tratta con Aldo Pini');
    await page.press('Fai la proposta');
    const said = inside().getByRole('status');
    expect(text(said)).toContain('Aldo Pini lascia perdere. Potrete riparlarne dopo il 31 gen 2027.');
    expect(text(said)).toContain('Se ne ricorderà un po’.');
    expect(document.activeElement).toBe(said);
    expect(inside().getAllByRole('button').map((one) => one.textContent)).toEqual(['Chiudi']);
    fireEvent.keyDown(said, { key: 'Enter' });
    await page.press('Chiudi');
    expect(page.onCancel).toHaveBeenCalledOnce();
    expect(page.onDone).not.toHaveBeenCalled();
  });

  test('by keyboard: Enter in a figure proposes and does not hire, twice in a row neither; Escape leaves, with what was agreed kept for the month', async () => {
    const page = await table(['yes']);
    await page.press('Tratta con Aldo Pini');
    fireEvent.keyDown(pay(), { key: 'Enter' });
    fireEvent.keyDown(pay(), { key: 'Enter' });
    await page.reply();
    expect(page.commands.map(({ c }) => c)).toEqual(['nameTerms']);
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    await page.reply();
    expect(page.commands.map(({ c }) => c)).toEqual(['nameTerms']);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(page.onCancel).toHaveBeenCalledOnce();
    expect(page.commands.map(({ c }) => c)).not.toContain('leaveTalks');
  });

  test('what was talked about before is there on coming back; with no round left there is nothing to bargain about', async () => {
    const before = { theirs: { payM: 5_700_00, sharesPermille: 285 }, mine: { payM: 5_400_00, sharesPermille: 270 }, roundsLeft: 0, block: 'talksSpent' as const, untilIso: '2027-01-31' };
    const page = await table([], { change: before });
    expect(text(dialog())).toContain('Vale fino al 31 gen 2027.');
    expect(inside().queryByRole('button', { name: /^Tratta/ })).toBeNull();
    await page.press('Conferma');
    expect(page.commands).toMatchObject([{ payM: 5_700_00, sharesPermille: 285 }]);
  });

  test('where others decide it is said that it is enough to propose it in time', async () => {
    await table([], { change: { theirs: { payM: 5_700_00, sharesPermille: 285 }, mine: { payM: 5_700_00, sharesPermille: 285 }, roundsLeft: 1, untilIso: '2027-01-31' }, about: () => ({ title: 'T', text: 'X', facts: [], done: '', isVoted: true }) });
    expect(text(dialog())).toContain('Se lo proponi entro il 31 gen 2027, vale anche dopo.');
    expect(text(dialog())).not.toContain('Vale fino al');
  });

  test('of somebody who had left already it is said, and there is nothing to confirm', async () => {
    await table([], { change: { block: 'talksShut', roundsLeft: 0, untilIso: '2027-01-31' } });
    expect(text(dialog())).toContain('Ne avete già parlato, e non vi siete accordati');
    expect(inside().getAllByRole('button').map((one) => one.textContent)).toEqual(['Chiudi']);
  });

  test('where nothing can be bargained about there is no way in; and a refusal of the game is said', async () => {
    const shut = await table([], { change: { block: 'noTalks' } });
    expect(inside().queryByRole('button', { name: /^Tratta/ })).toBeNull();
    expect(shut.commands).toEqual([]);
    cleanup();
    const client = fakeClient([{ ok: false, error: 'invalidAmount' }]);
    render(<BargainConfirm post={POST} person={{ id: 602, name: 'Aldo Pini' }} asked={FIRST} onDone={vi.fn()} onCancel={vi.fn()} about={() => ({ title: 'T', text: 'X', facts: [], done: '' })} startsOpen />);
    const reply = () => answerAll(client.asked, { bargain: tableIn([], FIRST).bargain, character: null });
    await reply();
    fireEvent.click(button('Fai la proposta'));
    await reply();
    expect(inside().getByRole('alert').textContent).not.toBe('');
    expect(button('Fai la proposta').getAttribute('aria-disabled')).toBe('false');
  });

  test('of who asks for money alone, only the money is written', async () => {
    const page = await table(['yes'], { first: { payM: 9_000_00, sharesPermille: 0 } });
    await page.press('Tratta con Aldo Pini');
    expect(inside().getAllByRole('textbox')).toHaveLength(1);
    expect(text(dialog())).toContain('Chiede € 9.000 al mese');
    // With nothing to give in exchange nobody offers more than they ask.
    expect(inside().getByRole<HTMLInputElement>('slider').max).toBe(String(9_000_00));
    await page.press('Fai la proposta');
    expect(text(inside().getByRole('status'))).toMatch(/Aldo Pini accetta: € 8\.\d{3} al mese\./);
  });

  test('where it is they who pay it is the same, the other way round: more is asked, and never less than they offer', async () => {
    const page = await table(['halfway'], { first: { payM: 2_000_00, sharesPermille: 0 }, payer: 'them', person: { id: 90, name: 'Sarvuna Tech' }, change: { most: { payM: 2_700_00, sharesPermille: 0 }, least: { payM: 1_300_00, sharesPermille: 0 } } });
    await page.press('Tratta con Sarvuna Tech');
    expect(text(dialog())).toContain('Offre € 2.000 al mese');
    const slider = inside().getByRole<HTMLInputElement>('slider');
    expect([slider.min, slider.max]).toEqual([String(2_000_00), String(2_700_00)]);
    expect(Number(pay().value.replace('.', ''))).toBeGreaterThan(2_000);
    await page.write(pay(), '1.900');
    expect(text(dialog())).toContain('Scegli da € 2.000 a € 2.700');
    await page.write(pay(), '2.400');
    await page.press('Fai la proposta');
    expect(text(inside().getByRole('status'))).toContain('Sarvuna Tech ti viene incontro: € 2.200 al mese.');
    expect(button('Accetta quello che offre')).toBeTruthy();
  });
});

const seats = [seat(300, 'Ugo Riva'), seat(1, 'Anna Bruni', { isMe: true, mine: true })];
const onBoard = { size: 3, seats, blocs: { size: 3, founders: 1, investors: 1, independent: 1, vacant: 0, majority: 'none' as const }, mine: 1 };
const SEATED = companyView({ access: 'insider', governance: governance({ board: onBoard, successor: { available: true, reason: null } }), row: { ...companyView().row!, myStake: 0.55 }, position: position({ shares: 55_000 }) });
const LED: CompanyView = { ...COMPANY_LED, row: { ...COMPANY_LED.row!, myStake: 1 }, governance: governance({ board: null, ceo: null }), position: position({ shares: 100_000 }), openMotions: [] };

type Known = Record<string, unknown>;
async function pageOf(node: React.ReactElement, says: Says[], first: AskTerms, known: Known) {
  const client = fakeClient(), engine = tableIn(client.commands, first, says);
  const all: Known = { rules: RULES, portfolio: [], news: { total: 0, rows: [] }, career: CAREER, character: { choose: null }, bargain: engine.bargain, talksShut: engine.talksShut, talks: [], ...known };
  // Whoever has left is in the lists no more, as the engine answers.
  const gone = () => (client.commands.length > 0 && engine.now().block === 'talksShut' ? (client.commands[0] as { personId: number }).personId : null);
  for (const q of ['candidates', 'leaders']) if (Array.isArray(all[q])) { const rows = all[q] as { person: { id: number } }[]; all[q] = () => rows.filter(({ person }) => person.id !== gone()); }
  render(node);
  const reply = () => answerAll(client.asked, all);
  await reply();
  const press = async (name: string | RegExp, where: { getAllByRole: typeof screen.getAllByRole } = screen) => { const one = where.getAllByRole('button', { name })[0]!; one.focus(); fireEvent.click(one); await reply(); };
  return { ...client, reply, press };
}

describe('on every road', () => {
  test('who leaves from the search is told of over the list, with the keyboard there: the row under it is of somebody else by now', async () => {
    const page = await pageOf(<CompanyPage id={20} />, ['left'], FIRST, { company: LED, sought: soughtIn(), candidates: CANDIDATES });
    await page.press('Cerca chi la guidi');
    await page.press('Scegli Aldo Pini');
    await page.press(/^Tratta/);
    await page.press('Fai la proposta');
    fireEvent.click(button('Chiudi'));
    await page.reply();
    await new Promise((done) => { setTimeout(done, 40); });
    const told = within(screen.getByTestId('people-search')).getByTestId('talks-shut');
    expect(document.activeElement).toBe(told);
  });

  const [FREE] = [KNOWN[1] as SoughtView];

  test('from the search, for who leads the company: the terms agreed are those that are asked for', async () => {
    const page = await pageOf(<CompanyPage id={20} />, ['yes'], { payM: FREE.payM, sharesPermille: FREE.sharesPermille }, { company: LED, sought: soughtIn(), candidates: CANDIDATES });
    await page.press('Cerca chi la guidi');
    await page.press('Scegli Aldo Pini');
    await page.press(/^Tratta/);
    await page.press('Fai la proposta');
    const agreed = page.commands[0] as Extract<Command, { c: 'nameTerms' }>;
    expect(agreed.post).toEqual({ kind: 'ceo', companyId: 20 });
    await page.press('Conferma');
    expect(page.commands[1]).toMatchObject({ c: 'proposeMotion', personId: 602, payM: agreed.payM, sharesPermille: agreed.sharesPermille });
  });

  test('who is one of the month’s few too, and asks for less there, is taken on what the page says once it is open', async () => {
    const page = await pageOf(<CompanyPage id={20} />, [], { payM: FREE.payM, sharesPermille: 0 }, { company: SEATED, sought: soughtIn(KNOWN, [], 'vote'), candidates: [] });
    await page.press('Vedi chi verrebbe a guidarla');
    await page.press('Cerca qualcun altro');
    await page.press('Scegli Aldo Pini');
    expect(text(dialog())).toContain('Quote che chiede');
    await page.press(/^Tratta/);
    expect(text(dialog())).not.toContain('Quote che chiede');
    await page.press('Accetta quello che chiede');
    expect(page.commands).toEqual([{ c: 'proposeMotion', companyId: 20, kind: 'replaceCeo', personId: 602 }]);
  });

  test('from the board’s few: what they ask for says it was bargained; who leaves stays told under the list, and has the keyboard', async () => {
    const few = [{ ...CANDIDATES[0]!, isAgreed: true as const }, CANDIDATES[1]!];
    const page = await pageOf(<CompanyPage id={20} />, ['left'], { payM: 14_000_00, sharesPermille: 0 }, { company: SEATED, candidates: few, sought: soughtIn() });
    await page.press('Vedi chi verrebbe a guidarla');
    const list = screen.getByTestId('candidates-ceo');
    expect(text(list.children[0]!)).toContain('dopo aver trattato');
    expect(text(list.children[1]!)).not.toContain('dopo aver trattato');
    await page.press('Proponi: Nora Galli');
    await page.press(/^Tratta/);
    await page.press('Fai la proposta');
    // Their row is gone, and what they have said is still there.
    expect(text(dialog())).toContain('Nora Galli lascia perdere.');
    await page.press('Chiudi');
    await settle();
    await new Promise((done) => { setTimeout(done, 40); });
    expect(screen.queryByRole('dialog')).toBeNull();
    const told = screen.getByTestId('talks-shut');
    expect(text(told)).toContain('Aldo Pini ha lasciato perdere: potrete riparlarne dopo il 31 gen 2027.');
    expect(document.activeElement).toBe(told);
  });

  test('what is agreed with one of the board’s few is said to the game, and who has left another company is not told of here', async () => {
    const elsewhere = [{ ...LEFT, post: { kind: 'ceo', companyId: 99 }, companyName: 'Gamma' }];
    const page = await pageOf(<CompanyPage id={20} />, ['yes'], { payM: 14_000_00, sharesPermille: 0 }, { company: SEATED, candidates: CANDIDATES, sought: soughtIn(), talksShut: elsewhere });
    await page.press('Vedi chi verrebbe a guidarla');
    expect(screen.queryByTestId('talks-shut')).toBeNull();
    await page.press('Proponi: Nora Galli');
    await page.press(/^Tratta/);
    await page.press('Fai la proposta');
    await page.press('Conferma');
    const agreed = page.commands[0] as Extract<Command, { c: 'nameTerms' }>;
    expect(page.commands[1]).toMatchObject({ c: 'proposeMotion', kind: 'replaceCeo', personId: 501, payM: agreed.payM, sharesPermille: 0 });
  });

  test('of an executive, from the month’s few', async () => {
    const page = await pageOf(<CompanyPage id={20} />, ['yes'], { payM: 14_000_00, sharesPermille: 0 }, { company: COMPANY_LED, candidates: CANDIDATES, sought: soughtIn() });
    await page.press(/^Scegli chi assumere/);
    await page.press('Assumi: Nora Galli');
    await page.press(/^Tratta/);
    await page.press('Fai la proposta');
    const agreed = page.commands[0] as Extract<Command, { c: 'nameTerms' }>;
    expect(agreed.post).toMatchObject({ kind: 'cLevel', companyId: 20 });
    expect(text(dialog())).toContain(`€ ${shown(agreed.payM / 100)}`);
    await page.press('Conferma');
    expect(page.commands[1]).toMatchObject({ c: 'hireExec', personId: 501 });
  });

  test('of who is to lead a company to be founded, from their card: and it is founded on those terms', async () => {
    useStore.setState({ marks: { seed: 2027, sectors: [], byId: new Map(), upTo: 1_000, upToHolding: 0 } });
    let isAgreed = false;
    const first = { payM: 3_200_00, sharesPermille: 60 };
    let given: Command[] = [];
    const page = await pageOf(<FoundCompany found={vi.fn()} />, ['yes'], first, {
      talks: [{ post: { kind: 'founding', sectorId: 'software' }, companyName: null, person: LEADERS[1]!.person, theirs: first, mine: first, roundsLeft: 0, untilIso: '2027-01-31' }],
      founding: FOUNDING, moneyMonths, nameProblem: null, sought: soughtIn(),
      leaders: () => { const last = given.at(-1); isAgreed = last?.c === 'nameTerms'; return LEADERS.map((one) => (one.person.id === 501 && last?.c === 'nameTerms' ? { ...one, payM: last.payM, sharesPermille: last.sharesPermille, isAgreed: true } : one)); },
    });
    given = page.commands;
    fireEvent.change(screen.getByLabelText('Come si chiama?'), { target: { value: 'Alfa' } });
    fireEvent.click(screen.getByRole('radio', { name: /Software/ }));
    await page.reply();
    await page.press('Avanti: il logo');
    await screen.findByRole('radio', { name: 'Proposta 1' }, { timeout: 10_000 });
    await page.press('Avanti: chi la guida');
    // With whom there is nothing more to say there is no way in.
    expect(screen.queryByRole('button', { name: 'Tratta con Tito Serra' })).toBeNull();
    await page.press('Tratta con Nora Galli');
    expect(document.activeElement).toBe(pay());
    await page.press('Fai la proposta');
    await page.press('Scegli');
    expect(isAgreed).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
    const card = screen.getByRole<HTMLInputElement>('radio', { name: 'Nora Galli' });
    expect(card.checked).toBe(true);
    expect(text(card.closest('label')!)).toContain('dopo aver trattato');
  });

  test('of a relative put to work', async () => {
    const offer = PLACES.offers[0]!;
    const page = await pageOf(<WorkOnCard personId={PLACES.person.id} />, ['yes'], { payM: offer.payM, sharesPermille: 0 }, { places: PLACES });
    await page.press(/^Affida|^Scegli|^Dai/);
    await page.press(/^Tratta/);
    await page.press('Fai la proposta');
    const agreed = page.commands[0] as Extract<Command, { c: 'nameTerms' }>;
    await page.press('Conferma');
    expect(page.commands[1]).toMatchObject({ c: 'putToWork', payM: agreed.payM });
  });

  test('of a relative on the page of the family: who has left is told there, and has the keyboard', async () => {
    const offer = PLACES.offers[0]!;
    const page = await pageOf(<Work personId={PLACES.person.id} say={vi.fn()} />, ['left'], { payM: offer.payM, sharesPermille: 0 }, { places: PLACES });
    await page.press(/^Affida|^Scegli|^Dai/);
    await page.press(/^Tratta/);
    await page.press('Fai la proposta');
    await page.press('Chiudi');
    await new Promise((done) => { setTimeout(done, 40); });
    expect(text(screen.getByTestId('talks-with'))).toContain('Per Alfa ha lasciato perdere');
    expect(document.activeElement).toBe(screen.getByTestId('talks-with'));
  });
});

test('on their card: what is agreed and until when, and what they will hear no more of', async () => {
  const page = await pageOf(<TalksWith personId={602} />, [], FIRST, {
    talks: [{ post: POST, companyName: 'Beta', person: LEFT.person, theirs: { payM: 5_700_00, sharesPermille: 285 }, mine: FIRST, roundsLeft: 1, untilIso: '2027-01-31' }, { post: POST, companyName: 'Gamma', person: { id: 1, name: 'Altri', fameStars: 1 }, theirs: FIRST, mine: FIRST, roundsLeft: 1, untilIso: '2027-01-31' }],
    talksShut: [LEFT, { ...LEFT, companyName: null }],
  });
  await page.reply();
  const said = text(document.body);
  expect(said).toContain('Per Beta oggi chiede € 5.700 al mese e il 28,5% dell’azienda. Vale fino al 31 gen 2027.');
  expect(said).toContain('Per Alfa ha lasciato perdere: potrete riparlarne dopo il 31 gen 2027.');
  expect(said).toContain('Per una tua nuova azienda ha lasciato perdere');
  expect(said).not.toContain('Gamma');
});
