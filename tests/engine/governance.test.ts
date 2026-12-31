import { describe, expect, it } from 'vitest';
import { issueShares, transferShares } from '../../src/engine/captable';
import {
  canPropose, castVote, openMotion, stepMotionsDay, voidMotionsOf,
} from '../../src/engine/governance';
import type { Id, MotionKind, World } from '../../src/engine/types';
import { asWritten, mkCompany, mkPerson, mkWorld, runDays } from './helpers';

/** A company whose new holders have the given numbers of shares. */
function setup(...shares: number[]): { w: World; co: Id; holders: Id[] } {
  const w = mkWorld(1);
  const co = mkCompany(w).id;
  const holders = shares.map((n) => {
    const id = mkPerson(w).id;
    issueShares(w, co, id, n);
    return id;
  });
  return { w, co, holders };
}

const abc = () => {
  const { w, co, holders } = setup(60, 30, 10);
  const [A, B, C] = holders as [Id, Id, Id];
  return { w, co, A, B, C };
};

const status = (w: World, id: Id) => w.motions[id]?.status;

describe('openMotion', () => {
  it('records an open motion with its threshold, deadline and payload', () => {
    const { w, co, A } = abc();
    const payload = { price: 5 };
    const m = openMotion(w, co, 'acquisition', A, payload);
    payload.price = 9;
    expect(w.motions[m.id]).toBe(m);
    expect(m).toStrictEqual({
      id: m.id, companyId: co, kind: 'acquisition', proposerId: A, body: 'assembly',
      openedDay: w.day, votingFromDay: w.day, deadlineDay: w.day + w.pack.params.motionDays,
      deferredOnce: false, backers: [], order: 0,
      threshold: 'twoThirds', votes: {}, payload: { price: 5 }, status: 'open', reported: false,
    });
    expect(openMotion(w, co, 'dividend', null).id).toBeGreaterThan(m.id);
  });

  it('asks two thirds for structural decisions, a majority for the others', () => {
    const { w, co } = abc();
    const threshold = (kind: MotionKind) => openMotion(w, co, kind, null).threshold;
    for (const kind of ['acquisition', 'capitalIncrease', 'ipo', 'liquidation', 'seekSale'] as const) {
      expect(threshold(kind), kind).toBe('twoThirds');
    }
    expect(threshold('dividend')).toBe('simple');
    expect(threshold('replaceCeo')).toBe('simple');
  });

  it('allows one open motion per company and kind', () => {
    const { w, co, A } = abc();
    const first = openMotion(w, co, 'dividend', null);
    expect(() => openMotion(w, co, 'dividend', A)).toThrowError(/already open/);
    expect(() => openMotion(w, co, 'ipo', null)).not.toThrow();
    expect(() => openMotion(w, mkCompany(w).id, 'dividend', null)).not.toThrow();
    castVote(w, first.id, A, 'yes');
    expect(() => openMotion(w, co, 'dividend', null)).not.toThrow();
  });

  it('rejects an unknown company', () => {
    const { w } = abc();
    expect(() => openMotion(w, 9999, 'dividend', null)).toThrowError(/unknown company/);
  });
});

