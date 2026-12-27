/**
 * Where the boxes of a group go: a box is a company that owns others, with a line for each of these; the first level on the left, and each box to the right of whoever has a
 * part of it. What works alone is a line and no box, so that thirty companies on five levels fit in a window.
 */
import type { Id } from '../../../engine/types';
import type { GroupLink, GroupNode, GroupView } from '../../../engine/viewTypes';

/** A line in a box: a company, and the part of it that the box has. */
export interface Line { key: string; ownerId: Id; node: GroupNode; link: GroupLink; /** There if it has a box of its own. */ opens: boolean }
export interface Box { node: GroupNode; lines: Line[]; x: number; y: number; height: number; column: number; isClosed: boolean }
/** From the line of the one to the box of the other. */
export interface Wire { ownerId: Id; companyId: Id; d: string }
export interface Measures { width: number; gap: number; head: number; line: number; foot: number; between: number }
export interface Placed { boxes: Box[]; wires: Wire[]; width: number; height: number; columns: number; /** Where the first column is free again. */ below: number }

const middle = ({ value: { low, high } }: GroupNode): number => low + high;

/** What each has directly under it: holdings first, for their lines lead on, and then by worth. */
export function linesOf({ nodes, links }: Pick<GroupView, 'nodes' | 'links'>): Map<Id, Line[]> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const owners = new Set(links.map(({ ownerId }) => ownerId));
  const of = new Map<Id, Line[]>(nodes.filter(({ id, isHolding }) => isHolding || owners.has(id)).map(({ id }) => [id, []]));
  for (const link of links) {
    const node = byId.get(link.companyId);
    if (node !== undefined) of.get(link.ownerId)?.push({ key: `${link.ownerId}-${link.companyId}`, ownerId: link.ownerId, node, link, opens: of.has(link.companyId) });
  }
  for (const lines of of.values()) lines.sort((a, b) => Number(b.opens) - Number(a.opens) || middle(b.node) - middle(a.node) || a.node.id - b.node.id);
  return of;
}

/** The boxes that are on show: the first ones, and what hangs from a box that is not closed. */
function shownOf(roots: readonly Id[], lines: ReadonlyMap<Id, Line[]>, closed: ReadonlySet<Id>): Map<Id, number> {
  const columns = new Map<Id, number>();
  const visit = (id: Id, column: number, over: readonly Id[]): void => {
    // Nobody is under themself, but a page that hangs is worse than one that says less.
    if (over.includes(id) || (columns.get(id) ?? -1) >= column) return;
    columns.set(id, column);
    if (!closed.has(id)) for (const line of lines.get(id) ?? []) if (line.opens) visit(line.node.id, column + 1, [...over, id]);
  };
  for (const id of roots) visit(id, 0, []);
  return columns;
}

export const columnsOf = (roots: readonly Id[], view: Pick<GroupView, 'nodes' | 'links'>, closed: ReadonlySet<Id>): number =>
  Math.max(0, ...shownOf(roots, linesOf(view), closed).values()) + 1;

/** `crownOf`: how much is to be left above a box of the first column, for who has it. */
export function layoutGroup(roots: readonly Id[], view: Pick<GroupView, 'nodes' | 'links'>, closed: ReadonlySet<Id>, m: Measures, crownOf: (id: Id) => number = () => 0): Placed {
  const byId = new Map(view.nodes.map((node) => [node.id, node])), lines = linesOf(view);
  const columns = shownOf(roots, lines, closed);
  const free: number[] = [], boxes = new Map<Id, Box>();
  const place = (id: Id, from: number): void => {
    const column = columns.get(id), node = byId.get(id);
    if (column === undefined || node === undefined || boxes.has(id)) return;
    const isClosed = closed.has(id), own = lines.get(id) ?? [], shown = isClosed ? [] : own;
    const y = Math.max(from, free[column] ?? 0) + (column === 0 ? crownOf(id) : 0), height = m.head + shown.length * m.line + (shown.length > 0 ? m.foot : m.line);
    boxes.set(id, { node, lines: shown, x: column * (m.width + m.gap), y, height, column, isClosed });
    free[column] = y + height + m.between;
    // Of one that hangs from several, the deepest calls it. The room over a first box, for who has it, is not left empty beside it.
    for (const { node: under, opens } of shown) if (opens && columns.get(under.id) === column + 1) place(under.id, y - (column === 0 ? crownOf(id) : 0));
  };
  for (const id of roots) place(id, 0);
  for (const [id] of columns) place(id, 0);
  const all = [...boxes.values()];
  const wires = all.flatMap((box) => box.lines.flatMap((line, i): Wire[] => {
    const to = line.opens ? boxes.get(line.node.id) : undefined;
    if (to === undefined) return [];
    const [x1, y1, x2, y2] = [box.x + m.width, box.y + m.head + (i + 0.5) * m.line, to.x, to.y + Math.min(20, m.head / 2)];
    // Where the way down is long, just before the box: so those that go to different boxes do not run one over the other.
    const bend = x2 - m.gap / 2, r = Math.min(6, Math.abs(y2 - y1) / 2, m.gap / 2), way = y2 > y1 ? 1 : -1;
    const d = Math.abs(y2 - y1) < 1 ? `M${x1} ${y1}H${x2}` : `M${x1} ${y1}H${bend - r}Q${bend} ${y1} ${bend} ${y1 + way * r}V${y2 - way * r}Q${bend} ${y2} ${bend + r} ${y2}H${x2}`;
    return [{ ownerId: box.node.id, companyId: line.node.id, d }];
  }));
  const count = Math.max(0, ...all.map(({ column }) => column)) + 1;
  return { boxes: all, wires, columns: count, width: count * m.width + (count - 1) * m.gap, height: Math.max(0, ...all.map(({ y, height }) => y + height)), below: free[0] ?? 0 };
}

/** Whoever has a part of it, up to the top, itself included: what is lit when one looks at it. */
export function overOf({ links }: Pick<GroupView, 'links'>, id: Id): Set<Id> {
  const over = new Set([id]);
  for (const one of over) for (const { ownerId, companyId } of links) if (companyId === one) over.add(ownerId);
  return over;
}

/** Several groups as one, each company once: those of who has more than one holding at the top. */
export function joinGroups(groups: readonly GroupView[]): Pick<GroupView, 'nodes' | 'links'> {
  const nodes = new Map(groups.flatMap((one) => one.nodes).map((node) => [node.id, node]));
  const links = new Map(groups.flatMap((one) => one.links).map((link) => [`${link.ownerId}-${link.companyId}`, link]));
  return { nodes: [...nodes.values()], links: [...links.values()] };
}
