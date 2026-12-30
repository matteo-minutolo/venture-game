// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import type { PersonView } from '../../src/engine/viewTypes';
import { personCard } from '../../src/i18n/person';
import { PersonCard } from '../../src/ui/components/person/PersonCard';
import { useFaceDrawer } from '../../src/ui/components/person/Portrait';
import { useStore } from '../../src/ui/store';
import { hueOf, initialsOf } from '../../src/ui/components/person/familyLook';
import { outfitOf } from '../../src/ui/components/person/view';
import { FACES, FOUNDER_REMEMBERED, MY_WHOLE_LIFE, MYSELF, NAMES_AT_THE_LIMIT, REAL_NAME, TYCOON, UNKNOWN, WHOLE_LIFE } from './samples/person';
import { personView } from './helpers';

const initial = useStore.getState();
beforeAll(useFaceDrawer.load);
beforeEach(() => useStore.setState({ faces: FACES }));
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});
const show = (person: PersonView) => render(<PersonCard person={person} />).container;
const part = (id: string) => screen.getByTestId(id);

describe('the card of a person', () => {
  test('tells who they are, what they do and own, and whom they come from', () => {
    const card = show(TYCOON);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Elvira Corsanti');
    expect(card.querySelector('.person-head')!.textContent).toContain('Famiglia Corsanti');
    expect(card.querySelector('.person-first')!.textContent).toBe('Presidente, Corsanti Tessuti e altri 2 incarichi');
    expect(card.querySelectorAll('.portrait-page svg.face')).toHaveLength(1);
    expect(within(part('person-roles')).getAllByRole('listitem')).toHaveLength(3);
    expect(within(part('person-owns')).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Corsanti Tessuti51,2%', 'Tessitura Addatra 20,0% e 30,0%', 'Lanificio Brenta8,4%']);
    expect(part('person-wealth').textContent).toMatch(/stima/i);
    const relatives = within(part('person-relatives')).getAllByRole('link');
    expect(relatives.map((a) => a.getAttribute('href'))).toEqual(['#/persona/402', '#/persona/403', '#/persona/404']);
  });

  test('tells the life by year, with a link only to what can still be opened', () => {
    show(TYCOON);
    const story = part('person-story');
    const years = [...story.querySelectorAll('.life-year')].map((x) => x.textContent);
    expect(years.slice(0, 3)).toEqual(['1956', '1984', '2009']);
    expect(story.textContent).toContain('Diventa amministratore delegato di Corsanti Tessuti');
    expect(story.textContent).toContain('Lascia l’incarico in Corsanti Tessuti');
    // What is not told is said.
    expect(story.textContent).toContain('Qui si leggono le aziende fondate, quelle portate in borsa e gli incarichi');
    expect(story.textContent).toContain('Vede fallire un’azienda di cui non resta il nome');
    expect(within(story).queryByRole('link', { name: 'Filatura Ollona' })).toBeNull();
    expect(within(story).getByRole('link', { name: 'Lanificio Brenta' }).getAttribute('href')).toBe('#/azienda/30');
  });

  test('of husband or wife says what they have, that it is known for they are married, and what they have inherited in their life and in that of who plays', () => {
    show(personView({ wealth: { low: 700_000_000_00, high: 704_000_000_00, exact: false }, wealthOf: 'spouse', life: [{ year: 2053, kind: 'heir', companyId: null, name: 'Rinaldo Sanna', sum: 702_300_000_00 }] }));
    const wealth = part('person-wealth').closest('.fact')!;
    expect(wealth.textContent).toMatch(/Patrimonio stimato.*700–704/);
    expect(document.body.innerHTML).toContain('Lo sai perché avete una casa in comune');
    expect(part('person-story').textContent!.replaceAll('\u00a0', ' ')).toContain('Eredita € 702,3 mln da Rinaldo Sanna');
    cleanup();
    show(personView({ isPlayer: true, life: [
      { year: 2053, kind: 'spouseHeir', companyId: null, name: 'Franca Sanna', relation: 'spouse', sex: 'f', sum: 702_300_000_00 }, { year: 2060, kind: 'greatHouse', companyId: null, name: 'Bruni' },
    ] }));
    const mine = part('person-story').textContent!.replaceAll('\u00a0', ' ');
    expect(mine).toContain('Una grossa eredità per tua moglie, Franca Sanna: € 702,3 mln');
    expect(mine).toContain('La tua famiglia diventa una grande famiglia');
    cleanup();
    show(personView({ life: [{ year: 2053, kind: 'spouseHeir', companyId: null, name: 'Franca Sanna', relation: 'spouse', sex: 'f', sum: 702_300_000_00 }, { year: 2060, kind: 'greatHouse', companyId: null, name: 'Bruni' }] }));
    expect(part('person-story').textContent!.replaceAll('\u00a0', ' ')).toContain('Una grossa eredità per chi ha sposato, Franca Sanna: € 702,3 mln');
    expect(part('person-story').textContent).toContain('La famiglia Bruni diventa una grande famiglia');
  });

  test('tells the player what they have studied, what they have become, and that they lead what they founded; and of a post left, which it was', () => {
    show(personView({ isPlayer: true, life: [
      { year: 2027, kind: 'foundedLed', companyId: 20, name: 'Alfa' }, { year: 2028, kind: 'studied', companyId: null, name: null, course: { courseId: 'serale', ability: 'finance', sectorId: null } },
      { year: 2029, kind: 'trait', companyId: null, name: null, trait: 'temprato' }, { year: 2029, kind: 'left', companyId: 20, name: 'Alfa', post: 'ceo' },
    ] }));
    const mine = part('person-story').textContent!;
    for (const line of ['Fondi Alfa, e la guidi tu', 'Finisci un corso: Laurea serale, Finanza', 'Il tuo carattere cambia: ora sei anche Tempra', 'Lasci la guida di Alfa']) expect(mine).toContain(line);
    cleanup();
    show(personView({ life: [{ year: 2029, kind: 'left', companyId: 20, name: 'Alfa', post: 'cLevel' }] }));
    expect(part('person-story').textContent).toContain('Lascia il posto di dirigente in Alfa');
  });

  test('says of each relative what they are, by who they are', () => {
    show(personView({ family: { id: 7, name: 'Sala', relatives: [
      { id: 1, name: 'Ada Sala', sex: 'f', tie: 'parent' }, { id: 2, name: 'Bruno Sala', sex: 'm', tie: 'parent' }, { id: 3, name: 'Ciro Sala', sex: 'm', tie: 'child' },
    ] } }));
    for (const word of ['madre', 'padre', 'figlio']) expect(document.body.textContent).toContain(word);
  });

  test('has a sentence for each thing that a life may tell, of others and of the player', () => {
    const times = (text: string) => part('person-story').textContent!.split(text).length - 1;
    show(WHOLE_LIFE);
    for (const text of [
      'Guida un’azienda per la prima volta', 'Fonda Montaldi Ottica', 'Porta in borsa Montaldi Ottica', 'Assume la presidenza di Montaldi Ottica',
      'Vede fallire Lenti del Garda', 'Muore a 82 anni',
    ]) expect(times(text), text).toBe(1);
    cleanup();
    show(MY_WHOLE_LIFE);
    for (const text of [
      'Entri fra i dirigenti di Bottega Nivale', 'Lasci il consiglio di Bottega Nivale', 'Compri le prime quote di Corsanti Tessuti', 'Vendi le ultime quote di Corsanti Tessuti',
      'Quadrivio entra in borsa', 'La tua fama arriva a 4 stelle', 'Quadrivio viene venduta', 'Seconda Bottega chiude',
      '«Una scuola vuole il tuo nome»', 'Nasce l’amicizia con Lia Sala', 'Comincia la rivalità con Bice Sala', 'Finisce la rivalità con Bice Sala', 'Impari il mestiere da Elio Neri', 'Insegni il mestiere a Gino Riva',
      'Sposi Sara Conti', 'Diventi genitore di Tea Conti', 'Ti separi da Sara Conti', 'Affronti una malattia grave',
    ]) expect(times(text), text).toBe(1);
    const kinds = new Set([...WHOLE_LIFE.life, ...MY_WHOLE_LIFE.life].map(({ kind }) => kind));
    expect(kinds.size).toBe(28);
    // Of who is not even remembered only the name is told.
    expect(within(part('person-story')).getByRole('link', { name: 'Lia Sala' }).getAttribute('href')).toBe('#/persona/301');
    expect(within(part('person-story')).queryByRole('link', { name: 'Gino Riva' })).toBeNull();
  });

  test('of a child tells no fame, posts, money or opinion; of a relative what they are to the player', () => {
    show(personView({ id: 801, age: 0, relation: 'child', opinion: null, abilities: [] }));
    expect(part('person-relation').textContent).toMatch(/^Per te: figli[oa]$/);
    for (const id of ['person-fame', 'person-wealth', 'person-roles', 'person-owns', 'person-opinion']) expect(screen.queryByTestId(id), id).toBeNull();
    expect(document.body.textContent).toContain('meno di un anno');
    cleanup();
    // What a child thinks has its reasons on their card, as anybody's.
    show(personView({ id: 801, age: 9, relation: 'child', abilities: [], opinion: { value: -10, tie: null, teaches: null, reasons: [{ kind: 'kin', value: 15, dateIso: null, companyName: null, cardId: null }] } as unknown as PersonView['opinion'] }));
    expect(screen.getByTestId('person-opinion').textContent).toContain('Ti vuole bene, ma fra voi c’è un po’ di distanza');
    cleanup();
    show(personView({ age: 62, relation: 'parent', opinion: null }));
    expect(screen.queryByTestId('person-opinion')).toBeNull();
    expect(screen.getByTestId('person-roles')).toBeTruthy();
  });

  test('counts one star as one', () => {
    show({ ...UNKNOWN, life: [{ year: 2030, kind: 'fame', companyId: null, name: null, n: 1 }] });
    expect(part('person-story').textContent).toContain('La sua fama arriva a 1 stella');
    expect(part('person-story').textContent).not.toContain('stelle');
  });

  test('says who of the relatives is dead, and shows many of them only when asked', () => {
    show(TYCOON);
    const said = () => within(part('person-relatives')).getAllByRole('listitem').map((li) => li.textContent);
    expect(said().map((x) => x!.includes('non è più in vita'))).toEqual([false, false, true]);
    cleanup();
    const many = Array.from({ length: 30 }, (_, i) => ({ id: 2000 + i, name: `Zeno Corsanti ${i}`, sex: 'm' as const, tie: 'relative' as const }));
    show({ ...TYCOON, family: { ...TYCOON.family, relatives: many } });
    expect(said()).toHaveLength(8);
    fireEvent.click(within(part('person-relatives')).getByRole('button', { name: 'Mostra gli altri 22' }));
    expect(said()).toHaveLength(30);
    expect(within(part('person-relatives')).queryByRole('button')).toBeNull();
  });

  test('does not promise a part that may be next to nothing', () => {
    show(NAMES_AT_THE_LIMIT);
    expect(part('person-owns').textContent).toContain('fino al 12,5%');
    expect(part('person-owns').textContent).not.toContain('<');
    expect(['0,5%', '1,2%', '8,4%', '11,0%', '18,0%', '85,0%'].map(personCard.upTo)).toEqual(['fino allo 0,5%', 'fino all’1,2%', 'fino all’8,4%', 'fino all’11,0%', 'fino al 18,0%', 'fino all’85,0%']);
  });

  test('says in one line that little is known, and promises nothing', () => {
    const card = show(UNKNOWN);
    expect(part('person-story').querySelectorAll('p')).toHaveLength(1);
    expect(part('person-story').textContent).toContain('Non c’è altro da raccontare');
    expect(part('person-wealth').textContent).toBe('Non è noto');
    expect(card.textContent).not.toMatch(/in arrivo|tratti|opinione/i);
  });

  test('remembers the dead: no posts or stakes of today, and what they were worth', () => {
    const card = show(FOUNDER_REMEMBERED);
    expect(screen.queryByTestId('person-roles')).toBeNull();
    expect(screen.queryByTestId('person-owns')).toBeNull();
    expect(part('person-past-roles').textContent).toContain('Officine Sartelli');
    expect(part('person-story').textContent).toContain('Muore a 77 anni');
    expect(card.querySelector('.portrait-dead')).not.toBeNull();
    expect(card.textContent).toContain('Patrimonio alla morte');
  });

  test('gives no face to who has the name of a real person, and says what is invented', () => {
    const card = show(REAL_NAME);
    expect(card.querySelector('svg.face')).toBeNull();
    expect(card.querySelector('.portrait-page')!.textContent).toBe('OP');
    expect(part('real-person').textContent).toContain('sono inventati');
    expect(part('person-story').textContent).toContain('Prima del 2027 il gioco non racconta niente.');
    expect(part('person-story').textContent).not.toContain('Nasce');
    expect(part('person-roles').textContent).not.toMatch(/ dal |20\d\d/);
    expect(part('person-past-roles').textContent).toContain('fino al 2028');
    cleanup();
    show({ ...REAL_NAME, alive: false, diedIso: '2029-02-01', roles: [] });
    expect(part('person-life').textContent).toBe('1 feb 2029, a 58 anni');
  });

  test('says when it is only what their shares are worth', () => {
    const card = show(NAMES_AT_THE_LIMIT);
    expect(card.textContent).toContain('Valore delle sue quote');
    expect(card.textContent).not.toContain('Patrimonio stimato');
    expect(outfitOf({ ...NAMES_AT_THE_LIMIT, wealth: { low: 100, high: 200, exact: false } }).means).toBe('comfortable');
    expect(outfitOf({ ...NAMES_AT_THE_LIMIT, wealth: { low: 100, high: 200, exact: false }, wealthOf: 'all' }).means).toBe('modest');
  });

  test('shows a long life from its latest facts, and the others when asked', () => {
    show({ ...MYSELF, life: Array.from({ length: 60 }, (_, i) => ({ year: 2030 + i, kind: 'bought' as const, companyId: null, name: `Alfa ${i}` })) });
    const story = within(part('person-story'));
    expect([story.queryByText(/Alfa 19$/), story.getByText(/Alfa 20$/), story.getByText(/Alfa 59$/)].map(Boolean)).toEqual([false, true, true]);
    fireEvent.click(story.getByRole('button', { name: 'Mostra i 20 fatti di prima' }));
    expect(story.getByText(/Alfa 0$/)).toBeTruthy();
    expect(story.queryByRole('button')).toBeNull();
  });

  test('speaks to the player about themselves', () => {
    const card = show(MYSELF);
    expect(card.textContent).toContain('La tua vita, anno per anno');
    expect(card.textContent).toContain('Fondi Quadrivio');
    expect(card.textContent).toContain('Che cosa possiedi');
    expect(card.textContent).not.toMatch(/La sua vita|Non risultano sue/);
  });

  test('keeps the place of a face that has not come yet, and leaves nothing unsaid', () => {
    useStore.setState({ faces: new Map() });
    const card = show(TYCOON);
    expect(card.querySelectorAll('.portrait')).toHaveLength(4);
    expect(card.querySelector('svg.face')).toBeNull();
    for (const person of [TYCOON, UNKNOWN, FOUNDER_REMEMBERED, REAL_NAME, MYSELF, NAMES_AT_THE_LIMIT]) {
      cleanup();
      expect(show(person).textContent).not.toMatch(/[{}]|undefined|null|NaN/);
    }
  });

  test('dresses them for their post and their purse', () => {
    expect(outfitOf(TYCOON)).toEqual({ dress: 'formal', means: 'rich' });
    expect(outfitOf(UNKNOWN)).toEqual({ dress: 'relaxed', means: 'comfortable' });
    expect(outfitOf(FOUNDER_REMEMBERED)).toEqual({ dress: 'formal', means: 'rich' });
  });

  test('gives a family always the same initials and colour', () => {
    expect([initialsOf('Sala'), initialsOf('De Santis'), initialsOf('dell’Orto'), initialsOf('')]).toEqual(['S', 'DS', 'DO', '']);
    expect(new Set([1, 2, 3, 4, 5].map(hueOf)).size).toBe(5);
  });
});
