import { vi } from 'vitest';
import { ABILITIES } from '../../src/engine/types';
import { act } from '@testing-library/react';
import type { Ability, BoardSketch, Command, CommandResult, ErrorCode, NewsKind } from '../../src/engine/types';
import type {
  AbilityView, BoardPreviewView, CharacterView, CompanyView, ExecView, FameRow, GovernanceView, Header, MotionView, NewsView, PersonView, PositionView,
  RoundView, RulesView, SeatView,
} from '../../src/engine/viewTypes';
import { useStore } from '../../src/ui/store';
import type { SimClient } from '../../src/worker/client';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker, Speed, ToWorker } from '../../src/worker/protocol';

export const HEADER: Header = {
  dateIso: '2027-01-01', day: 0, cash: 0, netWorth: { low: 0, high: 0, exact: true },
  pendingDecisions: 0, pendingRoundIds: [], pendingBidIds: [], pendingOfferIds: [], pendingSetbackIds: [], pendingLifeIds: [], pendingFamily: 0, gameOver: false,
};

export const RULES: RulesView = {
  seed: 2027, taxRate: 0.26, lifestyles: [2_000_00, 4_000_00, 10_000_00], forcedSaleMonths: 3, lastMonth: 12, roundMinFill: 0.5, dealingCost: 0,
  stakePerSeat: 0.2, seatRoundMinPart: 0.25, agendaThreshold: 0.1, attentionLimit: 100, teamCounts: true, fameGetsHarder: true, fameSalesY: [0, 0.1, 0.2, 0.3, 0.5], hireMonths: 9,
  traits: 'world', raises: { most: 3, restYears: 5 },
};

/** Seeks € 10,000 at € 10 a share, with 100,000 shares out. */
export function round(change: Partial<RoundView> = {}): RoundView {
  return {
    id: 5, companyId: 20, companyName: 'Alfa', sectorId: 'software', stage: 'seed', label: 'seed',
    targetAmount: 10_000_00, pricePerShare: 10_00, minTicket: 1_000_00, closesIso: '2027-02-01', daysLeft: 31,
    status: 'open', myCommitment: 0, myPreemption: 0, most: null, myShares: 0, sharesOutstanding: 100_000,
    offer: {
      agreed: 1_000_000_00, estimate: { low: 900_000_00, high: 1_100_000_00, exact: false }, verdict: 'within', dearness: 1.5,
    },
    seat: { offered: true, asked: false, minPart: 0.25 },
    ...change,
  };
}

export function position(change: Partial<PositionView> = {}): PositionView {
  return {
    cash: 100_000_00, shares: 0, cost: 0, heldSinceIso: null, heldDays: null, dividends: 0, costDays: null, locked: null, lossCarry: 0, forSale: 0,
    buyableToday: 0, sellableToday: 0,
    sellers: [], offers: [], listings: [], ...change,
  };
}

/** On who should lead Alfa, open for the whole 14 days, for a player with 20%. */
export function motion(change: Partial<MotionView> = {}): MotionView {
  return {
    id: 9, companyId: 20, companyName: 'Alfa', kind: 'replaceCeo', proposer: null, proposerId: null, deadlineIso: '2027-01-15',
    daysLeft: 14, resolvedIso: null, threshold: 'simple', myStake: 0.2, myVote: null, myVoteDecides: null,
    decidedWithoutMe: null, waitsForMe: true,
    yesShare: 0, noShare: 0, summary: { ceoName: 'Ugo Riva', ceoStarsLow: 2, ceoStarsHigh: 4 }, status: 'open',
    voidWhy: null,
    body: 'assembly', votingFromIso: '2027-01-01', waitsForMeeting: false, deferred: false, askedByMost: false, seats: null, heads: null,
    myVotes: 0, boardVotes: null, heldForBoardVote: false, deferral: null,
    ...change,
  };
}

const cannot = { available: false, reason: 'belowThreshold', threshold: 'simple' } as const;

/** Alfa, a private company of 100,000 shares. */
export function companyView(change: Partial<CompanyView> = {}): CompanyView {
  const guess = { low: 900_000_00, high: 1_100_000_00, exact: false };
  return {
    status: 'live',
    row: {
      id: 20, name: 'Alfa', sectorId: 'software', stage: 'seed', foundedIso: '2025-01-01', listed: false,
      revenueY: guess, valuation: guess, myStake: 0, offer: null, growthTrend: null,
      sectorPhase: null,
    },
    tombstone: null, acquirer: null, ceo: null, qualityStars: null, growthTrend: null, nameCounts: true, insiderStake: 0.01, access: 'outsider', profitY: null,
    cash: null, employees: 5, employeesExact: true, price: null, history: null, holders: [], founders: [], openRound: null, openMotions: [],
    news: [], sharesOutstanding: 100_000, position: null, dealFrozen: false, canPropose: false, governance: null, inside: null, tradingBlock: null, ifSeatLeft: null, asked: [], agenda: [],
    mandate: null, deciders: null, roundTerms: null, payTerms: null, delegation: null, challengeAnswer: null, seatBack: null, founded: null,
    proposals: {
      replaceCeo: cannot, dividend: cannot, seekSale: cannot, liquidation: cannot,
      appointIndependent: cannot, revokeIndependent: cannot,
    }, ...change,
  };
}

