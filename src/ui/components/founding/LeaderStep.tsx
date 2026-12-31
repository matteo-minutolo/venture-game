import { useState } from 'react';
import type { ReactNode } from 'react';
import type { AskTerms } from '../../../engine/types';
import type { FoundingView, LeaderView, SoughtAmong, SoughtView, TalksView } from '../../../engine/viewTypes';
import { fmtPay } from '../../../i18n/format';
import { founding } from '../../../i18n/founding';
import { bargain } from '../../../i18n/bargain';
import { fill } from '../../../i18n/it';
import { search } from '../../../i18n/search';
import { AgreedTag, TalksShut } from '../bargain/TalksLines';
import { AttentionChange, salaryText } from '../JobOffers';
import { Link } from '../Link';
import { PersonFace } from '../person/Portrait';
import { TraitBadges } from '../person/Traits';
import { Stars } from '../Stars';
import '../../screens/career.css';
import { SearchButton } from '../search/SearchButton';
import { useSimQuery } from '../../useSimQuery';
import { useWaiting } from '../../whole';
import { FoundingConfirm } from '../search/SoughtConfirm';
import { fmtPermille, isAccepted, poolOf } from './draft';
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

/** `note`: of who was not among the month's few. */
function Person({ leader: { person, age, ability, payM, sharesPermille, isAgreed, traits }, isChosen, onChoose, onBargain, note }: {
  leader: LeaderView; isChosen: boolean; onChoose(): void; /** Absent once there is no more to say. */ onBargain?(): void; note?: string;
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
            {note !== undefined && <span className="found-sought">{note}</span>}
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
          <AgreedTag isAgreed={isAgreed} />
        </span>
        {onBargain !== undefined && <button type="button" className="control small found-bargain" aria-label={fill(bargain.openName, { name: person.name })} onClick={(e) => { e.preventDefault(); onBargain(); }}>{bargain.open}</button>}
      </Choice>
    </li>
  );
}

interface Props {
  view: FoundingView;
  draft: Draft;
  /** Null until they are known. */
  leaders: LeaderView[] | null;
  /** Whom the player has found by themself, as they answer now; null for nobody. */
  sought: SoughtView | null;
  failed: boolean;
  onChange(part: Partial<Draft>): void;
}

export function LeaderStep({ view, draft, leaders, sought, failed, onChange }: Props) {
  const { lead } = view, salary = salaryText(0, lead), { sectorId } = draft;
  const spent = (useSimQuery<TalksView[]>('talks').answer?.value ?? []).filter(({ post, roundsLeft }) => post.kind === 'founding' && post.sectorId === sectorId && roundsLeft === 0).map(({ person }) => person.id);
  useWaiting(leaders === null && !failed);
  const [asking, setAsking] = useState<{ row: LeaderView; among?: SoughtAmong } | null>(null);
  const accept = ({ person, payM, sharesPermille }: Pick<LeaderView, 'person'> & AskTerms, among?: SoughtAmong) => onChange({ lead: { id: person.id, name: person.name, payM, sharesPermille, ...(among !== undefined && { among }) } });
  // One of the month's few is in their own list, however they were found.
  const mine = sought !== null && sought.answer.comes && leaders?.some(({ person }) => person.id === sought.person.id) !== true ? sought : null, among = draft.lead !== null && draft.lead !== 'me' ? draft.lead.among : undefined;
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
      <div className="found-others">
        <div>
          <h3>{t.others}</h3>
          <p className="quiet">{leaders?.length === 0 ? t.none : t.othersHelp}</p>
        </div>
        {sectorId !== null && (
            <SearchButton
              key={sectorId} post={{ kind: 'founding', sectorId }} title={search.title.lead}
              confirm={({ row, among: found, close, cancel }) => <FoundingConfirm row={row} sectorId={sectorId} pool={poolOf(draft, view)} onCancel={cancel} onDone={(_, terms) => { accept({ ...row, ...terms }, found); close(); }} />}
            />
        )}
      </div>
      {leaders === null && failed && <p className="quiet">{t.failed}</p>}
      <ul className="found-leaders">
        {mine !== null && <Person leader={mine} isChosen={isAccepted(draft.lead, mine)} onChoose={() => accept(mine, among)} {...(!spent.includes(mine.person.id) && { onBargain: () => setAsking({ row: mine, among }) })} note={search.chosen} />}
        {leaders?.map((leader) => (
          <Person
            key={leader.person.id}
            leader={leader}
            isChosen={isAccepted(draft.lead, leader)}
            onChoose={() => accept(leader)}
            {...(!spent.includes(leader.person.id) && { onBargain: () => setAsking({ row: leader }) })}
          />
        ))}
      </ul>
      <TalksShut companyId={null} />
      {asking !== null && sectorId !== null && (
        <FoundingConfirm row={asking.row} sectorId={sectorId} pool={poolOf(draft, view)} startsOpen onCancel={() => setAsking(null)} onDone={(_, terms) => { accept({ ...asking.row, ...terms }, asking.among); setAsking(null); }} />
      )}
    </fieldset>
  );
}
