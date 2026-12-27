/** The days of a family that one remembers, large, with the face, as what happens in the life of the player: there is nothing to choose, only to read. */
import { useEffect, useId, useRef } from 'react';
import type { Id } from '../../../engine/types';
import type { GreatDayView } from '../../../engine/viewTypes';
import { fmtDate } from '../../../i18n/format';
import { greatDays as t, greatDayText } from '../../../i18n/greatDays';
import { useStore } from '../../store';
import { Link } from '../Link';
import { FamilyMark } from '../person/FamilyMark';
import { PersonFace } from '../person/Portrait';
import { nameOf } from './words';

function GreatDay({ day, meId, mySex, isNew }: { day: GreatDayView; meId: Id; mySex: 'm' | 'f'; isNew: boolean }) {
  const place = useRef<HTMLElement>(null);
  // Of what they have just done themselves the button is gone: the keyboard, and the eye, go here.
  useEffect(() => {
    if (!isNew) return;
    place.current?.focus();
    place.current?.scrollIntoView?.({ block: 'nearest' });
  }, [isNew]);
  const close = useStore((s) => s.closeDay), id = useId();
  const { kind, person, other, dateIso, newsId } = day, { title, text } = greatDayText(day, mySex), isDeath = kind === 'death';
  return (
    <article ref={place} tabIndex={-1} className={`great-day great-${kind}`} data-testid="great-day" aria-labelledby={id}>
      <div className="great-faces">
        {kind === 'greatHouse' && day.house !== undefined && <FamilyMark id={day.house.familyId} name={day.house.name} size={96} />}
        {kind === 'myWedding' && <PersonFace id={meId} name="" size="page" />}
        <PersonFace id={person.id} name={nameOf(person)} size="page" dead={isDeath} />
        {kind === 'childWedding' && other !== null && <PersonFace id={other.id} name={nameOf(other)} size="page" />}
      </div>
      <div className="great-told">
        <p className="quiet num">{fmtDate(dateIso)}</p>
        <h2 id={id}>{title}</h2>
        {text !== null && <p>{text}</p>}
        <div className="family-actions">
          <button type="button" className={isDeath ? 'control' : 'primary'} onClick={() => close(newsId)}>{t.close}</button>
          {kind === 'greatHouse' && day.house !== undefined ? <Link to="family" params={{ houseId: day.house.familyId }} className="control" onFollow={() => close(newsId)}>{t.houses}</Link> : <Link to="person" params={{ personId: person.id }} className="control">{t.card}</Link>}
        </div>
      </div>
    </article>
  );
}

export function GreatDays({ days, meId, mySex }: { days: readonly GreatDayView[]; meId: Id; mySex: 'm' | 'f' }) {
  const closed = useStore((s) => s.closedDays);
  const fresh = days.filter(({ newsId }) => !closed.includes(newsId));
  /** Those that were there when the page was opened. */
  const known = useRef<ReadonlySet<Id>>(new Set(days.map(({ newsId }) => newsId)));
  return fresh.length === 0 ? null : <section className="great-days" role="status" aria-label={t.label}>{fresh.map((day) => <GreatDay key={day.newsId} isNew={!known.current.has(day.newsId)} day={day} meId={meId} mySex={mySex} />)}</section>;
}
