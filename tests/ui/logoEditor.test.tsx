// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { logosIt as t } from '../../src/i18n/logos.it';
import { generateLogo } from '../../src/logos/generate';
import { readLogo } from '../../src/logos/rules';
import type { Logo } from '../../src/logos/types';
import { LogoEditor } from '../../src/ui/components/logos/LogoEditor';
import { LogoMark } from '../../src/ui/components/logos/LogoMark';

afterEach(cleanup);

const LOGO: Logo = {
  shape: 'circle', symbol: 'gear', text: 'AO', face: 'linear', ground: '#16264a', ink: '#ffffff', layout: 'above',
};

function open(initial: Logo | undefined = LOGO) {
  const onSave = vi.fn<(logo: Logo) => void>();
  const onCancel = vi.fn();
  let next = 0;
  render(<LogoEditor company="Alvella Officine" sector="industria" initial={initial} random={() => (next += 0.137) % 1} onSave={onSave} onCancel={onCancel} />);
  const choice = (group: string, name: string) => within(screen.getByRole('radiogroup', { name: group })).getByRole<HTMLInputElement>('radio', { name });
  return {
    onSave, onCancel, choice,
    pick: (group: string, name: string) => fireEvent.click(choice(group, name)),
    write: (text: string) => fireEvent.change(screen.getByRole('textbox', { name: t.textTitle }), { target: { value: text } }),
    saved: () => {
      fireEvent.click(screen.getByRole('button', { name: t.save }));
      return onSave.mock.lastCall?.[0];
    },
  };
}

describe('LogoEditor', () => {
  test('starts from the logo the company has, and gives it back as it was', () => {
    const { choice, saved } = open();
    expect(choice(t.shapeTitle, 'Cerchio').checked).toBe(true);
    expect(choice(t.symbolTitle, 'Ingranaggio').checked).toBe(true);
    expect(choice(t.groundTitle, 'Blu notte').checked).toBe(true);
    expect(saved()).toEqual(LOGO);
  });

  test('changes each part, and saves what is shown', () => {
    const { pick, write, saved } = open();
    pick(t.shapeTitle, 'Scudo');
    pick(t.symbolTitle, 'Incudine');
    pick(t.layoutTitle, 'Affiancati');
    pick(t.faceTitle, 'Robusto');
    pick(t.groundTitle, 'Rosso');
    pick(t.inkTitle, 'Avorio');
    write('al');
    expect(saved()).toEqual({
      shape: 'shield', symbol: 'anvil', layout: 'beside', face: 'slab', ground: '#cf2f35', ink: '#f7f0de', text: 'AL',
    });
  });

  test('shows the symbols of one category, or all of them', () => {
    const { pick, saved } = open();
    expect(within(screen.getByRole('radiogroup', { name: t.symbolTitle })).queryByRole('radio', { name: 'Uva' })).toBeNull();
    fireEvent.change(screen.getByRole('combobox', { name: t.groupLabel }), { target: { value: 'all' } });
    pick(t.symbolTitle, 'Uva');
    expect(saved()?.symbol).toBe('grapes');
  });

  test('does not offer a colour that could not be read, and changes one that no longer can', () => {
    const { choice, pick, saved } = open();
    expect(choice(t.inkTitle, 'Prugna: non si leggerebbe').disabled).toBe(true);
    pick(t.groundTitle, 'Avorio');
    expect(screen.getByRole('status').textContent).toMatch(/Colore di simbolo e scritta cambiato/);
    const logo = saved()!;
    expect(logo.ground).toBe('#f7f0de');
    expect(logo.ink).not.toBe('#ffffff');
    expect(readLogo(logo)).toEqual(logo);
  });

  test('says when a shape has no room for the layout', () => {
    const { choice, pick } = open({ ...LOGO, layout: 'band' });
    pick(t.shapeTitle, 'Rombo');
    expect(choice(t.layoutTitle, 'Simbolo sopra').checked).toBe(true);
    expect(choice(t.layoutTitle, 'Fascia').disabled).toBe(true);
    expect(screen.getByRole('status').textContent).toContain('Simbolo sopra');
  });

  test('asks for a letter where letters are shown', () => {
    const { pick, write, saved, onSave } = open();
    write('東京');
    expect(screen.getByRole('alert').textContent).toBe(t.textMissing);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: t.save }).disabled).toBe(true);
    saved();
    expect(onSave).not.toHaveBeenCalled();
    pick(t.layoutTitle, 'Solo simbolo');
    expect(saved()).toMatchObject({ layout: 'symbol', text: '' });
  });

  test('gives a long text back when the layout has room for it again', () => {
    const { pick, write, saved } = open();
    write('Officine');
    pick(t.layoutTitle, 'Affiancati');
    expect(saved()?.text).toBe('OFF');
    pick(t.layoutTitle, 'Simbolo sopra');
    expect(saved()?.text).toBe('OFFICINE');
  });

  test('proposes others, all valid, and goes back through them', () => {
    const { saved } = open();
    const seen = [saved()!];
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByRole('button', { name: t.propose }));
      seen.push(saved()!);
    }
    expect(new Set(seen.map((l) => JSON.stringify(l))).size).toBe(6);
    expect(seen.every((logo) => readLogo(logo) !== null)).toBe(true);
    for (const before of seen.slice(0, -1).reverse()) {
      fireEvent.click(screen.getByRole('button', { name: t.back }));
      expect(saved()).toEqual(before);
    }
    expect(screen.getByRole<HTMLButtonElement>('button', { name: t.back }).disabled).toBe(true);
  });

  test('starts from a proposal where there is no logo yet', () => {
    const onSave = vi.fn<(logo: Logo) => void>();
    render(<LogoEditor company="Alvella Officine" sector="industria" random={() => 0.5} onSave={onSave} onCancel={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(readLogo(onSave.mock.lastCall![0])).not.toBeNull();
  });

  test('leaves without saving', () => {
    const { onSave, onCancel } = open();
    fireEvent.click(screen.getByRole('button', { name: t.cancel }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('LogoMark', () => {
  test('has a name, or is only a decoration beside one', () => {
    const { container, rerender } = render(<LogoMark logo={LOGO} size={64} label="Logo di Alvella" />);
    expect(screen.getByRole('img', { name: 'Logo di Alvella' }).getAttribute('width')).toBe('64');
    rerender(<LogoMark logo={LOGO} size={20} />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  test('draws every generated logo without a gap in its data', () => {
    for (let i = 0; i < 300; i++) {
      const { container, unmount } = render(<LogoMark logo={generateLogo(3, i, 'Arvello Hub', 'media')} size={i % 2 === 0 ? 20 : 128} />);
      expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/);
      unmount();
    }
  });
});
