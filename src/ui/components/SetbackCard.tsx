/** What has happened in a company and waits for the player alone: a choice, not a vote; and how the last ones went. */
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Id, TraitId } from '../../engine/types';
import type { ChallengeView, CharacterView, CompanyView, DecisionsView, NewsView, SetbackView, SureCost } from '../../engine/viewTypes';
import { fmtDate, fmtNumber, fmtPay } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { areaInText, challenge as c, setback as t } from '../../i18n/mandate';
import { setbackText } from '../../i18n/setbacks';
import { traitText } from '../../i18n/traits';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';
import { MarkedLink } from './CompanyMark';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { TraitSaid } from './person/TraitSaid';
import { TraitMark } from './creation/marks';
import { Panel } from './Panel';
import { daysLeft } from './RoundTerms';
import './setbackCard.css';

/** For how long how one went is still told here; the news keep it. */
const TOLD_DAYS = 60;
const DAY_MS = 86_400_000;

/** What a card says; plain words for a kind that has none of its own, which can still be answered. */
function wordsOf(def: string, names: { company: string; executive?: string }, options: number) {
  const { company } = names;
  const known = setbackText(def, names);
  if (known !== null) return known;
  const { title, situation, option } = t.unknown;
  return {
    title,
    situation: fill(situation, { company }),
    options: Array.from({ length: options }, (_, i) => ({ label: fill(option, { n: fmtNumber(i + 1) }), good: '', bad: '' })),
  };
}

/** The one that waits least first. */
export const bySetbackDeadline = (a: SetbackView, b: SetbackView): number => Date.parse(a.deadlineIso) - Date.parse(b.deadlineIso);

const wordsOfCard = (card: SetbackView) =>
  wordsOf(card.def, { company: card.companyName, executive: card.executive?.name }, card.options.length);

export const setbackTitle = (card: SetbackView): string => wordsOfCard(card).title;

/** What an option costs however it ends. */
function costText({ once, monthly }: SureCost, executive: string | undefined): string {
  const { none, atOnce, forMonths, forOneMonth, whileThere, somebody } = t.cost;
  const parts = monthly.map(({ amount, months }) =>
    fill(months === null ? whileThere : months === 1 ? forOneMonth : forMonths, {
      amount: fmtPay(amount), n: fmtNumber(months ?? 0), executive: executive ?? somebody,
    }));
  if (once > 0) parts.unshift(fill(atOnce, { amount: fmtPay(once) }));
  return parts.length === 0 ? none : `${t.cost.sure} ${parts.join(t.cost.and)}.`;
}

/** The head of a card: that it is no vote, where it has happened if that is not clear, and what. */
function Head({ tag, help, title, company }: { tag: string; help?: string; title: string; company: { id: Id; name: string } | null }) {
  return (
    <h3 className="motion-title">
      <span className="tag tag-setback" title={help}>
        {tag}
      </span>
      {company !== null && (
        <>
          <MarkedLink id={company.id} name={company.name} className="company-link" />{' '}
        </>
      )}
      <span className="setback-title">{title}</span>
    </h3>
  );
}

/** Beside a choice that is there only for who has that trait: its mark, and that it is theirs. */
function ByTrait({ trait, id }: { trait: TraitId; id: string }) {
  // The word for a trait changes with who has it.
  const me = useSimQuery<CharacterView | null>('character').answer?.value;
  const name = me ? traitText(trait, me.sex)?.name : undefined;
  return (
    <span className="setback-trait" id={id} data-testid="setback-trait">
      <TraitMark id={trait} size={18} /> {name !== undefined && fill(t.byTrait, { trait: name })}
    </span>
  );
}

interface CardProps {
  card: SetbackView;
  showCompany: boolean;
  onAnswered(): void;
}

