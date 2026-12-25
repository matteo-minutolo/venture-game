// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { logoEditorIt as e } from '../../src/i18n/logoEditor.it';
import { logosIt as t } from '../../src/i18n/logos.it';

const network = vi.hoisted(() => ({ isDown: false }));
vi.mock('../../src/logos/v2/packs', async (original) => {
  const real = await original<typeof import('../../src/logos/v2/packs')>();
  return { ...real, loadPacks: (styles: readonly string[]) => (network.isDown ? Promise.reject(new Error('no network')) : real.loadPacks(styles)) };
});
import { GeneratedMark } from '../../src/ui/components/logos/GeneratedMark';
import { LogoEditor } from '../../src/ui/components/logos/LogoEditor';

afterEach(cleanup);
vi.setConfig({ testTimeout: 30_000 });

describe('pictures of logos', () => {
  test('says when drawings do not load, saves nothing meanwhile, and goes on when they come', async () => {
    network.isDown = true;
    render(<LogoEditor company="Alvella" sector="industria" initial={{ style: 'vintage', width: 100, elements: [{ kind: 'symbol', id: 'cup.vintage', x: 50, y: 50, size: 80, colours: ['#ffffff'] }] }} onSave={() => {}} onCancel={() => {}} />);
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain(e.remark.notLoaded));
    const save = () => screen.getByRole<HTMLButtonElement>('button', { name: t.save });
    expect(save().disabled).toBe(true);
    network.isDown = false;
    await waitFor(() => expect(save().disabled).toBe(false), { timeout: 15_000 });
    expect(screen.getByRole('status').textContent).not.toContain(e.remark.notLoaded);
  });

  test('a long list is filled in turns, with all of its logos in the end', async () => {
    const { container } = render(<ul>{Array.from({ length: 120 }, (_, i) => <li key={i}><GeneratedMark seed={91} companyId={i} name={`Orvelta${i} Impianti`} sector="moda" version={1} size={24} label={`Logo ${i}`} /></li>)}</ul>);
    expect(container.querySelectorAll('.waiting').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('img', { name: /^Logo/ })).toHaveLength(120);
    await waitFor(() => expect(container.querySelectorAll('img')).toHaveLength(120), { timeout: 20_000 });
  });
});