/** Three stars today, up to four, seen from outside. */
export function ability(which: Ability, change: Partial<AbilityView> = {}): AbilityView {
  const { at = 3, sureness = 'uncertain' } = change;
  const half = { uncertain: 1.5, good: 1, well: 0.5, exact: 0 }[sureness];
  const range = { low: Math.max(1, at - half), high: Math.min(5, at + half) };
  return { ability: which, range, at, upTo: 4, sureness, ...change };
}

/** Lia Sala, 44, seen from outside. */
export function exec(change: Partial<ExecView> = {}): ExecView {
  return {
    person: { id: 301, name: 'Lia Sala', fameStars: 2.5 }, age: 44, ability: ability('finance'),
    sinceIso: '2026-03-01', salaryM: 9_000_00, ...change,
  };
}

/** A seat by right of a stake, held in person by a founder. */
export function seat(id: number, name: string, change: Partial<SeatView> = {}): SeatView {
  return {
    person: { id, name, fameStars: 2 }, kind: 'stake', principal: null, bloc: 'founders', isChair: false, isMe: false,
    mine: false, sinceIso: '2026-01-01', ...change,
  };
}

const MAY_ASK = { available: true, reason: null } as const;

/**
 * Alfa steers for balance under Ugo Riva; of its four posts two are held; its board of five has a
 * founder, three investors, one of them in the chair, and an independent.
 */
export function governance(change: Partial<GovernanceView> = {}): GovernanceView {
  return {
    course: 'balance', courseSinceIso: '2026-01-01',
    courseAsk: { growth: MAY_ASK, balance: { available: false, reason: 'current' }, profit: MAY_ASK },
    ceo: { ...exec({ person: { id: 300, name: 'Ugo Riva', fameStars: 3.5 }, age: 51, salaryM: 15_000_00, ability: ability('lead') }), emptyPosts: 2 },
    execs: {
      finance: exec(), operations: null,
      commercial: exec({ person: { id: 302, name: 'Elio Neri', fameStars: 1.5 }, age: 38, ability: ability('commercial') }), product: null,
    },
    board: {
      size: 5,
      seats: [
        seat(300, 'Ugo Riva'),
        seat(310, 'Dora Lai', { kind: 'investor', bloc: 'investors', isChair: true, principal: { id: 900, name: 'Fondo Aurora' } }),
        seat(311, 'Piero Mele', { kind: 'investor', bloc: 'investors', principal: { id: 901, name: 'Fondo Brera' } }),
        seat(312, 'Rita Orsi', { bloc: 'investors' }),
        seat(313, 'Sara Poli', { kind: 'independent', bloc: 'independent' }),
      ],
      blocs: { size: 5, founders: 1, investors: 3, independent: 1, vacant: 0, majority: 'investors' },
      mine: 0,
    },
    standing: null, independentAsk: null, successor: null,
    ...change,
  };
}

/** Lia Sala, who looks after the finance of Alfa and sits on the board of Beta. */
export function personView(change: Partial<PersonView> = {}): PersonView {
  return {
    id: 301, name: 'Lia Sala', age: 44, bornIso: '1983-02-11', alive: true, diedIso: null, wealthAtDeath: null, pastRoles: [], isPlayer: false, fameStars: 2.5,
    abilities: ABILITIES.map((which) => ability(which)), schooling: null,
    realName: null, toldFrom: null, attention: 55, attentionLimit: 100,
    roles: [
      { companyId: 20, companyName: 'Alfa', kind: 'cLevel', area: 'finance', sinceIso: '2026-03-01' },
      { companyId: 30, companyName: 'Beta', kind: 'director', area: null, sinceIso: '2025-06-01' },
    ],
    family: { id: 7, name: 'Sala', relatives: [{ id: 303, name: 'Bice Sala', sex: 'f', tie: 'relative' }] },
    owns: [{ companyId: 20, companyName: 'Alfa', stake: 0.02 }],
    wealth: { low: 900_000_00, high: 1_100_000_00, exact: false }, wealthOf: 'all',
    life: [
      { year: 1983, kind: 'born', companyId: null, name: null },
      { year: 2026, kind: 'exec', companyId: 20, name: 'Alfa' },
    ],
    traits: [], moreTraits: false, origin: null, opinion: null, moments: [], gestures: [],
    ...change,
  };
}

