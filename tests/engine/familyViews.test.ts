/** What the pages of the family read of a world: the tree, the children, a life told; and that nothing hidden is in it. */
import { describe, expect, it } from 'vitest';
import { addMonths, isoFromDay, ymd } from '../../src/engine/calendar';
import { beginWedding, endWedding, tellFamily } from '../../src/engine/household';
import { kinOf } from '../../src/engine/kin';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { broughtUpFrom } from '../../src/engine/schooling';
import { advanceDay } from '../../src/engine/tick';
import type { Command, Id, World } from '../../src/engine/types';
import { MEETING_PLACES } from '../../src/engine/types';
import { adoptionView, characterView, decisionsView, familyView, headerView, partnersView, peopleView, personView, placesView, treeView } from '../../src/engine/views';
import { alertsOf } from '../../src/worker/alerts';
import { mkPerson, smallWorld, withPlayer } from './helpers';

interface Family { w: World; me: Id; spouse: Id; girl: Id; boy: Id; mother: Id; father: Id }
const person = (w: World, firstName: string, sex: 'm' | 'f', years: number, parents: Id[] = [], lastName = 'Bruni') =>
  bringKin(w, { firstName, lastName, sex, birthDay: w.day - Math.round(years * 365.2425), familyId: parents.length > 0 ? w.persons[w.playerId!]!.familyId : null, ...(parents.length > 0 && { kin: { parents, partners: [], children: [] } }) }).id;
/** The parent says so too. */
const born = (w: World, firstName: string, sex: 'm' | 'f', years: number, parents: Id[]) => {
  const id = person(w, firstName, sex, years, parents);
  for (const parent of parents) {
    const kin = w.persons[parent]?.kin;
    if (kin !== undefined && !kin.children.includes(id)) kin.children.push(id);
    else if (kin === undefined && w.persons[parent] !== undefined) w.persons[parent].kin = { parents: [], partners: [], children: [id] };
  }
  return id;
};
function family(seed = 771): Family {
  const w = withPlayer('large', { world: smallWorld(seed, 0.03) }), me = w.playerId!;
  const spouse = person(w, 'Elio', 'm', 41, [], 'Neri');
  beginWedding(w, me, spouse, { ownWorth: 0, warmth: 60 });
  const [mother, father] = kinOf(w, me).parents as [Id, Id];
  const girl = born(w, 'Nina', 'f', 11, [me, spouse]), boy = born(w, 'Leo', 'm', 16, [me, spouse]);
  return { w, me, spouse, girl, boy, mother, father };
}

describe('the tree', () => {
  it('has a generation a row, the parents above and the children below, everybody once', () => {
    const { w, me, spouse, girl, boy, mother, father } = family();
    const { nodes, rootId } = treeView(w, me, me, 4)!;
    expect(rootId).toBe(me);
    const at = Object.fromEntries(nodes.map(({ id, generation }) => [id, generation]));
    expect(at).toEqual({ [me]: 0, [spouse]: 0, [mother]: 1, [father]: 1, [girl]: -1, [boy]: -1 });
    expect(nodes.map(({ id, relation }) => [id, relation])).toEqual(expect.arrayContaining([[me, 'self'], [spouse, 'spouse'], [mother, 'parent'], [girl, 'child']]));
    expect(nodes.every(({ hasMore }) => !hasMore)).toBe(true);
  });

  it('shows brothers, sisters and their children, and leaves the family of who has married in for later', () => {
    const { w, me, spouse, mother, father } = family();
    const brother = born(w, 'Aldo', 'm', 38, [mother, father]), niece = born(w, 'Ada', 'f', 8, [brother]);
    const inLaw = person(w, 'Rosa', 'f', 70, [], 'Neri');
    w.persons[inLaw]!.kin = { parents: [], partners: [], children: [spouse] };
    w.persons[spouse]!.kin!.parents = [inLaw];
    const seen = new Map(treeView(w, me, me, 4)!.nodes.map((node) => [node.id, node]));
    expect([seen.get(brother)?.relation, seen.get(niece)?.relation]).toEqual(['sibling', 'nephew']);
    expect(seen.has(inLaw)).toBe(false);
    expect(seen.get(spouse)).toMatchObject({ hasMore: true, parents: [inLaw] });
    // The branch of the spouse has them.
    const branch = treeView(w, me, spouse, 4)!;
    expect(branch.nodes.find(({ id }) => id === inLaw)).toMatchObject({ generation: 1, relation: 'parentInLaw' });
  });

  it('gives as many generations as asked, never more than four, and tells of those who are left out', () => {
    const { w, me } = family();
    let last = me;
    for (const name of ['Uno', 'Due', 'Tre', 'Sei', 'Sette']) last = born(w, name, 'm', 5, [last]);
    for (const [asked, given] of [[1, 1], [2, 2], [3, 3], [4, 4], [9, 4], [0, 1], [Number.NaN, 1]] as const) {
      expect(new Set(treeView(w, me, me, asked)!.nodes.map(({ generation }) => generation)).size, `${asked}`).toBe(given);
    }
    const { nodes } = treeView(w, me, me, 4)!, lowest = Math.min(...nodes.map(({ generation }) => generation));
    expect(nodes.filter(({ hasMore }) => hasMore).map(({ generation }) => generation)).toEqual([lowest]);
  });

  it('is of anybody, and of nobody else than them where a real name stands', () => {
    const { w, me } = family();
    const stranger = mkPerson(w).id;
    expect(treeView(w, me, stranger, 4)).toMatchObject({ rootId: stranger, nodes: [{ id: stranger, relation: null, generation: 0, hasMore: false }] });
    expect(treeView(w, me, 987_654, 4)).toBeNull();
    expect(treeView(w, 987_654, me, 4)!.nodes.every(({ relation }) => relation === null)).toBe(true);
  });

  it('stays small however large the family, and is ready at once', () => {
    const { w, me } = family();
    let row = [me];
    for (const years of [70, 45, 20]) row = row.flatMap((id) => Array.from({ length: 6 }, (_, i) => born(w, `N${i}`, i % 2 === 0 ? 'm' : 'f', years, [id])));
    treeView(w, me, me, 4);
    const start = performance.now();
    const { nodes } = treeView(w, me, me, 4)!;
    expect(performance.now() - start).toBeLessThan(100);
    expect(nodes.length).toBeLessThanOrEqual(60);
    expect(nodes.some(({ hasMore }) => hasMore)).toBe(true);
  });
});

