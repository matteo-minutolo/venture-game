// @vitest-environment jsdom
/** The faces beside the names: asked for all at once, never twice, and never in the way of what is read. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { dayFromIso } from '../../src/engine/calendar';
import { bornLook } from '../../src/engine/looks';
import type { FacesView } from '../../src/engine/viewTypes';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { FacedLink, HolderName, HolderNames } from '../../src/ui/components/PersonLink';
import { useFaceDrawer } from '../../src/ui/components/person/Portrait';
import { useStore } from '../../src/ui/store';
import { fakeClient, HEADER, news, settle } from './helpers';

vi.setConfig({ testTimeout: 30_000 });

const initial = useStore.getState();
beforeAll(useFaceDrawer.load);
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});

const people = (n: number) => Array.from({ length: n }, (_, i) => 1000 + i);
const told = (ids: number[], diedIso?: string): FacesView =>
  ids.map((id) => [id, bornLook(3, id, id), 'f', dayFromIso('1980-01-01'), diedIso === undefined ? null : dayFromIso(diedIso)]);
const list = (ids: number[]) => <>{ids.map((id) => <FacedLink key={id} id={id} name={`Persona ${id}`} />)}</>;
const drawn = () => document.querySelectorAll('.portrait svg').length;
const places = () => document.querySelectorAll('.portrait').length;
/** The faces of a list are drawn a few at a time. */
const allDrawn = (n: number) => act(async () => {
  // However busy the machine is.
  const until = performance.now() + 20_000;
  while (drawn() < n && performance.now() < until) await new Promise((done) => setTimeout(done, 5));
});

describe('the faces of a list', () => {
  test('are asked for in one question; until they come the names are there, and the place of each face', async () => {
    const { asked } = fakeClient();
    render(list(people(30)));
    await settle();
    expect(asked.map(({ q, args }) => [q, args])).toEqual([['faces', [people(30)]]]);
    expect([places(), drawn()]).toEqual([30, 0]);
    expect(screen.getByRole('link', { name: 'Persona 1003' }).getAttribute('href')).toBe('#/persona/1003');
    asked[0]!.answer(told(people(30)));
    await allDrawn(30);
    expect([places(), drawn()]).toEqual([30, 30]);
    // A face adds nothing to what is read aloud.
    expect(screen.getAllByRole('link', { name: /^Persona \d+$/ })).toHaveLength(30);
  });

  test('of a longer list are asked for as many at a time as the game answers for', async () => {
    const { asked } = fakeClient();
    render(list(people(450)));
    await settle();
    expect(asked.map(({ args }) => (args[0] as number[]).length)).toEqual([200, 200, 50]);
  });

  test('are kept: on another page nobody is asked for again, not even who has none', async () => {
    const { asked } = fakeClient();
    render(list([1000, 1001]));
    await settle();
    asked.splice(0)[0]!.answer(told([1000]));
    await settle();
    cleanup();
    render(list([1000, 1001, 1002]));
    await settle();
    expect(asked.map(({ args }) => args)).toEqual([[[1002]]]);
  });

  test('that did not come are asked for again by who shows them next, not over and over', async () => {
    const { asked } = fakeClient();
    render(list([1000]));
    await settle();
    asked.splice(0)[0]!.fail();
    await settle();
    expect(asked).toEqual([]);
    cleanup();
    render(list([1000]));
    await settle();
    expect(asked).toHaveLength(1);
  });

  test('of another game are other faces, and an answer that comes late is of the game that is gone', async () => {
    const first = fakeClient();
    render(list([1000]));
    await settle();
    act(() => useStore.getState().leaveGame());
    const second = fakeClient();
    first.asked[0]!.answer(told([1000]));
    await settle();
    expect(useStore.getState().faces.size).toBe(0);
    expect(second.asked).toHaveLength(1);
  });

  test('of who has died since are asked for once more: they stay at the age they had', async () => {
    useStore.setState({ faces: new Map(told([1000]).map(([id, look, sex, birthDay, deathDay]) => [id, { look, sex, birthDay, deathDay }])) });
    const { asked } = fakeClient();
    render(<FacedLink id={1000} name="Ada Riva" dead />);
    await settle();
    expect(asked.map(({ args }) => args)).toEqual([[[1000]]]);
    asked.splice(0)[0]!.answer(told([1000], '2026-05-01'));
    await allDrawn(1);
    const before = document.querySelector('.portrait-dead')!.innerHTML;
    act(() => useStore.setState({ header: { ...HEADER, day: HEADER.day + 366 * 30 } }));
    await settle();
    expect(document.querySelector('.portrait-dead')!.innerHTML).toBe(before);
    expect(asked).toEqual([]);
  });
});

describe('news', () => {
  const head = () => document.querySelector('.news-line')!.firstElementChild!;

  test('that begins with a person has their face, and one that begins with a company its logo', async () => {
    const { asked } = fakeClient();
    render(<NewsLine news={news('death', { companyId: null, companyName: null, personId: 1000, personName: 'Ada Riva', data: { age: 80 } })} />);
    await settle();
    expect(head().querySelector('.portrait')).not.toBeNull();
    expect(asked.some(({ q }) => q === 'faces')).toBe(true);
    cleanup();
    render(<NewsLine news={news('ipo', { companyId: 20, companyName: 'Alfa' })} />);
    expect(document.querySelector('.portrait')).toBeNull();
  });

  test('of somebody the world has forgotten has no face', () => {
    fakeClient();
    render(<NewsLine news={news('death', { companyId: null, companyName: null, personId: null, personName: null, data: { name: 'Ada Riva', age: 80 } })} />);
    expect(document.querySelector('.portrait')).toBeNull();
    expect(document.querySelector('.news-line')!.textContent).toContain('Ada Riva');
  });
});

describe('names in a sentence', () => {
  test('lead each to their own card, also when two are called the same', () => {
    render(<HolderNames people={[{ id: 1, name: 'Ada Riva', kind: 'person' }, { id: 2, name: 'Ada Riva', kind: 'person' }, { id: 3, name: 'Ugo Neri', kind: 'person' }]} />);
    expect(document.body.textContent).toBe('Ada Riva, Ada Riva e Ugo Neri');
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#/persona/1', '#/persona/2', '#/persona/3']);
  });

  test('of whoever has shares: people and companies have a page, funds do not', () => {
    render(<><HolderName id={1} name="Ada Riva" kind="person" /><HolderName id={20} name="Alfa" kind="company" /><HolderName id={30} name="Fondo Uno" kind="fund" /></>);
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#/persona/1', '#/azienda/20']);
  });
});
