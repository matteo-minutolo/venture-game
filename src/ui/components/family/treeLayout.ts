/**
 * Where everybody stands in a family tree: one generation a row, couples side by side, the direct line of whoever it is about in the middle, the relatives of the father to the left
 * and those of the mother to the right, brothers and sisters by age. Only numbers: nothing is drawn here.
 */
import type { Id } from '../../../engine/types';
import type { TreeNode } from '../../../engine/viewTypes';

export interface Sizes { width: number; height: number; /** Between who is married. */ couple: number; /** Between the others. */ gap: number; /** Between one row and the next. */ row: number }
export interface Placed { node: TreeNode; /** Of the left edge and of the top. */ x: number; y: number; isDirect: boolean }
export interface Line { d: string; isDirect: boolean }
export interface Layout {
  people: Placed[]; lines: Line[]; width: number; height: number;
  /** Who is where: for the arrows. Each row from left to right. */
  rows: Id[][];
  parentsOf: ReadonlyMap<Id, Id[]>; childrenOf: ReadonlyMap<Id, Id[]>;
}

/** Who stands together: somebody, and whoever they are or were married to. */
interface Block { row: number; ids: Id[]; x: number; wide: number }

/** The nearest places to `wanted` that keep the order and the distances, within `ends`; `weight` is how much each holds to its own. */
function settle(wanted: readonly number[], apart: readonly number[], weight: readonly number[], ends: readonly [number, number] | null): number[] {
  const groups: { sum: number; weight: number; n: number }[] = [], before: number[] = [];
  let sum = 0;
  wanted.forEach((x, i) => {
    sum += i === 0 ? 0 : apart[i - 1]!;
    before.push(sum);
    let last = { sum: (x - sum) * weight[i]!, weight: weight[i]!, n: 1 };
    // Whoever would stand on somebody else moves together with them.
    for (let prev = groups.at(-1); prev !== undefined && prev.sum / prev.weight > last.sum / last.weight; prev = groups.at(-1)) {
      groups.pop();
      last = { sum: prev.sum + last.sum, weight: prev.weight + last.weight, n: prev.n + last.n };
    }
    groups.push(last);
  });
  const [lo, hi] = ends === null ? [-Infinity, Infinity] : [ends[0], ends[1] - sum];
  return groups.flatMap((g) => Array.from({ length: g.n }, () => Math.max(lo, Math.min(hi, g.sum / g.weight)))).map((x, i) => x + before[i]!);
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** `room`: how wide it may be to be seen whole. If each row fits in it, so does the tree, even if somebody is not quite under their parents. */
export function layoutTree(nodes: readonly TreeNode[], rootId: Id, size: Sizes, room = 0): Layout {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const root = byId.get(rootId);
  if (root === undefined) return { people: [], lines: [], width: 0, height: 0, rows: [], parentsOf: new Map(), childrenOf: new Map() };
  const top = Math.max(...nodes.map((n) => n.generation)), rowOf = (id: Id) => top - byId.get(id)!.generation;
  // Only those a row above: whoever comes in twice, by the marriage of two relatives, is drawn once.
  const parentsOf = new Map(nodes.map((n) => [n.id, n.parents.filter((id) => byId.get(id)?.generation === n.generation + 1)]));
  const childrenOf = new Map<Id, Id[]>();
  const age = (id: Id) => byId.get(id)!.bornYear ?? 0;
  for (const [id, parents] of parentsOf) for (const p of parents) childrenOf.set(p, [...(childrenOf.get(p) ?? []), id]);
  for (const all of childrenOf.values()) all.sort((a, b) => age(a) - age(b) || a - b);

  const direct = new Set([rootId]);
  const walk = (from: Id, next: ReadonlyMap<Id, Id[]>) => { for (const id of next.get(from) ?? []) if (!direct.has(id)) { direct.add(id); walk(id, next); } };
  walk(rootId, parentsOf);
  const upwards = [...direct];
  for (const id of childrenOf.get(rootId) ?? []) { direct.add(id); walk(id, childrenOf); }

  // ---- Who stands with whom
  const blockOf = new Map<Id, Block>();
  const partnersOf = (id: Id) => byId.get(id)!.partners.filter((p) => byId.get(p)?.generation === byId.get(id)!.generation);
  const isMain = (id: Id) => (id === rootId ? 4 : 0) + (direct.has(id) ? 2 : 0) + (parentsOf.get(id)!.length > 0 ? 1 : 0);
  for (const { id: first } of nodes) {
    if (blockOf.has(first)) continue;
    const all = new Set([first]);
    for (const id of all) for (const p of partnersOf(id)) if (!blockOf.has(p)) all.add(p);
    const main = [...all].sort((a, b) => isMain(b) - isMain(a) || Number(byId.get(b)!.sex === 'm') - Number(byId.get(a)!.sex === 'm') || a - b)[0]!;
    // The latest at their right, those before at their left; whoever was married to those stands beyond.
    const others = partnersOf(main).filter((id) => all.has(id)), last = others.at(-1);
    const near = new Set([main, ...others]), far = [...all].filter((id) => !near.has(id));
    const ids = [...others.slice(0, -1), main, ...(last === undefined ? [] : [last]), ...far];
    // Of two in the direct line, he stands at the left: his family is there.
    if (ids.length === 2 && direct.has(ids[0]!) && direct.has(ids[1]!) && byId.get(ids[0]!)!.sex === 'f' && byId.get(ids[1]!)!.sex === 'm') ids.reverse();
    const block: Block = { row: rowOf(main), ids, x: 0, wide: ids.length * size.width + (ids.length - 1) * size.couple };
    for (const id of ids) blockOf.set(id, block);
  }

  // ---- In what order, from left to right
  const rows: Block[][] = Array.from({ length: 1 + Math.max(...nodes.map((n) => rowOf(n.id))) }, () => []);
  const seen = new Set<Block>();
  const put = (block: Block) => {
    if (seen.has(block)) return;
    seen.add(block);
    rows[block.row]!.push(block);
  };
  const kids = new Map<Block, Id[]>();
  /** Asked for many times over. */
  const kidsOf = (block: Block): Id[] => {
    let all = kids.get(block);
    if (all === undefined) kids.set(block, all = [...new Set(block.ids.flatMap((id) => childrenOf.get(id) ?? []))].sort((a, b) => age(a) - age(b) || a - b));
    return all;
  };
  const down = (block: Block): void => {
    if (seen.has(block)) return;
    put(block);
    for (const id of kidsOf(block)) down(blockOf.get(id)!);
  };
  const siblings = (id: Id) => [...new Set(parentsOf.get(id)!.flatMap((p) => childrenOf.get(p) ?? []))].filter((other) => other !== id && blockOf.get(other) !== blockOf.get(id)).sort((a, b) => age(a) - age(b) || a - b);
  const climbed = new Set<Block>();
  /** `side`: 0 in the middle, below 0 where all goes to the left. `middle` puts what stands under it. */
  const up = (block: Block, side: number, middle: () => void): void => {
    if (seen.has(block) || climbed.has(block)) { middle(); return; }
    climbed.add(block);
    const members = block.ids.filter((id) => parentsOf.get(id)!.length > 0 && (direct.has(id) || !block.ids.some((other) => direct.has(other))));
    const [l, r] = [members[0], members.slice(1).find((id) => blockOf.get(parentsOf.get(id)![0]!) !== blockOf.get(parentsOf.get(members[0]!)![0]!))];
    const above = (id: Id) => blockOf.get(parentsOf.get(id)![0]!)!;
    const self = () => { put(block); middle(); };
    const all = (ids: Id[]) => { for (const id of ids) down(blockOf.get(id)!); };
    if (l === undefined) { self(); return; }
    if (r === undefined) {
      const kin = siblings(l), isBefore = (id: Id) => (side === 0 ? age(id) < age(l) || (age(id) === age(l) && id < l) : side < 0);
      up(above(l), side, () => { all(kin.filter(isBefore)); self(); all(kin.filter((id) => !isBefore(id))); });
    } else if (side <= 0) {
      up(above(l), -1, () => all(siblings(l)));
      if (side < 0) { up(above(r), -1, () => all(siblings(r))); self(); }
      else { self(); up(above(r), 1, () => all(siblings(r))); }
    } else {
      self();
      up(above(l), 1, () => all(siblings(l)));
      up(above(r), 1, () => all(siblings(r)));
    }
  };
  const middle = blockOf.get(rootId)!;
  up(middle, 0, () => { for (const id of kidsOf(middle)) down(blockOf.get(id)!); });
  // Whoever has come with a branch that was opened: each beside those whose children, or parents, stand beside theirs.
  const place = (id: Id) => rows[rowOf(id)]!.flatMap((block) => block.ids).indexOf(id);
  for (let left = [...new Set(blockOf.values())].filter((b) => !seen.has(b)), n = left.length; n > 0; left = left.filter((b) => !seen.has(b)), n = left.length === n ? 0 : left.length) {
    for (const block of left) {
      const near = (b: Block, way: ReadonlyMap<Id, Id[]>) => b.ids.flatMap((id) => way.get(id) ?? []).filter((id) => seen.has(blockOf.get(id)!)).map(place);
      const way = [childrenOf, parentsOf].find((one) => near(block, one).length > 0);
      if (way === undefined) continue;
      const at = mean(near(block, way)), row = rows[block.row]!;
      const next = row.findIndex((other) => { const its = near(other, way); return its.length > 0 && mean(its) > at; });
      seen.add(block);
      row.splice(next === -1 ? row.length : next, 0, block);
    }
  }
  for (const block of new Set(blockOf.values())) if (!seen.has(block)) put(block);

  // ---- How far from one another
  const offset = (block: Block, id: Id) => block.ids.indexOf(id) * (size.width + size.couple) + size.width / 2 - block.wide / 2;
  const centre = (id: Id) => { const block = blockOf.get(id)!; return block.x + offset(block, id); };
  const over = (id: Id) => mean(parentsOf.get(id)!.map(centre));
  const isInLine = (block: Block) => block.ids.some((id) => direct.has(id));
  const ancestors = new Set(upwards);
  const isRoomy = rows.every((row) => row.reduce((sum, { wide }) => sum + wide + size.gap, -size.gap) <= room);
  const line = (row: Block[], wantedOf: (block: Block) => number | null) => {
    const wanted = row.map((block) => wantedOf(block) ?? block.x);
    const places = settle(wanted, row.slice(1).map((block, i) => (row[i]!.wide + block.wide) / 2 + size.gap), row.map((block) => (block === middle ? 1e6 : isInLine(block) ? 60 : 1)),
      isRoomy ? [(row[0]!.wide - room) / 2, (room - row.at(-1)!.wide) / 2] : null);
    row.forEach((block, i) => { block.x = places[i]!; });
  };
  const fromParents = (block: Block): number | null => {
    if (block === middle) return 0;
    const known = block.ids.filter((id) => parentsOf.get(id)!.length > 0);
    return known.length === 0 ? null : mean(known.map((id) => over(id) - offset(block, id)));
  };
  const fromChildren = (block: Block): number | null => {
    if (block === middle) return 0;
    let all = kidsOf(block);
    if (all.length === 0) return null;
    // The direct line goes straight up, whatever brothers and sisters there are.
    if (block.ids.some((id) => ancestors.has(id))) all = all.filter((id) => ancestors.has(id));
    let [lo, hi] = [Infinity, -Infinity];
    for (const id of all) { const x = centre(id); lo = Math.min(lo, x); hi = Math.max(hi, x); }
    return (lo + hi) / 2 - mean(parentsOf.get(all[0]!)!.map((id) => offset(block, id)));
  };
  for (const row of rows) { let x = 0; for (const block of row) { block.x = x + block.wide / 2; x += block.wide + size.gap; } }
  for (let turn = 0; turn < 6; turn++) {
    for (let i = middle.row; i >= 0; i--) line(rows[i]!, fromChildren);
    for (const row of rows) line(row, (block) => (block.row < middle.row && isInLine(block) ? fromChildren(block) : fromParents(block)));
    for (let i = rows.length - 1; i > middle.row; i--) line(rows[i]!, (block) => { const [a, b] = [fromParents(block), fromChildren(block)]; return a === null ? b : b === null ? a : (a + b) / 2; });
  }
  const left = Math.min(...rows.flatMap((row) => row.map((b) => b.x - b.wide / 2)), 0), right = Math.max(...rows.flatMap((row) => row.map((b) => b.x + b.wide / 2)));

  const xOf = (id: Id) => Math.round(centre(id) - left), yOf = (row: number) => row * (size.height + size.row);
  const people = rows.flatMap((row) => row.flatMap((block) => block.ids.map((id): Placed => ({ node: byId.get(id)!, x: xOf(id) - size.width / 2, y: yOf(block.row), isDirect: direct.has(id) }))));
  return {
    people, lines: linesOf(), width: Math.ceil(right - left), height: rows.length * size.height + (rows.length - 1) * size.row,
    rows: rows.map((row) => row.flatMap((block) => block.ids)), parentsOf, childrenOf,
  };

  // ---- What joins them
  function linesOf(): Line[] {
    const all: Line[] = [];
    const drawn = new Set<string>();
    for (const { id, partners } of nodes) for (const other of partners) {
      const key = [id, other].sort((a, b) => a - b).join();
      if (drawn.has(key) || !byId.has(other) || blockOf.get(other) !== blockOf.get(id)) continue;
      drawn.add(key);
      const [a, b] = [xOf(id), xOf(other)].sort((x, y) => x - y), y = yOf(rowOf(id)) + size.height / 2;
      all.push({ d: `M${a! + size.width / 2} ${y}H${b! - size.width / 2}`, isDirect: direct.has(id) && direct.has(other) });
    }
    const families = new Map<string, { parents: Id[]; kids: Id[] }>();
    for (const [id, parents] of parentsOf) {
      if (parents.length === 0) continue;
      const key = [...parents].sort((a, b) => a - b).join(), one = families.get(key) ?? { parents, kids: [] };
      one.kids.push(id);
      families.set(key, one);
    }
    /** How far to the right each height between two rows is taken: lines of different families never lie on one another. */
    const taken = new Map<number, number[]>();
    const spans = [...families.values()].map(({ parents, kids }) => {
      const xs = kids.map(xOf), two = parents.map(xOf), from = Math.round(mean(two));
      return { parents, kids, from, lo: Math.min(from, ...xs), hi: Math.max(from, ...xs), row: rowOf(parents[0]!), isPair: parents.length === 2 && Math.abs(two[0]! - two[1]!) <= size.width + size.couple + 1 };
    }).sort((a, b) => a.row - b.row || a.lo - b.lo);
    for (const { parents, kids, from, lo, hi, row, isPair } of spans) {
      const levels = taken.get(row) ?? [];
      taken.set(row, levels);
      let level = levels.findIndex((end) => end < lo - 4);
      if (level === -1) level = levels.length < 4 ? levels.length : levels.indexOf(Math.min(...levels));
      levels[level] = Math.max(hi, levels[level] ?? 0);
      const foot = yOf(row) + size.height, start = isPair ? foot - size.height / 2 : foot, bus = foot + Math.round(size.row * (0.32 + 0.16 * level)), next = foot + size.row;
      const path = (ids: Id[]) => ids.map((id) => `M${from} ${start}V${bus}H${xOf(id)}V${next}`).join('');
      const isLine = (id: Id) => direct.has(id) && parents.some((p) => direct.has(p));
      const [main, others] = [kids.filter(isLine), kids.filter((id) => !isLine(id))];
      if (others.length > 0) all.push({ d: path(others), isDirect: false });
      if (main.length > 0) all.push({ d: path(main), isDirect: true });
    }
    // The direct line over the others.
    return all.sort((a, b) => Number(a.isDirect) - Number(b.isDirect));
  }
}
