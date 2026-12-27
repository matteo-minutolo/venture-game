/** Where everybody stands in a family tree. */
import { describe, expect, it } from 'vitest';
import type { TreeNode } from '../../src/engine/viewTypes';
import { layoutTree } from '../../src/ui/components/family/treeLayout';
import type { Sizes } from '../../src/ui/components/family/treeLayout';
import { FOUR_BY_SIX, TREE, treeOf } from './samples/family';

const SIZE: Sizes = { width: 154, height: 72, couple: 10, gap: 14, row: 46 };
const node = (id: number, generation: number, more: Partial<TreeNode> = {}): TreeNode =>
  ({ id, name: `N ${id}`, sex: id % 2 === 0 ? 'm' : 'f', bornYear: 2000 - 30 * generation + id / 100, diedYear: null, relation: null, generation, parents: [], partners: [], hasMore: false, ...more });
const xOf = (layout: ReturnType<typeof layoutTree>, id: number) => layout.people.find((one) => one.node.id === id)!.x;
/** Nobody stands on somebody else. */
function expectApart(layout: ReturnType<typeof layoutTree>) {
  for (const row of layout.rows) {
    const xs = row.map((id) => xOf(layout, id));
    xs.slice(1).forEach((x, i) => expect(x - xs[i]!).toBeGreaterThanOrEqual(SIZE.width + SIZE.couple - 1));
  }
}

describe('a family tree', () => {
  it('gives a row to each generation, the oldest above, and a place to everybody', () => {
    for (const { nodes, rootId } of [TREE, FOUR_BY_SIX]) {
      const layout = layoutTree(nodes, rootId, SIZE);
      expect(layout.people.map(({ node: { id } }) => id).sort((a, b) => a - b)).toEqual(nodes.map(({ id }) => id).sort((a, b) => a - b));
      const top = Math.max(...nodes.map(({ generation }) => generation));
      for (const { node: { generation }, y } of layout.people) expect(y).toBe((top - generation) * (SIZE.height + SIZE.row));
      expectApart(layout);
    }
  });

  it('fits four generations of six across the smallest window', () => {
    // What the page leaves beside the menu, and between the title and the foot.
    const room = 1280 - 184 - 32 - 15;
    const { width, height, rows } = layoutTree(FOUR_BY_SIX.nodes, FOUR_BY_SIX.rootId, SIZE, room);
    expect(rows.map((row) => row.length)).toEqual([6, 6, 6, 6]);
    expect(width).toBeLessThanOrEqual(room);
    expect(height).toBeLessThanOrEqual(720 - 56 - 66 - 54 - 32);
  });

  it('keeps the direct line in the middle: the parents over who it is about, with brothers and sisters at the sides', () => {
    const nodes = [node(2, 1, { partners: [3] }), node(3, 1, { partners: [2] }), node(10, 0, { parents: [2, 3] }), node(11, 0, { parents: [2, 3] }), node(12, 0, { parents: [2, 3] }), node(13, 0, { parents: [2, 3] })];
    const layout = layoutTree(nodes, 13, SIZE);
    expect((xOf(layout, 2) + xOf(layout, 3)) / 2).toBeCloseTo(xOf(layout, 13), -1);
    expect(layout.rows[1]).toEqual([10, 11, 12, 13]);
  });

  it('puts couples side by side: who came before at the left, the one of today at the right', () => {
    const { rows } = layoutTree(TREE.nodes, TREE.rootId, SIZE);
    const me = rows[1]!.indexOf(TREE.rootId);
    expect(TREE.nodes.find(({ id }) => id === rows[1]![me - 1])!.relation).toBe('former');
    expect(TREE.nodes.find(({ id }) => id === rows[1]![me + 1])!.relation).toBe('spouse');
  });

  it('has the relatives of the father at the left, and those of the mother at the right', () => {
    const { rows } = layoutTree(FOUR_BY_SIX.nodes, FOUR_BY_SIX.rootId, SIZE);
    const at = (id: number) => rows.flatMap((row) => row.includes(id) ? [row.indexOf(id)] : [])[0]!;
    expect(at(20)).toBeLessThan(at(22));
    expect(at(12)).toBeLessThan(at(10));
    expect(at(14)).toBeGreaterThan(at(11));
  });

  it('draws once who comes in twice, and survives whoever is missing', () => {
    // Two cousins who married: their children go back to the same grandparents.
    const nodes = [
      node(1, 2, { partners: [2] }), node(2, 2, { partners: [1] }), node(3, 1, { parents: [1, 2] }), node(4, 1, { parents: [1, 2] }), node(5, 0, { parents: [3], partners: [6] }), node(6, 0, { parents: [4], partners: [5] }),
      node(7, -1, { parents: [5, 6, 999], partners: [998] }),
    ];
    for (const { id } of nodes) {
      const layout = layoutTree(nodes, id, SIZE);
      expect(layout.people).toHaveLength(7);
      expectApart(layout);
      for (const { d } of layout.lines) expect(d).not.toContain('NaN');
    }
    expect(layoutTree(nodes, 555, SIZE).people).toEqual([]);
  });

  it('is always the same', () => {
    expect(layoutTree(FOUR_BY_SIX.nodes, 1, SIZE)).toEqual(layoutTree([...FOUR_BY_SIX.nodes], 1, SIZE));
  });

  it('places five hundred people at once', () => {
    const { nodes, rootId } = treeOf(500);
    const took = () => { const start = performance.now(); layoutTree(nodes, rootId, SIZE); return performance.now() - start; };
    took();
    // About fifteen thousandths; the limit is that of the whole page.
    expect(Math.min(took(), took(), took())).toBeLessThan(100);
    expectApart(layoutTree(nodes, rootId, SIZE));
  });
});
