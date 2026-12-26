// @vitest-environment jsdom
/** What the page says can be done about what holds a company back, and when going on is not worth it. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { CompanyView } from '../../src/engine/viewTypes';
import { adviceOn, stopAdvice, whyStill } from '../../src/ui/advice';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { useStore } from '../../src/ui/store';
import { RULES, answerAll, exec, fakeClient, governance, position } from './helpers';
import { CAREER } from './samples/career';
import { INSIDE } from './samples/company';
import { COMPANY_LED } from './samples/mandate';

const initial = useStore.getState();
// Not in jsdom.
Element.prototype.scrollIntoView = () => {};
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});

const EMPTY = { finance: null, operations: null, commercial: null, product: null };
const FREE = { ...COMPANY_LED.mandate!, course: null, hire: null, dismiss: null, round: null };
const LED: CompanyView = { ...COMPANY_LED, mandate: FREE, governance: governance({ execs: EMPTY }), position: position({ shares: 60_000 }), row: { ...COMPANY_LED.row!, stage: 'early', myStake: 0.6 } };
const row = LED.row!;
const plain = (text: string) => text.replaceAll('\u00a0', ' ');

async function page(view: CompanyView) {
  const client = fakeClient([]);
  render(<CompanyPage id={20} />);
  await answerAll(client.asked, { company: view, rules: RULES, portfolio: [], candidates: [], news: { total: 0, rows: [] }, career: CAREER });
  return screen.getByTestId('inside-picture');
}

describe('what holds it back', () => {
  test('nobody sells: it says who would, what it costs, and leads to where they are chosen', async () => {
    const picture = await page(LED);
    expect(picture.textContent).toContain('Un responsabile commerciale spesso le fa crescere. All’inizio però costa più di quanto porta');
    fireEvent.click(within(picture).getByRole('button', { name: 'Scegli chi assumere' }));
    const chosen = document.getElementById('hire-commercial')!;
    expect(chosen.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(chosen);
  });

  test('without the money to hire it says so, in place of the button', async () => {
    const picture = await page({ ...LED, mandate: { ...FREE, hire: 'hireMonths' } });
    expect(picture.textContent).toContain('Per assumere servono in cassa soldi per 9 mesi di spese');
    expect(within(picture).queryByRole('button', { name: 'Scegli chi assumere' })).toBeNull();
  });

  test('of a small company nobody is advised to pay who would only save on costs', () => {
    expect(adviceOn(LED, row, 'operations')).toEqual({ text: expect.stringContaining('conviene aspettare') as string, ways: [] });
    expect(adviceOn(LED, { ...row, stage: 'growth' }, 'operations').ways).toEqual([{ label: 'Scegli chi assumere', to: 'hire-operations' }]);
  });

  test('where the post is held, who leads is told that it must be freed first, and who does not is not', () => {
    const held = { ...LED, governance: governance({ execs: { ...EMPTY, product: exec() } }) };
    expect(adviceOn(held, row, 'product')).toMatchObject({ text: expect.stringContaining('mandare via chi c’è') as string, ways: [{ to: 'team-product' }] });
    const asDirector = adviceOn({ ...held, mandate: null, delegation: null }, row, 'product');
    expect(asDirector.ways).toEqual([]);
    expect(asDirector.text).not.toContain('mandare via');
  });

  test('short of cash: only what may be done now is named', () => {
    expect(adviceOn(LED, row, 'cash')).toEqual({
      text: 'Senza altri soldi non si va avanti. Puoi chiedere capitale agli investitori. La rotta «Utile» fa spendere un po’ meno, ma anche vendere meno.',
      ways: [{ label: 'Chiedi capitale', to: 'power-round' }, { label: 'Cambia rotta', to: 'power-course' }],
    });
    expect(adviceOn({ ...LED, mandate: { ...FREE, round: 'cooldown', course: 'cooldown' } }, row, 'cash')).toEqual({ text: 'Senza altri soldi non si va avanti.', ways: [] });
  });
});

describe('sales that do not grow', () => {
  const still: CompanyView = { ...LED, inside: { ...INSIDE, outlook: 'down' } };
  test('why, by the sector and by how far it has come; nothing where they grow', () => {
    expect(whyStill(LED, row)).toEqual([]);
    expect(whyStill(still, row)).toHaveLength(1);
    expect(whyStill(still, { ...row, sectorPhase: 'crisis' })[0]).toContain('Il settore va male');
    expect(whyStill(still, { ...row, stage: 'idea' })).toEqual([expect.stringContaining('È ancora un’idea') as string]);
  });

  const months = (n: number, revenue: number, profit: number): CompanyView['history'] =>
    Array.from({ length: n }, (_, i) => ({ dateIso: `2028-${String((i % 12) + 1).padStart(2, '0')}-01`, revenue, profit, valuation: null }));
  const cash = { low: 100_000_00, high: 100_000_00, exact: true };

  test('spending far more than it sells for a year: what going on takes, and what closing gives back', () => {
    const lost: CompanyView = { ...still, cash, history: months(14, 10_000_00, -30_000_00), canPropose: true, proposals: { ...LED.proposals, liquidation: { available: true, reason: null, threshold: 'twoThirds' } } };
    const said = stopAdvice(lost, row)!;
    expect(plain(said.text)).toBe('Nell’ultimo anno ha venduto per € 120.000 e speso € 480.000. Se resta così non arriva a pareggiare: per andare avanti servono circa € 360.000 all’anno da chi investe. Chiuderla adesso, se gli altri soci sono d’accordo, ti ridarebbe circa € 60.000, prima delle tasse.');
    expect(said.ways).toEqual([{ label: 'Vedi come chiuderla', to: 'propose-liquidation' }]);
    expect(stopAdvice({ ...lost, cash: { low: -5_00, high: -5_00, exact: true } }, row)!.text).toContain('non ti ridarebbe niente');
    expect(stopAdvice(lost, { ...row, myStake: 0 })!.text).not.toContain('Chiuderla');
  });

  test('nothing of it before a year, where growth is expected, or where it spends little more than it sells', () => {
    const lost = { ...still, cash, history: months(14, 10_000_00, -30_000_00) };
    expect(stopAdvice({ ...lost, history: months(11, 10_000_00, -30_000_00) }, row)).toBeNull();
    expect(stopAdvice({ ...lost, inside: INSIDE }, row)).toBeNull();
    expect(stopAdvice({ ...lost, history: months(14, 10_000_00, -4_000_00) }, row)).toBeNull();
    expect(stopAdvice(lost, { ...row, stage: 'idea' })).toBeNull();
  });
});
