/** What the pages of what one leaves are told: what the engine would do that very day, and nothing of anybody else's will. */
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../src/engine/commands';
import { balance, transfer } from '../../src/engine/ledger';
import { addNews } from '../../src/engine/news';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Id, Will, World } from '../../src/engine/types';
import type { EstateView } from '../../src/engine/viewTypes';
import { estateView, giftView, pactView, passingView, personView, treeView } from '../../src/engine/views';
import { whoDecides } from '../../src/engine/will';
import { addLegacy, mkHolding, smallWorld, withPlayer } from './helpers';

const sum = (all: readonly number[]) => all.reduce((total, one) => total + one, 0);
/** A player of sixty-two with a family, some shares, a holding over a company, and money. */
function scene() {
  const w = withPlayer('medium', { world: smallWorld(5, 0.05) }), family = addLegacy(w), me = w.playerId!;
  for (const id of [me, family.spouse]) w.persons[id]!.birthDay = w.day - 62 * 366;
  for (const id of [family.son, family.daughter]) w.persons[id]!.birthDay = w.day - 30 * 366;
  transfer(w, WORLD, me, 5_000_000_00, 'seed');
  const mine = w.companyIds.find((id) => w.companies[id]!.stage !== 'idea' && w.companies[id]!.ceoId !== me && id !== family.companyId)!;
  const holding = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], owns: [[mine, 0.6]], cash: 100_000_00 });
  return { w, me, ...family, holding: holding.id };
}
const viewOf = (w: World, will?: Omit<Will, 'day'> | null) => estateView(w, w.playerId!, will)!;
const heir = ({ heirs }: EstateView, id: Id) => heirs.find(({ person }) => person.id === id);

describe('what the player leaves', () => {
  it('comes to the whole, with the will there is, with none, and with one that is being written; and asking changes nothing', () => {
    const { w, me, son, daughter, spouse, companyId, holding } = scene(), before = JSON.stringify(w);
    const written = viewOf(w), none = viewOf(w, null), next = viewOf(w, { heirId: son, shares: { [holding]: [[son, 1000]] }, cash: [], rest: [[daughter, 1000]] });
    for (const view of [written, none, next]) {
      expect(sum(view.heirs.map(({ value }) => value))).toBe(view.total);
      expect(sum(view.heirs.map(({ tax }) => tax))).toBe(view.tax);
      expect(sum(view.heirs.map(({ part }) => part))).toBeCloseTo(1, 6);
      expect(view.block).toBeNull();
      expect(view.rules.map(({ company }) => company.id).sort((a, b) => a - b)).toEqual(w.holdings[me]);
    }
    expect(none.heirs.map(({ person }) => person.id)).toEqual(expect.arrayContaining([son, daughter, spouse]));
    // Nobody has more than half of the holding where it is divided in three; and the son where it is his.
    const ruler = ({ rules }: EstateView) => rules.find(({ company }) => company.id === holding)!;
    expect(ruler(none)).toMatchObject({ isHolding: true, inside: 1, part: 1, now: { id: me }, after: null, isMine: false });
    expect(ruler(next)).toMatchObject({ after: { id: son, kind: 'person' }, isMine: true });
    expect(heir(next, daughter)!.shares.map(({ id }) => id)).toContain(companyId);
    // Whoever has nothing is no heir, and holds it against who has more all the same.
    expect(heir(next, spouse)).toBeUndefined();
    expect(next.slighted).toContain(spouse);
    expect(none.slighted).toEqual([]);
    expect(JSON.stringify(w)).toBe(before);
  }, 60_000);

  it('says why a will could not be, with the figures of the one there is; and nothing of who may retire while it is being written', () => {
    const { w, son } = scene(), today = viewOf(w);
    const wrong = viewOf(w, { heirId: null, shares: {}, cash: [], rest: [[son, 900]] });
    expect(wrong.block).toBe('willParts');
    expect(wrong.heirs).toEqual(today.heirs);
    expect(today.retirement).toMatchObject({ block: null, fromAge: 60, heirs: expect.arrayContaining([son]) });
    expect(wrong.retirement.heirs).toEqual([]);
    expect(applyCommand(w, { c: 'retire', heirId: son, tax: today.retirement.tax })).toEqual({ ok: true });
  }, 60_000);

  it('is not said to who watches, nor on the day of a death, nor of anybody else', () => {
    const { w, me, son } = scene();
    expect(estateView(w, son)).toBeNull();
    // Somebody else has written one, as only who has been played could: nobody is told.
    w.wills[son] = { day: w.day, heirId: me, shares: {}, cash: [], rest: [[me, 1000]] };
    for (const said of [viewOf(w), personView(w, me, son), treeView(w, me, me, 2)]) expect(JSON.stringify(said)).not.toMatch(/"rest":\[\[\d+,1000\]\]/);
    delete w.wills[son];
    w.persons[me]!.deathDay = w.day + 1;
    advanceDay(w);
    expect(estateView(w, me)).toBeNull();
  }, 60_000);

  it('says what each would have to pay, against the cash they would have, what the shares have paid and what the player could be paid', () => {
    const { w, me, son, daughter, spouse, holding } = scene();
    // Rich in shares, poor in cash: it all goes to the son but the money.
    transfer(w, me, WORLD, balance(w, me), 'seed');
    transfer(w, WORLD, me, 20_000_00, 'seed');
    transfer(w, son, WORLD, Math.max(0, balance(w, son)), 'seed');
    const will = { heirId: son, shares: {}, cash: [[spouse, 1000]] as [Id, number][], rest: [[son, 1000]] as [Id, number][] };
    const need = viewOf(w, will).needs.find(({ personId }) => personId === son)!;
    expect(need).toMatchObject({ cash: 0, parts: 5 });
    expect(need.shortIso).not.toBeNull();
    expect(need.part).toBeLessThan(need.left);
    addNews(w, { kind: 'dividend', companyId: holding, personId: null, data: { total: 1_000_000_00, perShare: 1_000_00 } });
    const [paid] = viewOf(w, will).needs, way = viewOf(w, will).ways.find(({ company }) => company.id === holding)!;
    // What was paid on a thousand shares, less the tax on it.
    expect(paid!.earnedY - need.earnedY).toBeGreaterThan(700_000_00);
    expect(paid!.earnedY - need.earnedY).toBeLessThan(1_000_000_00);
    expect(way.most).toBeGreaterThan(0);
    expect(way.most).toBeLessThanOrEqual(balance(w, holding));
    expect(viewOf(w).need).toBeNull();
    expect(viewOf(w, { ...will, rest: [[daughter, 1000]] }).needs.map(({ personId }) => personId)).toEqual([daughter]);
  }, 60_000);

  it('tells gifts, what they would cost, the tax still due and pacts', () => {
    const { w, me, son, daughter, companyId } = scene(), view = viewOf(w);
    expect(view.gifts.made.map(({ to, company }) => [to!.id, company?.id ?? null])).toEqual([[son, null], [son, companyId]]);
    expect(view.gifts).toMatchObject({ left: 11, countYears: 10, answerYears: 5 });
    expect(view.pacts).toMatchObject([{ company: { id: companyId }, lead: { id: me } }]);
    expect(view.pacts[0]!.part).toBeCloseTo(sum([me, son].map((id) => w.companies[companyId]!.shares[id]!)) / w.companies[companyId]!.sharesOutstanding);
    expect(pactView(w, me, companyId)).toMatchObject([{ person: { id: son }, block: 'hasPact' }]);
    expect(giftView(w, son, me, null, 1)).toMatchObject({ block: 'notAllowed' });
    const { tax, block } = giftView(w, me, daughter, null, 1_000_000_00), had = balance(w, me);
    expect(block).toBeNull();
    expect(applyCommand(w, { c: 'give', to: daughter, companyId: null, amount: 1_000_000_00, tax })).toEqual({ ok: true });
    expect(balance(w, me)).toBe(had - 1_000_000_00 - tax);
    w.taxDue.push({ personId: me, fromId: son, left: 90_00, parts: 3, nextDay: w.day + 50 });
    expect(viewOf(w).due).toMatchObject([{ fromId: son, left: 90_00, parts: 3 }]);
  }, 60_000);
});

