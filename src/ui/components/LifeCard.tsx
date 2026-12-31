/** What has happened in the life of the player and waits for a choice: who it is about, large, what they say, what can be done and at what price; and what came of it. */
import { useEffect, useId, useRef, useState } from 'react';
import type { Id } from '../../engine/types';
import type { CharacterView, LifeCardView, LifeOptionView, LifeStake, LifePerson, NewsView, PersonView } from '../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtNumber, fmtPay } from '../../i18n/format';
import { fill } from '../../i18n/it';
import { yourRelation } from '../../i18n/family';
import { lifeCard as t, lifeCardText, lifeNewsText, pointsText } from '../../i18n/lifeEvents';
import { myTraitText } from '../../i18n/myTraits';
import { said } from '../../i18n/publicLife';
import { publicPage } from '../../i18n/publicPage';
import { tieWord } from '../../i18n/relations';
import { useTraitsReach } from '../reach';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';
import { MarkedLink } from './CompanyMark';
import { Changes, Met } from './LifeEnds';
import { ConfirmDialog } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { TraitMark } from './creation/marks';
import { PersonFace } from './person/Portrait';
import { outfitOf } from './person/view';
import { PersonLink } from './PersonLink';
import { answerText, costText, truthText } from './publicLife/said';
import { SaidWhat } from './publicLife/Talk';
import { ANSWERS } from './publicLife/offerCards';
import { daysLeft } from './RoundTerms';
import './publicLife/publicLife.css';
import './lifeCard.css';

const { offers } = publicPage;
/** What somebody may wish for, among what a choice may bring besides. */
const HOPED: readonly LifeStake[] = ['mayAlly', 'mayPeace'];

/** For how long what came of a choice is still told here; the news keep it. */
const TOLD_DAYS = 60;
const DAY_MS = 86_400_000;
const ENDS = 4;
/** For so many days what came of a choice just made is told large, unless something else waits. */
const LARGE_DAYS = 7;

const nameOf = ({ firstName, lastName }: LifePerson) => `${firstName} ${lastName}`;

/** The one that waits least first. */
export const byLifeDeadline = (a: LifeCardView, b: LifeCardView): number => Date.parse(a.deadlineIso) - Date.parse(b.deadlineIso) || a.id - b.id;

/** What a card says; plain words for one that has none of its own, which can still be answered. */
function wordsOf(card: LifeCardView) {
  const known = lifeCardText(card.defId, { person: card.person, company: card.company?.name ?? null, isReal: card.company?.isReal });
  const { title, situation, option } = t.unknown;
  return {
    title: known?.title ?? title,
    situation: known?.situation ?? situation,
    labelOf: (i: number) => known?.options[i]?.label ?? fill(option, { n: fmtNumber(i + 1) }),
  };
}

export const lifeTitle = (card: LifeCardView): string => wordsOf(card).title;

/** What an option takes however it ends, in words. */
export function priceText({ money, attention }: Pick<LifeOptionView, 'money' | 'attention'>): string {
  const { none, spend, lend, lendOne, attention: many, attentionOne } = t.price;
  const parts: string[] = [];
  if (money !== null) {
    const months = money.months ?? 0;
    parts.push(fill(money.how === 'spend' ? spend : months === 1 ? lendOne : lend, { sum: fmtExactMoney(money.amount), n: fmtNumber(months) }));
  }
  if (attention !== null) parts.push(fill(attention.months === 1 ? attentionOne : many, { points: pointsText(attention.points), n: fmtNumber(attention.months) }));
  return parts.length === 0 ? none : parts.join(' ');
}

/** Of an offer to be in the advertising of a company, taken as it is: what it brings. Of anything else, what it takes. */
const bringsOrTakes = (one: LifeOptionView, offer: LifeCardView['offer']): string => (offer !== undefined && one.option === ANSWERS.sign ? fill(t.price.brings, { sum: fmtPay(12 * offer.years * offer.payM) }) : answerText(one) ?? priceText(one));

/** The face, dressed as they are on their own card. */
function Likeness({ id, name }: { id: Id; name: string }) {
  const { answer } = useSimQuery<PersonView | null>('person', id);
  return <PersonFace id={id} name={name} size="page" {...(answer?.value ? outfitOf(answer.value) : {})} />;
}

/** The player, where it is about nobody else. */
function MyLikeness() {
  const me = useSimQuery<CharacterView | null>('character').answer?.value;
  return me ? <Likeness id={me.id} name={me.name} /> : <span className="portrait portrait-page" aria-hidden="true" />;
}

