/** The card of a person: who they are, what they do and own, whom they come from, and their life. */
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Ability, RoleKind } from '../../../engine/types';
import type { PersonView } from '../../../engine/viewTypes';
import { fmtDate, fmtNumber, fmtStake } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { creation } from '../../../i18n/creation';
import { relationWord } from '../../../i18n/family';
import { familyPage } from '../../../i18n/familyPage';
import { housesPage } from '../../../i18n/housesPage';
import { personCard as t } from '../../../i18n/person';
import { fillFamily } from '../../../i18n/surnames';
import { moments } from '../../../i18n/relations';
import { schoolingText } from '../../schooling';
import { Abilities } from '../Abilities';
import { useFace } from '../../faces';
import { useRelationsCount } from '../../reach';
import { MarkedLink } from '../CompanyMark';
import { EstimateText } from '../EstimateText';
import { Fame } from '../Governance';
import { Link } from '../Link';
import { Fact, Panel } from '../Panel';
import { PersonLink } from '../PersonLink';
import { RealPersonNote } from '../RealNames';
import { PastRoles, roleText } from '../RoleList';
import { ageText } from '../family/words';
import { TalksWith } from '../bargain/TalksLines';
import { FamilyMark } from './FamilyMark';
import { OpinionPanel } from './Opinion';
import { Life } from './Life';
import { MomentList } from './Moments';
import { PersonFace } from './Portrait';
import { TraitsPanel } from './Traits';
import { outfitOf } from './view';
import './person.css';

const p = it.person;

/** What the posts of a person ask of them. */
const askedFor = ({ roles }: PersonView): Ability[] =>
  roles.flatMap(({ kind, area }) => (kind === 'ceo' ? ['lead' as const] : kind === 'cLevel' && area !== null ? [area] : []));

/** The post said beside the name of whoever has many: the one that makes them known. */
const MATTERS: RoleKind[] = ['ceo', 'chair', 'cLevel', 'director'];

const OF_AGE = 18;
/** Not grown yet: they have no post, no money and no fame to tell of. */
const isChild = ({ alive, age }: PersonView): boolean => alive && age < OF_AGE;