export function fameRow(rank: number, change: Partial<FameRow> = {}): FameRow {
  return { rank, id: 100 + rank, name: `Persona ${rank}`, fameStars: 4, post: null, isPlayer: false, ...change };
}

export function character(change: Partial<CharacterView> = {}): CharacterView {
  const { cash = 100_000_00, salaryM = 0, livingM = 4_000_00 } = change, spent = livingM - salaryM;
  return {
    id: 1, name: 'Anna Bruni', age: 35, sex: 'f', cash: 100_000_00, cashLasts: spent <= 0 || cash < 0 ? null : { months: Math.floor(cash / spent) },
    netWorth: { low: 100_000_00, high: 100_000_00, exact: true }, lifestyle: 1, salaryM: 0,
    livingM: 4_000_00, livingAtM: [2_000_00, 4_000_00, 10_000_00], lossCarry: 0, taxPaidTotal: 0, negativeMonths: 0, choose: null, contacts: [], ...change,
  };
}

/**
 * A client whose questions are answered by hand, in any order, and whose days pass
 * on demand. Commands get the given answers in turn, and then are all accepted.
 */
export function fakeClient(answers: CommandResult[] = []) {
  const asked: { q: string; args: unknown[]; answer(value: unknown): void; fail(): void }[] = [];
  const listeners = new Set<() => void>();
  const commands: Command[] = [];
  const speeds: Speed[] = [];
  const client = {
    setSpeed: (speed: Speed) => void speeds.push(speed),
    close: () => undefined,
    command: (cmd: Command) => {
      commands.push(cmd);
      return Promise.resolve(answers[commands.length - 1] ?? { ok: true });
    },
    query: (q: string, ...args: unknown[]) =>
      // Who has no holding is not asked with whose money: no test of these is about one.
      q === 'via' ? Promise.resolve([]) : new Promise((resolve, reject) =>
        asked.push({ q, args, answer: resolve, fail: () => reject(new Error('no')) }),
      ),
    onTick: (cb: () => void) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
  };
  useStore.setState({ client: client as unknown as SimClient, header: HEADER });
  return { asked, commands, speeds, tick: () => listeners.forEach((cb) => cb()) };
}

/** Faces are drawn by a worker of their own, whenever the first is needed: not one of those that run a game. */
const drawsFaces = (url?: URL | string): boolean => String(url).includes('draw.worker');

