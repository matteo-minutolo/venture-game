// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fill } from '../../src/i18n/it';
import { logoEditorIt as e } from '../../src/i18n/logoEditor.it';
import { logosIt as t } from '../../src/i18n/logos.it';
import type { LayeredLogo } from '../../src/logos/v2/model';
import '../../src/logos/v2/styles';
import { readSavedLogo, saveLogo } from '../../src/logos/v2/save';
import { LayeredMark } from '../../src/ui/components/logos/LayeredMark';
import { LogoEditor } from '../../src/ui/components/logos/LogoEditor';

afterEach(cleanup);
// Every step draws the logo and its tiles again, which takes long where other work is going on.
vi.setConfig({ testTimeout: 30_000 });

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

  test('saves what was done a moment before, without waiting for the small sizes to follow', async () => {
    const { layer, canvas, press, saved, onSave } = open();
    await saved();
    layer('Leone');
    fireEvent.pointerDown(canvas().querySelector('[data-index="1"]')!, { button: 0, clientX: 50, clientY: 45 });
    fireEvent.pointerMove(canvas(), { clientX: 70, clientY: 45, altKey: true });
    fireEvent.pointerUp(canvas());
    press(t.save);
    expect(onSave.mock.lastCall![0].elements[1]).toMatchObject({ id: 'lion.geometrico', x: 70 });
    fireEvent.keyDown(canvas(), { key: 'Delete' });
    press(t.save);
    expect(onSave.mock.lastCall![0].elements.map((x) => x.kind)).toEqual(['shape', 'text']);
  });

  test('gives back neither an empty logo nor the one before it, if everything was deleted a moment before', async () => {
    const { layer, canvas, press, saved, onSave } = open({ ...LOGO, elements: [LOGO.elements[1]!] });
    await saved();
    onSave.mockClear();
    layer('Leone');
    fireEvent.keyDown(canvas(), { key: 'Delete' });
    press(t.save);
    expect(onSave).not.toHaveBeenCalled();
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
    press(/^Bordo esterno, Leone/);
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
    expect(within(list()).queryByRole('button', { name: /Mascotte/ })).toBeNull();
    search('gufo');
    expect(list().textContent).toContain('«gufo» non è ancora disegnato in questo stile.');
    expect(within(list()).getByRole('button', { name: 'Aggiungi: Gufo, Mascotte' })).toBeTruthy();
    search('');
    press(e.add.showOthers);
    const others = () => within(list()).getAllByRole('button', { name: /^Aggiungi: .*, / }).length;
    const first = others();
    fireEvent.click(within(list()).getByRole('button', { name: /^Mostrane altri/ }));
    expect(others()).toBeGreaterThan(first);
    search('ornitorinco');
    expect(list().textContent).toContain('non è disegnato in nessuno stile');
  });

  test('names the parts of a drawing, and leaves out colours that show nowhere', () => {
    const { layer } = open({ ...LOGO, elements: [...LOGO.elements, { kind: 'symbol', id: 'octopus.vintage', x: 50, y: 50, size: 50, colours: ['#ffffff', '#cccccc', '#aa3333'] }] });
    const parts = () => within(screen.getByRole('group', { name: e.colours.title })).getAllByRole('button').map((b) => b.textContent);
    layer('Leone');
    expect(parts()).toEqual(['Criniera davanti', 'Criniera dietro', 'Muso', 'Fronte e naso', 'Bordo esterno']);
    layer('Polpo');
    expect(parts()).toEqual(['Occhi e ventose', 'Corpo', 'Bordo esterno']);
    layer('Testo «ALVELLA»');
    expect(parts()).toEqual(['Lettere', 'Bordo esterno']);
  });

  test('offers for a figured word only what can stand for one of its letters, and puts it there', async () => {
    const { press, saved } = open({ style: 'scritta', width: 200, elements: [{ kind: 'text', text: 'ALVELLA', face: 'massiccio', x: 100, y: 50, size: 30, colours: ['#ffffff'] }] });
    press(e.add.symbol);
    expect(screen.queryByRole('button', { name: 'Aggiungi: Ape' })).toBeNull();
    press('Aggiungi: Montagna');
    expect((await saved()).elements.map((x) => (x.kind === 'text' ? x.text : x.id))).toEqual(['mountain.scritta', 'LVELLA']);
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
    expect(logo.elements.some((x) => x.kind === 'text' && /alvella/i.test(x.text))).toBe(true);
    press(e.canvas.undo);
    expect(await saved()).toEqual(LOGO);
  });

  test('undoes from the keyboard after an element was deleted in the list, and keeps the place there', async () => {
    const { press, saved } = open();
    screen.getByRole('button', { name: 'Elimina Leone' }).focus();
    press('Elimina Leone');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Elimina Disco' }));
    fireEvent.keyDown(document.activeElement!, { key: 'z', ctrlKey: true });
    expect(await saved()).toEqual(LOGO);
    // The focus is nobody's after the button that had it can no longer be pressed.
    fireEvent.keyDown(document.body, { key: 'y', ctrlKey: true });
    expect((await saved()).elements).toHaveLength(2);
  });

  test('leaves the undoing of what is typed to the field, and of other parts of the page to them', async () => {
    const { layer, press, saved } = open();
    press('Elimina Leone');
    layer('Testo «ALVELLA»');
    fireEvent.keyDown(screen.getByLabelText(e.fields.text), { key: 'z', ctrlKey: true });
    const other = document.body.appendChild(document.createElement('button'));
    fireEvent.keyDown(other, { key: 'z', ctrlKey: true });
    other.remove();
    expect((await saved()).elements).toHaveLength(2);
  });

  test('takes no keys while something is held', async () => {
    const { canvas, saved } = open();
    fireEvent.pointerDown(canvas().querySelector('[data-index="1"]')!, { button: 0, clientX: 63, clientY: 60 });
    for (const key of ['PageDown', 'Delete', 'ArrowLeft']) fireEvent.keyDown(canvas(), { key });
    fireEvent.pointerUp(canvas());
    expect(await saved()).toEqual(LOGO);
  });

  test('can still be saved in another width, whatever was near the edge', async () => {
    const { field, saved } = open({ ...LOGO, width: 220, elements: [{ ...LOGO.elements[0]!, x: -20 }, { ...LOGO.elements[1]!, x: 240 }] });
    field(e.canvas.width, '100');
    const logo = await saved();
    expect(logo.width).toBe(100);
    expect(readSavedLogo(saveLogo(logo))).toEqual(logo);
  });

  test('lets the text be emptied to write another, and gives it back if nothing is written', async () => {
    const { layer, field, saved } = open();
    layer('Testo «ALVELLA»');
    const input = () => screen.getByLabelText<HTMLInputElement>(e.fields.text);
    field(e.fields.text, '');
    expect(input().value).toBe('');
    fireEvent.blur(input());
    expect(input().value).toBe('ALVELLA');
    field(e.fields.text, '');
    field(e.fields.text, 'B');
    expect((await saved()).elements[2]).toMatchObject({ text: 'B' });
  });

  test.each(['   ', '東風'])('does not save a logo where only «%s» is written, and says why', async (text) => {
    open({ ...LOGO, elements: [{ ...LOGO.elements[2]!, text } as LayeredLogo['elements'][number]] });
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Nel logo non si vede niente'));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: t.save }).disabled).toBe(true);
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
