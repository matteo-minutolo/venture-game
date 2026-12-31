/** What is being said of who is played: what it is, whether it is true, what it takes, and the one answer to it; and, once they have answered, what it still does. Nothing at all while nothing is said. */
import { useId } from 'react';
import type { DecisionsView, LifeCardView, SaidAbout, TalkView } from '../../../engine/viewTypes';
import { fmtDate } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { lifeCard, lifeCardText } from '../../../i18n/lifeEvents';
import { publicNews, said as t, saidText } from '../../../i18n/publicLife';
import { followersText } from '../../../i18n/publicPage';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { Link } from '../Link';
import { PersonLink } from '../PersonLink';
import { Sentence } from '../Sentence';
import { answerText, costText, lossPart, truthText } from './said';
import { roughly } from './words';

const n = t.now;

/** The sentence, with the way to whom or what it is about. */
export function SaidWhat({ what }: { what: SaidAbout }) {
  const { name, about } = what, text = saidText(what) ?? '', at = text.indexOf(name);
  if (about === undefined || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      {about.kind === 'person' ? <PersonLink id={about.id} name={name} /> : about.kind === 'company' ? <Link to="company" params={{ companyId: about.id }}>{name}</Link> : <Link to="family" params={{ houseId: about.id }}>{name}</Link>}
      {text.slice(at + name.length)}
    </>
  );
}

/** Each with what it may bring and risk, against what silence takes; to choose one is the same as on its card. */
function Answers({ card, onSaid }: { card: LifeCardView; onSaid(text: string): void }) {
  const id = useId(), words = lifeCardText(card.defId, { person: card.person, company: card.company?.name ?? null }), labelOf = (option: number) => words?.options[option]?.label ?? fill(lifeCard.unknown.option, { n: String(option + 1) });
  return (
    <div className="talk-answers">
      <h3 id={id} className="found-unseen">{n.answers}</h3>
      <ul aria-labelledby={id}>
        {card.options.map((one) => {
          const label = labelOf(one.option), ends = answerText(one) ?? '';
          return (
            <li key={one.option}>
              <ProposalButton
                className="talk-answer" name={`${label}. ${lifeCard.risk[one.risk]}. ${ends}`} onDone={onSaid}
                label={<><b>{label}</b><span className={`setback-risk risk-${one.risk}`}>{lifeCard.risk[one.risk]}</span><span className="talk-ends">{ends}</span></>}
                proposal={{ title: lifeCard.confirm, text: `${label}.`, facts: [], note: `${lifeCard.risk[one.risk]}. ${ends} ${lifeCard.confirmNote}`, command: { c: 'answerLife', cardId: card.id, option: one.option }, quiet: true, refusals: { notFound: lifeCard.gone, notAllowed: lifeCard.gone }, done: n.done }}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Waiting({ talk, onSaid }: { talk: TalkView; onSaid(text: string): void }) {
  const card = useSimQuery<DecisionsView>('decisions').answer?.value?.life.find(({ id }) => id === talk.cardId);
  if (card?.fact === undefined) return null;
  const { fact } = card, silence = lifeCardText(card.defId, { person: null, company: null })?.options[card.prudent]?.label ?? '';
  return (
    <section className="public-talk waits" data-testid="public-talk">
      <div>
        <h2>{n.title} <span className="quiet num">{fill(n.since, { date: fmtDate(talk.sinceIso) })}</span></h2>
        <p className="talk-what"><SaidWhat what={talk.what} /></p>
        <p className="num">{truthText(fact)}</p>
        <p className="num">{costText(fact)}{fact.cost.mayLeave > 0 && ` ${t.mayLeave}`}</p>
        <p className="quiet num">{fill(n.deadline, { date: fmtDate(card.deadlineIso), option: silence })}</p>
      </div>
      <Answers card={card} onSaid={onSaid} />
    </section>
  );
}

/** `onSaid`: told once it has been answered, for the button that did it is gone. */
export function Talk({ talk, onSaid }: { talk: TalkView; onSaid(text: string): void }) {
  if (talk.answered === null) return <Waiting talk={talk} onSaid={onSaid} />;
  const { how, went, dateIso, lost, ended } = talk.answered;
  return (
    <section className="public-talk" data-testid="public-talk">
      <div>
        <h2>{n.was} <span className="quiet num">{fill(n.since, { date: fmtDate(talk.sinceIso) })}</span></h2>
        <p><SaidWhat what={talk.what} /></p>
        <p className="num">{fill(n.answered, { date: fmtDate(dateIso), what: publicNews.publicAnswer[how][went] })}{lost >= 100 && ` ${fill(n.lost, { n: followersText(roughly(lost)) })}`}</p>
      </div>
      <div>
        {ended.map(({ id, name, isReal }) => <p key={id}><Sentence template={isReal === true ? n.endedPlain : n.ended} words={{ company: <Link to="company" params={{ companyId: id }}>{name}</Link> }} /></p>)}
        {talk.companies.length === 0 ? <p className="quiet">{n.over}</p> : (
          <>
            {talk.companies.map((one) => {
              const [before, after] = fill(n.loses, { part: lossPart(one), date: fmtDate(one.untilIso) }).split('{company}');
              return <p key={one.id} className="num">{before}<Link to="company" params={{ companyId: one.id }}>{one.name}</Link>{after}</p>;
            })}
            <p className="quiet">{n.again}</p>
          </>
        )}
      </div>
    </section>
  );
}
