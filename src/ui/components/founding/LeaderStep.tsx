import type { ReactNode } from 'react';
import type { FoundingView, LeaderView } from '../../../engine/viewTypes';
import { fmtPay } from '../../../i18n/format';
import { founding } from '../../../i18n/founding';
import { fill } from '../../../i18n/it';
import { AttentionChange, salaryText } from '../JobOffers';
import { Link } from '../Link';
import { PersonFace } from '../person/Portrait';
import { TraitBadges } from '../person/Traits';
import { Stars } from '../Stars';
import '../../screens/career.css';
import { fmtPermille, isAccepted } from './draft';
import type { Draft } from './draft';

const t = founding.leader;

/** Its name is what is read out; the rest describes it. */
function Choice({ id, name, face, about, isChosen, onChoose, children }: {
  id: string; name: string; face?: ReactNode; about: ReactNode; isChosen: boolean; onChoose(): void; children: ReactNode;
}) {
  return (
    <label className={isChosen ? 'found-card found-leader chosen' : 'found-card found-leader'}>
      <input
        type="radio" name="found-leader" aria-labelledby={`${id}-name`} aria-describedby={`${id}-more ${id}-stars ${id}-asks`} checked={isChosen} onChange={onChoose}
      />
      <div id={`${id}-more`} className={face === undefined ? undefined : 'beside-face'}>
        {face}
        <strong id={`${id}-name`}>{name}</strong>
        <span className="quiet num">{about}</span>
      </div>
      {children}
    </label>
  );
}

function Person({ leader: { person, age, ability, payM, sharesPermille, traits }, isChosen, onChoose }: {
  leader: LeaderView; isChosen: boolean; onChoose(): void;
}) {
  return (
    <li>
      <Choice
        id={`leader-${person.id}`}
        name={person.name}
        face={<PersonFace id={person.id} name={person.name} size="card" />}
        about={(
          <>
            {fill(t.age, { n: String(age) })}{' · '}
            <Link to="person" params={{ personId: person.id }} label={fill(t.cardOf, { name: person.name })}>{t.card}</Link>
            <TraitBadges id={person.id} traits={traits} />
          </>
        )}
        isChosen={isChosen}
        onChoose={onChoose}
      >
        <span id={`leader-${person.id}-stars`}>
          <span className="found-unseen">{t.lead}</span>
          <Stars {...ability} />
        </span>
        <span id={`leader-${person.id}-asks`} className="found-asks num">
          <span>{fill(t.pay, { amount: fmtPay(payM) })}</span>
          <span>{fill(t.shares, { part: fmtPermille(sharesPermille) })}</span>
        </span>
      </Choice>
    </li>
  );
}

interface Props {
  view: FoundingView;
  draft: Draft;
  /** Null until they are known. */
  leaders: LeaderView[] | null;
  failed: boolean;
  onChange(part: Partial<Draft>): void;
}

export function LeaderStep({ view: { lead }, draft, leaders, failed, onChange }: Props) {
  const salary = salaryText(0, lead);
  return (
    <fieldset className="found-set">
      <legend className="found-unseen">{t.legend}</legend>
      <Choice
        id="leader-me"
        name={t.me}
        about={salary === null ? t.meHelp : `${t.meHelp} ${salary}`}
        isChosen={draft.lead === 'me'}
        onChoose={() => onChange({ lead: 'me' })}
      >
        <div id="leader-me-asks"><AttentionChange preview={lead} now={lead.after - lead.attention} /></div>
      </Choice>
      <h3>{t.others}</h3>
      <p className="quiet">{leaders?.length === 0 ? t.none : t.othersHelp}</p>
      {leaders === null && failed && <p className="quiet">{t.failed}</p>}
      <ul className="found-leaders">
        {leaders?.map((leader) => (
          <Person
            key={leader.person.id}
            leader={leader}
            isChosen={isAccepted(draft.lead, leader)}
            onChoose={() => onChange({
              lead: { id: leader.person.id, name: leader.person.name, payM: leader.payM, sharesPermille: leader.sharesPermille },
            })}
          />
        ))}
      </ul>
    </fieldset>
  );
}
