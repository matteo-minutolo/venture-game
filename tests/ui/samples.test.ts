/**
 * The samples on which screens are built say what the game really answers: the same keys,
 * with values of the same kind. A part that the engine cannot answer yet is suspended
 * here, and enabled by the merge that brings it.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { setChair, syncBoard } from '../../src/engine/board';
import { dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { openMotion } from '../../src/engine/governance';
import { advanceDay } from '../../src/engine/tick';
import type { CandidateView, CareerView, CompanyView, PersonView } from '../../src/engine/viewTypes';
import { createWorld } from '../../src/engine/worldgen';
import { createSimHandler } from '../../src/worker/handler';
import { withPlayer } from '../engine/helpers';
import { CANDIDATES, CAREER } from './samples/career';
import { COMPANY_BLOCKED, COMPANY_FROM_INSIDE } from './samples/company';
import { ITEM_FOR_CHAIR } from './samples/motion';
import { PERSON } from './samples/person';

/** Whose keys depend on what they tell of, by their type. */
const FREE = ['summary', 'data', 'reserve'];

/** Where a sample and an answer have other keys, or values of another kind; nothing is said of what is null in either. */
function differences(sample: unknown, answer: unknown, at = ''): string[] {
  if (sample === null || answer === null) return [];
  if (Array.isArray(sample) && Array.isArray(answer)) {
    const [first] = sample;
    return first === undefined ? [] : answer.flatMap((item, i) => differences(first, item, `${at}[${i}]`));
  }
  if (typeof sample !== typeof answer || Array.isArray(sample) !== Array.isArray(answer)) {
    return [`${at}: ${typeof sample} against ${typeof answer}`];
  }
  if (typeof sample !== 'object') return [];
  const [a, b] = [sample as Record<string, unknown>, answer as Record<string, unknown>];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((key) => !FREE.includes(key)).flatMap((key) =>
    key in a && key in b ? differences(a[key], b[key], `${at}.${key}`) : [`${at}.${key}: only in the ${key in a ? 'sample' : 'answer'}`]);
}

/** The player chairs the board of a listed company with executives, on a day in March, and it has an item for its next meeting. */
function chairing() {
  const world = createWorld(loadDataPack(rawFittizioIt), { seed: 5, scale: 0.05 });
  const w = withPlayer('large', { world });
  const player = w.playerId!;
  // By then the boards have closed the votes of January, and seats follow the shares again.
  while (w.day < dayFromIso('2027-03-10')) advanceDay(w);
  const c = Object.values(w.companies).find((other) =>
    other.listed && other.pendingMotionIds.length === 0 && Object.values(other.execs).some((exec) => exec !== null))!;
  issueShares(w, c.id, player, Math.ceil(c.sharesOutstanding / 2));
  syncBoard(w, c);
  expect(setChair(w, c, player)).toBe(true);
  const course = c.course === 'growth' ? 1 : 0;
  const m = openMotion(w, c.id, 'course', null, { course }, { atNextMeeting: true });
  let value: unknown;
  const handler = createSimHandler((message) => {
    if (message.t !== 'reply') return;
    if (!message.ok) throw new Error(message.error);
    value = message.value;
  });
  handler.handle({ t: 'load', world: w });
  const ask = <T>(q: string, ...args: unknown[]): T => {
    handler.handle({ t: 'query', rid: 1, q, args });
    return value as T;
  };
  return { ask, w, c, m, player };
}

describe('the samples of the interface are like the answers of the game', () => {
  it('finds a key that is missing and a value of another kind', () => {
    expect(differences({ a: 1, b: [{ c: 'x' }] }, { a: 1, b: [{ c: 'y' }, { c: 2 }], d: 0 }))
      .toEqual(['.b[1].c: string against number', '.d: only in the answer']);
  });

  it('a person', () => {
    const { ask, c, player } = chairing();
    for (const id of [c.ceoId, player]) {
      const person = ask<PersonView>('person', id);
      expect(differences(PERSON, person)).toEqual([]);
      expect(person.abilities.map((view) => view.ability)).toEqual(PERSON.abilities.map((view) => view.ability));
    }
  });

  it('a company and an item of its board', () => {
    const { ask, c, m } = chairing();
    const company = ask<CompanyView>('company', c.id);
    expect(differences(COMPANY_FROM_INSIDE, company)).toEqual([]);
    const item = company.openMotions.find(({ id }) => id === m.id)!;
    expect(item.boardVotes).not.toBeNull();
    expect(differences(ITEM_FOR_CHAIR, item)).toEqual([]);
  });

  it('the studies of a person', () => {
    const { ask, c } = chairing();
    const { schooling } = ask<PersonView>('person', c.ceoId);
    expect(schooling).not.toBeNull();
    expect(differences(PERSON.schooling, schooling)).toEqual([]);
  });

  it('what is known from inside, the block of trades and the deferral of an item', () => {
    const { ask, c, m } = chairing();
    const { inside, tradingBlock, ifSeatLeft, openMotions } = ask<CompanyView>('company', c.id);
    const deferral = openMotions.find(({ id }) => id === m.id)!.deferral;
    for (const part of [inside, tradingBlock, ifSeatLeft, deferral]) expect(part).not.toBeNull();
    expect(differences(COMPANY_BLOCKED.inside, inside)).toEqual([]);
    expect(differences(COMPANY_BLOCKED.tradingBlock, tradingBlock)).toEqual([]);
    expect(differences(COMPANY_BLOCKED.ifSeatLeft, ifSeatLeft)).toEqual([]);
    expect(differences(ITEM_FOR_CHAIR.deferral, deferral)).toEqual([]);
  });

  it('the career of the player', () => {
    const career = chairing().ask<CareerView | null>('career');
    expect(career).not.toBeNull();
    expect(differences(CAREER, career)).toEqual([]);
  });

  it('the candidates for a post', () => {
    const { ask, c } = chairing();
    const candidates = ask<CandidateView[]>('candidates', c.id, 'ceo');
    expect(candidates.length).toBeGreaterThan(0);
    expect(differences(CANDIDATES, candidates)).toEqual([]);
  });

  // Enabled by the merge that brings the answers: Tasks 13, 14 and 15 of delivery B2, with the views of Task 17.
  it.todo('offers, applications and pay in the career, the posts to ask for and what one would change (samples/jobs.ts)');
  it.todo('what the player may do in a company they lead, or work in (samples/mandate.ts)');
  it.todo('a setback among the decisions (samples/setbacks.ts)');
});
