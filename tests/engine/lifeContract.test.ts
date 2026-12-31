/** What the rules of relations and of life events, the views and the screens have agreed on, whoever builds each of them; and who closes what is left open. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rawFittizioIt, rawFittizioItLifeEventTexts } from '../../src/datapacks/fittizio-it';
import * as abilities from '../../src/engine/abilities';
import * as bonds from '../../src/engine/bonds';
import * as gestures from '../../src/engine/gestures';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { loadLifeCardTexts } from '../../src/engine/lifeCatalogue';
import * as life from '../../src/engine/lifeEvents';
import { endCompany } from '../../src/engine/lifecycle';
import { foldPlayerNews } from '../../src/engine/news';
import { applyCommand } from '../../src/engine/player';
import { prunePeople, tidyMemory } from '../../src/engine/memory';
import { attentionOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay, buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { GestureCommand, Id, LifeCommand, World } from '../../src/engine/types';
import { decisionsView, headerView, newsView, personView } from '../../src/engine/views';
import { careerView } from '../../src/engine/views/career';
import { loanEndText } from '../../src/i18n/lifeEvents';
import { alertsOf } from '../../src/worker/alerts';
import { createSimHandler } from '../../src/worker/handler';
import { addLife, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/bonds', { spy: true });
vi.mock('../../src/engine/gestures', { spy: true });
vi.mock('../../src/engine/lifeEvents', { spy: true });
beforeEach(() => void vi.resetAllMocks());

const ANSWER: LifeCommand = { c: 'answerLife', cardId: 3, option: 1 };
const APPROACH: GestureCommand = { c: 'approach', personId: 11, how: 'time', ability: null, via: null, cost: 100_00 };

describe('the commands', () => {
  it('about a life card are answered by lifeEvents.ts, and gestures by gestures.ts', () => {
    const w = withPlayer('medium');
    vi.mocked(life.answerLife).mockReturnValue({ ok: false, error: 'notFound' });
    expect(applyCommand(w, ANSWER)).toEqual({ ok: false, error: 'notFound' });
    expect(life.answerLife).toHaveBeenCalledExactlyOnceWith(w, w.playerId, ANSWER);
    vi.mocked(gestures.carryOutGesture).mockReturnValue({ ok: false, error: 'askedLately' });
    expect(applyCommand(w, APPROACH)).toEqual({ ok: false, error: 'askedLately' });
    expect(gestures.carryOutGesture).toHaveBeenCalledExactlyOnceWith(w, w.playerId, APPROACH);
  });

  it('whether a card stops time is a choice of its own, on until they say otherwise', () => {
    const w = withPlayer('medium');
    addLife(w);
    const stops = () => alertsOf(w).stops;
    expect(decisionsView(w, w.playerId!).pauseOnLife).toBe(true);
    expect(stops()).toBe(true);
    expect(applyCommand(w, { c: 'setLifePause', on: false })).toEqual({ ok: true });
    expect(decisionsView(w, w.playerId!).pauseOnLife).toBe(false);
    expect(stops()).toBe(false);
    expect(alertsOf(w).notices.map(({ kind }) => kind)).toContain('life');
    expect(applyCommand(w, { c: 'setLifePause', on: 'x' as never })).toEqual({ ok: false, error: 'notAllowed' });
  });
});

describe('the hooks', () => {
  it('each day ends with that of the life of the player', () => {
    const w = withPlayer('medium');
    advanceDay(w);
    expect(life.stepLifeDay).toHaveBeenCalledExactlyOnceWith(w);
  });

  it('what life takes of their time weighs with their posts, until it is over, and on nobody else', () => {
    const w = withPlayer('medium');
    const me = w.playerId!;
    const { id } = mkPerson(w);
    w.player!.lifeBusy = [{ points: 9, until: w.day + 2, defId: null, personId: id }, { points: 4, until: w.day + 40, defId: 'compagniDiScuola', personId: null }];
    expect([attentionOf(w, me), attentionOf(w, id)]).toEqual([13, 0]);
    advanceDay(w);
    advanceDay(w);
    expect(attentionOf(w, me)).toBe(4);
    expect(w.player!.lifeBusy).toHaveLength(1);
  });

  it('a mentor makes what the player learns worth more', () => {
    const [plain, helped] = [0, 0.25].map((help) => {
      const w = withPlayer('medium');
      vi.mocked(bonds.mentorHelp).mockReturnValue(help);
      const before = w.persons[w.playerId!]!.abilities![1]!;
      abilities.learn(w, w.playerId!, 'finance', 0.4);
      return w.persons[w.playerId!]!.abilities![1]! - before;
    });
    expect(helped! / plain!).toBeCloseTo(1.25, 2);
  });
});

describe('who closes what is open', () => {
  const scene = () => {
    const w = withPlayer('medium', { world: smallWorld(760, 0.02) });
    const ids = addLife(w);
    return { w, me: w.playerId!, ...ids };
  };
  const last = (w: World, kind: string) => w.news.filter((n) => n.kind === kind).at(-1);
  const die = (w: World, id: Id) => {
    w.persons[id]!.deathDay = w.day;
    buryDead(w, id);
  };

  it('of who dies: the estate gives back what it can before the heirs have anything, the card closes, and what was asked of them is forgotten', () => {
    const { w, me, friend } = scene();
    const heir = mkPerson(w, { familyId: w.persons[friend]!.familyId, birthDay: w.day - 9_000 });
    transfer(w, friend, WORLD, balance(w, friend), 'seed');
    transfer(w, WORLD, friend, 1_500_00, 'seed');
    const [mine, theirs] = [balance(w, me), balance(w, heir.id)];
    const { sum } = Object.values(w.player!.lifeLoans)[0]!;
    expect(sum).toBe(1_000_00);
    die(w, friend);
    expect([balance(w, me) - mine, balance(w, heir.id) - theirs]).toEqual([1_000_00, 500_00]);
    expect(last(w, 'loanEnded')).toMatchObject({ personId: friend, concernsPlayer: true, data: { why: 'died', sum: 1_000_00, back: 1_000_00 } });
    expect(last(w, 'lifeClosed')).toMatchObject({ personId: friend, data: { why: 'died' } });
    const { lifeCards, lifeLoans, favours, lifeLast } = w.player!;
    expect([lifeCards, lifeLoans, favours]).toEqual([{}, {}, {}]);
    expect(Object.keys(lifeLast)).toEqual(['nuovaAmicizia']);
    prunePeople(w);
    expect(checkInvariants(w)).toEqual([]);
    // Told by name, though they are only remembered.
    const told = newsView(w, me, 0, 5, true, ['loanEnded']).rows[0]!;
    expect(told.about).toMatchObject({ id: friend, sex: 'f' });
    expect(loanEndText(told)).toMatch(/^Name Surname \d+ è morta: .*1\.000/);
  });

  it('of who dies with less, or with nothing: the rest is lost', () => {
    for (const left of [300_00, 0]) {
      const { w, me, friend } = scene();
      transfer(w, friend, WORLD, balance(w, friend), 'seed');
      if (left > 0) transfer(w, WORLD, friend, left, 'seed');
      const mine = balance(w, me);
      die(w, friend);
      expect(balance(w, me) - mine).toBe(left);
      expect(last(w, 'loanEnded')).toMatchObject({ data: { back: left } });
      const text = loanEndText(newsView(w, me, 0, 5, true, ['loanEnded']).rows[0]!);
      expect(text).toContain(left > 0 ? '300' : 'niente');
      expect(w.player!.lifeLoans).toEqual({});
    }
  });

  it('of a company that ends: the card about it closes, and a loan goes on, with the name of the company', () => {
    const { w, friend, card, loan } = scene();
    const c = mkCompany(w, { name: 'Alfa' });
    w.player!.lifeCards[card]!.companyId = c.id;
    w.player!.lifeLoans[loan]!.companyId = c.id;
    endCompany(w, c.id, 'bankrupt');
    expect(w.player!.lifeCards).toEqual({});
    expect(last(w, 'lifeClosed')).toMatchObject({ personId: friend, companyId: c.id, data: { why: 'companyEnded' } });
    w.day += 20 * 365;
    w.news = [];
    w.playerNewsCount = 0;
    tidyMemory(w);
    expect(w.tombstones[c.id]).toMatchObject({ name: 'Alfa' });
    expect(careerView(w, w.playerId!)!.loans).toMatchObject([{ companyName: 'Alfa' }]);
  });

  it('of the game, once it is over: nothing is left open', () => {
    const { w } = scene();
    w.player!.gameOver = true;
    advanceDay(w);
    const { lifeCards, lifeLoans, lifeBusy } = w.player!;
    expect([lifeCards, lifeLoans, lifeBusy]).toEqual([{}, {}, []]);
    expect(decisionsView(w, w.playerId!).life).toEqual([]);
  });

  it('nobody who has a card or a loan open leaves the scene for having no part in the world', () => {
    const { w, friend } = scene();
    delete w.player!.met[friend];
    w.bonds = {};
    for (let i = 0; i < 400; i++) mkPerson(w, { repIndustry: 0 });
    prunePeople(w);
    expect(w.persons[friend]).toBeDefined();
  });
});

describe('ties', () => {
  it('are on what the other keeps in mind of the player: what they are to them, since when, and in what they teach', () => {
    const w = withPlayer('medium');
    const me = w.playerId!;
    const [ada, ugo] = [mkPerson(w).id, mkPerson(w).id];
    expect(bonds.setTie(w, ada, 'mentor', 'card', 'finance')).toBe(true);
    expect(w.bonds[ada]).toEqual([{ to: me, since: w.day, tie: 'mentor', tieSince: w.day, teaches: 'finance', notes: [] }]);
    expect(bonds.tieWith(w, ada)).toEqual({ tie: 'mentor', since: w.day, teaches: 'finance' });
    // One at a time.
    expect(bonds.setTie(w, ugo, 'mentor', 'card', 'lead')).toBe(false);
    expect(bonds.setTie(w, ugo, 'friend', 'gesture')).toBe(true);
    expect(bonds.tiesOf(w, me)).toEqual([{ personId: ada, tie: 'mentor' }, { personId: ugo, tie: 'friend' }]);
    // Seen from the other side.
    expect(bonds.tiesOf(w, ada)).toEqual([{ personId: me, tie: 'pupil' }]);
    expect(bonds.setTie(w, ada, null, 'card')).toBe(true);
    expect(bonds.setTie(w, ada, null, 'card')).toBe(false);
    expect(bonds.tieWith(w, ada)).toBeNull();
    expect(w.news.filter(({ kind }) => kind === 'tieChanged').map(({ personId, data }) => [personId, data.tie, data.how])).toEqual([
      [ada, 'mentor', 'made'], [ugo, 'friend', 'made'], [ada, 'mentor', 'ended'],
    ]);
    expect(checkInvariants(w)).toEqual([]);
    // They mark a life; what cards and gestures say passes.
    w.day += 12 * 366;
    foldPlayerNews(w);
    expect(w.news.filter(({ kind }) => kind === 'tieChanged')).toHaveLength(3);
  });

  it('a death ends them, and the player is told', () => {
    const w = withPlayer('medium', { world: smallWorld(760, 0.02) });
    const { id } = mkPerson(w);
    bonds.setTie(w, id, 'friend', 'card');
    w.persons[id]!.deathDay = w.day;
    buryDead(w, id);
    expect(w.bonds[id]).toBeUndefined();
    expect(w.news.at(-1)).toMatchObject({ kind: 'tieChanged', personId: id, data: { tie: 'friend', how: 'ended', why: 'died' } });
  });
});

describe('in a game begun before characters', () => {
  it('nobody keeps anything in mind, and life brings nothing, until the player has chosen one', () => {
    const w = withPlayer('medium');
    delete w.persons[w.playerId!]!.traits;
    w.pack.params.traits.reach = 'player';
    const { id } = mkPerson(w);
    const met = { ...w.player!.met };
    bonds.note(w, id, w.playerId!, 'hired');
    expect(w.bonds).toEqual({});
    expect(w.player!.met).toEqual(met);
    expect(life.lifeGoesOn(w)).toBe(false);
    w.persons[w.playerId!]!.traits = ['schivo', 'avido'];
    expect(life.lifeGoesOn(w)).toBe(true);
    bonds.note(w, id, w.playerId!, 'hired');
    expect(w.bonds[id]).toHaveLength(1);
  });
});

describe('what the views say', () => {
  it('a card waits among the decisions, with whom and what it is about, and the money of each option before the choice', () => {
    const w = withPlayer('medium', { world: smallWorld(760, 0.02) });
    const me = w.playerId!;
    w.persons[me]!.traits = ['schivo', 'studioso'];
    const { card, friend } = addLife(w);
    const [view] = decisionsView(w, me).life;
    expect(view).toMatchObject({ id: card, defId: 'prestitoAmico', person: { id: friend, firstName: 'Name', sex: 'f' }, company: null, daysLeft: 14 });
    const def = w.pack.lifeEvents.find(({ id }) => id === 'prestitoAmico')!;
    const open = def.options.map((_, i) => i).filter((i) => def.options[i]!.trait === undefined);
    expect(view!.options.map(({ option }) => option).sort()).toEqual(open);
    const lends = view!.options.filter(({ money }) => money?.how === 'lend');
    expect(lends.length).toBeGreaterThan(0);
    for (const { money } of lends) expect(money).toMatchObject({ amount: 8_000_00, months: expect.any(Number) });
    // Some months of what the friend lives on, and no more than a tenth of what the player had that day.
    expect(life.amountOf(w, { ...w.player!.lifeCards[card]!, cash: 900_000_00 }, { sum: 'large', asked: true })).toBe(20_000_00);
    expect(headerView(w, me)).toMatchObject({ pendingLifeIds: [card], pendingDecisions: 1 });
    // A trait opens another option to who has it.
    const [trait] = def.options.flatMap((one) => one.trait ?? []);
    if (trait !== undefined) {
      w.persons[me]!.traits = [trait];
      expect(decisionsView(w, me).life[0]!.options.find((one) => one.trait === trait)).toBeDefined();
    }
    expect(decisionsView(w, WORLD).life).toEqual([]);
  });

  it('who owes money to the player, how much and until when, in their career and on the card of who owes it, and nowhere in what they are worth', () => {
    const w = withPlayer('medium', { world: smallWorld(760, 0.02) });
    const me = w.playerId!;
    const { friend } = addLife(w);
    const { netWorth } = headerView(w, me);
    expect(careerView(w, me)!.loans).toMatchObject([{ person: { id: friend }, sum: 1_000_00 }]);
    expect(personView(w, me, friend)!.owes).toMatchObject([{ sum: 1_000_00 }]);
    expect(personView(w, WORLD, friend)!.owes).toBeUndefined();
    w.player!.lifeLoans = {};
    expect(headerView(w, me).netWorth).toEqual(netWorth);
    expect(careerView(w, me)!.busy).toMatchObject([{ points: 5, defId: null, person: { id: friend } }]);
  });

  it('what somebody thinks of the player, with its reasons; nothing of who does not know them, and to nobody else', () => {
    const w = withPlayer('medium');
    const me = w.playerId!;
    const { id } = mkPerson(w);
    expect(personView(w, me, id)!.opinion).toBeNull();
    bonds.note(w, id, me, 'hired', 0);
    vi.mocked(bonds.seenOpinion).mockReturnValue({ value: 24, reasons: [{ kind: 'hired', value: 20, day: w.day, companyId: null, cardId: null }, { kind: 'character', value: 4, day: null, companyId: null, cardId: null }] });
    expect(personView(w, me, id)!.opinion).toEqual({
      value: 24, tie: null,
      reasons: [{ kind: 'hired', value: 20, dateIso: expect.any(String), companyName: null, cardId: null }, { kind: 'character', value: 4, dateIso: null, companyName: null, cardId: null }],
    });
    expect(personView(w, WORLD, id)!.opinion).toBeNull();
    vi.resetAllMocks();
    expect(personView(w, me, me)!.opinion).toBeNull();
  });

  it('the question about people reaches whoever answers it, and strange questions are answered with nothing', () => {
    const sent: unknown[] = [];
    const handler = createSimHandler((message) => void sent.push(message));
    handler.handle({ t: 'load', world: withPlayer('medium') });
    handler.handle({ t: 'query', rid: 1, q: 'people', args: ['friends', 'opinion', 0, 20] });
    expect(sent.at(-1)).toMatchObject({ ok: true, value: { total: 0, rows: [], counts: { friends: 0 } } });
  });

  it('news of the life of the player are for nobody else, nor on the page of a company', () => {
    const w = withPlayer('medium', { world: smallWorld(760, 0.02) });
    const { friend } = addLife(w);
    w.persons[friend]!.deathDay = w.day;
    buryDead(w, friend);
    expect(newsView(w, w.playerId!, 0, 50, false, ['loanEnded', 'lifeClosed']).total).toBe(2);
    expect(newsView(w, WORLD, 0, 50, false, ['loanEnded', 'lifeClosed']).total).toBe(0);
  });
});

describe('the pack', () => {
  const load = (change: (raw: any) => void) => () => { // eslint-disable-line @typescript-eslint/no-explicit-any -- spoiled on purpose
    const raw = structuredClone(rawFittizioIt);
    change(raw);
    return loadDataPack(raw);
  };

  it('has two hundred cards, those of a family, of a group, of what one leaves, of the great families and of public life among them, with words for each, and the numbers of relations and of life', () => {
    const { lifeEvents, params } = loadDataPack(rawFittizioIt);
    expect(lifeEvents).toHaveLength(200);
    expect(Object.keys(loadLifeCardTexts(rawFittizioItLifeEventTexts, lifeEvents))).toHaveLength(200);
    expect(params.bonds.ties).toMatchObject({ friendFrom: 60, rivalAt: -50 });
    expect(params.lifeEvents).toMatchObject({ restDays: 45, firstDays: 90, againYears: 8 });
  });

  it.each<[string, (raw: any) => void, string]>([ // eslint-disable-line @typescript-eslint/no-explicit-any -- as above
    ['other words for a card there is not', (raw) => (raw.lifeEvents.at(-1).sameAs = 'niente'), 'lifeEvents.dueMinutiAlTelefono.sameAs'],
    ['other words for a card, that do something else', (raw) => raw.lifeEvents.at(-1).options[0].good.push({ k: 'credit', delta: 0.1 }), 'lifeEvents.dueMinutiAlTelefono.sameAs'],
    ['an option of a trait there is not', (raw) => (raw.lifeEvents.find((d: any) => d.id === 'prestitoAmico').options.at(-1).trait = 'niente'), 'lifeEvents.prestitoAmico'], // eslint-disable-line @typescript-eslint/no-explicit-any -- as above
    ['two cards of one id', (raw) => (raw.lifeEvents[1].id = raw.lifeEvents[0].id), 'lifeEvents'],
    ['a kind of note without weight', (raw) => delete raw.params.bonds.weights.hired, 'params.bonds.weights'],
    ['sums that shrink', (raw) => (raw.params.lifeEvents.sums.large.part = 0.0001), 'params.lifeEvents.sums'],
    ['friends that are friends of others', (raw) => (raw.params.bonds.ties.friendFrom = 90), 'params.bonds.ties'],
  ])('is refused with %s', (_, change, where) => {
    expect(load(change)).toThrow(where);
  });
});

it('a world with all of it open is saved and opened the same', () => {
  const w = withPlayer('medium', { world: smallWorld(760, 0.02) });
  addLife(w);
  expect(checkInvariants(w)).toEqual([]);
  expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
});
