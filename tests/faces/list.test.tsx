// @vitest-environment jsdom
/** Many faces at once: the page is never held up, and nothing moves when they come. */
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { bornLook } from '../../src/engine/looks';
import { Face } from '../../src/faces/Face';

afterEach(cleanup);
vi.setConfig({ testTimeout: 30_000 });

it('a long list is filled in turns, with every place kept and every face there in the end', async () => {
  const { container } = render(<ul>{Array.from({ length: 80 }, (_, i) => <li key={i}><Face look={bornLook(21, i, 40 + i)} sex={i % 2 === 0 ? 'm' : 'f'} age={30 + (i % 50)} size="row" /></li>)}</ul>);
  const waiting = container.querySelectorAll('svg.face.waiting');
  expect(waiting.length).toBeGreaterThan(0);
  expect(container.querySelectorAll('svg.face[width="24"][height="24"]')).toHaveLength(80);
  await waitFor(() => expect(container.querySelectorAll('svg.face.waiting')).toHaveLength(0), { timeout: 20_000 });
  expect([...container.querySelectorAll('svg.face')].every((svg) => svg.querySelector('path') !== null)).toBe(true);
});
