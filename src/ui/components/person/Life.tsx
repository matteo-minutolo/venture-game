/** A life, year by year: only what everybody could see. */
import type { LifeLine } from '../../../engine/viewTypes';
import { fmtNumber, fmtStars } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { personCard as t } from '../../../i18n/person';
import { Link } from '../Link';
import { Panel } from '../Panel';

const starsText = (n: number) => (n === 1 ? t.star : fill(t.stars, { n: fmtStars(n) }));

function Fact({ line: { kind, companyId, name, n }, isMine }: { line: LifeLine; isMine: boolean }) {
  const words = (isMine ? t.myLife : t.life)[kind];
  const [before, after] = words.split('{name}');
  if (after === undefined) return <>{fill(words, { n: n === undefined ? '' : kind === 'fame' ? starsText(n) : fmtNumber(n) })}</>;
  return (
    <>
      {before}
      {name === null ? t.forgotten : companyId === null ? name : <Link to="company" params={{ companyId }} className="company-link">{name}</Link>}
      {after}
    </>
  );
}

export function Life({ lines, isMine, isDead }: { lines: readonly LifeLine[]; isMine: boolean; isDead: boolean }) {
  const years = [...new Set(lines.map(({ year }) => year))];
  // To be born, and to die, is no story yet.
  const isKnown = lines.some(({ kind }) => kind !== 'born' && kind !== 'died');
  return (
    <Panel title={isMine ? t.lifeTitleMine : t.lifeTitle} className="life" testId="person-story">
      {lines.length > 0 && (
        <ol className="life-years">
          {years.map((year) => (
            <li key={year}>
              <span className="life-year num">{year}</span>
              <ul>
                {lines.filter((line) => line.year === year).map((line, i) => <li key={i}><Fact line={line} isMine={isMine} /></li>)}
              </ul>
            </li>
          ))}
        </ol>
      )}
      {!isKnown && <p className="quiet">{isMine ? t.lifeUnknownMine : isDead ? t.lifeUnknownDead : t.lifeUnknown}</p>}
    </Panel>
  );
}
