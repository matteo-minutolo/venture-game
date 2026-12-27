/** What has happened is of who was played when it did: the lives of who has gone and of who goes on do not mix, after a death, a retirement, and again after that. */
import { describe, expect, it } from 'vitest';
import { issueShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/commands';
import { addNews, foldPlayerNews } from '../../src/engine/news';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { passOn, tellGone } from '../../src/engine/succession';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import type { LifeLine } from '../../src/engine/viewTypes';
import { newsView, personView, retirementView, storyView } from '../../src/engine/views';
import { companyNews } from '../../src/engine/views/news';
import { addFamily, smallWorld, withPlayer } from './helpers';

const lifeOf = (w: World, id: Id): LifeLine[] => personView(w, w.playerId!, id)!.life;
/** What the lines tell, without those of being born and of the children. */
const told = (w: World, id: Id): string[] => lifeOf(w, id).filter(({ kind }) => !['born', 'child', 'died', 'wed'].includes(kind)).map(({ kind, name }) => (name === null ? kind : `${kind} ${name}`));
function scene() {
  const w = withPlayer('large', { world: smallWorld(5, 0.05) }), family = addFamily(w), me = w.playerId!;
  for (const id of [family.son, family.daughter]) w.persons[id]!.birthDay = w.day - 30 * 366;
  w.persons[me]!.birthDay = w.day - 70 * 366;
  const companies = w.companyIds.filter((id) => w.companies[id]!.stage !== 'idea').slice(0, 6);
  return { w, me, ...family, companies };
}
/** Something that anybody would remember of a company of theirs. */
const lists = (w: World, companyId: Id) => { issueShares(w, companyId, w.playerId!, 10); addNews(w, { kind: 'ipo', companyId, personId: null, data: {} }, true); };
const falls = (w: World) => addNews(w, { kind: 'healthChanged', companyId: null, personId: w.playerId!, data: { mine: 1, how: 'began', condition: 'serious' } }, true);
function dies(w: World, heirId: Id) {
  w.wills[w.playerId!] = { day: w.day, heirId, shares: {}, cash: [], rest: [[heirId, 1000]] };
  w.persons[w.playerId!]!.deathDay = w.day + 1;
  advanceDay(w);
  expect(applyCommand(w, { c: 'chooseHeir', personId: heirId })).toEqual({ ok: true });
}
const nameOf = (w: World, id: Id) => w.companies[id]!.name;

describe('the lives of who has been played', () => {
  it('are cut at the day of the passage, that day included, at each passage', () => {
    const { w, me, son, daughter, companies: [a, b, c, d] } = scene();
    w.day += 10;
    lists(w, a!);
    falls(w);
    const before = told(w, me);
    expect(before).toEqual(expect.arrayContaining([`listed ${nameOf(w, a!)}`, 'ill']));
    dies(w, son);
    // What was theirs stays theirs, line by line, and none of it is of who comes after.
    expect(told(w, me)).toEqual(before);
    // The others hold it against him that he has had it all.
    const against = told(w, son);
    expect(against.every((line) => line.startsWith('rival '))).toBe(true);
    // Time stands still: what is done that very day is of the heir.
    lists(w, b!);
    expect(told(w, son).sort()).toEqual([`listed ${nameOf(w, b!)}`, ...against].sort());
    expect(told(w, me)).toEqual(before);
    w.day += 400;
    falls(w);
    const his = told(w, son);
    expect(his).toContain('ill');
    dies(w, daughter);
    lists(w, c!);
    w.day += 30;
    lists(w, d!);
    expect([told(w, me), told(w, son), told(w, daughter)]).toEqual([before, his, expect.arrayContaining([`listed ${nameOf(w, c!)}`, `listed ${nameOf(w, d!)}`])]);
    expect(told(w, daughter)).not.toContain('ill');
    expect(storyView(w, w.playerId!)!.chapters.map(({ person: { id }, life }) => [id, life])).toEqual([me, son, daughter].map((id) => [id, lifeOf(w, id)]));
  }, 60_000);

  it('are cut when somebody retires, and who has retired goes on living as anybody else', () => {
    const { w, me, son, companies: [a, b] } = scene();
    w.day += 10;
    lists(w, a!);
    const before = told(w, me);
    const [mine] = w.companyIds.filter((id) => w.companies[id]!.stage === 'growth');
    expect(mine).toBeDefined();
    passTo(w, son);
    lists(w, b!);
    expect(told(w, son)).toEqual([`listed ${nameOf(w, b!)}`]);
    expect(told(w, me)).toEqual(before);
  }, 60_000);

  it('nor is the heir told of what others did before as if it were theirs', () => {
    const { w, me, son, companies: [a, b] } = scene();
    w.day += 10;
    const trade = (companyId: Id) => { issueShares(w, companyId, w.playerId!, 10); addNews(w, { kind: 'playerTrade', companyId, personId: null, data: { side: 'buy', shares: 10, pricePerShare: 100 } }, true); };
    trade(a!);
    addNews(w, { kind: 'seatChanged', companyId: a!, personId: null, data: { change: 'gained', seats: 2 } }, true);
    addNews(w, { kind: 'othersJoined', companyId: a!, personId: null, data: { names: 'Uno Rossi, Due Bianchi', holdingId: 1, name: 'Rossi e Bianchi', theirs: 300, mine: 200 } }, true);
    lists(w, a!);
    dies(w, son);
    trade(b!);
    const mine = newsView(w, son, 0, 1000, true).rows, all = newsView(w, son, 0, 1000, false).rows;
    // First of all that she has died, and nothing of before.
    expect(mine.at(-1)).toMatchObject({ kind: 'headDied', personId: me });
    expect(mine[0]).toMatchObject({ kind: 'playerTrade', companyId: b });
    // What everybody knows is still there, and no more as something of theirs.
    expect(all.filter(({ kind }) => kind === 'playerTrade' || kind === 'seatChanged').map(({ companyId }) => companyId)).toEqual([b]);
    expect(all.find(({ kind, companyId }) => kind === 'ipo' && companyId === a)).toMatchObject({ concernsPlayer: false });
    for (const kind of ['playerTrade', 'othersJoined']) {
      expect(all.filter((row) => row.kind === kind && row.companyId === a)).toEqual([]);
      expect(companyNews(w, son, a!).map((row) => row.kind)).not.toContain(kind);
    }
  }, 60_000);

  it('nor are the deeds of a year in which somebody else began to be played put together in one: there is one for each', () => {
    const { w, me, son, companies: [a] } = scene();
    w.day += 10;
    const trade = (side: string, shares: number) => addNews(w, { kind: 'playerTrade', companyId: a!, personId: null, data: { side, shares, pricePerShare: 100 } }, true);
    issueShares(w, a!, me, 50);
    trade('buy', 10);
    trade('sell', 7);
    dies(w, son);
    const passed = w.day;
    trade('buy', 1);
    w.day += 20;
    trade('sell', 2);
    const lives = [lifeOf(w, me), lifeOf(w, son)];
    expect([told(w, me), told(w, son)]).toEqual([expect.arrayContaining([`sold ${nameOf(w, a!)}`]), expect.arrayContaining([`sold ${nameOf(w, a!)}`])]);
    w.day += 13 * 366;
    foldPlayerNews(w);
    expect([lifeOf(w, me), lifeOf(w, son)]).toEqual(lives);
    const years = w.news.filter(({ kind, companyId }) => kind === 'playerYear' && companyId === a);
    // That of who was before is of the day on which they died, and stands before it is told that they have.
    expect(years.map(({ day, data }) => [day === passed, data.sold])).toEqual([[true, 700], [false, 200]]);
    expect(w.news.indexOf(years[0]!)).toBeLessThan(w.news.findIndex(({ kind }) => kind === 'headDied'));
    expect(new Set(years.map(({ id }) => id)).size).toBe(2);
    foldPlayerNews(w);
    expect(w.news.filter(({ kind, companyId }) => kind === 'playerYear' && companyId === a)).toEqual(years);
    expect(checkInvariants(w).filter((line) => /news/i.test(line))).toEqual([]);
  }, 60_000);

  it('who is left a holding on the day it was founded has not founded it, and nobody is told of seats they never had', () => {
    const { w, me, son, daughter } = scene();
    transfer(w, WORLD, me, 10_000_000_00, 'seed');
    expect(applyCommand(w, { c: 'foundHolding', name: 'Bruni Holding', shares: [], capital: 200_000_00, logo: null })).toMatchObject({ ok: true });
    expect(applyCommand(w, { c: 'retire', heirId: son, tax: retirementView(w, me)!.tax })).toEqual({ ok: true });
    for (const id of [son, daughter]) expect(lifeOf(w, id).map(({ kind }) => kind)).not.toContain('founded');
    expect(newsView(w, son, 0, 1000, false).rows.filter(({ kind, data }) => kind === 'postLost' || (kind === 'seatChanged' && data.change === 'lost'))).toEqual([]);
  }, 60_000);

  it('are told the same when the log of ten years before is made short', () => {
    const { w, me, son, companies: [a, b] } = scene();
    w.day += 10;
    lists(w, a!);
    falls(w);
    addNews(w, { kind: 'ceoChanged', companyId: a!, personId: me, data: {} }, true);
    dies(w, son);
    lists(w, b!);
    addNews(w, { kind: 'playerTrade', companyId: b!, personId: null, data: { side: 'buy', shares: 10, pricePerShare: 100 } }, true);
    const lives = [lifeOf(w, me), lifeOf(w, son)];
    w.day += 13 * 366;
    foldPlayerNews(w);
    // His age apart, nothing of it depends on today.
    expect([lifeOf(w, me), lifeOf(w, son)]).toEqual(lives);
  }, 60_000);
});

function passTo(w: World, heirId: Id) {
  const before = w.playerId!;
  tellGone(w, before, 'headRetired');
  passOn(w, heirId, 'retired');
}
