/** A child of the player as they grow up: what they are like, their school, who teaches them, what they study, and a post once they are grown. */
import { useId, useState } from 'react';
import type { Ability } from '../../../engine/types';
import type { ChildView, FamilyAskView, PlacesView } from '../../../engine/viewTypes';
import { familyPage } from '../../../i18n/familyPage';
import { fmtDate, fmtExactMoney, fmtNames, fmtNumber, fmtPay } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { degreeText } from '../../studyWords';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { TraitBadges } from '../person/Traits';
import { Stars } from '../Stars';
import { nameOf } from './words';

const t = familyPage;
type Say = (text: string) => void;
interface Props { child: ChildView; say: Say }
const lower = (text: string) => text.toLocaleLowerCase('it');

function Naming({ child: { person }, ask, say }: Props & { ask: FamilyAskView }) {
  const [name, setName] = useState(''), id = useId(), n = t.naming;
  const written = name.trim().replaceAll(/\s+/g, ' ');
  return (
    <section className="family-part family-asked" data-testid="family-naming">
      <h3>{n.title}</h3>
      <p>{fill(person.sex === 'f' ? n.textF : n.text, { date: fmtDate(ask.untilIso) })} {fill(n.keep, { name: person.firstName })}</p>
      <div className="family-actions">
        <label htmlFor={id}>{n.label}</label>
        <input id={id} value={name} maxLength={24} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        <ProposalButton
          label={n.action} className="primary" disabled={written === '' || written === person.firstName} onDone={say}
          proposal={{ title: n.title, text: fill(n.proposal, { name: `${written} ${person.lastName}` }), facts: [], command: { c: 'nameChild', personId: person.id, firstName: written }, quiet: true, done: fill(n.done, { name: written }) }}
        />
      </div>
    </section>
  );
}

function Likeness({ child: { person: { id, sex }, words, traits, abilities } }: { child: ChildView }) {
  const l = t.like;
  return (
    <section className="family-part" data-testid="family-like">
      <h3>{l.title}</h3>
      <TraitBadges id={id} traits={traits} />
      {words.length > 0 ? <p className="family-words">{words.map((word, i) => (i === 0 ? l.words[word][sex] : lower(l.words[word][sex]))).join(', ')}.</p> : abilities === null && traits.length === 0 && <p className="quiet">{l.none}</p>}
      {abilities !== null && (
        <>
          <ul className="family-stars">
            {abilities.map(({ ability, at, upTo, sureness, range }) => (
              <li key={ability}><span>{it.career.ability[ability]}</span> <Stars at={at} upTo={upTo} sureness={sureness} range={range} /></li>
            ))}
          </ul>
          <p className="quiet">{l.stars}</p>
        </>
      )}
    </section>
  );
}

