// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { FameRankingView } from '../../src/engine/viewTypes';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { PersonLink } from '../../src/ui/components/PersonLink';
import { Character } from '../../src/ui/screens/Character';
import { PersonPage } from '../../src/ui/screens/PersonPage';
import { Rankings } from '../../src/ui/screens/Rankings';
import { hrefOf, useStore } from '../../src/ui/store';
import { forgetRemembered } from '../../src/ui/useRemembered';
import { RULES, fakeClient, fameRow, giveSize, news, personView } from './helpers';

const initial = useStore.getState();
beforeEach(() => giveSize(400));
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  forgetRemembered();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const settle = () => act(async () => new Promise((done) => setTimeout(done)));

/** Answers what is asked so far with what `answers` has for it. */
async function answerAll(asked: ReturnType<typeof fakeClient>['asked'], answers: Record<string, unknown>) {
  for (let i = 0; i < 3; i++) {
    for (const question of asked.splice(0)) question.answer(answers[question.q]);
    await settle();
  }
}

describe('the card of a person', () => {
  test('shows fame, skill as a range, posts and attention', async () => {
    const { asked } = fakeClient();
    render(<PersonPage id={301} />);
    expect(asked[0]).toMatchObject({ q: 'person', args: [301] });
    await answerAll(asked, { person: personView() });
    const page = screen.getByTestId('person-page');
    expect(within(page).getByRole('heading', { level: 1 }).textContent).toBe('Lia Sala');
    expect(page.textContent).toContain('44 anni');
    expect(screen.getByTestId('person-fame').textContent).toContain('2,5 su 5');
    expect(screen.getByTestId('person-skill').textContent).toContain('2–3,5 su 5');
    expect(page.textContent).toContain('Attenzione: 55 su 100');
    expect(screen.queryByText('Oltre il limite: rende meno in ogni incarico operativo.')).toBeNull();
    const roles = within(screen.getByTestId('person-roles')).getAllByRole('listitem');
    expect(roles.map((r) => r.textContent)).toEqual([
      expect.stringMatching(/^Dirigente, Finanza.*Alfa.*1 mar 2026/),
      expect.stringMatching(/^Consigliere.*Beta.*1 giu 2025/),
    ]);
    expect(within(roles[0]!).getByRole('link', { name: 'Alfa' }).getAttribute('href')).toBe('#/azienda/20');
    expect(page.textContent).not.toMatch(/[{}]|undefined|NaN/);
  });

  test('says what fame and skill are worth to a company only in a game where they are worth something', async () => {
    const { asked } = fakeClient();
    const { unmount } = render(<PersonPage id={301} />);
    await answerAll(asked, { person: personView(), rules: RULES });
    expect(screen.getByTestId('person-page').textContent).toContain('la fama porta clienti');
    // The table of the game being played, in words.
    expect(screen.getByTestId('fame-sales').textContent)
      .toContain('con 2 stelle +10%, con 3 stelle +20%, con 4 stelle +30%, con 5 stelle +50%');
    expect(screen.getByTestId('person-page').textContent).not.toMatch(/[{}]|undefined|NaN|tre stelle e mezzo/);
    expect(screen.getByTestId('person-page').textContent).toContain('spostano crescita, costi e qualità');
    expect(screen.getByTestId('fame-sales').textContent).toContain('più è difficile salire ancora');
    unmount();
    // In a game of the first version with teams it is as easy near the top as below.
    const second = render(<PersonPage id={301} />);
    await answerAll(asked, { person: personView(), rules: { ...RULES, fameGetsHarder: false } });
    expect(screen.getByTestId('fame-sales').textContent).toContain('con 5 stelle +50%');
    expect(screen.getByTestId('person-page').textContent).not.toContain('più è difficile salire ancora');
    second.unmount();
    render(<PersonPage id={301} />);
    await answerAll(asked, { person: personView(), rules: { ...RULES, teamCounts: false } });
    const old = screen.getByTestId('person-page').textContent!;
    expect(old).not.toContain('la fama porta clienti');
    expect(screen.queryByTestId('fame-sales')).toBeNull();
    expect(old).not.toContain('spostano crescita');
    expect(old).toContain('In questa partita, iniziata prima che esistessero le squadre');
  });

  test('says when a person is above the limit', async () => {
    const { asked } = fakeClient();
    render(<PersonPage id={301} />);
    await answerAll(asked, { person: personView({ attention: 120 }) });
    expect(screen.getByTestId('person-page').textContent).toContain('Attenzione: 120 su 100');
    expect(screen.getByText('Oltre il limite: rende meno in ogni incarico operativo.')).toBeTruthy();
  });

  test('tells the player that they know their own skill, and shows it as one figure', async () => {
    const { asked } = fakeClient();
    render(<PersonPage id={1} />);
    const me = personView({ id: 1, name: 'Anna Bruni', isPlayer: true, skillStars: { low: 3, high: 3 }, roles: [], attention: 0 });
    await answerAll(asked, { person: me });
    expect(screen.getByTestId('person-skill').textContent).toContain('3 su 5');
    expect(screen.getByTestId('person-page').textContent).toContain('Le tue capacità le conosci con esattezza');
    expect(screen.getByTestId('person-page').textContent).toContain('Oggi non hai incarichi');
    expect(screen.getByText('Tu')).toBeTruthy();
  });

  test('says of an id that is nobody’s that nothing is left of them, and of the dead when they lived and what they did', async () => {
    const { asked } = fakeClient();
    const { unmount } = render(<PersonPage id={999} />);
    await answerAll(asked, { person: null });
    expect(screen.getByText(/^Di questa persona non resta traccia/)).toBeTruthy();
    unmount();
    render(<PersonPage id={301} />);
    const dead = personView({
      alive: false, diedIso: '2041-01-01', age: 57, roles: [], attention: 0, skillStars: null,
      wealthAtDeath: { low: 12_000_000_00, high: 19_000_000_00, exact: false },
      pastRoles: [
        { companyId: 20, companyName: 'Alfa', kind: 'ceo', area: null, fromIso: '2030-03-01', toIso: '2041-01-01' },
        { companyId: null, companyName: 'Gamma', kind: 'cLevel', area: 'finance', fromIso: '2021-03-01', toIso: '2025-05-01' },
      ],
    });
    await answerAll(asked, { person: dead });
    expect(screen.getByText('Non è più in vita')).toBeTruthy();
    expect(screen.getByTestId('person-life').textContent).toBe('11 feb 1983 – 1 gen 2041, 57 anni');
    expect(screen.getByTestId('person-wealth').textContent).toContain('12');
    // Nobody ever knew how good they were, and nobody comes to know it now.
    expect(screen.queryByTestId('person-skill')).toBeNull();
    expect(screen.queryByTestId('person-roles')).toBeNull();
    const past = within(screen.getByTestId('person-past-roles')).getAllByRole('listitem');
    expect(past.map((r) => r.textContent)).toEqual(['Amministratore delegatoAlfadal 2030 al 2041', 'Dirigente, FinanzaGammadal 2021 al 2025']);
    // A company of which only the name is left has no page to go to.
    expect(past.map((r) => within(r).queryAllByRole('link').length)).toEqual([1, 0]);
    expect(screen.getByTestId('person-page').textContent).not.toMatch(/[{}]|undefined|NaN/);
  });

  test('opens from a name', () => {
    const go = vi.fn();
    useStore.setState({ go });
    render(<PersonLink id={301} name="Lia Sala" />);
    const link = screen.getByRole('link', { name: 'Lia Sala' });
    expect(link.getAttribute('href')).toBe('#/persona/301');
    fireEvent.click(link);
    expect(go).toHaveBeenCalledWith('person', { personId: 301 });
    expect(hrefOf('person', { personId: 301 })).toBe('#/persona/301');
  });

  test('a piece of news about a person leads to their card', () => {
    const hired = news('execHired', { personId: 7, personName: 'Lia Sala', data: { area: 'finance' } });
    render(<NewsLine news={hired} />);
    expect(screen.getByRole('link', { name: 'Lia Sala' }).getAttribute('href')).toBe('#/persona/7');
    cleanup();
    // Somebody the game no longer knows by id is named without a link.
    render(<NewsLine news={{ ...hired, personId: null }} />);
    expect(screen.queryByRole('link', { name: 'Lia Sala' })).toBeNull();
    expect(screen.getByText(/Lia Sala/)).toBeTruthy();
  });
});

