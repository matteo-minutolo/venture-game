/** A table of any length: only the rows in view exist, and only those near it are fetched. */
import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { fill, it } from '../../i18n/it';

const ROW_HEIGHT = 34;
const HEADER_HEIGHT = 34;

export interface Column<Row, By> {
  id: string;
  title: string;
  /** A track of the CSS grid. */
  width: string;
  numeric?: boolean;
  /** Clicking the title sorts by this. */
  sortBy?: By;
  cell(row: Row): ReactNode;
}

export interface Sort<By> {
  by: By;
  dir: 'asc' | 'desc';
}

interface Props<Row, By> {
  label: string;
  columns: Column<Row, By>[];
  total: number;
  /** Undefined while the row is being fetched. */
  rowAt(index: number): Row | undefined;
  sort?: Sort<By>;
  onSort?(by: By): void;
  onOpen?(row: Row): void;
  /** Tells which row is the first in view. */
  onScrollTo?(first: number): void;
  /** Where to start from, and where it was left. */
  initialScroll?: number;
  onLeave?(scrollTop: number): void;
  /** The table goes back to its top when this changes. */
  resetKey?: string;
}

/** Moves the focus between the links of the rows with the arrow keys. */
function moveFocus(e: KeyboardEvent<HTMLElement>): void {
  const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  const row = (e.target as Element).closest('[data-index]');
  if (step === 0 || row === null) return;
  const index = Number(row.getAttribute('data-index')) + step;
  e.preventDefault();
  e.currentTarget.querySelector<HTMLElement>(`[data-index="${index}"] a`)?.focus();
}

export function DataTable<Row, By extends string>(props: Props<Row, By>) {
  const { label, columns, total, rowAt, sort, onSort, onOpen, onScrollTo, resetKey } = props;
  const scroller = useRef<HTMLDivElement>(null);
  /** Rows may change under the pointer between press and release: the one pressed counts. */
  const pressed = useRef<Row | undefined>(undefined);
  const virtual = useVirtualizer({
    count: total,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_HEIGHT,
    initialOffset: props.initialScroll ?? 0,
    paddingStart: HEADER_HEIGHT,
    scrollPaddingStart: HEADER_HEIGHT,
    overscan: 8,
  });

  const first = virtual.range?.startIndex ?? 0;
  useEffect(() => onScrollTo?.(first), [first, onScrollTo]);

  const { initialScroll = 0, onLeave } = props;
  const leave = useRef(onLeave);
  leave.current = onLeave;
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element === null) return;
    element.scrollTop = initialScroll;
    return () => leave.current?.(element.scrollTop);
    // Only on the way in and out.
  }, []);

  const lastReset = useRef(resetKey);
  useEffect(() => {
    if (lastReset.current !== resetKey) scroller.current?.scrollTo(0, 0);
    lastReset.current = resetKey;
  }, [resetKey]);

  const grid = { gridTemplateColumns: columns.map((c) => c.width).join(' ') };
  return (
    <div className="table-scroll" ref={scroller}>
      <div
        role="table"
        aria-label={label}
        aria-rowcount={total + 1}
        className={onOpen ? 'table clickable' : 'table'}
        style={{ height: virtual.getTotalSize() }}
        onKeyDown={moveFocus}
      >
        <div role="row" aria-rowindex={1} className="table-head" style={grid}>
          {columns.map((c) => {
            const dir = c.sortBy !== undefined && sort?.by === c.sortBy ? sort.dir : null;
            return (
              <div
                key={c.id}
                role="columnheader"
                className={c.numeric ? 'numeric' : undefined}
                aria-sort={dir === null ? undefined : dir === 'asc' ? 'ascending' : 'descending'}
              >
                {c.sortBy === undefined ? (
                  c.title
                ) : (
                  <button
                    type="button"
                    title={fill(it.common.sortBy, { column: c.title.toLowerCase() })}
                    onClick={() => onSort?.(c.sortBy!)}
                  >
                    {c.title}
                    <svg className={dir ?? 'unsorted'} width="8" height="6" viewBox="0 0 8 6" aria-hidden="true">
                      <path d="M0 0h8L4 6z" />
                    </svg>
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {virtual.getVirtualItems().map(({ index, start }) => {
          const row = rowAt(index);
          return (
            <div
              key={index}
              role="row"
              aria-rowindex={index + 2}
              data-index={index}
              className={row === undefined ? 'table-row loading' : 'table-row'}
              style={{ ...grid, transform: `translateY(${start}px)` }}
              onPointerDown={() => (pressed.current = row)}
              onClick={() => {
                const target = pressed.current ?? row;
                if (target !== undefined) onOpen?.(target);
              }}
            >
              {columns.map((c) => (
                <div key={c.id} role="cell" className={c.numeric ? 'numeric' : undefined}>
                  {row !== undefined && c.cell(row)}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
