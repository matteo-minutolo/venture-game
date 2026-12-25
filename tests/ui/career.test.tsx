// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CareerView, PersonView, RulesView } from '../../src/engine/viewTypes';
import { SideNav } from '../../src/ui/components/SideNav';
import { Career } from '../../src/ui/screens/Career';
import { Character } from '../../src/ui/screens/Character';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { PersonPage } from '../../src/ui/screens/PersonPage';
import { hrefOf, useStore } from '../../src/ui/store';
import { RULES, answerAll, character, companyView, fakeClient, giveSize, governance, personView, settle } from './helpers';
import { CAREER, CAREER_AT_START, CAREER_OF_OLD } from './samples/career';
import { COLLEAGUE, PERSON } from './samples/person';

const initial = useStore.getState();
beforeEach(() => giveSize(400));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

async function career(view: CareerView | null, rules: Partial<RulesView> = {}) {
  const { asked } = fakeClient();
  render(<Career />);
  await answerAll(asked, { career: view, rules: { ...RULES, ...rules } });
}
const part = (id: string) => screen.getByTestId(id);

describe('the career', () => {
  test('tells the posts with what they take, and the attention used next to its limit', async () => {
    await career(CAREER);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Carriera');
    const posts = within(part('career-posts')).getAllByRole('listitem');
    expect(posts.map((p) => p.textContent)).toEqual([
      expect.stringMatching(/^Presidente.*Alfa.*1 apr 2028.*attenzione 10/),
      expect.stringMatching(/^Consigliere.*Beta.*1 ott 2027.*attenzione 5/),
    ]);
    expect(within(posts[0]!).getByRole('link', { name: 'Alfa' }).getAttribute('href')).toBe('#/azienda/20');
    expect(part('career-attention').textContent).toContain('15 su 100');
    expect(part('career-attention').textContent).not.toContain('Oltre il limite');
    expect(part('career-past').textContent).toContain('Gamma');
    expect(document.body.textContent).not.toMatch(/[{}]|undefined|NaN/);
  });

  test('says what being over the limit costs', async () => {
    await career({ ...CAREER, attention: 125, focus: 0.8 });
    expect(part('career-attention').textContent).toContain('125 su 100');
    expect(part('career-attention').textContent).toMatch(/Oltre il limite.*solo l’80%/);
  });

  test('shows the five abilities, exact for today, with the studies, the fame and the place it gives', async () => {
    await career(CAREER);
    const rows = within(part('abilities')).getAllByRole('listitem');
    expect(rows).toHaveLength(5);
    expect(rows[0]!.textContent).toBe('Guida3 su 5, può arrivare a 4');
    expect(part('career-head').textContent).toContain('Studi: laurea, gestione d’impresa');
    expect(part('career-head').textContent).toContain('1,5 su 5');
    expect(part('career-head').textContent).toContain('412ª su 2.310');
  });

  test('tells how fame and abilities have gone, each in its own drawing and in a table for who cannot see it', async () => {
    await career(CAREER);
    const history = part('career-history');
    const drawings = within(history).getAllByRole('img');
    expect(drawings.map((d) => d.getAttribute('aria-label'))).toEqual([
      'Fama: da 1 a 1,5 stelle, dal 2028 al 2030', 'Guida: da 2,5 a 3 stelle, dal 2028 al 2030',
      'Finanza: ferma a 2,5 stelle, dal 2028 al 2030', 'Operazioni: ferma a 2,5 stelle, dal 2028 al 2030',
      'Commerciale: da 2 a 2,5 stelle, dal 2028 al 2030', 'Prodotto: ferma a 2 stelle, dal 2028 al 2030',
    ]);
    const table = within(history).getByRole('table');
    expect(within(table).getAllByRole('row').map((r) => r.textContent)).toEqual([
      'AnnoFamaGuidaFinanzaOperazioniCommercialeProdotto', '202812,52,52,522', '2029132,52,52,52', '20301,532,52,52,52',
    ]);
    // Under the pointer every drawing tells the same year.
    fireEvent.pointerMove(drawings[1]!, { clientX: 0 });
    expect(history.textContent).toContain('Nel 2028');
  });

  test('at the start says what to expect in place of what is not there yet', async () => {
    await career(CAREER_AT_START);
    expect(part('career-posts').textContent).toContain('Oggi non hai incarichi');
    expect(document.body.textContent).not.toContain('dentro il limite');
    expect(part('career-history').textContent).toContain('ogni anno');
    expect(screen.queryByTestId('career-past')).toBeNull();
  });

  test('of an old game says that abilities stand still, and shows nothing to reach', async () => {
    await career(CAREER_OF_OLD, { stillAbilities: true });
    const box = part('abilities');
    expect(box.textContent).toContain('In questa partita, cominciata prima, le capacità non cambiano nel tempo.');
    expect(box.textContent).not.toMatch(/può arrivare|trasparenti/);
    expect(box.querySelector('[data-part=maybe]')).toBeNull();
    expect(part('career-head').textContent).not.toContain('Studi');
    // Only fame moves: nothing is drawn of what stands still.
    expect(within(part('career-history')).getAllByRole('img')).toHaveLength(1);
    cleanup();
    await career({ ...CAREER_OF_OLD, history: [] }, { stillAbilities: true });
    expect(part('career-history').textContent).toContain('La fama si segna qui');
    expect(part('career-history').textContent).not.toContain('capacità');
  });

  test('is reached from the menu and from the page of the character, which no longer tells it itself', async () => {
    fakeClient();
    useStore.setState({ hasPlayer: true });
    render(<SideNav />);
    expect(screen.getByRole('link', { name: 'Carriera' }).getAttribute('href')).toBe('#/carriera');
    expect(hrefOf('career')).toBe('#/carriera');
    cleanup();
    useStore.setState({ hasPlayer: false });
    render(<SideNav />);
    expect(screen.queryByRole('link', { name: 'Carriera' })).toBeNull();
    cleanup();
    const { asked } = fakeClient();
    render(<Character />);
    await answerAll(asked, { character: character(), rules: RULES });
    expect(screen.getByRole('link', { name: 'Vai alla tua carriera' }).getAttribute('href')).toBe('#/carriera');
    expect(screen.queryByTestId('standing')).toBeNull();
  });
});

