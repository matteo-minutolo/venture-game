import type { CharacterView, FameRankingView, PersonView, RulesView } from '../../engine/viewTypes';
import { fmtExactMoney, fmtMoney, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { rateText } from '../components/actions/ActionForm';
import { ProposalButton } from '../components/ConfirmDialog';
import type { Proposal } from '../components/ConfirmDialog';
import { EstimateText } from '../components/EstimateText';
import { Fame } from '../components/Governance';
import { Money } from '../components/Money';
import { Fact, Panel } from '../components/Panel';
import { PersonLink } from '../components/PersonLink';
import { Stars } from '../components/Stars';
import { WorldNumber } from '../components/WorldNumber';
import { useSimQuery } from '../useSimQuery';

const t = it.character;
const LEVELS = [0, 1, 2] as const;

function change(me: CharacterView, level: 0 | 1 | 2, cost: number): Proposal {
  return {
    title: t.confirm,
    text: fill(t.confirmText, { level: t.levelsInText[level], amount: fmtExactMoney(cost) }),
    facts: [
      { label: t.livingBefore, value: fmtExactMoney(me.livingM) },
      { label: t.livingAfter, value: fmtExactMoney(cost) },
      { label: t.monthlyAfter, value: fmtExactMoney(me.salaryM - cost) },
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
                <ProposalButton label={t.choose} proposal={change(me, level, cost)} />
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
        <Fact label={t.taxPaid}>
          <Money value={me.taxPaidTotal} />
        </Fact>
      </dl>
      <p className="action-note">{fill(t.taxNote, { rate: rateText(rules.taxRate) })}</p>
    </Panel>
  );
}

/** The player's fame, which everybody sees, and their skill, which only they know exactly; with the way to their card. */
function Standing({ teamCounts }: { teamCounts: boolean }) {
  // Their place among the famous says who they are, too.
  const me = useSimQuery<FameRankingView>('fameRanking', 0).answer?.value;
  if (!me?.me) return null;
  return <StandingOf id={me.me.id} rank={me.me.rank} total={me.total} teamCounts={teamCounts} />;
}

function StandingOf({ id, rank, total, teamCounts }: { id: number; rank: number; total: number; teamCounts: boolean }) {
  const person = useSimQuery<PersonView | null>('person', id).answer?.value;
  if (!person) return null;
  const used = { used: fmtNumber(person.attention), limit: fmtNumber(person.attentionLimit) };
  return (
    <Panel title={t.standing} testId="standing">
      <dl className="pairs">
        <Fact label={t.fame} help={it.person.fameHelp}>
          <Fame stars={person.fameStars} />
        </Fact>
        {person.skillStars !== null && (
          <Fact label={t.skill} help={it.person.skillMine}>
            <Stars {...person.skillStars} />
          </Fact>
        )}
        <Fact label={t.fameRank}>
          <span className="num">{fill(t.rankOf, { rank: fmtNumber(rank), total: fmtNumber(total) })}</span>
        </Fact>
        <Fact label={t.attention} help={it.person.attentionHelp}>
          <span className="num">{fill(t.attentionOf, used)}</span>
        </Fact>
      </dl>
      <p className="action-note">{teamCounts ? t.standingNote : it.governance.oldGame}</p>
      <p className="standing-link">
        <PersonLink id={id} name={t.toCard} />
      </p>
    </Panel>
  );
}

/** Who the player is, what they earn and spend, and how they live. */
export function Character() {
  const character = useSimQuery<CharacterView | null>('character');
  const rules = useSimQuery<RulesView>('rules');
  const me = character.answer?.value;
  return (
    <section className="screen page">
      {me && rules.answer && (
        <>
          <header className="company-head">
            <h1>{me.name}</h1>
            <p className="company-tags quiet">
              <span>
                {it.newGame.sexes[me.sex]}, {fill(t.age, { n: fmtNumber(me.age) })}
              </span>
              <WorldNumber seed={rules.answer.value.seed} />
            </p>
          </header>
          <div className="company-grid">
            <div>
              <Lifestyle me={me} rules={rules.answer.value} />
            </div>
            <div>
              <Accounts me={me} rules={rules.answer.value} />
              <Standing teamCounts={rules.answer.value.teamCounts} />
            </div>
          </div>
        </>
      )}
      {!me && character.failed && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
