/** The career of the player, candidates for a post, and what the views of a company and of an item add for who has a post there. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { averageAbility } from '../../src/engine/abilities';
import { leaveSeat, setChair } from '../../src/engine/board';
import { dayFromIso, isoFromDay } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { openMotion } from '../../src/engine/governance';
import { insidePicture } from '../../src/engine/inside';
import { abilityView } from '../../src/engine/knowledge';
import { salaryFor } from '../../src/engine/pay';
import { applyCommand } from '../../src/engine/player';
import { addRole, attentionOf } from '../../src/engine/roles';
import { candidatesFor } from '../../src/engine/team';
import { advanceDays } from '../../src/engine/tick';
import { ABILITIES, PUBLIC, WORLD } from '../../src/engine/types';
import type { Company, Id, Motion, World } from '../../src/engine/types';
import { companyView, decisionsView, personView, rulesView } from '../../src/engine/views';
import { candidatesView, careerView } from '../../src/engine/views/career';
import { mkBoard, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

/** Who would come, and what a Chair may put off, are for other modules to say: here only what the views make of it. */
const said = vi.hoisted(() => ({ candidates: [] as number[], deferral: { available: false, reason: 'protected' } as const }));
// Watched, and not put in its place: whoever is loaded by team.ts itself would go on asking the one that is there.
vi.mock('../../src/engine/team', { spy: true });
vi.mock('../../src/engine/chair', async (original) => ({
  ...(await original<typeof import('../../src/engine/chair')>()),
  deferralOf: (w: World, m: Motion, id: Id) => (w.companies[m.companyId]!.board?.chairId === id ? said.deferral : null),
}));

beforeEach(() => void vi.mocked(candidatesFor).mockImplementation(() => said.candidates));

/** A listed company with a board of four where the player sits, or chairs. */
function boardroom({ chairs = false } = {}) {
  const w = withPlayer('medium');
  const me = w.playerId!;
  w.day = dayFromIso('2027-02-10');
  const ceo = mkPerson(w, { skill: 0.7 }).id;
  const c = mkCompany(w, { ceoId: ceo, stage: 'mature', listed: true, price: 10_00, foundedDay: w.day - 5_000, ceoPayM: 30_000_00 });
  issueShares(w, c.id, ceo, 800_000);
  issueShares(w, c.id, PUBLIC, 200_000);
  w.player!.everHeld[c.id] = w.day;
  const other = mkPerson(w).id;
  mkBoard(w, c, [ceo, other, mkPerson(w).id, me], chairs ? me : other);
  return { w, me, c, ceo, other };
}

