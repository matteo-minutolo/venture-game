/** What joins the great families and what sets them against each other: how each begins, how it ends, what comes of it and what does not, and how one meets them. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bringKin } from '../../src/engine/people';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { note } from '../../src/engine/bonds';
import { addMonths, isoFromDay, quarterStart } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { applyCommand } from '../../src/engine/commands';
import { loadDataPack } from '../../src/engine/datapack';
import { holderFavours, openMotion } from '../../src/engine/governance';
import { beginWedding, endWedding } from '../../src/engine/household';
import { membersOf } from '../../src/engine/houses';
import { endTie, housePartnersOf, introducedToPlayer, makeTie, stepTiesMonth, tieBetween, tieByCard, tiesWith, tieTerms } from '../../src/engine/houseTies';
import { checkInvariants } from '../../src/engine/invariants';
import { aiEstimateValue } from '../../src/engine/investors';
import { kinOf } from '../../src/engine/kin';
import { balance, transfer } from '../../src/engine/ledger';
import { partnersFor, separationTerms } from '../../src/engine/marriage';
import { settleOffer } from '../../src/engine/mna';
import { stepPlayerDay } from '../../src/engine/player';
import { buyersPart } from '../../src/engine/playerBooks';
import { stepRelativesMonth } from '../../src/engine/relatives';
import { hash01 } from '../../src/engine/rng';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { advanceDays, buryDead } from '../../src/engine/tick';
import { ESCROW, WORLD } from '../../src/engine/types';
import type { HouseTie, Id, Person, World } from '../../src/engine/types';
import { houseView, newsView } from '../../src/engine/views';
import { houseNewsText } from '../../src/i18n/houseNews';
import { createWorld } from '../../src/engine/worldgen';
import { addFamily, addHouses, mkCompany, mkFund, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00, OK = { ok: true };
const refused = (error: string) => ({ ok: false, error });
/** The two families that are laid, and that of who is played: with nothing between any of them. */
const scene = (seed = 794) => {
  const w = withPlayer('large', { world: smallWorld(seed, 0.05) }), me = w.playerId!;
  w.day += 1;
  const laid = addHouses(w), mine = w.dynasty!.familyId;
  w.houseTies = [];
  for (const id of Object.keys(w.houses).map(Number)) if (![mine, laid.ally, laid.foe].includes(id)) delete w.houses[id];
  return { w, me, mine, ...laid };
};
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
};
/** A company of which each of those has a part, since so many years ago. */
const shared = (w: World, parts: [Id, number][], years: number) => {
  const c = mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id, foundedDay: addMonths(w.day, -12 * 60) });
  for (const [id, shares] of parts) {
    issueShares(w, c.id, id, shares);
    w.heldSince[`${id}:${c.id}`] = addMonths(w.day, -12 * years);
  }
  return c;
};
/** Month after month, and nothing else, until it is over or so many years have passed; how many years it took. */
const yearsUntilOver = (w: World, tie: HouseTie, most = 60): number => {
  const from = w.day - 1;
  for (let month = 1; month <= 12 * most; month++) {
    w.day = addMonths(from, month);
    stepTiesMonth(w);
    if (!w.houseTies.some(({ a, b, kind }) => a === tie.a && b === tie.b && kind === tie.kind)) return month / 12;
  }
  return Infinity;
};

