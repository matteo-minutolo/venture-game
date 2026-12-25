// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { Governance } from '../../src/ui/components/Governance';
import { useStore } from '../../src/ui/store';
import { forgetRemembered } from '../../src/ui/useRemembered';
import { exec, governance, seat } from './helpers';

const initial = useStore.getState();
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  forgetRemembered();
  useStore.setState(initial, true);
});

const panel = () => screen.getByTestId('governance');

describe('who governs a company', () => {
  test('shows the course, the CEO, the four posts and the board', () => {
    render(<Governance view={governance()} teamCounts />);
    expect(within(panel()).getByRole('heading', { name: 'Governo' })).toBeTruthy();
    expect(panel().textContent).toContain('Equilibrio');
    expect(panel().textContent).toContain('Equilibrio: cresce senza forzare la cassa.');
    for (const area of ['Finanza', 'Operazioni', 'Commerciale', 'Prodotto']) {
      expect(within(panel()).getByText(area)).toBeTruthy();
    }
    expect(within(panel()).getAllByRole('link', { name: 'Lia Sala' })).toHaveLength(1);
    expect(within(panel()).getAllByText('Posto vuoto: lo copre l’amministratore, con meno resa.')).toHaveLength(2);
    expect(within(panel()).getAllByText('Presidente')).toHaveLength(1);
    expect(within(panel()).getByText('Presidente').closest('li')!.textContent).toContain('Dora Lai');
    expect(panel().textContent).toContain('Fondatori 1, investitori 3, indipendenti 1');
    expect(panel().textContent).toContain('Maggioranza: investitori');
    expect(panel().textContent).not.toMatch(/[{}]|undefined|NaN/);
  });

  test('shows what each can do and how far they may go, their fame as it is, and what each post moves', () => {
    render(<Governance view={governance()} teamCounts />);
    const finance = within(panel()).getByText('Finanza').closest('li')!;
    expect(finance.textContent).toContain('Capacità3 su 5, può arrivare a 4 · stima incerta, tra 1,5 e 4,5');
    expect(finance.textContent).toContain('2,5 su 5');
    expect(finance.textContent).toContain('Tiene bassi i costi fissi');
    expect(finance.textContent).toContain('€\u00a09.000 al mese');
    expect(panel().textContent).toContain('Copre anche 2 posti vuoti');
    expect(panel().textContent).toContain('Conta anche la fama dell’amministratore e di chi presiede il consiglio');
  });

  test('says there is no board', () => {
    render(<Governance view={governance({ board: null })} teamCounts />);
    expect(panel().textContent).toContain('Non c’è un consiglio: l’azienda è ancora tutta dei fondatori.');
    expect(panel().textContent).not.toContain('Maggioranza');
  });

  test('marks the player’s seat and their delegate', () => {
    const seats = [
      seat(1, 'Anna Bruni', { isMe: true, mine: true, bloc: 'investors' }),
      seat(314, 'Tina Vero', { mine: true, bloc: 'investors', principal: { id: 1, name: 'Anna Bruni' } }),
      seat(300, 'Ugo Riva'),
    ];
    const blocs = { size: 5, founders: 1, investors: 2, independent: 0, vacant: 2, majority: 'none' } as const;
    render(<Governance view={governance({ board: { size: 5, seats, blocs, mine: 2 } })} teamCounts />);
    expect(within(panel()).getAllByText('Il tuo posto')).toHaveLength(1);
    expect(within(panel()).getByText('Il tuo posto').closest('li')!.textContent).toContain('Anna Bruni');
    expect(within(panel()).getByText('Tina Vero').closest('li')!.textContent).toContain('per conto di Anna Bruni');
    expect(panel().textContent).toContain('Hai 2 posti in questo consiglio.');
    expect(panel().textContent).toContain('2 posti da assegnare');
    expect(panel().textContent).toContain('Maggioranza: nessuno');
  });

  test('copes with a board without a Chair, with nobody in the posts and with nobody at the head', () => {
    const seats = [seat(300, 'Ugo Riva'), seat(312, 'Rita Orsi', { bloc: 'investors' })];
    const blocs = { size: 3, founders: 1, investors: 1, independent: 0, vacant: 1, majority: 'none' } as const;
    const empty = { finance: null, operations: null, commercial: null, product: null };
    render(<Governance view={governance({ ceo: null, execs: empty, board: { size: 3, seats, blocs, mine: 0 } })} teamCounts />);
    expect(within(panel()).queryByText('Presidente')).toBeNull();
    expect(panel().textContent).toContain('Oggi il consiglio non ha un Presidente');
    expect(panel().textContent).toContain('Nessuno in carica.');
    expect(within(panel()).getAllByText(/^Posto vuoto/)).toHaveLength(4);
    expect(panel().textContent).toContain('1 posto da assegnare');
    expect(panel().textContent).not.toMatch(/[{}]|undefined|NaN/);
  });

  test('hides pay where the view has none', () => {
    const view = governance();
    const unpaid = governance({
      ceo: { ...view.ceo!, salaryM: null },
      execs: { ...view.execs, finance: exec({ salaryM: null }), commercial: exec({ salaryM: null }) },
    });
    render(<Governance view={unpaid} teamCounts />);
    expect(panel().textContent).not.toContain('€');
    expect(panel().textContent).not.toContain('Compenso');
  });

  test('says so in a game begun before teams, and claims no effect there', () => {
    const view = governance();
    render(<Governance view={{ ...view, ceo: { ...view.ceo!, salaryM: null } }} teamCounts={false} />);
    expect(panel().textContent).toContain(
      'In questa partita, iniziata prima che esistessero le squadre, dirigenti e rotta non cambiano i conti dell’azienda.',
    );
    expect(panel().textContent).toContain('Equilibrio');
    for (const effect of ['cresce senza forzare', 'Tiene bassi', 'Fa crescere', 'con meno resa', 'Conta anche la fama', 'spostano i conti']) {
      expect(panel().textContent, effect).not.toContain(effect);
    }
    expect(within(panel()).getAllByText('Posto vuoto')).toHaveLength(2);
  });

  test('closes down to its title, and stays as it was left', () => {
    const { unmount } = render(<Governance view={governance()} teamCounts />);
    const fold = within(panel()).getByRole('button', { name: 'Nascondi il governo' });
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(fold);
    expect(within(panel()).getByRole('button', { name: 'Mostra il governo' }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Finanza')).toBeNull();
    unmount();
    render(<Governance view={governance()} teamCounts />);
    expect(screen.queryByText('Finanza')).toBeNull();
  });
});