const giveFinance = (w: World, c: Company, personId: Id, salaryM: number) => {
  c.execs.finance = { personId, sinceDay: w.day, salaryM };
  addRole(w, { personId, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
};

describe('the posts of the past', () => {
  it('tell once a seat held before and after the chair', () => {
    const { w, me, c, other } = boardroom();
    const seated = isoFromDay(w.day);
    w.day += 100;
    expect(setChair(w, c, me)).toBe(true);
    w.day += 100;
    expect(setChair(w, c, other)).toBe(true);
    w.day += 100;
    leaveSeat(w, c, me);
    expect(careerView(w, me)!.pastPosts.map(({ kind, fromIso, toIso }) => [kind, fromIso, toIso])).toEqual([
      ['director', seated, isoFromDay(w.day)], ['chair', isoFromDay(w.day - 200), isoFromDay(w.day - 100)],
    ]);
  });
});

describe('the chair', () => {
  it('is told since the election, and the seat since the day they sat down', () => {
    const { w, me, c, other } = boardroom();
    const seated = isoFromDay(w.day);
    w.day += 100;
    setChair(w, c, me);
    const elected = isoFromDay(w.day);
    w.day += 100;
    const since = () => [careerView(w, me)!.posts, personView(w, me, me)!.roles].map((posts) => posts.map(({ kind, sinceIso }) => [kind, sinceIso]));
    expect(since()).toEqual([[['chair', elected]], [['chair', elected]]]);
    setChair(w, c, other);
    expect(since()).toEqual([[['director', seated]], [['director', seated]]]);
  });
});

describe('naming who should lead the company', () => {
  it('is open to who sits on the board, however little they hold, and says why when it is not', () => {
    const { w, me, c, ceo, other } = boardroom();
    const asks = () => companyView(w, me, c.id);
    expect(asks().proposals.replaceCeo).toMatchObject({ available: false, reason: 'belowThreshold' });
    expect(asks().governance!.successor).toEqual({ available: true, reason: null });
    said.candidates = [other];
    expect(applyCommand(w, { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo', personId: other })).toEqual({ ok: true });
    said.candidates = [];
    expect(asks().governance!.successor).toEqual({ available: false, reason: 'alreadyOpen' });
    expect(companyView(w, ceo, c.id).governance!.successor).toBeNull();
    leaveSeat(w, c, me);
    expect(asks().governance!.successor).toBeNull();
  });
});

describe('the career of the player', () => {
  it('tells their posts, what they take and what they bring', () => {
    const { w, me, c } = boardroom({ chairs: true });
    const small = mkCompany(w, { ceoId: me, ceoPayM: 4_000_00 });
    giveFinance(w, c, me, 9_000_00);
    const { attention, attentionPerVacantPost, attentionLimit } = w.pack.params.team;
    const career = careerView(w, me)!;
    const sinceIso = isoFromDay(w.day);
    // What leaving would cost has a test of its own (workViews.test.ts).
    expect(career.posts.map(({ resign, ...post }) => (resign === null ? null : post))).toEqual([
      { companyId: c.id, companyName: c.name, kind: 'chair', area: null, sinceIso, attention: attention.chair, payM: 0 },
      { companyId: c.id, companyName: c.name, kind: 'cLevel', area: 'finance', sinceIso, attention: attention.cLevel, payM: 9_000_00 },
      { companyId: small.id, companyName: small.name, kind: 'ceo', area: null, sinceIso, attention: attention.ceo + 4 * attentionPerVacantPost, payM: 4_000_00 },
    ]);
    expect(career.attention).toBe(attentionOf(w, me));
    expect(career.attention).toBe(career.posts.reduce((sum, post) => sum + post.attention, 0));
    expect(career.attentionLimit).toBe(attentionLimit);
    expect(career.focus).toBeCloseTo(attentionLimit / career.attention);
    leaveSeat(w, c, me);
    expect(careerView(w, me)!.pastPosts).toEqual([
      { companyId: c.id, companyName: c.name, kind: 'chair', area: null, fromIso: isoFromDay(w.day), toIso: sinceIso },
    ]);
  });

  it('tells what they can do, exactly, and their place among the famous', () => {
    const { w, me } = boardroom();
    const career = careerView(w, me)!;
    expect(career.abilities).toEqual(ABILITIES.map((ability) => abilityView(w, me, me, ability)));
    expect(career.abilities.every(({ sureness }) => sureness === 'exact')).toBe(true);
    expect(career.focus).toBe(1);
    expect(career.schooling).toEqual({ level: 'degree', field: 'lead' });
    expect(career.fameTotal).toBe(Object.keys(w.persons).length);
    // Hardly anybody has heard of them yet, nor of their parents: everybody else here is known.
    expect(career.fameRank).toBe(career.fameTotal - 2);
  });

  it('goes year by year in half stars, for who the player is now', () => {
    const w = withPlayer('medium', { world: smallWorld(701, 0.02) });
    const me = w.playerId!;
    advanceDays(w, 800);
    w.player!.careerHistory.unshift({ day: w.startDay, personId: me + 1, fame: 1, abilities: [1, 1, 1, 1, 1] });
    const { history } = careerView(w, me)!;
    expect(history.map(({ dateIso }) => dateIso)).toEqual(['2028-01-01', '2029-01-01']);
    for (const { fameStars, abilities } of history) {
      expect(abilities).toHaveLength(ABILITIES.length);
      for (const stars of [fameStars, ...abilities]) {
        expect(2 * stars).toBe(Math.round(2 * stars));
        expect(stars).toBeGreaterThanOrEqual(1);
        expect(stars).toBeLessThanOrEqual(5);
      }
    }
  });

  it('is nobody’s where there is only somebody watching, or of somebody else', () => {
    const { w, ceo } = boardroom();
    expect(careerView(w, ceo)).toBeNull();
    expect(careerView(smallWorld(702, 0.01), WORLD)).toBeNull();
  });

  it('says that nothing grows in a game begun before abilities could', () => {
    const { w, me } = boardroom();
    expect(rulesView(w)).not.toHaveProperty('stillAbilities');
    w.pack.params.abilities.grows = false;
    const person = w.persons[me]!;
    delete person.abilities;
    person.flat = averageAbility(w);
    const career = careerView(w, me)!;
    expect(career.schooling).toBeNull();
    expect(career.abilities.every(({ at, upTo }) => at === upTo)).toBe(true);
    expect(rulesView(w).stillAbilities).toBe(true);
  });
});

describe('candidates for a post', () => {
  function search(chairs: boolean) {
    const found = boardroom({ chairs });
    const { w } = found;
    const free = mkPerson(w, { birthDay: w.day - 41 * 366 }).id;
    const busy = mkPerson(w).id;
    const elsewhere = mkCompany(w, { ceoId: mkPerson(w).id, name: 'Altrove' });
    mkBoard(w, elsewhere, [busy]);
    giveFinance(w, elsewhere, busy, 0);
    said.candidates = [free, busy];
    return { ...found, free, busy };
  }

  it('are what the observer sees of each, what they would be paid and where they are now', () => {
    const { w, me, c, free, busy } = search(false);
    const [first, second] = candidatesView(w, me, c.id, 'ceo');
    expect(first).toMatchObject({ person: { id: free }, ability: abilityView(w, me, free, 'lead'), payM: salaryFor(w, c, free, 'ceo'), post: null });
    expect(first!.payM).toBeGreaterThan(0);
    // Where they work comes before where they only sit.
    expect(second).toMatchObject({ person: { id: busy }, post: { kind: 'cLevel', companyName: 'Altrove' } });
  });

  it('are shown to who has a say there: a director for the head, the Chair for an independent, nobody else for anything', () => {
    const asked = (setup: ReturnType<typeof search>, obs: Id) =>
      (['ceo', 'director', 'finance', 'product'] as const).filter((post) => candidatesView(setup.w, obs, setup.c.id, post).length > 0);
    const director = search(false);
    expect(asked(director, director.me)).toEqual(['ceo']);
    expect(asked(director, WORLD)).toEqual([]);
    expect(asked(director, director.other)).toEqual([]);
    const chair = search(true);
    expect(asked(chair, chair.me)).toEqual(['ceo', 'director']);
    expect(candidatesView(chair.w, chair.me, chair.c.id, 'director').map(({ payM }) => payM)).toEqual([0, 0]);
    // As a shareholder alone, however large, or for a company that is not there.
    leaveSeat(chair.w, chair.c, chair.me);
    issueShares(chair.w, chair.c.id, chair.me, 500_000);
    expect(asked(chair, chair.me)).toEqual([]);
    expect(candidatesView(chair.w, chair.me, 999_999, 'ceo')).toEqual([]);
    // Something the types do not allow.
    expect(candidatesView(director.w, director.me, director.c.id, 'toString' as never)).toEqual([]);
  });
});

describe('a company and its items, for who has a post there', () => {
  it('shows the reserved picture and why its shares cannot be traded', () => {
    const { w, me, c } = boardroom();
    const view = companyView(w, me, c.id);
    expect(view.inside).toEqual(insidePicture(w, me, c));
    expect(view.inside).not.toBeNull();
    expect(view.tradingBlock).toEqual({ why: 'quarter', left: false, dayIso: '2027-04-01', dayIs: 'earliest' });
    c.challenge = { sinceDay: w.day, fallsOn: w.day + 9, endsOn: w.day + 99, keep: 0.5, fallen: false, answer: 0 };
    expect(companyView(w, me, c.id).tradingBlock).toEqual({ why: 'atRisk', left: false, dayIso: null, dayIs: null });
    delete c.challenge;
    w.day = dayFromIso('2027-04-02');
    expect(companyView(w, me, c.id).tradingBlock).toBeNull();
    openMotion(w, c.id, 'course', null, { course: 0 });
    expect(companyView(w, me, c.id).tradingBlock).toEqual({ why: 'item', left: false, dayIso: null, dayIs: null });
    w.player!.gameOver = true;
    expect(companyView(w, me, c.id).tradingBlock).toBeNull();
    const nobody = mkCompany(w, { ceoId: mkPerson(w).id });
    expect(companyView(w, me, nobody.id)).toMatchObject({ inside: null, tradingBlock: null });
  });

  it('names whom an item would appoint to lead the company', () => {
    const { w, me, c } = boardroom();
    const successor = mkPerson(w, { firstName: 'Nora', lastName: 'Galli' });
    const m = openMotion(w, c.id, 'replaceCeo', me, { successorId: successor.id }, { atNextMeeting: true });
    const shown = () => companyView(w, me, c.id).openMotions.find(({ id }) => id === m.id)!.summary;
    expect(shown()).toMatchObject({ successorId: successor.id, successorName: 'Nora Galli' });
    delete m.payload.successorId;
    expect(shown()).not.toHaveProperty('successorId');
    m.payload.successorId = 999_999;
    expect(shown()).not.toHaveProperty('successorId');
  });

  it('lists the items of a board in the order its Chair has given them, on the page and among the decisions', () => {
    const { w, me, c } = boardroom({ chairs: true });
    const items = (['course', 'ceoPay', 'dividend'] as const).map((kind) =>
      openMotion(w, c.id, kind, null, { course: 0, payM: 1, total: 1 }, { atNextMeeting: true }));
    const order = [items[2]!, items[0]!, items[1]!];
    order.forEach((m, i) => (m.order = i));
    const ids = order.map(({ id }) => id);
    expect(companyView(w, me, c.id).openMotions.map(({ id }) => id)).toEqual(ids);
    expect(decisionsView(w, me).board.map(({ id }) => id)).toEqual(ids);
  });

  it('says to the Chair alone whether an item may be put off', () => {
    for (const chairs of [true, false]) {
      const { w, me, c } = boardroom({ chairs });
      openMotion(w, c.id, 'course', null, { course: 0 }, { atNextMeeting: true });
      const [item] = companyView(w, me, c.id).openMotions;
      expect(item!.deferral).toEqual(chairs ? said.deferral : null);
    }
    const { w, me, c } = boardroom({ chairs: true });
    // A matter of the shareholders is not the Chair's.
    issueShares(w, c.id, me, 1_000);
    openMotion(w, c.id, 'seekSale', null);
    expect(companyView(w, me, c.id).openMotions[0]!.deferral).toBeNull();
  });
});