describe('a child, as their parents see them', () => {
  it('is what they like until fourteen, then a wide range of stars too', () => {
    const { w, me, girl, boy } = family();
    const [older, younger] = familyView(w, me)!.children;
    expect([older!.person.id, younger!.person.id]).toEqual([boy, girl]);
    expect(younger!.words).toHaveLength(1);
    expect(younger!.abilities).toBeNull();
    expect(older!.abilities!.map(({ range: { low, high } }) => high - low >= 1)).toEqual([true, true, true, true, true]);
    born(w, 'Zoe', 'f', 1, [me]);
    expect(familyView(w, me)!.children.at(-1)).toMatchObject({ words: [], traits: [], abilities: null, otherParent: null });
  });

  it('of what they are born with nothing shows before: two worlds, one with another child, answer the same', () => {
    const { w, me, girl } = family();
    const other = structuredClone(w);
    other.persons[girl]!.gifts = [0.95, 0.9, 0.95, 0.9, 0.95];
    w.persons[girl]!.gifts = [0.2, 0.25, 0.2, 0.25, 0.2];
    const asked: Command[] = [
      { c: 'chooseSchool', personId: girl, school: 'abroad', costY: 1 }, { c: 'chooseMentor', personId: girl, mentorId: 1 }, { c: 'chooseStudies', personId: girl, level: 'degree', field: 'lead', cost: 0 },
      { c: 'putToWork', personId: girl, post: { companyId: w.companyIds[0]!, kind: 'ceo', area: null }, payM: 1 }, { c: 'nameChild', personId: girl, firstName: 'Ada' },
    ];
    const all = (world: World) => JSON.stringify([
      familyView(world, me), personView(world, me, girl), treeView(world, me, me, 4), placesView(world, me, girl), headerView(world, me), decisionsView(world, me), adoptionView(world, me),
      peopleView(world, me, 'family', 'name', 0, 50), asked.map((cmd) => applyCommand(structuredClone(world), cmd)),
    ]);
    expect(all(other)).toBe(all(w));
  });
});

it('what living would cost with another way of life has the family in it, part by part', () => {
  const { w, me } = family();
  const { livingAtM, livingM, lifestyle } = characterView(w, me)!;
  expect(livingAtM[lifestyle]).toBe(livingM);
  for (const level of [0, 1, 2] as const) {
    expect(applyCommand(w, { c: 'setLifestyle', level }).ok).toBe(true);
    expect(characterView(w, me)!.livingM).toBe(livingAtM[level]);
    expect(livingAtM[level]).toBeGreaterThan(w.pack.params.lifestyles[level]);
  }
});

it('the first school is told once it has been asked which, and not before', () => {
  const { w, me, girl } = family();
  w.persons[girl]!.birthDay = addMonths(w.day, -6 * 12) + 45;
  w.persons[girl]!.upbringing = broughtUpFrom(w, w.persons[girl]!.birthDay);
  const school = () => familyView(w, me)!.children.find(({ person: { id } }) => id === girl)!.upbringing!;
  expect(school()).toMatchObject({ sinceIso: null, fromIso: null });
  while (!familyView(w, me)!.asks.some(({ kind }) => kind === 'school')) advanceDay(w);
  expect(applyCommand(w, { c: 'chooseSchool', personId: girl, school: 'private', costY: 12_000_00 })).toEqual({ ok: true });
  expect(school()).toMatchObject({ school: 'private', sinceIso: null, fromIso: isoFromDay(addMonths(w.persons[girl]!.birthDay, 72)) });
  while (school().sinceIso === null) advanceDay(w);
  expect(school()).toMatchObject({ school: 'private', fromIso: null });
});