describe('votes', () => {
  it('weights votes by shares and applies thresholds', () => {
    const { w, co, A, B, C } = abc();
    const m1 = openMotion(w, co, 'replaceCeo', null);
    castVote(w, m1.id, B, 'yes');
    castVote(w, m1.id, C, 'no'); // A abstains
    expect(status(w, m1.id)).toBe('open');
    runDays(w, 14);
    expect(status(w, m1.id)).toBe('passed'); // 30 vs 10 of votes cast
    const m2 = openMotion(w, co, 'acquisition', null, { price: 1 });
    castVote(w, m2.id, A, 'yes');
    castVote(w, m2.id, B, 'no');
    castVote(w, m2.id, C, 'no');
    expect(status(w, m2.id)).toBe('rejected'); // 60% < 2/3, decided early
  });

  it('lets a later vote replace the earlier one', () => {
    const { w, co, B, C } = abc();
    const m = openMotion(w, co, 'dividend', null);
    castVote(w, m.id, B, 'yes');
    castVote(w, m.id, B, 'no');
    castVote(w, m.id, C, 'yes');
    expect(m.votes).toStrictEqual({ [B]: 'no', [C]: 'yes' });
    runDays(w, 14);
    expect(m.status).toBe('rejected');
  });

  it('refuses votes without shares, on closed motions and on unknown ones', () => {
    const { w, co, A, B } = abc();
    const m = openMotion(w, co, 'dividend', null);
    expect(() => castVote(w, m.id, mkPerson(w).id, 'yes')).toThrowError(/no shares/);
    expect(m.votes).toStrictEqual({});
    castVote(w, m.id, A, 'yes');
    expect(() => castVote(w, m.id, B, 'no')).toThrowError(/not open/);
    expect(() => castVote(w, 9999, A, 'no')).toThrowError(/unknown motion/);
  });

  it('counts the shares held when it checks, not when the vote was cast', () => {
    const { w, co, A, B, C } = abc();
    const m = openMotion(w, co, 'dividend', null);
    castVote(w, m.id, B, 'yes');
    castVote(w, m.id, C, 'no');
    transferShares(w, co, B, A, 30); // B sold everything: its yes is worth nothing
    runDays(w, 14);
    expect(m.status).toBe('rejected');
  });

  it('gives a buyer the weight of the shares bought after voting', () => {
    const { w, co, A, B, C } = abc();
    const m = openMotion(w, co, 'dividend', null);
    castVote(w, m.id, C, 'yes');
    castVote(w, m.id, B, 'no');
    transferShares(w, co, A, C, 45);
    runDays(w, 1);
    expect(m.status).toBe('passed'); // C now has 55 of 100: decided early
  });
});

describe('resolution', () => {
  /** Status right after the given holders vote, on a company with those shares. */
  const after = (kind: MotionKind, shares: number[], votes: ('yes' | 'no' | null)[]) => {
    const { w, co, holders } = setup(...shares);
    const m = openMotion(w, co, kind, null);
    votes.forEach((vote, i) => {
      if (vote !== null) castVote(w, m.id, holders[i]!, vote);
    });
    const early = m.status;
    runDays(w, w.pack.params.motionDays);
    return [early, m.status];
  };

  it('decides a simple majority early only when the rest cannot change it', () => {
    expect(after('dividend', [51, 49], ['yes', null])).toEqual(['passed', 'passed']);
    expect(after('dividend', [50, 50], ['yes', null])).toEqual(['open', 'passed']);
    expect(after('dividend', [50, 50], ['no', null])).toEqual(['rejected', 'rejected']);
    expect(after('dividend', [49, 51], ['no', null])).toEqual(['open', 'rejected']);
  });

  it('decides a two-thirds majority early only when the rest cannot change it', () => {
    expect(after('ipo', [2, 1], ['yes', null])).toEqual(['passed', 'passed']);
    expect(after('ipo', [199, 101], ['yes', null])).toEqual(['open', 'passed']);
    expect(after('ipo', [1, 2], ['no', null])).toEqual(['open', 'rejected']);
    expect(after('ipo', [101, 199], ['no', null])).toEqual(['rejected', 'rejected']);
  });

  it('counts only the votes cast at the deadline', () => {
    expect(after('ipo', [2, 1, 97], ['yes', 'no', null])).toEqual(['open', 'passed']);
    expect(after('ipo', [199, 101, 700], ['yes', 'no', null])).toEqual(['open', 'rejected']);
    expect(after('dividend', [5, 5, 90], ['yes', 'no', null])).toEqual(['open', 'rejected']);
  });

  it('rejects a motion nobody voted on, on the deadline day and not before', () => {
    for (const kind of ['dividend', 'ipo'] as const) {
      const { w, co } = abc();
      const m = openMotion(w, co, kind, null);
      expect(runDays(w, w.pack.params.motionDays - 1)).toEqual([]);
      expect(m.status).toBe('open');
      expect(runDays(w, 1)).toEqual([m]);
      expect(m.status).toBe('rejected');
    }
  });

  it('decides nothing early for a company without shares, and rejects at the deadline', () => {
    const { w, co } = setup();
    const m = openMotion(w, co, 'ipo', null);
    runDays(w, w.pack.params.motionDays - 1);
    expect(m.status).toBe('open');
    runDays(w, 1);
    expect(m.status).toBe('rejected');
  });
});

