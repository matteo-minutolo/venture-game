// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, test } from 'vitest';
import { Abilities } from '../../src/ui/components/Abilities';
import { Governance } from '../../src/ui/components/Governance';
import { Stars } from '../../src/ui/components/Stars';
import { ability, governance } from './helpers';
import { ABILITIES_FROM_OUTSIDE, PERSON_OF_OLD } from './samples/person';

afterEach(cleanup);

/** How many stars wide the part drawn that way is; 0 if there is none. */
function drawn(container: HTMLElement, what: 'sure' | 'maybe'): number {
  const rect = container.querySelector(`[data-part=${what}] rect`);
  return rect === null ? 0 : Number(rect.getAttribute('width')) / 20;
}

describe('the stars', () => {
  test.each([
    [{ at: 3, upTo: 4, sureness: 'uncertain' }, 3, 1, '3 su 5, può arrivare a 4 · stima incerta'],
    [{ at: 2.5, upTo: 4.5, sureness: 'good' }, 2.5, 2, '2,5 su 5, può arrivare a 4,5 · stima buona'],
    [{ at: 4, upTo: 4, sureness: 'well' }, 4, 0, '4 su 5 · stima molto buona'],
    [{ at: 3, upTo: 4, sureness: 'exact' }, 3, 1, '3 su 5, può arrivare a 4'],
    [{ at: 3.5 }, 3.5, 0, '3,5 su 5'],
  ] as const)('of %j are solid for today, translucent up to what is within reach, and say so in words', (props, sure, maybe, text) => {
    const { container } = render(<Stars {...props} />);
    expect(drawn(container, 'sure')).toBe(sure);
    expect(drawn(container, 'maybe')).toBe(maybe);
    expect(container.textContent).toBe(text);
    // The drawing says nothing that the words do not.
    expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  test('say a wide range in words, and keep a narrow one for who asks', () => {
    const { container, rerender } = render(<Stars at={3} upTo={4} sureness="uncertain" range={{ low: 2, high: 4.5 }} />);
    expect(container.textContent).toBe('3 su 5, può arrivare a 4 · stima incerta, tra 2 e 4,5');
    rerender(<Stars at={3} upTo={4} sureness="well" range={{ low: 2.5, high: 3.5 }} />);
    expect(container.textContent).toBe('3 su 5, può arrivare a 4 · stima molto buona');
    expect(container.querySelector('[title]')!.getAttribute('title')).toContain('tra 2,5 e 3,5');
    // Where nobody says how sure it is, it is still said to be an estimate.
    rerender(<Stars at={3} range={{ low: 2, high: 4 }} />);
    expect(container.textContent).toBe('3 su 5 · stima, tra 2 e 4');
  });

  test('are told apart without colour: solid ones are filled, the others have an outline and a lighter fill, or none', () => {
    const css = readFileSync('src/ui/components/stars.css', 'utf8');
    const rule = (name: string) => css.match(new RegExp(`\\.${name} \\{([^}]*)\\}`))![1]!;
    expect(rule('star-empty')).toMatch(/fill: none/);
    for (const name of ['star-empty', 'star-maybe']) expect(rule(name)).toMatch(/stroke: /);
    expect(rule('star-maybe')).toMatch(/fill-opacity: 0\.[1-4]/);
  });
});

describe('the five abilities', () => {
  test('are in a list, the one their post asks for first and marked, and the word for the estimate is said once', () => {
    render(<Abilities views={ABILITIES_FROM_OUTSIDE} first={['finance']} mark="per l’incarico" />);
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.querySelector('.ability-name')!.textContent)).toEqual([
      'Finanza', 'Guida', 'Operazioni', 'Commerciale', 'Prodotto',
    ]);
    expect(rows[0]!.textContent).toContain('per l’incarico');
    expect(rows[1]!.textContent).not.toContain('per l’incarico');
    expect(rows[0]!.textContent).toContain('3 su 5, può arrivare a 4,5');
    expect(rows[0]!.textContent).toContain('tra 1,5 e 4,5');
    expect(screen.getAllByText('stima incerta')).toHaveLength(1);
    expect(screen.getByText('Le stelle piene dicono che cosa sa fare oggi, quelle trasparenti fin dove può arrivare.')).toBeTruthy();
  });

  test('say how sure each one is where they differ', () => {
    render(<Abilities views={[ability('lead', { sureness: 'good' }), ability('finance')]} />);
    const [lead, finance] = screen.getAllByRole('listitem');
    expect(lead!.textContent).toContain('stima buona');
    expect(finance!.textContent).toContain('stima incerta');
  });

  test('promise nothing where nobody can grow', () => {
    const { container } = render(<Abilities views={PERSON_OF_OLD.abilities} />);
    expect(container.textContent).not.toMatch(/può arrivare|trasparenti/);
    expect(container.querySelector('[data-part=maybe]')).toBeNull();
  });
});

test('whoever governs a company is told by the one ability of their post', () => {
  render(<Governance view={governance()} teamCounts />);
  const finance = within(screen.getByTestId('governance')).getByRole('heading', { name: 'Finanza' }).closest('li')!;
  expect(finance.textContent).toContain('3 su 5, può arrivare a 4 · stima incerta, tra 1,5 e 4,5');
  expect(finance.textContent).not.toMatch(/2–3,5/);
  expect(finance.querySelectorAll('svg')).toHaveLength(2);
});