it('how close two are is a word and never a number, in the page, in a card and in a refusal', () => {
  const at = (warmth: number) => {
    const { w, me, spouse } = family();
    w.persons[me]!.wed!.warmth = warmth;
    return JSON.stringify([familyView(w, me), personView(w, me, spouse), headerView(w, me), applyCommand(w, { c: 'court', gesture: 'evening', cost: 1 })]);
  };
  // Within one word nothing tells two marriages apart; from one to the next only the word.
  expect(at(41)).toBe(at(60));
  expect(at(20).replace('"distant"', '"close"')).toBe(at(60));
  expect(at(41)).not.toMatch(/"warmth"/);
}, 30_000);

it('whom one may meet is told without how well they would go together', () => {
  const w = withPlayer('large', { world: smallWorld(771, 0.03) }), me = w.playerId!;
  for (const place of MEETING_PLACES) for (const sex of ['m', 'f', null] as const) {
    const { offers } = partnersView(w, me, place, sex);
    for (const offer of offers) expect(Object.keys(offer).sort()).toEqual(['age', 'birthDay', 'block', 'cost', 'firstName', 'id', 'index', 'lastName', 'look', 'sex', 'traits']);
  }
});

describe('a life', () => {
  const linesOf = (w: World, obs: Id, id: Id) => personView(w, obs, id)!.life.filter(({ kind }) => ['wed', 'parted', 'child', 'ill'].includes(kind)).map(({ kind, name, year }) => [kind, name, year]);

  it('tells of the wedding, the children and the separation, on the card of both', () => {
    const { w, me, spouse, girl, boy } = family();
    tellFamily(w, 'married', spouse, { by: 'player' });
    const { y } = ymd(w.day), bornIn = (id: Id) => ymd(w.persons[id]!.birthDay).y;
    const mine = w.persons[me]!, name = `${mine.firstName} ${mine.lastName}`;
    for (let i = 0; i < 3; i++) advanceDay(w);
    endWedding(w, me, 'parted');
    tellFamily(w, 'parted', spouse, { by: 'player' });
    const children = [['child', 'Leo Bruni', bornIn(boy)], ['child', 'Nina Bruni', bornIn(girl)]];
    // Of before the game began nothing is told of the player.
    expect(linesOf(w, me, me)).toEqual(expect.arrayContaining([['wed', 'Elio Neri', y], ['parted', 'Elio Neri', y]]));
    expect(linesOf(w, me, spouse)).toEqual(expect.arrayContaining([['wed', name, y], ['parted', name, y], ...children]));
  });

  it('tells of a child adopted on the day they came, and of a serious illness of the player', () => {
    const { w, me } = family();
    const child = born(w, 'Mina', 'f', 3, [me]);
    tellFamily(w, 'childCame', child, { how: 'adopted' });
    tellFamily(w, 'healthChanged', me, { condition: 'serious', how: 'began', mine: 1 });
    tellFamily(w, 'healthChanged', me, { condition: 'mild', how: 'began', mine: 1 });
    const { y } = ymd(w.day);
    expect(linesOf(w, me, me)).toEqual(expect.arrayContaining([['child', 'Mina Bruni', y], ['ill', null, y]]));
    expect(linesOf(w, me, me).filter(([kind]) => kind === 'ill')).toHaveLength(1);
  });
});

it('a card says what each relative is, the nearest first, and whoever has another name too', () => {
  const { w, me, spouse, girl } = family();
  const ties = (id: Id) => personView(w, me, id)!.family.relatives.map((one) => [one.id, one.tie]);
  expect(ties(me)[0]).toEqual([spouse, 'spouse']);
  expect(ties(girl)).toEqual(expect.arrayContaining([[me, 'parent'], [spouse, 'parent']]));
  expect(ties(girl).map(([, tie]) => tie)).toContain('grandparent');
  endWedding(w, me, 'parted');
  expect(ties(me)).toContainEqual([spouse, 'former']);
});

it('the choice of a school stops time, is counted, and is on the page until it is made', () => {
  const { w, me, girl } = family();
  // Six in some days: it is asked on the first of the month before.
  w.persons[girl]!.birthDay = addMonths(w.day, -6 * 12) + 50;
  w.persons[girl]!.upbringing = broughtUpFrom(w, w.persons[girl]!.birthDay);
  const asks = () => familyView(w, me)!.asks.filter(({ kind }) => kind === 'school');
  let stopped: ReturnType<typeof alertsOf> | null = null;
  for (let i = 0; i < 60 && asks().length === 0; i++) {
    advanceDay(w);
    stopped = alertsOf(w);
  }
  expect(asks().map(({ person: { id } }) => id)).toEqual([girl]);
  expect(stopped).toMatchObject({ stops: true });
  expect(stopped!.notices).toContainEqual(expect.objectContaining({ kind: 'family', stops: true }));
  expect(headerView(w, me).pendingFamily).toBe(1);
  expect(applyCommand(w, { c: 'chooseSchool', personId: girl, school: 'state', costY: 0 })).toEqual({ ok: true });
  expect(asks()).toEqual([]);
});
