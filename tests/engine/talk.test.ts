/** What is said of who is played: only what has happened, once, and to who shows themself; what it takes, what an answer changes, and what it does to the companies they lead or lend their face to (plan of layer 5, Task 8). */
import { describe, expect, it } from 'vitest';
import { addMonths } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { facedBy, signFace } from '../../src/engine/faces';
import { stepCompanyMonth } from '../../src/engine/financials';
import { makeTie } from '../../src/engine/houseTies';
import { mayTrade } from '../../src/engine/inside';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { lifeRisk } from '../../src/engine/lifeEvents';
import { endCompany } from '../../src/engine/lifecycle';
import { addNews } from '../../src/engine/news';
import { separationTerms } from '../../src/engine/marriage';
import { applyCommand } from '../../src/engine/player';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { answerChance, factsOf, stepTalkMonth, takeHarm, weightOfFact } from '../../src/engine/talk';
import type { SaidFact } from '../../src/engine/talk';
import { hireExec, vacate } from '../../src/engine/team';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, PublicFactKind, World } from '../../src/engine/types';
import { newsView } from '../../src/engine/views';
import { lifeCardViews } from '../../src/engine/views/life';
import { addFamily, addHouses, mkEarning, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
const sound = (w: World) => { expect(checkInvariants(w)).toEqual([]); expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w)); };
/** Known by nearly everybody, and never out of sight: whatever happens is talked about. */
function open(seed = 799): { w: World; me: Id } {
  const w = withPlayer('large', { world: smallWorld(seed, 0.05) }), me = w.playerId!, { publicLife } = w.pack.params;
  w.day += 1;
  publicLife.reach = 'world';
  for (const kind in publicLife.talk.facts) publicLife.talk.facts[kind as PublicFactKind] = 1;
  Object.assign(w.player!.publicLife, { presence: 'bold', followers: 3_000_000 });
  w.persons[me]!.repPublic = 1;
  w.player!.lifeSince = w.day - 400;
  return { w, me };
}
function led(w: World, sectorId = 'moda', yearly = 80 * M, change: Partial<Company> = {}): Company {
  const c = mkEarning(w, Math.round(yearly / 12), { sectorId, ceoId: w.playerId!, stage: 'mature', ...change });
  transfer(w, WORLD, c.id, Math.round(yearly / 5), 'seed');
  issueShares(w, c.id, c.ceoId, 1_000);
  return c;
}
const kinds = (w: World) => factsOf(w).map(({ kind }) => kind);
const card = (w: World) => Object.values(w.player!.lifeCards)[0];
const facts = (w: World) => w.pack.params.publicLife.talk.facts;
/** Somebody has been sent away from a company of the player's. */
function dismiss(w: World, c = led(w)): Id {
  const { id } = mkPerson(w);
  hireExec(w, c, 'finance', id, false);
  vacate(w, c, 'finance', 'dismissed');
  return id;
}

