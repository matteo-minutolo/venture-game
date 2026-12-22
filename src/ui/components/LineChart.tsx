/** A line over time, drawn by hand: one series, one axis, and a readout under the pointer. */
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { Cents } from '../../engine/types';
import { fmtAxisMoney, fmtDate, fmtMoney } from '../../i18n/format';
import { it } from '../../i18n/it';
import { EstimateText } from './EstimateText';

export interface Point {
  dateIso: string;
  value: Cents;
}

const HEIGHT = 220;
const MARGIN = { top: 12, right: 22, bottom: 24, left: 64 };
const Y_TICKS = 4;
/** Narrowest space for a label on the time axis. */
const X_LABEL_WIDTH = 64;

/** Round values from at or below `min` to at or above `max`, zero included. */
export function niceTicks(min: number, max: number, count: number, steps = [1, 2, 2.5, 5, 10]): number[] {
  const low = Math.min(0, min);
  const high = Math.max(0, max);
  if (low === high) return [0, 1];
  const rough = (high - low) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = steps.map((m) => m * power).find((s) => s >= rough * 0.999)!;
  const from = Math.floor(low / step);
  const to = Math.ceil(high / step);
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step);
}

/** Which points get a label on the time axis, and what it says: years, or months if they are few. */
export function timeLabels(points: Point[], width: number): { index: number; text: string }[] {
  const room = Math.max(1, Math.floor(width / X_LABEL_WIDTH));
  const years = points.flatMap((p, index) =>
    p.dateIso.slice(5, 7) === '01' ? [{ index, text: p.dateIso.slice(0, 4) }] : [],
  );
  const all =
    years.length >= 3
      ? years
      : points.map((p, index) => ({ index, text: fmtDate(p.dateIso).split(' ').slice(1).join(' ') }));
  const every = Math.ceil(all.length / room);
  return all.filter((_, i) => i % every === 0);
}

/** Without 2.5, whose multiples can need three digits. */
const ROUGH_STEPS = [1, 2, 5, 10];
const toTwoDigits = (value: Cents) => Number(value.toPrecision(2));

interface Props {
  points: Point[];
  label: string;
  /** The values are only guesses: written with two digits and marked as estimates. */
  estimated?: boolean;
}

export function LineChart({ points, label, estimated = false }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const last = points.length - 1;
  const plot = {
    width: Math.max(1, width - MARGIN.left - MARGIN.right),
    height: HEIGHT - MARGIN.top - MARGIN.bottom,
  };
  const values = points.map((p) => p.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values), Y_TICKS, estimated ? ROUGH_STEPS : undefined);
  const [bottom, top] = [ticks[0]!, ticks.at(-1)!];
  const x = (i: number) => MARGIN.left + (plot.width * i) / Math.max(1, last);
  const y = (v: number) => MARGIN.top + plot.height * (1 - (v - bottom) / (top - bottom));

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join('');
  const shown = Math.min(picked ?? last, last);
  const point = points[shown]!;
  const rough = toTwoDigits(point.value);

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const left = e.clientX - e.currentTarget.getBoundingClientRect().left - MARGIN.left;
    const index = Math.round((left / plot.width) * last);
    setPicked(Math.min(last, Math.max(0, index)));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (step === 0) return;
    e.preventDefault();
    setPicked(Math.min(last, Math.max(0, shown + step)));
  };

  return (
    <div className="chart" ref={box}>
      <p className="chart-readout" aria-live={picked === null ? 'off' : 'polite'}>
        <strong className="num">
          {estimated ? <EstimateText value={{ low: rough, high: rough, exact: false }} /> : fmtMoney(point.value)}
        </strong>
        <span className="num">{fmtDate(point.dateIso)}</span>
      </p>
      <svg
        width={width}
        height={HEIGHT}
        role="group"
        tabIndex={0}
        aria-label={`${label}. ${it.company.chartHelp}`}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setPicked(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setPicked(null)}
      >
        <g className="chart-axis">
          {ticks.map((t) => (
            <g key={t}>
              <line
                className={t === 0 ? 'zero' : undefined}
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={y(t)}
                y2={y(t)}
              />
              <text x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {fmtAxisMoney(t)}
              </text>
            </g>
          ))}
          {timeLabels(points, plot.width).map(({ index, text }) => (
            <text
              key={index}
              x={x(index)}
              y={HEIGHT - 6}
              // Centred on the last point, a long label would be cut by the edge.
              textAnchor={index === last && text.length > 4 ? 'end' : 'middle'}
              dx={index === last && text.length > 4 ? MARGIN.right : 0}
            >
              {text}
            </text>
          ))}
        </g>
        <path className="chart-area" d={`${line}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} />
        <path className="chart-line" d={line} />
        {picked !== null && (
          <line className="chart-cross" x1={x(shown)} x2={x(shown)} y1={MARGIN.top} y2={MARGIN.top + plot.height} />
        )}
        <circle className="chart-dot" cx={x(shown)} cy={y(point.value)} r="4" />
      </svg>
    </div>
  );
}
