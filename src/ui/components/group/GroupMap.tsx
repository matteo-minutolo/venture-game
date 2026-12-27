/**
 * The map of a group: a box for whoever owns others, with a line for each of these, from the first holding on the left to the last on the right. One sees who has what, what of it is one's own
 * and what one decides for. It is walked with the arrows alone, and thirty companies on five levels fit in the smallest window.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent, KeyboardEvent, ReactNode } from 'react';
import type { Id } from '../../../engine/types';
import type { GroupNode, GroupView } from '../../../engine/viewTypes';
import { fmtNumber } from '../../../i18n/format';
import { groupPage as t } from '../../../i18n/groupPage';
import { fill } from '../../../i18n/it';
import { CompanyMark } from '../CompanyMark';
import { PersonFace } from '../person/Portrait';
import { columnsOf, layoutGroup, linesOf, overOf } from './groupLayout';
import type { Box, Line, Measures } from './groupLayout';
import { figureOf, partText, ruleOf, ruleText, shortOf, spokenOf, stuckIn } from './knots';
import type { Lens, Rule } from './knots';

/** With more lines than these the third level begins closed: the first two say already what there is. */
const MOST_OPEN = 44;
const FEW = 12;
const CROWN = { line: 30, stem: 14, most: 3 };

/** As wide as there is room for, so that nobody has to scroll across. */
export function measuresFor(room: number, columns: number, lines: number, isLarge: boolean): Measures {
  const gap = columns >= 5 ? 22 : 34, isRoomy = lines <= FEW;
  const width = Math.max(178, Math.min(isRoomy ? 640 : isLarge ? 440 : 380, Math.floor((room - (columns - 1) * gap) / columns)));
  return { width, gap, between: isRoomy ? 20 : 10, foot: isRoomy ? 6 : 4, ...(isRoomy ? { head: 112, line: 38 } : isLarge ? { head: 96, line: 30 } : { head: 76, line: 23 }) };
}

/** What there is room for beside each name. */
const figuresFor = (width: number, lens: Lens): Lens[] => (width >= 540 ? ['mine', 'value', 'cash', 'dividend'] : width >= 340 ? ['mine', 'value', 'cash'] : width >= 262 ? ['mine', 'value'] : [lens]);

const Seal = ({ rule }: { rule: Rule }) => <i className={`seal seal-${rule}`} aria-hidden="true" />;

/** What one has of it, and what one decides on, one under the other. */
export function TwoBars({ node }: { node: Pick<GroupNode, 'votes' | 'mine'> }) {
  return (
    <span className="two-bars" aria-hidden="true">
      <i className="bar-votes" title={t.votes}><b style={{ width: `${Math.min(1, node.votes) * 100}%` }} /></i>
      <i className="bar-money" title={t.money}><b style={{ width: `${Math.min(1, node.mine) * 100}%` }} /></i>
    </span>
  );
}

/** Who has a first holding, above it. */
function Crown({ node, meId }: { node: GroupNode; meId: Id | null }) {
  const shown = node.others.slice(0, CROWN.most);
  return (
    <>
      {shown.map(({ id, name, kind, part }) => (
        <span key={id} className={id === meId ? 'crown-one me' : 'crown-one'}>
          {kind === 'person' ? <PersonFace id={id} name={name} size="row" /> : <i className="crown-dot" />}
          <span className="crown-name">{id === meId ? t.you : kind === 'public' ? t.public : name}</span>
          <span className="num">{partText(part)}</span>
        </span>
      ))}
    </>
  );
}
const crownHeight = (node: GroupNode) => Math.min(CROWN.most, node.others.length) * CROWN.line + CROWN.stem;