/** Stands for the browser's Worker: opens games at once and answers what `answers` knows. */
export class FakeWorker {
  static made: FakeWorker[] = [];
  static answers: Record<string, unknown> = {};
  /** What its ticks say. */
  static header: Header = HEADER;
  posted: ToWorker[] = [];
  /** Why it turns every command down; null to do them all. */
  refuse: ErrorCode | null = null;
  terminated = false;
  onmessage: ((e: { data: FromWorker }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  private readonly listeners: ((e: { message: string }) => void)[] = [];

  constructor(url?: URL | string) {
    if (!drawsFaces(url)) FakeWorker.made.push(this);
  }

  postMessage(m: ToWorker): void {
    this.posted.push(m);
    queueMicrotask(() => {
      if (m.t === 'new') this.onmessage?.({ data: { t: 'ready' } });
      if (m.t === 'new' || m.t === 'speed') {
        this.onmessage?.({ data: { t: 'tick', header: FakeWorker.header, autoPaused: false } });
      }
      if (m.t === 'command') {
        const value = this.refuse === null ? { ok: true } : { ok: false, error: this.refuse };
        this.onmessage?.({ data: { t: 'reply', rid: m.rid, ok: true, value } });
      }
      if (m.t === 'query') {
        const known = FakeWorker.answers[m.q];
        this.onmessage?.({ data: { t: 'reply', rid: m.rid, ok: true, value: typeof known === 'function' ? (known as (...args: unknown[]) => unknown)(...m.args) : known } });
      }
    });
  }

  addEventListener(_type: 'error', cb: (e: { message: string }) => void): void {
    this.listeners.push(cb);
  }

  terminate(): void {
    this.terminated = true;
  }

  crash(message: string): void {
    this.onerror?.({ message });
    for (const cb of this.listeners) cb({ message });
  }
}

/** A Worker with the real simulation inside, on small worlds; its days pass on demand. */
export class SmallWorker {
  static made: SmallWorker[] = [];
  terminated = false;
  onmessage: ((e: { data: FromWorker }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  private readonly listeners: ((e: { message: string }) => void)[] = [];
  readonly handler = createSimHandler((m) => {
    // Each message on its own, as in a browser: what waits for one runs before the next.
    if (!this.terminated) setTimeout(() => !this.terminated && this.onmessage?.({ data: m }));
  });

  constructor(url?: URL | string) {
    if (!drawsFaces(url)) SmallWorker.made.push(this);
  }

  static get last(): SmallWorker {
    return SmallWorker.made.at(-1)!;
  }

  postMessage(m: ToWorker): void {
    const message = m.t === 'new' ? { ...m, options: { ...m.options, scale: 0.02 } } : m;
    queueMicrotask(() => !this.terminated && this.handler.handle(message));
  }

  addEventListener(_type: 'error', cb: (e: { message: string }) => void): void {
    this.listeners.push(cb);
  }

  terminate(): void {
    this.terminated = true;
  }

  /** Lets the days pass, then stops time without the player having asked for it. */
  pass(days: number): void {
    let t = 0;
    this.handler.handle({ t: 'speed', speed: 'max' });
    while (days-- > 0) this.handler.runSlice(0, () => t++);
    this.handler.handle({ t: 'speed', speed: 0 });
  }

  /** The simulation stops in the middle of a day, as it would for a mistake in the game. */
  crash(): void {
    const w = this.handler.world!;
    // Something every day reads, whatever happens in it: not every day somebody looks at the mood of the market.
    const { macro, motionIds } = w;
    Object.assign(w, { macro: null, motionIds: null });
    this.handler.handle({ t: 'speed', speed: 'max' });
    try {
      this.handler.runSlice(0, () => 0);
    } catch (error) {
      Object.assign(w, { macro, motionIds });
      const message = String(error);
      this.onerror?.({ message });
      for (const cb of this.listeners) cb({ message });
    }
  }
}

/** Gives elements a size, which jsdom does not, so that long lists show some rows. */
export function giveSize(height: number): void {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(height);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1e6);
  HTMLElement.prototype.scrollTo = function (this: HTMLElement, ...args: unknown[]) {
    const [first, second] = args as [ScrollToOptions | number, number?];
    this.scrollTop = typeof first === 'number' ? (second ?? 0) : (first.top ?? 0);
    this.dispatchEvent(new Event('scroll'));
  } as typeof HTMLElement.prototype.scrollTo;
}

export function news(kind: NewsKind, change: Partial<NewsView> = {}): NewsView {
  return {
    id: 1, dateIso: '2027-01-01', kind, companyId: 20, companyName: 'Alfa', personId: null, personName: null, founders: [],
    acquirer: null, data: {}, concernsPlayer: false, ...change,
  };
}

/** Lets what has been answered reach the screen. */
export const settle = () => act(async () => new Promise((done) => setTimeout(done)));

/** Answers what is asked, and what is asked next because of it, with what `answers` has for each question. */
export async function answerAll(
  asked: ReturnType<typeof fakeClient>['asked'], answers: Record<string, unknown | ((args: unknown[]) => unknown)>,
): Promise<void> {
  for (let i = 0; i < 3; i++) {
    for (const question of asked.splice(0)) {
      const answer = answers[question.q];
      question.answer(typeof answer === 'function' ? (answer as (args: unknown[]) => unknown)(question.args) : answer);
    }
    await settle();
  }
}

/** A board of `size` in a few lines: so many seats of founders, of investors and of the player (who invests). */
export function sketch(size: number, founders: number, investors: number, mine = 0): BoardSketch {
  const seat = (bloc: 'founders' | 'investors', isMine: boolean) =>
    ({ name: 'Qualcuno', kind: 'stake' as const, bloc, mine: isMine });
  const seats = [
    ...Array.from({ length: founders }, () => seat('founders', false)),
    ...Array.from({ length: investors }, () => seat('investors', false)),
    ...Array.from({ length: mine }, () => seat('investors', true)),
  ];
  const all = investors + mine;
  const vacant = size - seats.length;
  const majority = founders * 2 > size ? 'founders' : all * 2 > size ? 'investors' : 'none';
  return {
    size,
    seats: [...seats, ...Array.from({ length: vacant }, () => ({ name: null, kind: 'vacant' as const, bloc: 'independent' as const, mine: false }))],
    blocs: { size, founders, investors: all, independent: 0, vacant, majority },
    mine,
  };
}

/** Founders have two seats of three; afterwards the player has two of five, and investors three. */
export function boardPreview(change: Partial<BoardPreviewView> = {}): BoardPreviewView {
  return { before: sketch(3, 2, 1), after: sketch(5, 2, 1, 2), changed: true, afterVote: null, atOnce: null, limits: null, ...change };
}
