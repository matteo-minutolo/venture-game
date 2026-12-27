/**
 * The family tree of anybody: one generation a row, the direct line in the middle. It is walked with the arrows alone: to the sides, up to the parents, down to the children; a branch opens when
 * one goes there. Only what is on show is drawn, so that five hundred people open as fast as five.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { Id } from '../../../engine/types';
import type { TreeNode, TreeView } from '../../../engine/viewTypes';
import { relationWord } from '../../../i18n/family';
import { familyPage } from '../../../i18n/familyPage';
import { fill, it } from '../../../i18n/it';
import { useSimQuery } from '../../useSimQuery';
import { Link } from '../Link';
import { PersonFace } from '../person/Portrait';
import { layoutTree } from './treeLayout';
import type { Placed, Sizes } from './treeLayout';

const t = familyPage.tree;
/** As many as the game gives at once. */
const GENERATIONS = 4;
const SMALL: Sizes = { width: 154, height: 72, couple: 10, gap: 14, row: 46 }, LARGE: Sizes = { width: 200, height: 96, couple: 12, gap: 20, row: 60 };
/** Around what is seen, so much more is ready. */
const MARGIN = 240, PAD = 16;
/** No window shows more rows than these. */
const MOST_SEEN = 8;
const isLarge = () => window.innerWidth >= 1700;

export const livedText = ({ bornYear, diedYear, sex }: Pick<TreeNode, 'bornYear' | 'diedYear' | 'sex'>): string =>
  (diedYear !== null ? (bornYear === null ? fill(t.dead[sex], { year: String(diedYear) }) : fill(t.lived, { born: String(bornYear), died: String(diedYear) })) : bornYear === null ? '' : fill(t.bornIn[sex], { year: String(bornYear) }));
const relationText = ({ relation, sex }: TreeNode): string => (relation === null ? '' : relation === 'self' ? familyPage.you : relationWord(relation, sex));
/** «padre, nato nel 1952». */
const describe = (node: TreeNode): string => [relationText(node), livedText(node).toLocaleLowerCase('it')].filter((text) => text !== '').join(', ');

/** Puts the branches that were opened on the tree: whoever is there already stays where they are. */
export function joinBranches(tree: TreeView, branches: readonly TreeView[]): TreeNode[] {
  const all = new Map(tree.nodes.map((node) => [node.id, node]));
  // One may hang from another that comes later in the list.
  let left = [...branches];
  for (let isMoving = true; isMoving && left.length > 0;) {
    const ready = left.filter(({ rootId }) => all.has(rootId));
    isMoving = ready.length > 0;
    left = left.filter((branch) => !ready.includes(branch));
    for (const { rootId, nodes } of ready) {
      const by = all.get(rootId)!.generation - (nodes.find(({ id }) => id === rootId)?.generation ?? 0);
      for (const node of nodes) {
        const before = all.get(node.id);
        all.set(node.id, before === undefined ? { ...node, generation: node.generation + by }
          : { ...before, parents: [...new Set([...before.parents, ...node.parents])], partners: [...new Set([...before.partners, ...node.partners])] });
      }
    }
  }
  const opened = new Set(branches.map(({ rootId }) => rootId));
  return [...all.values()].map((node) => (opened.has(node.id) ? { ...node, hasMore: false } : node));
}

/** Asks for one branch, and hands it on. */
function Branch({ id, onKnown }: { id: Id; onKnown(id: Id, tree: TreeView | null): void }) {
  const { answer } = useSimQuery<TreeView | null>('tree', id, GENERATIONS);
  useEffect(() => { if (answer !== null) onKnown(id, answer.value); }, [answer, id, onKnown]);
  return null;
}

const Card = memo(function Card({ one: { node, x, y, isDirect }, size, isHere, hasFace, onFocus, onOpen }: { one: Placed; size: Sizes; isHere: boolean; hasFace: boolean; onFocus(id: Id): void; onOpen(id: Id): void }) {
  const isDead = node.diedYear !== null, relation = relationText(node), years = livedText(node);
  return (
    <button
      type="button" data-id={node.id} className={`tree-card${isDirect ? ' direct' : ''}${isDead ? ' dead' : ''}${node.relation === 'self' ? ' me' : ''}`} style={{ left: x, top: y, width: size.width, height: size.height }}
      tabIndex={isHere ? 0 : -1} aria-current={isHere ? 'true' : undefined} aria-label={[node.name, describe(node), ...(node.hasMore ? [t.more.toLocaleLowerCase('it')] : [])].filter((text) => text !== '').join(', ')}
      onFocus={() => onFocus(node.id)} onClick={(e) => e.currentTarget.focus()} onDoubleClick={() => onOpen(node.id)}
    >
      {hasFace ? <PersonFace id={node.id} name={node.name} size="card" dead={isDead} /> : <span className="portrait portrait-card" />}
      <span>
        <span className="tree-name" title={node.name}>{node.name}</span>
        <span className="tree-relation">{relation}</span>
        <span className="tree-years num">{years}</span>
      </span>
      {node.hasMore && <span className="tree-more" title={t.more} aria-hidden="true" />}
    </button>
  );
});

