/** The logo as it is, with what is needed to take hold of its elements laid over it. */
import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { boundsOf } from '../../../../logos/v2/bounds';
import { textParts } from '../../../../logos/v2/letters';
import { drawingOf } from '../../../../logos/v2/library';
import type { Element, LayeredLogo } from '../../../../logos/v2/model';
import { renderLogo } from '../../../../logos/v2/render';
import { useDrawings } from '../useDrawings';
import { settle, snap, type Guide } from './geometry';
import { GESTURE } from './useHistory';

/** Width and height in the page before they are measured, as in `layers.css`: handles are drawn the same whatever the width of the logo. */
const CANVAS: readonly [number, number] = [440, 408];
/** Room around the field, so that handles at its edge can be reached. */
const MARGIN = 13;
/** Pixels the pointer moves before a press becomes a drag. */
const STILL = 3;
const SNAP_PX = 6;
/** Shading made of hundreds of lines: what lies under it is taken hold of instead. */
const HEAVY = 5000;

const placeOf = (e: Element) => {
  const s = e.size / 100;
  return `translate(${e.x} ${e.y}) rotate(${e.turn ?? 0}) scale(${s * (e.mirror === true ? -1 : 1)} ${s * (e.kind === 'text' ? 1 : e.stretch ?? 1)})${e.kind === 'text' ? '' : ' translate(-50 -50)'}`;
};

/** What can be pressed of one element, unseen, part by part. */
const Hold = memo(function Hold({ element, index }: { element: Element; index: number; isReady: boolean }) {
  if (element.hidden === true) return null;
  const parts = element.kind === 'text'
    ? textParts(element).map((l, i) => <path key={i} data-index={index} data-part={l.part.c} transform={`translate(${l.x} ${l.y}) rotate(${l.turn})`} d={`M-6 -8H${l.width + 6}V108H-6Z`} />)
    : drawingOf(element).map((p, i) => (p.cut === true || (p.fine === true && p.d.length > HEAVY) || p.d.length > HEAVY * 3 ? null : (
      <path key={i} data-index={index} data-part={Math.min(p.c, element.colours.length - 1)} d={p.d} strokeWidth={p.line === undefined ? 0 : Math.max(p.line, 700 / element.size)} style={{ pointerEvents: p.line === undefined ? 'fill' : 'stroke' }} />
    )));
  return <g transform={placeOf(element)}>{parts}</g>;
});

