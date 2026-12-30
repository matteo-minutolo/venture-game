/** A life, year by year: only what everybody could see. */
import { useState } from 'react';
import type { Id } from '../../../engine/types';
import type { LifeLine } from '../../../engine/viewTypes';
import { fmtMoney, fmtNumber, fmtStars } from '../../../i18n/format';
import { yourRelation } from '../../../i18n/family';
import { fill } from '../../../i18n/it';
import { lifeCardText } from '../../../i18n/lifeEvents';
import { personCard as t } from '../../../i18n/person';
import { traitText } from '../../../i18n/traits';
import { useFace } from '../../faces';
import { aboutText, courseName } from '../../studyWords';
import { Link } from '../Link';
import { Panel } from '../Panel';
import { PersonLink } from '../PersonLink';

const starsText = (n: number) => (n === 1 ? t.star : fill(t.stars, { n: fmtStars(n) }));

/** One thing that happened, in words; `isPlain`: with no links, where there is no going anywhere. */
export function LifeFact({ line: { kind, companyId, name, n, personId, post, course, trait, cardId, relation, sex: theirs, sum }, isMine, sex, isPlain = false }: { line: LifeLine; isMine: boolean; sex: 'm' | 'f'; isPlain?: boolean }) {
  const said = post !== undefined ? (isMine ? t.myLeftPost : t.leftPost)[post] : (isMine ? t.myLife : t.life)[kind], words = sum === undefined ? said : fill(said, { sum: fmtMoney(sum) });
  if (course !== undefined) return <>{fill(words, { name: `${courseName(course.courseId)}, ${aboutText(course)}` })}</>;
  if (cardId !== undefined) return <>{fill(words, { name: lifeCardText(cardId, { person: null, company: null })?.title ?? t.forgotten })}</>;
  if (trait !== undefined) return <>{fill(words, { name: traitText(trait, sex)?.name ?? '' })}</>;
  const [before, after] = (relation === undefined ? words : fill(words, { relation: yourRelation(relation, theirs ?? 'm'), n: String(n ?? '') })).split('{name}');
  if (after === undefined) return <>{fill(words, { n: n === undefined ? '' : kind === 'fame' ? starsText(n) : fmtNumber(n) })}</>;
  return (
    <>
      {before}
      {name === null ? t.forgotten : isPlain ? name : personId !== undefined ? <PersonLink id={personId} name={name} /> : companyId === null ? name : <Link to="company" params={{ companyId }}>{name}</Link>}
      {after}
    </>
  );
}

/** So many facts are shown at first, the latest: those before them when asked. */
const LATEST = 40;

export function Life({ id, lines: all, isMine, toldFrom }: { id: Id; lines: readonly LifeLine[]; isMine: boolean; toldFrom: number | null }) {
  const sex = useFace(id)?.sex ?? 'm';
  const [isOpen, setOpen] = useState(false);
  const lines = isOpen || all.length <= LATEST + 1 ? all : all.slice(-LATEST);
  const left = all.length - lines.length;
  const years = [...new Set(lines.map(({ year }) => year))];
  // To be born, and to die, is no story yet.
  const isKnown = lines.some(({ kind }) => kind !== 'born' && kind !== 'died');
  return (
    <Panel title={isMine ? t.lifeTitleMine : t.lifeTitle} className="life" testId="person-story">
      {left > 0 && <button type="button" className="plain more" onClick={() => setOpen(true)}>{fill(t.earlier, { n: fmtNumber(left) })}</button>}
      {lines.length > 0 && (
        <ol className="life-years">
          {years.map((year) => (
            <li key={year}>
              <span className="life-year num">{year}</span>
              <ul>
                {lines.filter((line) => line.year === year).map((line, i) => <li key={i}><LifeFact line={line} isMine={isMine} sex={sex} /></li>)}
              </ul>
            </li>
          ))}
        </ol>
      )}
      {toldFrom !== null && <p className="quiet">{fill(t.toldFrom, { year: String(toldFrom) })}</p>}
      {isMine ? !isKnown && <p className="quiet">{t.lifeUnknownMine}</p> : <p className="quiet">{isKnown ? t.lifeHelp : t.lifeUnknown}</p>}
    </Panel>
  );
}