describe('the card of a person', () => {
  async function card(person: PersonView) {
    const { asked } = fakeClient();
    render(<PersonPage id={301} />);
    await answerAll(asked, { person, rules: RULES });
    return screen.getByTestId('person-page');
  }

  test('has the five abilities, the one of their post first, and a line for the studies', async () => {
    const page = await card(PERSON);
    const rows = within(part('abilities')).getAllByRole('listitem');
    expect(rows).toHaveLength(5);
    expect(rows[0]!.textContent).toMatch(/^Finanza.*3 su 5, può arrivare a 4,5/);
    expect(within(page).getByText('Studi: laurea, economia e finanza')).toBeTruthy();
    cleanup();
    await card(COLLEAGUE);
    expect(part('abilities').textContent).toContain('stima molto buona');
  });

  test('says nothing of the studies it does not know, and only the level of the shortest ones', async () => {
    expect((await card(personView())).textContent).not.toContain('Studi');
    cleanup();
    const page = await card(personView({ schooling: { level: 'basic', field: 'commercial' } }));
    expect(within(page).getByText('Studi: scuola dell’obbligo')).toBeTruthy();
  });

  test('keeps the note of a real name', async () => {
    await card(personView({ realName: 'whole' }));
    expect(screen.getByTestId('real-person')).toBeTruthy();
  });
});

test('the page of a company tells quality without a potential, and of its head only how they lead', async () => {
  const { asked } = fakeClient();
  render(<CompanyPage id={20} />);
  const view = companyView({
    governance: governance(), qualityStars: { low: 2, high: 4 }, ceo: { id: 300, name: 'Ugo Riva', age: 51 },
  });
  for (const question of asked.splice(0)) question.answer(question.q === 'company' ? view : null);
  await settle();
  const panel = screen.getByText('Qualità').closest('section')!;
  expect(panel.textContent).toContain('Qualità3 su 5 · stima incerta, tra 2 e 4');
  expect(panel.textContent).toContain('Come guida3 su 5, può arrivare a 4 · stima incerta');
});