/** The outline of one part, for as long as its colour is being looked at. */
function Flash({ element, part }: { element: Element; part: number }) {
  const outlines = element.kind === 'text'
    ? textParts(element).filter((l) => l.part.c === part).map((l, i) => <path key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.turn})`} d={l.part.d} />)
    : drawingOf(element).filter((p) => p.cut !== true && p.c === part && p.d.length < HEAVY).slice(0, 40).map((p, i) => <path key={i} d={p.d} />);
  return <g className="canvas-flash" transform={placeOf(element)}>{outlines}</g>;
}

type Gesture = { mode: 'move' | 'size' | 'turn'; index: number; from: Element; x: number; y: number; px: number; py: number; moved: boolean; id: number };

interface Props {
  logo: LayeredLogo;
  selected: number | null;
  /** The part whose colour is being chosen. */
  flash: number | null;
  label: string;
  emptyText: string;
  onSelect(index: number | null, part?: number): void;
  onChange(index: number, element: Element, tag: string): void;
  onKeyDown(e: KeyboardEvent): void;
}

export function LogoCanvas({ logo, selected, flash, label, emptyText, onSelect, onChange, onKeyDown }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const gestures = useRef(0);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [canvas, setCanvas] = useState(CANVAS);
  useLayoutEffect(() => {
    const measure = () => { const { width = 0, height = 0 } = svg.current?.getBoundingClientRect() ?? {}; if (width > 0) setCanvas([width, height]); };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  const isReady = useDrawings(logo);
  // Made again when the drawings it waited for have come.
  const body = useMemo(() => (isReady ? renderLogo(logo).body : ''), [logo, isReady]);
  const [wide, tall] = [logo.width + 2 * MARGIN, 100 + 2 * MARGIN];

  /** Pixels for one measure of the field. */
  const scale = () => {
    const box = svg.current?.getBoundingClientRect();
    return box === undefined || box.width === 0 ? 1 : Math.min(box.width / wide, box.height / tall);
  };
  const at = (e: PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    const s = scale();
    return { x: (e.clientX - box.left - box.width / 2) / s + logo.width / 2, y: (e.clientY - box.top - box.height / 2) / s + 50 };
  };
  const start = (e: PointerEvent, mode: Gesture['mode'], index: number) => {
    e.stopPropagation();
    svg.current?.focus();
    // Kept even when the pointer leaves the drawing.
    svg.current?.setPointerCapture?.(e.pointerId);
    gesture.current = { mode, index, from: logo.elements[index]!, ...at(e), px: e.clientX, py: e.clientY, moved: false, id: ++gestures.current };
  };
  const press = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const { index, part } = (e.target as SVGElement).dataset;
    if (index === undefined) { onSelect(null); return; }
    onSelect(Number(index), Number(part));
    start(e, 'move', Number(index));
  };
  const drag = (e: PointerEvent) => {
    const g = gesture.current;
    if (g === null) return;
    if (!g.moved && Math.hypot(e.clientX - g.px, e.clientY - g.py) < STILL) return;
    g.moved = true;
    const { x, y } = at(e);
    const { from } = g;
    let next: Element;
    let lines: Guide[] = [];
    if (g.mode === 'move') {
      next = { ...from, x: from.x + x - g.x, y: from.y + y - g.y };
      if (!e.altKey) ({ element: next, guides: lines } = snap(logo, g.index, next, SNAP_PX / scale()));
    } else if (g.mode === 'size') {
      next = { ...from, size: (from.size * Math.hypot(x - from.x, y - from.y)) / Math.max(1, Math.hypot(g.x - from.x, g.y - from.y)) };
    } else {
      const turned = (from.turn ?? 0) + ((Math.atan2(y - from.y, x - from.x) - Math.atan2(g.y - from.y, g.x - from.x)) * 180) / Math.PI;
      const step = Math.round(turned / 15) * 15;
      next = { ...from, turn: !e.altKey && Math.abs(turned - step) < 4 ? step : turned };
    }
    setGuides(lines);
    onChange(g.index, settle(next, logo.width), `${GESTURE}${g.id}`);
  };
  const end = () => {
    gesture.current = null;
    setGuides([]);
  };

  const chosen = selected === null ? undefined : logo.elements[selected];
  const px = Math.max(wide / canvas[0], tall / canvas[1]);
  const box = chosen === undefined ? null : boundsOf({ ...chosen, turn: 0 });
  return (
    <svg
      ref={svg}
      className="logo-canvas"
      role="application"
      aria-label={label}
      tabIndex={0}
      viewBox={`${-MARGIN} ${-MARGIN} ${wide} ${tall}`}
      onPointerDown={press}
      onPointerMove={drag}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={(e) => {
        // What is held must stay where it is in the list until it is let go.
        if (gesture.current === null) onKeyDown(e);
        else { e.preventDefault(); e.stopPropagation(); }
      }}
    >
      <rect className="canvas-field" width={logo.width} height={100} />
      {/* Made by `renderLogo` out of numbers, colours that were checked and the drawings of the program: nothing typed gets in. */}
      <g pointerEvents="none" dangerouslySetInnerHTML={{ __html: body }} />
      {logo.elements.length === 0 && <text className="canvas-empty" x={logo.width / 2} y={50}>{emptyText}</text>}
      <g className="canvas-hold">{logo.elements.map((e, i) => <Hold key={i} element={e} index={i} isReady={isReady} />)}</g>
      {chosen !== undefined && flash !== null && chosen.hidden !== true && <Flash element={chosen} part={flash} />}
      {guides.map((g) => (
        <path key={`${g.axis}${g.at}`} className="canvas-guide" d={g.axis === 'x' ? `M${g.at} ${-MARGIN}V${100 + MARGIN}` : `M${-MARGIN} ${g.at}H${logo.width + MARGIN}`} />
      ))}
      {chosen !== undefined && selected !== null && box !== null && (
        <g transform={`rotate(${chosen.turn ?? 0} ${chosen.x} ${chosen.y})`} className="canvas-box">
          <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} />
          <path d={`M${box[0] + box[2] / 2} ${box[1]}v${-16 * px}`} />
          <circle data-handle="turn" cx={box[0] + box[2] / 2} cy={box[1] - 18 * px} r={6 * px} onPointerDown={(e) => start(e, 'turn', selected)} />
          {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => (
            <rect
              key={`${i}${j}`}
              data-handle="size"
              className={i === j ? 'falling' : 'rising'}
              x={box[0] + box[2] * i! - 5 * px}
              y={box[1] + box[3] * j! - 5 * px}
              width={10 * px}
              height={10 * px}
              onPointerDown={(e) => start(e, 'size', selected)}
            />
          ))}
        </g>
      )}
    </svg>
  );
}
