// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fill } from '../../src/i18n/it';
import { logosIt } from '../../src/i18n/logos.it';
import type { LayeredLogo } from '../../src/logos/v2/model';
import '../../src/logos/v2/styles';
import { readSavedLogo, saveLogo } from '../../src/logos/v2/save';
import { LogoEditor } from '../../src/ui/components/logos/LogoEditor';

const t = logosIt.describe;
afterEach(cleanup);
// Every step draws the logo and its tiles again, which takes long where other work is going on.
vi.setConfig({ testTimeout: 30_000 });

function open() {
  const onSave = vi.fn<(logo: LayeredLogo) => void>();
  render(<LogoEditor company="Alvella Officine" sector="industria" startWith="describe" random={() => 0.3} onSave={onSave} onCancel={() => {}} />);
  const results = () => within(screen.getByRole('list', { name: t.results })).getAllByRole('button', { name: /^Proposta/ });
  return {
    onSave, results,
    names: () => results().map((b) => b.getAttribute('aria-label')!),
    press: (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name })),
    describe: (text: string) => {
      fireEvent.change(screen.getByRole('textbox', { name: t.text }), { target: { value: text } });
      fireEvent.click(screen.getByRole('button', { name: t.submit }));
    },
    chips: () => screen.queryAllByRole('button', { name: /^Togli: / }).map((b) => b.textContent),
  };
}

describe('Descrivi il tuo logo', () => {
  test('starts with the name and the sector of the company', () => {
    open();
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: t.company }).value).toBe('Alvella Officine');
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: t.sector }).value).toBe('industria');
    expect(screen.queryByRole('list', { name: t.results })).toBeNull();
  });

  test('gives eight proposals of what was described, and eight more', () => {
    const { describe: ask, names, press } = open();
    ask('un leone blu elegante');
    const first = names();
    expect(first).toHaveLength(8);
    expect(first.filter((n) => n.includes('Leone')).length).toBeGreaterThanOrEqual(4);
    press(t.more);
    expect(names()).toHaveLength(8);
    expect(names()).not.toEqual(first);
  });

  test('undoes the choice of a proposal from the keyboard', async () => {
    const { describe: ask, results, onSave } = open();
    const save = async () => {
      await new Promise((r) => setTimeout(r, 140));
      fireEvent.click(screen.getByRole('button', { name: logosIt.save }));
      return onSave.mock.lastCall![0];
    };
    ask('un leone blu');
    fireEvent.click(results()[0]!);
    const chosen = await save();
    fireEvent.keyDown(document.activeElement!, { key: 'z', ctrlKey: true });
    expect(await save()).not.toEqual(chosen);
  });

  test('shows as a colour what it read as a colour', () => {
    const { describe: ask } = open();
    ask('due limoni, color arancio');
    expect(screen.getAllByRole('button', { name: /^Togli: / }).map((b) => b.querySelector('.logo-swatch') !== null)).toEqual([false, true]);
  });

  test('shows what it understood, and changes the proposals when something is taken away', () => {
    const { describe: ask, chips, names, press } = open();
    ask('un leone, una stella, non rosso');
    expect(chips()).toEqual(['leone', 'stella', 'non rosso']);
    press(fill(t.remove, { wish: 'leone' }));
    expect(chips()).toEqual(['stella', 'non rosso']);
    expect(names().some((n) => n.includes('Leone'))).toBe(false);
  });

  test('says what it has no drawing for, what it did not use, and that it copies nobody', () => {
    const { describe: ask } = open();
    ask('una giraffa zigrinata come la Nike');
    const notes = screen.getByTestId('logo-notes').textContent;
    expect(notes).toContain('Non ho un disegno per: giraffa. Al suo posto: cervo.');
    expect(notes).toContain('zigrinata');
    expect(notes).toContain('Non imito i marchi di altri: nike.');
  });

  test('says so when the text calls for no image', () => {
    const { describe: ask, names } = open();
    ask('');
    expect(screen.getByTestId('logo-notes').textContent).toContain(t.nothing);
    expect(names()).toHaveLength(8);
  });

  test('takes style and colours from the quick choices too', () => {
    const { describe: ask, chips, names } = open();
    fireEvent.click(screen.getByRole('button', { name: 'elegante' }));
    fireEvent.click(screen.getByRole('button', { name: 'Verde' }));
    ask('una casa');
    expect(chips()).toEqual(['casa', 'elegante', 'verde']);
    expect(names().filter((n) => /verde/i.test(n)).length).toBeGreaterThanOrEqual(7);
    // Taking away its chip lets the choice go.
    fireEvent.click(screen.getByRole('button', { name: 'Togli: verde' }));
    expect(screen.getByRole('button', { name: 'Verde' }).getAttribute('aria-pressed')).toBe('false');
  });

  test('varies one of them, and goes back', () => {
    const { describe: ask, names, press } = open();
    ask('un leone');
    const before = names();
    press(fill(t.likeOf, { n: '2' }));
    expect(names()).toHaveLength(8);
    expect(names()).not.toEqual(before);
    press(t.backToAll);
    expect(names()).toEqual(before);
  });

  test('opens the chosen one in the editor as elements, where it can be changed and saved, and keeps the others', async () => {
    const { describe: ask, names, results, onSave, press } = open();
    ask('un leone');
    const before = names();
    fireEvent.click(results()[0]!);
    expect(screen.queryByRole('list', { name: t.results })).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: /^Seleziona Leone/ })[0]!);
    press('Rosso');
    await waitFor(() => {
      press(logosIt.save);
      const saved = onSave.mock.lastCall![0];
      expect(readSavedLogo(saveLogo(saved))).toEqual(saved);
      expect(saved.elements.find((e) => e.kind === 'symbol')).toMatchObject({ id: expect.stringMatching(/^lion\./), colours: expect.arrayContaining(['#cf2f35']) });
    });
    press(t.tab);
    expect(names()).toEqual(before);
  });

  test('refuses a file that is no picture, or too heavy, without opening it', async () => {
    open();
    const input = screen.getByLabelText<HTMLInputElement>(t.picture);
    fireEvent.change(input, { target: { files: [new File(['<svg/>'], 'a.png', { type: 'image/png' })] } });
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(t.pictureErrors.kind));
    const heavy = new File([new Uint8Array(10)], 'b.png', { type: 'image/png' });
    Object.defineProperty(heavy, 'size', { value: 50_000_000 });
    fireEvent.change(input, { target: { files: [heavy] } });
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/troppo grande/));
  });
});