it('what the page of the passage promises is true the day after', () => {
  const { w, me, son, holding } = scene();
  expect(applyCommand(w, { c: 'writeWill', will: { heirId: son, shares: { [holding]: [[son, 1000]] }, cash: [], rest: [] } })).toEqual({ ok: true });
  const { heirs } = viewOf(w), foretold = heirs[0]!;
  w.persons[me]!.deathDay = w.day + 1;
  advanceDay(w);
  const page = passingView(w, w.playerId!)!, [first] = page.choices, part = page.parts.find(({ person }) => person.id === son)!;
  expect(first!.person.id).toBe(son);
  expect(page.dead.id).toBe(me);
  // A day has passed since the will was read: near, and to nobody else.
  expect(page.parts.map(({ person }) => person.id).sort()).toEqual(heirs.map(({ person }) => person.id).sort());
  expect(part.value / foretold.value).toBeCloseTo(1, 1);
  expect(part.decides.map(({ id }) => id)).toContain(holding);
  // Of all they owe: the son had something to pay already.
  expect(part.need?.left ?? 0).toBe(sum(w.taxDue.filter(({ personId }) => personId === son).map(({ left }) => left)));
  const cash = balance(w, son);
  expect(applyCommand(w, { c: 'chooseHeir', personId: son })).toEqual({ ok: true });
  expect(w.playerId).toBe(son);
  expect(balance(w, son)).toBe(cash);
  advanceDay(w);
  for (const { id, shares } of part.shares) expect(w.companies[id]!.shares[son]).toBeGreaterThanOrEqual(shares);
  expect(whoDecides(w, holding)).toBe(son);
  expect(sum(w.taxDue.filter(({ personId, fromId }) => personId === son && fromId === me).map(({ left }) => left))).toBe(part.due?.left ?? 0);
  expect(estateView(w, son)!.due.map(({ left }) => left)).toEqual(expect.arrayContaining(part.due === null ? [] : [part.due.left]));
}, 60_000);