function School({ child: { person, upbringing }, ask, say }: Props & { ask: FamilyAskView | undefined }) {
  const { school, sinceIso, schools } = upbringing!, s = t.school;
  const priceOf = (cost: number) => (cost === 0 ? s.free : fill(s.year, { sum: fmtExactMoney(cost) }));
  return (
    <section className={`family-part${ask === undefined ? '' : ' family-asked'}`} data-testid="family-school">
      <h3>{s.title}</h3>
      <p>{sinceIso === null ? s.tooYoung : fill(s.now, { name: lower(s.names[school]), date: fmtDate(sinceIso) })}</p>
      {ask !== undefined && <p>{fill(t.until, { date: fmtDate(ask.untilIso) })} {s.keeps}</p>}
      {schools.length > 0 && (
        <ul className="family-options three">
          {schools.map(({ school: one, costY }) => {
            const isNow = one === school && ask === undefined, words = { name: person.firstName, school: lower(s.names[one]) };
            return (
              <li key={one} className={one === school && sinceIso !== null ? 'family-now' : undefined}>
                <span className="family-option-name">{s.names[one]}</span>
                <span className="num">{priceOf(costY)}</span>
                <span className="quiet">{s.help[one]}</span>
                {isNow ? <span className="family-is">{t.health.now}</span> : (
                  <ProposalButton
                    label={t.pick} name={fill(s.choose, { name: s.names[one] })} className="control small" onDone={say}
                    proposal={{ title: s.title, text: fill(s.text, words), note: s.note, facts: [{ label: s.cost, value: priceOf(costY) }], command: { c: 'chooseSchool', personId: person.id, school: one, costY }, quiet: true, done: fill(s.done, words) }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** One field at a time: with all of them there would be a dozen buttons to read. */
function Studies({ child: { person, upbringing }, ask, say }: Props & { ask: FamilyAskView | undefined }) {
  const { studies, studiesOffers: offers } = upbringing!, s = t.studies, id = useId();
  const fields = [...new Set(offers.map(({ field }) => field))];
  const [chosen, setChosen] = useState<Ability | null>(null);
  // What they would like comes first.
  const wished = offers.find(({ isWished }) => isWished === true)?.field;
  const field = chosen !== null && fields.includes(chosen) ? chosen : wished ?? fields[0];
  if (studies !== null) {
    return (
      <section className="family-part">
        <h3>{s.title}</h3>
        <p>{fill(s.now, { studies: degreeText(studies.level, studies.field), date: fmtDate(studies.untilIso) })}</p>
      </section>
    );
  }
  if (offers.length === 0) return null;
  return (
    <section className="family-part family-asked" data-testid="family-studies">
      <h3>{s.title}</h3>
      <p>{s.lead}</p>
      {ask !== undefined && <p>{fill(t.until, { date: fmtDate(ask.untilIso) })} {s.keeps}</p>}
      {fields.length > 1 && (
        <p className="family-actions">
          <label htmlFor={id}>{s.field}</label>
          <select id={id} value={field} onChange={(e) => setChosen(e.target.value as Ability)}>
            {fields.map((one) => <option key={one} value={one}>{it.career.schoolField[one]}</option>)}
          </select>
          {wished !== undefined && <span className={field === wished ? undefined : 'family-note'}>{(field === wished ? s.wished : s.notWished)[person.sex]}</span>}
        </p>
      )}
      <ul className="family-options three">
        {offers.filter((one) => one.field === field).map(({ level, field: about, years, cost }) => {
          const words = { name: person.firstName, studies: level === 'basic' ? it.career.schoolLevel[level] : degreeText(level, about) };
          return (
            <li key={level}>
              <span className="family-option-name">{it.career.schoolLevel[level]}</span>
              <span className="num">{years === 0 ? s.yearsNone : fill(s.years, { n: fmtNumber(years) })}</span>
              <span className="quiet num">{cost === 0 ? s.free : fmtExactMoney(cost)}</span>
              <ProposalButton
                label={t.pick} name={fill(s.choose, { studies: words.studies })} className="control small" onDone={say}
                proposal={{ title: s.title, text: fill(s.text, words), note: s.note, facts: [{ label: s.cost, value: cost === 0 ? s.free : fmtExactMoney(cost) }], command: { c: 'chooseStudies', personId: person.id, level, field: about, cost }, quiet: true, done: fill(s.done, words) }}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Mentor({ child: { person, upbringing }, say }: Props) {
  const { mentor, mentors } = upbringing!, m = t.mentor, child = person.firstName;
  const others = mentors.filter(({ mentorId }) => mentorId !== mentor?.id);
  // Too young for one: nothing to say of it yet.
  if (mentor === null && others.length === 0) return null;
  return (
    <section className="family-part" data-testid="family-mentor">
      <h3>{person.sex === 'f' ? m.titleF : m.title}</h3>
      <p>{mentor === null ? m.lead : fill(m.now, { name: nameOf(mentor) })}</p>
      <ul className="family-lines">
        {others.map(({ mentorId, ability, person: who }) => {
          const name = nameOf(who);
          return (
            <li key={`${mentorId} ${ability}`}>
              <span>{name}</span> <span className="quiet">{fill(m.ability, { ability: lower(it.career.ability[ability]) })}</span>
              <ProposalButton
                label={fill(m.choose, { name: who.firstName })} className="control small" onDone={say}
                proposal={{ title: person.sex === 'f' ? m.titleF : m.title, text: fill(m.text, { name, child }), note: m.note, facts: [], command: { c: 'chooseMentor', personId: person.id, mentorId }, quiet: true, done: fill(m.done, { name, child }) }}
              />
            </li>
          );
        })}
      </ul>
      {mentor !== null && (
        <ProposalButton
          label={m.stop} className="control small" onDone={say}
          proposal={{ title: m.stop, text: fill(m.stopText, { name: nameOf(mentor), child }), facts: [], command: { c: 'chooseMentor', personId: person.id, mentorId: null }, quiet: true, done: fill(m.stopDone, { child }) }}
        />
      )}
    </section>
  );
}

/** Of who is grown: where the player may name them. */
export function Work({ personId, say }: { personId: number; say: Say }) {
  const view = useSimQuery<PlacesView | null>('places', personId).answer?.value, w = t.work;
  if (view == null || view.block !== null) return null;
  const { person, offers, tooGoodFor } = view;
  return (
    <section className="family-part" data-testid="family-work">
      <h3>{w.title}</h3>
      {(offers.length > 0 || tooGoodFor.length === 0) && <p className="quiet">{offers.length === 0 ? w.none : w.lead}</p>}
      {tooGoodFor.length > 0 && <p>{fill(w.tooGood, { name: person.firstName, companies: fmtNames(tooGoodFor.map(({ companyName }) => companyName)) })}</p>}
      <ul className="family-lines">
        {offers.map(({ post, payM, isEarly, isVoted, isUnwanted, companyName }) => {
          const role = post.area === null ? it.roleKind[post.kind] : `${it.roleKind[post.kind]}, ${lower(it.career.ability[post.area])}`;
          const notes = [...(isEarly ? [w.early] : []), ...(isUnwanted === true ? [w.unwanted] : []), ...(isVoted ? [w.voted] : [])].join(' ');
          return (
            <li key={`${post.companyId} ${post.kind} ${post.area}`}>
              <span>
                {role}, {companyName} <span className="quiet num">{fill(w.pay, { sum: fmtPay(payM) })}</span>
                {notes !== '' && <span className="family-note">{notes}</span>}
              </span>
              <ProposalButton
                label={w.choose} name={fill(w.chooseName, { role, company: companyName })} className="control small" onDone={say}
                proposal={{
                  title: w.title, text: fill(w.text, { name: nameOf(person), role: lower(role), company: companyName }), facts: [{ label: w.cost, value: fill(w.pay, { sum: fmtPay(payM) }) }], ...(notes !== '' && { note: notes }),
                  command: { c: 'putToWork', personId, post, payM }, done: fill(isVoted ? w.doneVoted : w.done, { name: person.firstName }),
                }}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Child({ child, asks, say }: Props & { asks: FamilyAskView[] }) {
  const askOf = (kind: FamilyAskView['kind']) => asks.find((one) => one.kind === kind && one.person.id === child.person.id);
  const naming = askOf('name');
  return (
    <>
      {naming !== undefined && <Naming child={child} ask={naming} say={say} />}
      {child.upbringing !== null && child.upbringing.studies === null && askOf('studies') === undefined && <School child={child} ask={askOf('school')} say={say} />}
      {child.upbringing !== null && <Studies child={child} ask={askOf('studies')} say={say} />}
      <Likeness child={child} />
      {child.upbringing !== null && <Mentor child={child} say={say} />}
      {child.upbringing === null && <Work personId={child.person.id} say={say} />}
    </>
  );
}
