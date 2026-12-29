/** A table of any length: only the rows in view exist, and only those near it are fetched. */
import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { fill, it } from '../../i18n/it';
import type { KeptScroll } from '../store';
import { useKeptScroll } from '../useKeptScroll';

const ROW_HEIGHT = 34;
/** For rows with sentences in them. */
const TALL_ROW_HEIGHT = 58;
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
  /** Set apart from the others. */
  isMarked?(row: Row): boolean;
  /** `tall`: with room for a few lines of text; `dense`: with less room between many columns; `packed`: with the least. */
  layout?: 'tall' | 'dense' | 'packed';
  /** Where neither of the usual heights would do. */
  rowHeight?: number;
  /** Marks each row for the tests in a browser. */
  rowTestId?: string;
  /** Tells which row is the first in view. */
  onScrollTo?(first: number): void;
  /** Tells one choice of rows from another; the table goes back to its top when it changes. */
  rowsKey?: string;
  /** Where the table was left, and how to remember it. */
  scroll?: KeptScroll;
  onLeave?(scroll: KeptScroll): void;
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
  const { label, columns, total, rowAt, sort, onSort, onOpen, onScrollTo } = props;
  const { rowsKey = '', scroll, onLeave, rowTestId, isMarked, layout, rowHeight } = props;
  const scroller = useRef<HTMLDivElement>(null);
  /** Rows may change under the pointer between press and release: the one pressed counts. */
  const pressed = useRef<Row | undefined>(undefined);
  const initialScroll = useKeptScroll(scroller, rowsKey, scroll, onLeave);
  const virtual = useVirtualizer({
    count: total,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowHeight ?? (layout === 'tall' ? TALL_ROW_HEIGHT : ROW_HEIGHT),
    initialOffset: initialScroll,
    paddingStart: HEADER_HEIGHT,
    scrollPaddingStart: HEADER_HEIGHT,
    overscan: 8,
  });

  // In this order: the first call brings the range up to date.
  const items = virtual.getVirtualItems();
  const first = virtual.range?.startIndex ?? 0;
  useEffect(() => onScrollTo?.(first), [first, onScrollTo]);

  const grid = { gridTemplateColumns: columns.map((c) => c.width).join(' ') };
  const tableClass = ['table', onOpen && 'clickable', layout].filter(Boolean).join(' ');
  return (
    <div className="table-scroll" ref={scroller} tabIndex={0} role="region" aria-label={label}>
      <div
        role="table"
        aria-label={label}
        aria-rowcount={total + 1}
        className={tableClass}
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
        {items.map(({ index, start, size }) => {
          const row = rowAt(index);
          const rowClass = row === undefined ? 'table-row loading' : 'table-row';
          return (
            <div
              key={index}
              role="row"
              aria-rowindex={index + 2}
              data-index={index}
              data-testid={row === undefined ? undefined : rowTestId}
              className={row !== undefined && isMarked?.(row) ? `${rowClass} mine` : rowClass}
              style={{ ...grid, height: size, transform: `translateY(${start}px)` }}
              onPointerDown={() => (pressed.current = row)}
              onClick={() => {
                if (pressed.current !== undefined) onOpen?.(pressed.current);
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
