/** How the player's fame and abilities have gone, year by year: a small drawing for each, all on the same scale. */
import { useState } from 'react';
import type { PointerEvent } from 'react';
import type { CareerView } from '../../engine/viewTypes';
import { fmtStars } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { Panel } from './Panel';

const t = it.career;
const [LOWEST, HIGHEST] = [1, 5];
/** The drawing stretches to its box: only the thickness of the line does not. */
const [WIDTH, HEIGHT] = [100, 40];

interface Series {
  name: string;
  values: number[];
}

function Drawing({ series: { name, values }, years, picked, onPick }: {
  series: Series;
  years: string[];
  /** The point shown in every drawing; the last if nobody is pointing. */
  picked: number;
  onPick(index: number | null): void;
}) {
  const last = values.length - 1;
  const x = (i: number) => (WIDTH * i) / last;
  const y = (value: number) => HEIGHT * (1 - (value - LOWEST) / (HIGHEST - LOWEST));
  // A year keeps its stars until the next one is counted.
  const line = values.map((value, i) => (i === 0 ? `M0 ${y(value)}` : `H${x(i)}V${y(value)}`)).join('');
  const [first, end] = [values[0]!, values[last]!];
  const words = { name, from: fmtStars(first), to: fmtStars(end), first: years[0]!, last: years[last]! };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const part = box.width === 0 ? 0 : (e.clientX - box.left) / box.width;
    onPick(Math.min(last, Math.max(0, Math.round(part * last))));
  };
  return (
    <li>
      <p>
        <span>{name}</span>
        <strong className="num">{fmtStars(values[picked]!)}</strong>
      </p>
      <div
        role="img"
        aria-label={fill(first === end ? t.history.steady : t.history.moved, words)}
        className="growth-plot"
        onPointerMove={onPointerMove}
        onPointerLeave={() => onPick(null)}
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          {[LOWEST, 3, HIGHEST].map((stars) => (
            <line key={stars} className="growth-grid" x1="0" x2={WIDTH} y1={y(stars)} y2={y(stars)} />
          ))}
          <path className="growth-line" d={line} />
        </svg>
        <i style={{ left: `${(x(picked) / WIDTH) * 100}%`, top: `${(y(values[picked]!) / HEIGHT) * 100}%` }} />
      </div>
    </li>
  );
}

/** Of a game where abilities stand still only fame is drawn. */
export function CareerHistory({ history, grows }: Pick<CareerView, 'history'> & { grows: boolean }) {
  const [pointed, setPointed] = useState<number | null>(null);
  if (history.length < 2) {
    return (
      <Panel title={t.history.title} testId="career-history">
        <p className="quiet">{grows ? t.history.none : t.history.noneOfFame}</p>
      </Panel>
    );
  }
  const years = history.map(({ dateIso }) => dateIso.slice(0, 4));
  const last = history.length - 1;
  const picked = Math.min(pointed ?? last, last);
  const series: Series[] = [
    { name: t.fame, values: history.map(({ fameStars }) => fameStars) },
    ...(grows ? Object.values(t.ability).map((name, i) => ({ name, values: history.map(({ abilities }) => abilities[i]!) })) : []),
  ];
  return (
    <Panel
      title={t.history.title}
      className="career-history"
      testId="career-history"
      side={<span className="quiet num">{fill(t.history.year, { year: years[picked]! })}</span>}
    >
      <ul className="growth">
        {series.map((one) => (
          <Drawing key={one.name} series={one} years={years} picked={picked} onPick={setPointed} />
        ))}
      </ul>
      <p className="quiet growth-years num">{fill(t.history.scale, { first: years[0]!, last: years[last]! })}</p>
      <table className="unseen">
        <thead>
          <tr>
            <th scope="col">{t.history.column}</th>
            {series.map(({ name }) => <th key={name} scope="col">{name}</th>)}
          </tr>
        </thead>
        <tbody>
          {years.map((year, i) => (
            <tr key={history[i]!.dateIso}>
              <th scope="row">{year}</th>
              {series.map(({ name, values }) => <td key={name}>{fmtStars(values[i]!)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
