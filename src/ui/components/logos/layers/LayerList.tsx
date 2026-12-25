/** The elements of the logo, the front one first. */
import { useLayoutEffect, useRef } from 'react';
import { fill } from '../../../../i18n/it';
import { drawingName, logoEditorIt } from '../../../../i18n/logoEditor.it';
import { ELEMENTS_MAX, type Element, type LayeredLogo } from '../../../../logos/v2/model';
import { LayeredMark } from '../LayeredMark';
import { Icon } from './Icon';

const t = logoEditorIt.layers;

export const nameOf = (e: Element) => (e.kind === 'text' ? fill(t.textName, { text: e.text }) : drawingName(e.kind, e.id));

/** One element alone, upright and as large as its tile. */
const alone = (e: Element): LayeredLogo => ({
  style: 'x', width: 100,
  elements: [{ ...e, hidden: false, x: 50, y: 50, size: e.kind === 'text' ? 40 : 92, ...(e.kind === 'text' ? { text: [...e.text][0] ?? '', arc: undefined, laced: false } : {}) }],
});

interface Props {
  logo: LayeredLogo;
  selected: number | null;
  onSelect(index: number): void;
  onHide(index: number): void;
  onMove(index: number, by: 1 | -1): void;
  onRemove(index: number): void;
}

export function LayerList({ logo, selected, onSelect, onHide, onMove, onRemove }: Props) {
  const last = logo.elements.length - 1;
  const section = useRef<HTMLElement>(null);
  /** The row, from the top, whose element was just removed with its button. */
  const gone = useRef<number | null>(null);
  // The button that was pressed is gone: the keyboard goes on from the row that took its place.
  useLayoutEffect(() => {
    if (gone.current === null) return;
    const rows = section.current?.querySelectorAll<HTMLButtonElement>('li button:last-child') ?? [];
    (rows[Math.min(gone.current, rows.length - 1)] ?? section.current)?.focus();
    gone.current = null;
  }, [logo]);
  return (
    <section className="layer-list" ref={section} tabIndex={-1}>
      <h3>{t.title} <span className="quiet num">{fill(t.count, { n: String(logo.elements.length), max: String(ELEMENTS_MAX) })}</span></h3>
      {logo.elements.length === 0 ? <p className="quiet">{t.empty}</p> : (
        <ol>
          {logo.elements.map((e, i) => ({ e, i })).reverse().map(({ e, i }) => {
            const name = nameOf(e);
            return (
              <li key={i} className={i === selected ? 'on' : undefined}>
                <button type="button" className="layer-icon" aria-label={fill(e.hidden === true ? t.show : t.hide, { name })} aria-pressed={e.hidden !== true} onClick={() => onHide(i)}>
                  <Icon name={e.hidden === true ? 'hidden' : 'shown'} />
                </button>
                <button type="button" className="layer-name" aria-current={i === selected} aria-label={fill(t.select, { name })} onClick={() => onSelect(i)}>
                  <LayeredMark logo={alone(e)} size={20} whole />
                  <span>{name}</span>
                </button>
                <button type="button" className="layer-icon" aria-label={fill(t.up, { name })} disabled={i === last} onClick={() => onMove(i, 1)}><Icon name="up" /></button>
                <button type="button" className="layer-icon" aria-label={fill(t.down, { name })} disabled={i === 0} onClick={() => onMove(i, -1)}><Icon name="down" /></button>
                <button type="button" className="layer-icon" aria-label={fill(t.remove, { name })} onClick={() => { gone.current = last - i; onRemove(i); }}><Icon name="remove" /></button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
