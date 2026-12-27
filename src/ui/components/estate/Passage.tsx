/**
 * The day somebody who is played dies. First who has gone, with their years and what there is to remember; then who goes on, and what is theirs from today. There is no hurry: time stands still, and
 * each of the two is left when the player says so. Nothing here speaks of a game that is over, for it is not.
 */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Id, JobOffer } from '../../../engine/types';
import type { LifeLine, PassingView } from '../../../engine/viewTypes';
import { relationWord } from '../../../i18n/family';
import { estatePage } from '../../../i18n/estatePage';
import { fmtNames, fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { ageText } from '../family/words';
import { LifeFact } from '../person/Life';
import { PersonFace } from '../person/Portrait';
import { roleInText } from '../RoleList';
import { daysOf } from './lifeDays';
import './passage.css';
import { isShort, Roads, TaxNeed } from './TaxNeed';
import { longDate, moneyText, nameOf, say, yearOf } from './words';
import type { Sex } from './words';

const t = estatePage.passage;
const MOST_DAYS = 8, MOST_COMPANIES = 5, SOON = 4;

/** The first of them by name, and how many more there are. */
const someOf = (those: readonly { name: string }[]): string => (those.length <= MOST_COMPANIES - 1 ? fmtNames(those.map(({ name }) => name)) : `${those.slice(0, MOST_COMPANIES - 2).map(({ name }) => name).join(', ')} e ${fmtNumber(those.length - MOST_COMPANIES + 2)} altri`);
const lowered = (text: string): string => text.charAt(0).toLocaleLowerCase('it') + text.slice(1);

/** The days of a life down a line, the year beside each. */
export function LifeDays({ days, sex, label }: { days: readonly LifeLine[]; sex: Sex; label: string }) {
  return (
    <ol className="life-days" aria-label={label}>
      {days.map((line, i) => <li key={i}><span className="num">{days[i - 1]?.year === line.year ? '' : line.year}</span><span>{line.kind === 'child' && line.name !== null ? fill(t.childBorn, { name: line.name }) : <LifeFact line={line} isMine={false} sex={sex} isPlain />}</span></li>)}
    </ol>
  );
}

function Gone({ view, onNext }: { view: PassingView; onNext(): void }) {
  const { dead, bornIso, dayIso, age, years, life, parts, choices } = view, name = nameOf(dead), { sex } = dead;
  const [isWhole, setWhole] = useState(false), { all, chosen } = daysOf(life, MOST_DAYS);
  const title = useTitle();
  return (
    <div className="passage-gone">
      <div className="passage-portrait"><PersonFace id={dead.id} name={name} size="page" dead /></div>
      <div className="passage-told">
        <p className="passage-when">{say(t.died, sex, { date: longDate(dayIso) })}</p>
        <h1 ref={title} tabIndex={-1}>{name}</h1>
        <p className="passage-years num">{fill(t.lived, { born: yearOf(bornIso), died: yearOf(dayIso) })}</p>
        <p className="passage-with">{fill(t.aged, { n: fmtNumber(age) })}. {say(years === 0 ? t.withYouLess : years === 1 ? t.withYouOne : t.withYou, sex, { n: fmtNumber(years) })}</p>
        <h2>{t.remembered}</h2>
        {all.length === 0 ? <p className="quiet">{t.quiet}</p> : <LifeDays days={isWhole ? all : chosen} sex={sex} label={t.remembered} />}
        {all.length > chosen.length && <button type="button" className="plain" aria-expanded={isWhole} onClick={() => setWhole(!isWhole)}>{isWhole ? t.lessLife : t.wholeLife}</button>}
        {parts.length > 0 && <p className="passage-leaves">{fill(t.leaves, { names: fmtNames(parts.map(({ person }) => person.firstName)) })}</p>}
      </div>
      {/* A large face takes a while to draw: those of who may go on are there when they are asked for. */}
      <div hidden>{choices.slice(0, SOON).map(({ person }) => <PersonFace key={person.id} id={person.id} name={nameOf(person)} size="page" />)}</div>
      <footer><span className="quiet">{t.note}</span><button type="button" className="control passage-next" onClick={onNext}>{t.next}</button></footer>
    </div>
  );
}

/** The keyboard, and who listens, begin from the name; not from a button, which a key pressed for something else would push. */
function useTitle() {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return title;
}

const Block = ({ title, className, children }: { title: string; className: string; children: ReactNode }) => <section className={`passage-block ${className}`}><h2>{title}</h2>{children}</section>;

function GoesOn({ view, onBack, onGoOn }: { view: PassingView; onBack(): void; onGoOn(id: Id): Promise<string | null> }) {
  const { dead, parts, choices, posts } = view;
  const [id, setId] = useState<Id>(choices[0]!.person.id), [isGoing, setGoing] = useState(false), [refusal, setRefusal] = useState<string | null>(null);
  const { person, relation, age, isMinor } = choices.find((one) => one.person.id === id) ?? choices[0]!, name = nameOf(person), part = parts.find((one) => one.person.id === id);
  const title = useTitle(), others = parts.filter((one) => one.person.id !== id), decided = new Set((part?.decides ?? []).map((one) => one.id));
  const shares = [...(part?.shares ?? [])].sort((a, b) => Number(decided.has(b.id)) - Number(decided.has(a.id))), due = part?.due ?? null;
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
        <p className="passage-with">{fill(t.who, { relation: relationWord(relation, person.sex), name: dead.firstName, age: ageText(age) })}</p>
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
      <div className="passage-all" data-testid="passage-yours">
        <div>
        <Block title={t.yours} className="block-yours">
          {part === undefined || part.value === 0 ? <p>{t.nothing}</p> : (
            <>
              <p className="passage-worth"><strong className="num">{moneyText(part.value - part.tax)}</strong> <span className="quiet">{t.worth.toLocaleLowerCase('it')}</span></p>
              <ul>
                <li><span>{t.cash}</span><b className="num">{moneyText(Math.max(0, part.cash - (part.tax - (due?.left ?? 0))))}</b></li>
                {shares.slice(0, MOST_COMPANIES).map((one) => <li key={one.id}><span>{one.name}</span><b className={decided.has(one.id) ? 'rules-mine' : 'quiet'}>{decided.has(one.id) ? t.rules : t.guests}</b></li>)}
              </ul>
              {shares.length > MOST_COMPANIES && <p className="quiet">{fill(t.restShares, { n: fmtNumber(shares.length - MOST_COMPANIES) })}</p>}
            </>
          )}
        </Block>
        {part != null && part.need !== null && <Block title={estatePage.need.title} className="block-tax"><TaxNeed need={part.need} nextIso={due?.nextIso ?? view.dayIso} todayIso={view.dayIso} commands={decided.size > 0} /></Block>}
        {others.length > 0 && (
          <Block title={t.others} className="block-others">
            <ul>{others.map((one) => <li key={one.person.id}><PersonFace id={one.person.id} name={nameOf(one.person)} size="row" /> {fill(t.othersGet, { name: one.person.firstName, value: moneyText(one.value - one.tax) })}</li>)}</ul>
          </Block>
        )}
        </div>
        <div>
        <Block title={t.waits} className="block-waits">
          <ul>
            {/* One still to be paid has a place of its own. */}
            {due === null && <li>{(part?.tax ?? 0) === 0 ? t.noTax : t.taxPaid}</li>}
            {isMinor && <li><strong>{fill(t.minor, { age: fmtNumber(age) })}</strong></li>}
            {(part?.seats.length ?? 0) > 0 && <li>{fill(part!.seats.length === 1 ? t.seat : t.seats, { companies: someOf(part!.seats) })}</li>}
            <li>{t.yoursToDo}</li>
            <li>{say(t.friends, dead.sex)}</li>
          </ul>
        </Block>
        {part != null && part.need !== null && isShort(part.need) && <Block title={estatePage.need.whatNow} className="block-roads"><Roads need={part.need} ways={part.ways} commands={decided.size > 0} /></Block>}
        <Block title={say(t.ended, dead.sex)} className="block-ended">
          <ul>
            <li>{posts.length === 0 ? t.noPosts : fill(t.posts, { posts: someOf(posts.map((post) => ({ name: `${lowered(roleInText({ kind: post.kind as JobOffer['kind'], area: post.area }))} di ${post.companyName}` }))) })}</li>
            <li>{t.skills}</li>
            <li>{t.offers}</li>
          </ul>
        </Block>
        </div>
      </div>
      <footer>
        <button type="button" className="plain" onClick={onBack}>{fill(t.back, { name: dead.firstName })}</button>
        <span className="loss" role="alert">{refusal ?? ''}</span>
        <button type="button" className="primary passage-next" disabled={isGoing} onClick={() => void go()}>{isGoing ? t.going : fill(t.go, { name: person.firstName })}</button>
      </footer>
    </div>
  );
}

export function Passage({ view, onGoOn }: { view: PassingView; onGoOn(id: Id): Promise<string | null> }) {
  const [isOn, setOn] = useState(false);
  return (
    // The keys of the game, which stop time and start it, are for later: here they are those of a page.
    <main className={isOn ? 'passage dawn' : 'passage'} role="dialog" aria-modal="true" aria-label={t.label} data-testid="passage">
      {isOn ? <GoesOn view={view} onBack={() => setOn(false)} onGoOn={onGoOn} /> : <Gone view={view} onNext={() => setOn(true)} />}
    </main>
  );
}