function SetbackCard({ card, showCompany, onAnswered }: CardProps) {
  const id = useId();
  const { companyId, companyName, options, prudent, area } = card;
  const words = wordsOfCard(card);
  const labelOf = (option: number) => words.options[option]?.label ?? fill(t.unknown.option, { n: fmtNumber(option + 1) });
  const proposalOf = ({ option, risk, cost }: SetbackView['options'][number]): Proposal => ({
    title: t.confirm,
    text: `${labelOf(option)}.`,
    facts: [],
    note: `${t.risk[risk]}. ${costText(cost, card.executive?.name)} ${t.confirmNote}`,
    command: { c: 'answerSetback', setbackId: card.id, option },
    quiet: true,
    refusals: { notFound: t.gone, notAllowed: t.gone },
    done: t.done,
  });
  return (
    <li className="setback" data-testid="setback-card">
      <Head tag={t.tag} help={t.tagHelp} title={words.title} company={showCompany ? { id: companyId, name: companyName } : null} />
      <p className="setback-what">{words.situation}</p>
      <ol className="setback-options" aria-label={t.options}>
        {/* As they come: the order says nothing of them, and `option` is the number to answer with. */}
        {options.map((one) => (
          <li key={one.option} className={one.trait === undefined ? undefined : 'by-trait'}>
            <span className="setback-option">
              {labelOf(one.option)}
              {one.trait !== undefined && <ByTrait trait={one.trait} id={`${id}-${one.option}-trait`} />}
            </span>
            <span className="setback-signs" id={`${id}-${one.option}-signs`}>
              <span className={`setback-risk risk-${one.risk} helped`} title={fill(t.riskHelp, { area: areaInText[area] })}>
                {t.risk[one.risk]}
              </span>
              {one.option === prudent && <span className="tag setback-prudent">{t.prudent}</span>}
              <span className="quiet num setback-cost">{costText(one.cost, card.executive?.name)}</span>
            </span>
            <ProposalButton
              label={t.choose}
              name={fill(t.chooseName, { option: labelOf(one.option) })}
              describedBy={`${one.trait === undefined ? '' : `${id}-${one.option}-trait `}${id}-${one.option}-signs`}
              proposal={proposalOf(one)}
              onDone={onAnswered}
            />
          </li>
        ))}
      </ol>
      <p className="setback-deadline num">
        <strong>{fill(t.deadline, { date: fmtDate(card.deadlineIso), left: daysLeft(card.daysLeft) })}</strong>{' '}
        <span className="quiet">{fill(t.silence, { option: labelOf(prudent) })}</span>
      </p>
    </li>
  );
}

type Effort = 0 | 1 | 2;
const EFFORTS: Effort[] = [0, 1, 2];

/** How much a company that everybody can see may be overtaken spends against it. It can be changed at any time: nothing to confirm. */
function ChallengeCard({ company, answer, noProduct = false, showCompany = false }: {
  company: { id: Id; name: string };
  answer: NonNullable<CompanyView['challengeAnswer']>;
  /** Nobody heads the product, as far as the page knows. */
  noProduct?: boolean;
  showCompany?: boolean;
}) {
  const run = useStore((s) => s.run);
  const id = useId();
  const [refusal, setRefusal] = useState<string | null>(null);
  const choose = async (effort: Effort) => {
    const why = await run({ c: 'answerChallenge', companyId: company.id, effort });
    setRefusal(why === null ? null : it.errors[why]);
  };
  return (
    <li className="setback" data-testid="challenge-card">
      <Head tag={c.tag} title={c.title} company={showCompany ? company : null} />
      <p className="setback-what">{fill(c.situation, { company: company.name })}</p>
      <fieldset className="efforts">
        <legend>{c.effort}</legend>
        {EFFORTS.map((effort) => (
          <label key={effort} className="effort">
            <input
              type="radio"
              name={`${id}-effort`}
              checked={answer.effort === effort}
              aria-describedby={`${id}-${effort}`}
              onChange={() => void choose(effort)}
              // As for the other boxes: after a click of the mouse Space starts time again.
              onClick={(e) => e.detail > 0 && e.currentTarget.blur()}
            />
            <span>{c.efforts[effort]}</span>
            <span className="quiet" id={`${id}-${effort}`}>
              {c.costs[effort]}
            </span>
          </label>
        ))}
      </fieldset>
      <p className="setback-deadline" aria-live="polite">
        <span className="helped" title={c.outlookHelp}>
          {c.outlook}
        </span>
        : <strong className={`outlook-${answer.outlook}`}>{c.outlooks[answer.outlook]}</strong>.{' '}
        <span className="quiet">
          {noProduct && `${c.noProduct} `}
          {c.change}
        </span>
      </p>
      {refusal !== null && (
        <p className="refusal" role="alert">
          {refusal}
        </p>
      )}
    </li>
  );
}

