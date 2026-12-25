// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import '../../src/logos/v2/styles';
import { generateLogo } from '../../src/logos/v2/generate';
import { LogoDialog } from '../../src/ui/components/LogoDialog';
import { LogoEditor } from '../../src/ui/components/logos/LogoEditor';
import { useStore } from '../../src/ui/store';
import { settle } from './helpers';

vi.setConfig({ testTimeout: 30_000 });
const initial = useStore.getState();
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});

const LOGO = generateLogo(2027, 0, 'Alfa', 'software');
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

async function open(load?: () => Promise<typeof LogoEditor>) {
  const [onSave, onCancel] = [vi.fn(), vi.fn()];
  const page = render(<LogoDialog company="Alfa" sector="software" initial={LOGO} load={load} onSave={onSave} onCancel={onCancel} />);
  await settle();
  return { onSave, onCancel, page };
}

describe('the dialog of the logo', () => {
  test('opens the editor on the logo there is, and gives it back', async () => {
    const { onSave } = await open();
    expect(screen.getByRole('dialog', { name: 'Il logo di Alfa' }).getAttribute('aria-modal')).toBe('true');
    const save = await screen.findByRole<HTMLButtonElement>('button', { name: 'Usa questo logo' });
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);
    expect(onSave).toHaveBeenCalledExactlyOnceWith(LOGO);
  });

  test('says so if the editor does not come, and tries again when asked', async () => {
    const load = vi.fn<() => Promise<typeof LogoEditor>>().mockRejectedValueOnce(new Error('no network')).mockResolvedValue(LogoEditor);
    await open(load);
    expect(screen.getByRole('alert').textContent).toContain('non si sono caricati');
    fireEvent.click(button('Riprova'));
    await settle();
    expect(load).toHaveBeenCalledTimes(2);
    expect(button('Usa questo logo')).toBeTruthy();
  });

  test('can be closed while the editor is on its way', async () => {
    const { onCancel } = await open(() => new Promise(() => {}));
    expect(screen.getByRole('status').textContent).toContain('Sto aprendo');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('Escape asks before throwing away a drawing', async () => {
    const { onCancel } = await open(() => Promise.resolve(LogoEditor));
    fireEvent.keyDown(screen.getByRole('application'), { key: 'Escape' });
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog').textContent).toContain('Vuoi uscire senza salvare il logo?');
    fireEvent.click(button('Continua a disegnare'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.keyDown(screen.getByRole('application'), { key: 'Escape' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Esci senza salvare' })[0]!);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('keeps the focus inside, going round', async () => {
    await open(() => Promise.resolve(LogoEditor));
    const dialog = screen.getByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);
    const stops = [...dialog.querySelectorAll<HTMLElement>('button, input, select, textarea')]
      .filter((x) => !(x as HTMLButtonElement).disabled && x.closest('[hidden]') === null && x.tabIndex >= 0);
    stops.at(-1)!.focus();
    fireEvent.keyDown(stops.at(-1)!, { key: 'Tab' });
    expect(document.activeElement).not.toBe(stops.at(-1));
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  test('time waits while it is open', async () => {
    const release = vi.fn();
    const holdTime = vi.fn(() => release);
    useStore.setState({ holdTime });
    const { page } = await open();
    expect(holdTime).toHaveBeenCalledTimes(1);
    page.unmount();
    expect(release).toHaveBeenCalledTimes(1);
  });
});