function Head({ person }: { person: PersonView }) {
  const { id, name, family, relation, isPlayer, diedIso, roles, schooling, fameStars } = person;
  const sex = useFace(id)?.sex;
  const first = MATTERS.map((kind) => roles.find((role) => role.kind === kind)).find((role) => role !== undefined);
  const isDead = diedIso !== null;
  const wealth = isDead ? person.wealthAtDeath : person.wealth;
  const [wealthLabel, wealthHelp] = isDead ? [p.wealth, p.wealthHelp] : isPlayer ? [t.wealthMine]
    : person.wealthOf === 'shares' ? [t.wealthShares, t.wealthSharesHelp] : [t.wealth, person.wealthOf === 'spouse' ? t.wealthSpouseHelp : t.wealthHelp];
  return (
    <header className="person-head">
      <PersonFace id={id} name={name} size="page" dead={isDead} {...outfitOf(person)} />
      <div className="person-who">
        <p className="person-family">
          <FamilyMark id={family.id} name={family.name} /> {fill(t.family, { name: family.name })}
          {person.house !== undefined && <Link to="family" params={{ houseId: person.house.familyId }} className="tag tag-house">{fillFamily(housesPage.card, { name: person.house.name })}</Link>}
        </p>
        <h1>{name}</h1>
        <p className="person-tags">
          {isPlayer && <span className="tag tag-mine">{p.me}</span>}
          {relation !== undefined && sex !== undefined && <span className="tag" data-testid="person-relation">{fill(familyPage.toYou, { relation: relationWord(relation, sex) })}</span>}
          {person.familyFriend === true && <span className="tag" title={t.familyFriendHelp}>{t.familyFriend}</span>}
          {!isDead ? (
            <span className="num">{ageText(person.age)}</span>
          ) : (
            <>
              <span className="tag tag-void">{p.dead}</span>
              <span className="num" data-testid="person-life">
                {person.bornIso === null
                  ? fill(p.diedAt, { died: fmtDate(diedIso), n: fmtNumber(person.age) })
                  : fill(p.life, { born: fmtDate(person.bornIso), died: fmtDate(diedIso), n: fmtNumber(person.age) })}
              </span>
            </>
          )}
          {schooling !== null && <span className="quiet">{schoolingText(schooling)}</span>}
        </p>
        {first !== undefined && (
          <p className="person-first">
            {fill(t.post, { role: roleText(first), company: first.companyName })}
            {roles.length > 1 && <span className="quiet"> {roles.length === 2 ? t.morePostsOne : fill(t.morePosts, { n: fmtNumber(roles.length - 1) })}</span>}
          </p>
        )}
        {!isChild(person) && <dl className="person-sums">
          <Fact label={p.fame} help={p.fameHelp}>
            <span data-testid="person-fame">
              <Fame stars={fameStars} />
            </span>
          </Fact>
          <Fact label={wealthLabel!} help={wealthHelp}>
            <span data-testid="person-wealth">{wealth === null ? t.wealthUnknown : <EstimateText value={wealth} />}</span>
          </Fact>
        </dl>}
        {person.origin !== null && (
          <p className="person-origin" data-testid="person-origin">
            {fill(person.origin.trade === null ? t.origin : t.originTrade, {
              place: person.origin.place, family: creation.families[person.origin.family].toLocaleLowerCase('it'), trade: person.origin.trade === null ? '' : it.career.ability[person.origin.trade],
            })}
          </p>
        )}
        {!isDead && !isPlayer && <TalksWith personId={person.id} />}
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
      {isOver && <p className="person-over" role="note">{isPlayer ? p.overLimitMine : p.overLimit}</p>}
      {roles.length === 0 ? <p className="quiet">{isPlayer ? p.noRolesMine : p.noRoles}</p> : (
        <ul className="person-roles">
          {roles.map((role) => (
            <li key={`${role.companyId} ${role.kind} ${role.area}`}>
              <span>{roleText(role)}</span>
              <MarkedLink id={role.companyId} name={role.companyName} className="company-link" />
              <span className="quiet num">{role.sinceIso !== null && fill(p.since, { date: fmtDate(role.sinceIso) })}</span>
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

function Relatives({ person: { id, family, isPlayer } }: { person: PersonView }) {
  const [isOpen, setOpen] = useState(false);
  // Where the family counts there is a tree of it: not in a game begun before characters, until they have one.
  const hasTree = useRelationsCount();
  // One left over takes no more room than the button would.
  const shown = isOpen || family.relatives.length <= FIRST_RELATIVES + 1 ? family.relatives : family.relatives.slice(0, FIRST_RELATIVES);
  const left = family.relatives.length - shown.length;
  return (
    <Panel
      title={t.relatives} testId="person-relatives"
      side={hasTree && family.relatives.length > 0 && <Link to="family" params={{ personId: id }}>{isPlayer ? familyPage.myTree : familyPage.hisTree}</Link>}
    >
      {family.relatives.length === 0 ? <p className="quiet">{isPlayer ? t.noRelativesMine : t.noRelatives}</p> : (
        <ul className="person-relatives">
          {shown.map(({ id, name, sex, tie, isDead = false }) => (
            <li key={id}>
              <PersonFace id={id} name={name} size="card" dead={isDead} />
              <span className="person-relative">
                <PersonLink id={id} name={name} />
                <span className="quiet">{relationWord(tie, sex)}{isDead && `, ${t.dead}`}</span>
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
  /** Where traits count in this game. */
  reach?: 'world' | 'player';
  /** What else there is to say under the abilities. */
  note?: string;
  /** After all the rest. */
  children?: ReactNode;
}

export function PersonCard({ person, reach = 'world', note, children }: Props) {
  const { abilities, isPlayer, alive } = person;
  const sex = useFace(person.id)?.sex;
  return (
    <div className="person-card" data-testid="person-page">
      <Head person={person} />
      <div className="person-body">
        <div>
          {alive && !isChild(person) && <Posts person={person} />}
          {alive && !isChild(person) && <Owned person={person} />}
          <PastRoles roles={person.pastRoles} testId="person-past-roles" />
          <Life id={person.id} lines={person.life} isMine={isPlayer} toldFrom={person.toldFrom} />
        </div>
        <div>
          {/* Of a relative who has yet to give the player a reason to think anything nothing is said: they were never strangers. */}
          {(person.opinion !== null || (!isChild(person) && person.relation === undefined)) && <OpinionPanel person={person} />}
          {person.moments.length > 0 && <Panel title={moments.title} testId="person-moments"><MomentList person={{ firstName: person.name.split(' ')[0]!, lastName: person.name.split(' ').slice(1).join(' '), sex: sex ?? 'm' }} moments={person.moments} /></Panel>}
          <Relatives person={person} />
          {alive && (isPlayer || person.realName !== 'whole') && <TraitsPanel person={person} reach={reach} />}
          {abilities.length > 0 && (
            <Abilities
              views={abilities} first={askedFor(person)} mark={isPlayer ? it.career.forMyPost : it.career.forPost} isMine={isPlayer} note={note}
            />
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
