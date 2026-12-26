/** Studying as an adult: the course being followed, those finished, and which may be started, with what each asks and gives. */
import { useState } from 'react';
import type { TraitId } from '../../engine/types';
import type { CareerView, CourseOffer, PersonView, RulesView } from '../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtMoney, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { traitText } from '../../i18n/traits';
import { courseText, MAY_RAISE, study as t } from '../../i18n/study';
import { aboutText, courseName, degreeText } from '../studyWords';
import { useMySex } from '../reach';
import { useSimQuery } from '../useSimQuery';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { TraitMark } from './creation/marks';
import { AttentionChange } from './JobOffers';
import { Panel } from './Panel';
import { Stars } from './Stars';
import './studies.css';

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;
const subjectOf = ({ ability, sectorId }: CourseOffer) => ability ?? sectorId ?? '';

function Following({ study, todayIso, onDone }: { study: NonNullable<CareerView['study']>; todayIso: string | null; onDone(done: string): void }) {
  const { courseId, fromIso, untilIso, attention, cost } = study;
  const name = courseName(courseId);
  const part = todayIso === null ? 0 : Math.min(1, Math.max(0, daysBetween(fromIso, todayIso) / Math.max(1, daysBetween(fromIso, untilIso))));
  return (
    <div className="study-now" data-testid="study-now">
      <p><strong>{fill(t.now, { name, about: aboutText(study) })}</strong></p>
      <div className="study-progress" role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}>
        <i style={{ width: `${part * 100}%` }} />
      </div>
      <p className="quiet">{fill(t.ends, { date: fmtDate(untilIso) })} {fill(t.takes, { n: fmtNumber(attention) })}</p>
      <ProposalButton
        label={t.leave} className="plain"
        proposal={{
          title: t.leaveConfirm, text: fill(t.leaveText, { cost: fmtExactMoney(cost) }), facts: [], command: { c: 'leaveCourse' },
          refusals: { notFound: t.gone }, done: fill(t.left, { name }),
        }}
        onDone={onDone}
      />
    </div>
  );
}

/** Why the course teaches less than it might: they have done it before, or it is late in life. Null if it does not. */
function whyLess({ part }: CourseOffer, isAgain: boolean): string | null {
  const { again, late, both } = t.lesson;
  return part >= 1 ? null : !isAgain ? late : part >= 0.5 ? again : both;
}

/** Of a trait that changes how fast they learn. */
const LEARNS: Partial<Record<TraitId, 'quick' | 'slow'>> = { studioso: 'quick', ispirato: 'quick', istintivo: 'slow' };

/** What it would leave this person, today; null for a course about a sector, which says it by itself. */
function lessonText({ gives, nearLimit }: CourseOffer): string | null {
  const { half, less, little, nearLimit: near } = t.lesson;
  return gives === null ? null : gives === 'half' ? half : gives === 'less' ? less : nearLimit ? near : little;
}

function enrolling(offer: CourseOffer): Proposal {
  const lesson = lessonText(offer);
  const { courseId, ability, sectorId, cost, months, attention, part, raises } = offer;
  const name = courseName(courseId);
  return {
    title: t.confirm,
    text: fill(t.text, { name, about: aboutText(offer) }),
    facts: [
      { label: t.cost, value: fmtExactMoney(cost) }, { label: t.lasts, value: fill(t.months, { n: fmtNumber(months) }) },
      { label: t.attention, value: `+${fmtNumber(attention)}` },
    ],
    ...(lesson !== null && { note: lesson }),
    // The terms seen: if they are others by now, the game says so and nothing is done.
    command: { c: 'startCourse', courseId, ability, sectorId, cost, part, raises },
    refusals: { termsChanged: t.changed, ...t.block },
    done: fill(t.started, { name }),
  };
}

function Offer({ offer, career, rules, onDone }: { offer: CourseOffer; career: CareerView; rules: RulesView | undefined; onDone(done: string): void }) {
  const { courseId, ability, sectorId, attention, after, focus, focusAfter, part, raises, level, block } = offer;
  const now = career.abilities.find((view) => view.ability === ability);
  const isAgain = career.studied.some((done) => done.courseId === courseId && done.ability === ability && done.sectorId === sectorId);
  const limits = rules?.raises;
  const [lesson, less] = [lessonText(offer), whyLess(offer, isAgain)];
  const sex = useMySex();
  const learner = useSimQuery<PersonView | null>('person', career.me.id).answer?.value?.traits.find((id) => LEARNS[id] !== undefined);
  const words = limits === undefined ? null : { most: fmtNumber(limits.most), years: fmtNumber(limits.restYears) };
  return (
    <div className="study-offer" data-testid="study-offer">
      {now !== undefined && (
        <p className="study-today"><span>{fill(t.today, { ability: it.career.ability[now.ability] })}</span> <Stars at={now.at} upTo={now.upTo} /></p>
      )}
      <ul className="study-says">
        {lesson !== null && <li className={offer.gives === 'little' ? 'loss' : undefined}><strong>{lesson}</strong></li>}
        {part > 0 && less !== null && <li>{less}</li>}
        {lesson !== null && learner !== undefined && (
          <li className="study-learner"><TraitMark id={learner} size={16} /> {fill(t.lesson[LEARNS[learner]!], { name: traitText(learner, sex ?? 'm')?.name ?? '' })}</li>
        )}
        {part > 0 && words !== null && MAY_RAISE.includes(courseId) && (
          <li>
            {fill(raises ? t.raises : t.noRaise, words)}{' '}
            {career.raised !== null && (career.raised.times === 1 ? t.raised.one : fill(t.raised.many, { n: fmtNumber(career.raised.times) }))}
          </li>
        )}
        {career.posts.length > 0 && <li>{focusAfter < focus ? t.harm : t.noHarm}</li>}
        {level !== null && ability !== null && <li>{fill(t.level, { studies: degreeText(level, ability) })}</li>}
      </ul>
      <AttentionChange preview={{ attention, after, limit: career.attentionLimit, focus, focusAfter }} now={after - attention} />
      <div className="study-do">
        <ProposalButton
          label={t.start} name={fill(t.startName, { name: courseName(courseId), about: aboutText(offer) })} disabled={block !== null} describedBy="study-block"
          className="control" proposal={enrolling(offer)} onDone={onDone}
        />
        <p id="study-block" className={block === null ? 'quiet' : 'loss'}>{block === null ? t.lead : t.block[block]}</p>
      </div>
    </div>
  );
}

