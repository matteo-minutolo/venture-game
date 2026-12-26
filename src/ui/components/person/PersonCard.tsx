/** The card of a person: who they are, what they do and own, whom they come from, and their life. */
import { useState } from 'react';
import type { Ability } from '../../../engine/types';
import type { PersonView } from '../../../engine/viewTypes';
import { fmtDate, fmtNumber, fmtStake } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { personCard as t } from '../../../i18n/person';
import { schoolingText } from '../../schooling';
import { Abilities } from '../Abilities';
import { MarkedLink } from '../CompanyMark';
import { EstimateText } from '../EstimateText';
import { Fame } from '../Governance';
import { Fact, Panel } from '../Panel';
import { PersonLink } from '../PersonLink';
import { RealPersonNote } from '../RealNames';
import { PastRoles, roleText } from '../RoleList';
import { FamilyMark } from './FamilyMark';
import { Life } from './Life';
import { Portrait } from './Portrait';
import { outfitOf } from './view';
import type { Faces } from './view';
import './person.css';

const p = it.person;

/** What the posts of a person ask of them. */
const askedFor = ({ roles }: PersonView): Ability[] =>
  roles.flatMap(({ kind, area }) => (kind === 'ceo' ? ['lead' as const] : kind === 'cLevel' && area !== null ? [area] : []));

function Head({ person, faces }: { person: PersonView; faces: Faces }) {
  const { id, name, family, isPlayer, diedIso, roles, schooling, fameStars } = person;
  const [first, ...others] = roles;
  const isDead = diedIso !== null;
  const wealth = isDead ? person.wealthAtDeath : person.wealth;
  return (
    <header className="person-head">
      <Portrait id={id} name={name} size="page" facts={faces.get(id)} dead={isDead} {...outfitOf(person)} />
      <div className="person-who">
        <p className="person-family">
          <FamilyMark id={family.id} name={family.name} /> {fill(t.family, { name: family.name })}
        </p>
        <h1>{name}</h1>
        <p className="person-tags">
          {isPlayer && <span className="tag tag-mine">{p.me}</span>}
          {!isDead ? (
            <span className="num">{fill(p.age, { n: fmtNumber(person.age) })}</span>
          ) : (
            <>
              <span className="tag tag-void">{p.dead}</span>
              <span className="num" data-testid="person-life">
                {fill(p.life, { born: fmtDate(person.bornIso), died: fmtDate(diedIso), n: fmtNumber(person.age) })}
              </span>
            </>
          )}
          {schooling !== null && <span className="quiet">{schoolingText(schooling)}</span>}
        </p>
        {first !== undefined && (
          <p className="person-first">
            {fill(t.post, { role: roleText(first), company: first.companyName })}
            {others.length > 0 && <span className="quiet"> {others.length === 1 ? t.morePostsOne : fill(t.morePosts, { n: fmtNumber(others.length) })}</span>}
          </p>
        )}
        <dl className="person-sums">
          <Fact label={p.fame} help={p.fameHelp}>
            <span data-testid="person-fame">
              <Fame stars={fameStars} />
            </span>
          </Fact>
          <Fact label={isDead ? p.wealth : isPlayer ? t.wealthMine : t.wealth} help={isDead ? p.wealthHelp : isPlayer ? undefined : t.wealthHelp}>
            <span data-testid="person-wealth">{wealth === null ? t.wealthUnknown : <EstimateText value={wealth} />}</span>
          </Fact>
        </dl>
        <RealPersonNote realName={person.realName} />
      </div>
    </header>
  );
}

