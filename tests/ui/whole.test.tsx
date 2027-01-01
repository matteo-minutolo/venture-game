// @vitest-environment jsdom
/** A page is seen once all it has asked for is there (whole.tsx): what comes may ask for more, what fails is not waited for, and nothing is hidden for ever. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { useWaiting, Whole, WholePage, WholeWindow } from '../../src/ui/whole';

afterEach(() => { cleanup(); vi.useRealTimers(); });

/** Something asked for, by name: told when it comes, and showing then what else it brings. */
const come = new Map<string, () => void>();
function Asks({ name, children = null }: { name: string; children?: ReactNode }) {
  const [isThere, setThere] = useState(false);
  useWaiting(!isThere);
  useEffect(() => { come.set(name, () => setThere(true)); }, [name]);
  return <p>{name}{isThere && children}</p>;
}
const arrives = (name: string) => act(() => come.get(name)!());
const isSeen = (name: string) => screen.getByText(name).closest('.coming') === null;

test('with nothing to wait for it is seen at once', () => {
  render(<Whole><p>niente</p></Whole>);
  expect(isSeen('niente')).toBe(true);
});

test('it is seen with the last of what it asks for, and of what that asks for in its turn; and from then on it stays', () => {
  const page = (more: ReactNode = null) => <Whole of="a"><Asks name="uno"><Asks name="tre" /></Asks><Asks name="due" />{more}</Whole>, { rerender } = render(page());
  expect(isSeen('due')).toBe(false);
  arrives('uno');
  expect(isSeen('tre')).toBe(false);
  arrives('due');
  expect(isSeen('due')).toBe(false);
  arrives('tre');
  expect(isSeen('due')).toBe(true);
  rerender(page(<Asks name="dopo" />));
  expect([isSeen('due'), isSeen('dopo')]).toEqual([true, true]);
  // Another page waits again.
  rerender(<Whole of="b"><Asks key="altra" name="altra" /></Whole>);
  expect(isSeen('altra')).toBe(false);
  arrives('altra');
  expect(isSeen('altra')).toBe(true);
});

test('a part changed for another waits alone; and a page waits for its parts', () => {
  const page = (half: string) => <Whole><p>testa</p><Whole of={half}><Asks key={half} name={half} /></Whole></Whole>, { rerender } = render(page('guida'));
  expect(isSeen('testa')).toBe(false);
  arrives('guida');
  expect(isSeen('testa')).toBe(true);
  rerender(page('azienda'));
  expect([isSeen('testa'), isSeen('azienda')]).toEqual([true, false]);
  arrives('azienda');
  expect(isSeen('azienda')).toBe(true);
});

test('a window waits also for what has been asked with it by the page that opens it', () => {
  const Opens = () => { const [isThere, setThere] = useState(false); useWaiting(!isThere); useEffect(() => { come.set('fuori', () => setThere(true)); }, []); return <WholeWindow>{(coming) => <div className={`veil${coming}`}><Asks name="dentro" /></div>}</WholeWindow>; };
  const { rerender } = render(<Whole><p>pagina</p></Whole>);
  rerender(<Whole><p>pagina</p><Opens /></Whole>);
  arrives('dentro');
  expect([isSeen('pagina'), isSeen('dentro')]).toEqual([true, false]);
  arrives('fuori');
  expect(isSeen('dentro')).toBe(true);
});

test('whatever never comes, it is seen in the end; and what is taken away is not waited for', async () => {
  vi.useFakeTimers();
  const { unmount } = render(<Whole><Asks name="mai" /></Whole>);
  act(() => void vi.advanceTimersByTime(3_900));
  expect(isSeen('mai')).toBe(false);
  act(() => void vi.advanceTimersByTime(200));
  expect(isSeen('mai')).toBe(true);
  unmount();
  vi.useRealTimers();
  const { rerender } = render(<Whole><p>resta</p><Asks name="via" /></Whole>);
  await act(async () => rerender(<Whole><p>resta</p></Whole>));
  expect(isSeen('resta')).toBe(true);
});

test('a page that is waited for says so beside it, and no more once it is there; and waits again for the next', () => {
  const { rerender } = render(<WholePage of="a"><h1>Titolo</h1><Asks key="uno" name="uno" /></WholePage>);
  expect(screen.getByText('Titolo').closest('.coming')!.className).toContain('titled');
  expect(screen.getByRole('status').textContent).toBe('Un momento…');
  arrives('uno');
  expect([isSeen('Titolo'), screen.queryByRole('status')]).toEqual([true, null]);
  rerender(<WholePage of="b"><h1>Titolo</h1><Asks key="due" name="due" /></WholePage>);
  expect([isSeen('Titolo'), screen.queryByRole('status') !== null]).toEqual([false, true]);
  arrives('due');
  expect(isSeen('Titolo')).toBe(true);
});
