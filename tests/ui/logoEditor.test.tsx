// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fill } from '../../src/i18n/it';
import { logoEditorIt as e } from '../../src/i18n/logoEditor.it';
import { logosIt as t } from '../../src/i18n/logos.it';
import { generateLogo } from '../../src/logos/generate';
import type { Logo } from '../../src/logos/types';
import type { LayeredLogo } from '../../src/logos/v2/model';
import { readSavedLogo, saveLogo } from '../../src/logos/v2/save';
import { LayeredMark } from '../../src/ui/components/logos/LayeredMark';
import { LogoEditor } from '../../src/ui/components/logos/LogoEditor';
import { LogoMark } from '../../src/ui/components/logos/LogoMark';

afterEach(cleanup);

const LOGO: LayeredLogo = {
  style: 'geometrico', width: 100,
  elements: [
    { kind: 'shape', id: 'disco', x: 50, y: 50, size: 96, colours: ['#16264a'] },
    { kind: 'symbol', id: 'lion.geometrico', x: 50, y: 45, size: 60, colours: ['#f2a03d', '#d9572b', '#ffd98a', '#5a1f2b'] },
    { kind: 'text', text: 'ALVELLA', face: 'grottesco', x: 50, y: 85, size: 9, colours: ['#ffffff'] },
  ],
};

function open(initial: LayeredLogo | undefined = LOGO) {
  const onSave = vi.fn<(logo: LayeredLogo) => void>();
  const onCancel = vi.fn();
  render(<LogoEditor company="Alvella Officine" sector="industria" initial={initial} random={() => 0.4} onSave={onSave} onCancel={onCancel} />);
  const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: t.save });
  return {
    onSave, onCancel, press,
    layer: (name: string) => press(fill(e.layers.select, { name })),
    canvas: () => screen.getByRole('application'),
    field: (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } }),
    /** What would be saved, once the editor has caught up. */
    saved: async () => {
      await new Promise((r) => setTimeout(r, 140));
      await waitFor(() => expect(saveButton().disabled).toBe(false));
      fireEvent.click(saveButton());
      return onSave.mock.lastCall![0];
    },
  };
}