describe('a feud begins', () => {
  it('when a company is taken against the votes of who is of one, by who decides for the other', () => {
    for (const [by, theirs, starts] of [['company', 300, true], ['holding', 300, true], ['fund', 300, true], ['company', 20, false], ['stranger', 300, false]] as const) {
      const { w, ally, foe, heads: [loser, winner] } = scene();
      const target = mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id });
      issueShares(w, target.id, loser, theirs);
      issueShares(w, target.id, mkPerson(w).id, 1_000 - theirs);
      const buyer = by === 'fund' ? mkFund(w, { kind: 'familyHolding', familyId: foe }).id
        : by === 'holding' ? mkHolding(w, { ceoId: winner, holders: [[winner, 1_000]] }).id : mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id }).id;
      if (by === 'company') issueShares(w, buyer, winner, 1_000);
      if (by === 'stranger') issueShares(w, buyer, mkPerson(w).id, 1_000);
      transfer(w, WORLD, buyer, 1_000_000 * M, 'seed');
      const m = openMotion(w, target.id, 'acquisition', null, { acquirerId: buyer, pricePerShare: 1_000 });
      m.votes[loser] = 'no';
      m.status = 'passed';
      expect(settleOffer(w, m)).toBe(true);
      expect(tieBetween(w, ally, foe)?.why, `${by} ${theirs}`).toBe(starts ? 'takeover' : undefined);
    }
    // Whoever has said yes has nothing to say.
    const { w, ally, foe, heads: [seller, winner] } = scene();
    const [target, buyer] = [mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id }), mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id })];
    issueShares(w, target.id, seller, 1_000);
    issueShares(w, buyer.id, winner, 1_000);
    transfer(w, WORLD, buyer.id, 1_000_000 * M, 'seed');
    const m = openMotion(w, target.id, 'acquisition', null, { acquirerId: buyer.id, pricePerShare: 1_000 });
    m.votes[seller] = 'yes';
    m.status = 'passed';
    settleOffer(w, m);
    expect(tieBetween(w, ally, foe)).toBeNull();
  }, 60_000);

  it('when who decides for one is sent away by the other; not when they go by themself, nor for anybody else of theirs', () => {
    for (const [who, how, starts] of [['head', 'dismissed', true], ['head', 'resigned', false], ['child', 'dismissed', false]] as const) {
      const { w, ally, foe, heads: [head, winner], children: [[grown]] } = scene();
      const c = mkCompany(w, { stage: 'mature', ceoId: who === 'head' ? head : grown });
      issueShares(w, c.id, winner, 600);
      issueShares(w, c.id, head, 400);
      appointCeo(w, c, null, how);
      if (starts) expect(tieBetween(w, ally, foe), `${who} ${how}`).toMatchObject({ kind: 'feud', why: 'dismissal', personIds: [head, winner] });
      else expect(tieBetween(w, ally, foe), `${who} ${how}`).toBeNull();
    }
  }, 60_000);

  it('by a vote, when nobody has more than half: of whoever weighed most among those who sent them away', () => {
    const { w, ally, foe, heads: [head, winner] } = scene();
    const c = mkCompany(w, { stage: 'mature', ceoId: head });
    for (const [id, shares] of [[winner, 400], [head, 300], [mkPerson(w).id, 300]] as const) issueShares(w, c.id, id, shares);
    const m = openMotion(w, c.id, 'replaceCeo', null, { ceoId: head });
    Object.assign(m, { votes: { [winner]: 'yes', [head]: 'no' }, status: 'passed' });
    appointCeo(w, c, null, 'dismissed');
    expect(tieBetween(w, ally, foe)).toMatchObject({ kind: 'feud', why: 'dismissal' });
  }, 60_000);

  it('with a separation, in the place of the alliance the wedding had made; a death parts nobody so', () => {
    for (const how of ['parted', 'died'] as const) {
      const { w, ally, foe, children: [[one], [other]] } = scene();
      beginWedding(w, one, other);
      makeTie(w, ally, foe, 'alliance', 'wedding', [one, other]);
      const names = [w.houses[ally]!.prestige, w.houses[foe]!.prestige];
      endWedding(w, one, how);
      expect(tieBetween(w, ally, foe)).toMatchObject(how === 'parted' ? { kind: 'feud', why: 'separation' } : { kind: 'alliance', why: 'wedding' });
      expect([w.houses[ally]!.prestige < names[0]!, w.houses[foe]!.prestige < names[1]!]).toEqual([how === 'parted', how === 'parted']);
      sound(w);
    }
  }, 60_000);

  it('when an heir of one is left with little, for one of the other', () => {
    const { w, ally, foe, children: [[one, small], [other]] } = scene();
    w.pack.params.estate.reach = 'world';
    // For so long that a part of it would have been theirs.
    w.day -= 20 * 365;
    beginWedding(w, one, other);
    w.day += 20 * 365;
    transfer(w, WORLD, one, 100 * M, 'seed');
    w.wills[one] = { day: w.day, heirId: null, shares: {}, cash: [[small, 1000]], rest: [[small, 1000]] };
    w.persons[one]!.deathDay = w.day;
    buryDead(w, one);
    expect(balance(w, small)).toBeGreaterThan(0);
    expect(tieBetween(w, ally, foe)).toMatchObject({ kind: 'feud', why: 'slight', personIds: [other, small] });
    sound(w);
  }, 60_000);

  it('when who decides for one is sent away from the head of a holding, too', () => {
    const { w, ally, foe, heads: [head, winner] } = scene();
    const h = mkHolding(w, { ceoId: head, holders: [[winner, 600], [head, 400]] });
    appointCeo(w, h, winner, 'dismissed');
    expect(tieBetween(w, ally, foe)).toMatchObject({ kind: 'feud', why: 'dismissal', personIds: [head, winner] });
  }, 60_000);

  it('or by a life card of the player, and one takes away half of what is left of it, with no peace: that has one price; and nothing where there is none', () => {
    const { w, me, mine, foe, heads: [, head] } = scene();
    tieByCard(w, head, 'feud');
    expect(tieBetween(w, mine, foe)).toMatchObject({ kind: 'feud', why: 'card', personIds: [me, head] });
    const before = tieBetween(w, mine, foe)!.until - w.day, cost = tieTerms(w, me, foe).peace!.cost;
    tieByCard(w, head, null);
    expect(tieBetween(w, mine, foe)!.until - w.day).toBeCloseTo(before / 2, -1);
    // Eight years of fifteen, with the one begun.
    expect(tieTerms(w, me, foe).peace!.cost / cost).toBeCloseTo(8 / 15, 2);
    expect(newsView(w, me, 0, 1, true, ['houseTieOver']).rows).toEqual([]);
    w.houseTies = [];
    tieByCard(w, head, 'alliance');
    tieByCard(w, head, null);
    expect(tieBetween(w, mine, foe)).toMatchObject({ kind: 'alliance', why: 'card' });
    // Of nobody's great family, nothing.
    tieByCard(w, w.talent[0]!, 'feud');
    expect(w.houseTies).toHaveLength(1);
    sound(w);
  }, 60_000);

  it('again, with what has just happened, if there was one already: it is a new offence, and is not heard of peace for as long', () => {
    const { w, me, mine, foe, heads: [, head] } = scene();
    makeTie(w, mine, foe, 'feud', 'takeover', [me, head]);
    w.day += 400;
    expect(tieTerms(w, me, foe).peace!.block).toBeNull();
    makeTie(w, foe, mine, 'feud', 'separation', [head, me]);
    expect(tieBetween(w, mine, foe)).toMatchObject({ since: w.day, why: 'separation', personIds: [head, me] });
    expect(tieTerms(w, me, foe).peace!.block).toBe('feudFresh');
    const [again, first] = newsView(w, me, 0, 2, true, ['feudBegun']).rows.map(({ data }) => houseNewsText({ kind: 'feudBegun', about: null, data }));
    expect([again, first]).toEqual([expect.stringMatching(/^La lite fra .* si è riaccesa dopo una separazione\.$/), expect.stringMatching(/ sono in lite per /)]);
    expect(w.houseTies).toHaveLength(1);
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);

  it('in the place of the oldest, for who has as many as one may have: four small ones are no shelter from a fifth', () => {
    const { w, ally, foe } = scene(), [third, fourth] = w.talent.map((id) => w.persons[id]!) as [Person, Person];
    for (const { id, familyId } of [third, fourth]) w.houses[familyId] = { headId: id, since: w.day, prestige: 0.2 };
    w.pack.params.houses.ties.most = 1;
    makeTie(w, ally, foe, 'feud', 'card');
    w.day += 100;
    makeTie(w, ally, third.familyId, 'alliance', 'card');
    expect(makeTie(w, third.familyId, ally, 'feud', 'takeover')).toBe(true);
    expect(w.houseTies).toMatchObject([{ kind: 'feud', why: 'takeover', since: w.day }]);
    expect([tieBetween(w, ally, foe), tieBetween(w, ally, third.familyId)?.kind]).toEqual([null, 'feud']);
    sound(w);
    // Of two the one that began first, whichever it is.
    for (const [first, second] of [[foe, third.familyId], [third.familyId, foe]] as const) {
      w.pack.params.houses.ties.most = 2;
      w.houseTies = [];
      makeTie(w, ally, first, 'feud', 'card');
      w.day += 1;
      makeTie(w, ally, second, 'feud', 'card');
      w.pack.params.houses.ties.most = 1;
      makeTie(w, ally, fourth.familyId, 'feud', 'takeover');
      expect([tieBetween(w, ally, first), tieBetween(w, ally, second)?.kind]).toEqual([null, 'feud']);
    }
  }, 60_000);

  it('those with the family of who is played are counted by theirs alone, which has room for more: nobody refuses it, nor lets go of an old one, for having as many as they may (R261)', () => {
    const { w, me, mine, ally, foe } = scene(), { ties } = w.pack.params.houses;
    expect([ties.most, ties.mostOurs]).toEqual([2, 4]);
    // Other families, each known for its name.
    const more = w.talent.slice(0, 6).map((id) => {
      const { familyId } = w.persons[id]!;
      w.houses[familyId] = { headId: id, since: w.day, prestige: 0.2 };
      return familyId;
    });
    const withThem = (kind: HouseTie['kind']) => w.houseTies.filter((tie) => tie.kind === kind && [tie.a, tie.b].includes(ally)).length;
    for (const kind of ['alliance', 'feud'] as const) {
      w.houseTies = [];
      for (const [i, one] of [foe, more[0]!].entries()) { w.day += i; makeTie(w, ally, one, kind, 'card'); }
      w.day += 1;
      expect([makeTie(w, mine, ally, kind, 'card'), withThem(kind)], kind).toEqual([true, 3]);
      // Nor does it take the place of another of theirs.
      const oldest = tieBetween(w, ally, foe);
      const isMade = makeTie(w, ally, more[1]!, kind, 'card');
      expect([isMade, tieBetween(w, ally, foe) === oldest], kind).toEqual(kind === 'alliance' ? [false, true] : [true, false]);
      expect(tieBetween(w, mine, ally)?.kind).toBe(kind);
      // Theirs with who is played leaves them room for two others, and is never the oldest that goes, though it began first.
      w.houseTies = [];
      makeTie(w, mine, ally, kind, 'card');
      for (const one of [foe, more[0]!]) { w.day += 1; expect(makeTie(w, ally, one, kind, 'card'), kind).toBe(true); }
      w.day += 1;
      expect([makeTie(w, ally, more[1]!, kind, 'card'), withThem(kind), tieBetween(w, mine, ally)?.kind], kind).toEqual([kind === 'feud', 3, kind]);
      for (const one of more.slice(2, 5)) makeTie(w, mine, one, kind, 'card');
      expect(tiesWith(w, mine).filter(({ tie }) => tie.kind === kind)).toHaveLength(4);
      // The fifth of theirs: no other alliance, and a feud in the place of the oldest.
      expect(makeTie(w, mine, more[5]!, kind, 'card')).toBe(kind === 'feud');
      expect([tiesWith(w, mine).length, tieBetween(w, mine, ally) === null]).toEqual([4, kind === 'feud']);
    }
    // What the page says is by the same count.
    w.houseTies = [];
    for (const one of [foe, more[0]!]) makeTie(w, ally, one, 'alliance', 'card');
    shared(w, [[me, 500], [w.houses[ally]!.headId, 500]], 11);
    w.player!.met = {};
    expect(tieTerms(w, me, ally).alliance).toBeNull();
    for (const one of more.slice(1, 5)) makeTie(w, mine, one, 'alliance', 'card');
    expect(tieTerms(w, me, ally).alliance).toBe('alliesFull');
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);

  it('and never for more alliances than so many at a time', () => {
    const { w, ally, foe } = scene(), { id, familyId } = w.persons[w.talent[0]!]!;
    w.houses[familyId] = { headId: id, since: w.day, prestige: 0.2 };
    w.pack.params.houses.ties.most = 1;
    expect([makeTie(w, ally, foe, 'feud', 'card'), makeTie(w, ally, familyId, 'alliance', 'card')]).toEqual([true, true]);
    // With no room for another, what there was between the two is over all the same.
    expect([makeTie(w, ally, foe, 'alliance', 'wedding'), tieBetween(w, ally, foe)]).toEqual([false, null]);
    expect(w.houseTies).toHaveLength(1);
  }, 60_000);
});