describe('the ranking by fame', () => {
  const FAME: FameRankingView = {
    rows: [
      fameRow(1, { post: { kind: 'ceo', companyId: 20, companyName: 'Alfa' }, fameStars: 5 }),
      fameRow(2, { fameStars: 4.5 }),
    ],
    me: fameRow(1284, { id: 1, name: 'Anna Bruni', fameStars: 2, isPlayer: true }),
    total: 5210,
  };
  const WEALTH = { rows: [], me: null, total: 0 };

  test('lists stars and the player’s place', async () => {
    const { asked } = fakeClient();
    render(<Rankings />);
    await answerAll(asked, { rankings: WEALTH, fameRanking: FAME });
    expect(screen.queryByText('Persone più famose')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Fama' }));
    expect(asked.some((a) => a.q === 'fameRanking' && a.args[0] === 100)).toBe(true);
    await answerAll(asked, { rankings: WEALTH, fameRanking: FAME });
    expect(screen.getByRole('heading', { name: 'Persone più famose' })).toBeTruthy();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows[0]!.textContent).toContain('Persona 1');
    expect(rows[0]!.textContent).toContain('5 su 5');
    expect(rows[0]!.textContent).toContain('Amministratore delegato, Alfa');
    expect(rows[1]!.textContent).toContain('4,5 su 5');
    expect(rows[1]!.textContent).toContain('Nessun incarico');
    expect(within(rows[0]!).getByRole('link', { name: 'Persona 1' }).getAttribute('href')).toBe('#/persona/101');
    const mine = screen.getByTestId('my-fame-rank');
    expect(mine.textContent).toContain('La tua posizione: 1.284ª su 5.210');
    expect(mine.textContent).toContain('2 su 5');
  });

  test('the ranking by wealth is still the first shown, and its names lead to the cards', async () => {
    const { asked } = fakeClient();
    render(<Rankings />);
    const rich = { rank: 1, id: 101, name: 'Persona 1', value: { low: 9_000_00, high: 11_000_00, exact: false }, isPlayer: false };
    for (let i = 0; i < 3; i++) {
      for (const q of asked.splice(0)) q.answer(q.args[0] === 'persons' ? { rows: [rich], me: null, total: 1 } : WEALTH);
      await settle();
    }
    expect(screen.getByRole('heading', { name: 'Persone più ricche' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Persona 1' }).getAttribute('href')).toBe('#/persona/101');
  });
});

describe('the player’s own standing', () => {
  test('is on their page: fame, their skill as one figure, their place, and the way to their card', async () => {
    const { asked } = fakeClient();
    render(<Character />);
    const me = personView({ id: 1, name: 'Anna Bruni', isPlayer: true, skillStars: { low: 2.5, high: 2.5 }, fameStars: 1.5, roles: [], attention: 5 });
    await answerAll(asked, {
      character: { name: 'Anna Bruni', age: 35, sex: 'f', cash: 0, netWorth: { low: 0, high: 0, exact: true }, lifestyle: 1, salaryM: 0, livingM: 0, lossCarry: 0, taxPaidTotal: 0, negativeMonths: 0 },
      rules: RULES,
      fameRanking: { rows: [], me: fameRow(9381, { id: 1, name: 'Anna Bruni', isPlayer: true, fameStars: 1.5 }), total: 9803 },
      person: me,
    });
    const box = screen.getByTestId('standing');
    expect(box.textContent).toContain('La tua fama1,5 su 5');
    expect(box.textContent).toContain('Le tue capacità2,5 su 5');
    expect(box.textContent).toContain('9.381ª su 9.803');
    expect(box.textContent).toContain('5 su 100');
    expect(within(box).getByRole('link', { name: 'Apri la tua scheda' }).getAttribute('href')).toBe('#/persona/1');
  });
});