export interface Move { companyId: Id; fromId: Id; toId: Id }
interface Props {
  roots: readonly Id[];
  view: Pick<GroupView, 'nodes' | 'links'>;
  meId: Id | null;
  lens: Lens;
  /** The room there is, in pixels. */
  room: number;
  here: string | null;
  onHere(key: string): void;
  onOpen(id: Id): void;
  /** A company dropped on another box; absent where nothing may be moved. */
  onMove?: ((move: Move) => void) | undefined;
  /** It has just been founded: it comes into view, and what is in it slides into its place. */
  bornId?: Id | null;
  /** Under the first column: what is in no holding. */
  loose?: { height: number; content: ReactNode } | null;
}

/** The box or the line that a key means. */
export const idOfKey = (key: string): Id => Number(key.split('-').at(-1));

function BoxHead({ box, rule, isHere, isLit, owner, onFocus, onOpen, onToggle }: {
  box: Box; rule: Rule; isHere: boolean; isLit: boolean; owner: string | null; onFocus(): void; onOpen(): void; onToggle(): void;
}) {
  const { node, isClosed } = box;
  return (
    <button
      type="button" data-key={`b-${node.id}`} className={isLit ? 'box-head lit' : 'box-head'} tabIndex={isHere ? 0 : -1} aria-current={isHere ? 'true' : undefined}
      aria-label={`${spokenOf(node, rule)}${isClosed ? `, ${t.map.open.toLocaleLowerCase('it')}` : ''}`} aria-expanded={!isClosed}
      onFocus={onFocus} onClick={(e) => e.currentTarget.focus()} onDoubleClick={onOpen}
    >
      <span className="box-name">
        <CompanyMark id={node.id} name={node.name} size="row" />
        <span title={node.name}>{node.name}</span>
        {node.listed && <i className="on-market" title={t.public} />}
      </span>
      <span className="box-rule"><Seal rule={rule} />{ruleText(node, rule)}<b className="num">{node.mine === 0 ? '' : fill(t.yours, { part: partText(node.mine) })}</b></span>
      <TwoBars node={node} />
      <span className="box-worth num">{[fill(t.worth, { value: shortOf(node.value) }), ...(node.cash === null ? [] : [fill(t.inCash, { cash: shortOf(node.cash) })])].join(' · ')}</span>
      {owner !== null && <span className="box-owner">{owner}</span>}
      {isClosed && <span className="box-more" onClick={(e) => { e.stopPropagation(); onToggle(); }} aria-hidden="true">+</span>}
    </button>
  );
}

