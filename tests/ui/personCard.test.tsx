// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { PersonCard } from '../../src/ui/components/person/PersonCard';
import { hueOf, initialsOf } from '../../src/ui/components/person/familyLook';
import { outfitOf } from '../../src/ui/components/person/view';
import type { PersonCardView } from '../../src/ui/components/person/view';
import { FACES, FOUNDER_REMEMBERED, MYSELF, NAMES_AT_THE_LIMIT, REAL_NAME, TYCOON, UNKNOWN } from './samples/person';

afterEach(cleanup);
const show = (person: PersonCardView, faces = FACES) => render(<PersonCard person={person} faces={faces} />).container;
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
    expect(years.slice(0, 3)).toEqual(['1956', '1984', '2001']);
    expect(story.textContent).toContain('Fonda Corsanti Tessuti');
    expect(story.textContent).toContain('Sale al numero 12 fra le persone più ricche');
    expect(story.textContent).toContain('Vede fallire un’azienda di cui non resta il nome');
    expect(within(story).queryByRole('link', { name: 'Filatura Ollona' })).toBeNull();
    expect(within(story).getByRole('link', { name: 'Lanificio Brenta' }).getAttribute('href')).toBe('#/azienda/30');
  });

  test('says in one line that little is known, and promises nothing', () => {
    const card = show(UNKNOWN);
    expect(part('person-story').querySelectorAll('p')).toHaveLength(1);
    expect(part('person-story').textContent).toContain('Della sua vita non si conosce ancora nessun fatto importante.');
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
  });

  test('speaks to the player about themselves', () => {
    const card = show(MYSELF);
    expect(card.textContent).toContain('La tua vita, anno per anno');
    expect(card.textContent).toContain('Fondi Quadrivio');
    expect(card.textContent).toContain('Che cosa possiedi');
    expect(card.textContent).not.toMatch(/La sua vita|Non risultano sue/);
  });

  test('keeps the place of a face that has not come yet, and leaves nothing unsaid', () => {
    const card = show(TYCOON, new Map());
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