/** Which course, then about what; asked for only when they want to see them. */
function Offers({ career, rules, onDone }: { career: CareerView; rules: RulesView | undefined; onDone(done: string): void }) {
  const { answer, failed } = useSimQuery<CourseOffer[]>('courses');
  const [kind, setKind] = useState<string | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  if (answer === null) return failed ? <p className="quiet">{t.failed}</p> : null;
  const offers = answer.value.filter(({ courseId }) => courseText(courseId) !== null);
  const kinds = [...new Map(offers.map((offer) => [offer.courseId, offer])).values()];
  const first = kinds.find(({ courseId }) => courseId === kind) ?? kinds[0];
  if (first === undefined) return null;
  const subjects = offers.filter(({ courseId }) => courseId === first.courseId);
  // What was looked at in another course, if this one teaches it too; or else the first that can be started.
  const chosen = subjects.find((offer) => subjectOf(offer) === subject) ?? subjects.find(({ block }) => block === null) ?? subjects[0]!;
  return (
    <div className="study-offers" data-testid="study-offers">
      <fieldset>
        <legend className="study-unseen">{t.kind}</legend>
        <div className="study-kinds">
          {kinds.map(({ courseId, cost, months }) => {
            const isChosen = courseId === first.courseId, words = courseText(courseId)!;
            return (
              <label key={courseId} className={isChosen ? 'study-kind chosen' : 'study-kind'}>
                <input type="radio" name="study-kind" checked={isChosen} onChange={() => setKind(courseId)} />
                <strong>{words.name}</strong>
                <span className="num">{cost === 0 ? t.free : fmtMoney(cost)} · {fill(t.months, { n: fmtNumber(months) })}</span>
                <span className="quiet">{words.what}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {chosen.sectorId !== null ? (
        <label className="study-sector">{t.sector}{' '}
          <select value={chosen.sectorId} onChange={(e) => setSubject(e.target.value)}>
            {subjects.map((offer) => <option key={offer.sectorId} value={offer.sectorId!}>{aboutText(offer)}</option>)}
          </select>
        </label>
      ) : (
        <fieldset>
          <legend className="study-unseen">{t.about}</legend>
          <div className="study-subjects">
            {subjects.map((offer) => {
              const isChosen = offer === chosen;
              return (
                <label key={offer.ability} className={`${isChosen ? 'study-subject chosen' : 'study-subject'}${offer.block === null ? '' : ' out-of-reach'}`}>
                  <input type="radio" name="study-subject" checked={isChosen} onChange={() => setSubject(subjectOf(offer))} />
                  {aboutText(offer)}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      <Offer offer={chosen} career={career} rules={rules} onDone={onDone} />
    </div>
  );
}

function Finished({ studied }: Pick<CareerView, 'studied'>) {
  return (
    <div className="study-past" data-testid="study-past">
      <h3>{t.past}</h3>
      <ul>
        {studied.map((done, i) => (
          <li key={i}><span>{courseName(done.courseId)}, {aboutText(done)}</span> <span className="quiet num">{fmtDate(done.dateIso)}</span></li>
        ))}
      </ul>
    </div>
  );
}

export function Studies({ career, rules, todayIso, onDone }: { career: CareerView; rules: RulesView | undefined; todayIso: string | null; onDone(done: string): void }) {
  const [isOpen, setOpen] = useState(false);
  const say = (done: string) => {
    setOpen(false);
    onDone(done);
  };
  const { study, studied } = career;
  return (
    <Panel
      title={t.title} testId="studies"
      side={<button type="button" className="control small" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>{isOpen ? t.hide : t.show}</button>}
    >
      {study !== null ? <Following study={study} todayIso={todayIso} onDone={say} /> : !isOpen && <p className="quiet">{t.lead}</p>}
      {isOpen && <Offers career={career} rules={rules} onDone={say} />}
      {studied.length > 0 && <Finished studied={studied} />}
    </Panel>
  );
}