export function GroupMap({ roots, view, meId, lens, room, here, onHere, onOpen, onMove, bornId = null, loose = null }: Props) {
  const all = useMemo(() => linesOf(view), [view]);
  const count = useMemo(() => [...all.values()].reduce((sum, lines) => sum + lines.length, 0), [all]);
  const byId = useMemo(() => new Map(view.nodes.map((node) => [node.id, node])), [view]);
  /** Those the player has closed or opened; the others as the size of the group says. */
  const [turned, setTurned] = useState<ReadonlyMap<Id, boolean>>(new Map());
  const closed = useMemo(() => new Set(view.nodes.filter(({ id, level }) => all.has(id) && (all.get(id)!.length > 0) && (turned.get(id) ?? (count > MOST_OPEN && level >= 2))).map(({ id }) => id)), [view, all, turned, count]);
  const columns = columnsOf(roots, view, closed);
  const m = useMemo(() => measuresFor(room, columns, count, window.innerWidth >= 1700), [room, columns, count]);
  const crownOf = useCallback((id: Id) => { const node = byId.get(id); return node === undefined || node.others.length === 0 ? 0 : crownHeight(node); }, [byId]);
  const placed = useMemo(() => layoutGroup(roots, view, closed, m, crownOf), [roots, view, closed, m, crownOf]);
  const stuck = useMemo(() => stuckIn(view), [view]);
  const figures = figuresFor(m.width, lens);
  const page = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const [dragged, setDragged] = useState<{ companyId: Id; fromId: Id } | null>(null);

  /** The keys of each column, from the top down. */
  const order = useMemo(() => {
    const by: string[][] = Array.from({ length: placed.columns }, () => []);
    for (const { node, lines, column } of [...placed.boxes].sort((a, b) => a.y - b.y)) by[column]!.push(`b-${node.id}`, ...lines.map(({ key }) => `l-${key}`));
    return by;
  }, [placed]);
  const keys = useMemo(() => new Set(order.flat()), [order]);
  const now = here !== null && keys.has(here) ? here : order[0]?.[0] ?? null;
  const lit = useMemo(() => (now === null ? new Set<Id>() : overOf(view, idOfKey(now))), [view, now]);

  const goTo = (key: string | undefined) => {
    if (key === undefined) return;
    moved.current = true;
    onHere(key);
  };
  useLayoutEffect(() => {
    if (!moved.current || now === null) return;
    const el = page.current?.querySelector<HTMLElement>(`[data-key="${now}"]`);
    if (el == null) return;
    moved.current = false;
    el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [now, placed]);
  const toggle = (id: Id) => { if ((all.get(id)?.length ?? 0) > 0) setTurned((was) => new Map(was).set(id, !closed.has(id))); };
  /** Down below a box that was closed somewhere else would be nowhere. */
  useEffect(() => { if (here !== null && !keys.has(here) && now !== null) onHere(now); }, [here, keys, now, onHere]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (now === null) return;
    const id = idOfKey(now), isBox = now.startsWith('b-'), column = order.find((one) => one.includes(now)) ?? [], at = column.indexOf(now);
    const box = isBox ? placed.boxes.find(({ node }) => node.id === id) : undefined;
    /** The branch that opens and closes from here: its own, or the one it is in. */
    const target = isBox || keys.has(`b-${id}`) ? id : Number(now.split('-')[1]);
    const go: Record<string, () => void> = {
      ArrowDown: () => goTo(column[at + 1]),
      ArrowUp: () => goTo(column[at - 1]),
      Home: () => goTo(order[0]?.[0]),
      End: () => goTo(order.at(-1)?.at(-1)),
      ArrowRight: () => {
        if (!isBox) goTo(keys.has(`b-${id}`) ? `b-${id}` : undefined);
        else if (closed.has(id)) toggle(id);
        else goTo(box?.lines[0] === undefined ? undefined : `l-${box.lines[0].key}`);
      },
      ArrowLeft: () => goTo(isBox ? [...keys].find((key) => key.startsWith('l-') && idOfKey(key) === id) : `b-${now.split('-')[1]}`),
      Enter: () => onOpen(id),
      '+': () => { if (closed.has(target)) toggle(target); },
      '-': () => { if (!closed.has(target)) toggle(target); },
    };
    const act = go[e.key];
    if (act === undefined) return;
    e.preventDefault();
    act();
  };

  const mayDrop = (id: Id) => dragged !== null && dragged.fromId !== id && dragged.companyId !== id && byId.get(id)?.isHolding === true && byId.get(id)?.isMine === true;
  const dropOn = (id: Id) => ({
    onDragOver: (e: DragEvent) => { if (mayDrop(id)) e.preventDefault(); },
    onDrop: (e: DragEvent) => { e.preventDefault(); if (mayDrop(id)) onMove?.({ ...dragged!, toId: id }); setDragged(null); },
  });
  const ownerText = ({ node }: Box): string | null => {
    const over = view.links.filter(({ companyId }) => companyId === node.id);
    return over.length === 0 ? null : over.length === 1 ? fill(t.map.under, { part: partText(over[0]!.part), owner: byId.get(over[0]!.ownerId)?.name ?? '' })
      : over.map(({ part, ownerId }) => `${partText(part)} ${byId.get(ownerId)?.name ?? ''}`).join(', ');
  };
  const drawLine = (line: Line) => {
    const key = `l-${line.key}`, rule = ruleOf(line.node, stuck), isHere = now === key;
    return (
      <button
        key={key} type="button" data-key={key} className={`box-line${line.opens ? ' opens' : ''}${lit.has(line.node.id) && lit.has(line.ownerId) ? ' lit' : ''}`} style={{ height: m.line }}
        tabIndex={isHere ? 0 : -1} aria-current={isHere ? 'true' : undefined} aria-label={`${spokenOf(line.node, rule)}. ${fill(t.map.under, { part: partText(line.link.part), owner: byId.get(line.ownerId)!.name })}`}
        onFocus={() => onHere(key)} onClick={(e) => e.currentTarget.focus()} onDoubleClick={() => onOpen(line.node.id)}
        draggable={onMove !== undefined && byId.get(line.ownerId)?.isMine === true} onDragStart={() => setDragged({ companyId: line.node.id, fromId: line.ownerId })} onDragEnd={() => setDragged(null)}
      >
        <Seal rule={rule} />
        <span className="line-name" title={line.node.name}>{line.node.name}{line.node.listed && <i className="on-market" />}</span>
        {figures.map((which) => <span key={which} className={`num fig fig-${which}`}>{figures.length > 1 ? figureOf(line.node, which) : figureOf(line.node, which).replace('≈ ', '')}</span>)}
      </button>
    );
  };
  return (
    <div ref={page} className={`group-map ${m.line >= 36 ? 'roomy' : 'dense'}`} role="group" aria-label={t.map.label} aria-description={t.map.help} onKeyDown={onKeyDown} data-testid="group-map">
      <div className="group-all" style={{ width: placed.width, height: Math.max(placed.height, loose === null ? 0 : placed.below + loose.height) }}>
        <svg width={placed.width} height={placed.height} aria-hidden="true">
          {[false, true].map((isLit) => placed.wires.filter(({ ownerId, companyId }) => (lit.has(ownerId) && lit.has(companyId)) === isLit)
            .map(({ d, ownerId, companyId }) => <path key={`${ownerId}-${companyId}`} d={d} className={isLit ? 'lit' : undefined} />))}
        </svg>
        {placed.boxes.map((box) => {
          const { node, x, y, height, column, lines, isClosed } = box, crown = column === 0 ? crownOf(node.id) : 0, rule = ruleOf(node, stuck), own = all.get(node.id)?.length ?? 0;
          return (
            <div key={node.id} className={`group-box rule-${rule}${lit.has(node.id) ? ' lit' : ''}${mayDrop(node.id) ? ' may-drop' : ''}${node.isHolding ? '' : ' works'}${node.id === bornId ? ' born' : ''}`} style={{ left: x, top: y, width: m.width, height }} {...dropOn(node.id)}>
              {crown > 0 && <div className="crown" style={{ top: -crown, height: crown }}><Crown node={node} meId={meId} /></div>}
              <div style={{ height: m.head }}>
                <BoxHead
                  box={box} rule={rule} isHere={now === `b-${node.id}`} isLit={lit.has(node.id)} owner={column === 0 ? null : ownerText(box)}
                  onFocus={() => onHere(`b-${node.id}`)} onOpen={() => onOpen(node.id)} onToggle={() => toggle(node.id)}
                />
              </div>
              {lines.length > 0 && figures.length > 1 && <span className="box-columns" aria-hidden="true" style={{ top: m.head - 16 }}>{figures.map((which) => <span key={which} className={`fig fig-${which}`}>{t.head[which]}</span>)}</span>}
              {lines.map(drawLine)}
              {isClosed && <span className="box-closed">{own === 1 ? t.map.closedOne : fill(t.map.closed, { n: fmtNumber(own) })}</span>}
              {own === 0 && node.isHolding && <span className="box-closed">{t.map.empty}</span>}
            </div>
          );
        })}
        {loose !== null && <div className="group-loose" style={{ top: placed.below + 8, width: m.width }}>{loose.content}</div>}
      </div>
    </div>
  );
}
