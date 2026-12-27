// @vitest-environment jsdom
/** What a page asks while time runs takes the worker no more than a tenth of its time, and is there at once whenever somebody waits for it. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../src/ui/store';
import { useSimQuery } from '../../src/ui/useSimQuery';
import { fakeClient } from './helpers';

const initial = useStore.getState();
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); useStore.setState(initial, true); });

function Ask({ q, args = [] }: { q: string; args?: unknown[] }) {
  useSimQuery(q, ...args);
  return null;
}
const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
/** Days go by, ten times a second, for so long. */
async function run(tick: () => void, ms: number) {
  for (let i = 0; i < ms / 100; i++) {
    act(tick);
    await pass(100);
  }
}
type Asked = ReturnType<typeof fakeClient>['asked'];
const answer = (asked: Asked, i: number) => act(async () => { asked[i]!.answer('x'); await Promise.resolve(); });
const names = (asked: Asked, from = 0) => asked.slice(from).map(({ q }) => q);

test('all that a page asks is asked together, and waits ten times what it took all together', async () => {
  const { asked, tick } = fakeClient();
  useStore.setState({ speed: 30 });
  render(<><Ask q="dear" /><Ask q="cheap" /></>);
  expect(names(asked)).toEqual(['dear', 'cheap']);
  act(tick);
  await pass(20);
  await answer(asked, 1);
  await pass(180);
  await answer(asked, 0);
  // Two hundred milliseconds of work: two seconds of rest, for the cheap one too.
  await run(tick, 1900);
  expect(asked).toHaveLength(2);
  await run(tick, 200);
  expect(names(asked, 2).sort()).toEqual(['cheap', 'dear']);
  // However long they take, they are not of more than half a minute before.
  await pass(5000);
  await answer(asked, 2);
  await answer(asked, 3);
  await run(tick, 29_900);
  expect(asked).toHaveLength(4);
  await run(tick, 200);
  expect(asked).toHaveLength(6);
});

test('what costs nothing is asked every half second, as ever', async () => {
  const { asked, tick } = fakeClient();
  useStore.setState({ speed: 'max' });
  render(<Ask q="cheap" />);
  await answer(asked, 0);
  await run(tick, 400);
  expect(asked).toHaveLength(1);
  await run(tick, 200);
  expect(asked).toHaveLength(2);
});

test('nobody waits for what opens, for what they have done, nor once time has stopped', async () => {
  const { asked, tick } = fakeClient();
  useStore.setState({ speed: 30 });
  const { rerender } = render(<Ask q="dear" args={[1]} />);
  await pass(800);
  await answer(asked, 0);
  await run(tick, 300);
  expect(asked).toHaveLength(1);
  // Another question, and another page.
  rerender(<><Ask q="dear" args={[2]} /><Ask q="other" /></>);
  expect(names(asked, 1).sort()).toEqual(['dear', 'other']);
  await answer(asked, 1);
  await answer(asked, 2);
  await act(async () => { await useStore.getState().run({ c: 'setLifestyle', level: 1 }); });
  const done = asked.length;
  expect(names(asked, 3)).toEqual(expect.arrayContaining(['dear', 'other']));
  for (let i = 3; i < done; i++) await answer(asked, i);
  await run(tick, 300);
  expect(asked).toHaveLength(done);
  // It stops: what is on show is of that day, at once and only once.
  useStore.setState({ speed: 0 });
  act(tick);
  expect(names(asked, done).sort()).toEqual(['dear', 'other']);
  await answer(asked, done);
  await answer(asked, done + 1);
  await pass(20_000);
  expect(asked).toHaveLength(done + 2);
});

test('a question that was waiting for its answer when time stopped is asked again of the day on which it did', async () => {
  const { asked, tick } = fakeClient();
  useStore.setState({ speed: 30 });
  render(<Ask q="dear" />);
  await pass(900);
  useStore.setState({ speed: 0 });
  act(tick);
  expect(asked).toHaveLength(1);
  await answer(asked, 0);
  await pass(1);
  expect(asked).toHaveLength(2);
});