describe('stepMotionsDay', () => {
  it('asks the holders who have not voted, largest first, the day after opening', () => {
    const { w, co, holders } = setup(10, 40, 20, 30);
    const [a, b, c, d] = holders as [Id, Id, Id, Id];
    const m = openMotion(w, co, 'ipo', null);
    castVote(w, m.id, d, 'yes');
    const asked: [Id, Id][] = [];
    const aiVote = (motion: { id: Id }, holderId: Id) => {
      asked.push([motion.id, holderId]);
      return holderId === c ? ('no' as const) : null;
    };
    runDays(w, 3, aiVote);
    expect(asked).toEqual([[m.id, b], [m.id, c], [m.id, a]]);
    expect(m.votes).toStrictEqual({ [d]: 'yes', [c]: 'no' });
  });

  it('returns what was resolved today, in ascending id, each motion once', () => {
    const { w, co, A } = abc();
    const m1 = openMotion(w, co, 'dividend', null);
    const m2 = openMotion(w, co, 'replaceCeo', null);
    expect(runDays(w, 1, () => 'yes')).toEqual([m1, m2]);
    expect(runDays(w, 20)).toEqual([]);
    const m3 = openMotion(w, co, 'dividend', A);
    expect(runDays(w, 1, () => 'no')).toEqual([m3]);
  });

  it('returns a motion that a vote closed between two days, on the next one', () => {
    const { w, co, A } = abc();
    const m = openMotion(w, co, 'dividend', null);
    castVote(w, m.id, A, 'yes');
    expect(m.status).toBe('passed');
    expect(runDays(w, 1)).toEqual([m]);
    expect(runDays(w, 1)).toEqual([]);
  });

  it('forgets resolved motions after 365 days', () => {
    const { w, co, A } = abc();
    const old = openMotion(w, co, 'dividend', null);
    const voided = openMotion(w, co, 'ipo', null);
    castVote(w, old.id, A, 'yes');
    voided.status = 'void';
    runDays(w, 365);
    expect(Object.keys(w.motions)).toHaveLength(2);
    runDays(w, 1);
    expect(w.motions).toStrictEqual({});
  });

  it('keeps the world plain and deterministic', () => {
    const play = () => {
      const { w, co } = abc();
      openMotion(w, co, 'dividend', null);
      openMotion(w, co, 'ipo', null);
      runDays(w, 14, (_, holderId) => (holderId % 2 === 0 ? 'yes' : null));
      expect(JSON.parse(JSON.stringify(w))).toStrictEqual(asWritten(w));
      return JSON.stringify(w);
    };
    expect(play()).toBe(play());
  });
});

describe('canPropose', () => {
  it('gates agenda rights at 10%', () => {
    const { w, co, holders } = setup(1000, 999, 8001);
    const [C, D] = holders as [Id, Id, Id];
    expect(canPropose(w, co, C)).toBe(true); // exactly 10%
    expect(canPropose(w, co, D)).toBe(false); // 9.99%
    expect(canPropose(w, co, mkPerson(w).id)).toBe(false);
  });

  it('is exact where floating-point multiplication is not', () => {
    const { w, co, holders } = setup(7, 93);
    w.pack.params.agendaThreshold = 0.07; // 0.07 * 100 is 7.000000000000001
    expect(canPropose(w, co, holders[0]!)).toBe(true);
  });

  it('needs at least one share, whatever the threshold', () => {
    const { w, co } = abc();
    w.pack.params.agendaThreshold = 0;
    expect(canPropose(w, co, mkPerson(w).id)).toBe(false);
  });
});

describe('voidMotionsOf', () => {
  it('voids the motions of that company that have not been reported', () => {
    const { w, co, A } = abc();
    const reported = openMotion(w, co, 'dividend', null);
    castVote(w, reported.id, A, 'yes');
    stepMotionsDay(w, () => null);
    const unreported = openMotion(w, co, 'dividend', null);
    castVote(w, unreported.id, A, 'yes');
    const open = openMotion(w, co, 'ipo', null);
    const other = mkCompany(w).id;
    const elsewhere = openMotion(w, other, 'ipo', null);
    voidMotionsOf(w, co);
    expect([reported, unreported, open, elsewhere].map((m) => m.status))
      .toEqual(['passed', 'void', 'void', 'open']);
    expect(() => castVote(w, open.id, A, 'yes')).toThrowError(/not open/);
    expect(runDays(w, 1)).toEqual([]);
  });
});
