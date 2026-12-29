/** What somebody thinks of the player, with every reason and what it weighs; and what may be asked of them. */
import { useEffect, useRef, useState } from 'react';
import type { Id } from '../../../engine/types';
import type { GestureView, NewsView, OpinionView, PersonView } from '../../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtNumber, fmtPctWithArticle } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { lifeCardText, pointsText } from '../../../i18n/lifeEvents';
import { approachText, friendshipText, gestures, moodText, opinion as t, owes, reasonText, tieWord } from '../../../i18n/relations';
import { fillFamily } from '../../../i18n/surnames';
import { useFace } from '../../faces';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { Link } from '../Link';
import { Panel } from '../Panel';
import { Said } from '../Said';
import './opinion.css';

/** With its sign, and the true minus. */
export const signed = (n: number): string => (n > 0 ? `+${fmtNumber(n)}` : n < 0 ? `−${fmtNumber(-n)}` : '0');
export const moodOf = (value: number) => (value >= 60 ? 'fond' : value >= 20 ? 'well' : value > -20 ? 'neutral' : value > -50 ? 'badly' : 'hostile');
const sideOf = (value: number) => (value > 0 ? 'for' : value < 0 ? 'against' : 'even');

/** From -100 to 100, filled from the middle: which side it is on is seen before the number is read. */
export function OpinionBar({ value }: { value: number }) {
  const half = Math.min(100, Math.abs(value)) / 2;
  return (
    <span className={`opinion-bar opinion-${sideOf(value)}`} aria-hidden="true">
      <i style={{ left: `${value < 0 ? 50 - half : 50}%`, width: `${half}%` }} />
    </span>
  );
}

/** The reason in words; of a life card its title, filled in with who it was about. */
export function useReasonText(id: Id, name: string): (reason: OpinionView['reasons'][number]) => string {
  const sex = useFace(id)?.sex ?? 'm';
  return (reason) => reasonText(reason, (cardId) => {
    const [firstName = name, ...rest] = name.split(' ');
    return lifeCardText(cardId, { person: { firstName, lastName: rest.join(' '), sex }, company: reason.companyName })?.title ?? null;
  });
}

