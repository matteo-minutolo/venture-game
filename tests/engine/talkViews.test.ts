/** What the pages read of what is said (views/talk.ts): of who is played, while it waits and once it is answered, and of what weighs on their companies (plan of layer 5, Task 11). */
import { describe, expect, it } from 'vitest';
import { addMonths, isoFromDay, nextQuarterStart, ymd } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { facedBy, isOurs, signFace, stepFaces } from '../../src/engine/faces';
import { mayTrade } from '../../src/engine/inside';
import { balance, transfer } from '../../src/engine/ledger';
import { personName } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { stepTalkMonth } from '../../src/engine/talk';
import { appointCeo, hireExec, vacate } from '../../src/engine/team';
import { OTHER_FACTS, WORLD } from '../../src/engine/types';
import type { Company, Id, LifeCard, NewsKind, PublicFactKind, World } from '../../src/engine/types';
import { addNews } from '../../src/engine/news';
import { companyView, newsView } from '../../src/engine/views';
import { lifeCardViews } from '../../src/engine/views/life';
import { companyFacesView, publicLifeView } from '../../src/engine/views/publicLife';
import { stepWorldPublicMonth } from '../../src/engine/worldPublic';
import { alertsOf, workAfterCommand, workToday } from '../../src/worker/alerts';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker } from '../../src/worker/protocol';
import { mkEarning, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
/** Known by nearly everybody, on the first of a December: whatever happens is talked about. */
function open(seed = 799): { w: World; me: Id } {
  const w = withPlayer('large', { world: smallWorld(seed, 0.05) }), me = w.playerId!, { publicLife } = w.pack.params;
  w.day = addMonths(w.day - ymd(w.day).d + 1, 12 - (ymd(w.day).m - 1));
  publicLife.reach = 'world';
  for (const one of Object.values(w.persons)) one.repPublic = 0;
  // The days have not been lived: what weighed on others would be of too long ago.
  for (const one of Object.values(w.companies)) delete one.effects;
  for (const kind in publicLife.talk.facts) publicLife.talk.facts[kind as PublicFactKind] = 1;
  for (const kind of OTHER_FACTS) publicLife.others.facts[kind] = 1;
  publicLife.others.every = { said: 1, prize: 1 };
  publicLife.talk.beyond = 0;
  Object.assign(w.player!.publicLife, { presence: 'bold', followers: 1_000_000 });
  w.persons[me]!.repPublic = 1;
  w.player!.lifeSince = w.day - 400;
  return { w, me };
}
function led(w: World, ceoId: Id, sectorId = 'moda', listed = false): Company {
  const c = mkEarning(w, 5 * M, { sectorId, ceoId, stage: 'mature', listed, ceoSinceDay: w.day - 3000 });
  transfer(w, WORLD, c.id, 20 * M, 'seed');
  issueShares(w, c.id, ceoId, 1_000);
  for (const role of w.roles?.[ceoId] ?? []) if (role.companyId === c.id) role.sinceDay = w.day - 3000;
  return c;
}
/** Somebody is sent away, and it comes to be talked about. */
function talked(w: World, c: Company): { id: Id; card: LifeCard } {
  const { id } = mkPerson(w);
  hireExec(w, c, 'finance', id, false);
  vacate(w, c, 'finance', 'dismissed');
  for (let i = 0; i < 14 && Object.keys(w.player!.lifeCards).length === 0; i++) { w.day = addMonths(w.day, 1); stepTalkMonth(w); }
  return { id, card: Object.values(w.player!.lifeCards)[0]! };
}
const answer = (w: World, card: LifeCard, how: string, base?: number) => {
  const option = w.pack.lifeEvents.find(({ id }) => id === card.defId)!.options.findIndex((one) => one.answer === how);
  if (base !== undefined) for (const both of Object.values(w.pack.params.publicLife.talk.answers)) both.fill(base);
  expect(applyCommand(w, { c: 'answerLife', cardId: card.id, option })).toEqual({ ok: true });
};
const talk = (w: World, me: Id) => publicLifeView(w, me)!.talk;
const said = (w: World, me: Id, c: Company) => companyFacesView(w, me, c.id)!.said;

describe('what is said of who is played', () => {
  it('nothing, while nothing is said', () => {
    const { w, me } = open(), c = led(w, me);
    expect(talk(w, me)).toBeNull();
    expect(said(w, me, c)).toEqual([]);
  });

  it('while it waits: what it is and where to see it, what silence takes, and each answer against that', () => {
    const { w, me } = open(), c = led(w, me), pays = led(w, mkPerson(w).id, 'alimentare');
    signFace(w, pays.id, me, 100_00);
    const { id, card } = talked(w, c), now = talk(w, me)!, [one] = lifeCardViews(w, me);
    expect(now).toMatchObject({ what: { kind: 'dismissal', companyName: c.name, about: { kind: 'person', id } }, cardId: card.id, answered: null, companies: [], sinceIso: isoFromDay(card.openedDay) });
    expect(now.what.isBeyond).toBeUndefined();
    expect(one!.fact!.cost).toMatchObject({ months: 6, mayLeave: 1 });
    expect(one!.fact!.cost.companies.map((of) => of.id).sort()).toEqual([c.id, pays.id].sort());
    expect(Object.fromEntries(one!.options.map((o) => [o.answer!.how, [o.answer!.good, o.answer!.bad]]))).toEqual({ silent: [1, null], sorry: [0.5, 1], explains: [0.3, 1.2], denies: [0, 2] });
    // What it says of silence is what silence takes.
    const { followers } = w.player!.publicLife, { cost } = one!.fact!;
    expect(cost.followers).toBeGreaterThan(0);
    answer(w, card, 'silent');
    expect(followers - w.player!.publicLife.followers).toBe(cost.followers);
    expect(talk(w, me)!.answered).toMatchObject({ how: 'silent', went: 'good', lost: cost.followers });
  });

  it('once answered: what each company loses, by what is left behind in it, and until when; then nothing more', () => {
    const { w, me } = open(), c = led(w, me), { card } = talked(w, c);
    // Something else that weighs on the company, longer: it is not of this.
    c.effects = [{ from: w.day, until: addMonths(w.day, 9), growthM: -0.02 }];
    answer(w, card, 'sorry', 0);
    const now = talk(w, me)!, left = c.effects!.at(-1)!;
    expect(now).toMatchObject({ cardId: null, answered: { how: 'sorry', went: 'bad', dateIso: isoFromDay(w.day) } });
    expect(now.companies).toEqual([{ id: c.id, name: c.name, lostM: -left.growthM!, untilIso: isoFromDay(left.until) }]);
    expect(now.what.about).toEqual({ kind: 'person', id: card.fact!.aboutId });
    w.day = left.until - 1;
    expect(talk(w, me)?.companies).toHaveLength(1);
    w.day = left.until;
    expect(talk(w, me)).toBeNull();
  });

  it('denied, and believed: it is told for some weeks, and costs nothing', () => {
    const { w, me } = open(), c = led(w, me), { card } = talked(w, c);
    answer(w, card, 'denies', 1);
    expect(talk(w, me)).toMatchObject({ companies: [], answered: { how: 'denies', went: 'good', lost: 0 } });
    w.day += 61;
    expect(talk(w, me)).toBeNull();
  });

  it('on the page of the company: that it waits, then what it loses, and until when its shares may not be traded', () => {
    const { w, me } = open(), c = led(w, me), { card } = talked(w, c), from = isoFromDay(nextQuarterStart(w.day));
    expect(said(w, me, c)).toEqual([{ who: null, sinceIso: isoFromDay(card.openedDay), loss: null, isThere: true, tradesIso: null, waits: true }]);
    answer(w, card, 'silent');
    expect(said(w, me, c)[0]).toMatchObject({ who: null, loss: { untilIso: talk(w, me)!.companies[0]!.untilIso }, tradesIso: from });
    expect(said(w, me, c)[0]!.waits).toBeUndefined();
    expect(companyView(w, me, c.id).tradingBlock).toMatchObject({ why: 'talk' });
    expect(companyView(w, me, c.id).tradingBlock!.said).toBeUndefined();
    w.day = nextQuarterStart(w.day);
    expect(said(w, me, c)[0]!.tradesIso).toBeNull();
  });

  it('its shares may not be traded while it waits, for they may lose; and may at once, where it has gone well and the company loses nothing: nothing more is said of it there', () => {
    const { w, me } = open(), c = led(w, me), { card } = talked(w, c);
    expect(companyView(w, me, c.id).tradingBlock).toMatchObject({ why: 'talk', said: 'waits' });
    expect(mayTrade(w, me, c).ok).toBe(false);
    answer(w, card, 'denies', 1);
    expect(talk(w, me)!.companies).toEqual([]);
    expect(said(w, me, c)).toEqual([]);
    expect(companyView(w, me, c.id).tradingBlock?.why).not.toBe('talk');
    const bad = open(), own = led(bad.w, bad.me), waits = talked(bad.w, own);
    answer(bad.w, waits.card, 'denies', 0);
    expect(companyView(bad.w, bad.me, own.id).tradingBlock).toMatchObject({ why: 'talk' });
  });

  it('answered on the day it is said, it is one entry of the news, that says what and how it went; on another day the card and the answer are one', () => {
    for (const days of [0, 3]) {
      const { w, me } = open(), c = led(w, me), { card } = talked(w, c), day = w.day;
      w.day += days;
      answer(w, card, 'explains', 1);
      const rows = (kinds: NewsKind[] = []) => newsView(w, me, 0, 200, false, kinds).rows.filter(({ kind }) => ['publicTalk', 'publicAnswer', 'lifeSettled'].includes(kind)), of = { fact: card.fact!.kind, name: card.fact!.name };
      expect(rows().map(({ kind }) => kind)).toEqual(days === 0 ? ['publicAnswer'] : ['publicAnswer', 'publicTalk']);
      expect(rows(['publicTalk', 'publicAnswer', 'publicPrize'])).toEqual(rows());
      if (days === 0) expect(rows()[0]!.talk).toMatchObject(of);
      else expect(rows()[0]!.talk).toBeUndefined();
      // Whoever asks for what they have chosen in their life finds it there, whole; and the count is that of the rows.
      expect(rows(['lifeSettled'])).toHaveLength(1);
      expect(newsView(w, me, 0, 500, false).total).toBe(newsView(w, me, 0, 500, false).rows.length);
      expect(w.news.filter((n) => n.day >= day && ['publicTalk', 'publicAnswer', 'lifeSettled'].includes(n.kind))).toHaveLength(3);
    }
  });

  it('a company that ends their contract for a bad answer is told with it, and only that it is over if it has a real name', () => {
    for (const isReal of [false, true]) {
      const { w, me } = open(), c = led(w, me), other = led(w, mkPerson(w).id, 'alimentare');
      if (isReal) w.identities = { packId: 'x', title: 'x', companies: { [other.id]: { city: null, logo: null } }, personIds: [], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
      signFace(w, other.id, me, 90_000_00);
      const { card } = talked(w, c);
      answer(w, card, 'denies', 0);
      expect(facedBy(w, me)).toEqual([]);
      expect(talk(w, me)!.answered!.ended).toEqual([{ id: other.id, name: other.name, ...(isReal && { isReal: true }) }]);
    }
  });

  it('what a choice has done to who follows them, and how much they are believed, is told with what came of it', () => {
    const { w, me } = open(), c = led(w, me), { card } = talked(w, c);
    answer(w, card, 'silent');
    const changed = newsView(w, me, 0, 20, true, ['lifeSettled']).rows[0]!.changed!;
    expect(changed.map(({ what }) => what)).toEqual(expect.arrayContaining(['followers', 'belief']));
    expect(changed.find(({ what }) => what === 'followers')).toMatchObject({ by: -talk(w, me)!.answered!.lost });
  });
});

/** Somebody known, in the advertising of a company of the player's; on the day before one on which something may be told, and it has gone badly in the company they lead. */
function criticised(change: (w: World, mine: Company, me: Id) => void = () => {}) {
  const { w, me } = open(), { id: who } = mkPerson(w), theirs = led(w, who, 'moda', true), mine = led(w, me, 'alimentare');
  w.persons[who]!.repPublic = 1;
  signFace(w, mine.id, who, 100_00);
  addNews(w, { kind: 'setbackSettled', companyId: theirs.id, personId: null, data: { def: 'scioperoInVista', option: 0, result: 'bad', by: 'ceo' } }, false);
  change(w, mine, me);
  return { w, me, who, theirs, mine };
}

describe('the notice that a contract is over because the money is', () => {
  const unpaid = (w: World) => alertsOf(w).notices.filter(({ kind }) => kind === 'faceUnpaid');
  it('of who is in the advertising of a company of theirs, and of theirs in that of another; of the others only the news say it; and time never stops for it', () => {
    const { w, me, who, mine } = criticised(), payer = led(w, mkPerson(w).id, 'moda', true), stranger = led(w, mkPerson(w).id, 'media', true), other = mkPerson(w).id;
    signFace(w, payer.id, me, 100_00);
    signFace(w, stranger.id, other, 100_00);
    for (const c of [mine, payer, stranger]) transfer(w, c.id, WORLD, balance(w, c.id) + 1, 'costs');
    const before = alertsOf(w).stops;
    expect(unpaid(w)).toEqual([]);
    stepFaces(w);
    const name = (id: Id) => personName(w, id);
    const [notice] = unpaid(w) as { faces: unknown[] }[];
    expect(notice!.faces).toHaveLength(2);
    expect(notice!.faces).toEqual(expect.arrayContaining([
      { companyId: mine.id, companyName: mine.name, personId: who, personName: name(who), isMe: false }, { companyId: payer.id, companyName: payer.name, personId: me, personName: name(me), isMe: true },
    ]));
    expect(alertsOf(w).stops).toBe(before);
    w.day += 1;
    expect(unpaid(w)).toEqual([]);
  });

  it('one that has only come to its end, or that they have ended, is none of this', () => {
    const { w, who, mine } = criticised();
    expect(applyCommand(w, { c: 'leaveFace', companyId: mine.id, personId: who })).toEqual({ ok: true });
    expect(unpaid(w)).toEqual([]);
  });
});

describe('the notice that a company has let them go for an answer that has gone badly', () => {
  /** Paid far more than it could gain by it, by a company that is not theirs; and an answer that goes badly for sure. */
  const letGo = (change: (w: World, c: Company) => void = () => {}, how = 'sorry', base = 0) => {
    const { w, me } = open(), c = led(w, me), payer = led(w, mkPerson(w).id, 'alimentare');
    signFace(w, payer.id, me, 900_000_00);
    change(w, payer);
    const { card } = talked(w, c), before = workToday(w);
    answer(w, card, how, base);
    return { w, payer, notices: workAfterCommand(w, before).filter(({ kind }) => kind === 'faceDropped') };
  };

  it('which one, and that it is for the answer; at once, and never as a reason to stop', () => {
    const { w, payer, notices } = letGo();
    expect(facedBy(w, w.playerId!)).toEqual([]);
    expect(notices).toEqual([{ kind: 'faceDropped', faces: [{ companyId: payer.id, companyName: payer.name, isForAnswer: true }] }]);
    expect(alertsOf(w).stops).toBe(false);
    w.day += 1;
    expect(alertsOf(w).notices.filter(({ kind }) => kind === 'faceDropped')).toEqual([]);
  });

  it('of a company with a real name only that it is over: no reason is made up', () => {
    const { payer, notices } = letGo((w, { id }) => { w.identities = { packId: 'x', title: 'x', companies: { [id]: { city: null, logo: null } }, personIds: [], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } }; });
    expect(notices).toEqual([{ kind: 'faceDropped', faces: [{ companyId: payer.id, companyName: payer.name, isForAnswer: false }] }]);
  });

  it('nothing where the answer has gone well, or they have ended it themself', () => {
    expect(letGo(undefined, 'sorry', 1).notices).toEqual([]);
    const { w } = open(), payer = led(w, mkPerson(w).id, 'alimentare');
    signFace(w, payer.id, w.playerId!, 100_00);
    expect(applyCommand(w, { c: 'leaveFace', companyId: payer.id, personId: w.playerId! })).toEqual({ ok: true });
    expect(alertsOf(w).notices.filter(({ kind }) => kind === 'faceDropped')).toEqual([]);
  });
});

describe('the notice of it', () => {
  const ofFaces = (w: World) => alertsOf(w).notices.filter(({ kind }) => kind === 'faceSaid');
  it('one, on the day: who, which company and until when; and time never stops for it', () => {
    const { w, me, who, mine } = criticised();
    expect(ofFaces(w)).toEqual([]);
    const before = alertsOf(w).stops;
    stepWorldPublicMonth(w);
    const { stops } = alertsOf(w), untilIso = isoFromDay(mine.effects![0]!.until);
    expect(ofFaces(w)).toEqual([{ kind: 'faceSaid', faces: [{ companyId: mine.id, companyName: mine.name, personId: who, personName: personName(w, who), untilIso }] }]);
    expect(stops).toBe(before);
    // Of the same day what a command brings is told, and this has been.
    const today = workToday(w);
    expect(applyCommand(w, { c: 'leaveFace', companyId: mine.id, personId: who })).toEqual({ ok: true });
    expect(workAfterCommand(w, today).filter(({ kind }) => kind === 'faceSaid')).toEqual([]);
    w.day += 1;
    expect(ofFaces(w)).toEqual([]);
    expect(said(w, me, mine)).toHaveLength(1);
  });

  it('not again when the game is opened', () => {
    const { w } = criticised(), sent: FromWorker[] = [], handler = createSimHandler((m) => sent.push(m));
    stepWorldPublicMonth(w);
    handler.handle({ t: 'load', world: serialize(w) });
    handler.handle({ t: 'speed', speed: 0 });
    expect(sent.some(({ t }) => t === 'tick')).toBe(true);
    expect(sent.flatMap((m) => (m.t === 'tick' ? m.notices ?? [] : []))).toEqual([]);
  });

  it('nothing of a company that is in their hands and that somebody else leads: they may not end the contract there', () => {
    const { w, me, mine } = criticised((world, c) => { appointCeo(world, c, mkPerson(world).id, 'founded'); });
    expect(isOurs(w, mine)).toBe(true);
    stepWorldPublicMonth(w);
    expect(w.news.some(({ kind, data }) => kind === 'publicTalk' && data.face === 1)).toBe(true);
    expect(companyFacesView(w, me, mine.id)).toBeNull();
    expect(ofFaces(w)).toEqual([]);
  });
});

describe('what an effect is of', () => {
  it('of whom it is said, and nothing on the others; two of the same person are told together, and nobody else’s', () => {
    const { w, me } = open(), c = led(w, me), { card } = talked(w, c), like = addMonths(w.day - ymd(w.day).d + 1, 1);
    // As long, of the same month and as small as one that comes of what is said: only what it is of tells them apart.
    c.effects = [{ from: like, until: addMonths(like, 6), growthM: -0.004 }];
    answer(w, card, 'silent');
    expect(c.effects!.map(({ saidOf }) => saidOf)).toEqual([undefined, me]);
    expect(talk(w, me)!.companies).toMatchObject([{ lostM: -c.effects![1]!.growthM! }]);
    c.effects!.push({ from: like, until: addMonths(like, 8), growthM: -0.002, saidOf: me }, { from: like, until: addMonths(like, 9), growthM: -0.01, saidOf: me + 1 });
    const [one] = talk(w, me)!.companies;
    expect(one!.lostM).toBeCloseTo(0.002 - c.effects![1]!.growthM!, 12);
    expect(one!.untilIso).toBe(isoFromDay(addMonths(like, 8)));
    expect(problemsInSave(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    Object.assign(c.effects![1]!, { saidOf: 'lei' });
    expect(problemsInSave(w).join()).toContain('saidOf');
  });
});

describe('what is said of who is in the advertising of a company of the player’s', () => {
  it('who, why, what it takes, and that the contract is there or not; the block on its shares is not of the player', () => {
    const { w, me, who, theirs, mine } = criticised();
    stepWorldPublicMonth(w);
    const [of] = said(w, me, mine), effect = mine.effects![0]!;
    expect(of).toMatchObject({ who: { id: who }, isThere: true, loss: { lostM: -effect.growthM!, untilIso: isoFromDay(effect.until) }, tradesIso: isoFromDay(nextQuarterStart(w.day)), told: { fact: 'badChoice', company: theirs.name } });
    // It is of somebody else: nothing is said of the player.
    expect(talk(w, me)).toBeNull();
    expect(companyView(w, me, mine.id).tradingBlock).toMatchObject({ why: 'talk', said: 'face' });
    expect(applyCommand(w, { c: 'leaveFace', companyId: mine.id, personId: who })).toEqual({ ok: true });
    // Customers are lost all the same.
    expect(said(w, me, mine)).toMatchObject([{ isThere: false, loss: { lostM: -effect.growthM! } }]);
    w.day = effect.until;
    expect(said(w, me, mine)).toEqual([]);
  });
});
