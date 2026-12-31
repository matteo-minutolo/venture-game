/**
 * The day somebody who is played dies, or retires. First who has gone, with their years and what there is to remember; then who goes on, and what is theirs from today. There is no hurry: time stands still, and
 * each of the two is left when the player says so. Nothing here speaks of a game that is over, for it is not.
 */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Id, JobOffer } from '../../../engine/types';
import type { GoneView, HeirDayView, LifeLine, LifePerson, PassingView } from '../../../engine/viewTypes';
import { relationWord } from '../../../i18n/family';
import { estatePage } from '../../../i18n/estatePage';
import { fmtNames, fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { fillFamily } from '../../../i18n/surnames';
import { ageText } from '../family/words';
import { peopleText } from '../../../i18n/publicPage';
import { LifeFact } from '../person/Life';
import { PersonFace } from '../person/Portrait';
import { roleInText } from '../RoleList';
import { useSimQuery } from '../../useSimQuery';
import { Block, byTaxOf, firstMonthOf, othersOf, Owed, someOf, WhatNow, Yours } from './HeirDay';
import { daysOf } from './lifeDays';
import './passage.css';
import { longDate, moneyText, nameOf, say, yearOf } from './words';
import type { Sex } from './words';

const t = estatePage.passage;
const MOST_DAYS = 8, SOON = 4;

const lowered = (text: string): string => text.charAt(0).toLocaleLowerCase('it') + text.slice(1);

/** The days of a life down a line, the year beside each. */
export function LifeDays({ days, sex, label }: { days: readonly LifeLine[]; sex: Sex; label: string }) {
  return (
    <ol className="life-days" aria-label={label}>
      {days.map((line, i) => <li key={i}><span className="num">{days[i - 1]?.year === line.year ? '' : line.year}</span><span>{line.kind === 'child' && line.name !== null ? fill(t.childBorn, { name: line.name }) : <LifeFact line={line} isMine={false} sex={sex} isPlain />}</span></li>)}
    </ol>
  );
}

/** How they have gone: with somebody after them, while alive, or as the last of their family, which is named. */
export type Leaving = { how: 'died' | 'retired' } | { how: 'last'; family: string };

export function Gone({ gone, leaving, leaves = [], soon = [], onNext }: { gone: GoneView; leaving: Leaving; /** Who has had something of theirs, by first name. */ leaves?: readonly string[]; /** Whose large faces will be asked for next. */ soon?: readonly LifePerson[]; onNext(): void }) {
  const { person, bornIso, dayIso, age, years, life } = gone, name = nameOf(person), { sex } = person, { how } = leaving, isAlive = how === 'retired';
  const [isWhole, setWhole] = useState(false), { all, chosen } = daysOf(life, MOST_DAYS);
  const title = useTitle(), remembered = isAlive ? t.soFar : t.remembered;
  return (
    <div className="passage-gone">
      <div className="passage-portrait"><PersonFace id={person.id} name={name} size="page" dead={!isAlive} /></div>
      <div className="passage-told">
        <p className="passage-when">{say(isAlive ? t.retired : t.died, sex, { date: longDate(dayIso) })}</p>
        <h1 ref={title} tabIndex={-1}>{name}</h1>
        <p className="passage-years num">{isAlive ? fill(t.born, { born: yearOf(bornIso) }) : fill(t.lived, { born: yearOf(bornIso), died: yearOf(dayIso) })}</p>
        <p className="passage-with">{fill(t.aged, { n: fmtNumber(age) })}. {say(years === 0 ? t.withYouLess : years === 1 ? t.withYouOne : t.withYou, sex, { n: fmtNumber(years) })}</p>
        <h2>{remembered}</h2>
        {all.length === 0 ? <p className="quiet">{t.quiet}</p> : <LifeDays days={isWhole ? all : chosen} sex={sex} label={remembered} />}
        {all.length > chosen.length && <button type="button" className="plain" aria-expanded={isWhole} onClick={() => setWhole(!isWhole)}>{isWhole ? t.lessLife : isAlive ? t.wholeSoFar : t.wholeLife}</button>}
        {leaving.how === 'last' ? <p className="passage-leaves">{say(t.last, sex, { family: leaving.family })}</p> : isAlive ? <p className="passage-leaves">{t.stays}</p>
          : leaves.length > 0 && <p className="passage-leaves">{fill(t.leaves, { names: fmtNames([...leaves]) })}</p>}
      </div>
      {/* A large face takes a while to draw: those of who may go on are there when they are asked for. */}
      <div hidden>{soon.slice(0, SOON).map((one) => <PersonFace key={one.id} id={one.id} name={nameOf(one)} size="page" />)}</div>
      <footer><span className="quiet">{t.note}</span><button type="button" className="control passage-next" onClick={onNext}>{how === 'last' ? t.readBook : t.next}</button></footer>
    </div>
  );
}

/** The keyboard, and who listens, begin from the name; not from a button, which a key pressed for something else would push. */
function useTitle() {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return title;
}

type Choice = PassingView['choices'][number];

/** What waits, and what has ended: of who has gone nobody inherits what they could do. */
function Rest({ day, isAlive }: { day: HeirDayView; isAlive: boolean }) {
  const { gone: { person }, need, tax, isMinor, age, seats, houseM, firstMonth, posts, known } = day, faces = known?.faceOf ?? [], isOne = faces.length === 1;
  return (
    <>
      <Block title={t.waits} className="block-waits">
        <ul>
          {/* One still to be paid has a place of its own. */}
          {need === null && <li>{tax === 0 ? t.noTax : t.taxPaid}</li>}
          {isMinor && <li><strong>{fill(t.minor, { age: fmtNumber(age) })}</strong></li>}
          {seats.length > 0 && <li>{fill(isMinor ? t.seatMinor : seats.length === 1 ? t.seat : t.seats, { companies: someOf(seats) })}</li>}
          {firstMonth !== null && <li className="weak" data-testid="first-month">{firstMonthOf(firstMonth)}</li>}
          {houseM > 0 && <li>{fill(t.house, { sum: moneyText(houseM) })}</li>}
          {(['alliance', 'feud'] as const).map((kind) => { const names = (day.ties ?? []).filter((tie) => tie.kind === kind).map((tie) => fillFamily('i {name}', { name: tie.name })); return names.length > 0 && <li key={kind}>{fill(t.houseTies[kind], { names: fmtNames(names) })}</li>; })}
          {known !== undefined && known.had > 0 && (known.followers > 0 ? <li className="num" data-testid="heir-known">{say(t.known, person.sex, { n: peopleText(known.followers) })}</li> : isMinor && <li data-testid="heir-known">{say(t.knownMinor, person.sex)}</li>)}
          <li>{t.yoursToDo}</li>
          <li>{say(t.friends, person.sex)}</li>
        </ul>
      </Block>
      <WhatNow day={day} />
      <Block title={isAlive ? t.endedRetired : say(t.ended, person.sex)} className="block-ended">
        <ul>
          <li>{posts.length === 0 ? t.noPosts : fill(t.posts, { posts: someOf(posts.map((post) => ({ name: `${lowered(roleInText({ kind: post.kind as JobOffer['kind'], area: post.area }))} di ${post.companyName}` }))) })}</li>
          {faces.length > 0 && <li>{fill(isAlive ? (isOne ? t.faceStays : t.facesStay) : isOne ? t.faceOver : t.facesOver, { companies: someOf(faces) })}</li>}
          <li>{isAlive ? t.skillsRetired : t.skills}</li>
          <li>{t.offers}</li>
        </ul>
      </Block>
    </>
  );
}

/** `known`: what is theirs, where it is known already; or else it is asked for each who is looked at. */
function GoesOn({ gone, choices, isAlive, known, onBack, onGoOn }: { gone: LifePerson; choices: readonly Choice[]; isAlive: boolean; known: HeirDayView | null; onBack(): void; onGoOn(id: Id): Promise<string | null> }) {
  const [id, setId] = useState<Id>(choices[0]!.person.id), [isGoing, setGoing] = useState(false), [refusal, setRefusal] = useState<string | null>(null);
  const { person, relation, age } = choices.find((one) => one.person.id === id) ?? choices[0]!, name = nameOf(person);
  const { answer, failed } = useSimQuery<HeirDayView | null>('heirDay', id), day = known ?? (answer?.args[0] === id ? answer.value ?? null : null);
  const title = useTitle(), others = day === null ? [] : othersOf(day);
  const go = async () => {
    if (isGoing) return;
    setGoing(true);
    const why = await onGoOn(id);
    if (why === null) return;
    setGoing(false);
    setRefusal(why);
  };
  return (
    <div className="passage-on">
      <div className="passage-heir">
        <div className="passage-portrait" key={id}><PersonFace id={id} name={name} size="page" /></div>
        <p className="passage-when">{t.youGoOn}</p>
        <h1 ref={title} tabIndex={-1} aria-live="polite">{name}</h1>
        <p className="passage-with">{fill(t.who, { relation: relationWord(relation, person.sex), name: gone.firstName, age: ageText(age) })}</p>
        {choices.length > 1 && (
          <fieldset className="passage-choices">
            <legend className="quiet">{t.choose}</legend>
            <div>
              {choices.map(({ person: one }) => (
                <label key={one.id} className={one.id === id ? 'chosen' : undefined} title={nameOf(one)}>
                  <input type="radio" name="goes-on" checked={one.id === id} onChange={() => { setId(one.id); setRefusal(null); }} />
                  <PersonFace id={one.id} name={nameOf(one)} size="card" /><span>{one.firstName}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>
      <div className="passage-all" data-testid="passage-yours" aria-busy={day === null}>
        {day === null ? <p className="quiet">{failed ? estatePage.failed : t.finding}</p> : (
          <>
            <div>
              <Yours day={day} />
              <Owed day={day} todayIso={day.gone.dayIso} />
              {others.length > 0 && (
                <Block title={t.others} className="block-others">
                  <ul>{others.map((one) => <li key={one.person.id}><PersonFace id={one.person.id} name={one.name} size="row" /> {one.text}</li>)}</ul>
                  <p className="quiet">{byTaxOf(day)}</p>
                </Block>
              )}
            </div>
            <div><Rest day={day} isAlive={isAlive} /></div>
          </>
        )}
      </div>
      <footer>
        <button type="button" className="plain" onClick={onBack}>{fill(t.back, { name: gone.firstName })}</button>
        <span className="loss" role="alert">{refusal ?? ''}</span>
        <button type="button" className="primary passage-next" disabled={isGoing} onClick={() => void go()}>{isGoing ? t.going : fill(t.go, { name: person.firstName })}</button>
      </footer>
    </div>
  );
}

/** `known`: of who has retired, what the heir has found; the choice has been made already. */
export function Passage({ gone, leaves, choices, known = null, onGoOn }: { gone: GoneView; leaves: readonly string[]; choices: readonly Choice[]; known?: HeirDayView | null; onGoOn(id: Id): Promise<string | null> }) {
  const [isOn, setOn] = useState(false), isAlive = known !== null;
  return (
    <PassageFrame isDawn={isOn}>
      {isOn ? <GoesOn gone={gone.person} choices={choices} isAlive={isAlive} known={known} onBack={() => setOn(false)} onGoOn={onGoOn} />
        : <Gone gone={gone} leaving={{ how: isAlive ? 'retired' : 'died' }} leaves={leaves} soon={choices.map(({ person }) => person)} onNext={() => setOn(true)} />}
    </PassageFrame>
  );
}

/** The keys of the game, which stop time and start it, are for later: here they are those of a page. */
export const PassageFrame = ({ isDawn = false, children }: { isDawn?: boolean; children: ReactNode }) => (
  <main className={isDawn ? 'passage dawn' : 'passage'} role="dialog" aria-modal="true" aria-label={t.label} data-testid="passage">{children}</main>
);