function Reasons({ person: { id, name }, reasons }: { person: PersonView; reasons: OpinionView['reasons'] }) {
  const textOf = useReasonText(id, name);
  return (
    <ul className="opinion-reasons" aria-label={t.why}>
      {reasons.map((reason, i) => (
        <li key={i}>
          <span className={`num opinion-weight opinion-${sideOf(reason.value)}`}>{signed(reason.value)}</span>
          <span>
            {textOf(reason)}
            {/* Since years before the game: the day it began would deny it. */}
            {/* Nor has a memory made of more than one a day of its own. */}
            {reason.kind !== 'familyFriend' && !(reason.kind === 'event' && reason.cardId === null) && (reason.companyName !== null || reason.dateIso !== null) && (
              <span className="quiet num"> {[reason.companyName, reason.dateIso === null ? null : fmtDate(reason.dateIso)].filter((x) => x !== null).join(', ')}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** What is asked, in words. */
const askOf = ({ how, ability, via }: GestureView): string =>
  (how === 'mentor' && ability !== null ? fill(t.mentor, { ability: it.career.ability[ability].toLocaleLowerCase('it') }) : how === 'introduction' && via !== null ? fill(t.via, { via: via.name }) : gestures[how]);

function priceOf({ cost, attention, months }: GestureView): string {
  const howLong = months === 1 ? t.oneMonth : fill(t.months, { n: fmtNumber(months) });
  return fill(cost > 0 ? t.cost : t.attention, { sum: fmtExactMoney(cost), points: pointsText(attention), months: howLong });
}

/** Nobody can introduce the player: how that changes. */
const NoWay = ({ house }: Pick<PersonView, 'house'>) => (
  <span className="gesture-signs quiet">
    {t.noWay}
    {house !== undefined && <> {fillFamily(t.noWayHouse, { part: fmtPctWithArticle(house.part), family: house.name })} <Link to="family" params={{ houseId: house.familyId }}>{t.noWaySee}</Link></>}
  </span>
);

function Gestures({ person: { id, name, gestures: all, house } }: { person: PersonView }) {
  const news = useSimQuery<{ rows: NewsView[] }>('news', 0, 8, true, ['approached']).answer?.value?.rows ?? [];
  /** What had been answered before the latest question: what is not among them is the answer to it. */
  const [known, setKnown] = useState<Id[] | null>(null);
  const answer = known === null ? undefined : news.find((n) => n.personId === id && !known.includes(n.id));
  const said = answer === undefined ? null : approachText(answer);
  /** Said once, and not of each thing that may be asked. */
  const again = all.find(({ againIso }) => againIso !== undefined);
  const lesson = all.find(({ how, ability }) => how === 'mentor' && ability !== null);
  /** Whoever has come for what may be asked (`Params.ask`) finds it, wherever it is on the card. */
  const isCalled = useStore((s) => s.params.ask === true && s.params.personId === id), heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!isCalled) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.parentElement?.scrollIntoView?.({ block: 'center' });
  }, [isCalled]);
  return (
    <div className="gestures" data-testid="person-gestures">
      <h3 ref={heading} tabIndex={-1}>{t.can}</h3>
      {said !== null && <Said text={said} isRefusal={answer?.data.result === 'no'} />}
      {again !== undefined && <p className="quiet">{fill(t.askedLately, { name: again.via?.name ?? name, date: fmtDate(again.againIso!) })}</p>}
      {lesson !== undefined && <p className="quiet">{t.gives}{lesson.needs !== undefined && ` ${fill(t.needs, { n: signed(lesson.needs) })}`}</p>}
      <ul>
        {all.map((one) => {
          const what = askOf(one);
          return (
            <li key={`${one.how} ${one.ability} ${one.via?.id}`}>
              <div>
                <span className={one.block === null ? undefined : 'quiet'}>{what}</span>
                {one.block === null ? (
                  <span className="gesture-signs">
                    <span className={`setback-risk risk-${one.likely}`} title={t.likelyHelp}>{t.likely[one.likely]}</span>
                    <span className="quiet num">{priceOf(one)}</span>
                  </span>
                ) : one.block === 'noWay' ? <NoWay house={house} /> : one.block !== 'askedLately' && <span className="gesture-signs quiet">{one.block === 'nothingToTeach' && one.ability === null ? t.nothingToTeach : it.errors[one.block]}</span>}
                {one.friendship !== undefined && <p className="quiet gesture-friendship">{friendshipText[one.friendship]}</p>}
              </div>
              {one.block === null && (
                <ProposalButton
                  label={t.ask} name={fill(t.askName, { what })}
                  proposal={{
                    title: fill(t.confirm, { what }), text: fill(t.confirmText, { name: one.via?.name ?? name }), facts: [], note: `${t.likely[one.likely]}. ${priceOf(one)}`,
                    command: { c: 'approach', personId: id, how: one.how, ability: one.ability, via: one.via?.id ?? null, cost: one.cost },
                    quiet: true, refusals: { notFound: t.gone, notAllowed: t.gone }, done: '',
                  }}
                  onDone={() => setKnown(news.map((n) => n.id))}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Nothing of who plays, of the dead, nor where nobody has an opinion of the player: see `opinionView`. */
export function OpinionPanel({ person }: { person: PersonView }) {
  const { id, opinion, gestures: all, owes: loans = [], isPlayer, alive } = person;
  const sex = useFace(id)?.sex ?? 'm';
  if (isPlayer || !alive || (opinion === null && all.length === 0 && loans.length === 0)) return null;
  const { value = 0, tie = null, reasons = [] } = opinion ?? {};
  const teaches = tie?.teaches ?? null;
  return (
    <Panel title={t.title} className="opinion" testId="person-opinion">
      {opinion === null ? all.length > 0 && <p className="quiet">{t.never}</p> : (
        <>
          <div className="opinion-head">
            <strong className={`num opinion-value opinion-${sideOf(value)}`} title={t.scale}>{signed(value)}</strong>
            <div>
              <p className="opinion-word">
                {moodText(value, moodOf(value), person.relation)}
                {tie !== null && <span className={`life-tie tie-${tie.tie}`}>{tieWord(tie.tie, sex)} <span className="quiet num">{fill(t.since, { date: fmtDate(tie.sinceIso) })}</span></span>}
              </p>
              <OpinionBar value={value} />
            </div>
          </div>
          {teaches !== null && <p>{fill(tie!.tie === 'mentor' ? t.teaches : t.learns, { ability: it.career.ability[teaches].toLocaleLowerCase('it') })}</p>}
          {reasons.length === 0 ? <p className="quiet">{t.noReason}</p> : <Reasons person={person} reasons={reasons} />}
          {reasons.some(({ dateIso }) => dateIso !== null) && <p className="quiet opinion-fades">{t.fades}</p>}
        </>
      )}
      {loans.map(({ sum, endIso }, i) => <p key={i} className="num opinion-owes" title={owes.help}>{fill(owes.by, { sum: fmtExactMoney(sum), date: fmtDate(endIso) })}</p>)}
      {all.length > 0 && <Gestures person={person} />}
    </Panel>
  );
}
