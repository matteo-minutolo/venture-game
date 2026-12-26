// @vitest-environment jsdom
/** The mark beside the name of every company: from the file, the initials, or the automatic logo. */
import 'fake-indexeddb/auto';
import { Blob } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { act, cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import type { FunctionComponent } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { serialize } from '../../src/engine/save';
import type { MarksView } from '../../src/engine/viewTypes';
import { companyLogo } from '../../src/logos/v2/generate';
import { closeStorage } from '../../src/storage/saves';
import { App } from '../../src/ui/App';
import { BidCard } from '../../src/ui/components/BidCard';
import { CompanyMark, NewsMark } from '../../src/ui/components/CompanyMark';
import { LayeredMark } from '../../src/ui/components/logos/LayeredMark';
import { Notices } from '../../src/ui/components/Notices';
import { PastRoles } from '../../src/ui/components/RoleList';
import { useStore } from '../../src/ui/store';
import { SimClient } from '../../src/worker/client';
import { answerAll, character, fakeClient, fameRow, giveSize, motion, personView, round, settle, SmallWorker } from './helpers';

configure({ asyncUtilTimeout: 10_000 });
const state = () => useStore.getState();
const clean = useStore.getState();

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('Worker', SmallWorker);
  // That of jsdom cannot be compressed.
  vi.stubGlobal('Blob', Blob);
  giveSize(600);
});
afterEach(async () => {
  cleanup();
  // Those answered by hand have nothing to close.
  if ('close' in (state().client ?? {})) act(() => state().leaveGame('title'));
  await settle();
  useStore.setState(clean, true);
  await closeStorage();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The picture of the automatic logo of a company, as big as asked. */
async function expected(seed: number, id: number, name: string, sector: string, size: number): Promise<string> {
  const { container, unmount } = render(<LayeredMark logo={companyLogo(seed, id, name, sector, 1)} size={size} />);
  await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
  const { src } = container.querySelector('img')!;
  unmount();
  return src;
}

const MARKS: MarksView = { seed: 7, sectors: ['software', 'moda'], companies: [[20, 0, 'Alfa'], [30, 1, 'Beta']] };
/** A game that knows the marks of two companies, whose questions are answered by hand. */
function game(marks: MarksView = MARKS) {
  const fake = fakeClient();
  useStore.setState({ marks: { seed: marks.seed, sectors: marks.sectors, byId: new Map(marks.companies.map(([id, ...rest]) => [id, rest])), upTo: 30, upToHolding: 0 } });
  return fake;
}
const picture = (within_: ParentNode) => within_.querySelector<HTMLImageElement>('.mark img');

describe('the automatic logo', () => {
  test('the same company has the same logo in the list, on its page and after a reload', async () => {
    render(<App />);
    await act(() => state().startGame('Prova', 7, null));
    await waitFor(() => expect(state().autosave!.hasUnsaved()).toBe(false));
    const w = SmallWorker.last.handler.world!;
    const before = serialize(w);
    const table = await screen.findByRole('table');
    await waitFor(() => expect(picture(table)).not.toBeNull());
    // Of the same row to the end: one above it may be drawn in the meantime.
    const cell = picture(table)!.closest('[role=cell]')!;
    const link = cell.querySelector('a')!;
    const c = Object.values(w.companies).find(({ name }) => name === link.textContent)!;
    const [small, large] = [await expected(7, c.id, c.name, c.sectorId, 20), await expected(7, c.id, c.name, c.sectorId, 56)];
    expect(picture(cell)!.src).toBe(small);
    const onPage = async () => {
      act(() => state().go('company', { companyId: c.id }));
      const title = await screen.findByTestId('company-name');
      await waitFor(() => expect(picture(title)).not.toBeNull());
      return picture(title)!.src;
    };
    expect(await onPage()).toBe(large);
    // Looking at them leaves the world as it was.
    expect(serialize(w)).toBe(before);
    const gameId = state().gameId!;
    act(() => state().leaveGame('title'));
    await act(async () => expect(await state().loadSave(gameId, 'auto')).toBeNull());
    expect(await onPage()).toBe(large);
  }, 30_000);

  test('is there in a world with nobody to play, and in a company that is no more', async () => {
    render(<App />);
    await act(() => state().startGame('Prova', 7, null));
    expect(state().hasPlayer).toBe(false);
    const worker = SmallWorker.last;
    act(() => worker.pass(900));
    const [ended] = Object.values(worker.handler.world!.tombstones);
    act(() => state().go('company', { companyId: ended!.id }));
    const title = await screen.findByTestId('company-name');
    await waitFor(() => expect(picture(title)).not.toBeNull());
    expect(picture(title)!.src).toBe(await expected(7, ended!.id, ended!.name, ended!.sectorId, 56));
  }, 30_000);

  test('is silent for who does not see it: the name is beside it', async () => {
    game();
    const { container } = render(<h1><CompanyMark id={20} name="Alfa" size="page" />Alfa</h1>);
    await waitFor(() => expect(picture(container)).not.toBeNull());
    expect(screen.getByRole('heading', { name: 'Alfa' })).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('.mark')!.getAttribute('aria-hidden')).toBe('true');
  });

  test('takes the same room before and after it is drawn', async () => {
    game();
    const { container } = render(<><CompanyMark id={20} name="Alfa" size="row" /><CompanyMark id={99} name="Zeta" size="row" /><NewsMark id={null} name={null} /></>);
    const [known, unknown, none] = container.querySelectorAll('.mark');
    const before = known!.className;
    expect(unknown!.className).toBe(before);
    expect(none!.className).toBe('mark mark-text mark-square');
    await waitFor(() => expect(picture(container)).not.toBeNull());
    expect(known!.className).toBe(before);
    expect(unknown!.childNodes).toHaveLength(0);
  });
});

describe('real names', () => {
  const identities = { packId: 'x', title: 'X', logos: { 20: null } };

  test('a real company never gets an invented logo, not even before it is known who is real', async () => {
    // The marks are known only together with who is real: neither alone draws anything.
    const { asked } = fakeClient();
    const { container } = render(<CompanyMark id={20} name="Alfa" size="row" />);
    await settle();
    expect(container.querySelector('.mark')!.childNodes).toHaveLength(0);
    expect(asked).toEqual([]);
    act(() => { game(); useStore.setState({ identities }); });
    await settle();
    await waitFor(() => expect(container.textContent).toBe('A'));
    expect(container.querySelector('img')).toBeNull();
  });

  test.each(['identities', 'marks'])('without an answer about %s nothing is drawn, and the game goes on', async (missing) => {
    const query = SimClient.prototype.query;
    vi.spyOn(SimClient.prototype, 'query').mockImplementation(function (this: SimClient, q: string, ...args: unknown[]) {
      return q === missing ? Promise.reject(new Error('no')) : query.call(this, q, ...args);
    } as typeof query);
    render(<App />);
    await act(() => state().startGame('Prova', 7, null));
    await screen.findByRole('table');
    await settle();
    expect(state().marks).toBeNull();
    expect(document.querySelector('.mark')!.childNodes).toHaveLength(0);
  });

  test('an invented company in a real world gets its own, in line with the others', async () => {
    game();
    useStore.setState({ identities });
    const { container } = render(<CompanyMark id={30} name="Beta" size="row" />);
    await waitFor(() => expect(picture(container)).not.toBeNull());
    expect(picture(container)!.src).toBe(await expected(7, 30, 'Beta', 'moda', 20));
    expect(container.querySelector('.mark')!.className).toBe('mark mark-row');
  });
});

describe('a company born while playing', () => {
  test('gets its logo without asking for all of them again, many at a time', async () => {
    const { asked } = game();
    const { container } = render(<>{[20, 41, 42, 43].map((id) => <CompanyMark key={id} id={id} name="Nuova" size="row" />)}</>);
    await settle();
    expect(asked.map(({ q, args }) => [q, args])).toEqual([['marks', [30]]]);
    asked.splice(0)[0]!.answer({ ...MARKS, companies: [[41, 0, 'Nuova'], [42, 1, 'Nuova'], [43, 0, 'Nuova']] });
    await waitFor(() => expect(container.querySelectorAll('.mark img')).toHaveLength(4));
    expect(asked).toEqual([]);
  });

  test('one nobody knows of is asked for once, and one the world has forgotten never', async () => {
    const { asked } = game();
    const { rerender, container } = render(<><CompanyMark id={25} name="Scordata" size="row" /><CompanyMark id={50} name="Chissà" size="row" /></>);
    await settle();
    expect(asked).toHaveLength(1);
    asked.splice(0)[0]!.answer({ ...MARKS, companies: [] });
    await settle();
    rerender(<><CompanyMark id={25} name="Scordata" size="row" /><CompanyMark id={50} name="Chissà" size="text" /></>);
    await settle();
    expect(asked).toEqual([]);
    // Neither has a mark, nor an empty place for it.
    expect(container.childNodes).toHaveLength(0);
  });

  test('news of one the world has forgotten has no place for a mark; news of no company stays in line', () => {
    game();
    const { container } = render(<><NewsMark id={25} name={null} /><NewsMark id={null} name={null} /></>);
    expect(container.querySelectorAll('.mark')).toHaveLength(1);
  });

  test('one shown while the answer for others is on its way is asked for after it', async () => {
    const { asked } = game();
    const { rerender, container } = render(<CompanyMark id={41} name="Una" size="row" />);
    await settle();
    rerender(<><CompanyMark id={41} name="Una" size="row" /><CompanyMark id={45} name="Due" size="row" /></>);
    await settle();
    expect(asked).toHaveLength(1);
    asked.splice(0)[0]!.answer({ ...MARKS, companies: [[41, 0, 'Una']] });
    await settle();
    expect(asked.map(({ args }) => args)).toEqual([[41]]);
    asked.splice(0)[0]!.answer({ ...MARKS, companies: [[45, 0, 'Due']] });
    await waitFor(() => expect(container.querySelectorAll('.mark img')).toHaveLength(2));
  });
});

test('a drawing that does not load leaves the name readable, and is asked for again', async () => {
  vi.resetModules();
  let isOffline = true;
  vi.doMock('../../src/ui/components/logos/GeneratedMark', () => {
    if (isOffline) throw new Error('no network');
    return { GeneratedMark: (() => <img alt="" />) as FunctionComponent };
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    const { CompanyMark: Mark } = await import('../../src/ui/components/CompanyMark');
    const { useStore: store } = await import('../../src/ui/store');
    store.setState({ marks: { seed: 7, sectors: ['software'], byId: new Map([[20, [0, 'Alfa']]]), upTo: 20, upToHolding: 0 } });
    const { container } = render(<p><Mark id={20} name="Alfa" size="row" />Alfa</p>);
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(container.textContent).toBe('Alfa');
    expect(container.querySelector('img')).toBeNull();
    isOffline = false;
    vi.resetModules();
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(container.textContent).toBe('Alfa');
    expect(container.querySelector('img')).not.toBeNull();
  } finally {
    vi.useRealTimers();
    vi.doUnmock('../../src/ui/components/logos/GeneratedMark');
  }
});

describe('where it was missing', () => {
  /** Every name of a company that opens its page has its mark just before it. */
  const marked = (name: string) => {
    const links = screen.getAllByRole('link', { name }).filter((a) => a.classList.contains('company-link') || a.closest('.marked') !== null);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link.previousElementSibling?.classList.contains('mark')).toBe(true);
  };

  test('the rankings', async () => {
    const { asked } = game();
    useStore.setState({ screen: 'rankings' });
    render(<App />);
    const value = { low: 1, high: 1, exact: true };
    await answerAll(asked, {
      rankings: ([kind]: unknown[]) => ({ rows: kind === 'companies' ? [{ rank: 1, id: 20, name: 'Alfa', value, isPlayer: false }] : [], me: null, total: 1 }),
      fameRanking: { rows: [fameRow(1)], me: null, total: 1 },
    });
    marked('Alfa');
  });

  test('operations, and a bid received', async () => {
    const { asked } = game();
    useStore.setState({ screen: 'deals', hasPlayer: true });
    render(<App />);
    await answerAll(asked, { deals: { openRounds: [round()], mySubscriptions: [], myOffers: [], myListings: [], bids: [] } });
    marked('Alfa');
    cleanup();
    render(<BidCard rules={undefined} bid={{
      id: 1, companyId: 20, companyName: 'Alfa', buyerName: 'Ugo', shares: 1, held: 2, free: 2, pricePerShare: 100, expiresIso: '2027-02-01', daysLeft: 9,
      sharesOutstanding: 10, cost: 100, costDays: null, locked: null, heldDays: null, heldSinceIso: null, dividends: 0, lossCarry: 0, verdict: 'within',
      estimate: { low: 1, high: 1, exact: true },
    } as never} />);
    marked('Alfa');
  });

  test('decisions: votes, rounds, what was asked and what has closed', async () => {
    const { asked } = game();
    useStore.setState({ screen: 'decisions', hasPlayer: true });
    render(<App />);
    await answerAll(asked, {
      portfolio: [],
      decisions: {
        open: [motion()], board: [], asked: [{ companyId: 30, companyName: 'Beta', kind: 'dividend', course: null, meetingIso: null }],
        recent: [motion({ id: 10, status: 'passed', resolvedIso: '2027-01-02' })], rounds: [round()], setbacks: [], challenges: [], life: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0, pauseOnOffers: true, pauseOnLife: true,
      },
    });
    marked('Alfa');
    marked('Beta');
  });

  test('the overview', async () => {
    const { asked } = game();
    useStore.setState({ screen: 'overview', hasPlayer: true });
    render(<App />);
    await answerAll(asked, {
      character: character(), portfolio: [], rules: { ...(await import('./helpers')).RULES },
      overview: { pending: [motion()], pendingRounds: [round({ companyId: 30, companyName: 'Beta' })], news: [], netWorthSeries: [] },
      deals: { openRounds: [], mySubscriptions: [round({ myCommitment: 5 })], myOffers: [], myListings: [], bids: [] },
    });
    marked('Alfa');
    marked('Beta');
  });

  test('the posts of a person, now and before', async () => {
    const { asked } = game();
    useStore.setState({ screen: 'person', params: { personId: 301 } });
    render(<App />);
    await answerAll(asked, { person: personView() });
    marked('Alfa');
    marked('Beta');
    cleanup();
    const past = { kind: 'ceo', area: null, fromIso: '2020-01-01', toIso: '2021-01-01' } as const;
    render(<PastRoles testId="past" roles={[{ ...past, companyId: 20, companyName: 'Alfa' }, { ...past, companyId: null, companyName: 'Sparita' }]} />);
    marked('Alfa');
    // One the world has forgotten has no mark, nor an empty place for it.
    expect(within(screen.getByTestId('past')).getAllByRole('listitem')[1]!.querySelector('.mark')).toBeNull();
  });

  test('what is told of one company in passing', () => {
    game();
    useStore.setState({ bidNews: [{ bidId: 1, companyId: 20, companyName: 'Alfa' }] as never, seatNews: [{ companyId: 30, companyName: 'Beta', change: 'gained', seats: 1, at: 0 }] });
    render(<Notices />);
    for (const id of ['bid-notice', 'seat-notice']) expect(screen.getByTestId(id).querySelector('p')!.firstElementChild!.className).toContain('mark-text');
  });
});

test('the games already begun show them, and are saved as they were', async () => {
  // Of each version published before.
  for (const name of ['v1-eaf46b6', 'v4-5237c85', 'v7-9e248bf']) {
    render(<App />);
    const json = gunzipSync(readFileSync(`tests/fixtures/${name}.vgsave`)).toString('utf8');
    await act(() => state().loadGame(name, JSON.parse(json)));
    const w = SmallWorker.last.handler.world!;
    const before = serialize(w);
    act(() => state().go('portfolio'));
    const table = await screen.findByRole('table');
    await waitFor(() => expect(table.querySelectorAll('.mark img').length).toBeGreaterThan(0));
    expect(serialize(w)).toBe(before);
    act(() => state().leaveGame('title'));
    cleanup();
  }
}, 60_000);