/** How one ended, by whose choice. */
function Outcome({ news, showCompany, isNew }: { news: NewsView; showCompany: boolean; isNew: boolean }) {
  const line = useRef<HTMLDivElement>(null);
  // The button that made the choice is gone with its card: the keyboard goes to what came of it.
  useEffect(() => {
    if (isNew) line.current?.focus();
  }, [isNew]);
  const option = Number(news.data.option);
  const result = news.data.result === 'good' ? 'good' : 'bad';
  const words = wordsOf(String(news.data.def), { company: news.companyName ?? it.common.none }, option + 1);
  const chosen = words.options[option];
  const by = news.data.by === 'silence' ? 'silence' : 'player';
  return (
    <li className={`setback-outcome outcome-${result}`}>
      <div ref={line} role={isNew ? 'status' : undefined} tabIndex={-1}>
        <p>
          <strong>{t.result[result]}</strong>
          {`: ${words.title}. `}
          {showCompany && news.companyId !== null && news.companyName !== null && <MarkedLink id={news.companyId} name={news.companyName} />}{' '}
          <span className="quiet num">{fmtDate(news.dateIso)}</span>
        </p>
        {chosen !== undefined && (
          <p>
            <span className="quiet">{fill(t.by[by], { option: chosen.label })}</span> {chosen.good !== '' && chosen[result]}
          </p>
        )}
        <TraitSaid marks={news.marks} which={news.id} around={{ ended: result }} />
      </div>
    </li>
  );
}

interface Props {
  cards: SetbackView[];
  /** The page of one company: its cards alone, and nothing of the others. */
  companyId?: Id;
  /** Its answer to who may overtake it. */
  children?: ReactNode;
}

/** The cards that wait, soonest first, and how the latest ended: no box at all with neither. */
export function Setbacks({ cards, companyId, children }: Props) {
  const { answer } = useSimQuery<{ rows: NewsView[] }>('news', 0, 20, true, ['setbackSettled']);
  const today = useStore((s) => s.header?.dateIso);
  /** The card just answered, and the ends told before it (their ids say nothing of which came first): how it ended is told as soon as it is known. */
  const [answered, setAnswered] = useState<{ companyId: Id; def: string; known: Id[] } | null>(null);
  const ended = (answer?.value?.rows ?? []).filter((n) =>
    (companyId === undefined || n.companyId === companyId) && (n.data.by === 'player' || n.data.by === 'silence')
      && today !== undefined && Date.parse(today) - Date.parse(n.dateIso) <= TOLD_DAYS * DAY_MS);
  const isNew = (n: NewsView) => answered !== null && n.companyId === answered.companyId && n.data.def === answered.def && !answered.known.includes(n.id);
  const mine = cards.filter((card) => companyId === undefined || card.companyId === companyId).sort(bySetbackDeadline);
  const waits = mine.length > 0 || Boolean(children);
  if (!waits && ended.length === 0) return null;
  return (
    <Panel title={t.title} className="setbacks" testId="setbacks">
      {mine.length > 0 && <p className="quiet motions-lead">{t.lead}</p>}
      {waits && (
        <ul className="setback-list">
          {mine.map((card) => (
            <SetbackCard
              key={card.id}
              card={card}
              showCompany={companyId === undefined}
              onAnswered={() => setAnswered({ companyId: card.companyId, def: card.def, known: ended.map((n) => n.id) })}
            />
          ))}
          {children}
        </ul>
      )}
      {ended.length > 0 && (
        <section className="setback-ends" data-testid="setback-outcomes">
          <h3>{t.outcomes}</h3>
          <ul>
            {ended.slice(0, companyId === undefined ? 5 : 2).map((n) => (
              <Outcome key={n.id} news={n} showCompany={companyId === undefined} isNew={isNew(n)} />
            ))}
          </ul>
        </section>
      )}
    </Panel>
  );
}

/** The companies that somebody may overtake, among all that is to be decided. */
export const Challenges = ({ challenges }: { challenges: ChallengeView[] }) => challenges.map(({ companyId, companyName, ...answer }) => (
  <ChallengeCard key={companyId} company={{ id: companyId, name: companyName }} answer={answer} showCompany />
));

/** On the page of a company where the player decides about them. */
export function CompanySetbacks({ view, company }: { view: CompanyView; company: { id: Id; name: string } }) {
  const { answer } = useSimQuery<DecisionsView>('decisions');
  const { challengeAnswer, governance } = view;
  return (
    <Setbacks cards={answer?.value?.setbacks ?? []} companyId={company.id}>
      {challengeAnswer !== null && (
        <ChallengeCard company={company} answer={challengeAnswer} noProduct={governance !== null && governance.execs.product === null} />
      )}
    </Setbacks>
  );
}
