// @vitest-environment jsdom
/** Small logos are painted once each, a few at a time, and only for the rows that are still there. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { companyLogo } from '../../src/logos/v2/generate';
import { DRAWN_STYLES } from '../../src/logos/v2/packs';

/** The pictures opened, in order; each is ready when told so. */
let opened: { src: string; ready(): void; fail(): void }[] = [];
let LayeredMark: typeof import('../../src/ui/components/logos/LayeredMark').LayeredMark;

beforeEach(async () => {
  opened = [];
  vi.resetModules();
  vi.stubGlobal('CanvasRenderingContext2D', class {});
  vi.stubGlobal('Image', class {
    src = '';
    naturalWidth = 256;
    naturalHeight = 128;
    decode = () => new Promise<void>((resolve, reject) => opened.push({ src: this.src, ready: resolve, fail: () => reject(new Error('no')) }));
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: () => {} } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');
  // Loaded anew too, so that they are the ones the marks look in.
  const packs = await import('../../src/logos/v2/packs');
  await packs.loadPacks(DRAWN_STYLES);
  ({ LayeredMark } = await import('../../src/ui/components/logos/LayeredMark'));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const later = (ms = 60) => act(() => new Promise((done) => setTimeout(done, ms)));
const mark = (id: number) => <LayeredMark key={id} logo={companyLogo(7, id, `Azienda ${id}`, 'software', 1)} size={20} />;
const shown = () => document.querySelectorAll('img').length;

test('each is opened once, however many rows show it and however often they come back', async () => {
  const { rerender } = render(<>{mark(1)}<i>{mark(1)}</i></>);
  await later();
  expect(opened).toHaveLength(1);
  opened[0]!.ready();
  await later();
  expect(shown()).toBe(2);
  rerender(<p />);
  rerender(<b>{mark(1)}</b>);
  // At once, with nothing to wait for.
  expect(shown()).toBe(1);
  expect(opened).toHaveLength(1);
}, 30_000);

test('a few at a time; those of rows that have gone by are not painted', async () => {
  const { rerender } = render(<>{[1, 2, 3, 4, 5].map(mark)}</>);
  await later();
  expect(opened).toHaveLength(2);
  rerender(<>{[1, 2, 5].map(mark)}</>);
  for (const one of opened) one.ready();
  await later();
  expect(opened).toHaveLength(3);
  opened[2]!.ready();
  await later();
  expect([shown(), opened.length]).toEqual([3, 3]);
});

test('one that cannot be opened leaves its place empty and the others go on; shown again, it is tried again', async () => {
  const { rerender } = render(<>{[1, 2, 3].map(mark)}</>);
  await later();
  opened[0]!.fail();
  opened[1]!.ready();
  await later();
  opened[2]!.ready();
  await later();
  expect(shown()).toBe(2);
  expect(document.querySelectorAll('.waiting')).toHaveLength(1);
  rerender(<p />);
  rerender(<b>{mark(1)}</b>);
  await later();
  expect(opened).toHaveLength(4);
});
