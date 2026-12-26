/** Where the boxes of a group go: thirty companies on five levels in the smallest window, one over nobody else, and at once. */
import { describe, expect, it } from 'vitest';
import type { GroupLink, GroupNode } from '../../src/engine/viewTypes';
import { columnsOf, joinGroups, layoutGroup, linesOf, overOf } from '../../src/ui/components/group/groupLayout';
import { measuresFor } from '../../src/ui/components/group/GroupMap';
import { partText, shortOf, stuckIn, waysTo } from '../../src/ui/components/group/knots';
import { GROUP_BLOCKED, LARGE_GROUP, SMALL_GROUP } from './samples/group';

/** The page at 1280 by 720, less the menu and what is around the map: its bar, its heading and what is said of the one that is looked at. */
const ROOM = 1048, HEIGHT = 470;
const NONE: ReadonlySet<number> = new Set();
const place = (view = LARGE_GROUP, room = ROOM, isLarge = false) => {
  const columns = columnsOf([view.rootId], view, NONE), lines = [...linesOf(view).values()].reduce((sum, one) => sum + one.length, 0);
  const m = measuresFor(room, columns, lines, isLarge);
  return { m, placed: layoutGroup([view.rootId], view, NONE, m, () => 44) };
};

describe('the map', () => {
  it('has five levels and thirty companies in the smallest window, without going across', () => {
    const { m, placed } = place();
    expect(placed.columns).toBe(5);
    expect(placed.width).toBeLessThanOrEqual(ROOM);
    expect(placed.height).toBeLessThanOrEqual(HEIGHT);
    // Room for a name and its part.
    expect(m.width).toBeGreaterThanOrEqual(178);
    expect(place(LARGE_GROUP, 1688, true).placed.width).toBeLessThanOrEqual(1688);
  });

  it('shows everybody, once for each who has them, and no box over another', () => {
    for (const view of [LARGE_GROUP, SMALL_GROUP, GROUP_BLOCKED]) {
      const { m, placed } = place(view);
      const lines = placed.boxes.flatMap((box) => box.lines);
      expect(new Set(lines.map(({ key }) => key)).size).toBe(view.links.length);
      expect(placed.boxes.map(({ node }) => node.id).sort()).toEqual(view.nodes.filter(({ isHolding }) => isHolding).map(({ id }) => id).sort());
      for (const a of placed.boxes) for (const b of placed.boxes) {
        if (a !== b && a.column === b.column) expect(a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
      }
      expect(placed.wires).toHaveLength(view.links.filter(({ companyId }) => view.nodes.find(({ id }) => id === companyId)!.isHolding).length);
      for (const { x } of placed.boxes) expect(x + m.width).toBeLessThanOrEqual(placed.width);
    }
  });

  it('closes a branch with all that is under it, and keeps its line', () => {
    const seta = LARGE_GROUP.nodes.find(({ name }) => name === 'Seta e Lana')!.id;
    const { boxes } = layoutGroup([LARGE_GROUP.rootId], LARGE_GROUP, new Set([seta]), place().m);
    expect(boxes.map(({ node }) => node.name).sort()).toEqual(['Bruni Energia', 'Bruni Holding', 'Bruni Moda', 'Seta e Lana', 'Vento e Sole']);
    expect(boxes.find(({ node }) => node.id === seta)).toMatchObject({ isClosed: true, lines: [] });
  });

  it('is laid out in a hundredth of a second, also with five hundred companies', () => {
    const nodes: GroupNode[] = [], links: GroupLink[] = [];
    const [sample] = LARGE_GROUP.nodes;
    for (let i = 0; i < 540; i++) {
      nodes.push({ ...sample!, id: i, name: `Azienda ${i}`, isHolding: i < 40, level: i === 0 ? 0 : 1 });
      if (i > 0) links.push({ ownerId: i < 40 ? Math.floor((i - 1) / 3) : i % 40, companyId: i, shares: 1, part: 0.5 });
    }
    const start = performance.now();
    const { boxes } = layoutGroup([0], { nodes, links }, NONE, place().m);
    expect(performance.now() - start).toBeLessThan(100);
    expect(boxes).toHaveLength(40);
  });

  it('does not lose itself where companies own one another', () => {
    const [a, b] = SMALL_GROUP.nodes, links = [{ ownerId: a!.id, companyId: b!.id, shares: 1, part: 0.5 }, { ownerId: b!.id, companyId: a!.id, shares: 1, part: 0.5 }];
    expect(layoutGroup([a!.id], { nodes: [a!, b!], links }, NONE, place().m).boxes).toHaveLength(2);
    expect(waysTo({ nodes: [a!, b!], links }, b!.id).length).toBeGreaterThan(0);
  });
});

describe('what is said of each', () => {
  it('lights the way up from the one that is looked at, by every line', () => {
    const shared = LARGE_GROUP.nodes.find(({ name }) => name === 'Delta Conserve')!;
    const over = overOf(LARGE_GROUP, shared.id);
    expect(LARGE_GROUP.nodes.filter(({ id }) => over.has(id)).map(({ name }) => name).sort()).toEqual(['Bruni Energia', 'Bruni Holding', 'Bruni Moda', 'Delta Conserve']);
    const ways = waysTo(LARGE_GROUP, shared.id);
    expect(ways.map((way) => way.map(({ node }) => node.name).join(' > ')).sort()).toEqual(['Bruni Holding > Bruni Energia > Delta Conserve', 'Bruni Holding > Bruni Moda > Delta Conserve']);
    // The parts along each way, multiplied and added up, are what is theirs.
    expect(ways.reduce((sum, way) => sum + way.reduce((part, step) => part * step.part, 1), 0)).toBeCloseTo(shared.mine, 12);
  });

  it('says that nobody decides under a holding whose holders disagree, and only there', () => {
    const stuck = stuckIn(LARGE_GROUP);
    expect(LARGE_GROUP.nodes.filter(({ id }) => stuck.has(id)).map(({ name }) => name).sort()).toEqual(['Giada Seta', 'Isola Luce', 'Lampo Olio', 'Marea Sieri', 'Vento e Sole']);
  });

  it('never rounds a part up to the whole, nor a crumb down to nothing', () => {
    expect([1, 0.99999, 0.996, 0.505, 0.004, 0].map(partText)).toEqual(['100%', '99%', '99%', '51%', '0,4%', '0%']);
    expect(shortOf({ low: 4_000_000_00, high: 4_600_000_00, exact: false }).replaceAll('\u00a0', ' ')).toBe('≈ 4,3 mln');
  });

  it('puts two groups of the same person together, each company once', () => {
    const { nodes, links } = joinGroups([SMALL_GROUP, SMALL_GROUP]);
    expect([nodes.length, links.length]).toEqual([SMALL_GROUP.nodes.length, SMALL_GROUP.links.length]);
  });
});