describe('a feud has an end', () => {
  it('within fifteen years without fuel, whatever it began with', () => {
    for (const why of ['takeover', 'dismissal', 'separation', 'slight', 'card'] as const) {
      const { w, ally, foe } = scene();
      makeTie(w, ally, foe, 'feud', why);
      expect(yearsUntilOver(w, tieBetween(w, ally, foe)!), why).toBeLessThanOrEqual(15 + 1 / 12);
    }
  }, 60_000);

  it('by a wedding, of which comes an alliance: of two of the world, of the player, or of a child of theirs', () => {
    const { w, me, mine, foe, children: [, [other]] } = scene();
    makeTie(w, mine, foe, 'feud', 'takeover');
    const { sex } = w.persons[other]!;
    setExtra(w.persons[other]!, 'wed', undefined);
    w.persons[other]!.birthDay = w.persons[me]!.birthDay;
    w.player!.courtship = { withId: other, since: w.day - 1_000, warmth: 100, lately: [], proposed: w.day };
    const cost = w.pack.params.marriage.wedding[w.player!.lifestyle];
    expect([sex, applyCommand(w, { c: 'marry', cost })]).toEqual([sex, OK]);
    expect(tieBetween(w, mine, foe)).toMatchObject({ kind: 'alliance', why: 'wedding', personIds: [me, other] });
    // And with the end of the wedding it begins again.
    const terms = separationTerms(w)!;
    expect(applyCommand(w, { c: 'separate', settlement: terms.settlement, shares: [] })).toEqual(OK);
    expect(tieBetween(w, mine, foe)).toMatchObject({ kind: 'feud', why: 'separation' });
    sound(w);
  }, 60_000);

  it('by peace, for what it costs, once it has been heard', () => {
    const { w, me, mine, ally, foe, heads: [, head] } = scene();
    transfer(w, WORLD, me, 100_000 * M, 'seed');
    makeTie(w, mine, foe, 'feud', 'takeover');
    const terms = () => tieTerms(w, me, foe).peace!;
    const offer = (cost: number) => applyCommand(w, { c: 'offerPeace', familyId: foe, cost });
    // Not the same year.
    expect([terms().block, houseView(w, me, foe)!.may.peace, offer(terms().cost)]).toEqual(['feudFresh', { ...terms(), fromIso: isoFromDay(addMonths(w.day, w.pack.params.houses.ties.restMonths)) }, refused('feudFresh')]);
    w.day = addMonths(w.day, w.pack.params.houses.ties.restMonths);
    const { cost, block } = terms(), had = [balance(w, me), balance(w, head)];
    expect([block, cost > 0, houseView(w, me, foe)!.may]).toEqual([null, true, { alliance: 'houseTied', peace: { cost, block: null } }]);
    expect(offer(cost + 1)).toEqual(refused('termsChanged'));
    const poor = structuredClone(w);
    transfer(poor, me, WORLD, balance(poor, me), 'living');
    expect(applyCommand(poor, { c: 'offerPeace', familyId: foe, cost })).toEqual(refused('insufficientCash'));
    expect(offer(cost)).toEqual(OK);
    // A part of what all of them have, not of what who decides alone has; and never next to nothing.
    const { peacePart, peaceLeast } = w.pack.params.houses.ties, { worth } = houseView(w, me, foe)!;
    // One year of fifteen is over.
    const exact = (14 / 15) * peacePart * (worth.low + worth.high) / 2;
    // To three figures, for it is said as it is paid.
    expect(Math.abs(cost - exact) / exact).toBeLessThan(0.005);
    expect(String(cost)).toMatch(/^\d{3}0*$/);
    expect([tieBetween(w, mine, foe), balance(w, me), balance(w, head)]).toEqual([null, had[0]! - cost, had[1]! + cost]);
    expect(newsView(w, me, 0, 1, true, ['houseTieOver']).rows[0]!.data).toMatchObject({ how: 'peace' });
    void peaceLeast;
    expect(tieTerms(w, me, ally).peace).toBeNull();
    // Who cannot bear the player does not hear of it, whatever it is worth.
    makeTie(w, mine, foe, 'feud', 'takeover');
    w.day = addMonths(w.day, 24);
    note(w, head, me, 'event', undefined, { weight: -100, cardId: 'x' });
    expect(terms().block).toBe('houseBitter');
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);
});

it('peace is never for nothing: rich by others than its head, or poor, a family has its price', () => {
  const { w, me, mine, foe, heads: [, head], children: [, [grown]], companyIds: [, companyId] } = scene();
  makeTie(w, mine, foe, 'feud', 'takeover');
  w.day += 400;
  const { peacePart, peaceLeast } = w.pack.params.houses.ties, cost = () => tieTerms(w, me, foe).peace!.cost, before = cost();
  // The same in the hands of a daughter.
  const c = w.companies[companyId]!;
  transfer(w, head, grown, balance(w, head), 'gift');
  for (const id of [...(w.holdings[head] ?? [])]) transferShares(w, id, head, grown, w.companies[id]!.shares[head]!);
  expect(Math.abs(cost() / before - 1)).toBeLessThan(0.02);
  expect(before).toBeGreaterThan(peacePart * balance(w, grown));
  for (const id of [...(w.holdings[grown] ?? [])]) transferShares(w, id, grown, me, w.companies[id]!.shares[grown]!);
  for (const id of membersOf(w, foe)) transfer(w, id, WORLD, balance(w, id), 'living');
  expect([cost(), peaceLeast > 0]).toEqual([peaceLeast, true]);
  void c;
}, 60_000);

it('for a family led by somebody under age answers who looks after them: a parent who is left, or else the eldest of age; and with nobody, nobody hears', () => {
  const { w, me, mine, ally, heads: [head], children: [[grown, small]] } = scene();
  const spouse = w.persons[head]!.wed!.to, speaker = () => houseView(w, me, ally)!.speaker;
  expect(houseView(w, me, ally)).not.toHaveProperty('speaker');
  // An uncle older than all: a parent comes first.
  const uncle = bringKin(w, { of: 'house', firstName: 'Ivo', lastName: 'Riva', sex: 'm', birthDay: w.day - 70 * 366, familyId: ally }).id;
  w.houses[ally]!.headId = small;
  endWedding(w, head, 'died');
  w.persons[head]!.deathDay = w.day;
  expect(speaker()?.id).toBe(spouse);
  shared(w, [[me, 500], [grown, 500]], 11);
  expect(tieTerms(w, me, ally).alliance).toBeNull();
  // It is what they think that counts, and not what a child does.
  note(w, small, me, 'event', undefined, { weight: -90, cardId: 'x' });
  expect(tieTerms(w, me, ally).alliance).toBeNull();
  note(w, spouse, me, 'event', undefined, { weight: -90, cardId: 'x' });
  expect(tieTerms(w, me, ally).alliance).toBe('houseUnsure');
  w.persons[spouse]!.deathDay = w.day;
  expect(speaker()?.id).toBe(uncle);
  w.persons[uncle]!.deathDay = w.day;
  expect(speaker()?.id).toBe(grown);
  expect(applyCommand(w, { c: 'proposeAlliance', familyId: ally })).toEqual(OK);
  expect(tieBetween(w, mine, ally)).toMatchObject({ personIds: [me, grown] });
  w.houseTies = [];
  w.persons[grown]!.deathDay = w.day;
  expect([speaker(), tieTerms(w, me, ally).alliance]).toEqual([null, 'nobodyAnswers']);
  makeTie(w, mine, ally, 'feud', 'card');
  w.day += 400;
  expect(tieTerms(w, me, ally).peace!.block).toBe('nobodyAnswers');
}, 60_000);

describe('an alliance', () => {
  it('lasts as long as the marriage that joins them, and fifteen years more', () => {
    const { w, ally, foe, children: [[one], [other]] } = scene();
    beginWedding(w, one, other);
    makeTie(w, ally, foe, 'alliance', 'wedding', [one, other]);
    const { since } = tieBetween(w, ally, foe)!;
    expect(yearsUntilOver(w, tieBetween(w, ally, foe)!, 40)).toBe(Infinity);
    expect(tieBetween(w, ally, foe)!.since).toBe(since);
    endWedding(w, one, 'died');
    const years = yearsUntilOver(w, tieBetween(w, ally, foe)!);
    expect(years).toBeGreaterThan(14);
    expect(years).toBeLessThanOrEqual(15 + 1 / 12);
  }, 60_000);

  it('of who is played, whatever their surname and whichever of the two is first, lasts as long as their marriage too', () => {
    for (const isFirst of [true, false]) {
      const { w, me, mine, ally, children: [[grown]] } = scene();
      // The heir who is played has the surname of another.
      const { familyId } = mkPerson(w, { familyId: w.nextId++ });
      w.persons[me]!.familyId = familyId;
      w.families[familyId]!.memberIds.push(me);
      w.families[mine]!.memberIds = w.families[mine]!.memberIds.filter((id) => id !== me);
      beginWedding(w, me, grown);
      makeTie(w, mine, ally, 'alliance', 'wedding', [me, grown]);
      if (mine < ally !== isFirst) Object.assign(w.houseTies[0]!, { a: w.houseTies[0]!.b, b: w.houseTies[0]!.a });
      expect(yearsUntilOver(w, w.houseTies[0]!, 30), String(isFirst)).toBe(Infinity);
    }
  }, 60_000);

  it('comes of ten years as partners, not of fewer, nor of a small part, nor between who is at feud', () => {
    for (const [years, theirs, isAtFeud, comes] of [[11, 200, false, true], [9, 200, false, false], [11, 10, false, false], [11, 200, true, false]] as const) {
      const { w, ally, foe, mine, heads: [one, other] } = scene();
      w.pack.params.houses.ties.partnersY = 1;
      const c = shared(w, [[one, theirs], [other, 200], [mkPerson(w).id, 800 - theirs]], years);
      if (isAtFeud) makeTie(w, ally, foe, 'feud', 'card');
      expect(housePartnersOf(w, ally).map(({ withId, companyId }) => [withId, companyId])).toEqual(theirs === 10 ? [] : [[foe, c.id]]);
      const from = w.day;
      for (let month = 1; month <= 12 && tieBetween(w, ally, foe)?.kind !== 'alliance'; month++) {
        w.day = addMonths(from - 1, month);
        stepTiesMonth(w);
      }
      expect(tieBetween(w, ally, foe)?.why, `${years} ${theirs} ${isAtFeud}`).toBe(comes ? 'partners' : isAtFeud ? 'card' : undefined);
      expect(w.houseTies.some(({ a, b }) => a === mine || b === mine)).toBe(false);
    }
    // That of the player is for them to ask, whoever has the lesser number.
    const { w, me, heads: [one] } = scene(), from = w.day;
    w.pack.params.houses.ties.partnersY = 1;
    shared(w, [[me, 300], [one, 300]], 30);
    for (let month = 1; month <= 12; month++) {
      w.day = addMonths(from - 1, month);
      stepTiesMonth(w);
    }
    expect(w.houseTies).toEqual([]);
  }, 60_000);

  it('is had by asking, of who has been a partner for as long, or is married to one of them; what the page says is what is answered', () => {
    const { w, me, mine, ally, foe, heads: [one, other] } = scene();
    const ask = (familyId: Id) => {
      const said = houseView(w, me, familyId)!.may.alliance, answer = applyCommand(structuredClone(w), { c: 'proposeAlliance', familyId });
      expect(answer).toEqual(said === null ? OK : refused(said));
      return said;
    };
    expect(ask(ally)).toBe('nothingInCommon');
    const c = shared(w, [[me, 300], [one, 300], [mkPerson(w).id, 400]], 11);
    expect(ask(ally)).toBeNull();
    w.heldSince[`${me}:${c.id}`] = addMonths(w.day, -100);
    expect(ask(ally)).toBe('nothingInCommon');
    // Through a holding of theirs it is the same.
    const own = mkHolding(w, { ceoId: me, holders: [[me, 1_000]] });
    transferShares(w, c.id, me, own.id, 300);
    w.heldSince[`${own.id}:${c.id}`] = addMonths(w.day, -140);
    expect(ask(ally)).toBeNull();
    note(w, one, me, 'event', undefined, { weight: -60, cardId: 'x' });
    expect(ask(ally)).toBe('houseUnsure');
    w.bonds = {};
    w.player!.met = {};
    Object.assign(w.pack.params.houses.ties, { most: 1, mostOurs: 1 });
    // However many they have with others.
    makeTie(w, ally, foe, 'alliance', 'card');
    expect(ask(ally)).toBeNull();
    w.houseTies = [];
    makeTie(w, mine, foe, 'alliance', 'card');
    expect(ask(ally)).toBe('alliesFull');
    w.houseTies = [];
    expect(applyCommand(w, { c: 'proposeAlliance', familyId: ally })).toEqual(OK);
    expect(tieBetween(w, mine, ally)).toMatchObject({ kind: 'alliance', why: 'asked', personIds: [me, one] });
    expect(ask(ally)).toBe('houseTied');
    void other;
    sound(w);
  }, 60_000);
});

describe('what comes of it', () => {
  it('an alliance tips a doubtful vote and not a clear one', () => {
    const seat = (kind: HouseTie['kind'] | null, below: number) => {
      const { w, me, mine, ally, heads: [head] } = scene();
      // As well known as they are, so that nobody is in awe.
      w.persons[head]!.repIndustry = 1;
      if (kind !== null) makeTie(w, mine, ally, kind, 'card');
      w.persons[me]!.repIndustry = w.pack.params.team.board.independentMinFame - below;
      const c = mkCompany(w);
      return holderFavours(w, c, { kind: 'appointIndependent', payload: { personId: me }, proposerId: me }, head);
    };
    expect([seat('alliance', 0.005), seat(null, 0.005), seat('feud', 0.005)]).toEqual([true, false, false]);
    expect([seat('alliance', -0.005), seat(null, -0.005), seat('feud', -0.005)]).toEqual([true, true, false]);
    expect([seat('alliance', 0.2), seat('feud', -0.2)]).toEqual([false, true]);
    // Between two of the world: how soon more money is needed.
    const money = (kind: HouseTie['kind'] | null, times: number) => {
      const { w, ally, foe, heads: [one, other] } = scene();
      for (const id of [one, other]) setExtra(w.persons[id]!, 'traits', []);
      if (kind !== null) makeTie(w, ally, foe, kind, 'card');
      const c = mkCompany(w, { stage: 'growth' });
      for (let i = 0; i < 6; i++) c.history.push({ day: w.day, revenue: M, profit: -M, cash: 0, valuation: 0 });
      transfer(w, WORLD, c.id, Math.round(times * w.pack.params.roundRunwayTriggerMonths * M) - balance(w, c.id), 'seed');
      issueShares(w, c.id, one, 100);
      return holderFavours(w, c, { kind: 'capitalIncrease', payload: {}, proposerId: other }, one);
    };
    expect([money('alliance', 1.01), money(null, 1.01), money(null, 0.99)]).toEqual([true, false, true]);
    expect([money('alliance', 2), money('feud', 0.99), money('feud', 0.5)]).toEqual([false, true, true]);
  }, 60_000);

  it('an ally still does not sell below their estimate, nor buys above it: ten thousand deals', () => {
    const { w, me, mine, ally, heads: [head] } = scene();
    makeTie(w, mine, ally, 'alliance', 'card');
    note(w, head, me, 'event', undefined, { weight: 100, cardId: 'x' });
    transfer(w, WORLD, me, 1_000_000 * M, 'seed');
    const c = mkCompany(w, { stage: 'mature', ceoId: mkPerson(w).id, revenueM: 10 * M, foundedDay: w.day - 900 });
    transfer(w, WORLD, c.id, 1_000 * M, 'seed');
    issueShares(w, c.id, head, 100_000);
    const least = aiEstimateValue(w, head, c.id) / c.sharesOutstanding;
    let sold = 0;
    for (let i = 0; i < 10_000; i++) {
      const pricePerShare = Math.round(least * (0.7 + 0.6 * hash01(i, 1)));
      w.player!.offers[i + 1] = { id: i + 1, companyId: c.id, sellerId: head, shares: 1, pricePerShare, openedDay: w.day, decidesDay: w.day };
      transfer(w, me, ESCROW, pricePerShare, 'purchase');
      stepPlayerDay(w);
      expect(Object.keys(w.player!.offers)).toHaveLength(0);
      if ((c.shares[me] ?? 0) === 0) continue;
      sold += 1;
      expect(pricePerShare).toBeGreaterThanOrEqual(least);
      transferShares(w, c.id, me, head, 1);
    }
    expect(sold).toBeGreaterThan(1_000);
    for (let i = 0; i < 10_000; i++) expect(buyersPart(w, me, head, hash01(i, 2))).toBeLessThanOrEqual(1);
  }, 120_000);

  it('is read in one place, and what a name is worth in none that decides a price, a vote or what somebody can do; but it makes them known by everybody', () => {
    const dir = new URL('../../src/engine/', import.meta.url);
    const who = (word: RegExp) => readdirSync(dir).filter((name) => name.endsWith('.ts') && word.test(readFileSync(new URL(name, dir), 'utf8'))).sort();
    expect(who(/\bhouseLean\(/)).toEqual(['bonds.ts', 'houseTies.ts']);
    expect(who(/\b(prestigeOf|prestigeStars|fameOfName|startingFame)\(/)).toEqual(['people.ts', 'prestige.ts', 'publicLife.ts', 'relatives.ts', 'succession.ts']);
  }, 60_000);
});

describe('a family can be met', () => {
  it('where friends of friends are, by an alliance or a company that both have a part in; and nobody of theirs without', () => {
    for (const by of ['alliance', 'company', 'nothing'] as const) {
      const { w, me, mine, ally, heads: [head], children: [[grown]] } = scene();
      w.persons[me]!.birthDay = w.persons[grown]!.birthDay - 5 * 365;
      w.player!.met = {};
      if (by === 'alliance') makeTie(w, mine, ally, 'alliance', 'card');
      if (by === 'company') shared(w, [[me, 500], [head, 500]], 1);
      const offered = partnersFor(w, 'friends', null).map(({ id }) => id);
      expect(offered.includes(grown), by).toBe(by !== 'nothing');
      if (by === 'nothing') continue;
      const { index, cost } = partnersFor(w, 'friends', null).find(({ id }) => id === grown)!;
      expect(applyCommand(w, { c: 'meetSomebody', place: 'friends', sex: null, quarter: quarterStart(w.day), index, cost })).toEqual(OK);
      expect(w.player!.courtship!.withId).toBe(grown);
      // Not who is married, nor who would be too old.
      w.player!.courtship = null;
      w.persons[grown]!.birthDay -= 30 * 366;
      expect(partnersFor(w, 'friends', null).map(({ id }) => id)).not.toContain(grown);
    }
  }, 60_000);

  it('an ally introduces those of the other great families too, after their own; not of one that is at feud with that of the player', () => {
    const { w, mine, ally, foe, heads: [one, other] } = scene();
    makeTie(w, mine, ally, 'alliance', 'card');
    expect([introducedToPlayer(w).get(one), introducedToPlayer(w).get(other)]).toEqual(['near', 'far']);
    makeTie(w, mine, foe, 'feud', 'card');
    expect([introducedToPlayer(w).get(one), introducedToPlayer(w).get(other)]).toEqual(['near', undefined]);
    // A partner only their own.
    w.houseTies = [];
    shared(w, [[w.playerId!, 500], [other, 500]], 1);
    expect([introducedToPlayer(w).get(one), introducedToPlayer(w).get(other)]).toEqual([undefined, 'near']);
  }, 60_000);

  it('with one alliance, in most years somebody of a great family is among those the player may meet', () => {
    let [years, met] = [0, 0];
    for (const seed of [1]) {
      // As it is played: in a smaller world there are fewer of them.
      const w = withPlayer('large', { world: createWorld(loadDataPack(rawFittizioIt), { seed, scale: 1 }) }), mine = w.dynasty!.familyId;
      w.player!.met = {};
      for (let year = 0; year < 6; year++) {
        // With one of them at a time, whichever it is.
        w.houseTies = w.houseTies.filter(({ a, b }) => a !== mine && b !== mine);
        const others = Object.keys(w.houses).map(Number).filter((id) => id !== mine);
        makeTie(w, mine, others[year % others.length]!, 'alliance', 'card');
        const seen = new Set<Id>();
        for (let quarter = 0; quarter < 4; quarter++) {
          for (const { id } of partnersFor(w, 'friends', null)) if (id !== null && others.some((one) => membersOf(w, one).includes(id))) seen.add(id);
          advanceDays(w, 91);
        }
        years += 1;
        met += seen.size > 0 ? 1 : 0;
      }
    }
    expect(met / years).toBeGreaterThan(0.5);
  }, 300_000);

  it('a child of the player may marry into one, more often the more their name is worth: the two are allies, and the children are of the family of the player', () => {
    const wed = (prestige: number, among: number) => {
      let into = 0;
      for (let i = 0; i < 60; i++) {
        const { w, mine, ally, foe, children: [[bride], [other]] } = scene(), { son } = addFamily(w);
        w.seed = i;
        w.houses[mine]!.prestige = prestige;
        w.pack.params.houses.ways.ours = among;
        w.pack.params.dynasty.relatives.marryY = [[18, 1]];
        w.pack.params.dynasty.relatives.sameSex = 0;
        w.pack.params.dynasty.relatives.partY = 0;
        for (const id of [bride, other]) w.persons[id]!.sex = 'f';
        w.persons[son]!.birthDay = w.day - 27 * 366;
        for (let month = 0; month < 24 && w.persons[son]!.wed === undefined; month++) {
          w.day = addMonths(w.day - 1, 1) + (month === 0 ? 0 : 1);
          stepRelativesMonth(w);
        }
        const { to } = w.persons[son]!.wed!, theirs = w.persons[to]!.familyId;
        if (![ally, foe].includes(theirs)) continue;
        into += 1;
        expect(tieBetween(w, mine, theirs)).toMatchObject({ kind: 'alliance', why: 'wedding', personIds: [son, to] });
        if (into > 1) continue;
        w.pack.params.dynasty.relatives.childY = [[18, 1]];
        advanceDays(w, 900);
        const [child] = kinOf(w, son).children;
        expect(w.persons[child!]!.familyId).toBe(mine);
        sound(w);
      }
      return into;
    };
    expect(wed(0, 0)).toBe(0);
    const [unknown, famous] = [wed(0, 0.33), wed(1, 0.33)];
    expect(unknown).toBeGreaterThan(10);
    expect(famous).toBeGreaterThan(unknown + 8);
  }, 240_000);

  it('not one they are at feud with; and in a game begun before them nothing is drawn', () => {
    const { w, mine, foe, ally, children: [[a], [b]] } = scene(), { son } = addFamily(w);
    delete w.houses[ally];
    void a;
    makeTie(w, mine, foe, 'feud', 'card');
    w.pack.params.houses.ways.ours = 1;
    w.pack.params.dynasty.relatives.marryY = [[18, 1]];
    w.persons[son]!.birthDay = w.day - 27 * 366;
    for (let month = 0; month < 13 && w.persons[son]!.wed === undefined; month++) {
      w.day = addMonths(w.day - 1, 1) + 1;
      stepRelativesMonth(w);
    }
    expect(w.persons[son]!.wed!.to).not.toBe(b);
  }, 60_000);
});

it('ended by hand, or with a family that is no more, says so once', () => {
  const { w, me, mine, foe } = scene();
  makeTie(w, mine, foe, 'feud', 'card');
  const tie = tieBetween(w, mine, foe)!;
  endTie(w, tie, 'gone');
  endTie(w, tie, 'gone');
  expect(newsView(w, me, 0, 9, true, ['houseTieOver']).rows).toHaveLength(1);
});