/** Who it is about. */
function Who({ card: { person, tie, relation } }: { card: LifeCardView }) {
  if (person === null) {
    return (
      <figure className="life-who">
        <MyLikeness />
        <figcaption>{t.about}</figcaption>
      </figure>
    );
  }
  return (
    <figure className="life-who">
      <Likeness id={person.id} name={nameOf(person)} />
      <figcaption>
        <PersonLink id={person.id} name={nameOf(person)} className="life-name" />
        {tie !== null && <span className={`life-tie tie-${tie}`}>{relation !== null && tie !== 'courted' ? yourRelation(relation, person.sex) : tie === 'parent' || tie === 'courted' || tie === 'spouse' || tie === 'child' || tie === 'relative' ? t[tie][person.sex] : tieWord(tie, person.sex)}</span>}
      </figcaption>
    </figure>
  );
}

/** The trait of the player that opens an option to them. */
function ByTrait({ trait }: { trait: NonNullable<LifeOptionView['trait']> }) {
  const sex = useSimQuery<CharacterView | null>('character').answer?.value?.sex;
  const reach = useTraitsReach() ?? 'world';
  const name = sex === undefined ? undefined : myTraitText(trait, sex, reach)?.name;
  return (
    <span className="life-trait">
      <TraitMark id={trait} size={18} /> {name !== undefined && fill(t.byTrait, { trait: name.toLocaleLowerCase('it') })}
    </span>
  );
}

/** The whole of an option is the button: its words, how it may end and what it takes. */
function Option({ one, offer, label, cardId, onAnswered }: { one: LifeOptionView; offer: LifeCardView['offer']; label: string; cardId: Id; onAnswered(): void }) {
  const [asking, setAsking] = useState(false);
  const id = useId(), price = bringsOrTakes(one, offer);
  const proposal: Proposal = {
    title: t.confirm,
    text: `${label}.`,
    facts: [],
    note: [`${t.risk[one.risk]}.`, price, ...(one.money?.how === 'lend' ? [t.lendHelp] : []), ...one.stakes.map((stake) => t.stakes[stake]), t.confirmNote].join(' '),
    command: { c: 'answerLife', cardId, option: one.option },
    quiet: true,
    refusals: { notFound: t.gone, notAllowed: t.gone },
    done: t.done,
  };
  return (
    <li>
      <button
        type="button" className="life-option" disabled={one.block !== null} aria-labelledby={`${id}-label`} aria-describedby={`${id}-signs`}
        onClick={() => setAsking(true)}
      >
        <span className="life-label" id={`${id}-label`}>{label}</span>
        <span className="life-signs" id={`${id}-signs`}>
          <span className={`setback-risk risk-${one.risk}`} title={one.risk === 'sure' ? undefined : t.riskHelp}>{t.risk[one.risk]}</span>
          <span className="num life-price">{price}</span>
          {[one.stakes.filter((stake) => !HOPED.includes(stake)), one.stakes.filter((stake) => HOPED.includes(stake))].map((some, i) => some.length > 0 && <span key={i} className={`life-stakes${i === 1 ? ' hoped' : ''}`}>{some.map((stake) => t.stakes[stake]).join(' ')}</span>)}
          {one.trait !== null && <ByTrait trait={one.trait} />}
          {one.block !== null && <span className="life-block">{t.noCash}</span>}
        </span>
      </button>
      {asking && (
        <ConfirmDialog
          proposal={proposal}
          onCancel={() => setAsking(false)}
          onDone={() => {
            setAsking(false);
            onAnswered();
          }}
        />
      )}
    </li>
  );
}

/** Of a company that would pay for the player's face: what it offers, and what it would do to how much they are believed. The words of the card say no figure. */
function Offered({ offer: { payM, years, clash, beliefAfter } }: { offer: NonNullable<LifeCardView['offer']> }) {
  return (
    <p className="life-offer num" data-testid="life-offer">
      <strong>{fill(offers.pay, { pay: fmtPay(payM) })}</strong> {years === 1 ? offers.years.one : fill(offers.years.many, { n: fmtNumber(years) })}, {offers.beforeTax}.{' '}
      <span className={clash === null ? 'quiet' : 'public-clash'}>{clash === null ? `${publicPage.sign.belief}: ${publicPage.beliefs[beliefAfter].toLocaleLowerCase('it')}.` : fill(offers.clash, { company: clash.companyName })}</span>
    </p>
  );
}

/** Of what is said of the player, whose words are at the beginning of the card: whether it is true, and what it costs who says nothing. */
function About({ fact }: { fact: NonNullable<LifeCardView['fact']> }) {
  return (
    <p className="life-cost num">
      {truthText(fact)} <span className="public-clash">{costText(fact)}{fact.cost.mayLeave > 0 && ` ${said.mayLeave}`}</span>
    </p>
  );
}