describe('LogoEditor', () => {
  test('starts from the logo the company has, and gives it back as it was', async () => {
    expect(await open().saved()).toEqual(LOGO);
  });

  test('starts from an example with the name of the company where there is no logo yet', async () => {
    const onSave = vi.fn<(logo: LayeredLogo) => void>();
    render(<LogoEditor company="Alvella Officine" sector="industria" random={() => 0.5} onSave={onSave} onCancel={() => {}} />);
    await new Promise((r) => setTimeout(r, 140));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    const logo = onSave.mock.lastCall![0];
    expect(readSavedLogo(saveLogo(logo))).toEqual(logo);
  });

  test('moves, sizes, turns, reorders and deletes the selected element by keyboard', async () => {
    const { layer, canvas, saved } = open();
    layer('Leone');
    for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowDown', '+', '.', 'PageUp']) fireEvent.keyDown(canvas(), { key });
    fireEvent.keyDown(canvas(), { key: 'ArrowUp', shiftKey: true });
    const logo = await saved();
    expect(logo.elements[2]).toMatchObject({ id: 'lion.geometrico', x: 48, y: 41, size: 62, turn: 5 });
    fireEvent.keyDown(canvas(), { key: 'Delete' });
    expect((await saved()).elements.map((x) => x.kind)).toEqual(['shape', 'text']);
  });

  test('undoes a run of small steps at once, and redoes it', async () => {
    const { layer, canvas, press, saved } = open();
    layer('Leone');
    for (let i = 0; i < 4; i++) fireEvent.keyDown(canvas(), { key: 'ArrowRight' });
    expect((await saved()).elements[1]!.x).toBe(54);
    press(e.canvas.undo);
    expect(await saved()).toEqual(LOGO);
    fireEvent.keyDown(canvas(), { key: 'y', ctrlKey: true });
    expect((await saved()).elements[1]!.x).toBe(54);
  });

  test('drags with the pointer, and snaps to the middle', async () => {
    const { canvas, saved } = open();
    canvas().getBoundingClientRect = () => ({ left: 0, top: 0, width: 126, height: 126, right: 126, bottom: 126, x: 0, y: 0, toJSON: () => ({}) });
    const lion = canvas().querySelector('[data-index="1"]')!;
    fireEvent.pointerDown(lion, { button: 0, clientX: 63, clientY: 60 });
    fireEvent.pointerMove(canvas(), { clientX: 83, clientY: 75 });
    fireEvent.pointerMove(canvas(), { clientX: 93, clientY: 63, altKey: true });
    expect((await saved()).elements[1]).toMatchObject({ x: 80, y: 48 });
    fireEvent.pointerMove(canvas(), { clientX: 64, clientY: 90, altKey: false });
    fireEvent.pointerUp(canvas());
    expect((await saved()).elements[1]!.x).toBe(50);
    fireEvent.keyDown(canvas(), { key: 'z', ctrlKey: true });
    expect(await saved()).toEqual(LOGO);
  });

  test('colours one part, the one that was pressed on the drawing', async () => {
    const { canvas, press, saved } = open();
    fireEvent.pointerDown(canvas().querySelector('[data-index="1"][data-part="2"]')!, { button: 0, clientX: 1, clientY: 1 });
    fireEvent.pointerUp(canvas());
    press('Rosso');
    expect((await saved()).elements[1]!.colours).toEqual(['#f2a03d', '#d9572b', '#cf2f35', '#5a1f2b']);
  });

  test('gives an outline and takes it away', async () => {
    const { layer, press, saved } = open();
    layer('Leone');
    press(/^Contorno di Leone/);
    press('Bianco');
    expect((await saved()).elements[1]!.outline).toEqual({ width: 2, colour: '#ffffff' });
    press(e.colours.noOutline);
    expect(await saved()).toEqual(LOGO);
  });

  test('adds a shape behind, an ornament and a text in front, up to eight elements', async () => {
    const { press, saved } = open({ ...LOGO, elements: LOGO.elements.slice(1, 2) });
    press(e.add.shape);
    press('Aggiungi: Esagono');
    press(e.add.ornament);
    press('Aggiungi: Puntini');
    press(e.add.text);
    press('Aggiungi: Tondo');
    const logo = await saved();
    expect(logo.elements.map((x) => (x.kind === 'text' ? x.text : x.id))).toEqual(['esagono', 'lion.geometrico', 'puntini', 'Alvella Officine']);
    for (let i = 0; i < 4; i++) press('Aggiungi: Tondo');
    expect((await saved()).elements).toHaveLength(8);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Aggiungi: Tondo' }).disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: e.layers.duplicate }).disabled).toBe(true);
  });

  test('says which subjects the style does not have, and where they are', () => {
    const { press } = open({ ...LOGO, style: 'araldico' });
    press(e.add.symbol);
    const search = (word: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value: word } });
    const list = () => screen.getByRole('group', { name: 'Stemma araldico' });
    search('gufo');
    expect(list().textContent).toContain('«gufo» non è ancora disegnato in questo stile.');
    expect(within(list()).getByRole('button', { name: 'Aggiungi: Gufo' })).toBeTruthy();
    search('tazza');
    expect(within(list()).getByRole('button', { name: 'Aggiungi: Tazza, Mascotte' })).toBeTruthy();
    search('ornitorinco');
    expect(list().textContent).toContain('non è disegnato in nessuno stile');
  });

  test('writes on an arc, crosses initials, and warns without blocking', async () => {
    const { layer, field, saved } = open();
    layer('Testo «ALVELLA»');
    field(e.fields.line, 'down');
    expect((await saved()).elements[2]).toMatchObject({ arc: -45 });
    field(e.fields.line, 'straight');
    field(e.fields.text, 'AV');
    fireEvent.click(screen.getByRole('checkbox', { name: e.fields.laced }));
    expect((await saved()).elements[2]).toMatchObject({ text: 'AV', laced: true, drop: 38 });
    fireEvent.click(screen.getByRole('button', { name: 'Blu notte' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/si confonde/));
    expect((await saved()).elements[2]!.colours).toEqual(['#16264a']);
  });

  test('hides an element, and has nothing to save when none is seen', async () => {
    const { press, saved } = open({ ...LOGO, elements: LOGO.elements.slice(0, 2) });
    press('Nascondi Disco');
    expect((await saved()).elements[0]!.hidden).toBe(true);
    press('Nascondi Leone');
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: t.save }).disabled).toBe(true));
  });

  test('puts an example in the place of the logo, and gives the logo back', async () => {
    const { press, saved } = open();
    press(/^Parti da questo: Uccello/);
    const logo = await saved();
    expect(logo.elements.some((x) => x.kind === 'text' && x.text === 'alvella officine')).toBe(true);
    press(e.canvas.undo);
    expect(await saved()).toEqual(LOGO);
  });

  test('leaves without saving', () => {
    const { onSave, onCancel, press } = open();
    press(t.cancel);
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('LayeredMark', () => {
  test('is a picture with a name, or only a decoration, and is made once', () => {
    render(<><LayeredMark logo={LOGO} size={64} label="Logo di Alvella" /><LayeredMark logo={LOGO} size={128} label="Grande" /><LayeredMark logo={LOGO} size={20} /></>);
    const [large, larger] = [screen.getByRole('img', { name: 'Logo di Alvella' }), screen.getByRole('img', { name: 'Grande' })];
    expect(large.getAttribute('src')).toBe(larger.getAttribute('src'));
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });
});

describe('LogoMark', () => {
  const OLD: Logo = { shape: 'circle', symbol: 'gear', text: 'AO', face: 'linear', ground: '#16264a', ink: '#ffffff', layout: 'above' };
  test('has a name, or is only a decoration beside one', () => {
    const { container, rerender } = render(<LogoMark logo={OLD} size={64} label="Logo di Alvella" />);
    expect(screen.getByRole('img', { name: 'Logo di Alvella' }).getAttribute('width')).toBe('64');
    rerender(<LogoMark logo={OLD} size={20} />);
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
