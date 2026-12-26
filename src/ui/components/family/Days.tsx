/** The days of the family, under what there is to do: what each is doing, whose birthday is near, and what happened last. All of it is known elsewhere in the game. */
import type { ReactNode } from 'react';
import { addMonths, isoFromDay, yearsBetween } from '../../../engine/calendar';
import { FAMILY_NEWS } from '../../../engine/types';
import type { Day, Id } from '../../../engine/types';
import type { CharacterView, ChildView, FamilyView, NewsView, PersonView } from '../../../engine/viewTypes';
import { familyPage } from '../../../i18n/familyPage';
import { fmtDate, fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useKnownFaces } from '../../faces';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { NewsLine } from '../NewsLine';
import { FacedLink } from '../PersonLink';
import { roleText } from '../RoleList';
import { nameOf } from './words';

const t = familyPage.days;
/** A birthday is near for so many days before; and so many are told at once. */
const NEAR_DAYS = 90, MOST_BIRTHDAYS = 5;
const LATEST = 6;

/** The first post, as their own card has it: of who works, nobody else says it. */
function Post({ id }: { id: Id }) {
  const person = useSimQuery<PersonView | null>('person', id).answer?.value;
  if (person == null) return null;
  const [first] = person.roles.filter(({ kind }) => kind !== 'shareholder');
  return <>{first === undefined ? t.noPost : fill(t.post, { role: roleText(first), company: first.companyName })}</>;
}

function childDoes({ upbringing, person: { id } }: ChildView): ReactNode {
  if (upbringing === null) return <Post id={id} />;
  const { studies, sinceIso, school, mentor } = upbringing;
  const what = studies !== null ? fill(t.studies, { field: it.career.schoolField[studies.field], date: fmtDate(studies.untilIso) }) : sinceIso === null ? familyPage.school.tooYoung : t.school[school];
  return mentor === null ? what : `${what} ${fill(t.mentor, { name: nameOf(mentor) })}`;
}

interface Birthday { id: Id; name: string; day: Day; turns: number }
/** The next of somebody born that day; of today, today's. */
export function nextBirthday(birthDay: Day, today: Day): Pick<Birthday, 'day' | 'turns'> {
  const age = yearsBetween(birthDay, today), last = addMonths(birthDay, 12 * age);
  return last === today && age > 0 ? { day: today, turns: age } : { day: addMonths(birthDay, 12 * (age + 1)), turns: age + 1 };
}
/** Those that are near, the first first; if none is, the first that comes. */
export function nearBirthdays(all: readonly Birthday[], today: Day): Birthday[] {
  const inOrder = [...all].sort((a, b) => a.day - b.day || a.id - b.id), near = inOrder.filter(({ day }) => day - today <= NEAR_DAYS);
  return near.length > 0 ? near.slice(0, MOST_BIRTHDAYS) : inOrder.slice(0, 1);
}
const whenText = (days: number): string => (days === 0 ? t.today : days === 1 ? t.tomorrow : fill(t.inDays, { n: fmtNumber(days) }));

function Birthdays({ people, meId }: { people: { id: Id; name: string }[]; meId: Id }) {
  const today = useStore((s) => s.header?.day);
  const faces = useKnownFaces(people.map(({ id }) => id));
  if (today === undefined) return null;
  const near = nearBirthdays(people.flatMap(({ id, name }) => {
    const known = faces.get(id);
    return known === undefined || known.look === null || known.deathDay !== null ? [] : [{ id, name, ...nextBirthday(known.birthDay, today) }];
  }), today);
  if (near.length === 0) return null;
  return (
    <section data-testid="family-birthdays">
      <h3>{t.birthdays}</h3>
      <ul className="family-days-list">
        {near.map(({ id, name, day, turns }) => (
          <li key={id}>
            <FacedLink id={id} name={name} />
            <span>{turns === 1 ? t.turnsOne : fill(id === meId ? t.turnMine : t.turns, { n: fmtNumber(turns) })}</span>
            <span className="quiet num">{fmtDate(isoFromDay(day))}, {whenText(day - today)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Happened() {
  const rows = useSimQuery<{ rows: NewsView[] }>('news', 0, LATEST, true, FAMILY_NEWS).answer?.value?.rows ?? [];
  if (rows.length === 0) return null;
  return (
    <section data-testid="family-happened">
      <h3>{t.happened}</h3>
      <ul className="family-days-list">
        {rows.map((news) => <li key={news.id}><NewsLine news={news} /> <span className="quiet num">{fmtDate(news.dateIso)}</span></li>)}
      </ul>
    </section>
  );
}

export function Days({ family: { spouse, courtship, children }, me }: { family: FamilyView; me: CharacterView }) {
  const mine = useSimQuery<PersonView | null>('person', me.id).answer?.value;
  const partner = (spouse ?? courtship)?.person;
  const doing: { id: Id; name: string; what: ReactNode }[] = [
    ...(partner === undefined ? [] : [{ id: partner.id, name: nameOf(partner), what: <Post id={partner.id} /> }]),
    ...children.map((child) => ({ id: child.person.id, name: nameOf(child.person), what: childDoes(child) })),
  ];
  const everybody = new Map([
    [me.id, me.name], ...doing.map(({ id, name }) => [id, name] as const),
    ...(mine?.family.relatives ?? []).flatMap(({ id, name, isDead, tie }) => (isDead === true || tie === 'former' ? [] : [[id, name] as const])),
  ]);
  return (
    <section className="family-days" aria-label={t.title} data-testid="family-days">
      <h2>{t.title}</h2>
      <div>
        {doing.length > 0 && (
          <section data-testid="family-doing">
            <h3>{t.doing}</h3>
            <ul className="family-days-list">{doing.map(({ id, name, what }) => <li key={id}><FacedLink id={id} name={name} /><span>{what}</span></li>)}</ul>
          </section>
        )}
        <Birthdays people={[...everybody].map(([id, name]) => ({ id, name }))} meId={me.id} />
        <Happened />
      </div>
    </section>
  );
}