function Posts({ person: { roles, isPlayer, attention, attentionLimit } }: { person: PersonView }) {
  const isOver = attention > attentionLimit;
  const side = (
    <span className={isOver ? 'num loss helped' : 'num quiet helped'} title={p.attentionHelp}>
      {fill(p.attentionUsed, { used: fmtNumber(attention), limit: fmtNumber(attentionLimit) })}
    </span>
  );
  return (
    <Panel title={p.roles} side={side} testId="person-roles">
      {isOver && <p className="person-over" role="note">{p.overLimit}</p>}
      {roles.length === 0 ? <p className="quiet">{isPlayer ? p.noRolesMine : p.noRoles}</p> : (
        <ul className="person-roles">
          {roles.map((role) => (
            <li key={`${role.companyId} ${role.kind} ${role.area}`}>
              <span>{roleText(role)}</span>
              <MarkedLink id={role.companyId} name={role.companyName} className="company-link" />
              <span className="quiet num">{fill(p.since, { date: fmtDate(role.sinceIso) })}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function stakeText(stake: PersonView['owns'][number]['stake']): string {
  if (typeof stake === 'number') return fmtStake(stake);
  if (!stake.exact && stake.low < 0.0001) return stake.high < 0.0001 ? fmtStake(stake.high) : t.upTo(fmtStake(stake.high));
  return stake.exact ? fmtStake(stake.low) : fill(t.between, { low: fmtStake(stake.low), high: fmtStake(stake.high) });
}

function Owned({ person: { owns, isPlayer } }: { person: PersonView }) {
  return (
    <Panel title={isPlayer ? t.ownsMine : t.owns} side={!isPlayer && owns.length > 0 && <span className="quiet">{t.ownsHelp}</span>} testId="person-owns">
      {owns.length === 0 ? <p className="quiet">{isPlayer ? t.ownsNothingMine : t.ownsNothing}</p> : (
        <ul className="person-owns">
          {owns.map(({ companyId, companyName, stake }) => (
            <li key={companyId}>
              <MarkedLink id={companyId} name={companyName} className="company-link" />
              <span className="num">{stakeText(stake)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** So many relatives are shown at first: the abilities under them stay in sight. */
const FIRST_RELATIVES = 8;

function Relatives({ person: { family, isPlayer }, faces }: { person: PersonView; faces: Faces }) {
  const [isOpen, setOpen] = useState(false);
  // One left over takes no more room than the button would.
  const shown = isOpen || family.relatives.length <= FIRST_RELATIVES + 1 ? family.relatives : family.relatives.slice(0, FIRST_RELATIVES);
  const left = family.relatives.length - shown.length;
  return (
    <Panel title={t.relatives} testId="person-relatives">
      {family.relatives.length === 0 ? <p className="quiet">{isPlayer ? t.noRelativesMine : t.noRelatives}</p> : (
        <ul className="person-relatives">
          {shown.map(({ id, name, tie, isDead = false }) => (
            <li key={id}>
              <Portrait id={id} name={name} size="card" facts={faces.get(id)} dead={isDead} />
              <span className="person-relative">
                <PersonLink id={id} name={name} />
                <span className="quiet">{t.tie[tie]}{isDead && `, ${t.dead}`}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {left > 0 && <button type="button" className="plain more" onClick={() => setOpen(true)}>{fill(t.moreRelatives, { n: fmtNumber(left) })}</button>}
    </Panel>
  );
}

interface Props {
  person: PersonView;
  /** Of the person and of their relatives, by id: who is not there yet has their place kept. */
  faces: Faces;
  /** What else there is to say under the abilities. */
  note?: string;
}

export function PersonCard({ person, faces, note }: Props) {
  const { abilities, isPlayer, alive } = person;
  return (
    <div className="person-card" data-testid="person-page">
      <Head person={person} faces={faces} />
      <div className="person-body">
        <div>
          {alive && <Posts person={person} />}
          {alive && <Owned person={person} />}
          <PastRoles roles={person.pastRoles} testId="person-past-roles" />
          <Life lines={person.life} isMine={isPlayer} isDead={!alive} />
        </div>
        <div>
          <Relatives person={person} faces={faces} />
          {abilities.length > 0 && (
            <Abilities
              views={abilities} first={askedFor(person)} mark={isPlayer ? it.career.forMyPost : it.career.forPost} isMine={isPlayer} note={note}
            />
          )}
        </div>
      </div>
    </div>
  );
}