describe('what may be talked about', () => {
  it('is what the log says, of the year that has gone: who was sent away, and by whom; nothing of who left by themself, or was sent away by others', () => {
    const { w } = open(), c = led(w), theirs = led(w, 'media', 80 * M, { ceoId: mkPerson(w).id });
    expect(factsOf(w)).toEqual([]);
    const { id: other } = mkPerson(w);
    hireExec(w, c, 'product', other, false);
    vacate(w, c, 'product', 'resigned');
    // A company of which they have a part, but which somebody else leads.
    issueShares(w, theirs.id, w.playerId!, 100);
    dismiss(w, theirs);
    expect(w.news.at(-1)).toMatchObject({ kind: 'execLeft', companyId: theirs.id, concernsPlayer: true });
    expect(factsOf(w)).toEqual([]);
    const id = dismiss(w, c), { firstName, lastName } = w.persons[id]!;
    expect(factsOf(w)).toEqual([{ kind: 'dismissal', day: w.day, aboutId: id, name: `${firstName} ${lastName}`, company: c.name }]);
    w.day += 366;
    expect(factsOf(w)).toEqual([]);
  });

  it('a company they led that went broke, and more if others lost what they had put in it, whoever led it', () => {
    const { w } = open(), c = led(w), gone = led(w, 'media');
    endCompany(w, c.id, 'liquidated');
    expect(kinds(w)).toEqual([]);
    endCompany(w, gone.id, 'bankrupt');
    expect(factsOf(w)).toEqual([{ kind: 'bankruptcy', day: w.day, aboutId: gone.id, name: gone.name }]);
    expect(applyCommand(w, { c: 'foundCompany', sectorId: 'moda', name: 'Verde Oro', capital: 100_000_00, lead: null, poolPermille: 0, logo: null }).ok).toBe(true);
    const mine = Object.values(w.companies).find(({ name }) => name === 'Verde Oro')!, partner = mkPerson(w).id;
    issueShares(w, mine.id, partner, 100);
    w.player!.founded![mine.id]!.payers = { [partner]: { shares: 100, paid: 50_000_00 } };
    endCompany(w, mine.id, 'bankrupt');
    expect(factsOf(w).map(({ kind, name }) => [kind, name])).toEqual([['ruinedPartners', 'Verde Oro'], ['bankruptcy', gone.name]]);
  });

  it('a pay beyond the usual in a company that loses money, a feud of the family, a marriage that has ended, a relative put too high', () => {
    const { w } = open(5), c = led(w);
    c.ceoPayM = 90_000_00;
    expect(kinds(w)).toEqual([]);
    c.history.forEach((month) => (month.profit = -1));
    expect(factsOf(w)).toMatchObject([{ kind: 'highPay', aboutId: c.id, name: c.name }]);
    c.ceoPayM = 100;
    expect(kinds(w)).toEqual([]);
    const { son, spouse } = addFamily(w), { foe } = addHouses(w);
    makeTie(w, w.dynasty!.familyId, foe, 'feud', 'slight');
    expect(kinds(w)).toEqual(['feud']);
    setExtra(w.persons[son]!, 'placed', { companyId: c.id, until: w.day + 900 });
    addNews(w, { kind: 'execHired', companyId: c.id, personId: son, data: { name: 'Leo', area: 'finance' } }, true);
    expect(factsOf(w)[0]).toMatchObject({ kind: 'tooHigh', aboutId: son, company: c.name });
    const terms = separationTerms(w)!;
    expect(applyCommand(w, { c: 'separate', settlement: terms.settlement, shares: terms.shares.map(({ companyId }) => companyId) })).toEqual({ ok: true });
    expect(factsOf(w).find(({ kind }) => kind === 'separation')).toMatchObject({ aboutId: spouse });
  });

  it('never of who has a real name, nor of their company, nor what the one played before had done', () => {
    const { w } = open(), c = led(w), id = dismiss(w, c), names = { packId: 'x', title: 'x', companies: {}, personIds: [], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
    w.identities = { ...names, personIds: [id] };
    expect(kinds(w)).toEqual([]);
    w.identities = { ...names, companies: { [c.id]: { name: 'x' } } } as unknown as World['identities'];
    expect(kinds(w)).toEqual([]);
    w.identities = undefined;
    expect(kinds(w)).toEqual(['dismissal']);
    w.dynasty!.heads.at(-1)!.from = w.day + 1;
    expect(kinds(w)).toEqual([]);
  });
});

describe('when it is', () => {
  const until = (w: World, n = 14) => { for (let i = 0; i < n && card(w) === undefined; i++) { w.day += 30; stepTalkMonth(w); } return card(w); };

  it('of who is known and shows themself, once for each thing, and so many a year; it is said what it is about, and it may be answered', () => {
    const { w, me } = open(), c = led(w), id = dismiss(w, c), found = until(w)!;
    expect(found).toMatchObject({ companyId: null, personId: null, fact: { kind: 'dismissal', aboutId: id, company: c.name } });
    expect(w.news.filter(({ kind }) => kind === 'publicTalk')).toHaveLength(1);
    expect(newsView(w, me, 0, 50, false).rows.find(({ kind }) => kind === 'publicTalk')!.data).toMatchObject({ fact: 'dismissal' });
    expect(lifeCardViews(w, me)[0]).toMatchObject({ theme: 'public', fact: { kind: 'dismissal', name: found.fact!.name, companyName: c.name } });
    expect(lifeCardViews(w, me)[0]!.options).toHaveLength(4);
    expect(w.player!.publicLife.told).toEqual({ [`dismissal:${id}`]: w.day });
    sound(w);
    expect(applyCommand(w, { c: 'answerLife', cardId: found.id, option: 1 })).toEqual({ ok: true });
    expect(w.news.filter(({ kind }) => kind === 'publicAnswer')).toHaveLength(1);
    // The same is not said twice, and another not before a year.
    const from = w.day;
    expect(until(w, 8)).toBeUndefined();
    const other = dismiss(w, c);
    expect(until(w, 6)).toMatchObject({ fact: { aboutId: other } });
    expect(w.day - from).toBeGreaterThanOrEqual(360);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('what is so year after year is said once; and nothing while two things of their public life have been asked in the year, or somebody of theirs is mourned', () => {
    const { w } = open(), c = led(w);
    c.ceoPayM = 90_000_00;
    c.history.forEach((month) => (month.profit = -1));
    const other = structuredClone(w), sad = structuredClone(w);
    expect(until(w)).toMatchObject({ fact: { kind: 'highPay', aboutId: c.id } });
    applyCommand(w, { c: 'answerLife', cardId: card(w)!.id, option: 0 });
    expect(until(w, 40)).toBeUndefined();
    Object.assign(other.player!.lifeLast, { unVoltoPerUnAnno: other.day, laFotografiaGiusta: other.day });
    expect(until(other, 11)).toBeUndefined();
    expect(until(other, 3)).toBeDefined();
    sad.day += 60;
    addNews(sad, { kind: 'relativeDied', companyId: null, personId: null, data: { name: 'x' } }, true);
    stepTalkMonth(sad);
    expect(card(sad)).toBeUndefined();
  });

  it('is saved with what it is about, and a save that says something else is refused', () => {
    const { w } = open();
    dismiss(w);
    until(w);
    const refused = (change: (fact: Record<string, unknown>) => void) => {
      const copy = structuredClone(w);
      change(card(copy) as unknown as Record<string, unknown>);
      return problemsInSave(copy).some((problem) => problem.includes('lifeCards'));
    };
    const about = (change: object) => refused((one) => Object.assign(one.fact as object, change));
    expect(refused(() => {})).toBe(false);
    expect([about({ kind: 'feud' }), about({ kind: 'murder' }), about({ name: '' }), about({ day: w.day + 1 }), about({ aboutId: -1 }), about({ isBeyond: false }), refused((one) => delete one.fact)]).toEqual(Array(7).fill(true));
  });

  it('not of who stays private: but who has just turned private is still talked about for some months', () => {
    const { w } = open(), { publicLife } = w.player!;
    dismiss(w);
    publicLife.presence = 'reserved';
    expect(until(structuredClone(w))).toBeUndefined();
    publicLife.before = { presence: 'bold', until: addMonths(w.day, 6) };
    expect(until(structuredClone(w))).toBeDefined();
    w.persons[w.playerId!]!.repPublic = 0;
    expect(until(w)).toBeUndefined();
  });

  it('is more likely the more they are known, the more they show themself and the graver it is', () => {
    const { w: first } = open(800);
    facts(first).dismissal = 0.6;
    dismiss(first);
    const times = (change: (w: World) => void) => Array.from({ length: 40 }, (_, i) => {
      const w = structuredClone(first);
      w.seed = i + 1;
      change(w);
      return Number(until(w, 11) !== undefined);
    }).reduce((sum, n) => sum + n, 0);
    const often = times(() => {});
    expect(often).toBeGreaterThan(13);
    expect(times((w) => { w.persons[w.playerId!]!.repPublic = 0.4; })).toBeLessThan(often);
    expect(times((w) => { w.player!.publicLife.presence = 'normal'; })).toBeLessThan(often);
    expect(times((w) => { facts(w).dismissal = 0.2; })).toBeLessThan(often);
  }, 60_000);

  it('more may be said than what is true, now and then: and it is told', () => {
    const { w: first } = open(801);
    dismiss(first);
    const beyond = Array.from({ length: 40 }, (_, i) => { const w = structuredClone(first); w.seed = i + 1; return until(w)!.fact!.isBeyond === true; }).filter(Boolean).length;
    expect(beyond).toBeGreaterThan(3);
    expect(beyond).toBeLessThan(20);
  }, 60_000);
});

describe('what it takes', () => {
  const fact = (w: World, change: Partial<SaidFact> = {}): SaidFact => ({ kind: 'bankruptcy', day: w.day, aboutId: 5, name: 'x', ...change });

  it('followers, belief and some fame, by how grave it is and how known they are; and customers, for some months, of the companies they lead and of those they lend their face to', () => {
    const { w, me } = open(), mine = led(w), sponsor = led(w, 'alimentare', 200 * M, { ceoId: mkPerson(w).id }), other = led(w, 'media', 80 * M, { ceoId: mkPerson(w).id }), steel = led(w, 'industria');
    signFace(w, sponsor.id, me, 100);
    const { publicLife } = w.player!, [followers, credit, fame] = [publicLife.followers, publicLife.credit, w.persons[me]!.repIndustry];
    takeHarm(w, fact(w), 1);
    expect([publicLife.followers < followers, publicLife.credit < credit, w.persons[me]!.repIndustry < fame]).toEqual([true, true, true]);
    for (const c of [mine, sponsor]) expect(c.effects).toMatchObject([{ growthM: expect.any(Number) }]);
    expect(mine.effects![0]!.growthM).toBeLessThan(0);
    expect(other.effects ?? []).toEqual([]);
    expect(Math.abs(steel.effects?.[0]?.growthM ?? 0)).toBeLessThan(0.1 * Math.abs(mine.effects![0]!.growthM!));
    const light = open().w;
    facts(light).bankruptcy = 0.2;
    expect(weightOfFact(light, fact(light))).toBeCloseTo(0.2 * weightOfFact(w, fact(w)), 5);
    sound(w);
  });

  it('a price falls by what is lost, and does not come back by itself', () => {
    const { w } = open(), c = led(w), plain = structuredClone(w);
    takeHarm(w, fact(w), 1);
    const months = (world: World, n: number) => { const own = world.companies[c.id]!; for (let i = 0; i < n; i++) { world.day = addMonths(world.day, 1); stepCompanyMonth(world, own); } return own.revenueM; };
    const first = months(w, 8) / months(plain, 8), later = months(w, 24) / months(plain, 24);
    expect(first).toBeLessThan(0.99);
    // What it has lost it has lost.
    expect(later).toBeLessThan(first + 0.005);
  });

  it('who has just been talked about does not trade the shares of the companies it tells on, until the accounts say so', () => {
    const { w, me } = open(), c = led(w);
    dismiss(w, led(w, 'media'));
    for (let i = 0; i < 14 && card(w) === undefined; i++) { w.day += 30; stepTalkMonth(w); }
    expect(mayTrade(w, me, c)).toMatchObject({ why: 'talk' });
    applyCommand(w, { c: 'answerLife', cardId: card(w)!.id, option: 0 });
    expect(mayTrade(w, me, c)).toMatchObject({ why: 'talk' });
    // Of one that has nothing to do with it nothing is said.
    const far = led(w, 'media', 80 * M, { ceoId: mkPerson(w).id });
    expect(mayTrade(w, me, far)).not.toMatchObject({ why: 'talk' });
  });
});

describe('an answer', () => {
  it('denying what is true ends worse on average, and what is not better; no answer is always the best', () => {
    const { w } = open(), of = (isBeyond: boolean) => ({ kind: 'dismissal' as const, day: w.day, aboutId: 5, name: 'x', ...(isBeyond && { isBeyond: true as const }) });
    const def = w.pack.lifeEvents.find(({ needs }) => needs.includes('talkedAbout'))!;
    const cost = (how: string, isBeyond: boolean) => {
      const option = def.options.find(({ answer }) => answer === how)!, times = (effects: readonly { k: string; times?: number }[]) => effects.reduce((sum, e) => sum + (e.k === 'harm' ? e.times! : 0), 0), good = answerChance(w, of(isBeyond), option.answer!);
      return times(option.always) + good * times(option.good) + (1 - good) * times(option.bad);
    };
    expect(cost('denies', false)).toBeGreaterThan(cost('silent', false));
    expect(cost('denies', true)).toBeLessThan(cost('silent', true));
    const best = (isBeyond: boolean) => (['sorry', 'explains', 'denies', 'silent'] as const).reduce((a, b) => (cost(b, isBeyond) < cost(a, isBeyond) ? b : a));
    expect(best(false)).not.toBe(best(true));
    w.persons[w.playerId!]!.traits = [];
    // Of what is true, each has the thing for which it is the best: what happens at home is best left alone, and what is written in the accounts is best explained.
    const costOf = (kind: 'dismissal' | 'bankruptcy' | 'highPay' | 'feud', how: string) => {
      const card_ = w.pack.lifeEvents.find(({ facts }) => facts?.includes(kind) === true)!, option = card_.options.find(({ answer }) => answer === how)!, times = (effects: readonly { k: string; times?: number }[]) => effects.reduce((sum, e) => sum + (e.k === 'harm' ? e.times! : 0), 0);
      const good = how === 'silent' ? 1 : answerChance(w, {}, option.answer!);
      return times(option.always) + good * times(option.good) + (1 - good) * times(option.bad);
    };
    const bestOf = (kind: Parameters<typeof costOf>[0]) => ['silent', 'sorry', 'explains', 'denies'].reduce((a, b) => (costOf(kind, b) < costOf(kind, a) ? b : a));
    expect((['dismissal', 'highPay', 'bankruptcy', 'feud'] as const).map(bestOf)).toEqual(['sorry', 'sorry', 'explains', 'silent']);
  });

  it('goes by character, as it is told before', () => {
    const { w, me } = open(), of = {};
    w.persons[me]!.traits = [];
    const plain = answerChance(w, of, 'explains');
    w.persons[me]!.traits = ['carismatico'];
    expect(answerChance(w, of, 'explains')).toBeGreaterThan(plain);
    dismiss(w);
    for (let i = 0; i < 14 && card(w) === undefined; i++) { w.day += 30; stepTalkMonth(w); }
    const open_ = card(w)!, def = w.pack.lifeEvents.find(({ id }) => id === open_.defId)!;
    expect(def.options.map((one, i) => (one.answer === 'silent' ? lifeRisk(w, open_, i) : null)).filter(Boolean)).toEqual(['sure']);
    expect(def.options[def.prudent]!.answer).toBe('silent');
  });

  it('that goes badly may cost a contract with a company that has no more to gain from it; not one that goes well, and never one with a company of theirs', () => {
    for (const [chance, left] of [[0, 1], [1, 2]] as const) {
      const { w, me } = open(), c = led(w, 'alimentare', 900 * M, { ceoId: mkPerson(w).id }), own = led(w, 'media');
      for (const one of [c, own]) signFace(w, one.id, me, 900_000_00);
      dismiss(w);
      for (let i = 0; i < 14 && card(w) === undefined; i++) { w.day += 30; stepTalkMonth(w); }
      const { id, defId } = card(w)!, deny = w.pack.lifeEvents.find((def) => def.id === defId)!.options.findIndex(({ answer }) => answer === 'denies');
      w.pack.params.publicLife.talk.answers.denies = [chance, chance];
      w.persons[me]!.traits = [];
      expect(applyCommand(w, { c: 'answerLife', cardId: id, option: deny })).toEqual({ ok: true });
      expect(facedBy(w, me)).toHaveLength(left);
      expect(facedBy(w, me)).toContain(own);
      expect(w.news.filter(({ kind }) => kind === 'faceOver').map(({ data }) => data.how)).toEqual(left === 1 ? ['scandal'] : []);
    }
  });
});