function LifeCard({ card, onAnswered }: { card: LifeCardView; onAnswered(): void }) {
  const id = useId();
  const { title, situation, labelOf } = wordsOf(card);
  return (
    <article className={card.fact === undefined ? 'life-card' : 'life-card of-said'} data-testid="life-card" aria-labelledby={id}>
      <Who card={card} />
      <div className="life-told">
        <p className="life-theme">
          {t.themes[card.theme]}
          {card.company !== null && <MarkedLink id={card.company.id} name={card.company.name} className="company-link" />}
        </p>
        <h3 id={id}>{title}</h3>
        {/* First what it is that is said: the rest of the words are about that. */}
        <p className="life-situation">{card.fact !== undefined && <><span data-testid="life-said"><SaidWhat what={card.fact} /></span> </>}{situation}</p>
        {card.offer !== undefined && <Offered offer={card.offer} />}
        {card.fact !== undefined && <About fact={card.fact} />}
        {/* As they come: the order says nothing of them, and `option` is the number to answer with. */}
        <ol className="life-options" aria-label={t.options}>
          {card.options.map((one) => <Option key={one.option} one={one} offer={card.offer} label={labelOf(one.option)} cardId={card.id} onAnswered={onAnswered} />)}
        </ol>
        <p className="life-deadline num">
          <strong>{fill(t.deadline, { date: fmtDate(card.deadlineIso), left: daysLeft(card.daysLeft) })}</strong>{' '}
          <span className="quiet">{fill(t.silence, { option: labelOf(card.prudent) })}</span>
        </p>
      </div>
    </article>
  );
}

/** What came of it: of a choice just made, large and with the focus, for the button that made it is gone. */
function After({ news, isNew }: { news: NewsView; isNew: boolean }) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isNew) place.current?.focus();
  }, [isNew]);
  const { about, data } = news;
  const words = lifeCardText(String(data.def), { person: about ?? null, company: news.companyName, isReal: news.isReal });
  const option = news.kind === 'lifeSettled' ? words?.options[Number(data.option)] : undefined;
  const result = data.result === 'good' || data.result === 'bad' ? data.result : 'open';
  return (
    <li className={`life-after after-${result}${isNew ? ' life-new' : ''}`}>
      <div ref={place} role={isNew ? 'status' : undefined} tabIndex={-1}>
        {/* Of a choice just made the same face as on its card, and in the same clothes. */}
        {isNew ? (about == null ? <MyLikeness /> : <Likeness id={about.id} name={nameOf(about)} />)
          : about != null && <PersonFace id={about.id} name={nameOf(about)} size="card" dead={data.why === 'died'} />}
        <div>
          <p className="life-after-head">
            <strong>{words?.title}</strong> <span className="quiet num">{fmtDate(news.dateIso)}</span>
          </p>
          <p className="life-said">{lifeNewsText(news)}</p>
          {news.met !== undefined && <p><Met met={news.met} /></p>}
          {news.changed !== undefined && <Changes changed={news.changed} name={about == null ? null : nameOf(about)} />}
          {option !== undefined && <p className="quiet">{fill(t.chosen[data.by === 'silence' ? 'silence' : 'player'], { option: option.label })}</p>}
        </div>
      </div>
    </li>
  );
}

/** The cards that wait, soonest first, and what came of the latest: nothing at all with neither. */
export function LifeCards({ cards }: { cards: LifeCardView[] }) {
  const { answer } = useSimQuery<{ rows: NewsView[] }>('news', 0, 20, true, ['lifeSettled', 'lifeClosed', 'loanEnded']);
  const today = useStore((s) => s.header?.dateIso);
  /** The card just answered, and what had been told before it: what came of it is told as soon as it is known. */
  const [answered, setAnswered] = useState<{ def: string; personId: Id | null; known: Id[] } | null>(null);
  const ended = (answer?.value?.rows ?? []).filter((n) =>
    today !== undefined && Date.parse(today) - Date.parse(n.dateIso) <= TOLD_DAYS * DAY_MS && lifeNewsText(n) !== null);
  const daysSince = (n: NewsView) => (Date.parse(today ?? n.dateIso) - Date.parse(n.dateIso)) / DAY_MS;
  const isNew = (n: NewsView) => answered !== null && cards.length === 0 && daysSince(n) <= LARGE_DAYS && n.kind === 'lifeSettled' && n.data.def === answered.def
    && (n.about?.id ?? null) === answered.personId && !answered.known.includes(n.id);
  if (cards.length === 0 && ended.length === 0) return null;
  const fresh = ended.filter(isNew), older = ended.filter((n) => !isNew(n)).slice(0, ENDS);
  const list = (rows: NewsView[]) => rows.length > 0 && <ul className="life-afters">{rows.map((n) => <After key={n.id} news={n} isNew={isNew(n)} />)}</ul>;
  return (
    <section className="life-cards" data-testid="life-cards" aria-label={t.title}>
      <h2>{t.title}</h2>
      {list(fresh)}
      {[...cards].sort(byLifeDeadline).map((card) => (
        <LifeCard
          key={card.id} card={card}
          onAnswered={() => setAnswered({ def: card.defId, personId: card.person?.id ?? null, known: ended.map((n) => n.id) })}
        />
      ))}
      {older.length > 0 && (
        <div className="life-ends" data-testid="life-ends">
          <h3>{t.after}</h3>
          {list(older)}
        </div>
      )}
    </section>
  );
}