/** `isAsked`: a button has just opened it, and is gone: the keyboard goes to whom it begins with. */
export function Tree({ meId, start, isAsked = false }: { meId: Id; start?: Id | undefined; isAsked?: boolean }) {
  const [rootId, setRootId] = useState(start ?? meId);
  const [here, setHere] = useState(rootId);
  const [opened, setOpened] = useState<Id[]>([]);
  const [branches, setBranches] = useState<ReadonlyMap<Id, TreeView>>(new Map());
  const { answer, failed } = useSimQuery<TreeView | null>('tree', rootId, GENERATIONS);
  const tree = answer?.value ?? null;
  const [size, setSize] = useState(() => (isLarge() ? LARGE : SMALL));
  const nodes = useMemo(() => (tree === null ? [] : joinBranches(tree, opened.flatMap((id) => branches.get(id) ?? []))), [tree, opened, branches]);
  const [seen, setSeen] = useState({ x: 0, y: 0, width: 1300, height: 700 });
  // How wide the page is matters only to a family that could fit in it: a large one is not laid out again.
  const isSmall = nodes.length * (size.width + size.gap) <= MOST_SEEN * seen.width, room = isSmall ? seen.width - 2 * PAD : 0;
  const layout = useMemo(() => layoutTree(nodes, tree?.rootId ?? rootId, size, room), [nodes, tree, rootId, size, room]);
  const byId = useMemo(() => new Map(layout.people.map((one) => [one.node.id, one])), [layout]);
  const page = useRef<HTMLDivElement>(null);
  /** Where the arrows were asked to go before the branch was there. */
  const wanted = useRef<{ from: Id; way: 'up' | 'down' } | null>(null);
  const moved = useRef(isAsked);

  /** First the tree, then the faces: to draw the first takes longer than all the rest. */
  const [hasFaces, setFaces] = useState(false);
  const isThere = tree !== null;
  useEffect(() => {
    if (!isThere) return undefined;
    let next = requestAnimationFrame(() => { next = requestAnimationFrame(() => setFaces(true)); });
    return () => cancelAnimationFrame(next);
  }, [isThere]);

  const look = useCallback(() => {
    const el = page.current;
    if (el === null) return;
    setSize(isLarge() ? LARGE : SMALL);
    setSeen({ x: el.scrollLeft, y: el.scrollTop, width: el.clientWidth || 1300, height: el.clientHeight || 700 });
  }, []);
  useEffect(() => {
    look();
    window.addEventListener('resize', look);
    return () => window.removeEventListener('resize', look);
  }, [look, tree]);

  const show = useCallback((id: Id, isMiddle: boolean) => {
    const el = page.current, one = byId.get(id);
    if (el === null || one === undefined) return;
    const [x, y] = [one.x + PAD, one.y + PAD];
    if (isMiddle) {
      el.scrollLeft = x + size.width / 2 - el.clientWidth / 2;
      el.scrollTop = y + size.height / 2 - el.clientHeight / 2;
    } else {
      if (x < el.scrollLeft + 24) el.scrollLeft = x - 24;
      else if (x + size.width > el.scrollLeft + el.clientWidth - 24) el.scrollLeft = x + size.width - el.clientWidth + 24;
      if (y < el.scrollTop + 12) el.scrollTop = y - 12;
      else if (y + size.height > el.scrollTop + el.clientHeight - 12) el.scrollTop = y + size.height - el.clientHeight + 12;
    }
    look();
  }, [byId, size, look]);
  // The first time, and whenever the tree is of somebody else, they stand in the middle.
  const middle = useRef<string | null>(null);
  useLayoutEffect(() => {
    const key = `${tree?.rootId} ${size.width}`;
    if (tree === null || middle.current === key) return;
    middle.current = key;
    show(tree.rootId, true);
  }, [tree, size, show]);
  // The focus goes where the arrows have led; the card may only now have been drawn.
  useLayoutEffect(() => {
    if (!moved.current) return;
    show(here, false);
    const card = page.current?.querySelector<HTMLElement>(`[data-id="${here}"]`);
    if (card == null) return;
    moved.current = false;
    card.focus({ preventScroll: true });
  }, [here, seen, show]);

  const known = useCallback((id: Id, branch: TreeView | null) => {
    if (branch !== null) setBranches((all) => (all.get(id) === branch ? all : new Map(all).set(id, branch)));
  }, []);
  const goTo = useCallback((id: Id) => { moved.current = true; setHere(id); setSeen((s) => ({ ...s })); }, []);
  const { parentsOf, childrenOf, rows } = layout;
  /** To the one of the direct line, if there is one; else to the first. */
  const next = useCallback((id: Id, way: 'up' | 'down'): Id | undefined => {
    const partners = byId.get(id)?.node.partners ?? [];
    const all = way === 'up' ? parentsOf.get(id) ?? [] : childrenOf.get(id) ?? partners.flatMap((other) => childrenOf.get(other) ?? []);
    return all.find((one) => byId.get(one)?.isDirect === true) ?? all[0];
  }, [byId, parentsOf, childrenOf]);
  const open = useCallback((id: Id) => setOpened((all) => (all.includes(id) ? all : [...all, id])), []);
  useEffect(() => {
    if (wanted.current === null) return;
    const { from, way } = wanted.current, to = next(from, way);
    if (to === undefined || from !== here) return;
    wanted.current = null;
    goTo(to);
  }, [next, goTo, here]);

  const changeRoot = (id: Id) => { setRootId(id); setHere(id); setOpened([]); wanted.current = null; middle.current = null; moved.current = true; };
  const onKeyDown = (e: KeyboardEvent) => {
    const row = rows.find((ids) => ids.includes(here)) ?? [], at = row.indexOf(here);
    const way = e.key === 'ArrowUp' ? 'up' : e.key === 'ArrowDown' ? 'down' : null;
    const beside = { ArrowLeft: row[at - 1], ArrowRight: row[at + 1], Home: row[0], End: row.at(-1) }[e.key];
    if (way === null && !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const to = way === null ? beside : next(here, way);
    if (to !== undefined) goTo(to);
    else if (way !== null && byId.get(here)?.node.hasMore === true) {
      wanted.current = { from: here, way };
      open(here);
    }
  };

  if (tree === null) return failed || answer !== null ? <p className="empty">{answer === null ? it.common.failed : t.failed}</p> : null;
  const chosen = byId.get(here)?.node ?? byId.get(tree.rootId)?.node;
  const root = byId.get(tree.rootId)?.node;
  const isSeen = ({ x, y, node }: Placed) => node.id === here
    || (x + size.width > seen.x - MARGIN && x < seen.x + seen.width + MARGIN && y + size.height > seen.y - MARGIN && y < seen.y + seen.height + MARGIN);
  return (
    <section className="tree" data-testid="family-tree">
      {opened.map((id) => <Branch key={id} id={id} onKnown={known} />)}
      {rootId !== meId && root !== undefined && (
        <p className="tree-of">
          <strong>{fill(t.ownOf, { name: root.name })}</strong>
          <button type="button" className="control small" onClick={() => changeRoot(meId)}>{t.back}</button>
        </p>
      )}
      <div ref={page} className="tree-page" role="group" aria-label={t.label} onScroll={look} onKeyDown={onKeyDown}>
        <div className="tree-all" style={{ width: layout.width, height: layout.height }}>
          <svg width={layout.width} height={layout.height} aria-hidden="true">
            {layout.lines.map(({ d, isDirect }, i) => <path key={i} d={d} className={isDirect ? 'direct' : undefined} />)}
          </svg>
          {layout.people.filter(isSeen).map((one) => <Card key={one.node.id} one={one} size={size} isHere={one.node.id === (chosen?.id ?? here)} hasFace={hasFaces} onFocus={setHere} onOpen={changeRoot} />)}
        </div>
      </div>
      {chosen !== undefined && (
        <footer className="tree-foot" data-testid="tree-chosen">
          <p aria-live="polite">
            <strong>{chosen.name}</strong> <span className="quiet num">{describe(chosen)}</span>
          </p>
          <Link to="person" params={{ personId: chosen.id }} className="control">{familyPage.card}</Link>
          {chosen.id !== tree.rootId && <button type="button" className="control" onClick={() => changeRoot(chosen.id)}>{t.own}</button>}
          {chosen.hasMore && <button type="button" className="control" onClick={() => open(chosen.id)}>{t.open}</button>}
          {opened.includes(chosen.id) && <button type="button" className="control" onClick={() => setOpened(opened.filter((id) => id !== chosen.id))}>{t.close}</button>}
          <span className="quiet tree-help">{t.help}</span>
        </footer>
      )}
    </section>
  );
}
