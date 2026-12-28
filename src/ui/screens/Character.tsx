import { useState } from 'react';
import type { CharacterView, RulesView } from '../../engine/viewTypes';
import { estatePage } from '../../i18n/estatePage';
import { fmtExactMoney, fmtMoney, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { personCard } from '../../i18n/person';
import { rateText } from '../components/actions/ActionForm';
import { ProposalButton } from '../components/ConfirmDialog';
import type { Proposal } from '../components/ConfirmDialog';
import { EstimateText } from '../components/EstimateText';
import { Link } from '../components/Link';
import { Money } from '../components/Money';
import { owedOf } from '../components/estate/Due';
import { Fact, Panel } from '../components/Panel';
import { PostNow } from '../components/Candidates';
import { late } from '../components/late';
import { PersonLink } from '../components/PersonLink';
import { PersonFace } from '../components/person/Portrait';
import { TraitBadges } from '../components/person/Traits';
import { Said } from '../components/Said';
import { WorldNumber } from '../components/WorldNumber';
import { useSaidToday } from '../useSaidToday';
import { useSimQuery } from '../useSimQuery';

const t = it.character;
const LEVELS = [0, 1, 2] as const;

/** With all that the family costs: it changes with the way of life too. */
function change(me: CharacterView, level: 0 | 1 | 2): Proposal {
  return {
    title: t.confirm,
    text: fill(t.confirmText, { level: t.levelsInText[level], amount: fmtExactMoney(me.livingAtM[level]) }),
    facts: [
      { label: t.livingBefore, value: fmtExactMoney(me.livingM) },
      { label: t.livingAfter, value: fmtExactMoney(me.livingAtM[level]) },
      { label: t.monthlyAfter, value: fmtExactMoney(me.salaryM - me.livingAtM[level]) },
    ],
    command: { c: 'setLifestyle', level },
    done: '',
  };
}

function Lifestyle({ me, rules }: { me: CharacterView; rules: RulesView }) {
  return (
    <Panel title={t.lifestyle}>
      <p className="quiet">{t.lifestyleNote}</p>
      <ul className="levels">
        {LEVELS.map((level) => {
          const cost = rules.lifestyles[level];
          const isCurrent = me.lifestyle === level;
          return (
            <li key={level} className={isCurrent ? 'chosen' : undefined} aria-current={isCurrent || undefined}>
              <h3>{t.levels[level]}</h3>
              <p className="level-cost num">{fmtMoney(cost)}</p>
              <p className="quiet">{t.perMonth}</p>
              {isCurrent ? (
                <p className="level-current">{t.current}</p>
              ) : (
                <ProposalButton label={t.choose} proposal={change(me, level)} />
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function Accounts({ me, rules }: { me: CharacterView; rules: RulesView }) {
  return (
    <Panel title={t.money}>
      <dl className="pairs">
        <Fact label={t.cash}>
          <Money value={me.cash} />
        </Fact>
        <Fact label={t.netWorth} help={it.overview.netWorthHelp}>
          <EstimateText value={me.netWorth} />
        </Fact>
        <Fact label={t.salary}>{me.salaryM === 0 ? t.none : <Money value={me.salaryM} />}</Fact>
        <Fact label={t.living}>
          <Money value={me.livingM} />
        </Fact>
        <Fact label={t.lossCarry} help={t.lossCarryHelp}>
          <Money value={me.lossCarry} />
        </Fact>
        {me.taxDue !== undefined && (
          <Fact label={estatePage.due.label} help={fill(estatePage.due.help, owedOf(me.taxDue).words)}><Money value={owedOf(me.taxDue).left} /></Fact>
        )}
        <Fact label={t.taxPaid}>
          <Money value={me.taxPaidTotal} />
        </Fact>
      </dl>
      <p className="action-note">{fill(t.taxNote, { rate: rateText(rules.taxRate) })}</p>
    </Panel>
  );
}

/** Whom the player knows through their family. */
function Contacts({ contacts }: Pick<CharacterView, 'contacts'>) {
  const words = personCard.contacts;
  return (
    <Panel title={words.title} testId="family-contacts">
      <p className="quiet">{words.lead}</p>
      <ul className="contacts">
        {contacts.map(({ person, post, traits }) => (
          <li key={person.id} className="beside-face">
            <PersonFace id={person.id} name={person.name} size="card" />
            <PersonLink id={person.id} name={person.name} />
            <span className="quiet"><PostNow post={post} /></span>
            <TraitBadges id={person.id} traits={traits} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** The editor comes with the faces of the creation: a part of the game of its own. */
export const useChooser = late(async () => (await import('../components/creation/ChooseCharacter')).ChooseCharacter);

/** In a game begun before characters: it can wait for as long as they like. */
function ToChoose({ me, choose, onDone }: { me: CharacterView; choose: NonNullable<CharacterView['choose']>; onDone(done: string): void }) {
  const words = personCard.choose;
  const [isOpen, setOpen] = useState(false);
  const Chooser = useChooser();
  return (
    <Panel
      title={words.title} testId="choose-character" className="to-choose"
      side={isOpen && <button type="button" className="control small" onClick={() => setOpen(false)}>{words.close}</button>}
    >
      {!isOpen && (
        <>
          <p>{words.lead}</p>
          <p className="quiet">{words.still}</p>
          <p>{words.begins}</p>
          <p className="choose-open"><button type="button" className="control" disabled={Chooser === null} onClick={() => setOpen(true)}>{words.open}</button></p>
        </>
      )}
      {isOpen && Chooser !== null && <Chooser me={me} choose={choose} onDone={onDone} />}
    </Panel>
  );
}

/** What they do and can do is told elsewhere. */
function ToCareer() {
  return (
    <Panel title={it.career.title}>
      <p className="quiet">{it.career.toCareerLead}</p>
      <p className="career-link">
        <Link to="career">{it.career.toCareer}</Link>
      </p>
    </Panel>
  );
}

/** Who the player is, what they earn and spend, and how they live. */
export function Character() {
  const character = useSimQuery<CharacterView | null>('character');
  const rules = useSimQuery<RulesView>('rules');
  const me = character.answer?.value;
  const [done, setDone] = useSaidToday();
  return (
    <section className="screen page">
      {me && rules.answer && (
        <>
          <header className="company-head">
            <h1 className="character-name">
              <PersonFace id={me.id} name={me.name} size="card" />
              {me.name}
            </h1>
            <p className="company-tags quiet">
              <span>
                {it.newGame.sexes[me.sex]}, {fill(t.age, { n: fmtNumber(me.age) })}
              </span>
              <Link to="person" params={{ personId: me.id }}>{personCard.mine}</Link>
              <WorldNumber seed={rules.answer.value.seed} />
            </p>
          </header>
          {done !== null && <Said text={done} />}
          {me.choose !== null && <ToChoose me={me} choose={me.choose} onDone={setDone} />}
          <div className="company-grid">
            <div>
              <Lifestyle me={me} rules={rules.answer.value} />
              {me.contacts.length > 0 && <Contacts contacts={me.contacts} />}
            </div>
            <div>
              <Accounts me={me} rules={rules.answer.value} />
              <ToCareer />
            </div>
          </div>
        </>
      )}
      {!me && character.failed && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
